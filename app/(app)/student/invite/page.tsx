'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, MessageCircle } from 'lucide-react';
import PageHeader from '@/components/dashboard/PageHeader';
import AmbassadorCard from '@/components/invite/AmbassadorCard';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { trackEvent } from '@/lib/api/activity';
import { getInviteSummary, inviteSummaryKey, type InviteSummary } from '@/lib/api/invites';
import { cardLink } from '@/lib/share-card';

const shownLink = (link: string) => link.replace(/^https?:\/\/(www\.)?/, '');

export default function InvitePage() {
  const query = useQuery({ queryKey: inviteSummaryKey, queryFn: getInviteSummary, staleTime: 30_000 });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Invite friends" description="Your friend gets free Pro, and you get free Pro when they pay." />
      {query.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-72 w-full rounded-[28px]" />
          <Skeleton className="h-24 w-full rounded-3xl" />
        </div>
      ) : query.isError || !query.data ? (
        <p className="rounded-3xl bg-red-50 p-5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          We could not load your code. Check your connection and refresh the page.
        </p>
      ) : (
        <>
          <CodeCard invite={query.data} />
          {query.data.ambassador && <AmbassadorCard ambassador={query.data.ambassador} />}
          <Results invite={query.data} />
          <HowItWorks days={query.data.daysEach} />
        </>
      )}
    </div>
  );
}

function CodeCard({ invite }: { invite: InviteSummary }) {
  const [copied, setCopied] = useState(false);
  const link = cardLink('invite', invite.code);
  const message = `I practise for JAMB, WAEC and NECO on DoLearnn. Sign up with my link and get ${invite.daysEach} days of Pro free: ${link}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      trackEvent({ event: 'share_sent', what: 'invite', channel: 'copy_link' });
    } catch {
      // Clipboard can be blocked; the link is still on screen.
    }
  }

  return (
    <section
      aria-labelledby="invite-code-heading"
      className="relative overflow-hidden rounded-[28px] bg-brand p-5 text-center text-white shadow-[0_18px_40px_-24px_rgba(4,66,114,0.9)] dark:bg-[hsl(208,70%,16%)] sm:p-7"
    >
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent2-400/25 blur-3xl" />
      <h2 id="invite-code-heading" className="relative text-sm font-medium text-white/75">
        Your invite code
      </h2>
      <p className="relative mt-2 font-display text-[34px] font-extrabold leading-none tracking-[0.16em] sm:text-5xl">{invite.code}</p>
      <p className="relative mt-3 select-all break-all text-[15px] text-white/85">{shownLink(link)}</p>
      <div className="relative mt-5 grid gap-2 sm:flex sm:justify-center">
        <Button asChild className="h-12 rounded-2xl bg-white px-5 text-[15px] text-brand hover:bg-white/90 dark:bg-white dark:text-brand">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noreferrer"
            onClick={() => trackEvent({ event: 'share_sent', what: 'invite', channel: 'whatsapp' })}
          >
            <MessageCircle className="mr-2 h-4 w-4 shrink-0" aria-hidden /> Send on WhatsApp
          </a>
        </Button>
        <Button type="button" onClick={copy} className="h-12 rounded-2xl bg-white/15 px-5 text-[15px] text-white hover:bg-white/25 dark:bg-white/15 dark:text-white">
          {copied ? <Check className="mr-2 h-4 w-4 shrink-0" aria-hidden /> : <Copy className="mr-2 h-4 w-4 shrink-0" aria-hidden />}
          {copied ? 'Copied' : 'Copy link'}
        </Button>
      </div>
    </section>
  );
}

function Results({ invite }: { invite: InviteSummary }) {
  const rows = [
    { label: 'Joined', value: invite.joined },
    { label: 'Paid', value: invite.paid },
    { label: 'Free days earned', value: invite.daysEarned },
  ];
  return (
    <dl className="grid grid-cols-3 gap-3">
      {rows.map((row) => (
        <div key={row.label} className="flex flex-col-reverse justify-end rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card">
          <dt className="mt-1 text-xs leading-4 text-gray-600 dark:text-muted-foreground">{row.label}</dt>
          <dd className="font-display text-3xl font-extrabold tabular-nums text-gray-950 dark:text-foreground">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function HowItWorks({ days }: { days: number }) {
  const steps = [
    'Send your link to a friend who is not on DoLearnn yet.',
    `They sign up with it and Pro is on for ${days} days, free.`,
    `When they first pay for Pro, you get ${days} days too. We add them after any Pro you already have.`,
  ];
  return (
    <section aria-labelledby="invite-how-heading" className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-6">
      <h2 id="invite-how-heading" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
        How it works
      </h2>
      <ol className="mt-3 space-y-3">
        {steps.map((step, index) => (
          <li key={step} className="flex items-start gap-3 text-sm leading-6 text-gray-800 dark:text-foreground/90">
            <span
              aria-hidden
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-bold tabular-nums text-brand dark:bg-accent2-500/15 dark:text-accent2-300"
            >
              {index + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs leading-5 text-gray-500 dark:text-muted-foreground">
        You earn days once for each friend. If their payment is refunded, the days from it can be taken back. Links you share from your results, streaks, the
        Daily and the Arena carry your code too.
      </p>
    </section>
  );
}
