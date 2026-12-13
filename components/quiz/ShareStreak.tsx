'use client';

import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getAuthUser } from '@/lib/api/auth-storage';
import { getLearnerProfile, studentKeys } from '@/lib/api/student';
import { drawStreakCard } from '@/lib/share-card';
import ShareCard from './ShareCard';

export default function ShareStreak({
  days,
  level,
  xp,
  compact = false,
}: {
  days: number;
  level: string;
  xp: number;
  // An icon-only trigger, for tight spaces such as the phone stat row.
  compact?: boolean;
}) {
  // The exams in the learner's study plan (already cached by the Today page).
  const profileQuery = useQuery({ queryKey: studentKeys.profile, queryFn: getLearnerProfile, staleTime: 5 * 60_000 });
  const exams = useMemo(() => profileQuery.data?.externalExams ?? [], [profileQuery.data]);
  const draw = useCallback(
    (link: string) => drawStreakCard({ days, firstName: getAuthUser()?.name?.split(' ')[0] || 'I', level, xp, exams, link }),
    [days, level, xp, exams],
  );

  return (
    <ShareCard
      kind="streak_card"
      title="Share your streak"
      description="Show friends you are practising every day."
      alt={`${days}-day streak card`}
      fileName={`dolearnn-${days}-day-streak.jpg`}
      message={(link) =>
        exams.length > 0
          ? `I'm on a ${days}-day streak preparing for ${exams.join(' & ')} on DoLearnn 🔥 Join me: ${link}`
          : `I'm on a ${days}-day practice streak on DoLearnn 🔥 Join me: ${link}`
      }
      draw={draw}
    >
      {compact ? (
        <button
          type="button"
          aria-label={`Share your ${days}-day streak`}
          className="-m-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95 dark:text-muted-foreground dark:hover:bg-white/10 dark:hover:text-accent2-400"
        >
          <Share2 className="h-4 w-4" aria-hidden />
        </button>
      ) : (
        <Button size="sm" variant="outline" className="h-8 rounded-full px-3 text-xs">
          <Share2 className="mr-1.5 h-3.5 w-3.5" /> Share
        </Button>
      )}
    </ShareCard>
  );
}
