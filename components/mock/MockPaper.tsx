'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { MathText } from '@/components/quiz/MathText';
import { keepMockAnswers, readMockAnswers, submitMock, type MockAnswers, type MockEventInfo, type MockPaperSubject, type MockState } from '@/lib/api/mock-events';
import { cn } from '@/lib/utils';

const LAST_MINUTES = 2 * 60;
const RETRY_MS = 8000;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** The paper. Answers are kept on this phone, so a lost connection or a closed page costs nothing. */
export default function MockPaper({
  code,
  event,
  paper,
  secondsLeft,
  onFinished,
}: {
  code: string;
  event: MockEventInfo;
  paper: MockPaperSubject[];
  secondsLeft: number;
  onFinished: (state: MockState) => void;
}) {
  const questions = useMemo(() => paper.flatMap((subject) => subject.questions.map((question) => ({ ...question, subject: subject.slug }))), [paper]);
  const [answers, setAnswers] = useState<MockAnswers>(() => readMockAnswers(code));
  // Opened again part-way: carry on from the first question not answered.
  const [index, setIndex] = useState(() => Math.max(0, questions.findIndex((item) => !answers[item.id])));
  const [left, setLeft] = useState(secondsLeft);
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef(answers);
  latest.current = answers;
  const finished = useRef(onFinished);
  finished.current = onFinished;
  const busy = useRef(false);
  const top = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLUListElement>(null);

  const send = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    try {
      finished.current(await submitMock(code, latest.current));
    } catch {
      setFailed(true);
      setSending(false);
      busy.current = false;
    }
  }, [code]);

  const timeUp = left === 0;
  useEffect(() => {
    const deadline = Date.now() + secondsLeft * 1000;
    const tick = () => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  useEffect(() => {
    if (timeUp) void send();
  }, [timeUp, send]);

  // Once handing in has failed, keep trying: the answers are safe on the phone.
  useEffect(() => {
    if (!failed) return;
    const timer = setInterval(() => void send(), RETRY_MS);
    const online = () => void send();
    window.addEventListener('online', online);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', online);
    };
  }, [failed, send]);

  const question = questions[index];
  const subject = paper.find((item) => item.slug === question.subject)!;
  const answered = questions.filter((item) => answers[item.id]).length;
  const firstOf = (slug: string) => questions.findIndex((item) => item.subject === slug);

  // Moving into the next subject brings its tab into view.
  useEffect(() => {
    tabs.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [subject.slug]);

  function choose(optionId: string) {
    const next = { ...answers, [question.id]: optionId };
    setAnswers(next);
    keepMockAnswers(code, next);
  }

  function go(to: number) {
    setIndex(to);
    top.current?.scrollIntoView({ block: 'start' });
  }

  if (sending || failed || timeUp) {
    return (
      <div role="status" className="flex h-96 flex-col items-center justify-center rounded-[28px] border border-gray-200/80 bg-white p-8 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-brand" aria-hidden />
        <p className="mt-4 font-display text-lg font-bold text-gray-950">{timeUp && !failed ? 'Time is up. Marking your paper…' : 'Marking your paper…'}</p>
        {failed && (
          <>
            <p className="mt-1 max-w-xs text-sm leading-6 text-gray-600">
              We could not reach DoLearnn. Your answers are safe on this phone and we keep trying. Check your connection and keep this page open.
            </p>
            <Button variant="outline" className="mt-4 h-12 rounded-2xl px-6" disabled={sending} onClick={() => void send()}>
              Try now
            </Button>
          </>
        )}
      </div>
    );
  }

  const last = index === questions.length - 1;
  return (
    <div ref={top} className="scroll-mt-4">
      <div className="sticky top-0 z-10 -mx-4 bg-gray-50/95 px-4 pb-3 pt-2 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm font-medium text-gray-600">
            <span className="tabular-nums">
              {answered} of {questions.length}
            </span>{' '}
            answered
          </p>
          <span
            role="timer"
            aria-label="Time left"
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-display text-base font-bold tabular-nums',
              left <= LAST_MINUTES ? 'bg-red-100 text-red-700' : 'bg-brand text-white',
            )}
          >
            <Clock className="h-4 w-4" aria-hidden /> {clock(left)}
          </span>
        </div>
        <nav aria-label="Subjects" className="-mx-4 mt-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <ul ref={tabs} className="flex w-max gap-1.5">
            {paper.map((item) => {
              const active = item.slug === subject.slug;
              const done = item.questions.filter((row) => answers[row.id]).length;
              return (
                <li key={item.slug}>
                  <button
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => go(firstOf(item.slug))}
                    className={cn(
                      'flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active ? 'border-brand bg-brand text-white' : 'border-gray-200 bg-white text-gray-700',
                    )}
                  >
                    {item.name}
                    <span className={cn('text-xs tabular-nums', active ? 'text-white/75' : 'text-gray-500')}>
                      {done}/{item.questions.length}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <section aria-labelledby="question-text" className="mt-2 rounded-3xl border border-gray-200/80 bg-white p-5 sm:p-6">
        <p className="text-sm text-gray-500">
          Question <span className="font-semibold tabular-nums text-gray-900">{index - firstOf(subject.slug) + 1}</span> of{' '}
          <span className="tabular-nums">{subject.questions.length}</span>
        </p>
        <h1 id="question-text" className="mt-2 whitespace-pre-line text-[18px] font-semibold leading-snug text-gray-950">
          <MathText text={question.text} />
        </h1>
        <div role="radiogroup" aria-labelledby="question-text" className="mt-5 space-y-2.5">
          {question.options.map((option) => {
            const on = answers[question.id] === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => choose(option.id)}
                className={cn(
                  'flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-[15px] font-medium text-gray-900 transition-[border-color,background-color,transform] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99]',
                  on ? 'border-brand bg-brand-50' : 'border-gray-200/80 bg-white hover:border-brand/40',
                )}
              >
                <span
                  aria-hidden
                  className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold', on ? 'bg-brand text-white' : 'bg-gray-100 text-gray-600')}
                >
                  {option.id}
                </span>
                <span className="min-w-0">
                  <MathText text={option.text} />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
        <Button variant="outline" className="h-12 rounded-2xl px-4" disabled={index === 0} onClick={() => go(index - 1)}>
          <ChevronLeft className="h-5 w-5" aria-hidden />
          <span className="sr-only sm:not-sr-only sm:ml-1">Back</span>
        </Button>
        {last ? (
          <Button className="h-12 rounded-2xl text-[15px]" onClick={() => setAsking(true)}>
            Finish
          </Button>
        ) : (
          <Button className="h-12 rounded-2xl text-[15px]" onClick={() => go(index + 1)}>
            Next <ChevronRight className="ml-1 h-5 w-5" aria-hidden />
          </Button>
        )}
      </div>

      <nav aria-label="Questions in this subject" className="mt-5 flex flex-wrap justify-center gap-1.5">
        {subject.questions.map((item, position) => {
          const at = firstOf(subject.slug) + position;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={`Question ${position + 1}${answers[item.id] ? ', answered' : ''}`}
              aria-current={at === index ? 'true' : undefined}
              onClick={() => go(at)}
              className={cn(
                'h-11 w-11 rounded-full border text-sm font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                answers[item.id] ? 'border-brand/20 bg-brand-50 text-brand' : 'border-gray-200 bg-white text-gray-600',
                at === index && 'ring-2 ring-brand',
              )}
            >
              {position + 1}
            </button>
          );
        })}
      </nav>
      {!last && (
        <button
          type="button"
          onClick={() => setAsking(true)}
          className="mx-auto mt-4 flex min-h-[44px] items-center rounded-full px-4 text-sm font-semibold text-brand hover:bg-brand-50"
        >
          Finish and see my result
        </button>
      )}

      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-3xl sm:rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Finish your mini-mock?</AlertDialogTitle>
            <AlertDialogDescription>
              {answered < questions.length
                ? `You have not answered ${questions.length - answered} of the ${questions.length} questions. They count as wrong. You still have ${clock(left)}.`
                : `You have answered all ${event.questions} questions. You cannot change them after this.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel className="h-12 rounded-2xl">Keep going</AlertDialogCancel>
            <AlertDialogAction className="h-12 rounded-2xl" onClick={() => void send()}>
              Finish
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
