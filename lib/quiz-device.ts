import type { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api/client';
import { getAuthUser } from '@/lib/api/auth-storage';
import { billingKeys } from '@/lib/api/billing';
import { getQuizAttempt, quizKeys, type QuizAttemptView, type QuizInProgressView } from '@/lib/api/quiz';

/*
 * An open quiz is kept on this device until the server has marked it: the
 * answers (small, written on every tap) and the paper itself (large, written
 * once), so a dead network, a reload or a closed app never loses work. Each
 * copy belongs to the learner who made it, because phones are often shared.
 * Correct answers are never part of a paper in progress, so none are kept.
 */
const ANSWERS = 'dolearn.quiz.';
const PAPER = 'dolearn.paper.';
const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP_PAPER_MS = 3 * DAY_MS;
const KEEP_ANSWERS_MS = 30 * DAY_MS;

export interface KeptAnswers {
  answers?: Record<string, string>;
  index?: number;
  userId?: string;
  at?: number;
  // The server does not have the latest answers yet.
  unsent?: boolean;
  // The learner is finished, but the server has not received the paper yet.
  handIn?: boolean;
}

export interface PaperSection {
  id: string;
  name: string;
  first: number;
  last: number;
  count: number;
}

export interface KeptPaper {
  view: QuizInProgressView;
  sections: PaperSection[];
  examName: string | null;
  userId?: string;
  at: number;
}

// Storage can be full or unavailable (private mode): the quiz still works.
function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function keysOf(prefix: string) {
  try {
    return Object.keys(window.localStorage).filter((key) => key.startsWith(prefix));
  } catch {
    return [];
  }
}

function remove(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const readAnswers = (attemptId: string) => read<KeptAnswers>(ANSWERS + attemptId);

export function keepAnswers(attemptId: string, change: Partial<KeptAnswers>) {
  const next = { ...readAnswers(attemptId), ...change, userId: getAuthUser()?.id, at: Date.now() };
  if (write(ANSWERS + attemptId, next)) return;
  // Full: answers matter more than a paper, which can be fetched again.
  keysOf(PAPER).forEach(remove);
  write(ANSWERS + attemptId, next);
}

export function readPaper(attemptId: string) {
  const paper = read<KeptPaper>(PAPER + attemptId);
  return paper && paper.userId === getAuthUser()?.id ? paper : null;
}

export function keepPaper(view: QuizInProgressView, sections: PaperSection[], examName: string | null) {
  for (const key of keysOf(PAPER)) {
    if (Date.now() - (read<KeptPaper>(key)?.at ?? 0) > KEEP_PAPER_MS) remove(key);
  }
  const before = readPaper(view.attempt.id);
  write(PAPER + view.attempt.id, {
    view,
    // Offline, the subject list may not have loaded: keep what we knew.
    sections: sections.length > 0 ? sections : before?.sections ?? [],
    examName: examName ?? before?.examName ?? null,
    userId: getAuthUser()?.id,
    at: Date.now(),
  } satisfies KeptPaper);
}

export function forgetQuiz(attemptId: string) {
  remove(ANSWERS + attemptId);
  remove(PAPER + attemptId);
}

/** This learner's quizzes with something the server has not received. */
export function unsentQuizzes(userId: string) {
  return keysOf(ANSWERS).flatMap((key) => {
    const kept = read<KeptAnswers>(key);
    if (!kept) return [];
    if (kept.at && Date.now() - kept.at > KEEP_ANSWERS_MS) {
      remove(key);
      return [];
    }
    return kept.userId === userId && (kept.handIn || kept.unsent) ? [{ ...kept, attemptId: key.slice(ANSWERS.length) }] : [];
  });
}

/** True when the request never got a proper answer, so trying again can work. */
export function canRetry(error: unknown) {
  return !(error instanceof ApiError) || error.status >= 500 || error.status === 408 || error.status === 429;
}

/** A weak connection can hang for minutes; give up and try again instead. */
export async function within<T>(ms: number, request: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await request(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

/** The quiz from the server or, when it cannot be reached, the copy on this device. */
export async function loadQuizAttempt(attemptId: string): Promise<QuizAttemptView> {
  const paper = readPaper(attemptId);
  try {
    return await within(paper ? 10_000 : 60_000, (signal) => getQuizAttempt(attemptId, signal));
  } catch (error) {
    if (paper && (canRetry(error) || readAnswers(attemptId)?.handIn)) return paper.view;
    throw error;
  }
}

/** Lets the paper reopen with no network: its page, scripts and diagrams. See public/sw.js. */
export function keepPageOffline(files: string[]) {
  if (!('serviceWorker' in navigator)) return;
  const page = window.location.pathname;
  void navigator.serviceWorker.ready
    .then((registration) => registration.active?.postMessage({ type: 'keep-quiz', page, files }))
    .catch(() => undefined);
}

// Quizzes on screen now: they send their own answers.
export const openQuizzes = new Set<string>();
export const QUIZ_CLOSED = 'dolearn:quiz-closed';

/** The server has the paper: show the result, and refresh what it changes. */
export function afterHandIn(queryClient: QueryClient, attemptId: string, view: QuizAttemptView) {
  forgetQuiz(attemptId);
  queryClient.setQueryData(quizKeys.attempt(attemptId), view);
  // An uncounted quiz is handed back to the free plan.
  void queryClient.invalidateQueries({ queryKey: billingKeys.me });
  void queryClient.invalidateQueries({ queryKey: quizKeys.history });
  for (const part of ['weak-topics', 'overview', 'progress', 'next-actions', 'rewards', 'leaderboard', 'achievements']) {
    void queryClient.invalidateQueries({ queryKey: ['quiz', part] });
  }
}
