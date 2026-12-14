import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { Incidents } from '@/components/status/Incidents';
import { checkServer, lagosTime, loadHistory, type ServerState } from '@/lib/site-health';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Site status | DoLearnn',
  description: 'Whether DoLearnn is working right now, and any trouble in the last 30 days.',
};

// Checked afresh for every visitor.
export const dynamic = 'force-dynamic';

type Level = 'good' | 'trouble' | 'down';

const LOOKS: Record<Level, { icon: typeof CheckCircle2; card: string; tone: string }> = {
  good: { icon: CheckCircle2, card: 'bg-brand text-white', tone: 'text-accent2-400' },
  trouble: { icon: AlertTriangle, card: 'bg-amber-50 text-amber-950 dark:bg-amber-500/15 dark:text-amber-100', tone: 'text-amber-600 dark:text-amber-400' },
  down: { icon: XCircle, card: 'bg-red-50 text-red-950 dark:bg-red-500/15 dark:text-red-100', tone: 'text-red-600 dark:text-red-400' },
};

function headline({ server, database, troubles }: ServerState): { level: Level; title: string; text: string } {
  if (!server || !database) {
    return {
      level: 'down',
      title: 'DoLearnn is down right now',
      text: 'We are working on it. Quiz answers you already gave are saved on your device.',
    };
  }
  if (troubles.includes('ERRORS')) return { level: 'trouble', title: 'Some pages are not working', text: 'We are looking into it. If a page fails, try it again in a few minutes.' };
  if (troubles.length > 0) return { level: 'trouble', title: 'DoLearnn is very busy', text: 'Everything works, but pages may take longer to open.' };
  return { level: 'good', title: 'Everything is working', text: 'If a page does not open, check your own network first.' };
}

function Part({ name, works }: { name: string; works: boolean }) {
  return (
    <li className="flex min-h-[52px] items-center justify-between gap-3 py-2">
      <span className="font-medium text-gray-900 dark:text-foreground">{name}</span>
      <span className={cn('inline-flex shrink-0 items-center gap-1.5 text-sm font-medium', works ? 'text-emerald-700 dark:text-accent2-400' : 'text-red-700 dark:text-red-400')}>
        {works ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <XCircle className="h-4 w-4" aria-hidden />}
        {works ? 'Working' : 'Not working'}
      </span>
    </li>
  );
}

export default async function StatusPage() {
  const [state, history] = await Promise.all([checkServer(6000), loadHistory(6000)]);
  const now = headline(state);
  const { icon: Icon, card, tone } = LOOKS[now.level];
  const box = 'rounded-3xl border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card';
  const heading = 'font-display text-lg font-bold text-gray-950 dark:text-foreground';

  return (
    <main className="min-h-screen bg-[#f4f8fb] px-4 pb-12 pt-6 dark:bg-background">
      <div className="mx-auto w-full max-w-md space-y-4">
        <Link href="/" aria-label="DoLearnn home" className="mx-auto mb-2 flex w-fit">
          <Logo size="md" className="dark:hidden" />
          <Logo size="md" tone="light" className="hidden dark:inline-flex" />
        </Link>

        <section className={cn('rounded-3xl p-6', card)}>
          <Icon className={cn('h-9 w-9', tone)} aria-hidden />
          <h1 className="mt-3 font-display text-2xl font-bold [text-wrap:balance]">{now.title}</h1>
          <p className="mt-1.5 text-[15px] leading-6 opacity-80">{now.text}</p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 text-sm">
            <span className="opacity-80">Checked at {lagosTime(new Date(), { hour: '2-digit', minute: '2-digit' })}, Lagos time</span>
            {/* A plain form, so it works even if the page's scripts did not load. */}
            <form action="/status">
              <button type="submit" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">
                Check again
              </button>
            </form>
          </div>
        </section>

        <section className={box}>
          <h2 className={heading}>Right now</h2>
          <ul className="mt-1 divide-y divide-gray-100 dark:divide-border">
            <Part name="Website" works />
            <Part name="Sign-in, quizzes and classes" works={state.server && state.database} />
          </ul>
        </section>

        <section className={box}>
          <h2 className={heading}>Last 30 days</h2>
          {now.level === 'down' ? (
            <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-muted-foreground">The record comes back when the site does.</p>
          ) : history?.since ? (
            <Incidents history={history} />
          ) : (
            <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-muted-foreground">
              {history ? 'We have just started keeping a record. It will show here.' : 'The record cannot be loaded right now.'}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
