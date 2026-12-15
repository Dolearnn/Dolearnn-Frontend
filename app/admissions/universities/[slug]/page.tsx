'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Building2, ChevronRight, ExternalLink, Globe, Mail, MapPin, Phone, Search } from 'lucide-react';
import { getInstitution, type FormulaView, type Loose } from '@/lib/api/admissions';
import { AggregateCalculator, CutoffTable, SaveInstitutionButton } from '@/components/admissions/data-views';
import { cn } from '@/lib/utils';
import { Card, DemoBanner, buttonStyles, cardClass, DemoTag, Detail, EmptyState, ErrorState, Input, LoadingCards, Notice, SectionTitle, SourceLine, Tabs, VerificationBadge } from '@/components/admissions/ui';
import { announcementKindLabel, errorMessage, factKindLabel, formatDate, institutionTypeLabel, label, ownershipLabel } from '@/lib/admissions';
import { naira } from '@/lib/money';
import { useLaunch } from '@/components/admissions/launch';

type Tab = 'overview' | 'courses' | 'admission' | 'more';

export default function InstitutionPage() {
  const { slug } = useParams<{ slug: string }>();
  const [tab, setTab] = useState<Tab>('overview');
  const query = useQuery({ queryKey: ['adm', 'institution', slug], queryFn: () => getInstitution(slug) });
  const launch = useLaunch();
  const tools = launch.can('tools');

  if (query.isLoading) return <LoadingCards count={3} />;
  if (query.isError) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  const institution = query.data!;

  return (
    <div className="space-y-5">
      <Link href="/admissions/universities" className="-ml-1 -mt-2 inline-flex min-h-[40px] items-center gap-1 px-1 text-[13px] font-medium text-gray-500 hover:text-brand dark:text-muted-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All institutions
      </Link>

      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <div className="flex min-w-0 gap-4">
          <span className="hidden h-16 w-16 flex-none items-center justify-center overflow-hidden rounded-2xl bg-white text-gray-400 shadow-[0_1px_2px_rgba(15,23,42,0.06)] outline outline-1 -outline-offset-1 outline-black/5 dark:bg-muted sm:flex">
            {institution.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={institution.logoUrl} alt="" className="h-full w-full object-contain p-2" />
            ) : (
              <Building2 className="h-7 w-7" aria-hidden />
            )}
          </span>
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 text-xs font-medium text-gray-500 dark:text-muted-foreground">
                {label(ownershipLabel, institution.ownership)} {label(institutionTypeLabel, institution.type).toLowerCase()}
              </span>
              <VerificationBadge status={institution.verification} />
              {institution.isDemo && <DemoTag />}
            </div>
            <h1 className="font-display text-[22px] font-semibold leading-[1.2] tracking-[-0.01em] text-gray-950 [text-wrap:balance] dark:text-foreground sm:text-[26px] lg:text-[28px]">
              {institution.name}
              {institution.shortName && <span className="text-gray-400"> ({institution.shortName})</span>}
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-gray-500 dark:text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden /> {[institution.city, institution.state].filter(Boolean).join(', ')}
              </span>
              {institution.yearFounded && <span>Founded <span className="tabular-nums">{institution.yearFounded}</span></span>}
              {institution.coverage && (
                <span>
                  <span className="tabular-nums">{institution.coverage.verified}</span> of <span className="tabular-nums">{institution.coverage.records}</span> records checked against a source
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-none flex-wrap gap-2">
          {launch.can('account') && <SaveInstitutionButton compact institutionId={institution.id} saved={institution.saved} onChange={() => query.refetch()} />}
          {institution.admissionPortal && (
            <a href={institution.admissionPortal} target="_blank" rel="noopener noreferrer" className={buttonStyles.smallPrimary}>
              Admission portal <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          )}
        </div>
      </header>

      {institution.isDemo && <DemoBanner />}

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'overview', label: 'Overview' },
          { key: 'courses', label: 'Courses', count: institution.offerings.length },
          { key: 'admission', label: 'Admission' },
          { key: 'more', label: 'Fees and more' },
        ]}
      />

      {tab === 'overview' && <Overview institution={institution} />}
      {tab === 'courses' && <Courses offerings={institution.offerings} currentSession={institution.currentSession?.name} showCutoffs={tools} />}
      {tab === 'admission' && <Admission institution={institution} showCutoffs={tools} />}
      {tab === 'more' && <More institution={institution} />}
    </div>
  );
}

function Overview({ institution }: { institution: Loose }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Card>
        <SectionTitle title="About" />
        {institution.description ? <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700 [text-wrap:pretty] dark:text-foreground">{institution.description}</p> : <p className="text-sm text-gray-500">No description yet.</p>}
        <SourceLine className="mt-4" source={institution.source} verification={institution.verification} lastVerifiedAt={institution.lastVerifiedAt} collectedAt={institution.collectedAt} />
        {institution.faculties.length > 0 && (
          <div className="mt-5">
            <h3 className="text-[13px] font-semibold text-gray-900 dark:text-foreground">Faculties and schools</h3>
            <ul className="mt-1 divide-y divide-gray-100 dark:divide-border">
              {institution.faculties.map((faculty: Loose) => (
                <li key={faculty.id} className="py-2.5">
                  <p className="text-sm font-medium text-gray-900 dark:text-foreground">{faculty.name}</p>
                  <p className="text-xs text-gray-500 dark:text-muted-foreground">
                    <span className="tabular-nums">{faculty.courseCount}</span> {faculty.courseCount === 1 ? 'course' : 'courses'}
                    {faculty.departments.length ? ` · ${faculty.departments.map((department: Loose) => department.name).join(', ')}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
      <Card>
        <SectionTitle title="Contact and facts" />
        <dl>
          <Detail term="Type">{label(institutionTypeLabel, institution.type)}</Detail>
          <Detail term="Ownership">{label(ownershipLabel, institution.ownership)}</Detail>
          {institution.yearFounded && <Detail term="Founded">{institution.yearFounded}</Detail>}
          {institution.address && <Detail term="Address">{institution.address}</Detail>}
        </dl>
        <div className="mt-3 grid gap-2">
          {institution.website && (
            <a href={institution.website} target="_blank" rel="noopener noreferrer" className="flex min-h-[40px] items-center gap-2 text-[13px] font-medium text-brand hover:underline dark:text-accent2-300">
              <Globe className="h-4 w-4" aria-hidden /> Official website
            </a>
          )}
          {institution.email && (
            <a href={`mailto:${institution.email}`} className="flex min-h-[40px] items-center gap-2 text-[13px] font-medium text-brand hover:underline dark:text-accent2-300">
              <Mail className="h-4 w-4" aria-hidden /> {institution.email}
            </a>
          )}
          {institution.phone && (
            <a href={`tel:${institution.phone}`} className="flex min-h-[40px] items-center gap-2 text-[13px] font-medium text-brand hover:underline dark:text-accent2-300">
              <Phone className="h-4 w-4" aria-hidden /> {institution.phone}
            </a>
          )}
          {!institution.website && !institution.email && !institution.phone && <p className="text-sm text-gray-500">No contact details recorded yet.</p>}
        </div>
      </Card>
    </div>
  );
}

function Courses({ offerings, currentSession, showCutoffs }: { offerings: Loose[]; currentSession?: string; showCutoffs: boolean }) {
  const [q, setQ] = useState('');
  const shown = offerings.filter((offering) => offering.course.name.toLowerCase().includes(q.trim().toLowerCase()));
  if (!offerings.length) return <EmptyState title="No courses recorded yet">The data team has not added this institution&apos;s courses.</EmptyState>;
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" aria-hidden />
        <Input type="search" aria-label="Filter courses" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Filter courses" className="pl-10" />
      </div>
      <ul className={cn(cardClass, 'divide-y divide-gray-100 overflow-hidden dark:divide-border')}>
        {shown.map((offering) => (
          <li key={offering.id}>
            <Link href={`/admissions/programmes/${offering.id}`} className="group flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-gray-50 active:bg-gray-100 dark:hover:bg-muted/50">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium leading-snug text-gray-950 dark:text-foreground">{offering.course.name}</span>
                <span className="mt-0.5 block text-xs text-gray-500 dark:text-muted-foreground">
                  {[offering.degree ?? offering.course.degree, offering.durationYears ? `${offering.durationYears} years` : null, offering.faculty?.name].filter(Boolean).join(' · ')}
                </span>
                <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                  {offering.requirement ? (
                    <>
                      <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium leading-4 tabular-nums text-gray-700 dark:bg-muted dark:text-foreground">UTME {offering.requirement.minUtmeScore ?? '—'}+</span>
                      <VerificationBadge status={offering.requirement.verification} />
                      {offering.requirementFromEarlierSession && <span className="text-amber-700 dark:text-amber-300">{offering.requirement.session.name} rules{currentSession ? `, not ${currentSession}` : ''}</span>}
                    </>
                  ) : (
                    <span className="text-gray-500">Requirements not recorded</span>
                  )}
                  {showCutoffs && offering.cutoffCount > 0 && <span className="text-gray-500">· {offering.cutoffCount} past cut-offs</span>}
                </span>
              </span>
              <ChevronRight className="mt-1 h-4 w-4 flex-none text-gray-300 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Admission({ institution, showCutoffs }: { institution: Loose; showCutoffs: boolean }) {
  return (
    <div className="space-y-4">
      {showCutoffs && (
      <>
      <Card>
        <SectionTitle title="General cut-off marks" description="The minimum UTME scores this institution has published. Course cut-offs are on each course's page." />
        <CutoffTable cutoffs={institution.institutionCutoffs} />
        {institution.nationalMinimums.length > 0 && (
          <div className="mt-4 border-t border-gray-100 pt-4 dark:border-border">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-foreground">JAMB national minimum</h3>
            <CutoffTable cutoffs={institution.nationalMinimums} />
          </div>
        )}
      </Card>
      <Card>
        <SectionTitle title="Aggregate calculator" description="How this institution combines your scores for screening, if we have its formula." />
        <AggregateCalculator formulas={institution.formulas as FormulaView[]} />
      </Card>
      </>
      )}
      <Card>
        <SectionTitle title="Announcements" />
        {institution.announcements.length === 0 ? (
          <p className="text-sm text-gray-500">No announcements yet. Save this institution to hear when one is published.</p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-border">
            {institution.announcements.map((item: Loose) => (
              <li key={item.id} className="py-3">
                <p className="text-xs font-medium text-gray-500 dark:text-muted-foreground">
                  {label(announcementKindLabel, item.kind)}
                  {item.session ? ` · ${item.session}` : ''}
                </p>
                <p className="mt-0.5 font-semibold text-gray-950 dark:text-foreground">{item.title}</p>
                <p className="mt-1 whitespace-pre-line text-sm text-gray-700 dark:text-foreground">{item.body}</p>
                {(item.deadline || item.eventDate) && (
                  <p className="mt-1 text-sm font-medium text-gray-900 dark:text-foreground">
                    {item.eventDate ? `Date: ${formatDate(item.eventDate)}` : ''}
                    {item.eventDate && item.deadline ? ' · ' : ''}
                    {item.deadline ? `Deadline: ${formatDate(item.deadline)}` : ''}
                  </p>
                )}
                <SourceLine className="mt-1.5" source={item.source} verification={item.verification} lastVerifiedAt={item.lastVerifiedAt} collectedAt={item.collectedAt} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function More({ institution }: { institution: Loose }) {
  if (!institution.facts.length)
    return (
      <EmptyState title="Nothing here yet">
        Fees, accommodation and calendar details appear here once collected. Check the institution&apos;s website in the meantime.
      </EmptyState>
    );
  return (
    <div className={cn(cardClass, 'divide-y divide-gray-100 dark:divide-border')}>
      {institution.facts.map((fact: Loose) => (
        <div key={fact.id} className="p-4">
          <p className="text-xs font-medium text-gray-500 dark:text-muted-foreground">
            {label(factKindLabel, fact.kind)}
            {fact.session ? ` · ${fact.session}` : ''}
          </p>
          <p className="mt-1 font-semibold text-gray-950 dark:text-foreground">{fact.title}</p>
          {(fact.amountMin !== null || fact.amountMax !== null) && (
            <p className="mt-1 font-display text-xl font-semibold tabular-nums text-gray-950 dark:text-foreground">
              {fact.amountMin !== null && fact.amountMax !== null && fact.amountMin !== fact.amountMax
                ? `${naira(fact.amountMin)} – ${naira(fact.amountMax)}`
                : naira(fact.amountMin ?? fact.amountMax)}
            </p>
          )}
          {fact.body && <p className="mt-1 whitespace-pre-line text-sm text-gray-700 dark:text-foreground">{fact.body}</p>}
          {fact.eventDate && <p className="mt-1 text-sm text-gray-600">{formatDate(fact.eventDate)}</p>}
          <SourceLine className="mt-2" source={fact.source} verification={fact.verification} lastVerifiedAt={fact.lastVerifiedAt} collectedAt={fact.collectedAt} />
          {fact.verification === 'UNVERIFIED' && <Notice className="mt-3" tone="warning">Confirm this with the institution before you pay anything.</Notice>}
        </div>
      ))}
    </div>
  );
}
