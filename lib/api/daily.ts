import { apiFetch } from '@/lib/api/client';
import { sharedFetch } from '@/lib/api/shared';
import { getAuthToken } from '@/lib/api/auth-storage';

export interface DailyQuestion {
  id: string;
  index: number;
  total: number;
  subject: string;
  text: string;
  options: Array<{ id: string; text: string }>;
  secondsLeft: number;
}

export interface DailyResult {
  score: number;
  total: number;
  seconds: number;
  flagged: boolean;
  ranked: boolean;
  rank: number;
  players: number;
  review: Array<{
    id: string;
    source: 'bank' | 'daily';
    subject: string;
    text: string;
    options: Array<{ id: string; text: string }>;
    correctOptionId: string;
    explanation: string | null;
    yourAnswer: string | null;
  }>;
}

export type DailyState = {
  day: string;
  number: number;
  total: number;
  guestKey: string | null;
} & (
  | { status: 'new'; subjects: string[]; minutes: number }
  | { status: 'playing'; question: DailyQuestion }
  | { status: 'finished'; result: DailyResult }
);

export interface DailyBoardRow {
  rank: number;
  name: string;
  score: number;
  seconds: number;
  days: number;
  isMe: boolean;
}

export interface DailyBoard {
  players: number;
  top: DailyBoardRow[];
  me: DailyBoardRow | null;
}

export interface DailyLeaderboard {
  today: DailyBoard;
  week: DailyBoard;
  yesterday: DailyBoardRow[];
  hidden: boolean;
  canHide: boolean;
  nickname: string | null;
}

export const dailyKeys = {
  state: ['daily', 'state'] as const,
  leaderboard: ['daily', 'leaderboard'] as const,
  settings: ['admin', 'daily', 'settings'] as const,
  today: ['admin', 'daily', 'today'] as const,
  stats: ['admin', 'daily', 'stats'] as const,
};

export interface DailyPlan {
  examSlug: string;
  subjects: Array<{ slug: string; count: number }>;
}

export interface DailySettings {
  plan: DailyPlan;
  exams: Array<{ slug: string; name: string; subjects: Array<{ slug: string; name: string; questions: number }> }>;
  total: number;
}

export function getDailySettings() {
  return apiFetch<DailySettings>('/daily/admin/settings');
}

export function saveDailyPlan(plan: DailyPlan) {
  return apiFetch<{ plan: DailyPlan }>('/daily/admin/settings', { method: 'PUT', body: JSON.stringify(plan) });
}

export interface DailyToday {
  day: string;
  number: number;
  questions: Array<{
    id: string;
    source: 'bank' | 'daily';
    subject: string;
    text: string;
    options: Array<{ id: string; text: string }>;
    correctOptionId: string;
  }>;
}

export function getDailyToday() {
  return apiFetch<DailyToday>('/daily/admin/today');
}

export interface DailyDayStats {
  day: string;
  number: number;
  played: number;
  members: number;
  guests: number;
  dropped: number;
  averageScore: number | null;
}

export async function getDailyStats() {
  const response = await apiFetch<{ days: DailyDayStats[] }>('/daily/admin/stats');
  return response.days;
}

const GUEST_KEY = 'dolearn.daily.guest';

function readGuestKey() {
  try {
    return localStorage.getItem(GUEST_KEY);
  } catch {
    return null;
  }
}

/** Remembers a visitor's key so they can resume, and claim the score after signing up. */
export function rememberGuestKey(guestKey: string | null) {
  if (!guestKey) return;
  try {
    localStorage.setItem(GUEST_KEY, guestKey);
  } catch {
    // Private browsing: the quiz still works, it just can't be resumed.
  }
}

function forgetGuestKey() {
  try {
    localStorage.removeItem(GUEST_KEY);
  } catch {
    // Nothing to clean up.
  }
}

export function getDailyState() {
  const key = readGuestKey();
  // Someone who has not played yet sees what every visitor sees.
  if (!key && !getAuthToken()) return sharedFetch<DailyState>('daily', '/daily');
  return apiFetch<DailyState>(`/daily${key ? `?guestKey=${encodeURIComponent(key)}` : ''}`);
}

export function startDaily() {
  return apiFetch<DailyState>('/daily/start', {
    method: 'POST',
    body: JSON.stringify({ guestKey: readGuestKey() ?? undefined }),
  });
}

export function answerDaily(questionId: string, optionId: string | null) {
  return apiFetch<DailyState>('/daily/answer', {
    method: 'POST',
    body: JSON.stringify({ guestKey: readGuestKey() ?? undefined, questionId, optionId }),
  });
}

export function getDailyLeaderboard() {
  if (!getAuthToken()) return sharedFetch<DailyLeaderboard>('daily-leaderboard', '/daily/leaderboard');
  return apiFetch<DailyLeaderboard>('/daily/leaderboard');
}

/** A nickname that follows the rules and is free right now (null if none was found). */
export function suggestDailyNickname() {
  return apiFetch<{ nickname: string | null }>('/daily/nickname/suggestion');
}

export function setDailyNickname(nickname: string) {
  return apiFetch<{ nickname: string }>('/daily/nickname', {
    method: 'PUT',
    body: JSON.stringify({ nickname }),
  });
}

/** After signing up or logging in: moves today's guest score onto the account. */
export async function claimGuestDaily() {
  const key = readGuestKey();
  if (!key || !getAuthToken()) return;
  try {
    await apiFetch('/daily/claim', { method: 'POST', body: JSON.stringify({ guestKey: key }) });
    forgetGuestKey();
  } catch {
    // Not critical: the key stays and it is tried again next time.
  }
}
