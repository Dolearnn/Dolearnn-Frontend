'use client';

import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { card } from '@/components/admin/messages/parts';
import { useSettled } from '@/components/admin/messages/use-settled';
import { idlePill, selectedPill } from '@/components/quiz/pills';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { STAGES, STAGE_LABELS, activityKeys, listActivityStudents, type ActivityStudent, type StudentFilters } from '@/lib/api/activity-log';
import { groupName } from '@/lib/api/metrics';
import { cn } from '@/lib/utils';
import FlagPill from './FlagPill';
import { count, timeAgo } from './format';

const ANY = 'any';
const NO_FILTERS: StudentFilters = { page: 1, search: '', department: '', stage: '', flagged: false, seenDays: '' };
const COLUMNS = 'md:grid md:grid-cols-[minmax(0,1.2fr)_6.5rem_7rem_minmax(0,1.6fr)_9.5rem] md:items-center md:gap-4';
const muted = 'text-gray-600 dark:text-muted-foreground';

/** One row per student: how far they got, when they were last here and what they last did. */
export default function StudentsTab({ onOpen }: { onOpen: (id: string) => void }) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const asked = { ...filters, search: useSettled(filters.search, 300) };
  const query = useQuery({
    queryKey: activityKeys.students(asked),
    queryFn: () => listActivityStudents(asked),
    placeholderData: keepPreviousData,
  });
  const change = (next: Partial<StudentFilters>) => setFilters((current) => ({ ...current, page: 1, ...next }));
  const filtered = Boolean(filters.search || filters.department || filters.stage || filters.flagged || filters.seenDays);
  const students = query.data?.students ?? [];
  const pagination = query.data?.pagination;

  return (
    <section aria-label="Students" className={card}>
      <div className="grid grid-cols-2 gap-2 p-4 sm:p-5 lg:flex lg:items-center">
        <div className="relative col-span-2 lg:min-w-0 lg:flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
          <Input
            type="search"
            aria-label="Find a student by name"
            placeholder="Find a student by name"
            value={filters.search}
            onChange={(event) => change({ search: event.target.value })}
            className="h-11 rounded-2xl pl-10"
          />
        </div>
        <Choice
          label="Stage"
          value={filters.stage}
          any="Any stage"
          options={STAGES.map((stage) => [stage, STAGE_LABELS[stage]])}
          onChange={(stage) => change({ stage })}
        />
        <Choice
          label="Department"
          value={filters.department}
          any="Any department"
          options={['SCIENCE', 'ARTS', 'COMMERCIAL'].map((name) => [name, groupName('department', name)])}
          onChange={(department) => change({ department })}
        />
        <Choice
          label="Last seen"
          value={filters.seenDays}
          any="Seen any time"
          options={[
            ['1', 'Seen today'],
            ['7', 'Seen in 7 days'],
            ['30', 'Seen in 30 days'],
          ]}
          onChange={(seenDays) => change({ seenDays })}
        />
        <button
          type="button"
          aria-pressed={filters.flagged}
          onClick={() => change({ flagged: !filters.flagged })}
          className={cn(
            'h-11 rounded-2xl border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            filters.flagged ? selectedPill : idlePill,
          )}
        >
          Flagged only
        </button>
      </div>

      {query.isLoading ? (
        <div className="space-y-2 px-4 pb-5 sm:px-5" aria-busy>
          {[1, 2, 3, 4].map((row) => (
            <Skeleton key={row} className="h-14 rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="border-t border-gray-100 p-5 dark:border-border">
          <p className="text-sm text-red-700 dark:text-red-300">The students could not load.</p>
          <Button variant="outline" onClick={() => void query.refetch()} className="mt-3 h-11 rounded-2xl px-4">
            Try again
          </Button>
        </div>
      ) : students.length === 0 ? (
        <div className="border-t border-gray-100 px-5 py-10 text-center dark:border-border">
          <p className="font-semibold text-gray-950 dark:text-foreground">{filtered ? 'No student matches' : 'No students yet'}</p>
          <p className={cn('mt-1 text-sm', muted)}>
            {filtered ? 'Try a different name or fewer filters.' : 'Share your sign-up link, and each new student shows here.'}
          </p>
          {filtered && (
            <Button variant="outline" onClick={() => setFilters(NO_FILTERS)} className="mt-4 h-11 rounded-2xl px-4">
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <>
          <div
            aria-hidden
            className={cn(
              'hidden border-t border-gray-100 px-5 py-2.5 text-xs font-medium text-gray-500 dark:border-border dark:text-muted-foreground',
              COLUMNS,
            )}
          >
            <span>Student</span>
            <span>Stage</span>
            <span>Last seen</span>
            <span>Last action</span>
            <span>Flag</span>
          </div>
          <ul
            className={cn(
              'divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border',
              query.isPlaceholderData && 'opacity-60',
            )}
          >
            {students.map((student) => (
              <li key={student.id}>
                <StudentRow student={student} onOpen={() => onOpen(student.id)} />
              </li>
            ))}
          </ul>
          {pagination && (
            <div className={cn('flex items-center justify-between gap-3 border-t border-gray-100 px-4 py-3 text-sm dark:border-border sm:px-5', muted)}>
              <span className="tabular-nums">{count(pagination.total, 'student')}</span>
              {pagination.totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    disabled={filters.page <= 1}
                    onClick={() => change({ page: filters.page - 1 })}
                    className="h-11 rounded-2xl px-4"
                  >
                    Back
                  </Button>
                  <span className="whitespace-nowrap tabular-nums">
                    {pagination.page} of {pagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    disabled={filters.page >= pagination.totalPages}
                    onClick={() => change({ page: filters.page + 1 })}
                    className="h-11 rounded-2xl px-4"
                  >
                    Next
                  </Button>
                </div>
              )}
            </div>
          )}
        </>
      )}
      <p className="border-t border-gray-100 px-4 py-3 text-xs leading-5 text-gray-500 dark:border-border dark:text-muted-foreground sm:px-5">
        Activated means they finished a quiz. Came back means they finished quizzes on two or more days. Staff and test accounts are only
        in the Activity log, under Everything.
      </p>
    </section>
  );
}

function StudentRow({ student, onOpen }: { student: ActivityStudent; onOpen: () => void }) {
  const { lastAction, flag } = student;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'block w-full px-4 py-3.5 text-left text-sm transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring dark:hover:bg-white/5 sm:px-5',
        COLUMNS,
      )}
    >
      <span className="flex items-start justify-between gap-3 md:block">
        <span className="min-w-0">
          <span className="block truncate font-semibold text-gray-950 dark:text-foreground">{student.name}</span>
          {student.department && (
            <span className="block text-xs text-gray-500 dark:text-muted-foreground">{groupName('department', student.department)}</span>
          )}
        </span>
        {flag && (
          <span className="shrink-0 md:hidden">
            <FlagPill type={flag.type} />
          </span>
        )}
      </span>
      <span className={muted}>
        {STAGE_LABELS[student.stage]}
        <span className="md:hidden"> · </span>
      </span>
      <span className={muted}>
        <span className="sr-only">Last seen </span>
        {timeAgo(student.lastSeen)}
      </span>
      <span className="mt-1 block min-w-0 md:mt-0">
        {lastAction ? (
          <>
            <span className={cn('line-clamp-2', lastAction.failed ? 'text-red-700 dark:text-red-300' : 'text-gray-800 dark:text-foreground/90')}>
              {lastAction.text}
            </span>
            {/* Only when they have been back since without doing anything. */}
            {timeAgo(lastAction.at) !== timeAgo(student.lastSeen) && (
              <span className="block text-xs text-gray-500 dark:text-muted-foreground">{timeAgo(lastAction.at)}</span>
            )}
          </>
        ) : (
          <span className="text-gray-500 dark:text-muted-foreground">Nothing yet</span>
        )}
      </span>
      <span className="hidden md:block">{flag && <FlagPill type={flag.type} />}</span>
    </button>
  );
}

function Choice({
  label,
  value,
  any,
  options,
  onChange,
}: {
  label: string;
  value: string;
  any: string;
  options: Array<readonly [string, string]>;
  onChange: (next: string) => void;
}) {
  return (
    <Select value={value || ANY} onValueChange={(next) => onChange(next === ANY ? '' : next)}>
      <SelectTrigger aria-label={label} className="h-11 min-w-0 rounded-2xl lg:w-auto lg:min-w-[9.5rem]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{any}</SelectItem>
        {options.map(([key, text]) => (
          <SelectItem key={key} value={key}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
