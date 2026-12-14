import { apiFetch } from '@/lib/api/client';
import { getAuthToken } from '@/lib/api/auth-storage';

// The 20-minute mini-mock for webinars and school visits (/mock/CODE).

export interface MockEventInfo {
  code: string;
  name: string;
  status: 'soon' | 'open' | 'closed';
  startsAt: string;
  endsAt: string;
  minutes: number;
  questions: number;
  // How many subjects to choose besides Use of English.
  choose: number;
  subjects: Array<{ slug: string; name: string; always: boolean }>;
}

export interface MockQuestion {
  id: string;
  text: string;
  options: Array<{ id: string; text: string }>;
}

export interface MockPaperSubject {
  slug: string;
  name: string;
  questions: MockQuestion[];
}

export interface MockOffer {
  price: number;
  usualPrice: number;
  days: number;
  endsAt: string;
}

export interface MockResult {
  score: number;
  total: number;
  percent: number;
  late: boolean;
  answered: number;
  subjects: Array<{ name: string; correct: number; total: number }>;
  weakTopics: Array<{ name: string; subject: string; correct: number; total: number }>;
  example: (MockQuestion & { correctOptionId: string; explanation: string | null; topic: string; yourAnswer: string | null }) | null;
  // The full review in the learner's history; null for a visitor.
  attemptId: string | null;
  offer: MockOffer | null;
  nextClass: { subject: string; startsAt: string } | null;
}

export type MockState = { event: MockEventInfo; now: string } & (
  | { status: 'new' }
  | { status: 'playing'; secondsLeft: number; paper: MockPaperSubject[] }
  | { status: 'finished'; result: MockResult }
);

export type MockAnswers = Record<string, string>;

export const mockKeys = {
  state: (code: string) => ['mock-event', code] as const,
  admin: ['mock-event', 'admin'] as const,
};

// ── What this browser remembers ─────────────────────────────────────────────
// A visitor's key for each event, and their answers until they are handed in.
// Both also live in memory, for browsers that block storage.

const KEY_PREFIX = 'dolearn.mock.guest.';
const ANSWERS_PREFIX = 'dolearn.mock.answers.';
const memory = new Map<string, string>();

function read(name: string) {
  try {
    return localStorage.getItem(name) ?? memory.get(name) ?? null;
  } catch {
    return memory.get(name) ?? null;
  }
}

function write(name: string, value: string) {
  memory.set(name, value);
  try {
    localStorage.setItem(name, value);
  } catch {
    // Private browsing: it lasts until the page is closed.
  }
}

function remove(name: string) {
  memory.delete(name);
  try {
    localStorage.removeItem(name);
  } catch {
    // Nothing to clean up.
  }
}

function newKey() {
  // Phones with an older browser do not have randomUUID.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Made here, not by the server, so pressing Start again after a lost reply carries on with the same paper. */
function guestKeyFor(code: string) {
  if (getAuthToken()) return undefined;
  const name = KEY_PREFIX + code;
  const key = read(name) ?? newKey();
  write(name, key);
  return key;
}

export function readMockAnswers(code: string): MockAnswers {
  try {
    const value: unknown = JSON.parse(read(ANSWERS_PREFIX + code) ?? '{}');
    return value && typeof value === 'object' ? (value as MockAnswers) : {};
  } catch {
    return {};
  }
}

export const keepMockAnswers = (code: string, answers: MockAnswers) => write(ANSWERS_PREFIX + code, JSON.stringify(answers));
export const forgetMockAnswers = (code: string) => remove(ANSWERS_PREFIX + code);

// ── Taking it ───────────────────────────────────────────────────────────────

const path = (code: string) => `/mock-events/${encodeURIComponent(code)}`;

export function getMockState(code: string) {
  const key = getAuthToken() ? null : read(KEY_PREFIX + code);
  return apiFetch<MockState>(`${path(code)}${key ? `?guestKey=${encodeURIComponent(key)}` : ''}`);
}

export function startMock(code: string, input: { subjects: string[]; source?: string }) {
  return apiFetch<MockState>(`${path(code)}/start`, { method: 'POST', body: JSON.stringify({ guestKey: guestKeyFor(code), ...input }) });
}

export function submitMock(code: string, answers: MockAnswers) {
  return apiFetch<MockState>(`${path(code)}/submit`, { method: 'POST', body: JSON.stringify({ guestKey: guestKeyFor(code), answers }) });
}

/** After signing up or logging in: mini-mocks done as a visitor move to the account. True if any did. */
export async function claimGuestMocks() {
  if (!getAuthToken()) return false;
  const names = new Set(memory.keys());
  try {
    Object.keys(localStorage).forEach((name) => names.add(name));
  } catch {
    // Storage blocked: only what is in memory.
  }
  let claimed = false;
  for (const name of Array.from(names).filter((item) => item.startsWith(KEY_PREFIX))) {
    try {
      const answer = await apiFetch<{ claimed: boolean }>(`${path(name.slice(KEY_PREFIX.length))}/claim`, {
        method: 'POST',
        body: JSON.stringify({ guestKey: read(name) }),
      });
      claimed = claimed || answer.claimed;
      remove(name);
    } catch {
      // Not critical: the key stays and it is tried again next time.
    }
  }
  return claimed;
}

// ── Admin ───────────────────────────────────────────────────────────────────

export interface AdminMockEvent {
  id: string;
  code: string;
  name: string;
  startsAt: string;
  endsAt: string;
  offerPrice: number | null;
  offerEndsAt: string | null;
  started: number;
  finished: number;
  joined: number;
  paid: number;
  averagePercent: number | null;
  offerSales: { count: number; amount: number };
  sources: Array<{ source: string; started: number; finished: number; joined: number; paid: number }>;
}

export interface MockEventInput {
  name: string;
  startsAt: string;
  endsAt: string;
  offerPrice: number | null;
  offerEndsAt: string | null;
}

export interface AdminMockEvents {
  usualPrice: number;
  events: AdminMockEvent[];
}

export const getAdminMockEvents = () => apiFetch<AdminMockEvents>('/admin/mock-events');

export function saveMockEvent(id: string | null, input: MockEventInput) {
  return apiFetch<AdminMockEvents>(`/admin/mock-events${id ? `/${encodeURIComponent(id)}` : ''}`, {
    method: id ? 'PATCH' : 'POST',
    body: JSON.stringify(input),
  });
}
