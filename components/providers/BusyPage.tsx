import Link from 'next/link';
import { Loader2, RefreshCw } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import type { Trouble } from '@/lib/api/busy';

type Props = { kind: Trouble; trying: boolean; seconds: number; onRetry: () => void };

const WORDS: Record<Trouble, { title: string; text: string; note: string }> = {
  busy: {
    title: 'We’re having trouble right now',
    text: 'DoLearnn cannot reach your work at the moment. This usually passes by itself, so keep this page open and it will load when it can.',
    note: 'Having trouble right now. Some of this page is still loading.',
  },
  unreachable: {
    title: 'We can’t reach DoLearnn',
    text: 'Your network may be weak, or we may be very busy. Keep this page open and it will load by itself.',
    note: 'We can’t reach DoLearnn. Some of this page is still loading.',
  },
};

/** A calm full page for trouble that passes or can be retried. */
export function FriendlyPage({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-gray-50 px-4 py-10 dark:bg-background">
      <div className="w-full max-w-sm rounded-3xl bg-brand p-7 text-center text-white">
        <Logo tone="light" size="md" className="mx-auto" />
        <div role="status">
          <h1 className="mt-6 font-display text-2xl font-bold [text-wrap:balance]">{title}</h1>
          <p className="mt-2 text-[15px] leading-6 text-white/80">{text}</p>
        </div>
        {children}
      </div>
    </main>
  );
}

export const friendlyButton =
  'mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent2-400 text-[15px] font-semibold text-[#022a49] transition-colors hover:bg-accent2-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-70';

export function BusyPage({ kind, trying, seconds, onRetry }: Props) {
  return (
    <FriendlyPage title={WORDS[kind].title} text={WORDS[kind].text}>
      <button type="button" onClick={onRetry} disabled={trying} className={friendlyButton}>
        {trying && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {trying ? 'Trying…' : 'Try now'}
      </button>
      <p className="mt-3 text-sm tabular-nums text-white/70" aria-hidden>
        {trying ? 'One moment' : `Trying again in ${seconds}s`}
      </p>
      <p className="mt-5 border-t border-white/15 pt-4 text-sm leading-5 text-white/70">
        Any quiz answers you already gave are saved on this device.{' '}
        <Link href="/status" className="whitespace-nowrap font-medium text-white underline underline-offset-4">
          See the site status
        </Link>
      </p>
    </FriendlyPage>
  );
}

/** The same news when part of the page is already there. Sits above the phone tab bar. */
export function BusyNote({ kind, trying, seconds, onRetry }: Props) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 lg:bottom-6">
      <div className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-brand py-2 pl-4 pr-2 text-sm text-white shadow-lg">
        <p className="flex-1 leading-5" role="status">
          {WORDS[kind].note}
        </p>
        <button
          type="button"
          onClick={onRetry}
          disabled={trying}
          aria-label="Try now"
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 font-semibold tabular-nums text-accent2-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <RefreshCw className={trying ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          {!trying && `${seconds}s`}
        </button>
      </div>
    </div>
  );
}
