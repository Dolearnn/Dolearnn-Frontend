'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import SendResetLink from '@/components/admin/SendResetLink';
import { FLAGS } from '@/components/admin/StudentsToWatch';
import FixEmail from '@/components/admin/students/FixEmail';
import PersonRecord from '@/components/admin/students/PersonRecord';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { STAGE_LABELS, activityKeys, getStudentStory, type StoryDay, type StoryLine, type StudentStory } from '@/lib/api/activity-log';
import { groupName } from '@/lib/api/metrics';
import { cn } from '@/lib/utils';
import { clock, dayName, deviceLabel, timeAgo } from './format';

/** One student: what to do about them, their scores and payments, and their days as a short story. */
export default function StudentPanel({ id, onClose, onEverything }: { id: string; onClose: () => void; onEverything: () => void }) {
  const query = useQuery({ queryKey: activityKeys.story(id), queryFn: () => getStudentStory(id) });
  const [fixingEmail, setFixingEmail] = useState(false);
  const student = query.data?.student;
  const locked = student?.flags.some((flag) => flag.type === 'LOCKED_OUT');

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <SheetHeader className="space-y-1 p-5 pr-12 text-left sm:p-6 sm:pr-12">
          <SheetTitle className="break-words font-display text-xl font-bold">{student?.name ?? 'Student'}</SheetTitle>
          <SheetDescription>{student ? about(student) : 'Day by day'}</SheetDescription>
        </SheetHeader>

        {query.isLoading ? (
          <div className="space-y-3 px-5 sm:px-6" aria-busy>
            <Skeleton className="h-11 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        ) : !query.data || !student ? (
          <p className="px-5 text-sm text-red-700 dark:text-red-300 sm:px-6">
            {query.error instanceof Error ? query.error.message : 'This student could not load. Please try again.'}
          </p>
        ) : (
          <>
            <div className="space-y-4 px-5 sm:px-6">
              {student.flags.length > 0 && (
                <ul className="space-y-2 rounded-2xl bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-500/10 dark:text-amber-100">
                  {student.flags.map((flag) => (
                    <li key={flag.type}>
                      <strong className="font-semibold">{FLAGS[flag.type].label}.</strong> {flag.detail}
                    </li>
                  ))}
                </ul>
              )}
              {locked && <SendResetLink userId={student.id} />}
              <div className="flex flex-wrap gap-2">
                <Button asChild variant={locked ? 'outline' : 'default'} className="h-11 rounded-2xl px-5 max-sm:flex-1">
                  <Link href={`/admin/messages?to=${student.id}`}>Message</Link>
                </Button>
                <Button variant="outline" onClick={onEverything} className="h-11 rounded-2xl px-4 max-sm:flex-1">
                  See every step
                </Button>
                {!fixingEmail && (
                  <Button variant="outline" onClick={() => setFixingEmail(true)} className="h-11 rounded-2xl px-4 max-sm:flex-1">
                    Fix email
                  </Button>
                )}
                <Button asChild variant="outline" className="h-11 rounded-2xl px-4 max-sm:flex-1">
                  <Link href={`/admin/students?merge=${student.id}`}>Merge</Link>
                </Button>
              </div>
              {fixingEmail && <FixEmail userId={student.id} onDone={() => setFixingEmail(false)} />}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <Fact label="Last seen" value={timeAgo(student.lastSeen)} />
                <Fact label="Device" value={deviceLabel(student.userAgent) ?? 'Not known'} />
                {student.source && (
                  <Fact
                    label="Came from"
                    value={[groupName('source', student.source), student.invitedBy && `shared by ${student.invitedBy}`].filter(Boolean).join(', ')}
                  />
                )}
                {student.contact && (
                  <>
                    <Fact label="Email" value={student.contact.email} />
                    <Fact label="IP address" value={student.contact.ipAddress ?? 'Not known'} />
                  </>
                )}
              </dl>
              <div className="pt-2">
                <PersonRecord userId={student.id} />
              </div>
            </div>

            <h3 className="mt-6 px-5 font-display text-base font-bold text-gray-950 dark:text-foreground sm:px-6">Day by day</h3>
            <ol className="mt-1 divide-y divide-gray-100 px-5 pb-6 dark:divide-border sm:px-6">
              {query.data.days.map((day) => (
                <Day key={day.kind === 'day' ? day.date : day.from} day={day} />
              ))}
            </ol>
            <p className="mt-auto border-t border-gray-100 px-5 py-4 text-xs text-gray-500 dark:border-border dark:text-muted-foreground sm:px-6">
              Up to the last 30 days, Lagos time.
            </p>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function about(student: StudentStory['student']) {
  const joined = new Date(student.joinedAt).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  });
  return [STAGE_LABELS[student.stage], student.department && groupName('department', student.department), `joined ${joined}`]
    .filter(Boolean)
    .join(' · ');
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-gray-500 dark:text-muted-foreground">{label}</dt>
      <dd className="break-words text-gray-900 dark:text-foreground">{value}</dd>
    </div>
  );
}

const LINE_COLOUR: Record<StoryLine['kind'], string> = {
  did: 'text-gray-800 dark:text-foreground/90',
  problem: 'text-red-700 dark:text-red-300',
  sent: 'text-gray-500 dark:text-muted-foreground',
};

function Day({ day }: { day: StoryDay }) {
  if (day.kind === 'quiet') {
    return (
      <li className="py-3 text-sm text-gray-500 dark:text-muted-foreground">
        {day.days === 1 ? `${dayName(day.from)}: no activity` : `${dayName(day.from)} to ${dayName(day.to)}: no activity for ${day.days} days`}
      </li>
    );
  }
  return (
    <li className="py-3">
      <p className="text-sm font-semibold text-gray-950 dark:text-foreground">{dayName(day.date)}</p>
      {day.lines.length === 0 ? (
        <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">Opened the site but did not do anything.</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {day.lines.map((line) => (
            <li key={`${line.at} ${line.text}`} className="flex gap-3 text-sm leading-6">
              <time
                dateTime={line.at}
                className="w-16 shrink-0 whitespace-nowrap text-xs leading-6 tabular-nums text-gray-500 dark:text-muted-foreground"
              >
                {clock(line.at)}
              </time>
              <span className={cn('min-w-0 break-words', LINE_COLOUR[line.kind])}>{line.text}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
