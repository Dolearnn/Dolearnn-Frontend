'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { getMyWeek, weekKeys } from '@/lib/api/week';
import WeekDays from './WeekDays';

/** On Today: this week's practice days against the goal, leading to My week. */
export default function MyWeekCard() {
  const { data } = useQuery({ queryKey: weekKeys.mine, queryFn: getMyWeek, staleTime: 30_000 });
  if (!data) return null;

  const { goal, progress, selfCheck } = data;
  const left = goal ? goal.practiceDays - progress.practiceDays : 0;
  const line =
    selfCheck && !selfCheck.answers
      ? 'Your weekly check is ready: 3 quick questions'
      : !goal
        ? 'Set a goal for the week'
        : left > 0
          ? `${progress.practiceDays} of ${goal.practiceDays} practice days done`
          : 'You reached your practice days';

  return (
    <Link
      href="/student/week"
      className="block rounded-3xl border border-gray-200/80 bg-white p-4 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-border dark:bg-card dark:hover:bg-white/5"
    >
      <span className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block font-display font-bold text-gray-950 dark:text-foreground">My week</span>
          <span className="block text-sm text-gray-600 dark:text-muted-foreground">{line}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" aria-hidden />
      </span>
      <WeekDays days={progress.days} today={data.today} className="mt-3" />
    </Link>
  );
}
