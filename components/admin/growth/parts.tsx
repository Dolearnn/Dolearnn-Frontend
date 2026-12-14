'use client';

import { useId, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// Small pieces shared by the three Growth pages.

export const card = 'rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-6';

export const shortDate = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });

export const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Please try again.');

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-gray-900 dark:text-foreground">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs leading-5 text-gray-600 dark:text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function DateField({
  label,
  type = 'datetime-local',
  value,
  onChange,
}: {
  label: string;
  type?: 'date' | 'datetime-local';
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-gray-900 dark:text-foreground">
        {label}
      </label>
      <Input id={id} required type={type} className="block h-12 w-full rounded-xl" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className="rounded-3xl bg-red-50 p-5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
      <p>{what} could not load.</p>
      <button type="button" className="mt-2 min-h-[44px] font-semibold underline" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

export function CopyButton({ text, label, className, variant = 'outline' }: { text: string; label: string; className?: string; variant?: ButtonProps['variant'] }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant={variant}
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        } catch {
          // Clipboard can be blocked; the text is on screen.
        }
      }}
    >
      {copied ? <Check className="mr-2 h-4 w-4 shrink-0" aria-hidden /> : <Copy className="mr-2 h-4 w-4 shrink-0" aria-hidden />}
      {copied ? 'Copied' : label}
    </Button>
  );
}
