import { clearAuthSession, getAuthToken } from '@/lib/api/auth-storage';
import { API_URL } from '@/lib/api/config';
import { loadPart } from '@/lib/api/page-data';
import { reach } from '@/lib/api/reach';
import { noteFine, noteTrouble } from '@/lib/api/trouble-signal';

export class ApiError extends Error {
  status: number;
  // Set by the server for errors the app handles, e.g. "PLAN_LIMIT".
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

// The backend's answer when a sign-in token is invalid, expired or revoked
// (src/middleware/auth.ts). Other 401s, such as a wrong password at login, are
// normal errors and must not sign anyone out.
const EXPIRED_SESSION = /invalid or expired token/i;
let signingOut = false;
// For an answer from the hosting itself, which carries no message of ours.
const BUSY = 'DoLearnn is very busy right now. Please try again in a moment.';

/** Clears the stored session and leaves for the home page (once). */
function endExpiredSession() {
  if (signingOut || typeof window === 'undefined') return;
  signingOut = true;
  clearAuthSession();
  // A full page load also drops any cached private data from memory.
  window.location.replace('/');
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getAuthToken();

  // What a page needs as it opens goes to the server in one call.
  const shared = token && !options.method && !options.body ? loadPart(path, token) : null;
  if (shared) {
    const { status, data } = await shared;
    return readAnswer<T>(status, data, token);
  }

  const headers = new Headers(options.headers);

  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await reach(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null as T;
  }

  const data = await response.json().catch(() => null);
  return readAnswer<T>(response.status, data, token);
}

/** The data of a good answer; a failed one is thrown as an ApiError. */
function readAnswer<T>(status: number, data: any, token: string | null): T {
  if (status < 200 || status >= 300) {
    const message: string = data?.message ?? data?.error ?? (status >= 502 ? BUSY : 'Something went wrong');
    // The site itself is in trouble, not just this one request.
    if (status >= 502) noteTrouble();
    // Signed in, but the server no longer accepts the token: sign out.
    if (status === 401 && token && EXPIRED_SESSION.test(message)) {
      endExpiredSession();
    }
    throw new ApiError(status, message, typeof data?.code === 'string' ? data.code : undefined);
  }

  noteFine();
  return data as T;
}
