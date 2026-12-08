'use client';

import Link from 'next/link';
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AlertTriangle, BadgeCheck, CircleHelp, Clock, ExternalLink, FlaskConical, Info, Loader2, ShieldCheck, X } from 'lucide-react';
import type { SourceRef } from '@/lib/api/admissions';
import { checkStatusLabel, formatDate, label, outcomeLabel, sourceTypeLabel, tierLabel, verificationHelp, verificationLabel } from '@/lib/admissions';
import { cn } from '@/lib/utils';

/* ---------------------------------------------------------------------------
 * Surfaces
 * ------------------------------------------------------------------------- */

export const cardClass = 'rounded-3xl border border-gray-200/80 bg-white dark:border-border dark:bg-card';

export function Card({ className, children, as: Tag = 'div' }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' | 'li' }) {
  return <Tag className={cn(cardClass, 'p-4 sm:p-5', className)}>{children}</Tag>;
}

export function SectionTitle({ title, description, action, id }: { title: string; description?: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div className="min-w-0">
        <h2 id={id} className="font-display text-lg font-bold tracking-tight text-gray-950 dark:text-foreground">
          {title}
        </h2>
        {description && <p className="mt-0.5 text-sm text-gray-600 dark:text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageTitle({ title, description, eyebrow, action }: { title: string; description?: ReactNode; eyebrow?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-xs font-semibold text-gray-500 dark:text-muted-foreground">{eyebrow}</p>}
        <h1 className="font-display text-[26px] font-bold leading-tight tracking-tight text-gray-950 [text-wrap:balance] dark:text-foreground lg:text-3xl">
          {title}
        </h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-gray-600 dark:text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** The navy hero card used at the top of the main pages. */
export function Hero({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn('relative overflow-hidden rounded-[28px] bg-brand p-6 text-white sm:p-8', className)}>
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-accent2-400/30 blur-3xl" />
      <div className="relative">{children}</div>
    </section>
  );
}

/* ---------------------------------------------------------------------------
 * Buttons and form fields
 * ------------------------------------------------------------------------- */

const buttonBase =
  'inline-flex items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent2-400 focus-visible:ring-offset-2';

export const buttonStyles = {
  primary: cn(buttonBase, 'h-12 bg-brand px-5 text-white hover:bg-brand-600 dark:bg-accent2-500 dark:text-brand dark:hover:bg-accent2-400'),
  secondary: cn(buttonBase, 'h-12 border border-gray-300 bg-white px-5 text-gray-800 hover:bg-gray-50 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted'),
  mint: cn(buttonBase, 'h-12 bg-accent2-400 px-5 text-brand hover:bg-accent2-300'),
  ghost: cn(buttonBase, 'h-11 px-3 text-gray-700 hover:bg-gray-100 dark:text-foreground dark:hover:bg-muted'),
  danger: cn(buttonBase, 'h-12 bg-red-600 px-5 text-white hover:bg-red-700'),
  small: cn(buttonBase, 'h-11 rounded-xl border border-gray-300 bg-white px-3.5 text-gray-800 hover:bg-gray-50 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted'),
  smallPrimary: cn(buttonBase, 'h-11 rounded-xl bg-brand px-3.5 text-white hover:bg-brand-600 dark:bg-accent2-500 dark:text-brand'),
  smallDanger: cn(buttonBase, 'h-11 rounded-xl border border-red-200 bg-white px-3.5 text-red-700 hover:bg-red-50 dark:border-red-900 dark:bg-card dark:text-red-400'),
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonStyles; loading?: boolean; block?: boolean };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', loading, block, className, children, disabled, type = 'button', ...props },
  ref,
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} className={cn(buttonStyles[variant], block && 'w-full', className)} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export function ButtonLink({ href, variant = 'primary', block, className, children }: { href: string; variant?: keyof typeof buttonStyles; block?: boolean; className?: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn(buttonStyles[variant], block && 'w-full', className)}>
      {children}
    </Link>
  );
}

const fieldBase =
  'w-full rounded-2xl border border-gray-300 bg-white px-3.5 text-base text-gray-900 placeholder:text-gray-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:opacity-60 dark:border-border dark:bg-background dark:text-foreground sm:text-sm';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(fieldBase, 'h-12', className)} {...props} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...props }, ref) {
  return (
    <select ref={ref} className={cn(fieldBase, 'h-12 pr-8', className)} {...props}>
      {children}
    </select>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(fieldBase, 'min-h-[96px] py-3', className)} {...props} />;
});

export function Field({ label: text, hint, error, children, htmlFor, className }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; htmlFor?: string; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-800 dark:text-foreground">
        {text}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-gray-500 dark:text-muted-foreground">{hint}</p>}
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

/** A pill-shaped toggle, used for multi-select choices such as states. */
export function Chip({ active, onClick, children, disabled }: { active: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'min-h-[44px] rounded-full border px-4 text-sm font-medium transition active:scale-[0.97]',
        active
          ? 'border-brand bg-brand text-white dark:border-accent2-500 dark:bg-accent2-500 dark:text-brand'
          : 'border-gray-300 bg-white text-gray-700 hover:border-brand/50 dark:border-border dark:bg-card dark:text-foreground',
      )}
    >
      {children}
    </button>
  );
}

/** Horizontal tabs that scroll on phones. */
export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: Array<{ key: T; label: string; count?: number }>; value: T; onChange: (key: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cn('-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0', className)}>
      {tabs.map((tab) => (
        <button
          key={tab.key}
          role="tab"
          type="button"
          aria-selected={value === tab.key}
          onClick={() => onChange(tab.key)}
          className={cn(
            'min-h-[44px] flex-none rounded-full px-4 text-sm font-semibold transition',
            value === tab.key
              ? 'bg-brand text-white dark:bg-accent2-500 dark:text-brand'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-muted dark:text-foreground',
          )}
        >
          {tab.label}
          {tab.count !== undefined && <span className="ml-1.5 tabular-nums opacity-70">{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Data trust: verification, sources, demo data
 * ------------------------------------------------------------------------- */

const verificationStyle: Record<string, string> = {
  OFFICIAL: 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30',
  VERIFIED: 'bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
  UNVERIFIED: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
  OUTDATED: 'bg-orange-50 text-orange-800 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/30',
};

const verificationIcon: Record<string, typeof ShieldCheck> = {
  OFFICIAL: ShieldCheck,
  VERIFIED: BadgeCheck,
  UNVERIFIED: CircleHelp,
  OUTDATED: Clock,
};

export function VerificationBadge({ status, className }: { status: string | null | undefined; className?: string }) {
  if (!status) return null;
  const Icon = verificationIcon[status] ?? CircleHelp;
  return (
    <span
      title={verificationHelp[status]}
      className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset', verificationStyle[status] ?? verificationStyle.UNVERIFIED, className)}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {verificationLabel[status] ?? status}
    </span>
  );
}

export function DemoTag({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-800 ring-1 ring-inset ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/30', className)}>
      <FlaskConical className="h-3.5 w-3.5" aria-hidden />
      Sample data
    </span>
  );
}

export function DemoBanner({ className }: { className?: string }) {
  return (
    <div role="note" className={cn('flex gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-3.5 text-sm text-violet-900 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-200', className)}>
      <FlaskConical className="mt-0.5 h-4 w-4 flex-none" aria-hidden />
      <p>
        <span className="font-semibold">This is invented sample data</span> for trying out DoLearnn Admissions. It is not a real institution and must not be used for decisions.
      </p>
    </div>
  );
}

/** Where a record came from, and when it was collected or checked. */
export function SourceLine({ source, verification, lastVerifiedAt, collectedAt, className }: { source: SourceRef | null | undefined; verification?: string | null; lastVerifiedAt?: string | null; collectedAt?: string | null; className?: string }) {
  const when = lastVerifiedAt ? `checked ${formatDate(lastVerifiedAt)}` : collectedAt ? `collected ${formatDate(collectedAt)}` : null;
  return (
    <div className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500 dark:text-muted-foreground', className)}>
      {verification && <VerificationBadge status={verification} />}
      {source ? (
        <span className="min-w-0">
          Source:{' '}
          {source.url ? (
            <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-medium text-brand underline-offset-2 hover:underline dark:text-accent2-400">
              {source.title}
              <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          ) : (
            <span className="font-medium text-gray-700 dark:text-foreground">{source.title}</span>
          )}
          {source.sourceType && <span> ({label(sourceTypeLabel, source.sourceType)})</span>}
        </span>
      ) : (
        <span>No source recorded yet</span>
      )}
      {when && <span>· {when}</span>}
    </div>
  );
}

export function Notice({ tone = 'info', title, children, className }: { tone?: 'info' | 'warning' | 'success' | 'danger'; title?: string; children?: ReactNode; className?: string }) {
  const styles = {
    info: 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-100',
    warning: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100',
    danger: 'border-red-200 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100',
  }[tone];
  const Icon = tone === 'warning' || tone === 'danger' ? AlertTriangle : tone === 'success' ? BadgeCheck : Info;
  return (
    <div role={tone === 'danger' ? 'alert' : 'note'} className={cn('flex gap-3 rounded-2xl border p-3.5 text-sm', styles, className)}>
      <Icon className="mt-0.5 h-4 w-4 flex-none" aria-hidden />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5')}>{children}</div>}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Outcomes and tiers
 * ------------------------------------------------------------------------- */

const outcomeStyle: Record<string, string> = {
  ELIGIBLE: 'bg-emerald-600 text-white',
  NOT_ELIGIBLE: 'bg-red-600 text-white',
  INCOMPLETE: 'bg-amber-500 text-white',
  UNABLE_TO_VERIFY: 'bg-gray-600 text-white',
};

export function OutcomeBadge({ outcome, size = 'sm' }: { outcome: string; size?: 'sm' | 'lg' }) {
  return (
    <span className={cn('inline-flex items-center rounded-full font-semibold', size === 'lg' ? 'px-3.5 py-1.5 text-sm' : 'px-2.5 py-0.5 text-xs', outcomeStyle[outcome] ?? outcomeStyle.UNABLE_TO_VERIFY)}>
      {outcomeLabel[outcome] ?? outcome}
    </span>
  );
}

const checkStyle: Record<string, string> = {
  MET: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300',
  NOT_MET: 'bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-300',
  MISSING: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
  PENDING: 'bg-sky-50 text-sky-800 dark:bg-sky-500/10 dark:text-sky-300',
  UNKNOWN: 'bg-gray-100 text-gray-700 dark:bg-muted dark:text-muted-foreground',
  MANUAL: 'bg-gray-100 text-gray-700 dark:bg-muted dark:text-muted-foreground',
  WARNING: 'bg-orange-50 text-orange-800 dark:bg-orange-500/10 dark:text-orange-300',
};

export function CheckStatus({ status }: { status: string }) {
  return <span className={cn('inline-flex flex-none items-center rounded-full px-2 py-0.5 text-xs font-semibold', checkStyle[status] ?? checkStyle.UNKNOWN)}>{checkStatusLabel[status] ?? status}</span>;
}

const tierStyle: Record<string, string> = {
  COMPETITIVE: 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30',
  REACH: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
  ALTERNATIVE: 'bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
};

export function TierBadge({ tier }: { tier: string }) {
  return <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', tierStyle[tier] ?? tierStyle.ALTERNATIVE)}>{tierLabel[tier] ?? tier}</span>;
}

export function StatusPill({ children, tone = 'gray' }: { children: ReactNode; tone?: 'gray' | 'green' | 'amber' | 'red' | 'blue' | 'violet' }) {
  const styles = {
    gray: 'bg-gray-100 text-gray-700 dark:bg-muted dark:text-muted-foreground',
    green: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
    red: 'bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-300',
    blue: 'bg-sky-50 text-sky-800 dark:bg-sky-500/10 dark:text-sky-300',
    violet: 'bg-violet-50 text-violet-800 dark:bg-violet-500/10 dark:text-violet-300',
  }[tone];
  return <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', styles)}>{children}</span>;
}

/* ---------------------------------------------------------------------------
 * States
 * ------------------------------------------------------------------------- */

export function EmptyState({ icon: Icon = Info, title, children, action }: { icon?: typeof Info; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={cn(cardClass, 'flex flex-col items-center px-6 py-10 text-center')}>
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent2-100 text-brand dark:bg-accent2-500/20 dark:text-accent2-400">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <p className="font-display text-base font-bold text-gray-950 dark:text-foreground">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-gray-600 dark:text-muted-foreground">{children}</div>}
      {action && <div className="mt-5 w-full max-w-xs">{action}</div>}
    </div>
  );
}

export function LoadingCards({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid gap-3', className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={cn(cardClass, 'h-28 animate-pulse bg-gray-50 dark:bg-muted/40')} />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className={cn(cardClass, 'flex flex-col items-center px-6 py-10 text-center')} role="alert">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/10">
        <AlertTriangle className="h-6 w-6" aria-hidden />
      </span>
      <p className="font-display text-base font-bold text-gray-950 dark:text-foreground">We could not load this</p>
      <p className="mt-1 max-w-md text-sm text-gray-600 dark:text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** A label/value row for detail lists. */
export function Detail({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-gray-100 py-2.5 text-sm last:border-0 dark:border-border">
      <dt className="text-gray-500 dark:text-muted-foreground">{term}</dt>
      <dd className="text-right font-medium text-gray-900 dark:text-foreground">{children}</dd>
    </div>
  );
}

export function Stat({ label: text, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className={cn(cardClass, 'p-4')}>
      <p className="text-xs font-semibold text-gray-500 dark:text-muted-foreground">{text}</p>
      <p className="mt-1 font-display text-2xl font-bold tabular-nums text-gray-950 dark:text-foreground">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-gray-500 dark:text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** A bottom sheet on phones, a centred dialog on larger screens. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative max-h-[90vh] w-full overflow-y-auto rounded-t-[28px] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl dark:bg-card sm:max-w-lg sm:rounded-[28px]">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-gray-950 dark:text-foreground">{title}</h2>
          <button type="button" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-muted" aria-label="Close">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
