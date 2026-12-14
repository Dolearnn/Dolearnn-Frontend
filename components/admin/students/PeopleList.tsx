'use client';

import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Choice } from '@/components/admin/activity/Choice';
import FlagPill from '@/components/admin/activity/FlagPill';
import { timeAgo } from '@/components/admin/activity/format';
import { card } from '@/components/admin/messages/parts';
import { people as peopleCount, useSettled } from '@/components/admin/messages/use-settled';
import { idlePill, selectedPill } from '@/components/quiz/pills';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { STAGE_LABELS } from '@/lib/api/activity-log';
import { groupName } from '@/lib/api/metrics';
import {
  BAND_LABELS,
  LEVEL_LABELS,
  PLANS,
  PLAN_LABELS,
  listPeople,
  peopleKeys,
  type PeopleFilters,
  type Person,
  type PersonPlan,
} from '@/lib/api/people';
import { cn } from '@/lib/utils';
import PlanPill from './PlanPill';

const NO_FILTERS: PeopleFilters = {
  page: 1,
  search: '',
  plan: '',
  department: '',
  level: '',
  band: '',
  stage: '',
  seenDays: '',
  flagged: false,
};
const COLUMNS = 'lg:grid lg:grid-cols-[minmax(0,1.6fr)_7.5rem_6.5rem_5.5rem_6rem_7rem_9.5rem] lg:items-center lg:gap-3';
const muted = 'text-gray-600 dark:text-muted-foreground';

/** Everyone in one list: people who only left their email, then Free, Pro and Expired students. */
export default function PeopleList({ startPlan, onOpen }: { startPlan: PersonPlan | ''; onOpen: (person: Person) => void }) {
  const [filters, setFilters] = useState<PeopleFilters>({ ...NO_FILTERS, plan: startPlan });
  const [showFilters, setShowFilters] = useState(false);
  const asked = { ...filters, search: useSettled(filters.search, 300) };
  const query = useQuery({ queryKey: peopleKeys.list(asked), queryFn: () => listPeople(asked), placeholderData: keepPreviousData });
  const change = (next: Partial<PeopleFilters>) => setFilters((current) => ({ ...current, page: 1, ...next }));
  const narrowed = [filters.department, filters.level, filters.band, filters.stage, filters.seenDays, filters.flagged].filter(Boolean).length;
  const filtered = Boolean(filters.search || filters.plan || narrowed);
  const list = query.data?.people ?? [];
  const counts = query.data?.counts;
  const pagination = query.data?.pagination;
  const everyone = counts && counts.LEAD + counts.FREE + counts.PRO + counts.EXPIRED;
  const plans = PLANS.filter((plan) => plan !== 'ARCHIVED' || counts?.ARCHIVED || filters.plan === plan);

  return (
    <section aria-label="Everyone" className={card}>
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
            <Input
              type="search"
              aria-label="Find a person by name, email or phone"
              placeholder="Find a person"
              value={filters.search}
              onChange={(event) => change({ search: event.target.value })}
              className="h-11 rounded-2xl pl-10"
            />
          </div>
          <Button
            variant="outline"
            onClick={() => setShowFilters((open) => !open)}
            aria-expanded={showFilters}
            aria-controls="people-filters"
            className="h-11 rounded-2xl px-4 lg:hidden"
          >
            <SlidersHorizontal className="mr-2 h-4 w-4" aria-hidden /> Filters{narrowed > 0 && ` (${narrowed})`}
          </Button>
        </div>

        <div role="group" aria-label="Plan" className="flex flex-wrap gap-2">
          {(['', ...plans] as const).map((plan) => {
            const total = plan ? counts?.[plan] : everyone;
            return (
              <button
                key={plan}
                type="button"
                aria-pressed={filters.plan === plan}
                onClick={() => change({ plan })}
                className={cn(
                  'h-11 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  filters.plan === plan ? selectedPill : idlePill,
                )}
              >
                {plan ? PLAN_LABELS[plan] : 'Everyone'}
                {total !== undefined && <span className="ml-1.5 tabular-nums opacity-70">{total.toLocaleString('en-NG')}</span>}
              </button>
            );
          })}
        </div>

        <div id="people-filters" className={cn('grid-cols-2 gap-2 lg:grid lg:grid-cols-6', showFilters ? 'grid' : 'hidden')}>
          <Choice
            label="Department"
            value={filters.department}
            any="Any department"
            options={['SCIENCE', 'ARTS', 'COMMERCIAL'].map((name) => [name, groupName('department', name)])}
            onChange={(department) => change({ department })}
          />
          <Choice label="Class" value={filters.level} any="Any class" options={Object.entries(LEVEL_LABELS)} onChange={(level) => change({ level })} />
          <Choice label="Band" value={filters.band} any="Any band" options={Object.entries(BAND_LABELS)} onChange={(band) => change({ band })} />
          <Choice
            label="Stage"
            value={filters.stage}
            any="Any stage"
            options={(['SIGNED_UP', 'ACTIVATED', 'CAME_BACK'] as const).map((stage) => [stage, STAGE_LABELS[stage]])}
            onChange={(stage) => change({ stage })}
          />
          <Choice
            label="Last active"
            value={filters.seenDays}
            any="Active any time"
            options={[
              ['1', 'Active today'],
              ['7', 'Active in 7 days'],
              ['30', 'Active in 30 days'],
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
      </div>

      {query.isLoading ? (
        <div className="space-y-2 px-4 pb-5 sm:px-5" aria-busy>
          {[1, 2, 3, 4].map((row) => (
            <Skeleton key={row} className="h-14 rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="border-t border-gray-100 p-5 dark:border-border">
          <p className="text-sm text-red-700 dark:text-red-300">The list could not load.</p>
          <Button variant="outline" onClick={() => void query.refetch()} className="mt-3 h-11 rounded-2xl px-4">
            Try again
          </Button>
        </div>
      ) : list.length === 0 ? (
        <div className="border-t border-gray-100 px-5 py-10 text-center dark:border-border">
          <p className="font-semibold text-gray-950 dark:text-foreground">{filtered ? 'Nobody matches' : 'Nobody here yet'}</p>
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
            <span>Name</span>
            <span>Plan</span>
            <span>Department</span>
            <span>Band</span>
            <span>Stage</span>
            <span>Last active</span>
            <span>Flag</span>
          </div>
          <ul
            className={cn(
              'divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border',
              query.isPlaceholderData && 'opacity-60',
            )}
          >
            {list.map((person) => (
              <li key={`${person.kind} ${person.id}`}>
                <Row person={person} onOpen={() => onOpen(person)} />
              </li>
            ))}
          </ul>
          {pagination && (
            <div className={cn('flex items-center justify-between gap-3 border-t border-gray-100 px-4 py-3 text-sm dark:border-border sm:px-5', muted)}>
              <span className="tabular-nums">{peopleCount(pagination.total)}</span>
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
        Band is the share of all their answers that were right: Struggling is under 40%, Strong is 75% and over. It shows after 10 answers.
        Activated means they finished a quiz. Came back means on two or more days. Staff and test accounts are not in this list.
      </p>
    </section>
  );
}

function Row({ person, onOpen }: { person: Person; onOpen: () => void }) {
  const lead = person.kind === 'lead';
  const band = person.band && BAND_LABELS[person.band];
  const stage = person.stage && STAGE_LABELS[person.stage];
  const department = person.department && groupName('department', person.department);
  const level = person.level && LEVEL_LABELS[person.level];
  const line = [level, department, stage, band, `${lead ? 'Left email' : 'Active'} ${timeAgo(person.lastSeen).toLowerCase()}`];
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'block w-full px-4 py-3.5 text-left text-sm transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring dark:hover:bg-white/5 sm:px-5',
        COLUMNS,
      )}
    >
      <span className="flex items-start justify-between gap-3 lg:block">
        <span className="min-w-0">
          <span className="block truncate font-semibold text-gray-950 dark:text-foreground">{person.name || person.email}</span>
          {lead && person.name && <span className="block truncate text-xs text-gray-500 dark:text-muted-foreground">{person.email}</span>}
          {level && <span className="hidden text-xs text-gray-500 dark:text-muted-foreground lg:block">{level}</span>}
        </span>
        <span className="shrink-0 lg:hidden">
          <PlanPill plan={person.plan} />
        </span>
      </span>
      {/* On a phone the columns become one line under the name. */}
      <span className={cn('mt-1 block lg:hidden', muted)}>{line.filter(Boolean).join(' · ')}</span>
      {person.flag && (
        <span className="mt-2 block lg:hidden">
          <FlagPill type={person.flag.type} />
        </span>
      )}
      <span className="hidden lg:block">
        <PlanPill plan={person.plan} />
      </span>
      <Cell value={department} />
      <Cell value={band} />
      <Cell value={stage} />
      <Cell value={timeAgo(person.lastSeen)} />
      <span className="hidden lg:block">{person.flag && <FlagPill type={person.flag.type} />}</span>
    </button>
  );
}

function Cell({ value }: { value: string | null }) {
  return <span className={cn('hidden lg:block', muted)}>{value || '–'}</span>;
}
