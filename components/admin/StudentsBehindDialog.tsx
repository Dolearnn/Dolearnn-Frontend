'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { sheetContent } from '@/components/quiz/pills';
import { getStudentsBehind, groupName, metricKeys, type ComparedKey, type MetricDimension } from '@/lib/api/metrics';
import { cn } from '@/lib/utils';

export type StudentsBehindTarget = {
  metric: ComparedKey;
  label: string;
  from: string;
  to: string;
  dimension?: MetricDimension;
  group?: string;
};

// What the two sides of each rate are called. Counts and averages have one list.
const SIDES: Partial<Record<ComparedKey, { done: string; missed: string }>> = {
  activated: { done: 'Activated', missed: 'Not yet' },
  cameBack: { done: 'Came back', missed: 'Did not return' },
  freeToPro: { done: 'Paid', missed: 'Still free' },
  classAttendance: { done: 'Joined', missed: 'Missed a class' },
  renewal: { done: 'Renewed', missed: 'Did not renew' },
};

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });
}

/** The students a number was worked out from, quietest first. */
export default function StudentsBehindDialog({ target, onClose }: { target: StudentsBehindTarget; onClose: () => void }) {
  const sides = SIDES[target.metric];
  const [show, setShow] = useState<'all' | 'done' | 'missed'>(sides ? 'missed' : 'all');
  const request = {
    metric: target.metric,
    from: target.from,
    to: target.to,
    show,
    dimension: target.dimension,
    group: target.group,
  };
  const query = useQuery({ queryKey: metricKeys.students(request), queryFn: () => getStudentsBehind(request), staleTime: 60_000 });
  const group = target.dimension && target.group ? groupName(target.dimension, target.group) : null;
  // `to` is the first moment after the period.
  const lastDay = new Date(new Date(target.to).getTime() - 1).toISOString();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('flex max-h-[85vh] max-w-lg flex-col', sheetContent)}>
        <DialogHeader>
          <DialogTitle>
            {target.label}
            {group ? `: ${group}` : ''}
          </DialogTitle>
          <DialogDescription>
            The students behind this number, {shortDate(target.from)} to {shortDate(lastDay)}. Those quiet the longest come
            first.
          </DialogDescription>
        </DialogHeader>

        {sides && (
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-gray-100 p-1 dark:bg-white/5" role="radiogroup" aria-label="Show">
            {(['missed', 'done'] as const).map((side) => (
              <button
                key={side}
                type="button"
                role="radio"
                aria-checked={show === side}
                onClick={() => setShow(side)}
                className={cn(
                  'h-11 rounded-xl px-3 text-sm font-semibold transition-colors',
                  show === side
                    ? 'bg-white text-gray-950 shadow-sm dark:bg-accent2-500 dark:text-brand'
                    : 'text-gray-600 dark:text-muted-foreground',
                )}
              >
                {sides[side]}
              </button>
            ))}
          </div>
        )}

        <div className="-mx-6 min-h-0 flex-1 overflow-y-auto px-6">
          {query.isLoading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((item) => (
                <Skeleton key={item} className="h-16 rounded-2xl" />
              ))}
            </div>
          ) : query.isError || !query.data ? (
            <p className="text-sm text-red-700 dark:text-red-300">This list could not load. Close it and try again.</p>
          ) : query.data.total === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500 dark:text-muted-foreground">No students here for these days.</p>
          ) : (
            <>
              <p className="text-sm font-medium tabular-nums text-gray-700 dark:text-foreground">
                {query.data.total} {query.data.total === 1 ? 'student' : 'students'}
                {query.data.students.length < query.data.total ? `, showing ${query.data.students.length}` : ''}
              </p>
              <ul className="mt-1 divide-y divide-gray-100 dark:divide-border">
                {query.data.students.map((student) => (
                  <li key={student.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-gray-950 dark:text-foreground">{student.name}</p>
                      {student.detail && <p className="text-sm text-gray-700 dark:text-foreground/90">{student.detail}</p>}
                      <p className="text-xs text-gray-500 dark:text-muted-foreground">
                        {[
                          student.department ? groupName('department', student.department) : null,
                          `joined ${shortDate(student.signedUpAt)}`,
                          student.lastActiveAt ? `last practised ${shortDate(student.lastActiveAt)}` : 'has not practised yet',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    {student.whatsapp ? (
                      <a
                        href={`https://wa.me/${student.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                          `Hi ${student.name.split(' ')[0]}, this is DoLearnn. `,
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-11 shrink-0 items-center rounded-2xl border border-gray-200 px-3 text-sm font-semibold text-gray-900 hover:bg-gray-50 dark:border-border dark:text-foreground dark:hover:bg-white/5"
                      >
                        WhatsApp<span className="sr-only"> {student.name}</span>
                      </a>
                    ) : (
                      <Link
                        href={`/admin/messages?to=${student.id}`}
                        className="inline-flex h-11 shrink-0 items-center rounded-2xl border border-gray-200 px-3 text-sm font-semibold text-gray-900 hover:bg-gray-50 dark:border-border dark:text-foreground dark:hover:bg-white/5"
                      >
                        Message<span className="sr-only"> {student.name}</span>
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
