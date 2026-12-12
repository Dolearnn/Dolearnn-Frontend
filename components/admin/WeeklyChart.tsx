'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMetric, getMetrics, metricKeys, type ComparedKey, type MetricsPeriod } from '@/lib/api/metrics';
import { cn } from '@/lib/utils';

const CHOICES: ComparedKey[] = ['weeklyActive', 'newSignups', 'activated', 'cameBack'];

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });
}

/** One number over 8 weeks, so one bad week is seen against the trend. */
export default function WeeklyChart({ period }: { period: Exclude<MetricsPeriod, 'month'> }) {
  const [key, setKey] = useState<ComparedKey>('weeklyActive');
  const [hovered, setHovered] = useState<number | null>(null);
  const query = useQuery({
    queryKey: metricKeys.report(period),
    queryFn: () => getMetrics(period),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
  if (query.isLoading) return <Skeleton className="h-96 rounded-3xl" />;
  const report = query.data;
  const comparison = report?.comparison;
  const row = comparison?.rows.find((item) => item.key === key);
  if (!report || !comparison || !row) return null;

  const top = Math.max(1, ...row.trend.map((value) => value ?? 0));
  const shown = hovered ?? row.trend.length - 1;
  const label = (item: ComparedKey) => report.definitions.find((definition) => definition.key === item)?.label ?? item;

  return (
    <section
      aria-labelledby="weekly-chart-title"
      className="flex flex-col rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-6"
    >
      <h2 id="weekly-chart-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
        Week by week
      </h2>
      <p className="mt-0.5 text-sm text-gray-500 dark:text-muted-foreground">
        {period === 'week' ? 'The same days of each week, so the weeks are a fair match.' : 'Full weeks, Monday to Sunday.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Number to show">
        {CHOICES.map((item) => (
          <button
            key={item}
            type="button"
            role="radio"
            aria-checked={key === item}
            onClick={() => setKey(item)}
            className={cn(
              'h-10 rounded-full px-3.5 text-sm font-medium transition-colors',
              key === item
                ? 'bg-brand text-white dark:bg-accent2-500 dark:text-brand'
                : 'bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-muted-foreground',
            )}
          >
            {label(item)}
          </button>
        ))}
      </div>

      <p className="mt-5 text-sm text-gray-600 dark:text-muted-foreground">
        <strong className="font-display text-2xl font-bold tabular-nums text-gray-950 dark:text-foreground">
          {formatMetric(row.unit, row.trend[shown])}
        </strong>{' '}
        week of {shortDate(comparison.weekStarts[shown])}
      </p>
      <ol className="mt-3 flex h-44 items-end gap-0.5" onMouseLeave={() => setHovered(null)}>
        {row.trend.map((value, index) => (
          <li key={comparison.weekStarts[index]} className="flex h-full min-w-0 flex-1 flex-col">
            <button
              type="button"
              onMouseEnter={() => setHovered(index)}
              onFocus={() => setHovered(index)}
              onBlur={() => setHovered(null)}
              onClick={() => setHovered(index)}
              aria-label={`Week of ${shortDate(comparison.weekStarts[index])}: ${value === null ? 'no figure' : formatMetric(row.unit, value)}`}
              className="flex min-h-0 w-full flex-1 items-end justify-center border-b border-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent2-500 dark:border-border"
            >
              {value !== null && (
                <span
                  className={cn(
                    'block w-full max-w-[24px] rounded-t bg-brand transition-opacity dark:bg-accent2-500',
                    shown !== index && 'opacity-40',
                  )}
                  style={{ height: `${Math.max(value > 0 ? 2 : 0, (value / top) * 100)}%` }}
                />
              )}
            </button>
            <span
              aria-hidden
              className="mt-1.5 flex h-4 justify-center whitespace-nowrap text-[11px] text-gray-500 dark:text-muted-foreground"
            >
              {index % 2 === 1 ? shortDate(comparison.weekStarts[index]) : ''}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
