'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Clock, Expand, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';

/*
 * Exam mode: the timed mock covers the whole app and discourages cheating.
 *
 * - It starts from a rules screen. "Start exam" asks the browser for full
 *   screen, but full screen is a nicety: iPhones do not offer it to web pages
 *   and many in-app browsers refuse or drop it, so failing to get it, or
 *   leaving it, is never held against the learner.
 * - Only a real switch counts: the page hidden (another tab or app) for
 *   AWAY_MS or longer. On a computer, the window losing focus for that long
 *   counts too. A notification, the keyboard or a quick glance does not.
 * - The first real switch is a reminder, not a strike. After that each one is a
 *   warning, and at MAX_WARNINGS the exam is submitted.
 * - Copy, cut, paste, right-click, text selection and common shortcuts
 *   (copy/paste/print/save/view-source/dev tools) are blocked.
 * - Closing or reloading the tab asks for confirmation. A reload is not a
 *   warning: the answers and the place are restored.
 * Warnings are kept on the device per attempt, and shown with the results.
 * A browser cannot stop a second device; this blocks the easy routes and makes
 * the rest visible. The time limit itself is enforced by the server.
 */
export const MAX_WARNINGS = 3;
/** How long the learner must be away before it counts as leaving the exam. */
export const AWAY_MS = 3000;

export type ExamNotice = 'reminder' | 'warning';

export type ExamRecord = {
  started: boolean;
  warnings: number;
  // The one free reminder has been used.
  reminded?: boolean;
  // 'left-fullscreen' and 'reloaded' are only found in records from before
  // those stopped counting.
  events: { type: 'left-tab' | 'left-fullscreen' | 'reloaded' | 'reminder'; at: string }[];
};

const key = (attemptId: string) => `dolearn.exam.${attemptId}`;

export function readExamRecord(attemptId: string): ExamRecord | null {
  try {
    const raw = window.localStorage.getItem(key(attemptId));
    return raw ? (JSON.parse(raw) as ExamRecord) : null;
  } catch {
    return null;
  }
}

function writeExamRecord(attemptId: string, record: ExamRecord) {
  try {
    window.localStorage.setItem(key(attemptId), JSON.stringify(record));
  } catch {
    // Storage unavailable: warnings still work for this page view.
  }
}

const fullscreenSupported = () =>
  typeof document !== 'undefined' && typeof document.documentElement.requestFullscreen === 'function';

/** Asks for full screen. Resolves either way: the exam never depends on it. */
export async function enterFullscreen() {
  if (!fullscreenSupported() || document.fullscreenElement) return;
  try {
    // Some browsers leave the request hanging; never let that block the exam.
    await Promise.race([
      document.documentElement.requestFullscreen({ navigationUI: 'hide' }),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
  } catch {
    // Refused or unsupported: the full-page overlay still applies.
  }
}

export function exitFullscreen() {
  if (typeof document !== 'undefined' && document.fullscreenElement) {
    void document.exitFullscreen().catch(() => undefined);
  }
}

/** What one real switch away does to the record: a reminder first, then warnings. */
export function recordSwitch(record: ExamRecord, at: string): { next: ExamRecord; notice: ExamNotice } {
  if (!record.reminded) {
    return {
      next: { ...record, reminded: true, events: [...record.events, { type: 'reminder', at }] },
      notice: 'reminder',
    };
  }
  return {
    next: {
      ...record,
      warnings: record.warnings + 1,
      events: [...record.events, { type: 'left-tab', at }],
    },
    notice: 'warning',
  };
}

const BLOCKED_KEYS = new Set(['c', 'v', 'x', 'a', 'p', 's', 'u', 'f']);

/** Tracks the exam's state and enforces the lockdown while `active`. */
export function useExamLockdown({
  attemptId,
  active,
  onLimitReached,
}: {
  attemptId: string;
  active: boolean;
  onLimitReached: () => void;
}) {
  const [record, setRecord] = useState<ExamRecord>({ started: false, warnings: 0, events: [] });
  const [notice, setNotice] = useState<ExamNotice | null>(null);
  const recordRef = useRef(record);
  const limitHandled = useRef(false);

  const save = useCallback(
    (next: ExamRecord) => {
      recordRef.current = next;
      writeExamRecord(attemptId, next);
      setRecord(next);
    },
    [attemptId],
  );

  // Restore after a reload, exactly as it was.
  useEffect(() => {
    const saved = readExamRecord(attemptId);
    if (!saved) return;
    recordRef.current = saved;
    setRecord(saved);
  }, [attemptId]);

  /** Marks the exam as started. Full screen is requested separately. */
  const start = useCallback(() => {
    save({ ...recordRef.current, started: true });
  }, [save]);

  const resume = useCallback(() => {
    setNotice(null);
    // From a tap, so the browser may allow it; nothing depends on it.
    void enterFullscreen();
  }, []);

  const running = active && record.started;

  useEffect(() => {
    if (!running) return;
    // When the learner went away; null while they are here.
    let awaySince: number | null = null;
    // A mouse or trackpad means a computer, where another window can cover the
    // exam without hiding the page. Phones report focus too unreliably to use.
    const watchFocus = window.matchMedia?.('(pointer: fine)').matches ?? false;

    const leave = () => {
      if (awaySince === null) awaySince = Date.now();
    };
    const comeBack = () => {
      if (awaySince === null) return;
      if (document.visibilityState === 'hidden') return;
      if (watchFocus && !document.hasFocus()) return;
      const away = Date.now() - awaySince;
      awaySince = null;
      if (away < AWAY_MS) return;
      const result = recordSwitch(recordRef.current, new Date().toISOString());
      save(result.next);
      setNotice(result.notice);
    };

    const onVisibility = () => (document.visibilityState === 'hidden' ? leave() : comeBack());
    const onBlur = () => leave();
    const onFocus = () => comeBack();
    const block = (event: Event) => event.preventDefault();
    const onKey = (event: KeyboardEvent) => {
      const k = event.key.toLowerCase();
      const combo = (event.ctrlKey || event.metaKey) && (BLOCKED_KEYS.has(k) || (event.shiftKey && ['i', 'j', 'c'].includes(k)));
      if (combo || k === 'f12' || k === 'printscreen' || k === 'contextmenu') {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    document.addEventListener('visibilitychange', onVisibility);
    if (watchFocus) {
      window.addEventListener('blur', onBlur);
      window.addEventListener('focus', onFocus);
    }
    for (const name of ['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart']) {
      document.addEventListener(name, block);
    }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      for (const name of ['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart']) {
        document.removeEventListener(name, block);
      }
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [running, save]);

  useEffect(() => {
    if (running && record.warnings >= MAX_WARNINGS && !limitHandled.current) {
      limitHandled.current = true;
      setNotice(null);
      onLimitReached();
    }
  }, [running, record.warnings, onLimitReached]);

  return { record, notice, start, resume, running };
}

/** The screen shown before an exam starts. */
export function ExamGate({
  examName,
  subject,
  questions,
  minutes,
  onStart,
  starting = false,
}: {
  examName: string | null;
  subject: string;
  questions: number;
  minutes: number | null;
  onStart: () => void;
  starting?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-brand text-white dark:bg-[hsl(208,70%,12%)]">
      <div aria-hidden className="pointer-events-none fixed -right-24 -top-24 h-80 w-80 rounded-full bg-accent2-400/20 blur-3xl" />
      <div className="relative mx-auto flex min-h-full max-w-lg flex-col px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-6 sm:justify-center">
        <Logo tone="light" size="sm" />
        <p className="mt-8 text-sm font-medium text-accent2-300">{examName ? `${examName}, exam mode` : 'Exam mode'}</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold">{subject}</h1>

        <dl className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/10 p-4">
            <dd className="font-display text-4xl font-extrabold leading-none tabular-nums">{questions}</dd>
            <dt className="mt-1.5 text-sm text-white/70">questions</dt>
          </div>
          <div className="rounded-2xl bg-white/10 p-4">
            <dd className="font-display text-4xl font-extrabold leading-none tabular-nums">{minutes ?? '–'}</dd>
            <dt className="mt-1.5 text-sm text-white/70">{minutes ? 'minutes' : 'no time limit'}</dt>
          </div>
        </dl>

        <h2 className="mt-8 text-sm font-semibold text-white/90">Exam rules</h2>
        <ul className="mt-3 space-y-3.5 text-sm leading-6 text-white/80">
          <li className="flex gap-3"><Expand className="mt-1 h-4 w-4 flex-none text-accent2-300" /> The exam fills the screen until you submit. Stay on this page.</li>
          <li className="flex gap-3"><AlertTriangle className="mt-1 h-4 w-4 flex-none text-amber-300" /> Switching to another tab or app counts as a warning. The first time is only a reminder. After {MAX_WARNINGS} warnings your exam is submitted automatically.</li>
          <li className="flex gap-3"><ShieldCheck className="mt-1 h-4 w-4 flex-none text-accent2-300" /> Copying, pasting and right-clicking are turned off. Warnings appear on your results.</li>
          {minutes && <li className="flex gap-3"><Clock className="mt-1 h-4 w-4 flex-none text-accent2-300" /> Your {minutes} minutes start when you press Start exam, and cannot be paused.</li>}
        </ul>

        <div className="mt-auto pt-8 sm:mt-10">
          <Button
            className="h-14 w-full rounded-2xl bg-accent2-400 text-base font-semibold text-brand-700 hover:bg-accent2-300"
            onClick={onStart}
            disabled={starting}
          >
            {starting ? 'Starting…' : 'Start exam'}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Shown when the learner comes back from another tab or app. */
export function ExamWarning({
  kind,
  warnings,
  onResume,
}: {
  kind: ExamNotice;
  warnings: number;
  onResume: () => void;
}) {
  const left = Math.max(0, MAX_WARNINGS - warnings);
  const reminder = kind === 'reminder';
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#022a49]/95 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:items-center" role="alertdialog" aria-modal="true" aria-labelledby="exam-warning-title" aria-describedby="exam-warning-text">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-2xl dark:bg-card sm:p-8">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
          <AlertTriangle className="h-7 w-7" />
        </span>
        <h2 id="exam-warning-title" className="mt-4 font-display text-xl font-bold text-gray-950 dark:text-foreground">
          {reminder ? 'Please stay on the exam' : 'You left the exam'}
        </h2>
        {/* One pip per allowed warning, filled as they are used. */}
        <div className="mt-4 flex justify-center gap-2" aria-hidden>
          {Array.from({ length: MAX_WARNINGS }, (_, i) => (
            <span key={i} className={i < warnings ? 'h-2 w-8 rounded-full bg-amber-500' : 'h-2 w-8 rounded-full bg-gray-200 dark:bg-white/10'} />
          ))}
        </div>
        <p id="exam-warning-text" className="mt-3 text-sm text-gray-600 dark:text-muted-foreground">
          {reminder
            ? `You switched to another tab or app. This time is only a reminder. From now on it counts as a warning, and after ${MAX_WARNINGS} warnings your exam is submitted.`
            : `Warnings: ${warnings} of ${MAX_WARNINGS}. ${
                left > 0
                  ? `${left} more and your exam will be submitted automatically.`
                  : 'Your exam is being submitted.'
              }`}
        </p>
        <Button className="mt-6 h-12 w-full rounded-2xl text-[15px]" onClick={onResume}>
          Return to the exam
        </Button>
      </div>
    </div>
  );
}
