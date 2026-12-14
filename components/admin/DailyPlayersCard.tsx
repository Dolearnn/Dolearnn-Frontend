'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@/components/ui/skeleton';
import { dailyKeys, getDailyStats } from '@/lib/api/daily';
import { cn } from '@/lib/utils';

function shortDay(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** How many people finished the Daily each day, with the detail underneath. */
export default function DailyPlayersCard() {
  const query = useQuery({ queryKey: dailyKeys.stats, queryFn: getDailyStats, staleTime: 30_000 });
  const [hovered, setHovered] = useState<number | null>(null);

  if (query.isLoading) return <Skeleton className="h-80 rounded-3xl" />;
  const latestFirst = query.data ?? [];
  if (latestFirst.length === 0) return null;

  const days = [...latestFirst].reverse();
  const top = Math.max(1, ...days.map((row) => row.played));
  const shown = hovered ?? days.length - 1;

  return (
    <section aria-labelledby="daily-players-title" className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-6">
      <h2 id="daily-players-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">Players each day</h2>
      <p className="mt-3 text-sm text-gray-600 dark:text-muted-foreground">
        <strong className="font-display text-2xl font-bold tabular-nums text-gray-950 dark:text-foreground">{days[shown].played}</strong>{' '}
        finished on {shortDay(days[shown].day)}
      </p>
      <ol className="mt-3 flex h-36 items-end gap-0.5" onMouseLeave={() => setHovered(null)}>
        {days.map((row, index) => (
          <li key={row.day} className="flex h-full min-w-0 flex-1">
            <button
              type="button"
              onMouseEnter={() => setHovered(index)}
              onFocus={() => setHovered(index)}
              onBlur={() => setHovered(null)}
              onClick={() => setHovered(index)}
              aria-label={`${shortDay(row.day)}: ${row.played} finished`}
              className="flex h-full w-full items-end justify-center border-b border-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent2-500 dark:border-border"
            >
              <span
                className={cn('block w-full max-w-[24px] rounded-t bg-brand transition-opacity dark:bg-accent2-500', shown !== index && 'opacity-40')}
                style={{ height: `${Math.max(row.played > 0 ? 2 : 0, (row.played / top) * 100)}%` }}
              />
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-1.5 flex justify-between text-xs text-gray-500 dark:text-muted-foreground">
        <span>{shortDay(days[0].day)}</span>
        {days.length > 1 && <span>{shortDay(days[days.length - 1].day)}</span>}
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-gray-500 dark:text-muted-foreground">
              <th className="py-2 pr-3 font-medium">Day</th>
              <th className="px-3 py-2 text-right font-medium">Members</th>
              <th className="px-3 py-2 text-right font-medium">Visitors</th>
              <th className="px-3 py-2 text-right font-medium">Did not finish</th>
              <th className="py-2 pl-3 text-right font-medium">Average /10</th>
            </tr>
          </thead>
          <tbody>
            {latestFirst.slice(0, 7).map((row) => (
              <tr key={row.day} className="border-t border-gray-100 text-gray-800 dark:border-border dark:text-foreground/90">
                <td className="whitespace-nowrap py-2 pr-3">{shortDay(row.day)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{row.members}</td>
                <td className="px-3 py-2 text-right tabular-nums">{row.guests}</td>
                <td className="px-3 py-2 text-right tabular-nums">{row.dropped}</td>
                <td className="py-2 pl-3 text-right tabular-nums">{row.averageScore ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
