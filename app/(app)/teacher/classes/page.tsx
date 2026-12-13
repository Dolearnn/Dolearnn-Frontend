'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import ClassRegisterDialog, { adminClassLabel } from '@/components/classes/ClassRegisterDialog';
import ClassSelfChecks from '@/components/week/ClassSelfChecks';
import PageHeader from '@/components/dashboard/PageHeader';
import { Skeleton } from '@/components/ui/skeleton';
import { classKeys, classTime, getTeacherClasses, type AdminClass } from '@/lib/api/classes';
import { cn } from '@/lib/utils';

export default function TeacherClassesPage() {
  const query = useQuery({ queryKey: classKeys.teacher, queryFn: getTeacherClasses });
  const [open, setOpen] = useState<AdminClass | null>(null);
  const now = Date.now();
  const classes = query.data?.classes ?? [];
  const upcoming = classes.filter((row) => new Date(row.startsAt).getTime() + row.durationMins * 60_000 >= now);
  const past = classes.filter((row) => new Date(row.startsAt).getTime() + row.durationMins * 60_000 < now).reverse();

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Live classes" description="Your group classes on Google Meet. After each class, add the recording and notes the same evening." />
      {query.isLoading ? (
        <Skeleton className="h-64 w-full rounded-3xl" />
      ) : query.isError ? (
        <p className="rounded-3xl bg-red-50 p-5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">Your classes could not load. Refresh to try again.</p>
      ) : (
        <>
          <Section title="Coming up" empty="No classes on the published timetable for you yet.">
            {upcoming.map((row) => (
              <Row key={row.id} row={row} onOpen={() => setOpen(row)} showLink />
            ))}
          </Section>
          <ClassSelfChecks />
          <Section title="Last 30 days" empty="No past classes yet.">
            {past.map((row) => (
              <Row key={row.id} row={row} onOpen={() => setOpen(row)} />
            ))}
          </Section>
        </>
      )}
      {open && <ClassRegisterDialog liveClass={open} as="teacher" onClose={() => setOpen(null)} />}
    </div>
  );
}

function Section({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <section className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-5">
      <h2 className="font-display text-lg font-bold text-gray-950 dark:text-foreground">{title}</h2>
      {children.length === 0 ? <p className="mt-2 text-sm text-gray-600 dark:text-muted-foreground">{empty}</p> : <ul className="mt-2 divide-y divide-gray-100 dark:divide-white/10">{children}</ul>}
    </section>
  );
}

function Row({ row, onOpen, showLink }: { row: AdminClass; onOpen: () => void; showLink?: boolean }) {
  const needsRecording = !showLink && !row.cancelledAt && !row.recordingUrl && !row.notesUrl && !row.notes;
  return (
    <li className="flex items-center gap-3 py-3">
      <button type="button" onClick={onOpen} className="min-h-14 min-w-0 flex-1 text-left">
        <p className={cn('truncate text-sm font-semibold text-gray-900 dark:text-foreground', row.cancelledAt && 'line-through')}>{adminClassLabel(row)}</p>
        <p className="truncate text-xs leading-5 text-gray-500 dark:text-muted-foreground">
          {[classTime(row.startsAt), row.topic, `${row.attended} joined`, row.cancelledAt ? 'Cancelled' : null].filter(Boolean).join(' · ')}
        </p>
        {needsRecording && <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">Add the recording</p>}
      </button>
      {showLink && row.meetLink && !row.cancelledAt && (
        <a
          href={row.meetLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 shrink-0 items-center gap-1 rounded-2xl border border-gray-200 px-3 text-sm font-semibold text-gray-900 hover:bg-gray-50 dark:border-border dark:text-foreground dark:hover:bg-white/5"
        >
          Meet <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      )}
    </li>
  );
}
