import { ApiError } from '@/lib/api/client';
import { UnreachableError } from '@/lib/api/reach';

export type Trouble = 'busy' | 'unreachable';

/** Why a request failed, when the cause will pass by itself; null for any other error. */
export function troubleOf(error: unknown): Trouble | null {
  if (error instanceof UnreachableError) return 'unreachable';
  return error instanceof ApiError && [502, 503, 504].includes(error.status) ? 'busy' : null;
}

/** The server refused this before doing anything, so sending it again is safe. */
export const refusedAsBusy = (error: unknown) => error instanceof ApiError && error.code === 'BUSY';

/** Spread out, so a whole class does not come back in the same second. */
export const spread = (ms: number) => ms * (0.75 + Math.random() * 0.75);
