'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarClock, MessageCircle, Share2 } from 'lucide-react';
import Burst from '@/components/motion/Burst';
import CountUp from '@/components/motion/CountUp';
import { MathText } from '@/components/quiz/MathText';
import ShareCard from '@/components/quiz/ShareCard';
import { Button } from '@/components/ui/button';
import { trackEvent } from '@/lib/api/activity';
import { getAuthToken, getAuthUser } from '@/lib/api/auth-storage';
import type { MockEventInfo, MockOffer, MockResult } from '@/lib/api/mock-events';
import { naira } from '@/lib/money';
import { useAfter, useMoment } from '@/lib/motion';
import { drawMockCard, mockLink } from '@/lib/share-card';
import { signupSource } from '@/lib/signup-source';
import { cn } from '@/lib/utils';
import { lagosTime } from './time';

const SCORE_MS = 900;
const STRONG_PERCENT = 75;
// The band Pro helps most: they know some of it, and the gaps can be closed in time.
const AVERAGE_FROM = 40;

const card = 'rounded-3xl border border-gray-200/80 bg-white p-5';

function Score({ event, result }: { event: MockEventInfo; result: MockResult }) {
  const moment = useMoment<HTMLElement>(`mock:${event.code}`);
  const counted = useAfter(moment.phase, SCORE_MS);
  return (
    <section ref={moment.ref} className="relative overflow-hidden rounded-[28px] bg-brand p-7 text-center text-white shadow-[0_18px_40px_-24px_rgba(4,66,114,0.9)]">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent2-400/25 blur-3xl" />
      {moment.phase === 'play' && counted && result.percent >= STRONG_PERCENT && <Burst />}
      <h1 className="relative text-sm font-semibold text-accent2-300">{event.name}: your result</h1>
      <p className="relative mt-2 font-display text-7xl font-extrabold leading-none tabular-nums">
        <CountUp to={result.score} phase={moment.phase} ms={SCORE_MS} />
        <span className="text-3xl text-white/50">/{result.total}</span>
      </p>
      <p className="relative mt-3 text-white/80">
        {result.percent}%{result.late ? '. Handed in after the time was up.' : ''}
      </p>
      <dl className="relative mt-5 space-y-2.5 text-left">
        {result.subjects.map((subject) => (
          <div key={subject.name} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
            <dt className="truncate text-sm text-white/85">{subject.name}</dt>
            <dd className="text-sm font-semibold tabular-nums">
              {subject.correct}/{subject.total}
            </dd>
            <div aria-hidden className="col-span-2 h-2 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-accent2-400" style={{ width: `${(subject.correct / Math.max(1, subject.total)) * 100}%` }} />
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Guests are asked to join first: the price belongs to an account. */
const offerHref = (event: MockEventInfo, signedIn: boolean) => (signedIn ? '/student/plan?plan=pro_monthly' : `/register?next=/mock/${event.code}`);

function OfferCard({ event, offer, signedIn }: { event: MockEventInfo; offer: MockOffer; signedIn: boolean }) {
  return (
    <section aria-labelledby="offer-title" className="rounded-3xl border border-brand bg-white p-5 ring-1 ring-brand">
      <h2 id="offer-title" className="font-display text-lg font-bold text-gray-950">
        Fix these topics with a teacher
      </h2>
      <p className="mt-1 text-sm leading-6 text-gray-600">Pro adds live classes every week, the recordings, and unlimited practice on your weak topics.</p>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
        <span className="font-display text-4xl font-extrabold tabular-nums text-gray-950">{naira(offer.price)}</span>
        <s className="text-base tabular-nums text-gray-500">{naira(offer.usualPrice)}</s>
      </p>
      <p className="mt-1 text-sm text-gray-600">
        Your first {offer.days} days. This price ends {lagosTime(offer.endsAt)}.
      </p>
      <Button asChild className="mt-4 h-12 w-full rounded-2xl text-[15px]">
        <Link href={offerHref(event, signedIn)}>
          {signedIn ? 'See the offer' : 'Create account to get it'} <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
        </Link>
      </Button>
    </section>
  );
}

export default function MockResults({ event, result, now }: { event: MockEventInfo; result: MockResult; now: string }) {
  const [signedIn, setSignedIn] = useState(false);
  const [firstName, setFirstName] = useState('I');
  useEffect(() => {
    setSignedIn(Boolean(getAuthToken()));
    setFirstName(getAuthUser()?.name?.split(' ')[0] || 'I');
  }, []);

  // The page may have been open since before the price ended.
  const [offerOver, setOfferOver] = useState(false);
  const offerEnds = result.offer ? Date.parse(result.offer.endsAt) - Date.parse(now) : 0;
  useEffect(() => {
    if (offerEnds <= 0 || offerEnds > 24 * 60 * 60 * 1000) return;
    const timer = setTimeout(() => setOfferOver(true), offerEnds);
    return () => clearTimeout(timer);
  }, [offerEnds]);
  const offer = offerOver ? null : result.offer;
  const average = result.percent >= AVERAGE_FROM && result.percent < STRONG_PERCENT;

  const draw = useCallback(
    (link: string) =>
      drawMockCard({ event: event.name, score: result.score, total: result.total, minutes: event.minutes, subjects: result.subjects, firstName, link }),
    [event, result, firstName],
  );
  // A visitor passes on the code they came with, so the ambassador still gets the credit.
  const linkFor = useCallback((code?: string) => mockLink(event.code, code ?? signupSource()?.ref), [event.code]);

  const topics = result.weakTopics.map((topic) => topic.name);
  const parentText = [
    `I took DoLearnn's free JAMB mini-mock and scored ${result.score} out of ${result.total} (${result.percent}%).`,
    topics.length > 0 ? `The topics I need to work on: ${topics.join(', ')}.` : '',
    offer ? `DoLearnn Pro has live classes with a teacher. The first month is ${naira(offer.price)} and that price ends ${lagosTime(offer.endsAt)}.` : 'DoLearnn Pro has live classes with a teacher.',
    'See it here: https://www.dolearnn.com/?utm_source=mock_parent&utm_medium=student_share',
  ]
    .filter(Boolean)
    .join(' ');

  const example = result.example;
  const right = example?.options.find((option) => option.id === example.correctOptionId);
  const yours = example?.options.find((option) => option.id === example.yourAnswer);

  return (
    <div className="space-y-5">
      <Score event={event} result={result} />

      {result.weakTopics.length > 0 && (
        <section aria-labelledby="weak-title" className={card}>
          <h2 id="weak-title" className="font-display text-lg font-bold text-gray-950">
            Work on these first
          </h2>
          <ul className="mt-2 divide-y divide-gray-100">
            {result.weakTopics.map((topic) => (
              <li key={`${topic.subject}-${topic.name}`} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium text-gray-950">{topic.name}</span>
                  <span className="block text-sm text-gray-500">{topic.subject}</span>
                </span>
                <span className="shrink-0 text-sm tabular-nums text-gray-700">
                  {topic.correct} of {topic.total} right
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {example && right && (
        <section aria-labelledby="example-title" className={card}>
          <h2 id="example-title" className="font-display text-lg font-bold text-gray-950">
            One you missed, explained
          </h2>
          <p className="mt-3 whitespace-pre-line text-[15px] font-medium text-gray-950">
            <MathText text={example.text} />
          </p>
          <p className="mt-2 text-sm text-red-700">{yours ? <>You chose: <MathText text={yours.text} /></> : 'You did not answer this one.'}</p>
          <p className="mt-1 text-sm font-medium text-emerald-700">
            Answer: <MathText text={right.text} />
          </p>
          {example.explanation && (
            <p className="mt-3 rounded-2xl bg-gray-50 px-3.5 py-2.5 text-sm leading-6 text-gray-700">
              <MathText text={example.explanation} explanation />
            </p>
          )}
        </section>
      )}

      {offer && average && <OfferCard event={event} offer={offer} signedIn={signedIn} />}

      {result.attemptId ? (
        <Button asChild variant={offer && average ? 'outline' : 'default'} className="h-12 w-full rounded-2xl text-[15px]">
          <Link href={`/student/practice/attempt/${result.attemptId}`}>See every answer explained</Link>
        </Button>
      ) : !signedIn ? (
        <section className="rounded-3xl bg-accent2-50 p-5">
          <h2 className="font-display text-lg font-bold text-gray-950">Keep this result</h2>
          <p className="mt-1 text-sm leading-6 text-gray-700">A free account saves it, explains every answer, and gives you practice on your weak topics.</p>
          <Button asChild variant={offer && average ? 'outline' : 'default'} className="mt-4 h-12 w-full rounded-2xl text-[15px]">
            <Link href={`/register?next=/mock/${event.code}`}>Create free account</Link>
          </Button>
        </section>
      ) : (
        <Button asChild className="h-12 w-full rounded-2xl text-[15px]">
          <Link href="/student/practice">Practise now</Link>
        </Button>
      )}

      {offer && !average && (
        <p className="px-1 text-sm leading-6 text-gray-600">
          Pro, with live classes every week, is {naira(offer.price)} for your first {offer.days} days until {lagosTime(offer.endsAt).replace(/^on /, '')}.{' '}
          <Link href={offerHref(event, signedIn)} className="font-semibold text-brand underline underline-offset-2">
            {signedIn ? 'See the offer' : 'Create an account to get it'}
          </Link>
        </p>
      )}

      {result.nextClass && (
        <p className={cn(card, 'flex items-start gap-3 text-sm leading-6 text-gray-700')}>
          <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
          <span>
            The next live class is <strong className="font-semibold text-gray-950">{result.nextClass.subject}</strong>, {lagosTime(result.nextClass.startsAt)}. Your first one is
            free.
          </span>
        </p>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <ShareCard
          kind="mock_result"
          linkFor={linkFor}
          title="Share your result"
          description="Invite friends to take the same mini-mock."
          alt={`Mini-mock result: ${result.score} out of ${result.total}`}
          fileName="dolearnn-mini-mock.jpg"
          message={(link) => `I scored ${result.score}/${result.total} in the DoLearnn JAMB mini-mock: ${event.questions} questions in ${event.minutes} minutes. Try it free: ${link}`}
          draw={draw}
        >
          <Button variant="outline" className="h-12 rounded-2xl text-[15px]">
            <Share2 className="mr-2 h-4 w-4" aria-hidden /> Share my result
          </Button>
        </ShareCard>
        <Button asChild variant="outline" className="h-12 rounded-2xl text-[15px]">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(parentText)}`}
            target="_blank"
            rel="noreferrer"
            onClick={() => trackEvent({ event: 'share_sent', what: 'mock_parent', channel: 'whatsapp' })}
          >
            <MessageCircle className="mr-2 h-4 w-4" aria-hidden /> Send to a parent
          </a>
        </Button>
      </div>
    </div>
  );
}
