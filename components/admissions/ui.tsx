'use client';

import Link from 'next/link';
import { forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AlertTriangle, BadgeCheck, ChevronRight, CircleHelp, Clock, ExternalLink, FlaskConical, Info, Loader2, ShieldCheck, X } from 'lucide-react';
import type { SourceRef } from '@/lib/api/admissions';
import { checkStatusLabel, formatDate, label, outcomeLabel, sourceTypeLabel, tierLabel, verificationHelp, verificationLabel } from '@/lib/admissions';
import { cn } from '@/lib/utils';

/* ---------------------------------------------------------------------------
 * Surfaces
 *
 * One quiet surface: a hairline border with a barely-there shadow. Lists go in
 * one grouped surface with dividers rather than a stack of separate cards.
 * ------------------------------------------------------------------------- */

export const cardClass = 'rounded-[20px] border border-gray-200/70 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-border dark:bg-card dark:shadow-none';

export function Card({ className, children, as: Tag = 'div' }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' | 'li' }) {
  return <Tag className={cn(cardClass, 'p-4 sm:p-5', className)}>{children}</Tag>;
}

export function SectionTitle({ title, description, action, id }: { title: string; description?: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-2.5 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
      <div className="min-w-0">
        <h2 id={id} className="font-display text-[15px] font-semibold tracking-tight text-gray-950 dark:text-foreground sm:text-base">
          {title}
        </h2>
        {description && <p className="mt-0.5 text-[13px] leading-relaxed text-gray-500 [text-wrap:pretty] dark:text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageTitle({ title, description, eyebrow, action }: { title: string; description?: ReactNode; eyebrow?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col items-start gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 self-stretch sm:self-auto">
        {eyebrow && <p className="mb-1 text-xs font-medium text-gray-500 dark:text-muted-foreground">{eyebrow}</p>}
        <h1 className="font-display text-[22px] font-semibold leading-[1.2] tracking-[-0.01em] text-gray-950 [text-wrap:balance] dark:text-foreground sm:text-[26px] lg:text-[28px]">
          {title}
        </h1>
        {description && <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-gray-500 [text-wrap:pretty] dark:text-muted-foreground sm:text-sm">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** The navy panel used once or twice per page for the main message. */
export function Hero({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn('relative overflow-hidden rounded-3xl bg-brand px-5 py-6 text-white sm:px-8 sm:py-8', className)}>
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full bg-accent2-400/20 blur-3xl" />
      <div className="relative">{children}</div>
    </section>
  );
}

/** Rows in one card, split by hairlines. On wide screens the rows can flow into two or three columns. */
export function ListGroup({ children, className, label: ariaLabel, columns = 1 }: { children: ReactNode; className?: string; label?: string; columns?: 1 | 2 | 3 }) {
  if (columns === 1)
    return (
      <ul aria-label={ariaLabel} className={cn(cardClass, 'divide-y divide-gray-100 overflow-hidden dark:divide-border', className)}>
        {children}
      </ul>
    );
  return (
    <div className={cn(cardClass, 'overflow-hidden', className)}>
      <ul
        aria-label={ariaLabel}
        className={cn(
          // -mb-px tucks the last row's hairline under the card edge.
          '-mb-px grid grid-cols-1 [&>li]:border-b [&>li]:border-gray-100 dark:[&>li]:border-border',
          columns === 2
            ? 'lg:grid-cols-2 lg:[&>li:nth-child(odd)]:border-r'
            : 'md:grid-cols-2 md:[&>li:nth-child(odd)]:border-r lg:grid-cols-3 lg:[&>li]:border-r lg:[&>li:nth-child(3n)]:border-r-0',
          '[&>li:last-child]:border-r-0',
        )}
      >
        {children}
      </ul>
    </div>
  );
}

/** A tappable row inside a ListGroup. */
export function ListRow({
  href,
  icon: Icon,
  title,
  description,
  meta,
  trailing,
}: {
  href: string;
  icon?: typeof Info;
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <li>
      <Link href={href} className="group flex min-h-[56px] items-center gap-3 px-4 py-3 transition-colors hover:bg-gray-50 active:bg-gray-100 dark:hover:bg-muted/50">
        {Icon && (
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[10px] bg-brand-50 text-brand dark:bg-brand/30 dark:text-accent2-300">
            <Icon className="h-[18px] w-[18px]" aria-hidden />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-snug text-gray-950 dark:text-foreground">{title}</span>
          {description && <span className="mt-0.5 block text-[13px] leading-snug text-gray-500 [text-wrap:pretty] dark:text-muted-foreground">{description}</span>}
          {meta && <span className="mt-1.5 flex flex-wrap items-center gap-1.5">{meta}</span>}
        </span>
        {trailing}
        <ChevronRight className="h-4 w-4 flex-none text-gray-300 transition-transform group-hover:translate-x-0.5 dark:text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

/* ---------------------------------------------------------------------------
 * Buttons and form fields
 * ------------------------------------------------------------------------- */

const buttonBase =
  'inline-flex items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent2-400 focus-visible:ring-offset-2';

const quietBorder = 'border border-gray-200 bg-white text-gray-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-gray-300 hover:bg-gray-50 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted';

export const buttonStyles = {
  primary: cn(buttonBase, 'h-11 bg-brand px-4 text-white hover:bg-brand-600 dark:bg-accent2-500 dark:text-brand dark:hover:bg-accent2-400'),
  secondary: cn(buttonBase, 'h-11 px-4', quietBorder),
  mint: cn(buttonBase, 'h-11 bg-accent2-400 px-4 text-brand hover:bg-accent2-300'),
  ghost: cn(buttonBase, 'h-10 px-3 text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-foreground dark:hover:bg-muted'),
  danger: cn(buttonBase, 'h-11 bg-red-600 px-4 text-white hover:bg-red-700'),
  small: cn(buttonBase, 'h-10 rounded-[10px] px-3 text-[13px]', quietBorder),
  smallPrimary: cn(buttonBase, 'h-10 rounded-[10px] bg-brand px-3 text-[13px] text-white hover:bg-brand-600 dark:bg-accent2-500 dark:text-brand'),
  smallDanger: cn(buttonBase, 'h-10 rounded-[10px] border border-red-200 bg-white px-3 text-[13px] text-red-700 hover:bg-red-50 dark:border-red-900 dark:bg-card dark:text-red-400'),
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

// 16px text on phones stops iOS from zooming into the field on focus.
const fieldBase =
  'w-full rounded-xl border border-gray-300/80 bg-white px-3.5 text-base text-gray-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-[border-color,box-shadow] placeholder:text-gray-400 focus:border-brand focus:outline-none focus:ring-[3px] focus:ring-brand/10 disabled:opacity-60 dark:border-border dark:bg-background dark:text-foreground sm:text-sm';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(fieldBase, 'h-11', className)} {...props} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...props }, ref) {
  return (
    <select ref={ref} className={cn(fieldBase, 'h-11 pr-8', className)} {...props}>
      {children}
    </select>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(fieldBase, 'min-h-[96px] py-2.5 leading-relaxed', className)} {...props} />;
});

export function Field({ label: text, hint, error, children, htmlFor, className }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; htmlFor?: string; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-[13px] font-medium text-gray-700 dark:text-foreground">
        {text}
      </label>
      {children}
      {hint && !error && <p className="text-xs leading-relaxed text-gray-500 dark:text-muted-foreground">{hint}</p>}
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

/** A pill-shaped toggle, used for filters and multi-select choices. */
export function Chip({ active, onClick, children, disabled }: { active: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'min-h-[40px] flex-none rounded-full border px-3.5 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] disabled:opacity-50',
        active
          ? 'border-brand bg-brand text-white dark:border-accent2-500 dark:bg-accent2-500 dark:text-brand'
          : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:text-gray-900 dark:border-border dark:bg-card dark:text-foreground',
      )}
    >
      {children}
    </button>
  );
}

/** Underlined tabs that scroll sideways on phones. */
export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: Array<{ key: T; label: string; count?: number }>; value: T; onChange: (key: T) => void; className?: string }) {
  return (
    <div
      role="tablist"
      className={cn('-mx-4 flex gap-5 overflow-x-auto border-b border-gray-200/80 px-4 [scrollbar-width:none] dark:border-border sm:mx-0 sm:gap-6 sm:px-0 [&::-webkit-scrollbar]:hidden', className)}
    >
      {tabs.map((tab) => {
        const selected = value === tab.key;
        return (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={selected}
            onClick={() => onChange(tab.key)}
            className={cn(
              'relative min-h-[44px] flex-none whitespace-nowrap text-sm font-medium transition-colors',
              "after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:rounded-full after:transition-colors after:content-['']",
              selected
                ? 'text-gray-950 after:bg-brand dark:text-foreground dark:after:bg-accent2-400'
                : 'text-gray-500 after:bg-transparent hover:text-gray-800 dark:text-muted-foreground dark:hover:text-foreground',
            )}
          >
            {tab.label}
            {tab.count !== undefined && <span className={cn('ml-1.5 text-xs tabular-nums', selected ? 'text-gray-500' : 'text-gray-400')}>{tab.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Section navigation for a workspace: underlined links that stick under the header on phones. */
export function NavTabs({ items, pathname, label: ariaLabel, className }: { items: Array<{ href: string; label: string; exact?: boolean }>; pathname: string; label: string; className?: string }) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const current = listRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [pathname]);
  return (
    <nav aria-label={ariaLabel} className={cn('sticky top-14 z-30 -mx-4 mb-5 bg-gray-50/90 backdrop-blur-xl print:hidden dark:bg-background/90 sm:static sm:mx-0 sm:mb-6 sm:bg-transparent sm:backdrop-blur-none', className)}>
      <div ref={listRef} className="flex gap-5 overflow-x-auto border-b border-gray-200/80 px-4 [scrollbar-width:none] dark:border-border sm:flex-wrap sm:gap-x-6 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex min-h-[44px] flex-none items-center whitespace-nowrap text-sm font-medium transition-colors',
                "after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:rounded-full after:content-['']",
                active
                  ? 'text-gray-950 after:bg-brand dark:text-foreground dark:after:bg-accent2-400'
                  : 'text-gray-500 hover:text-gray-800 dark:text-muted-foreground dark:hover:text-foreground',
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/* ---------------------------------------------------------------------------
 * Data trust: verification, sources, demo data
 * ------------------------------------------------------------------------- */

const tagBase = 'inline-flex flex-none items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-4';

const verificationStyle: Record<string, string> = {
  OFFICIAL: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  VERIFIED: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
  UNVERIFIED: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
  OUTDATED: 'bg-orange-50 text-orange-800 dark:bg-orange-500/10 dark:text-orange-300',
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
    <span title={verificationHelp[status]} className={cn(tagBase, verificationStyle[status] ?? verificationStyle.UNVERIFIED, className)}>
      <Icon className="h-3 w-3" aria-hidden />
      {verificationLabel[status] ?? status}
    </span>
  );
}

export function DemoTag({ className }: { className?: string }) {
  return (
    <span className={cn(tagBase, 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300', className)}>
      <FlaskConical className="h-3 w-3" aria-hidden />
      Sample data
    </span>
  );
}

export function DemoBanner({ className }: { className?: string }) {
  return (
    <div role="note" className={cn('flex gap-2.5 rounded-xl border border-violet-200/70 bg-violet-50/70 px-3.5 py-3 text-[13px] leading-relaxed text-violet-900 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-200', className)}>
      <FlaskConical className="mt-0.5 h-4 w-4 flex-none" aria-hidden />
      <p>
        <span className="font-semibold">Sample data.</span> This institution is invented for trying out DoLearnn Admissions. Do not use it for decisions.
      </p>
    </div>
  );
}

/** Where a record came from, and when it was collected or checked. */
export function SourceLine({ source, verification, lastVerifiedAt, collectedAt, className }: { source: SourceRef | null | undefined; verification?: string | null; lastVerifiedAt?: string | null; collectedAt?: string | null; className?: string }) {
  const when = lastVerifiedAt ? `Checked ${formatDate(lastVerifiedAt)}` : collectedAt ? `Collected ${formatDate(collectedAt)}` : null;
  return (
    <div className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-relaxed text-gray-500 dark:text-muted-foreground', className)}>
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
      {when && <span className="w-full sm:w-auto">{when}</span>}
    </div>
  );
}

export function Notice({ tone = 'info', title, children, className }: { tone?: 'info' | 'warning' | 'success' | 'danger'; title?: string; children?: ReactNode; className?: string }) {
  const styles = {
    info: 'border-sky-200/70 bg-sky-50/70 text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-100',
    warning: 'border-amber-200/70 bg-amber-50/70 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100',
    success: 'border-emerald-200/70 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100',
    danger: 'border-red-200/70 bg-red-50/70 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100',
  }[tone];
  const Icon = tone === 'warning' || tone === 'danger' ? AlertTriangle : tone === 'success' ? BadgeCheck : Info;
  return (
    <div role={tone === 'danger' ? 'alert' : 'note'} className={cn('flex gap-2.5 rounded-xl border px-3.5 py-3 text-[13px] leading-relaxed', styles, className)}>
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
    <span className={cn('inline-flex flex-none items-center rounded-full font-semibold', size === 'lg' ? 'px-3 py-1 text-[13px]' : 'px-2 py-0.5 text-[11px] leading-4', outcomeStyle[outcome] ?? outcomeStyle.UNABLE_TO_VERIFY)}>
      {outcomeLabel[outcome] ?? outcome}
    </span>
  );
}

const checkStyle: Record<string, string> = {
  MET: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  NOT_MET: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
  MISSING: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
  PENDING: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
  UNKNOWN: 'bg-gray-100 text-gray-600 dark:bg-muted dark:text-muted-foreground',
  MANUAL: 'bg-gray-100 text-gray-600 dark:bg-muted dark:text-muted-foreground',
  WARNING: 'bg-orange-50 text-orange-800 dark:bg-orange-500/10 dark:text-orange-300',
};

export function CheckStatus({ status }: { status: string }) {
  return <span className={cn(tagBase, checkStyle[status] ?? checkStyle.UNKNOWN)}>{checkStatusLabel[status] ?? status}</span>;
}

const tierStyle: Record<string, string> = {
  COMPETITIVE: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  REACH: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
  ALTERNATIVE: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
};

export function TierBadge({ tier }: { tier: string }) {
  return <span className={cn(tagBase, tierStyle[tier] ?? tierStyle.ALTERNATIVE)}>{tierLabel[tier] ?? tier}</span>;
}

export function StatusPill({ children, tone = 'gray' }: { children: ReactNode; tone?: 'gray' | 'green' | 'amber' | 'red' | 'blue' | 'violet' }) {
  const styles = {
    gray: 'bg-gray-100 text-gray-600 dark:bg-muted dark:text-muted-foreground',
    green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
    red: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
    blue: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
    violet: 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300',
  }[tone];
  return <span className={cn(tagBase, styles)}>{children}</span>;
}

/* ---------------------------------------------------------------------------
 * States
 * ------------------------------------------------------------------------- */

export function EmptyState({ icon: Icon = Info, title, children, action }: { icon?: typeof Info; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={cn(cardClass, 'flex flex-col items-center px-5 py-8 text-center')}>
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-500 dark:bg-muted dark:text-muted-foreground">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="text-[15px] font-semibold text-gray-950 dark:text-foreground">{title}</p>
      {children && <div className="mt-1 max-w-sm text-[13px] leading-relaxed text-gray-500 [text-wrap:pretty] dark:text-muted-foreground">{children}</div>}
      {action && <div className="mt-4 w-full max-w-xs">{action}</div>}
    </div>
  );
}

export function LoadingCards({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid gap-2.5', className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={cn(cardClass, 'h-20 animate-pulse bg-gray-50 dark:bg-muted/40')} />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className={cn(cardClass, 'flex flex-col items-center px-5 py-8 text-center')} role="alert">
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-500/10">
        <AlertTriangle className="h-5 w-5" aria-hidden />
      </span>
      <p className="text-[15px] font-semibold text-gray-950 dark:text-foreground">This did not load</p>
      <p className="mt-1 max-w-sm text-[13px] text-gray-500 dark:text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="small" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** A label/value row for detail lists. */
export function Detail({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-gray-100 py-2.5 text-[13px] last:border-0 dark:border-border sm:text-sm">
      <dt className="text-gray-500 dark:text-muted-foreground">{term}</dt>
      <dd className="text-right font-medium text-gray-900 dark:text-foreground">{children}</dd>
    </div>
  );
}

/**
 * Measures its own width and hands it to a chart. Used instead of recharts'
 * ResponsiveContainer, which never reports a size with React 19 here.
 */
export function ChartFrame({ height = 256, label: ariaLabel, children }: { height?: number; label: string; children: (width: number) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setWidth(Math.floor(node.getBoundingClientRect().width));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="w-full" style={{ height }} role="img" aria-label={ariaLabel}>
      {width > 0 && children(width)}
    </div>
  );
}

/** One figure in a StatGrid. */
export function Stat({ label: text, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="bg-white px-3.5 py-3 dark:bg-card sm:px-4">
      <p className="text-xs text-gray-500 dark:text-muted-foreground">{text}</p>
      <p className="mt-0.5 font-display text-xl font-semibold tabular-nums tracking-tight text-gray-950 dark:text-foreground">{value}</p>
      {sub && <p className="mt-0.5 text-xs leading-snug text-gray-500 dark:text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Figures in one card, split by hairlines instead of a stack of separate cards. */
export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn(cardClass, 'grid grid-cols-2 gap-px overflow-hidden bg-gray-100 dark:bg-border', '[&>*:last-child:nth-child(odd)]:col-span-2 lg:[&>*:last-child:nth-child(odd)]:col-span-1', className)}>
      {children}
    </div>
  );
}

/** A bottom sheet on phones, a centred dialog on larger screens. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-gray-950/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative max-h-[88vh] w-full overflow-y-auto rounded-t-3xl bg-white px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 shadow-2xl dark:bg-card sm:max-w-lg sm:rounded-3xl sm:p-5">
        <div aria-hidden className="mx-auto mb-2 h-1 w-9 rounded-full bg-gray-200 dark:bg-muted sm:hidden" />
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-gray-950 dark:text-foreground">{title}</h2>
          <button type="button" onClick={onClose} className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-muted" aria-label="Close">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
