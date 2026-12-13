'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { CONFIDENCE, getTeacherSelfChecks, weekKeys, weekRange, type Attended } from '@/lib/api/week';

const ATTENDED: Record<Attended, string> = {
  ALL: 'Says they attended every class',
  SOME: 'Says they attended some classes',
  NONE: 'Says they did not attend',
};

/** For a live class teacher: the Sunday answers of their students, least confident first. */
export default function ClassSelfChecks() {
  const query = useQuery({ queryKey: weekKeys.teacher, queryFn: getTeacherSelfChecks });
  const [picked, setPicked] = useState<string | null>(null);
  const weeks = query.data?.weeks ?? [];
  const week = weeks.find((item) => item.weekStart === picked) ?? weeks[0];
  const low = week?.checks.filter((check) => check.low).length ?? 0;

  if (query.isLoading) return <Skeleton className="h-32 w-full rounded-3xl" />;

  return (
    <section aria-labelledby="self-checks" className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="self-checks" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
          Weekly checks
        </h2>
        {weeks.length > 1 && (
          <select
            aria-label="Week"
            value={week?.weekStart}
            onChange={(event) => setPicked(event.target.value)}
            className="h-11 rounded-2xl border border-gray-200 bg-white px-3 text-sm text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-border dark:bg-card dark:text-foreground"
          >
            {weeks.map((item) => (
              <option key={item.weekStart} value={item.weekStart}>
                {weekRange(item.weekStart)}
              </option>
            ))}
          </select>
        )}
      </div>
      {query.isError ? (
        <p className="mt-2 text-sm text-red-700 dark:text-red-300">The weekly checks could not load. Refresh to try again.</p>
      ) : !week ? (
        <p className="mt-2 text-sm text-gray-600 dark:text-muted-foreground">
          On Sundays your students say how confident they feel and what was hardest. Their answers show here.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">
            {weekRange(week.weekStart)}: {week.checks.length} {week.checks.length === 1 ? 'answer' : 'answers'}
            {low > 0 ? `, ${low} with low confidence` : ''}
          </p>
          <ul className="mt-2 divide-y divide-gray-100 dark:divide-white/10">
            {week.checks.map((check) => (
              <li key={check.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-sm font-semibold text-gray-900 dark:text-foreground">{check.name}</p>
                  {check.low ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden />
                      {check.confidence === 1 ? 'Not confident' : 'A little confident'}
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs text-gray-500 dark:text-muted-foreground">
                      {CONFIDENCE.find((option) => option.value === check.confidence)?.label} confident
                    </span>
                  )}
                </div>
                <p className="mt-0.5 break-words text-sm leading-6 text-gray-700 dark:text-foreground/90">Hardest: {check.hardest}</p>
                {check.attended && <p className="text-xs leading-5 text-gray-500 dark:text-muted-foreground">{ATTENDED[check.attended]}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
