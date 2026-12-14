'use client';

import { useQuery } from '@tanstack/react-query';
import { Flame } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { getQuizRewards, quizKeys } from '@/lib/api/quiz';
import ShareStreak from './ShareStreak';
import CountUp from '@/components/motion/CountUp';
import { useAnimations, useMoment } from '@/lib/motion';
import { cn } from '@/lib/utils';

/** The flame grows and deepens with the streak. */
const FLAMES = [
  { from: 30, size: 'scale-[1.6]', colour: 'fill-red-500 text-red-600' },
  { from: 14, size: 'scale-[1.45]', colour: 'fill-orange-500 text-red-500' },
  { from: 7, size: 'scale-[1.3]', colour: 'fill-orange-400 text-orange-600' },
  { from: 3, size: 'scale-[1.15]', colour: 'fill-amber-400 text-orange-500' },
  { from: 1, size: 'scale-100', colour: 'fill-amber-400 text-amber-500' },
];

/**
 * Streak, this week's XP and level for one learner, as one compact row that
 * fits a phone screen. XP comes from practice and Arena: the rules live on the
 * server and are echoed back in `rules`.
 */
export default function RewardsStrip({
  studentId,
  className,
}: {
  studentId: string | null;
  className?: string;
}) {
  const { data, isLoading, isError } = useQuery({
    queryKey: quizKeys.rewards(studentId),
    queryFn: () => getQuizRewards(studentId),
    staleTime: 30_000,
  });

  const { on } = useAnimations();
  const days = data?.streak.current ?? 0;
  // The day's first practice: the flame leaps and the count goes up by one.
  const grew = useMoment<HTMLDivElement>(
    data?.streak.activeToday && days > 0 ? `streak:${studentId ?? 'me'}:${new Date().toDateString()}` : null,
  );

  if (isLoading) return <Skeleton className={cn('h-[104px] w-full rounded-3xl', className)} />;
  if (isError || !data) return null;

  const { level, nextLevel, streak } = data;
  const toNext = nextLevel ? nextLevel.minXp - data.xp : 0;
  const lit = streak.current > 0;
  const flame = FLAMES.find((step) => streak.current >= step.from);

  return (
    <section
      aria-label="Your rewards"
      className={cn(
        'grid grid-cols-3 divide-x divide-gray-100 rounded-3xl border border-gray-200/80 bg-white dark:divide-border dark:border-border dark:bg-card',
        className,
      )}
    >
      <div ref={grew.ref} className="relative p-4">
        <div className="flex items-start justify-between">
          <span aria-hidden className={cn('inline-flex origin-bottom-left', flame?.size)}>
            <Flame
              className={cn(
                'h-5 w-5',
                flame?.colour ?? 'text-gray-300 dark:text-white/25',
                grew.phase === 'play' ? 'flame-up' : lit && on && 'flame-flicker',
              )}
            />
          </span>
          {lit && <ShareStreak days={streak.current} level={level.name} xp={data.xp} compact />}
        </div>
        <p className="mt-2 font-display text-[28px] font-extrabold leading-none tabular-nums text-gray-950 dark:text-foreground">
          <CountUp to={streak.current} from={streak.current - 1} phase={grew.phase} ms={700} />
        </p>
        <p className="mt-1 text-xs text-gray-500 dark:text-muted-foreground">
          {streak.activeToday ? 'day streak, done today' : lit ? 'day streak, practise today' : 'day streak'}
        </p>
      </div>

      <div className="p-4">
        <p className="h-5 text-xs font-medium text-gray-500 dark:text-muted-foreground">This week</p>
        <p className="mt-2 font-display text-[28px] font-extrabold leading-none tabular-nums text-gray-950 dark:text-foreground">
          {data.weekXp.toLocaleString()}
        </p>
        <p className="mt-1 text-xs text-gray-500 dark:text-muted-foreground">
          {data.dailyCapReached ? "XP, today's max" : 'XP earned'}
        </p>
      </div>

      <div className="p-4">
        <p className="h-5 text-xs font-medium text-gray-500 dark:text-muted-foreground">Level</p>
        <p className="mt-2 truncate font-display text-lg font-bold leading-[28px] text-gray-950 dark:text-foreground">
          {level.name}
        </p>
        <div
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={data.progressPercent}
          aria-label={nextLevel ? `${toNext.toLocaleString()} XP to ${nextLevel.name}` : 'Top level reached'}
        >
          <div className="h-full rounded-full bg-brand dark:bg-accent2-400" style={{ width: `${data.progressPercent}%` }} />
        </div>
        <p className="mt-1 truncate text-xs tabular-nums text-gray-500 dark:text-muted-foreground">
          {nextLevel ? `${toNext.toLocaleString()} XP to go` : 'Top level'}
        </p>
      </div>
    </section>
  );
}
