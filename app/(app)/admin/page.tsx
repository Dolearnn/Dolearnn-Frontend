'use client';

import Link from 'next/link';
import { Suspense, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarClock,
  CalendarX2,
  CheckCircle2,
  ClipboardList,
  Flag,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import PageHeader from '@/components/dashboard/PageHeader';
import { DashboardHomeSkeleton } from '@/components/dashboard/Skeletons';
import {
  adminKeys,
  listAdminBookingRequests,
  listAdminCancellationRequests,
  listAdminSessions,
  listAdminStudents,
  listAdminTeachers,
} from '@/lib/api/admin';
import { listAdminTeacherPayouts, paymentKeys } from '@/lib/api/payments';
import { listQuestionReports, reportKeys } from '@/lib/api/question-reports';
import { dailyKeys, getDailyStats, listDailyPool } from '@/lib/api/daily';
import { displayGrade, displaySubject, type Child, type Session, type Teacher } from '@/lib/types';
import { cn } from '@/lib/utils';
import { naira } from '@/lib/money';
import FunnelCard from '@/components/admin/FunnelCard';
import SharedMetrics from '@/components/admin/SharedMetrics';
import StudentsToWatch from '@/components/admin/StudentsToWatch';
import WeekComparison from '@/components/admin/WeekComparison';
import DropAlertStudents from '@/components/admin/DropAlertStudents';
import WeeklyChart from '@/components/admin/WeeklyChart';
import { getMetrics, metricKeys } from '@/lib/api/metrics';
import { getWatchList, watchKeys } from '@/lib/api/watch';

const EMPTY_STUDENTS: Child[] = [];
const EMPTY_SESSIONS: Session[] = [];
const EMPTY_TEACHERS: Teacher[] = [];

type Task = {
  id: string;
  icon: LucideIcon;
  title: string;
  detail: string;
  href: string;
  cta: string;
};

function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

// On a Monday there is too little of "this week" to read, so the page opens on
// the last full week.
function isMondayInLagos() {
  return new Date().toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'Africa/Lagos' }) === 'Mon';
}

export default function AdminHome() {
  const [period, setPeriod] = useState<'week' | 'last_week'>(() => (isMondayInLagos() ? 'last_week' : 'week'));
  const metricsQuery = useQuery({
    queryKey: metricKeys.report(period),
    queryFn: () => getMetrics(period),
    staleTime: 60_000,
  });
  const month = new Date().toISOString().slice(0, 7);

  const watchQuery = useQuery({ queryKey: watchKeys.list, queryFn: getWatchList, staleTime: 60_000 });

  const studentsQuery = useQuery({ queryKey: adminKeys.students, queryFn: listAdminStudents });
  const sessionsQuery = useQuery({ queryKey: adminKeys.sessions, queryFn: listAdminSessions });
  const teachersQuery = useQuery({ queryKey: adminKeys.teachers, queryFn: listAdminTeachers });
  const bookingsQuery = useQuery({ queryKey: adminKeys.bookingRequests, queryFn: listAdminBookingRequests });
  const cancellationsQuery = useQuery({ queryKey: adminKeys.cancellations, queryFn: listAdminCancellationRequests });
  const payoutsQuery = useQuery({
    queryKey: paymentKeys.adminPayouts(month),
    queryFn: () => listAdminTeacherPayouts(month),
  });

  const reportsQuery = useQuery({ queryKey: reportKeys.open, queryFn: listQuestionReports });
  const dailyStatsQuery = useQuery({ queryKey: dailyKeys.stats, queryFn: getDailyStats });
  const dailyPoolQuery = useQuery({
    queryKey: [...dailyKeys.pool, 'summary'],
    queryFn: () => listDailyPool({ pageSize: 1 }),
  });

  const students = studentsQuery.data ?? EMPTY_STUDENTS;
  const sessions = sessionsQuery.data ?? EMPTY_SESSIONS;
  const teachers = teachersQuery.data ?? EMPTY_TEACHERS;
  const isLoading = studentsQuery.isLoading || sessionsQuery.isLoading || teachersQuery.isLoading;
  const isError = studentsQuery.isError || sessionsQuery.isError || teachersQuery.isError;

  const pending = useMemo(
    () =>
      students.filter(
        (student) => student.intake && !student.assignedTeacherId && student.status !== 'Deactivated',
      ),
    [students],
  );
  const upcoming = useMemo(
    () =>
      sessions
        .filter((s) => s.status === 'Upcoming')
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    [sessions],
  );
  const completed = sessions.filter((s) => s.status === 'Completed');
  const activeTeachers = teachers.filter((teacher) => teacher.status !== 'Terminated');
  const sessionValue = completed.reduce((sum, s) => sum + s.amount, 0);

  const bookings = (bookingsQuery.data ?? []).filter((request) => request.status === 'Pending');
  const cancellations = (cancellationsQuery.data ?? []).filter(
    (request) => request.status.toUpperCase() === 'PENDING',
  );
  const payoutsDue = (payoutsQuery.data ?? []).filter(
    (payout) => payout.amount > 0 && payout.status !== 'Paid',
  );

  if (isLoading) {
    return <DashboardHomeSkeleton />;
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Overview" description="" />
        <div className="rounded-3xl bg-red-50 p-5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          We could not load the admin dashboard right now. Please try again.
        </div>
      </div>
    );
  }

  const tasks: Task[] = [];
  if (pending.length > 0) {
    tasks.push({
      id: 'requests',
      icon: ClipboardList,
      title: `${plural(pending.length, 'tutor request')} waiting for a teacher`,
      detail: pending
        .slice(0, 2)
        .map((c) => `${c.fullName} · ${displayGrade(c)} · ${c.intake ? displaySubject(c.intake) : 'No subject'}`)
        .join('   |   '),
      href: '/admin/intakes',
      cta: 'Match teacher',
    });
  }
  if (bookings.length > 0) {
    tasks.push({
      id: 'bookings',
      icon: CalendarClock,
      title: `${plural(bookings.length, 'lesson booking')} to schedule`,
      detail: bookings
        .slice(0, 2)
        .map((b) => `${b.childName ?? 'Learner'} · ${b.subject}`)
        .join('   |   '),
      href: '/admin/teaching/sessions',
      cta: 'Schedule',
    });
  }
  if (cancellations.length > 0) {
    tasks.push({
      id: 'cancellations',
      icon: CalendarX2,
      title: `${plural(cancellations.length, 'cancellation request')} to review`,
      detail: 'A learner or teacher asked to cancel or move a lesson.',
      href: '/admin/teaching/sessions',
      cta: 'Review',
    });
  }
  if (payoutsDue.length > 0) {
    tasks.push({
      id: 'payouts',
      icon: Wallet,
      title: `${plural(payoutsDue.length, 'teacher')} to pay this month`,
      detail: `${naira(payoutsDue.reduce((sum, payout) => sum + payout.amount, 0))} due from verified lessons.`,
      href: '/admin/payments',
      cta: 'Pay',
    });
  }

  const dailyToday = dailyStatsQuery.data?.[0]?.played ?? 0;
  const dailyDaysLeft = dailyPoolQuery.data?.summary.daysLeft;
  if (dailyDaysLeft !== undefined && dailyDaysLeft <= 7) {
    tasks.push({
      id: 'daily-pool',
      icon: Zap,
      title:
        dailyDaysLeft === 0
          ? 'The Daily quiz has run out of new questions'
          : `The Daily quiz has ${plural(dailyDaysLeft, 'day')} of new questions left`,
      detail: 'Add more questions so older ones do not start repeating.',
      href: '/admin/content/daily',
      cta: 'Add questions',
    });
  }

  const reported = reportsQuery.data?.length ?? 0;
  if (reported > 0) {
    tasks.push({
      id: 'reports',
      icon: Flag,
      title: `${plural(reported, 'question')} reported by learners`,
      detail: 'Check whether the answer or wording needs fixing.',
      href: '/admin/content/questions',
      cta: 'Review',
    });
  }

  const activeToday = metricsQuery.data?.activeToday;
  const toWatch = watchQuery.data?.students.length ?? 0;
  const watching = toWatch > 0 ? `${toWatch} to watch; ` : '';
  const waiting = tasks.length === 0 ? 'nothing is waiting for you' : `${plural(tasks.length, 'thing needs', 'things need')} you`;
  const summary =
    activeToday === undefined
      ? 'How students are doing, and what needs you.'
      : `${plural(activeToday, 'student')} active today; ${watching}${waiting}.`;

  // Tutoring stays one line; it has its own pages.
  const tutoring =
    activeTeachers.length === 0 && sessions.length === 0
      ? 'none yet.'
      : `${plural(activeTeachers.length, 'teacher')}, ${plural(upcoming.length, 'session')} coming up, ${completed.length} completed worth ${naira(sessionValue)}.`;
  const proRevenue = metricsQuery.data?.current.values.proRevenue.value;

  return (
    <div className="space-y-8">
      <PageHeader title="Overview" description={summary} />

      <section aria-labelledby="todo-heading">
        <h2 id="todo-heading" className="mb-3 font-display text-lg font-bold text-gray-950 dark:text-foreground">
          Needs your attention
        </h2>
        {tasks.length === 0 ? (
          <div className="flex items-center gap-3 rounded-3xl bg-accent2-50 p-5 dark:bg-accent2-500/10">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-accent2-600 dark:text-accent2-400" />
            <div>
              <p className="font-semibold text-gray-900 dark:text-foreground">You&apos;re all caught up</p>
              <p className="text-sm text-gray-600 dark:text-muted-foreground">
                No tutor requests, bookings, cancellations or payouts are waiting.
              </p>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:divide-border dark:border-border dark:bg-card">
            {tasks.map((task) => (
              <li key={task.id}>
                <Link
                  href={task.href}
                  className="group flex items-center gap-4 p-4 transition-colors hover:bg-accent2-50 dark:hover:bg-accent2-500/10 sm:px-5"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent2-100 text-brand dark:bg-accent2-500/20 dark:text-accent2-400">
                    <task.icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-gray-900 dark:text-foreground">{task.title}</span>
                    <span className="block truncate text-sm text-gray-500 dark:text-muted-foreground">
                      {task.detail}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand dark:text-accent2-400">
                    <span className="hidden sm:inline">{task.cta}</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="space-y-4">
        <div
          className="grid grid-cols-2 gap-1 rounded-2xl bg-gray-100 p-1 dark:bg-white/5 sm:max-w-sm"
          role="radiogroup"
          aria-label="Week to show"
        >
          {(
            [
              ['week', 'This week so far'],
              ['last_week', 'Last full week'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={period === value}
              onClick={() => setPeriod(value)}
              className={cn(
                'h-11 rounded-xl px-3 text-sm font-semibold transition-colors',
                period === value
                  ? 'bg-white text-gray-950 shadow-sm dark:bg-accent2-500 dark:text-brand'
                  : 'text-gray-600 dark:text-muted-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <SharedMetrics keys={['newSignups', 'activated', 'cameBack', 'weeklyActive']} period={period} />
      </div>

      <WeekComparison period={period} />
      <Suspense fallback={null}>
        <DropAlertStudents />
      </Suspense>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <FunnelCard />
        <WeeklyChart period={period} />
      </div>

      <StudentsToWatch />

      <section
        aria-labelledby="money-line-title"
        className="rounded-3xl border border-gray-200/80 bg-white p-4 text-sm leading-6 text-gray-700 dark:border-border dark:bg-card dark:text-foreground/90 sm:px-6"
      >
        <h2 id="money-line-title" className="sr-only">
          Tutoring and money
        </h2>
        <p className="tabular-nums">
          {proRevenue !== undefined && proRevenue !== null && (
            <>
              <Link href="/admin/payments" className="font-semibold text-brand underline-offset-4 hover:underline dark:text-accent2-400">
                Pro revenue
              </Link>{' '}
              {period === 'week' ? 'this week' : 'last week'}: {naira(proRevenue)}.{' '}
            </>
          )}
          <Link href="/admin/teaching/sessions" className="font-semibold text-brand underline-offset-4 hover:underline dark:text-accent2-400">
            Tutoring
          </Link>
          : {tutoring} Daily quiz: played {dailyToday} {dailyToday === 1 ? 'time' : 'times'} today.
        </p>
      </section>
    </div>
  );
}
