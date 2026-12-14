'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api/client';
import { billingKeys } from '@/lib/api/billing';
import { claimGuestMocks, forgetMockAnswers, getMockState, mockKeys, startMock, type MockEventInfo, type MockState } from '@/lib/api/mock-events';
import { rememberSignupSource } from '@/lib/signup-source';
import { cn } from '@/lib/utils';
import MockPaper from './MockPaper';
import MockResults from './MockResults';
import { lagosTime } from './time';

// The server can take up to half a minute to wake, so a slow load says so.
const SLOW_LOAD_MS = 5000;
// Everyone waits for the same minute: spread the first requests over a few seconds.
const OPEN_SPREAD_MS = 3000;

function Loading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_LOAD_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div role="status" className="flex h-96 flex-col items-center justify-center rounded-[28px] border border-gray-200/80 bg-white p-8 text-center">
      <Loader2 className="h-10 w-10 animate-spin text-brand" aria-hidden />
      <p className="mt-4 font-display text-lg font-bold text-gray-950">Loading the mini-mock…</p>
      <p className="mt-1 max-w-xs text-sm text-gray-600">
        {slow ? 'Still working on it. This can take up to 30 seconds, so please keep this page open.' : 'This should only take a moment.'}
      </p>
    </div>
  );
}

function Hero({ event, children }: { event: MockEventInfo; children: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-brand p-6 text-white shadow-[0_18px_40px_-24px_rgba(4,66,114,0.9)] sm:p-7">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent2-400/25 blur-3xl" />
      <p className="relative text-sm font-semibold text-accent2-300">{event.name}</p>
      <h1 className="relative mt-2 font-display text-3xl font-extrabold leading-tight tracking-tight">
        {event.questions} JAMB questions in {event.minutes} minutes
      </h1>
      {children}
    </section>
  );
}

function Waiting({ event, now, onOpen }: { event: MockEventInfo; now: string; onOpen: () => void }) {
  // The server's clock decides; the phone's own may be wrong.
  useEffect(() => {
    const wait = Date.parse(event.startsAt) - Date.parse(now) + Math.random() * OPEN_SPREAD_MS;
    // A longer wait overflows the timer; the page will be opened again long before then.
    if (wait > 24 * 60 * 60 * 1000) return;
    const timer = setTimeout(onOpen, Math.max(1000, wait));
    return () => clearTimeout(timer);
  }, [event.startsAt, now, onOpen]);

  return (
    <div className="space-y-5">
      <Hero event={event}>
        <p className="relative mt-4 flex items-center gap-2.5 text-[15px] text-white/90">
          <CalendarClock className="h-5 w-5 shrink-0 text-accent2-300" aria-hidden />
          <span>
            Opens <strong className="font-semibold text-white">{lagosTime(event.startsAt)}</strong>
          </span>
        </p>
      </Hero>
      <p role="status" className="rounded-3xl border border-gray-200/80 bg-white p-5 text-sm leading-6 text-gray-700">
        Keep this page open. It starts by itself when the time comes.
      </p>
    </div>
  );
}

function Closed({ event }: { event: MockEventInfo }) {
  return (
    <div className="space-y-5">
      <Hero event={event}>
        <p className="relative mt-3 text-[15px] text-white/85">This mini-mock closed {lagosTime(event.endsAt)}.</p>
      </Hero>
      <section className="rounded-3xl border border-gray-200/80 bg-white p-5">
        <h2 className="font-display text-lg font-bold text-gray-950">You can still practise for free</h2>
        <p className="mt-1 text-sm leading-6 text-gray-600">A free account gives you 5 quizzes a day and one full UTME paper a month.</p>
        <div className="mt-4 grid gap-2 sm:flex">
          <Button asChild className="h-12 rounded-2xl px-6 text-[15px]">
            <Link href="/register">Create free account</Link>
          </Button>
          <Button asChild variant="outline" className="h-12 rounded-2xl px-6 text-[15px]">
            <Link href="/daily">Play today&apos;s quiz</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}

function ChooseSubjects({ event, onStart }: { event: MockEventInfo; onStart: (subjects: string[]) => Promise<void> }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const left = event.choose - chosen.length;
  const always = event.subjects.filter((subject) => subject.always).map((subject) => subject.name);

  const toggle = (slug: string) =>
    setChosen((current) => (current.includes(slug) ? current.filter((item) => item !== slug) : current.length < event.choose ? [...current, slug] : current));

  async function start() {
    setBusy(true);
    setError('');
    try {
      await onStart(chosen);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Hero event={event}>
        <p className="relative mt-3 text-[15px] leading-6 text-white/85">
          Free, and no account needed. You see your score and your weak topics as soon as you finish.
        </p>
      </Hero>

      <section aria-labelledby="subjects-title" className="rounded-3xl border border-gray-200/80 bg-white p-5">
        <h2 id="subjects-title" className="font-display text-lg font-bold text-gray-950">
          Choose your {event.choose} other subjects
        </h2>
        <p className="mt-1 text-sm text-gray-600">{always.join(', ')} is already in, as in the real exam.</p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {event.subjects
            .filter((subject) => !subject.always)
            .map((subject) => {
              const on = chosen.includes(subject.slug);
              return (
                <li key={subject.slug}>
                  <button
                    type="button"
                    aria-pressed={on}
                    disabled={busy || (!on && left === 0)}
                    onClick={() => toggle(subject.slug)}
                    className={cn(
                      'inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-45',
                      on ? 'border-brand bg-brand text-white' : 'border-gray-200 bg-white text-gray-800 hover:border-brand/50',
                    )}
                  >
                    {on && <Check className="h-4 w-4" aria-hidden />}
                    {subject.name}
                  </button>
                </li>
              );
            })}
        </ul>
      </section>

      <div className="sticky bottom-0 -mx-4 border-t border-gray-200/80 bg-gray-50/95 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0">
        {error && (
          <p role="alert" className="mb-2 text-center text-sm font-medium text-red-700">
            {error}
          </p>
        )}
        <Button className="h-14 w-full rounded-2xl text-base" disabled={left > 0 || busy} onClick={start}>
          {busy && <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden />}
          {busy ? 'Starting…' : left > 0 ? `Choose ${left} more` : `Start the ${event.minutes} minutes`}
        </Button>
      </div>
    </div>
  );
}

/** The whole life of a mini-mock link: before it opens, choosing subjects, the paper and the result. */
export default function MiniMock({ code }: { code: string }) {
  const queryClient = useQueryClient();
  const key = mockKeys.state(code);
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      // Back from signing up: the result moves to the account first, and with it any event price.
      if (await claimGuestMocks()) void queryClient.invalidateQueries({ queryKey: billingKeys.me });
      return getMockState(code);
    },
    staleTime: Infinity,
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  });
  const { refetch } = query;
  const onOpen = useCallback(() => void refetch(), [refetch]);

  // A sign-up after this mini-mock is counted for the link that brought them.
  useEffect(() => rememberSignupSource(), []);

  const show = (next: MockState) => {
    if (next.status === 'finished') {
      forgetMockAnswers(code);
      void queryClient.invalidateQueries({ queryKey: billingKeys.me });
    }
    queryClient.setQueryData(key, next);
    window.scrollTo({ top: 0 });
  };

  if (query.isLoading) return <Loading />;
  if (!query.data) {
    const unknown = query.error instanceof ApiError && query.error.status === 404;
    return (
      <section className="rounded-3xl border border-gray-200/80 bg-white p-6 text-center">
        <h1 className="font-display text-xl font-bold text-gray-950">{unknown ? 'This link does not work' : 'The mini-mock could not load'}</h1>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          {unknown ? 'Check it with the person who sent it to you. You can play today’s free quiz while you wait.' : 'Check your connection, then try again.'}
        </p>
        {unknown ? (
          <Button asChild className="mt-4 h-12 rounded-2xl px-6">
            <Link href="/daily">Play today&apos;s quiz</Link>
          </Button>
        ) : (
          <Button className="mt-4 h-12 rounded-2xl px-6" disabled={query.isFetching} onClick={() => refetch()}>
            {query.isFetching ? 'Trying again…' : 'Try again'}
          </Button>
        )}
      </section>
    );
  }

  const state = query.data;
  if (state.status === 'finished') return <MockResults event={state.event} result={state.result} now={state.now} />;
  if (state.status === 'playing') return <MockPaper code={code} event={state.event} paper={state.paper} secondsLeft={state.secondsLeft} onFinished={show} />;
  if (state.event.status === 'soon') return <Waiting event={state.event} now={state.now} onOpen={onOpen} />;
  if (state.event.status === 'closed') return <Closed event={state.event} />;
  return (
    <ChooseSubjects
      event={state.event}
      onStart={async (subjects) => {
        const source = new URLSearchParams(window.location.search).get('utm_source')?.slice(0, 40) || undefined;
        show(await startMock(code, { subjects, source }));
      }}
    />
  );
}
