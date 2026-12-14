'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock } from 'lucide-react';
import { ClassRow, JoinButton, classLabel } from '@/components/classes/ClassCards';
import PageHeader from '@/components/dashboard/PageHeader';
import { Skeleton } from '@/components/ui/skeleton';
import { DEPARTMENT_NAMES } from '@/lib/api/billing';
import { classKeys, classTime, getMyClasses, type MyClasses } from '@/lib/api/classes';
import { trackEvent } from '@/lib/api/activity';

export default function ClassesPage() {
  const query = useQuery({ queryKey: classKeys.mine, queryFn: getMyClasses, refetchInterval: 60_000 });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Live classes" description="Live on Google Meet every week. Missed one? The recording and notes are up the same evening." />

      {query.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full rounded-[28px]" />
          <Skeleton className="h-56 w-full rounded-3xl" />
        </div>
      ) : query.isError || !query.data ? (
        <p className="rounded-3xl bg-red-50 p-5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          We could not load your classes. Check your connection and refresh the page.
        </p>
      ) : (
        <ClassesContent data={query.data} />
      )}
    </div>
  );
}

function ClassesContent({ data }: { data: MyClasses }) {
  const { next, upcoming, earlier, isPro, freeClass, placement } = data;

  // A free learner sees the classes as part of the Pro offer.
  useEffect(() => {
    if (!isPro) trackEvent({ event: 'upgrade_viewed', where: 'class_teaser' });
  }, [isPro]);
  const coreName = placement.core === 'MATHS' ? 'Mathematics' : 'English';

  return (
    <>
      <section
        aria-labelledby="next-class-heading"
        className="relative overflow-hidden rounded-[28px] bg-brand p-5 text-white shadow-[0_18px_40px_-24px_rgba(4,66,114,0.9)] dark:bg-[hsl(208,70%,16%)] sm:p-7"
      >
        <p className="text-sm font-medium text-white/75">Your next class</p>
        {next ? (
          <>
            <h2 id="next-class-heading" className="mt-2 font-display text-3xl font-extrabold tracking-tight">
              {classLabel(next)}
            </h2>
            <p className="mt-1 text-[15px] text-white/85">
              {classTime(next.startsAt)}
              {next.topic ? ` · ${next.topic}` : ''}
              {next.teacherName ? ` · with ${next.teacherName}` : ''}
            </p>
            {freeClass && <p className="mt-3 text-sm font-semibold text-accent2-300">Your first live class is free. Join this one, or choose another below.</p>}
            <JoinButton liveClass={next} isPro={isPro} className="mt-5 w-full bg-white text-brand hover:bg-white/90 sm:w-auto" />
          </>
        ) : (
          <h2 id="next-class-heading" className="mt-2 font-display text-2xl font-bold">
            The next timetable is on its way. We will tell you as soon as it is up.
          </h2>
        )}
      </section>

      <p className="rounded-3xl bg-gray-100 px-4 py-3 text-sm leading-6 text-gray-800 dark:bg-white/5 dark:text-foreground/90">
        {placement.department ? (
          <>
            Your classes: the <strong className="font-semibold">{DEPARTMENT_NAMES[placement.department]}</strong> class on Fridays and{' '}
            <strong className="font-semibold">{coreName}</strong>, your weaker core subject so far. You are welcome in the other core class too.
          </>
        ) : (
          <>
            Tell us your department (Science, Arts or Commercial) to get your Friday class.{' '}
            <Link href="/student/plan" className="font-semibold text-brand underline underline-offset-2 dark:text-accent2-300">
              Add it on the Plan page
            </Link>
          </>
        )}
      </p>

      <ListCard title="Coming up" empty="No classes in the next two weeks yet.">
        {upcoming.map((row) => (
          <ClassRow key={row.id} liveClass={row} />
        ))}
      </ListCard>

      <ListCard title="Earlier this month" empty="Recordings of this month's classes will appear here." note="Catch up on anything before your first class.">
        {earlier.map((row) => (
          <ClassRow key={row.id} liveClass={row} past />
        ))}
      </ListCard>

      {!isPro && (
        <p className="flex items-start gap-3 rounded-3xl border border-gray-200/80 bg-white p-4 text-sm leading-6 dark:border-border dark:bg-card">
          <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-brand dark:text-accent2-300" aria-hidden />
          <span>
            {freeClass ? 'After your free class, live classes, recordings and notes come with Pro.' : 'Live classes, recordings and notes come with Pro.'} You join the next class on the timetable the day you pay.{' '}
            <Link href="/student/plan" className="font-semibold text-brand underline underline-offset-2 dark:text-accent2-300">
              See Pro
            </Link>
          </span>
        </p>
      )}
    </>
  );
}

function ListCard({ title, note, empty, children }: { title: string; note?: string; empty: string; children: React.ReactNode[] }) {
  return (
    <section className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-5">
      <h2 className="font-display text-lg font-bold text-gray-950 dark:text-foreground">{title}</h2>
      {note && <p className="mt-0.5 text-sm text-gray-500 dark:text-muted-foreground">{note}</p>}
      {children.length === 0 ? (
        <p className="mt-3 text-sm text-gray-600 dark:text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-100 dark:divide-white/10">{children}</ul>
      )}
    </section>
  );
}
