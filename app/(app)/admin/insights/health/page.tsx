'use client';

import Link from 'next/link';
import { useMutation, useQuery } from '@tanstack/react-query';
import PageHeader from '@/components/dashboard/PageHeader';
import { PageShellSkeleton } from '@/components/dashboard/Skeletons';
import { Incidents } from '@/components/status/Incidents';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { getSiteHealth, sendTestAlert, siteHealthKeys, type SiteHealth } from '@/lib/api/site-health';
import type { Trouble } from '@/lib/site-health';

const card = 'rounded-3xl border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card sm:p-6';
const heading = 'font-display text-lg font-bold text-gray-950 dark:text-foreground';
const quiet = 'text-sm leading-6 text-gray-600 dark:text-muted-foreground';

const NOW: Record<Trouble, string> = {
  ERRORS: 'Students are seeing errors.',
  SLOW: 'Pages are slow.',
  BUSY: 'Some people are being asked to wait.',
};

function PhoneAlerts({ on }: { on: boolean }) {
  const { toast } = useToast();
  const test = useMutation({
    mutationFn: sendTestAlert,
    onSuccess: () => toast({ title: 'Sent', description: 'It should be on your phone within a few seconds.' }),
    onError: (error) =>
      toast({ title: 'Could not send', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' }),
  });

  return (
    <section className={card}>
      <h2 className={heading}>Phone alerts are {on ? 'on' : 'off'}</h2>
      <p className={`mt-1 ${quiet}`}>
        {on
          ? 'Your phone is told when the site goes down, shows errors, gets slow or turns people away, and when it is over.'
          : 'Nobody is told when the site goes down. Set ALERT_NTFY_TOPIC on Render and Vercel to turn them on.'}
      </p>
      {on && (
        <Button onClick={() => test.mutate()} disabled={test.isPending} className="mt-4 h-11 rounded-2xl px-5">
          {test.isPending ? 'Sending…' : 'Send a test alert'}
        </Button>
      )}
    </section>
  );
}

function LastHour({ lastHour, troubles }: Pick<SiteHealth, 'lastHour' | 'troubles'>) {
  const numbers = [
    { label: 'Requests', value: lastHour.requests.toLocaleString('en-US') },
    { label: 'Errors', value: lastHour.errors.toLocaleString('en-US') },
    { label: 'Asked to wait', value: lastHour.turnedAway.toLocaleString('en-US') },
    { label: 'Slowest answers', value: lastHour.slowMs === null ? '–' : `${(lastHour.slowMs / 1000).toFixed(1)} s` },
  ];

  return (
    <section className={card}>
      <h2 className={heading}>The last hour</h2>
      {troubles.length > 0 && (
        <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
          {troubles.map((trouble) => NOW[trouble]).join(' ')}
        </p>
      )}
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
        {numbers.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-sm text-gray-600 dark:text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 font-display text-2xl font-extrabold tabular-nums text-gray-950 dark:text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs leading-5 text-gray-500 dark:text-muted-foreground">
        95 of every 100 answers were faster than &ldquo;Slowest answers&rdquo;. The count starts again when a new version goes live.
      </p>
    </section>
  );
}

export default function SiteHealthPage() {
  const { data, isLoading, refetch } = useQuery({ queryKey: siteHealthKeys.report, queryFn: getSiteHealth, refetchInterval: 60_000 });

  if (isLoading) return <PageShellSkeleton />;
  return (
    <div className="max-w-3xl">
      <PageHeader title="Site health" description="Whether the site is up, how fast it answers, and who is told when it is not." />
      {!data ? (
        <section className={card}>
          <p className={quiet}>The site health could not load.</p>
          <Button onClick={() => void refetch()} className="mt-4 h-11 rounded-2xl px-5">
            Try again
          </Button>
        </section>
      ) : (
        <div className="space-y-4">
          <PhoneAlerts on={data.alertsOn} />
          <LastHour {...data} />
          <section className={card}>
            <h2 className={heading}>Last 30 days</h2>
            {data.history.since ? <Incidents history={data.history} /> : <p className={`mt-2 ${quiet}`}>The record starts when phone alerts are turned on.</p>}
            <p className="mt-4 text-sm">
              <Link href="/status" className="inline-flex min-h-[44px] items-center font-medium text-brand underline underline-offset-4 dark:text-accent2-400">
                Open the public status page
              </Link>
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
