'use client';

import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import WeekDays from '@/components/week/WeekDays';
import { ApiError } from '@/lib/api/client';
import { reportMessageTap } from '@/lib/api/messages';
import { getParentReportPage, parentReportKeys, setSundayReports, type WeekReport } from '@/lib/api/parent-report';
import { cn } from '@/lib/utils';

const card = 'rounded-3xl border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card';
const label = 'text-sm text-gray-600 dark:text-muted-foreground';
const strong = 'font-display font-bold text-gray-950 dark:text-foreground';

const dayMonth = (day: string) =>
  new Date(`${day}T12:00:00+01:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });

const classTime = (iso: string) =>
  new Date(iso)
    .toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' })
    .replace(':00', '');

const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;

/** One week of one student, for a parent. No sign-in; nothing here can be changed except the Sunday message. */
export default function ParentReport({ id }: { id: string }) {
  const query = useQuery({
    queryKey: parentReportKeys.page(id),
    queryFn: () => getParentReportPage(id),
    staleTime: 60_000,
    retry: (failures, error) => failures < 2 && !(error instanceof ApiError && error.status === 404),
  });
  const loaded = Boolean(query.data);
  useEffect(() => {
    if (loaded) reportMessageTap(id);
  }, [id, loaded]);

  if (query.isLoading) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading the report">
        <Skeleton className="h-16 rounded-3xl" />
        <Skeleton className="h-32 rounded-3xl" />
        <Skeleton className="h-40 rounded-3xl" />
      </div>
    );
  }
  if (!query.data) {
    const gone = query.error instanceof ApiError && query.error.status === 404;
    return (
      <div className={cn(card, 'text-center')}>
        <h1 className={cn(strong, 'text-xl')}>{gone ? 'This report is no longer available' : 'The report could not load'}</h1>
        <p className={cn(label, 'mt-2 leading-6')}>
          {gone ? 'Links stop working after 8 weeks. The next report comes on Sunday.' : 'Check your connection and try again.'}
        </p>
        {!gone && (
          <Button onClick={() => void query.refetch()} className="mt-4 h-12 w-full rounded-2xl">
            Try again
          </Button>
        )}
      </div>
    );
  }
  return <Report id={id} report={query.data} />;
}

function Report({ id, report }: { id: string; report: WeekReport }) {
  const { scorePercent: score, lastWeekPercent: before, improved, focus, nextClass, exam } = report;
  const thisWeek = report.today < 7 ? ' so far' : '';

  return (
    <div className="space-y-4">
      <header className="px-1">
        <h1 className={cn(strong, 'break-words text-2xl')}>{report.firstName}&apos;s week</h1>
        <p className={label}>
          {dayMonth(report.weekStart)} to {dayMonth(report.weekEnd)}
        </p>
      </header>

      <section className={card} aria-label="Practice">
        <p className={cn(strong, 'text-lg')}>
          {report.practiceDays > 0 ? `Practised on ${days(report.practiceDays)}${thisWeek}` : `No practice${thisWeek || ' this week'}`}
        </p>
        <p className={cn(label, 'mt-0.5')}>
          {report.practiceDays === 0
            ? 'Ten minutes a day is enough to get going again.'
            : report.questions > 0
              ? `${report.questions.toLocaleString('en-NG')} ${report.questions === 1 ? 'question' : 'questions'} answered`
              : 'Played the Daily quiz'}
        </p>
        <WeekDays days={report.days} today={report.today} className="mt-4" />
      </section>

      {score !== null && (
        <section className={card} aria-label="Score">
          <p className={label}>Questions answered correctly</p>
          <div className="mt-1 flex items-baseline gap-3">
            <p className={cn(strong, 'text-5xl tabular-nums')}>{score}%</p>
            {before !== null && <p className={label}>Last week {before}%</p>}
          </div>
        </section>
      )}

      {improved && (
        <section className={card} aria-label="Most improved topic">
          <p className={label}>Most improved</p>
          <p className={cn(strong, 'mt-0.5 break-words text-lg')}>{improved.name}</p>
          <p className={label}>{improved.subject}</p>
          <dl className="mt-4 space-y-2">
            <Bar name="First try" percent={improved.from} className="bg-gray-300 dark:bg-white/20" />
            <Bar name="Latest" percent={improved.to} className="bg-accent2-400" />
          </dl>
        </section>
      )}

      {(focus || nextClass || exam) && (
        <section className={cn(card, 'divide-y divide-gray-100 py-1 dark:divide-border')} aria-label="What comes next">
          {focus && <Next title="Next focus" value={focus.name} detail={`${focus.subject}, ${focus.percent}% right so far`} />}
          {nextClass && <Next title="Next live class" value={nextClass.subject} detail={classTime(nextClass.startsAt)} />}
          {exam && <Next title="Exam" value={exam.days === 0 ? 'Today' : `${days(exam.days)} to go`} detail={exam.name} />}
        </section>
      )}

      <p className={cn(label, 'px-1 leading-6')}>
        These numbers come from practice on DoLearnn. They show effort and progress; they do not predict an exam score.
      </p>

      {report.reportsOn !== null && <SundayChoice id={id} on={report.reportsOn} name={report.firstName} />}

      <p className={cn(label, 'text-center')}>
        <Link href="/" className="inline-flex min-h-[44px] items-center font-semibold text-brand underline-offset-4 hover:underline dark:text-accent2-300">
          What is DoLearnn?
        </Link>
      </p>
    </div>
  );
}

function Bar({ name, percent, className }: { name: string; percent: number; className: string }) {
  return (
    <div className="grid grid-cols-[4.5rem_1fr_3rem] items-center gap-3">
      <dt className={label}>{name}</dt>
      <dd className="contents">
        <span className="h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-white/5" aria-hidden>
          <span className={cn('block h-full rounded-full', className)} style={{ width: `${percent}%` }} />
        </span>
        <span className={cn(strong, 'text-right tabular-nums')}>{percent}%</span>
      </dd>
    </div>
  );
}

function Next({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <div className="py-4">
      <p className={label}>{title}</p>
      <p className={cn(strong, 'mt-0.5 break-words text-lg')}>{value}</p>
      <p className={label}>{detail}</p>
    </div>
  );
}

function SundayChoice({ id, on, name }: { id: string; on: boolean; name: string }) {
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: (next: boolean) => setSundayReports(id, next),
    onSuccess: ({ reportsOn }) =>
      queryClient.setQueryData<WeekReport>(parentReportKeys.page(id), (current) => current && { ...current, reportsOn }),
  });
  return (
    <section className={cn(card, 'text-center')} aria-live="polite">
      <p className="text-sm leading-6 text-gray-700 dark:text-foreground/90">
        {on ? `We send ${name}'s report every Sunday evening on WhatsApp.` : `${name}'s Sunday reports are stopped.`}
      </p>
      <Button variant="outline" disabled={change.isPending} onClick={() => change.mutate(!on)} className="mt-3 h-12 w-full rounded-2xl">
        {change.isPending ? 'Saving…' : on ? 'Stop these reports' : 'Start them again'}
      </Button>
      {change.isError && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
          That did not save. Please try again.
        </p>
      )}
    </section>
  );
}
