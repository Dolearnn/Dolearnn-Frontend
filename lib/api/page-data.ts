import { API_URL } from '@/lib/api/config';
import { reach } from '@/lib/api/reach';

/*
 * One call per page. Each component still asks for its own data by path; the
 * paths below that are asked for at the same moment go to the server together
 * (backend: src/features/page-data). A path missing from this list simply makes
 * its own call.
 */
const PARTS = new Set([
  '/arena/challenges',
  '/billing/me',
  '/classes/mine',
  '/daily',
  '/daily/leaderboard',
  '/daily/nickname/suggestion',
  '/family/booking-requests',
  '/family/payments',
  '/family/session-credits',
  '/family/sessions',
  '/family/students',
  '/notifications',
  '/quiz/achievements',
  '/quiz/overview',
  '/quiz/progress',
  '/quiz/rewards',
  '/student/invites',
  '/student/me',
  '/student/reminders',
  '/student/week',
  '/student/week/parent-report',
]);
const ONE_ITEM = /^\/(quiz\/attempts|classes)\/[\w-]{1,64}$/;

// Everything a page asks for as it appears arrives within a few milliseconds.
const GATHER_MS = 10;
// The server takes at most this many at once.
const MAX_PARTS = 20;

export type PartAnswer = { status: number; data: any };
type Waiting = { answer: Promise<PartAnswer>; resolve: (answer: PartAnswer) => void; reject: (error: unknown) => void };

let gathering: { token: string; guestKey: string | null; parts: Map<string, Waiting> } | null = null;

/** The answer for a path that can share a call, or null when it must make its own. */
export function loadPart(fullPath: string, token: string): Promise<PartAnswer> | null {
  const [path, query] = fullPath.split('?');
  // Only the Daily has a query a shared call can carry.
  const guestKey = path === '/daily' && query ? new URLSearchParams(query).get('guestKey') : null;
  if (query && !guestKey) return null;
  if (!PARTS.has(path) && !ONE_ITEM.test(path)) return null;

  // Another account, or a full call: send what is there and start again.
  if (gathering && (gathering.token !== token || (gathering.parts.size >= MAX_PARTS && !gathering.parts.has(path)))) {
    gathering = null;
  }
  if (!gathering) {
    const call = { token, guestKey: null as string | null, parts: new Map<string, Waiting>() };
    gathering = call;
    setTimeout(() => {
      if (gathering === call) gathering = null;
      void send(call);
    }, GATHER_MS);
  }
  if (guestKey) gathering.guestKey = guestKey;

  const asked = gathering.parts.get(path);
  if (asked) return asked.answer;

  let resolve!: Waiting['resolve'];
  let reject!: Waiting['reject'];
  const answer = new Promise<PartAnswer>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  gathering.parts.set(path, { answer, resolve, reject });
  return answer;
}

async function send(call: NonNullable<typeof gathering>) {
  try {
    // Plain text with the token inside, so the browser does not make a second
    // trip to ask permission first. The server explains this in full.
    const response = await reach(`${API_URL}/page-data`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        token: call.token,
        parts: [...call.parts.keys()],
        ...(call.guestKey ? { guestKey: call.guestKey } : {}),
      }),
    });
    const body = await response.json().catch(() => null);
    for (const [path, waiting] of call.parts) {
      // When the whole call was refused (an expired sign-in), each part was.
      waiting.resolve(
        response.ok
          ? body?.parts?.[path] ?? { status: 500, data: null }
          : { status: response.status, data: body },
      );
    }
  } catch (error) {
    for (const waiting of call.parts.values()) waiting.reject(error);
  }
}
