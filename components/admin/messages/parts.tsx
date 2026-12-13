'use client';

import { Bell, Mail, MessageCircle, type LucideIcon } from 'lucide-react';
import type { Channel, Results } from '@/lib/api/messages';
import { cn } from '@/lib/utils';

export const card = 'rounded-3xl border border-gray-200/80 bg-white dark:border-border dark:bg-card';

export const CHANNELS: Record<Channel, { label: string; icon: LucideIcon }> = {
  in_app: { label: 'In the app', icon: Bell },
  email: { label: 'Email', icon: Mail },
  whatsapp: { label: 'WhatsApp', icon: MessageCircle },
};

export const channelNames = (channels: Channel[]) => channels.map((channel) => CHANNELS[channel].label).join(', ');

const DETAIL_NAMES: Record<string, string> = {
  first_name: 'First name',
  weakest_topic: 'Weakest topic',
  score: 'Last score',
};

const detailName = (detail: string) => DETAIL_NAMES[detail] ?? detail.charAt(0).toUpperCase() + detail.slice(1).replace(/_/g, ' ');

export function fillSample(text: string, sample: Record<string, string>) {
  return text.replace(/\{([a-z_]+)\}/g, (whole, name: string) => sample[name] ?? whole);
}

/** Adds {first_name} and friends to the message, at the cursor. */
export function DetailButtons({
  details,
  inputRef,
  onInsert,
}: {
  details: string[];
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onInsert: (next: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Add a detail to the message">
      {details.map((detail) => (
        <button
          key={detail}
          type="button"
          onClick={() => {
            const box = inputRef.current;
            if (!box) return;
            const start = box.selectionStart ?? box.value.length;
            const end = box.selectionEnd ?? start;
            const token = `{${detail}}`;
            onInsert(`${box.value.slice(0, start)}${token}${box.value.slice(end)}`);
            requestAnimationFrame(() => {
              box.focus();
              box.setSelectionRange(start + token.length, start + token.length);
            });
          }}
          className="h-10 rounded-full bg-gray-100 px-3.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-white/5 dark:text-foreground dark:hover:bg-white/10"
        >
          + {detailName(detail)}
        </button>
      ))}
    </div>
  );
}

/** The message as it looks on the learner's notifications page. */
export function PhonePreview({ title, body, cta, note }: { title: string; body: string; cta: string; note?: string }) {
  return (
    <figure>
      <div className="mx-auto w-full max-w-[20rem] rounded-[2rem] border-[6px] border-gray-900 bg-gray-50 p-3 pb-8 dark:border-white/15 dark:bg-background">
        <p className="mb-3 text-center text-xs font-medium text-gray-500 dark:text-muted-foreground">DoLearnn</p>
        <div className="flex gap-3 rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white dark:bg-accent2-500 dark:text-brand">
            <Bell className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-semibold text-gray-950 dark:text-foreground">{title || 'Title'}</p>
            <p className="mt-1 whitespace-pre-line break-words text-sm leading-5 text-gray-700 dark:text-foreground/80">{body || 'Your message'}</p>
            <span className="mt-3 inline-flex h-9 items-center rounded-full bg-brand px-4 text-sm font-semibold text-white dark:bg-accent2-500 dark:text-brand">
              {cta || 'Button'}
            </span>
          </div>
        </div>
      </div>
      {note && <figcaption className="mt-2 text-center text-xs text-gray-500 dark:text-muted-foreground">{note}</figcaption>}
    </figure>
  );
}

const share = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '–');

/** Sent, opened, tapped, acted: four small numbers in a row. */
export function ResultsRow({ results, actedLabel = 'Did it', className }: { results: Results; actedLabel?: string; className?: string }) {
  const cells = [
    ['Sent', results.sent.toLocaleString('en-NG'), null],
    ['Opened', share(results.opened, results.sent), results.opened],
    ['Tapped', share(results.clicked, results.sent), results.clicked],
    [actedLabel, share(results.acted, results.sent), results.acted],
  ] as const;
  return (
    <dl className={cn('grid grid-cols-4 gap-2', className)}>
      {cells.map(([label, value, people]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs leading-4 text-gray-500 dark:text-muted-foreground">{label}</dt>
          <dd className="font-display text-base font-bold tabular-nums text-gray-950 dark:text-foreground">
            {value}
            {people !== null && results.sent > 0 && <span className="sr-only"> ({people} people)</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Two or three choices side by side. */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<readonly [T, string]>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-gray-100 p-1 dark:bg-white/5">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          onClick={() => onChange(key)}
          className={cn(
            'h-11 rounded-xl px-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === key ? 'bg-white text-gray-950 shadow-sm dark:bg-accent2-500 dark:text-brand' : 'text-gray-600 dark:text-muted-foreground',
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function lagosTime(iso: string) {
  return new Date(iso)
    .toLocaleString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Africa/Lagos',
    })
    .replace(':00', '');
}
