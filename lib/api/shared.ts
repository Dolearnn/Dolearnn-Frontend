import { apiFetch } from '@/lib/api/client';

/**
 * Data that is the same for everyone, from the copy kept near the learner
 * (app/api/shared). If that fails, the server is asked directly.
 */
export async function sharedFetch<T>(name: 'catalog' | 'daily' | 'daily-leaderboard', path: string): Promise<T> {
  try {
    const response = await fetch(`/api/shared/${name}`);
    if (response.ok) return (await response.json()) as T;
  } catch {
    // Ask the server itself, below.
  }
  return apiFetch<T>(path);
}
