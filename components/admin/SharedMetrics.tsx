'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMetric, getMetrics, metricKeys, type MetricKey } from '@/lib/api/metrics';
import { cn } from '@/lib/utils';

/*
 * Tiles for the shared admin numbers: this week so far against the same days
 * last week. Every admin page that shows one of these numbers uses this, so
 * the same word always shows the same number.
 */
export default function SharedMetrics({
  keys,
  title = 'This week so far',
  className,
}: {
  keys: MetricKey[];
  title?: string;
  className?: string;
}) {
  const query = useQuery({
    queryKey: metricKeys.report('week'),
    queryFn: () => getMetrics('week'),
    staleTime: 60_000,
    // The rule is "refreshed at least every 5 minutes".
    refetchInterval: 5 * 60_000,
  });
  const [open, setOpen] = useState<MetricKey | null>(null);

  return (
    <section aria-labelledby="shared-metrics-title" className={className}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="shared-metrics-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
          {title}
        </h2>
        {query.data && (
          <p className="text-xs text-gray-500 dark:text-muted-foreground">
            Against the same days last week · updated{' '}
            {new Date(query.data.generatedAt).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' })}
          </p>
        )}
      </div>

      {query.isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {keys.map((key) => (
            <Skeleton key={key} className="h-28 rounded-3xl" />
          ))}
        </div>
      ) : query.isError || !query.data ? (
        <p className="rounded-3xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          These numbers could not load. Refresh to try again.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {keys.map((key) => {
            const definition = query.data.definitions.find((item) => item.key === key);
            if (!definition) return null;
            const now = query.data.current.values[key];
            const before = query.data.previous.values[key];
            const showing = open === key;
            return (
              <div
                key={key}
                className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium text-gray-500 dark:text-muted-foreground">{definition.label}</span>
                  <button
                    type="button"
                    onClick={() => setOpen(showing ? null : key)}
                    aria-expanded={showing}
                    aria-label={`What ${definition.label} means`}
                    className="-m-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/10 dark:hover:text-foreground"
                  >
                    <Info className="h-4 w-4" aria-hidden />
                  </button>
                </div>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-gray-950 dark:text-foreground">
                  {formatMetric(definition.unit, now.value)}
                </p>
                <p className="mt-1 text-xs tabular-nums text-gray-500 dark:text-muted-foreground">
                  {now.denominator !== undefined && definition.unit === 'percent'
                    ? `${now.numerator} of ${now.denominator} · `
                    : ''}
                  Last week {formatMetric(definition.unit, before.value)}
                </p>
                <p className={cn('mt-2 text-xs leading-5 text-gray-600 dark:text-muted-foreground', !showing && 'sr-only')}>
                  {definition.definition}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
