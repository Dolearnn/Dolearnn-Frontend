import { API_URL } from '@/lib/api/config';

/*
 * Copies of the few answers that are the same for everyone, kept by the hosting
 * network in the city nearest the reader (London for Nigeria) instead of being
 * fetched from the server each time. Nothing here depends on who is asking.
 */
const HOUR = 60 * 60;

// Midnight in Nigeria, when the Daily changes. Lagos is always UTC+1.
function secondsToMidnight() {
  const day = 24 * HOUR;
  return day - ((Math.floor(Date.now() / 1000) + HOUR) % day);
}

/** Kept for `fresh` seconds, then shown for up to `stale` more while a new copy is fetched. */
const SHARED: Record<string, { path: string; keep: () => { fresh: number; stale: number } }> = {
  catalog: { path: '/quiz/catalog', keep: () => ({ fresh: 300, stale: HOUR }) },
  // What a visitor who has not played sees. Yesterday's is never shown.
  daily: {
    path: '/daily',
    keep: () => {
      const left = secondsToMidnight();
      const fresh = Math.min(300, left);
      return { fresh, stale: Math.min(600, left - fresh) };
    },
  },
  'daily-leaderboard': {
    path: '/daily/leaderboard',
    keep: () => {
      const left = secondsToMidnight();
      const fresh = Math.min(20, left);
      return { fresh, stale: Math.min(60, left - fresh) };
    },
  },
};

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const shared = Object.hasOwn(SHARED, name) ? SHARED[name] : null;
  if (!shared) return Response.json({ message: 'Not found' }, { status: 404 });

  const answer = await fetch(`${API_URL}${shared.path}`, { cache: 'no-store' }).catch(() => null);
  if (!answer?.ok) {
    return Response.json({ message: 'Something went wrong' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }

  const { fresh, stale } = shared.keep();
  return new Response(await answer.text(), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // The reader's own browser asks again each time; the nearby copy answers.
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Vercel-CDN-Cache-Control': `max-age=${fresh}, stale-while-revalidate=${stale}`,
    },
  });
}
