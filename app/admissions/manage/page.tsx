'use client';

import { useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { manage, type Loose } from '@/lib/api/admissions';
import { useCan } from '@/components/admissions/auth';
import { DailyChart, Pager } from '@/components/admissions/ops-kit';
import { Card, DemoTag, ErrorState, Input, LoadingCards, PageTitle, SectionTitle, Stat, VerificationBadge, cardClass } from '@/components/admissions/ui';
import { bookingStatusLabel, consultantStatusLabel, errorMessage, formatDateTime, label } from '@/lib/admissions';
import { naira } from '@/lib/money';
import { cn } from '@/lib/utils';

const n = (value: number | null | undefined) => (value ?? 0).toLocaleString('en-NG');

export default function ManageOverviewPage() {
  const canData = useCan('data.read');
  const overview = useQuery({ queryKey: ['adm', 'manage', 'overview'], queryFn: manage.overview });

  if (overview.isLoading) return <LoadingCards count={4} />;
  if (overview.isError || !overview.data) return <ErrorState message={errorMessage(overview.error)} onRetry={() => overview.refetch()} />;
  const o = overview.data;
  const bookingTotal = Object.values(o.consultations.bookings as Record<string, number>).reduce((sum, value) => sum + value, 0);

  return (
    <div className="space-y-8">
      <PageTitle title="Overview" description={`Live counts from the database, last 30 days where marked. Updated ${formatDateTime(o.generatedAt)}.`} />

      <section>
        <SectionTitle title="Data" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Institutions" value={n(o.data.institutions)} sub={`${n(o.data.publishedInstitutions)} published`} />
          <Stat label="Course listings" value={n(o.data.offerings)} sub={`${n(o.data.requirements)} requirement records`} />
          <Stat label="Requirement coverage" value={`${o.data.requirementCoverage}%`} sub={`${n(o.data.verifiedRequirements)} verified or official`} />
          <Stat label="Cut-offs and formulas" value={n(o.data.cutoffs)} sub={`${n(o.data.formulas)} formulas`} />
          <Stat label="Due for review soon" value={n(o.data.dueForReview)} sub="Requirements" />
          <Stat label="Overdue or outdated" value={n(o.data.overdue)} sub="Requirements" />
        </div>
        {canData && (
          <Link href="/admissions/manage/verification" className="mt-3 inline-flex min-h-[44px] items-center text-sm font-semibold text-brand hover:underline dark:text-accent2-300">
            Open the verification queue
          </Link>
        )}
      </section>

      <section>
        <SectionTitle title="Learners" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat label="Academic profiles" value={n(o.learners.profiles)} sub={`${n(o.learners.newProfiles30d)} new in 30 days`} />
          <Stat label="Eligibility checks" value={n(o.learners.eligibilityChecks30d)} sub="Last 30 days" />
          <Stat label="Recommendation runs" value={n(o.learners.recommendationRuns30d)} sub="Last 30 days" />
          <Stat label="Analyst questions" value={n(o.learners.analystQuestions30d)} sub="Last 30 days" />
          <Stat label="Open tickets" value={n(o.support.openTickets)} sub="Open or in progress" />
        </div>
      </section>

      <section>
        <SectionTitle title="Consultations" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Paid sessions value" value={naira(o.consultations.grossPaid)} sub="Confirmed, completed or missed" />
          <Stat label="Platform fees" value={naira(o.consultations.platformFees)} />
          <Stat label="Consultant earnings" value={naira(o.consultations.consultantEarnings)} />
          <Stat label="Bookings" value={n(bookingTotal)} sub="All time" />
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Card>
            <p className="text-xs font-semibold text-gray-500 dark:text-muted-foreground">Bookings by status</p>
            <StatusCounts counts={o.consultations.bookings} labels={bookingStatusLabel} />
          </Card>
          <Card>
            <p className="text-xs font-semibold text-gray-500 dark:text-muted-foreground">Consultants by status</p>
            <StatusCounts counts={o.consultations.consultants} labels={consultantStatusLabel} />
          </Card>
        </div>
      </section>

      <Card>
        <SectionTitle title="Daily activity" description="Events recorded on the public site and in learner dashboards, by Lagos day." />
        <DailyChart rows={o.daily} />
      </Card>

      <div className="grid gap-3 lg:grid-cols-3">
        <TopList title="Most viewed institutions" items={o.topInstitutions} href={(item) => (item.slug ? `/admissions/universities/${item.slug}` : null)} />
        <TopList title="Most viewed courses" items={o.topCourses} href={(item) => (item.slug ? `/admissions/courses/${item.slug}` : null)} />
        <Card>
          <p className="text-sm font-semibold text-gray-900 dark:text-foreground">Top searches</p>
          {o.topSearches.length === 0 ? (
            <p className="mt-2 text-sm text-gray-500">No searches yet.</p>
          ) : (
            <ol className="mt-2 space-y-1.5 text-sm">
              {o.topSearches.map((item: Loose) => (
                <li key={item.query} className="flex justify-between gap-3">
                  <span className="truncate text-gray-800 dark:text-foreground">{item.query}</span>
                  <span className="tabular-nums text-gray-500">{n(item.count)}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      {canData && <Coverage />}
    </div>
  );
}

function StatusCounts({ counts, labels }: { counts: Record<string, number>; labels: Record<string, string> }) {
  const entries = Object.entries(counts ?? {});
  if (!entries.length) return <p className="mt-2 text-sm text-gray-500">None yet.</p>;
  return (
    <dl className="mt-2 grid grid-cols-2 gap-2">
      {entries.map(([status, count]) => (
        <div key={status} className="rounded-2xl bg-gray-50 p-2.5 dark:bg-muted/40">
          <dt className="text-xs text-gray-500">{label(labels, status)}</dt>
          <dd className="font-display text-lg font-bold tabular-nums text-gray-950 dark:text-foreground">{n(count)}</dd>
        </div>
      ))}
    </dl>
  );
}

function TopList({ title, items, href }: { title: string; items: Loose[]; href: (item: Loose) => string | null }) {
  return (
    <Card>
      <p className="text-sm font-semibold text-gray-900 dark:text-foreground">{title}</p>
      <p className="text-xs text-gray-500">Last 30 days</p>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-gray-500">No views yet.</p>
      ) : (
        <ol className="mt-2 space-y-1.5 text-sm">
          {items.map((item) => {
            const link = href(item);
            return (
              <li key={item.id} className="flex justify-between gap-3">
                {link ? (
                  <Link href={link} className="truncate text-brand hover:underline dark:text-accent2-300">
                    {item.name}
                  </Link>
                ) : (
                  <span className="truncate text-gray-500">{item.name}</span>
                )}
                <span className="tabular-nums text-gray-500">{n(item.views)}</span>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

function Coverage() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const coverage = useQuery({
    queryKey: ['adm', 'manage', 'coverage', q, page],
    queryFn: () => manage.coverage({ q: q.trim(), page, pageSize: 20 }),
    placeholderData: keepPreviousData,
  });
  return (
    <section>
      <SectionTitle title="Coverage by institution" description={coverage.data?.session ? `Requirements recorded for ${coverage.data.session.name}, the current session.` : 'No current session is set.'} />
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" aria-hidden />
        <Input
          type="search"
          aria-label="Search institutions"
          value={q}
          onChange={(event) => {
            setQ(event.target.value);
            setPage(1);
          }}
          placeholder="Search institutions"
          className="pl-12"
        />
      </div>
      {coverage.isLoading ? (
        <LoadingCards count={2} />
      ) : coverage.isError ? (
        <ErrorState message={errorMessage(coverage.error)} onRetry={() => coverage.refetch()} />
      ) : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2">
            {coverage.data?.items.map((item: Loose) => {
              const share = item.offerings ? Math.round((item.requirementsThisSession / item.offerings) * 100) : 0;
              return (
                <li key={item.id} className={cn(cardClass, 'p-4')}>
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/admissions/manage/institutions/${item.id}`} className="font-semibold text-gray-950 hover:text-brand hover:underline dark:text-foreground">
                      {item.name}
                    </Link>
                    <span className="flex-none text-xs font-semibold text-gray-500">{item.status === 'PUBLISHED' ? 'Published' : item.status === 'DRAFT' ? 'Draft' : 'Archived'}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <VerificationBadge status={item.verification} />
                    {item.isDemo && <DemoTag />}
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-muted" aria-hidden>
                    <div className="h-full rounded-full bg-accent2-500" style={{ width: `${share}%` }} />
                  </div>
                  <p className="mt-1.5 text-xs text-gray-600 dark:text-muted-foreground">
                    <span className="tabular-nums">{item.requirementsThisSession}</span> of <span className="tabular-nums">{item.offerings}</span> courses have requirements this session (
                    <span className="tabular-nums">{item.verifiedRequirementsThisSession}</span> verified) · <span className="tabular-nums">{item.cutoffs}</span> cut-offs · <span className="tabular-nums">{item.formulas}</span> formulas ·{' '}
                    <span className="tabular-nums">{item.facts}</span> facts
                  </p>
                </li>
              );
            })}
          </ul>
          <Pager page={page} total={coverage.data?.total ?? 0} pageSize={20} onChange={setPage} />
        </>
      )}
    </section>
  );
}
