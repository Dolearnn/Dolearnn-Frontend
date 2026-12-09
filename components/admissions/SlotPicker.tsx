'use client';

import { useMemo, useState } from 'react';
import { formatTime, lagosDay } from '@/lib/admissions';
import { cn } from '@/lib/utils';

type Slot = { id: string; startsAt: string; endsAt: string };

/** Pick a day, then a time. Times are shown in Lagos time (WAT). */
export function SlotPicker({ slots, value, onChange }: { slots: Slot[]; value: string; onChange: (slotId: string) => void }) {
  const days = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const slot of slots) {
      const key = lagosDay(slot.startsAt);
      map.set(key, [...(map.get(key) ?? []), slot]);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [slots]);
  const selectedDay = slots.find((slot) => slot.id === value) ? lagosDay(slots.find((slot) => slot.id === value)!.startsAt) : null;
  const [day, setDay] = useState<string | null>(selectedDay ?? days[0]?.[0] ?? null);
  const current = days.find(([key]) => key === day)?.[1] ?? [];

  if (!slots.length) return <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600 dark:bg-muted/40 dark:text-muted-foreground">No open times in the next few weeks. Check again later.</p>;

  return (
    <div className="space-y-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0" role="radiogroup" aria-label="Day">
        {days.map(([key, daySlots]) => {
          const date = new Date(`${key}T12:00:00+01:00`);
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={day === key}
              aria-label={`${date.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' })}, ${daySlots.length} ${daySlots.length === 1 ? 'time' : 'times'}`}
              onClick={() => setDay(key)}
              className={cn(
                'relative flex min-h-[64px] w-16 flex-none flex-col items-center justify-center rounded-xl border text-center transition',
                day === key ? 'border-brand bg-brand text-white dark:border-accent2-500 dark:bg-accent2-500 dark:text-brand' : 'border-gray-200 bg-white text-gray-800 hover:border-brand/40 dark:border-border dark:bg-card dark:text-foreground',
              )}
            >
              <span className="text-xs font-medium opacity-80">{date.toLocaleDateString('en-NG', { weekday: 'short', timeZone: 'Africa/Lagos' })}</span>
              <span className="font-display text-lg font-semibold tabular-nums">{date.toLocaleDateString('en-NG', { day: 'numeric', timeZone: 'Africa/Lagos' })}</span>
              <span className="text-[11px] opacity-70">{date.toLocaleDateString('en-NG', { month: 'short', timeZone: 'Africa/Lagos' })}</span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Time">
        {current.map((slot) => (
          <button
            key={slot.id}
            type="button"
            role="radio"
            aria-checked={value === slot.id}
            onClick={() => onChange(slot.id)}
            className={cn(
              'h-11 rounded-xl border text-sm font-semibold tabular-nums transition',
              value === slot.id ? 'border-brand bg-brand text-white dark:border-accent2-500 dark:bg-accent2-500 dark:text-brand' : 'border-gray-200 bg-white text-gray-800 hover:border-brand/40 dark:border-border dark:bg-card dark:text-foreground',
            )}
          >
            {formatTime(slot.startsAt)}
          </button>
        ))}
      </div>
      <p className="text-xs text-gray-500 dark:text-muted-foreground">Times are Nigerian time (WAT).</p>
    </div>
  );
}
