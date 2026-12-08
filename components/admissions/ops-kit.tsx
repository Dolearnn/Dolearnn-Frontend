'use client';

import { useMemo, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiFetch } from '@/lib/api/client';
import type { Loose, Paged } from '@/lib/api/admissions';
import { Button } from '@/components/admissions/ui';
import { errorMessage } from '@/lib/admissions';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

/*
 * Small helpers shared by the console operations pages and the consultant
 * workspace.
 */

function qs(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') search.set(key, String(value));
  const text = search.toString();
  return text ? `?${text}` : '';
}

/** Paged console lists (the shared `manage` wrappers fix the page size and skip some filters). */
export const opsApi = {
  consultants: (status: string, page: number) => apiFetch<Paged<Loose>>(`/admissions/manage/consultants${qs({ status, page, pageSize: 50 })}`),
  reviews: (page: number) => apiFetch<Paged<Loose>>(`/admissions/manage/reviews${qs({ page, pageSize: 50 })}`),
  students: (q: string, page: number) => apiFetch<Paged<Loose>>(`/admissions/manage/students${qs({ q, page, pageSize: 30 })}`),
  tickets: (status: string, kind: string, page: number) => apiFetch<Paged<Loose>>(`/admissions/manage/tickets${qs({ status, kind, page, pageSize: 30 })}`),
  audit: (action: string, page: number) => apiFetch<Paged<Loose>>(`/admissions/manage/audit${qs({ action, page, pageSize: 50 })}`),
};

/** A mutation that shows a toast on success or failure and refreshes every admissions query. */
export function useAdmAction<TInput, TResult>(fn: (input: TInput) => Promise<TResult>, success: string | ((result: TResult) => string), onDone?: (result: TResult) => void) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (result) => {
      toast({ title: typeof success === 'function' ? success(result) : success });
      queryClient.invalidateQueries({ queryKey: ['adm'] });
      onDone?.(result);
    },
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });
}

export function Pager({ page, total, pageSize, onChange }: { page: number; total: number; pageSize: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="mt-5 flex items-center justify-between gap-3">
      <Button variant="small" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span className="text-sm tabular-nums text-gray-600 dark:text-muted-foreground">
        Page {page} of {pages}
      </span>
      <Button variant="small" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </div>
  );
}

/** A labelled on/off switch with a 44px tap target. */
export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (value: boolean) => void; label: string; hint?: ReactNode; disabled?: boolean }) {
  return (
    <label className={cn('flex min-h-[44px] cursor-pointer items-center justify-between gap-4', disabled && 'cursor-not-allowed opacity-60')}>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-gray-800 dark:text-foreground">{label}</span>
        {hint && <span className="block text-xs text-gray-500 dark:text-muted-foreground">{hint}</span>}
      </span>
      <span className="relative inline-flex flex-none items-center">
        <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
        <span className="h-7 w-12 rounded-full bg-gray-300 transition peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-accent2-400 dark:bg-muted dark:peer-checked:bg-accent2-500" />
        <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

const colors = ['#044272', '#2FB87F', '#D97706', '#7C3AED', '#DC2626', '#0891B2', '#DB2777', '#65A30D'];

const eventLabel: Record<string, string> = {
  INSTITUTION_VIEW: 'Institution views',
  COURSE_VIEW: 'Course views',
  CUTOFF_VIEW: 'Cut-off views',
  INSTITUTION_COMPARE: 'Comparisons',
  INSTITUTION_SEARCH: 'Institution searches',
  COURSE_SEARCH: 'Course searches',
  RECOMMENDATIONS: 'Recommendation runs',
  AGGREGATE_CALCULATED: 'Aggregate calculations',
  ANALYST_QUESTION: 'Analyst questions',
};

export const eventName = (key: string) => eventLabel[key] ?? key.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/** Daily counts per event kind, one line per kind. Rows look like { day, KIND: count }. */
export function DailyChart({ rows }: { rows: Array<Record<string, string | number>> }) {
  const { data, keys } = useMemo(() => {
    const keys = Array.from(new Set(rows.flatMap((row) => Object.keys(row).filter((key) => key !== 'day'))));
    const data = [...rows]
      .sort((a, b) => String(a.day).localeCompare(String(b.day)))
      .map((row) => ({ ...Object.fromEntries(keys.map((key) => [key, 0])), ...row, label: new Date(`${row.day}T12:00:00Z`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) }));
    return { data, keys };
  }, [rows]);

  if (!data.length) return <p className="rounded-2xl bg-gray-50 p-4 text-sm text-gray-600 dark:bg-muted/40 dark:text-muted-foreground">No activity recorded in this period yet.</p>;

  return (
    <div>
      <div className="h-64 w-full" role="img" aria-label="Daily activity">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
            <Tooltip contentStyle={{ borderRadius: 16, fontSize: 13 }} />
            {keys.map((key, index) => (
              <Line key={key} type="monotone" dataKey={key} name={eventName(key)} stroke={colors[index % colors.length]} strokeWidth={2.5} dot={{ r: 3 }} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600 dark:text-muted-foreground">
        {keys.map((key, index) => (
          <li key={key} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: colors[index % colors.length] }} />
            {eventName(key)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tone for a booking or payment status pill. */
export function statusTone(status: string): 'gray' | 'green' | 'amber' | 'red' | 'blue' | 'violet' {
  if (['CONFIRMED', 'PAID', 'APPROVED', 'RESOLVED', 'COMPLETED', 'OPEN_SLOT'].includes(status)) return 'green';
  if (['PENDING_PAYMENT', 'PENDING', 'UNPAID', 'REFUND_PENDING', 'IN_PROGRESS'].includes(status)) return 'amber';
  if (['CANCELLED', 'FAILED', 'REJECTED', 'SUSPENDED', 'NO_SHOW'].includes(status)) return 'red';
  if (['REFUNDED', 'OPEN'].includes(status)) return 'blue';
  return 'gray';
}
