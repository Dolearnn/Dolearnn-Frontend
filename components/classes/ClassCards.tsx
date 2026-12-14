'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Loader2, PlayCircle, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { ApiError } from '@/lib/api/client';
import { DEPARTMENT_NAMES } from '@/lib/api/billing';
import { classTime, joinClass, type LearnerClass } from '@/lib/api/classes';
import { cn } from '@/lib/utils';

export function classLabel(row: Pick<LearnerClass, 'kind' | 'department' | 'subjectName'>) {
  return row.kind === 'DEPARTMENT' && row.department ? `${row.subjectName} · ${DEPARTMENT_NAMES[row.department]}` : row.subjectName;
}

/** Join button (for Pro, or for a new student's free class): records attendance, then opens Google Meet in this tab (the app on phones). */
export function JoinButton({ liveClass, isPro, className }: { liveClass: LearnerClass; isPro: boolean; className?: string }) {
  const { toast } = useToast();
  const [opening, setOpening] = useState(false);
  const join = useMutation({
    mutationFn: () => joinClass(liveClass.id),
    onSuccess: ({ meetLink }) => {
      setOpening(true);
      window.location.assign(meetLink);
    },
    onError: (error) =>
      toast({
        title: 'Could not join',
        description: error instanceof ApiError || error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      }),
  });

  if (!isPro && !liveClass.freeToJoin) {
    return (
      <Button asChild className={cn('h-12 rounded-2xl', className)}>
        <Link href="/student/plan">Get Pro to join</Link>
      </Button>
    );
  }
  if (liveClass.joinState === 'CANCELLED') return <p className="text-sm font-semibold text-red-700 dark:text-red-300">This class was cancelled.</p>;
  if (liveClass.joinState === 'NOT_YET') {
    return (
      <Button type="button" disabled className={cn('h-12 rounded-2xl', className)}>
        Join opens at {new Date(liveClass.joinOpensAt).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' })}
      </Button>
    );
  }
  if (liveClass.joinState === 'ENDED') return null;
  return (
    <Button type="button" onClick={() => join.mutate()} disabled={join.isPending || opening} className={cn('h-12 rounded-2xl', className)}>
      {join.isPending || opening ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Video className="mr-2 h-4 w-4" aria-hidden />}
      {opening ? 'Opening Google Meet…' : 'Join on Google Meet'}
    </Button>
  );
}

/** One row in a list of classes. */
export function ClassRow({ liveClass, past }: { liveClass: LearnerClass; past?: boolean }) {
  return (
    <li>
      <Link
        href={`/student/classes/${liveClass.id}`}
        className="flex min-h-16 items-center gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-gray-50 dark:hover:bg-white/5"
      >
        <div className="min-w-0 flex-1">
          <p className={cn('truncate text-sm font-semibold text-gray-900 dark:text-foreground', liveClass.cancelled && 'line-through')}>
            {classLabel(liveClass)}
            {!liveClass.placed && <span className="ml-2 text-xs font-medium text-gray-500 dark:text-muted-foreground">Optional</span>}
          </p>
          <p className="truncate text-xs leading-5 text-gray-500 dark:text-muted-foreground">
            {[classTime(liveClass.startsAt), liveClass.topic, liveClass.cancelled ? 'Cancelled' : null].filter(Boolean).join(' · ')}
          </p>
        </div>
        {past &&
          (liveClass.hasRecording ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand dark:text-accent2-300">
              <PlayCircle className="h-4 w-4" aria-hidden /> Recording
            </span>
          ) : liveClass.attended ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" aria-hidden /> Joined
            </span>
          ) : (
            <span className="shrink-0 text-xs text-gray-500 dark:text-muted-foreground">Recording soon</span>
          ))}
      </Link>
    </li>
  );
}
