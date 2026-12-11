'use client';

import Link from 'next/link';
import { CircleSlash, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { QuizIncompleteView } from '@/lib/api/quiz';
import { useStartQuiz } from './useStartQuiz';

/**
 * A quiz or exam handed in with almost nothing answered (most often an exam
 * that was submitted automatically). It is not marked: there is no score to
 * show, and nothing about the learner's record has changed.
 */
export default function QuizIncomplete({ view }: { view: QuizIncompleteView }) {
  const { attempt, incomplete } = view;
  const start = useStartQuiz();
  const exam = attempt.mode === 'MOCK';
  const mixed = (attempt.subjects?.length ?? 0) > 1;
  const noun = exam ? 'paper' : 'quiz';

  const startAgain = () =>
    start.mutate({
      subjectId: attempt.subject.id,
      subjectIds: mixed ? attempt.subjects!.map((subject) => subject.id) : undefined,
      examId: attempt.examId ?? undefined,
      studentId: attempt.studentId ?? undefined,
      topicIds: incomplete.topicIds.length > 0 ? incomplete.topicIds : undefined,
      count: Math.max(5, incomplete.totalQuestions),
      mode: attempt.mode,
      utme: incomplete.isUtme || undefined,
    });

  return (
    <section
      aria-labelledby="incomplete-heading"
      className="mx-auto max-w-md rounded-3xl border border-gray-200/80 bg-white p-6 text-center dark:border-border dark:bg-card sm:p-8"
    >
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-muted-foreground">
        <CircleSlash className="h-7 w-7" aria-hidden />
      </span>
      <p className="mt-4 text-sm text-gray-500 dark:text-muted-foreground">
        {exam ? 'Exam mode' : 'Practice'}, {attempt.subject.name}
      </p>
      <h1 id="incomplete-heading" className="mt-1 font-display text-2xl font-extrabold text-gray-950 dark:text-foreground">
        This {noun} was not counted
      </h1>
      <p className="mt-3 text-sm leading-6 text-gray-600 dark:text-muted-foreground">
        You answered <strong className="font-semibold tabular-nums text-gray-900 dark:text-foreground">{incomplete.answered}</strong> of{' '}
        <span className="tabular-nums">{incomplete.totalQuestions}</span> questions, so we have not marked it. Your scores, weak
        topics and progress are exactly as they were{incomplete.isUtme ? ', and it has not used up a free UTME paper' : ''}.
      </p>
      <Button className="mt-6 h-12 w-full rounded-2xl text-[15px]" onClick={startAgain} disabled={start.isPending}>
        <RotateCcw className="mr-2 h-4 w-4" aria-hidden /> {start.isPending ? 'Starting…' : 'Start again'}
      </Button>
      <Button asChild variant="ghost" className="mt-2 h-11 w-full rounded-2xl">
        <Link href="/student/practice">Back to practice</Link>
      </Button>
    </section>
  );
}
