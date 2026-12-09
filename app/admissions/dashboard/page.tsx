'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Bell, CalendarClock, Check, ChevronRight, ClipboardCheck, MessagesSquare, Sparkles } from 'lucide-react';
import { getDashboard, type Loose } from '@/lib/api/admissions';
import { useAdmissionsUser } from '@/components/admissions/auth';
import { ButtonLink, Card, DemoTag, ErrorState, Hero, LoadingCards, OutcomeBadge, SectionTitle, TierBadge, VerificationBadge, cardClass } from '@/components/admissions/ui';
import { announcementKindLabel, errorMessage, formatDate, formatDateTime, label } from '@/lib/admissions';
import { cn } from '@/lib/utils';

export default function DashboardPage() {
  const { user } = useAdmissionsUser();
  const query = useQuery({ queryKey: ['adm', 'dashboard'], queryFn: getDashboard });

  if (query.isLoading) return <LoadingCards count={4} />;
  if (query.isError || !query.data) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  const data = query.data;
  const completion = data.completion;
  const nextStep = completion.steps.find((step: Loose) => !step.done);

  return (
    <div className="space-y-6">
      <Hero>
        <p className="text-[13px] font-medium text-accent2-300">My admissions</p>
        <h1 className="mt-1 font-display text-[24px] font-semibold tracking-[-0.01em] sm:text-3xl">Hello{user?.name ? `, ${user.name.split(/\s+/)[0]}` : ''}</h1>
        <div className="mt-4">
          <div className="flex items-baseline justify-between text-[13px]">
            <span className="text-white/75">Profile complete</span>
            <span className="font-display text-base font-semibold tabular-nums">{completion.percent}%</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={completion.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-accent2-400" style={{ width: `${completion.percent}%` }} />
          </div>
        </div>
        {nextStep ? (
          <ButtonLink href="/admissions/dashboard/profile" variant="mint" className="mt-5 w-full sm:w-auto">
            Next: {nextStep.label}
          </ButtonLink>
        ) : (
          <ButtonLink href="/admissions/dashboard/recommendations" variant="mint" className="mt-5 w-full sm:w-auto">
            See my recommendations
          </ButtonLink>
        )}
      </Hero>

      <div className={cn(cardClass, 'grid grid-cols-4 divide-x divide-gray-100 dark:divide-border')}>
        {[
          { label: 'Saved', value: data.savedInstitutions, href: '/admissions/dashboard/saved' },
          { label: 'Checks', value: data.recentEligibility.length, href: '/admissions/dashboard/eligibility' },
          { label: 'Sessions', value: data.upcomingConsultations.length, href: '/admissions/dashboard/consultations' },
          { label: 'Alerts', value: data.unreadNotifications, href: '/admissions/dashboard/notifications' },
        ].map((stat) => (
          <Link key={stat.label} href={stat.href} className="px-2 py-3 text-center transition-colors first:rounded-l-[20px] last:rounded-r-[20px] hover:bg-gray-50 dark:hover:bg-muted/50 sm:px-4 sm:text-left">
            <p className="font-display text-xl font-semibold tabular-nums tracking-tight text-gray-950 dark:text-foreground">{stat.value}</p>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-muted-foreground">{stat.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle title="Your steps" />
          <ul className="space-y-2.5">
            {completion.steps.map((step: Loose) => (
              <li key={step.key} className="flex items-start gap-2.5 text-[13px] leading-snug">
                <span className={cn('mt-px flex h-[18px] w-[18px] flex-none items-center justify-center rounded-full', step.done ? 'bg-accent2-400 text-brand' : 'border-[1.5px] border-gray-300 dark:border-border')}>
                  {step.done && <Check className="h-3 w-3" strokeWidth={3} aria-hidden />}
                </span>
                <span className={cn(step.done ? 'text-gray-500 dark:text-muted-foreground' : 'font-medium text-gray-900 dark:text-foreground')}>
                  {step.label}
                  {step.done && <span className="sr-only"> (done)</span>}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <SectionTitle
            title="Latest analysis"
            action={
              <Link href="/admissions/dashboard/recommendations" className="-mr-1 inline-flex min-h-[40px] items-center px-1 text-[13px] font-medium text-brand dark:text-accent2-300">
                Open <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            }
          />
          {data.latestAnalysis ? (
            <div>
              <p className="text-xs text-gray-500">
                {data.latestAnalysis.session} · run {formatDate(data.latestAnalysis.createdAt)}
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(['COMPETITIVE', 'REACH', 'ALTERNATIVE'] as const).map((tier) => (
                  <div key={tier} className="rounded-xl bg-gray-50 p-2.5 text-center dark:bg-muted/40">
                    <p className="font-display text-xl font-semibold tabular-nums">{data.latestAnalysis.tierCounts[tier] ?? 0}</p>
                    <TierBadge tier={tier} />
                  </div>
                ))}
              </div>
              <ul className="mt-3 divide-y divide-gray-100 dark:divide-border">
                {data.latestAnalysis.top.map((item: Loose) => (
                  <li key={item.offeringId} className="py-2.5">
                    <Link href={`/admissions/programmes/${item.offeringId}`} className="flex items-start justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-gray-900 dark:text-foreground">{item.course.name}</span>
                        <span className="block text-xs text-gray-500">{item.institution.name}</span>
                      </span>
                      <TierBadge tier={item.tier} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-gray-600 dark:text-muted-foreground">Run an analysis to see where your results are competitive.</p>
              <ButtonLink href="/admissions/dashboard/recommendations" variant="secondary" block>
                <Sparkles className="h-4 w-4" aria-hidden /> Run analysis
              </ButtonLink>
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle title="Deadlines from saved institutions" />
          {data.deadlines.length === 0 ? (
            <p className="text-sm text-gray-500">No upcoming deadlines. Save institutions to see their announcements here.</p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-border">
              {data.deadlines.map((item: Loose) => (
                <li key={item.id} className="flex items-start gap-3 py-2.5">
                  <CalendarClock className="mt-0.5 h-4 w-4 flex-none text-brand dark:text-accent2-300" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-foreground">{item.title}</p>
                    <p className="text-xs text-gray-500">
                      {label(announcementKindLabel, item.kind)} ·{' '}
                      <Link href={`/admissions/universities/${item.institution.slug}`} className="hover:underline">
                        {item.institution.name}
                      </Link>
                    </p>
                    <p className="mt-0.5 text-sm font-medium tabular-nums text-gray-900 dark:text-foreground">{formatDate(item.deadline ?? item.eventDate)}</p>
                    <VerificationBadge className="mt-1" status={item.verification} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <SectionTitle title="Recent activity" />
          <div className="space-y-4">
            <ActivityList
              icon={ClipboardCheck}
              title="Eligibility checks"
              empty="No checks yet."
              href="/admissions/dashboard/eligibility"
              items={data.recentEligibility.map((item: Loose) => ({
                key: item.id,
                href: `/admissions/dashboard/eligibility/${item.id}`,
                title: item.course.name,
                sub: item.institution.name,
                right: <OutcomeBadge outcome={item.outcome} />,
              }))}
            />
            <ActivityList
              icon={MessagesSquare}
              title="Analyst conversations"
              empty="No questions asked yet."
              href="/admissions/dashboard/analyst"
              items={data.recentConversations.map((item: Loose) => ({ key: item.id, href: `/admissions/dashboard/analyst?c=${item.id}`, title: item.title, sub: formatDate(item.updatedAt) }))}
            />
            <ActivityList
              icon={Bell}
              title="Upcoming consultations"
              empty="No sessions booked."
              href="/admissions/dashboard/consultations"
              items={data.upcomingConsultations.map((item: Loose) => ({
                key: item.id,
                href: '/admissions/dashboard/consultations',
                title: `${item.consultant} · ${item.category}`,
                sub: formatDateTime(item.startsAt),
              }))}
            />
          </div>
        </Card>
      </div>
      {data.latestAnalysis?.top?.some((item: Loose) => item.isDemo) && (
        <p className="flex items-center gap-2 text-xs text-gray-500">
          <DemoTag /> Some results use invented sample data.
        </p>
      )}
    </div>
  );
}

function ActivityList({ icon: Icon, title, empty, href, items }: { icon: typeof Bell; title: string; empty: string; href: string; items: Array<{ key: string; href: string; title: string; sub: string; right?: React.ReactNode }> }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-foreground">
          <Icon className="h-4 w-4 text-brand dark:text-accent2-300" aria-hidden /> {title}
        </p>
        <Link href={href} className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-brand dark:text-accent2-300">
          All
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-gray-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-border">
          {items.map((item) => (
            <li key={item.key}>
              <Link href={item.href} className="flex min-h-[44px] items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-gray-900 dark:text-foreground">{item.title}</span>
                  {item.sub && <span className="block truncate text-xs text-gray-500">{item.sub}</span>}
                </span>
                {item.right}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
