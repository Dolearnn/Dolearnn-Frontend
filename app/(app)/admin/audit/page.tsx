'use client';

import { Suspense } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import EverythingTab from '@/components/admin/activity/EverythingTab';
import ProblemsTab from '@/components/admin/activity/ProblemsTab';
import StudentPanel from '@/components/admin/activity/StudentPanel';
import StudentsTab from '@/components/admin/activity/StudentsTab';
import { count } from '@/components/admin/activity/format';
import { Segments } from '@/components/admin/messages/parts';
import PageHeader from '@/components/dashboard/PageHeader';
import { activityKeys, getActivitySummary } from '@/lib/api/activity-log';

type Tab = 'students' | 'problems' | 'everything';

export default function AdminAuditPage() {
  return (
    <Suspense fallback={null}>
      <ActivityLog />
    </Suspense>
  );
}

// The tab, the open student and what the raw feed starts with live in the
// address, so Back works and a view can be shared.
function ActivityLog() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const asked = params.get('tab');
  const tab: Tab = asked === 'problems' || asked === 'everything' ? asked : 'students';
  const studentId = params.get('student');
  const start = { userId: params.get('user') ?? undefined, failedAction: params.get('failed') ?? undefined };
  const go = (next: Record<string, string>) => {
    const query = new URLSearchParams(next).toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const summary = useQuery({ queryKey: activityKeys.summary, queryFn: getActivitySummary, refetchInterval: 60_000 });
  const today = summary.data;

  return (
    <div>
      <PageHeader title="Activity log" description="What your students are doing, and who is stuck." />
      <p className="mb-4 rounded-2xl bg-gray-100 px-4 py-3 text-sm tabular-nums text-gray-800 dark:bg-white/5 dark:text-foreground/90" aria-live="polite">
        {today ? (
          <>
            <strong className="font-semibold">Today:</strong>{' '}
            {[
              count(today.activeStudents, 'student') + ' active',
              count(today.quizzes, 'quiz', 'quizzes'),
              count(today.tutoringActions, 'tutoring action'),
              count(today.problems, 'problem'),
            ].join(' · ')}
          </>
        ) : summary.isError ? (
          'Today’s numbers could not load.'
        ) : (
          'Counting today…'
        )}
      </p>
      <div className="mb-4 sm:max-w-lg">
        <Segments
          label="Activity log"
          options={
            [
              ['students', 'Students'],
              ['problems', today?.problems ? `Problems (${today.problems})` : 'Problems'],
              ['everything', 'Everything'],
            ] as const
          }
          value={tab}
          onChange={(next: Tab) => go(next === 'students' ? {} : { tab: next })}
        />
      </div>

      {tab === 'students' && <StudentsTab onOpen={(id) => go({ student: id })} />}
      {tab === 'problems' && (
        <ProblemsTab onOpen={(id) => go({ tab, student: id })} onDetails={(action) => go({ tab: 'everything', failed: action })} />
      )}
      {tab === 'everything' && <EverythingTab key={`${start.userId} ${start.failedAction}`} start={start} />}

      {studentId && tab !== 'everything' && (
        <StudentPanel
          id={studentId}
          onClose={() => go(tab === 'students' ? {} : { tab })}
          onEverything={() => go({ tab: 'everything', user: studentId })}
        />
      )}
    </div>
  );
}
