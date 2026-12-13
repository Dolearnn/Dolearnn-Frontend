'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import PageHeader from '@/components/dashboard/PageHeader';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import GoalDialog from '@/components/week/GoalDialog';
import SelfCheckCard from '@/components/week/SelfCheckCard';
import WeekDays from '@/components/week/WeekDays';
import { getMyWeek, weekKeys, weekRange, type MyWeek } from '@/lib/api/week';
import { cn } from '@/lib/utils';

const card = 'rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-6';
const heading = 'font-display text-lg font-bold text-gray-950 dark:text-foreground';
const muted = 'text-sm text-gray-600 dark:text-muted-foreground';

export default function MyWeekPage() {
  const query = useQuery({ queryKey: weekKeys.mine, queryFn: getMyWeek, staleTime: 30_000 });
  const [editing, setEditing] = useState(false);
  const week = query.data;

  return (
    <div className="max-w-3xl">
      <PageHeader title="My week" description={week ? `Monday to Sunday, ${weekRange(week.weekStart)}` : undefined} />
      {query.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-64 w-full rounded-3xl" />
          <Skeleton className="h-48 w-full rounded-3xl" />
        </div>
      ) : !week ? (
        <div className="rounded-3xl bg-red-50 p-5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          <p>Your week could not load.</p>
          <button type="button" onClick={() => query.refetch()} className="mt-1 min-h-[44px] font-semibold underline">
            Try again
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {week.selfCheck && !week.selfCheck.answers && <SelfCheckCard check={week.selfCheck} />}
          <GoalCard week={week} onEdit={() => setEditing(true)} />
          <SubjectsCard week={week} />
          <RetakeCard week={week} />
          {week.selfCheck?.answers && <SelfCheckCard check={week.selfCheck} />}
        </div>
      )}
      {editing && week && <GoalDialog goal={week.goal} isPro={week.isPro} onClose={() => setEditing(false)} />}
    </div>
  );
}

function GoalCard({ week, onEdit }: { week: MyWeek; onEdit: () => void }) {
  const { goal, progress } = week;
  const bars = goal
    ? [
        { label: 'Practice days', done: progress.practiceDays, target: goal.practiceDays },
        // A class target set while on Pro is not held against a learner who no longer has classes.
        ...(week.isPro && goal.classes > 0 ? [{ label: 'Live classes', done: progress.classes, target: goal.classes }] : []),
        ...(goal.retakes > 0 ? [{ label: 'Retakes', done: progress.retakes, target: goal.retakes }] : []),
      ]
    : [];
  const reached = bars.length > 0 && bars.every((bar) => bar.done >= bar.target);

  return (
    <section aria-labelledby="goal" className={card}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="goal" className={heading}>
          {reached ? 'Goal reached. Well done!' : 'Weekly goal'}
        </h2>
        {goal && (
          <button type="button" onClick={onEdit} className="min-h-[44px] px-1 text-sm font-semibold text-brand underline underline-offset-2 dark:text-accent2-400">
            Change
          </button>
        )}
      </div>
      <WeekDays days={progress.days} today={week.today} className="mt-3" />
      {goal ? (
        <ul className="mt-5 space-y-4">
          {bars.map((bar) => (
            <li key={bar.label}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium text-gray-800 dark:text-foreground">{bar.label}</span>
                <span className="tabular-nums text-gray-500 dark:text-muted-foreground">
                  <strong className="font-display text-base font-bold text-gray-950 dark:text-foreground">{bar.done}</strong> of {bar.target}
                </span>
              </div>
              <div
                className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10"
                role="progressbar"
                aria-label={bar.label}
                aria-valuemin={0}
                aria-valuemax={bar.target}
                aria-valuenow={Math.min(bar.done, bar.target)}
              >
                <div
                  className={cn('h-full rounded-full', bar.done >= bar.target ? 'bg-accent2-500' : 'bg-brand dark:bg-accent2-400')}
                  style={{ width: `${Math.min(100, (bar.done / bar.target) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-5">
          <p className={muted}>Choose how many days you will practise this week, and we will keep count.</p>
          <Button type="button" onClick={onEdit} className="mt-3 h-12 w-full rounded-2xl px-6 sm:w-auto">
            Set my goal
          </Button>
        </div>
      )}
    </section>
  );
}

const quizzes = (count: number) => `${count} ${count === 1 ? 'quiz' : 'quizzes'}`;

function SubjectsCard({ week }: { week: MyWeek }) {
  return (
    <section aria-labelledby="subjects" className={card}>
      <h2 id="subjects" className={heading}>
        This week and last week
      </h2>
      {week.subjects.length === 0 ? (
        <div className="mt-2">
          <p className={muted}>Take a quiz in a subject and your average score shows here, beside last week&apos;s.</p>
          <Button asChild variant="outline" className="mt-3 h-11 rounded-2xl px-5">
            <Link href="/student/practice">Practise now</Link>
          </Button>
        </div>
      ) : (
        <>
          <p className={cn(muted, 'mt-1')}>Your average quiz score in each subject.</p>
          <ul className="mt-3 divide-y divide-gray-100 dark:divide-border">
            {week.subjects.map((subject) => (
              <li key={subject.name} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900 dark:text-foreground">{subject.name}</p>
                  <p className="text-xs leading-5 text-gray-500 dark:text-muted-foreground">
                    {subject.now === null ? 'No quiz yet this week' : `${quizzes(subject.nowQuizzes)} this week`}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm tabular-nums text-gray-500 dark:text-muted-foreground">
                    <span className="sr-only">Last week </span>
                    {subject.before === null ? 'None' : `${subject.before}%`}
                    <ArrowRight className="mx-1.5 inline h-3.5 w-3.5" aria-hidden />
                    <span className="sr-only">, this week </span>
                    <strong className="font-display text-xl font-extrabold text-gray-950 dark:text-foreground">
                      {subject.now === null ? '–' : `${subject.now}%`}
                    </strong>
                  </p>
                  {subject.change !== null && <Change points={subject.change} real={week.realChangePoints} />}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Small moves are called "about the same", so nobody reads luck as progress or failure. */
function Change({ points, real }: { points: number; real: number }) {
  const up = points >= real;
  const down = points <= -real;
  return (
    <p
      className={cn(
        'text-xs font-semibold tabular-nums',
        up ? 'text-emerald-700 dark:text-emerald-300' : down ? 'text-red-700 dark:text-red-300' : 'text-gray-500 dark:text-muted-foreground',
      )}
    >
      {up ? `Up ${points} points` : down ? `Down ${-points} points` : 'About the same'}
    </p>
  );
}

function RetakeCard({ week }: { week: MyWeek }) {
  const { retake } = week;
  return (
    <section aria-labelledby="retake" className={card}>
      <h2 id="retake" className={heading}>
        Latest retake
      </h2>
      {retake ? (
        <>
          <p className={cn(muted, 'mt-1')}>
            {retake.subject}, {new Date(retake.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })}. Same topics, new questions.
          </p>
          <ul className="mt-3 divide-y divide-gray-100 dark:divide-border">
            {retake.topics.map((topic) => (
              <li key={topic.name} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0 text-sm font-semibold text-gray-900 dark:text-foreground">{topic.name}</span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm tabular-nums text-gray-500 dark:text-muted-foreground">
                    {topic.before}% <ArrowRight className="mx-0.5 inline h-3.5 w-3.5" aria-hidden />
                    <span className="sr-only"> to </span>{' '}
                    <strong className="font-display text-xl font-extrabold text-gray-950 dark:text-foreground">{topic.after}%</strong>
                  </span>
                  <Change points={topic.after - topic.before} real={week.realChangePoints} />
                </span>
              </li>
            ))}
          </ul>
          <Link
            href={`/student/practice/attempt/${retake.attemptId}`}
            className="mt-1 inline-flex min-h-[44px] items-center text-sm font-semibold text-brand underline underline-offset-2 dark:text-accent2-400"
          >
            See the full result
          </Link>
        </>
      ) : (
        <p className={cn(muted, 'mt-2')}>
          At the end of a quiz, choose to retake your weak topics. Your score before and after shows here.
        </p>
      )}
    </section>
  );
}
