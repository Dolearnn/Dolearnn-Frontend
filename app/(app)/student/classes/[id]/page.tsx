'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, FileText, PlayCircle } from 'lucide-react';
import { JoinButton, classLabel } from '@/components/classes/ClassCards';
import { Skeleton } from '@/components/ui/skeleton';
import { classKeys, classTime, getMyClass } from '@/lib/api/classes';

export default function ClassPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({ queryKey: classKeys.one(id), queryFn: () => getMyClass(id), refetchInterval: 60_000 });
  const row = query.data;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/student/classes" className="inline-flex h-11 items-center gap-1.5 text-sm font-semibold text-brand dark:text-accent2-300">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All classes
      </Link>

      {query.isLoading ? (
        <Skeleton className="h-64 w-full rounded-3xl" />
      ) : query.isError || !row ? (
        <p className="rounded-3xl bg-red-50 p-5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {query.error instanceof Error ? query.error.message : 'We could not load this class.'}
        </p>
      ) : (
        <>
          <section className="rounded-3xl border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card sm:p-6">
            <p className="text-sm text-gray-500 dark:text-muted-foreground">
              {classTime(row.startsAt)} · {row.durationMins} minutes
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-gray-950 dark:text-foreground">{classLabel(row)}</h1>
            {row.topic && <p className="mt-1 text-[15px] text-gray-700 dark:text-foreground/85">Topic: {row.topic}</p>}
            {row.teacherName && <p className="text-sm text-gray-500 dark:text-muted-foreground">With {row.teacherName}</p>}
            {row.attended && <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">You joined this class.</p>}
            {!row.isPro && row.freeToJoin && !row.attended && !row.cancelled && row.joinState !== 'ENDED' && (
              <p className="mt-3 text-sm font-semibold text-brand dark:text-accent2-300">Your first live class is free. Come back here 10 minutes before it starts to join.</p>
            )}
            <div className="mt-5">
              <JoinButton liveClass={row} isPro={row.isPro} className="w-full sm:w-auto" />
            </div>
          </section>

          {row.joinState === 'ENDED' && (
            <section className="rounded-3xl border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card sm:p-6">
              <h2 className="font-display text-lg font-bold text-gray-950 dark:text-foreground">Recording and notes</h2>
              {!row.isPro ? (
                <p className="mt-2 text-sm text-gray-600 dark:text-muted-foreground">
                  Recordings come with Pro.{' '}
                  <Link href="/student/plan" className="font-semibold text-brand underline underline-offset-2 dark:text-accent2-300">
                    See Pro
                  </Link>
                </p>
              ) : !row.hasRecording ? (
                <p className="mt-2 text-sm text-gray-600 dark:text-muted-foreground">The teacher adds the recording the same evening. We will let you know.</p>
              ) : (
                <div className="mt-3 space-y-3">
                  {row.recordingUrl && (
                    <a
                      href={row.recordingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-12 items-center gap-2 rounded-2xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand/90"
                    >
                      <PlayCircle className="h-5 w-5" aria-hidden /> Watch the recording
                    </a>
                  )}
                  {row.notesUrl && (
                    <a
                      href={row.notesUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-12 items-center gap-2 rounded-2xl border border-gray-200 px-4 text-sm font-semibold text-gray-900 hover:bg-gray-50 dark:border-border dark:text-foreground dark:hover:bg-white/5"
                    >
                      <FileText className="h-5 w-5" aria-hidden /> Open the notes
                    </a>
                  )}
                  {row.notes && <p className="whitespace-pre-line text-sm leading-6 text-gray-800 dark:text-foreground/90">{row.notes}</p>}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
