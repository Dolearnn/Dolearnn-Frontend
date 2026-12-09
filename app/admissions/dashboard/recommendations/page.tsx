'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, RefreshCw, Sparkles } from 'lucide-react';
import { getSaved, latestRecommendations, runRecommendations, type Loose } from '@/lib/api/admissions';
import { cn } from '@/lib/utils';
import { CheckEligibilityButton, ShortlistButton } from '@/components/admissions/data-views';
import { Stat, StatGrid, Button, ButtonLink, Card, DemoTag, EmptyState, ErrorState, LoadingCards, Notice, OutcomeBadge, PageTitle, SectionTitle, Tabs, TierBadge, VerificationBadge, cardClass } from '@/components/admissions/ui';
import { cutoffKindLabel, errorMessage, formatDateTime, label, score, tierHelp } from '@/lib/admissions';

type TierKey = 'COMPETITIVE' | 'REACH' | 'ALTERNATIVE' | 'OTHER';

export default function RecommendationsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['adm', 'recommendations', 'latest'], queryFn: latestRecommendations });
  const run = useMutation({
    mutationFn: runRecommendations,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['adm'] }),
  });
  const [tab, setTab] = useState<TierKey>('COMPETITIVE');
  const saved = useQuery({ queryKey: ['adm', 'saved'], queryFn: getSaved });
  const shortlisted = new Set<string>((saved.data?.shortlist ?? []).map((entry: Loose) => entry.offeringId ?? entry.offering?.id));

  if (query.isLoading) return <LoadingCards count={3} />;
  if (query.isError) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  const report = query.data?.report;

  const runButton = (
    <Button variant={report ? 'secondary' : 'primary'} loading={run.isPending} onClick={() => run.mutate()}>
      {report ? <RefreshCw className="h-4 w-4" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
      {report ? 'Run again' : 'Run my analysis'}
    </Button>
  );

  if (!report)
    return (
      <div className="space-y-4">
        <PageTitle title="Recommendations" description="We check every course we have data for against your results, then group the ones you qualify for." />
        {run.isError && <Notice tone="danger">{errorMessage(run.error)}</Notice>}
        <EmptyState icon={Sparkles} title="No analysis yet" action={<div className="grid gap-2">{runButton}<ButtonLink href="/admissions/dashboard/profile" variant="secondary" block>Update my results first</ButtonLink></div>}>
          Add your UTME and O&apos;Level results first for the most useful analysis.
        </EmptyState>
      </div>
    );

  const tiers: Record<string, Loose[]> = report.tiers ?? {};
  const counts = { COMPETITIVE: tiers.COMPETITIVE?.length ?? 0, REACH: tiers.REACH?.length ?? 0, ALTERNATIVE: tiers.ALTERNATIVE?.length ?? 0 };
  const other = [...(report.notEligible ?? []), ...(report.unassessed ?? [])];

  return (
    <div className="space-y-5">
      <PageTitle title="Recommendations" description={`For the ${report.session?.name ?? 'current'} session · run ${formatDateTime(report.createdAt)}`} action={runButton} />
      {run.isError && <Notice tone="danger">{errorMessage(run.error)}</Notice>}

      <Notice tone="info" title="These are not admission chances">
        Tiers compare your results with published requirements and the most recent cut-off we have. Admission also depends on the number of applicants, catchment and quotas, which nobody can know in advance.
      </Notice>

      {report.profileGaps?.length > 0 && (
        <Notice tone="warning" title="Your profile is missing something">
          <ul className="list-disc space-y-0.5 pl-4">
            {report.profileGaps.map((gap: string, index: number) => (
              <li key={index}>{String(gap)}</li>
            ))}
          </ul>
          <Link href="/admissions/dashboard/profile" className="mt-1 inline-block font-semibold underline">Update my results</Link>
        </Notice>
      )}

      <StatGrid className="sm:grid-cols-4">
        <Stat label="Courses checked" value={report.counts?.considered ?? 0} />
        <Stat label="You qualify for" value={report.counts?.eligible ?? 0} />
        <Stat label="Not eligible" value={report.counts?.notEligible ?? 0} />
        <Stat label="Not enough data" value={report.counts?.unassessed ?? 0} />
      </StatGrid>

      {(report.strengths?.length > 0 || report.weaknesses?.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {report.strengths?.length > 0 && (
            <Card>
              <SectionTitle title="Strengths" />
              <ul className="space-y-1.5 text-sm">
                {report.strengths.map((item: Loose, index: number) => (
                  <li key={index} className="flex justify-between gap-2"><span>{item.subject}</span><span className="font-semibold text-emerald-700 dark:text-emerald-300">{item.detail}</span></li>
                ))}
              </ul>
            </Card>
          )}
          {report.weaknesses?.length > 0 && (
            <Card>
              <SectionTitle title="To watch" />
              <ul className="space-y-1.5 text-sm">
                {report.weaknesses.map((item: Loose, index: number) => (
                  <li key={index} className="flex justify-between gap-2"><span>{item.subject}</span><span className="font-semibold text-amber-700 dark:text-amber-300">{item.detail}</span></li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      <Tabs<TierKey>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'COMPETITIVE', label: 'Competitive', count: counts.COMPETITIVE },
          { key: 'REACH', label: 'Reach', count: counts.REACH },
          { key: 'ALTERNATIVE', label: 'Alternative', count: counts.ALTERNATIVE },
          { key: 'OTHER', label: 'Not eligible or unknown', count: other.length },
        ]}
      />

      {tab !== 'OTHER' ? (
        <section>
          <p className="mb-3 text-[13px] leading-relaxed text-gray-500 dark:text-muted-foreground">{tierHelp[tab]}</p>
          {(tiers[tab] ?? []).length === 0 ? (
            <EmptyState title={`No ${label({ COMPETITIVE: 'competitive', REACH: 'reach', ALTERNATIVE: 'alternative' }, tab)} options`}>Nothing in this group for your current results.</EmptyState>
          ) : (
            <ul className={cn(cardClass, 'divide-y divide-gray-100 dark:divide-border')}>
              {tiers[tab].map((item) => (
                <RecommendationCard key={item.offeringId} item={item} shortlisted={shortlisted.has(item.offeringId)} />
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section>
          {other.length === 0 ? (
            <EmptyState title="Nothing here">Every course we checked is in one of the groups.</EmptyState>
          ) : (
            <ul className="grid gap-3 lg:grid-cols-2">
              {other.map((item: Loose) => (
                <li key={item.offeringId} className="rounded-[20px] border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/admissions/programmes/${item.offeringId}`} className="min-w-0">
                      <p className="font-semibold text-gray-950 hover:text-brand dark:text-foreground">{item.course.name}</p>
                      <p className="text-xs text-gray-500">{item.institution.name}</p>
                    </Link>
                    <OutcomeBadge outcome={item.outcome} />
                  </div>
                  <p className="mt-2 text-sm text-gray-700 dark:text-foreground">{item.reason}</p>
                  {item.institution.isDemo && <DemoTag className="mt-2" />}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function RecommendationCard({ item, shortlisted }: { item: Loose; shortlisted: boolean }) {
  const [open, setOpen] = useState(false);
  const benchmark = item.benchmark;
  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex items-start justify-between gap-2">
        <Link href={`/admissions/programmes/${item.offeringId}`} className="group min-w-0">
          <p className="text-[15px] font-semibold leading-snug text-gray-950 group-hover:text-brand dark:text-foreground">{item.course.name}</p>
          <p className="text-[13px] text-gray-500 dark:text-muted-foreground">{item.institution.name}</p>
        </Link>
        <TierBadge tier={item.tier} />
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-4 border-y border-gray-100 py-2.5 dark:border-border">
        <div>
          <dt className="text-xs text-gray-500 dark:text-muted-foreground">Your score</dt>
          <dd className="font-display text-base font-semibold tabular-nums text-gray-950 dark:text-foreground">{item.studentScore ? score(item.studentScore.value, item.studentScore.max) : '—'}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs leading-snug text-gray-500 dark:text-muted-foreground">{benchmark ? `${label(cutoffKindLabel, benchmark.kind)}, ${benchmark.sessionName}` : 'Past cut-off'}</dt>
          <dd className="font-display text-base font-semibold tabular-nums text-gray-950 dark:text-foreground">{benchmark ? score(benchmark.value, benchmark.maxScore) : 'None on record'}</dd>
        </div>
      </dl>

      <p className="mt-2.5 text-[13px] leading-relaxed text-gray-700 [text-wrap:pretty] dark:text-foreground">{item.explanation}</p>
      {item.preferenceReasons?.length > 0 && (
        <p className="mt-1.5 text-xs leading-relaxed text-accent2-800 dark:text-accent2-300">Matches: {item.preferenceReasons.map((reason: string) => reason.charAt(0).toLowerCase() + reason.slice(1)).join('; ')}</p>
      )}

      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="-ml-1 mt-1 inline-flex min-h-[40px] items-center gap-1 px-1 text-[13px] font-medium text-brand dark:text-accent2-300">
        {open ? <ChevronDown className="h-4 w-4" aria-hidden /> : <ChevronRight className="h-4 w-4" aria-hidden />} Why this tier
      </button>
      {open && (
        <div className="space-y-2 pb-1 text-[13px]">
          {item.strengths?.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-gray-700 dark:text-foreground">
              {item.strengths.map((text: string) => <li key={text}>{text}</li>)}
            </ul>
          )}
          {item.missing?.length > 0 && (
            <div>
              <p className="font-semibold text-gray-900 dark:text-foreground">Still to do</p>
              <ul className="list-disc space-y-0.5 pl-5 text-gray-700 dark:text-foreground">
                {item.missing.map((text: string) => <li key={text}>{text}</li>)}
              </ul>
            </div>
          )}
          {item.postUtmeNeeded && (
            <p className="text-gray-700 dark:text-foreground">
              To match the last aggregate cut-off you would need a Post-UTME score of <span className="font-semibold tabular-nums">{score(item.postUtmeNeeded.needed, item.postUtmeNeeded.max)}</span> or more
            </p>
          )}
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
            Requirements ({item.dataStatus?.requirementSession}): <VerificationBadge status={item.dataStatus?.requirement} />
            {item.dataStatus?.benchmark && <>Cut-off: <VerificationBadge status={item.dataStatus.benchmark} /></>}
          </div>
          {item.unverifiedBenchmarks?.length > 0 && <p className="text-xs text-amber-700">Some cut-offs used here are not yet verified.</p>}
        </div>
      )}
      {item.isDemo && <DemoTag className="mt-2" />}
      <div className="mt-2 flex flex-wrap gap-2">
        <CheckEligibilityButton offeringId={item.offeringId} variant="smallPrimary" />
        <ShortlistButton offeringId={item.offeringId} shortlisted={shortlisted} />
      </div>
    </li>
  );
}
