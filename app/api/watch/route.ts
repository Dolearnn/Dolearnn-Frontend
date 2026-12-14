import { checkServer, type ServerState } from '@/lib/site-health';

/*
 * Opened every minute by an outside scheduler (cron-job.org). Checks the server
 * and its database from here, as a server that is down cannot say so, and sends
 * an alert to the developer's phone through the ntfy app. The server itself
 * says when it is back (backend: src/features/uptime).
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

const NTFY = (process.env.ALERT_NTFY_URL || 'https://ntfy.sh').replace(/\/$/, '');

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

async function alertPhone(state: ServerState) {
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

const works = (state: ServerState) => state.server && state.database;

export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  let state = await checkServer(CHECK_MS);
  if (!works(state)) {
    // One bad moment on the network is not an outage.
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    state = await checkServer(CHECK_MS);
  }
  if (works(state)) return Response.json({ ok: true }, { headers });

  const alert = await alertPhone(state);
  console.error(`Site check failed (server ${state.server}, database ${state.database}). Phone alert: ${alert}`);
  return Response.json({ ok: false, server: state.server, database: state.database, alert }, { status: 503, headers });
}
