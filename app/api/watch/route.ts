import { checkServer, checkServerAlive, type Trouble } from '@/lib/site-health';

/*
 * Opened every minute by an outside scheduler (cron-job.org). Checks that the
 * server answers and sends an alert to the developer's phone through the ntfy
 * app, as a server that is down cannot say so. The server itself says when it
 * is back (backend: src/features/uptime).
 *
 * The every-minute check asks only whether the server answers, which it does
 * without touching its database. Asking the database every minute never let
 * Neon's compute sit idle for the five minutes it needs to fall asleep, so it
 * stayed awake day and night and ran the whole monthly compute allowance down
 * by 21 December 2026, which took the site off the air. The database is asked
 * once an hour instead, early enough to catch a real outage, or at any time
 * with ?database=1.
 *
 * Answers 503 while the site is down, so the scheduler's own email is a second
 * alert, and the only one needed if this website is what fails.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// The scheduler gives up after 30 seconds, so everything fits inside that.
const CHECK_MS = 7000;
const PAUSE_MS = 4000;
const ALERT_MS = 4000;
const REMIND_AFTER = '30m';
const TAG = 'rotating_light';

// The minute of the hour that also asks the database, so a scheduler running
// every minute asks it once an hour.
const DATABASE_MINUTE = 0;

const NTFY = (process.env.ALERT_NTFY_URL || 'https://ntfy.sh').replace(/\/$/, '');

/** What a look found. A database of null was not asked this time. */
type Look = { server: boolean; database: boolean | null; troubles: Trouble[] };

const ntfyHeaders = () => ({
  'Content-Type': 'application/json',
  ...(process.env.ALERT_NTFY_TOKEN ? { Authorization: `Bearer ${process.env.ALERT_NTFY_TOKEN}` } : {}),
});

/** Nothing is stored here: the alerts already sent are read back from ntfy. */
async function toldLately(topic: string) {
  try {
    const url = `${NTFY}/${encodeURIComponent(topic)}/json?poll=1&since=${REMIND_AFTER}`;
    const response = await fetch(url, { headers: ntfyHeaders(), cache: 'no-store', signal: AbortSignal.timeout(ALERT_MS) });
    if (!response.ok) return false;
    const alerts = (await response.text())
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { title?: string; tags?: string[] });
    // Back up and down again is a new outage.
    const last = alerts.filter((alert) => alert.tags?.includes(TAG) || alert.title === 'DoLearnn is back up').pop();
    return Boolean(last?.tags?.includes(TAG));
  } catch {
    return false;
  }
}

async function alertPhone(state: Look) {
  const topic = process.env.ALERT_NTFY_TOPIC;
  if (!topic) return 'not set up';
  if (await toldLately(topic)) return 'already sent';
  try {
    const response = await fetch(NTFY, {
      method: 'POST',
      headers: ntfyHeaders(),
      body: JSON.stringify({
        topic,
        title: 'DoLearnn is down',
        message: state.server
          ? 'The server is running but cannot reach its database. Check Neon.'
          : 'The server is not answering. Check Render.',
        tags: [TAG],
        priority: 5,
        click: 'https://www.dolearnn.com/status',
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(ALERT_MS),
    });
    return response.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

// A database that was not asked is not a database that said no.
const works = (state: Look) => state.server && state.database !== false;

async function take(withDatabase: boolean): Promise<Look> {
  if (withDatabase) return checkServer(CHECK_MS);
  return { server: await checkServerAlive(CHECK_MS), database: null, troubles: [] };
}

/** Once an hour by the clock, so no count has to be kept between calls. */
function databaseWanted(url: string, now: Date) {
  const asked = new URL(url).searchParams.get('database');
  if (asked === '1') return true;
  if (asked === '0') return false;
  return now.getUTCMinutes() === DATABASE_MINUTE;
}

export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  const withDatabase = databaseWanted(request.url, new Date());
  let state = await take(withDatabase);
  if (!works(state)) {
    // One bad moment on the network is not an outage.
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    state = await take(withDatabase);
  }
  if (works(state)) return Response.json({ ok: true, database: state.database }, { headers });

  const alert = await alertPhone(state);
  console.error(`Site check failed (server ${state.server}, database ${state.database}). Phone alert: ${alert}`);
  return Response.json({ ok: false, server: state.server, database: state.database, alert }, { status: 503, headers });
}
