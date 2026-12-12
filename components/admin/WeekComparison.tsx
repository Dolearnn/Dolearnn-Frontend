'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ChevronRight, Minus } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import StudentsBehindDialog, { type StudentsBehindTarget } from '@/components/admin/StudentsBehindDialog';
import {
  formatChange,
  formatMetric,
  getMetrics,
  groupName,
  metricKeys,
  type ComparedKey,
  type MetricChange,
  type MetricsPeriod,
  type Mover,
} from '@/lib/api/metrics';
import { cn } from '@/lib/utils';

const card = 'rounded-3xl border border-gray-200/80 bg-white dark:border-border dark:bg-card';
const columnsClass = 'lg:grid-cols-[minmax(0,1.3fr)_5.5rem_5.5rem_6.5rem_5.5rem_minmax(0,1fr)_1rem]';

/**
 * Each core number this week against last week, biggest real drop first. Every
 * row opens the students behind it.
 */
export default function WeekComparison({ period }: { period: Exclude<MetricsPeriod, 'month'> }) {
  const query = useQuery({
    queryKey: metricKeys.report(period),
    queryFn: () => getMetrics(period),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
  const [target, setTarget] = useState<StudentsBehindTarget | null>(null);

  if (query.isLoading) return <Skeleton className="h-96 rounded-3xl" />;
  const report = query.data;
  // The tiles above say so when the numbers cannot load.
  if (!report?.comparison) return null;

  const { rows, movers, rules } = report.comparison;
  const labelOf = (key: ComparedKey) => report.definitions.find((item) => item.key === key)?.label ?? key;
  const unitOf = (key: ComparedKey) => rows.find((row) => row.key === key)?.unit ?? 'count';
  const open = (key: ComparedKey, mover?: Mover) =>
    setTarget({
      metric: key,
      label: labelOf(key),
      from: report.current.from,
      to: report.current.to,
      ...(mover?.dimension && mover.group ? { dimension: mover.dimension, group: mover.group } : {}),
    });
  const columns = period === 'week' ? ['This week', 'Last week'] : ['Last week', 'Week before'];

  return (
    <div className="space-y-6">
      <section aria-labelledby="week-comparison-title" className={cn(card, 'overflow-hidden')}>
        <div className="p-4 pb-3 sm:p-6 sm:pb-4">
          <h2 id="week-comparison-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
            {period === 'week' ? 'This week and last week' : 'Last week and the week before'}
          </h2>
          <p className="mt-0.5 text-sm text-gray-500 dark:text-muted-foreground">
            Biggest drops first. Choose a row to see the students.
          </p>
        </div>

        <div
          aria-hidden
          className={cn(
            'hidden gap-3 border-t border-gray-100 px-6 py-2 text-xs font-medium text-gray-500 dark:border-border dark:text-muted-foreground lg:grid',
            columnsClass,
          )}
        >
          <span>Number</span>
          <span className="text-right">{columns[0]}</span>
          <span className="text-right">{columns[1]}</span>
          <span>Change</span>
          <span>8 weeks</span>
          <span>What it means</span>
          <span />
        </div>
        <ul className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border">
          {rows.map((row) => (
            <li key={row.key}>
              <button
                type="button"
                onClick={() => open(row.key)}
                className={cn(
                  'grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 text-left transition-colors hover:bg-gray-50 dark:hover:bg-white/5 sm:px-6',
                  columnsClass,
                )}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-gray-950 dark:text-foreground">{labelOf(row.key)}</span>
                  {row.unit === 'percent' && row.now.denominator !== undefined && (
                    <span className="block text-xs tabular-nums text-gray-500 dark:text-muted-foreground">
                      {row.now.numerator} of {row.now.denominator}
                    </span>
                  )}
                </span>
                <span className="text-right font-display text-lg font-bold tabular-nums text-gray-950 dark:text-foreground">
                  <span className="sr-only">{columns[0]} </span>
                  {formatMetric(row.unit, row.now.value)}
                </span>
                <span className="text-xs tabular-nums text-gray-500 dark:text-muted-foreground lg:text-right lg:text-sm">
                  <span className="lg:sr-only">{columns[1]} </span>
                  {formatMetric(row.unit, row.before.value)}
                </span>
                <span className="justify-self-end lg:justify-self-start">
                  <Change change={row} />
                </span>
                <span className="hidden lg:block">
                  <Sparkline values={row.trend} />
                </span>
                <span className="col-span-2 text-xs text-gray-600 dark:text-muted-foreground lg:col-span-1">{meaning(row)}</span>
                <ChevronRight className="hidden h-4 w-4 text-gray-400 lg:block" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <p className="border-t border-gray-100 px-4 py-3 text-xs leading-5 text-gray-500 dark:border-border dark:text-muted-foreground sm:px-6">
          A change is marked when it is {rules.points} points or more (rates) or {rules.percent}% or more (counts), with at least{' '}
          {rules.students} students behind it. Anything smaller is a normal change.
        </p>
      </section>

      {(movers.drops.length > 0 || movers.rises.length > 0) && (
        <section aria-labelledby="movers-title" className={cn(card, 'p-4 sm:p-6')}>
          <h2 id="movers-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
            Biggest movers
          </h2>
          <div className="mt-3 grid gap-x-8 gap-y-5 md:grid-cols-2">
            {(
              [
                ['Drops', movers.drops],
                ['Rises', movers.rises],
              ] as const
            ).map(([title, list]) => (
              <div key={title}>
                <h3 className="text-sm font-semibold text-gray-900 dark:text-foreground">{title}</h3>
                {list.length === 0 ? (
                  <p className="mt-2 text-sm text-gray-500 dark:text-muted-foreground">None big enough to matter.</p>
                ) : (
                  <ul className="mt-1 divide-y divide-gray-100 dark:divide-border">
                    {list.map((mover) => (
                      <li key={`${mover.key}-${mover.dimension}-${mover.group}`}>
                        <button
                          type="button"
                          onClick={() => open(mover.key, mover)}
                          className="flex w-full items-center gap-3 rounded-xl py-2.5 text-left hover:bg-gray-50 dark:hover:bg-white/5"
                        >
                          <span className="min-w-0 flex-1 text-sm text-gray-800 dark:text-foreground">
                            {labelOf(mover.key)} {mover.flag === 'drop' ? 'fell' : 'rose'} {formatChange(mover)}
                            {among(mover)}
                            <span className="block text-xs tabular-nums text-gray-500 dark:text-muted-foreground">
                              {formatMetric(unitOf(mover.key), mover.before.value)} to{' '}
                              {formatMetric(unitOf(mover.key), mover.now.value)}
                            </span>
                          </span>
                          <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {target && <StudentsBehindDialog target={target} onClose={() => setTarget(null)} />}
    </div>
  );
}

function among(mover: Mover) {
  if (!mover.dimension || !mover.group) return '';
  const name = groupName(mover.dimension, mover.group);
  if (mover.dimension === 'department') return ` among ${name} students`;
  if (mover.dimension === 'class') return ` in ${name} classes`;
  if (mover.dimension === 'subject') return ` in ${name}`;
  if (mover.dimension === 'source' && mover.group === 'direct') return ' among sign-ups who came directly';
  if (mover.dimension === 'source') return ` among sign-ups from ${name}`;
  return ` among students who signed up on a ${name.toLowerCase()}`;
}

function meaning(row: MetricChange) {
  if (row.change === null) return 'Nothing to compare with yet';
  if (row.flag === 'drop') return 'Real drop: open the students';
  if (row.flag === 'rise') return 'Real rise';
  return row.change === 0 ? 'No change' : 'Normal change';
}

function Change({ change }: { change: MetricChange }) {
  if (change.change === null) return <span className="text-sm text-gray-400">–</span>;
  const Icon = change.change < 0 ? ArrowDown : change.change > 0 ? ArrowUp : Minus;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
        change.flag === 'drop' && 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
        change.flag === 'rise' && 'bg-accent2-50 text-accent2-700 dark:bg-accent2-500/15 dark:text-accent2-300',
        !change.flag && 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-muted-foreground',
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      <span className="sr-only">{change.change < 0 ? 'Down' : change.change > 0 ? 'Up' : 'No change'} </span>
      {formatChange(change)}
    </span>
  );
}

/** Eight weeks as a small line; a week with no figure leaves a gap. The last week is marked. */
function Sparkline({ values }: { values: Array<number | null> }) {
  const known = values.filter((value): value is number => value !== null);
  if (known.length < 2) return <span className="text-xs text-gray-400">–</span>;
  const low = Math.min(...known);
  const span = Math.max(...known) - low || 1;
  const point = (value: number, index: number) =>
    [4 + (index * 80) / (values.length - 1), 24 - ((value - low) / span) * 20] as const;
  let path = '';
  values.forEach((value, index) => {
    if (value === null) return;
    const [x, y] = point(value, index);
    const joined = index > 0 && values[index - 1] !== null;
    path += `${joined ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  const last = values[values.length - 1];
  const end = last === null ? null : point(last, values.length - 1);
  return (
    <svg viewBox="0 0 88 28" className="h-7 w-[88px] text-brand dark:text-accent2-400" aria-hidden>
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {end && <circle cx={end[0]} cy={end[1]} r="3.5" fill="currentColor" />}
    </svg>
  );
}
