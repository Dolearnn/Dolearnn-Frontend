'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type SampleQuestion = {
  subject: string;
  year: number;
  topic: string;
  text: string;
  options: string[];
  // Index of the right option.
  answer: number;
  explanation: string;
};

// Real JAMB past questions from our bank (Dolearnn-Backend/scripts/data/past),
// with our own explanations. They are kept here so the homepage needs no API
// call. If you change one, check the answer and the year against the bank.
const QUESTIONS: SampleQuestion[] = [
  {
    subject: 'English',
    year: 2025,
    topic: 'Grammar and Structure',
    text: 'Choose the option that best completes the gap: The ____ of armed robbery has been on the increase.',
    options: ['accidence', 'accident', 'incident', 'incidence'],
    answer: 3,
    explanation: 'Incidence means how often something happens, which fits a crime that is increasing. An incident is a single event.',
  },
  {
    subject: 'Maths',
    year: 2018,
    topic: 'Number and Numeration',
    text: 'A machine valued at ₦20,000 depreciates by 10% every year. What will be the value of the machine at the end of two years?',
    options: ['₦16,200', '₦14,200', '₦12,000', '₦8,000'],
    answer: 0,
    explanation: 'After year 1 it is worth 90% of ₦20,000, which is ₦18,000. After year 2 it is worth 90% of ₦18,000, which is ₦16,200.',
  },
  {
    subject: 'Biology',
    year: 2010,
    topic: 'Heredity and Variation',
    text: 'If a child can receive blood from all donors, he belongs to the blood group?',
    options: ['O', 'AB', 'A', 'B'],
    answer: 1,
    explanation: 'Group AB blood has no anti-A or anti-B antibodies, so a person with AB can receive from every group. Group O is the one that can give to every group.',
  },
];

/** Homepage taster: answer a real JAMB question on the spot, no account needed. */
export function TryQuestion() {
  const [current, setCurrent] = useState(0);
  const [picks, setPicks] = useState<(number | null)[]>(() => QUESTIONS.map(() => null));
  const questionRef = useRef<HTMLParagraphElement>(null);

  const question = QUESTIONS[current];
  const pick = picks[current];
  const answered = pick !== null;
  const correct = pick === question.answer;
  const next = picks.findIndex((value) => value === null);
  const score = picks.filter((value, index) => value === QUESTIONS[index].answer).length;

  const choose = (option: number) => {
    if (answered) return;
    setPicks((all) => all.map((value, index) => (index === current ? option : value)));
  };

  const goTo = (index: number) => {
    setCurrent(index);
    // The button just pressed is gone: move on to the new question, for
    // keyboards and screen readers, and so a phone shows it from the top.
    requestAnimationFrame(() => questionRef.current?.focus());
  };

  return (
    <div className="mx-auto w-full max-w-lg rounded-[28px] bg-white p-5 text-gray-900 shadow-2xl sm:p-6">
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-gray-100 p-1" role="group" aria-label="Choose a subject">
        {QUESTIONS.map((item, index) => (
          <button
            key={item.subject}
            type="button"
            aria-pressed={index === current}
            onClick={() => setCurrent(index)}
            className={cn(
              'flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors',
              index === current ? 'bg-white text-gray-950 shadow-sm' : 'text-gray-600 hover:text-gray-950',
            )}
          >
            {item.subject}
            {picks[index] !== null && (
              <>
                {picks[index] === item.answer ? (
                  <Check className="h-3.5 w-3.5 text-accent2-600" strokeWidth={3} aria-hidden />
                ) : (
                  <X className="h-3.5 w-3.5 text-red-600" strokeWidth={3} aria-hidden />
                )}
                <span className="sr-only">{picks[index] === item.answer ? 'answered right' : 'answered wrong'}</span>
              </>
            )}
          </button>
        ))}
      </div>

      <p className="mt-5 text-sm font-medium text-gray-500">
        JAMB past question · <span className="tabular-nums">{question.year}</span>
      </p>
      <p ref={questionRef} id="sample-question" tabIndex={-1} className="mt-1 scroll-mt-40 text-lg font-semibold leading-snug outline-none">
        {question.text}
      </p>

      <div className="mt-4 grid gap-2" role="group" aria-labelledby="sample-question">
        {question.options.map((option, index) => {
          const isAnswer = answered && index === question.answer;
          const isWrongPick = answered && index === pick && !correct;
          return (
            <button
              key={`${question.subject}-${option}`}
              type="button"
              aria-disabled={answered}
              onClick={() => choose(index)}
              className={cn(
                'flex min-h-12 items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-left transition-colors',
                !answered && 'border-gray-200 hover:border-brand/50 active:bg-gray-50',
                answered && 'cursor-default',
                isAnswer && 'border-accent2-500 bg-accent2-100',
                isWrongPick && 'border-red-300 bg-red-50',
                answered && !isAnswer && !isWrongPick && 'border-gray-100 text-gray-500',
              )}
            >
              <span className="font-display text-sm font-bold text-gray-500">{String.fromCharCode(65 + index)}</span>
              <span className="flex-1 font-medium">{option}</span>
              {isAnswer && (
                <>
                  <Check className="h-5 w-5 text-accent2-700" strokeWidth={3} aria-hidden />
                  <span className="sr-only">right answer</span>
                </>
              )}
              {isWrongPick && (
                <>
                  <X className="h-5 w-5 text-red-600" strokeWidth={3} aria-hidden />
                  <span className="sr-only">your answer</span>
                </>
              )}
            </button>
          );
        })}
      </div>

      <div aria-live="polite">
        {answered && (
          <div className="mt-4 rounded-2xl bg-gray-50 p-4">
            <p className="font-display font-bold text-gray-950">
              {correct ? 'Correct.' : `Not quite. The answer is ${String.fromCharCode(65 + question.answer)}.`}
            </p>
            <p className="mt-1 leading-relaxed text-gray-700">{question.explanation}</p>
            <p className="mt-2 text-sm text-gray-500">Topic: {question.topic}</p>
            {next === -1 && (
              <p className="mt-3 border-t border-gray-200 pt-3 font-medium text-gray-950">
                You got {score} of {QUESTIONS.length}. A free account turns your answers into a list of the topics to fix first.
              </p>
            )}
          </div>
        )}
      </div>

      {answered && (
        <div className="mt-4 grid gap-2">
          {next !== -1 && (
            <button
              type="button"
              onClick={() => goTo(next)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-brand font-semibold text-white transition hover:bg-brand-700 active:scale-[0.98]"
            >
              Try the {QUESTIONS[next].subject} question <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          )}
          <Link
            href="/register"
            className={cn(
              'inline-flex h-12 items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[0.98]',
              next === -1 ? 'bg-brand text-white hover:bg-brand-700' : 'text-brand hover:bg-gray-50',
            )}
          >
            Create your free account
          </Link>
        </div>
      )}
    </div>
  );
}
