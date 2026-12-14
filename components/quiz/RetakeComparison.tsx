'use client';

import { ArrowRight, CheckCircle2, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { QuizRetakeComparison } from '@/lib/api/quiz';
import { scoreTone, toneClasses } from '@/lib/quiz';
import Burst from '@/components/motion/Burst';
import { useMoment } from '@/lib/motion';
import { cn } from '@/lib/utils';
import ShareImprovement, { SHAREABLE_GAIN } from './ShareImprovement';

function formatDate(value: string | null) {
  if (!value) return 'your earlier quiz';
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** Before vs after on the topics a retake targeted. */
export default function RetakeComparison({
  retake,
  subject,
  attemptId,
}: {
  retake: QuizRetakeComparison;
  subject: string;
  attemptId: string;
}) {
  const improved = retake.changePoints > 0;
  const same = retake.changePoints === 0;
  const Icon = improved ? TrendingUp : same ? Minus : TrendingDown;

  // Topics that were not green before this retake and are now.
  const turnedGreen = retake.topics.filter(
    (topic) => scoreTone(topic.beforePercent) !== 'good' && scoreTone(topic.afterPercent) === 'good',
  );
  const moment = useMoment<HTMLParagraphElement>(turnedGreen.length > 0 ? `green:${attemptId}` : null);

  return (
    <section
      aria-labelledby="retake-heading"
      className="relative rounded-3xl border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card sm:p-6"
    >
      {moment.phase === 'play' && <Burst />}
      <p className="text-sm font-medium text-brand dark:text-accent2-400">
        Proof of progress
      </p>
      <h2 id="retake-heading" className="mt-1 font-display text-lg font-bold text-gray-950 dark:text-foreground">
        {improved
          ? `You improved by ${retake.changePoints} points on these topics`
          : same
            ? 'Same score as before on these topics'
            : `Down ${Math.abs(retake.changePoints)} points on these topics. Practise them once more`}
      </h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">
        Compared with {formatDate(retake.originalSubmittedAt)}, on the same topics with new questions.
      </p>

      {turnedGreen.length > 0 && (
        <p
          ref={moment.ref}
          className={cn(
            'mt-4 flex items-start gap-2 rounded-2xl bg-emerald-50 px-3.5 py-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200',
            moment.phase === 'play' && 'pop-in',
          )}
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            {new Intl.ListFormat('en-GB').format(turnedGreen.map((topic) => topic.name))}{' '}
            {turnedGreen.length === 1 ? 'is' : 'are'} green now. Well done!
          </span>
        </p>
      )}

      <div className="mt-4 flex items-center gap-4">
        <span className="font-display text-[32px] font-extrabold tabular-nums text-gray-400 dark:text-muted-foreground">
          {retake.beforePercent}%
        </span>
        <ArrowRight className="h-5 w-5 text-gray-400" aria-hidden />
        <span className={cn('font-display text-[32px] font-extrabold tabular-nums', toneClasses[scoreTone(retake.afterPercent)].text)}>
          {retake.afterPercent}%
        </span>
        <Icon
          className={cn('h-6 w-6', improved ? 'text-emerald-600' : same ? 'text-gray-400' : 'text-red-600')}
          aria-hidden
        />
      </div>

      {retake.changePoints >= SHAREABLE_GAIN && (
        <ShareImprovement
          topic={retake.topics.length === 1 ? retake.topics[0].name : subject}
          before={retake.beforePercent}
          after={retake.afterPercent}
        />
      )}

      <ul className="mt-5 divide-y divide-gray-100 dark:divide-border">
        {retake.topics.map((topic) => {
          const change = topic.afterPercent - topic.beforePercent;
          return (
            <li key={topic.topicId} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="text-gray-800 dark:text-foreground">{topic.name}</span>
              <span className="tabular-nums text-gray-700 dark:text-foreground/90">
                {topic.beforePercent}% → {topic.afterPercent}%
                <span
                  className={cn(
                    'ml-2 font-semibold',
                    change > 0 ? 'text-emerald-600' : change < 0 ? 'text-red-600' : 'text-gray-500',
                  )}
                >
                  {change > 0 ? `+${change}` : change}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
