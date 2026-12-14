'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PageHeader from '@/components/dashboard/PageHeader';
import { PageShellSkeleton } from '@/components/dashboard/Skeletons';
import { useToast } from '@/hooks/use-toast';
import { aiSpendKeys, getAiSpend, saveAiLimit, type AiSpend } from '@/lib/api/ai-spend';
import { cn } from '@/lib/utils';

const card = 'rounded-3xl border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card sm:p-6';
const heading = 'font-display text-lg font-bold text-gray-950 dark:text-foreground';
const quiet = 'text-sm text-gray-600 dark:text-muted-foreground';
// Matches the backend (src/features/ai/ai-spend.routes.ts).
const MAX_LIMIT = 10_000;

const dollars = (value: number) =>
  value > 0 && value < 0.01 ? 'under $0.01' : value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const uses = (calls: number) => `${calls.toLocaleString('en-US')} ${calls === 1 ? 'answer' : 'answers'}`;
const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayName = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function LimitForm({ limitUsd }: { limitUsd: number }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [value, setValue] = useState(String(limitUsd));
  const valid = /^\d+$/.test(value) && Number(value) <= MAX_LIMIT;
  const save = useMutation({
    mutationFn: () => saveAiLimit(Number(value)),
    onSuccess: (spend) => {
      queryClient.setQueryData(aiSpendKeys.report, spend);
      setValue(String(spend.limitUsd));
      toast({ title: 'Saved', description: spend.limitUsd === 0 ? 'New AI answers are switched off.' : `The limit is now $${spend.limitUsd} a month.` });
    },
    onError: (error) =>
      toast({ title: 'Could not save', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' }),
  });

  return (
    <form
      className="mt-5 border-t border-gray-100 pt-5 dark:border-border"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) save.mutate();
      }}
    >
      <Label htmlFor="ai-limit" className="text-sm font-medium">
        Monthly limit in US dollars
      </Label>
      <div className="mt-2 flex gap-2">
        <Input
          id="ai-limit"
          inputMode="numeric"
          value={value}
          onChange={(event) => setValue(event.target.value.trim())}
          aria-invalid={!valid}
          aria-describedby="ai-limit-note"
          className="h-11 w-32 rounded-2xl tabular-nums"
        />
        <Button type="submit" className="h-11 rounded-2xl px-5" disabled={!valid || Number(value) === limitUsd || save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
      </div>
      <p id="ai-limit-note" className={cn('mt-2 text-xs', valid ? 'text-gray-500 dark:text-muted-foreground' : 'text-red-700 dark:text-red-400')}>
        {valid ? 'Type 0 to switch new AI answers off.' : `Type a whole number from 0 to ${MAX_LIMIT.toLocaleString('en-US')}.`}
      </p>
    </form>
  );
}

function Days({ days }: { days: AiSpend['days'] }) {
  const [shown, setShown] = useState<number | null>(null);
  const top = Math.max(...days.map((day) => day.costUsd));
  const picked = days[shown ?? days.length - 1];
  return (
    <section className={cn(card, 'relative')} aria-labelledby="ai-days">
      <h2 id="ai-days" className={heading}>Day by day</h2>
      <p className={cn(quiet, 'mt-1 tabular-nums')}>
        {dayName(picked.day)}: {dollars(picked.costUsd)}, {uses(picked.calls)}
      </p>
      <div className="mt-4 flex h-32 items-end gap-0.5 border-b border-gray-200 dark:border-border" aria-hidden onMouseLeave={() => setShown(null)}>
        {days.map((day, index) => (
          <div
            key={day.day}
            className="flex h-full flex-1 items-end justify-center"
            onMouseEnter={() => setShown(index)}
            onClick={() => setShown(index)}
          >
            <div
              className={cn('w-full max-w-[24px] rounded-t bg-brand transition-opacity dark:bg-accent2-500', shown !== null && shown !== index && 'opacity-40')}
              style={{ height: day.costUsd > 0 ? `max(2px, ${(day.costUsd / top) * 100}%)` : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-gray-500 dark:text-muted-foreground" aria-hidden>
        <span>{dayName(days[0].day)}</span>
        {days.length > 1 && <span>Today</span>}
      </div>
      <div className="sr-only">
        <table>
          <caption>AI spending each day this month</caption>
          <tbody>
            {days.map((day) => (
              <tr key={day.day}>
                <th scope="row">{dayName(day.day)}</th>
                <td>{dollars(day.costUsd)}</td>
                <td>{uses(day.calls)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Rows({ id, title, rows }: { id: string; title: string; rows: Array<{ key: string; name: string; costUsd: number; calls: number }> }) {
  return (
    <section className={card} aria-labelledby={id}>
      <h2 id={id} className={heading}>{title}</h2>
      <ul className="mt-3 divide-y divide-gray-100 dark:divide-border">
        {rows.map((row) => (
          <li key={row.key} className="flex items-baseline justify-between gap-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 dark:text-foreground">{row.name}</p>
              <p className="text-xs tabular-nums text-gray-500 dark:text-muted-foreground">{uses(row.calls)}</p>
            </div>
            <p className="text-sm font-semibold tabular-nums text-gray-900 dark:text-foreground">{dollars(row.costUsd)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AdminAiSpendingPage() {
  const query = useQuery({ queryKey: aiSpendKeys.report, queryFn: getAiSpend, staleTime: 30_000 });
  if (query.isLoading) return <PageShellSkeleton />;

  const header = <PageHeader title="AI spending" description="What the AI answers cost, and the most a month may cost." />;
  if (!query.data) {
    return (
      <div className="space-y-6">
        {header}
        <div className="rounded-3xl bg-red-50 p-5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          <p>The AI spending could not load.</p>
          <button type="button" className="mt-2 font-semibold underline" onClick={() => query.refetch()}>Try again</button>
        </div>
      </div>
    );
  }

  const spend = query.data;
  const percent = spend.limitUsd > 0 ? Math.floor((spend.spentUsd / spend.limitUsd) * 100) : 100;
  // From the first month with any AI use, newest first.
  const first = spend.months.findIndex((month) => month.calls > 0);
  const months = (first < 0 ? spend.months.slice(-1) : spend.months.slice(first)).reverse();
  const near = !spend.reached && percent >= spend.warnPercent;
  const status = !spend.enabled
    ? 'AI is not switched on: the server has no AI key.'
    : spend.limitUsd === 0
      ? 'New AI answers are switched off. Saved ones still open.'
      : spend.reached
        ? 'The limit is used up, so new AI answers are paused until next month. Saved ones still open, and result pages show the built-in summary.'
        : near
          ? `${percent}% used. New AI answers pause at the limit.`
          : `${percent}% used. Admins get an alert at ${spend.warnPercent}%, and new AI answers pause at the limit.`;

  return (
    <div className="space-y-6">
      {header}
      <section className={card} aria-labelledby="ai-month">
        <h2 id="ai-month" className={quiet}>{monthName(spend.month)}</h2>
        <p className="mt-1 font-display text-3xl font-extrabold tracking-tight tabular-nums text-gray-950 dark:text-foreground">
          {dollars(spend.spentUsd)}{' '}
          <span className="text-base font-medium tracking-normal text-gray-500 dark:text-muted-foreground">of ${spend.limitUsd.toLocaleString('en-US')}</span>
        </p>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10" aria-hidden>
          <div
            className={cn('h-full rounded-full', spend.reached ? 'bg-red-600' : near ? 'bg-amber-500' : 'bg-accent2-500')}
            style={{ width: `${Math.min(100, percent)}%` }}
          />
        </div>
        <p className={cn('mt-3 text-sm', spend.reached && spend.limitUsd > 0 ? 'font-medium text-red-700 dark:text-red-400' : 'text-gray-600 dark:text-muted-foreground')}>
          {status}
        </p>
        <LimitForm limitUsd={spend.limitUsd} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Rows id="ai-features" title="What it was spent on" rows={spend.features.map((row) => ({ ...row, key: row.feature, name: row.label }))} />
        <Rows
          id="ai-months"
          title="Month by month"
          rows={months.map((row) => ({ ...row, key: row.month, name: monthName(row.month) }))}
        />
      </div>
      {spend.calls > 0 && <Days days={spend.days} />}
      <p className="text-xs text-gray-500 dark:text-muted-foreground">
        Worked out from Anthropic&apos;s prices, counted from 14 December 2026. Anthropic&apos;s own bill is the final figure.
      </p>
    </div>
  );
}
