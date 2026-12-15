'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, MapPin } from 'lucide-react';
import { getOffering, type FormulaView, type Loose } from '@/lib/api/admissions';
import { AggregateCalculator, CheckEligibilityButton, CutoffChart, CutoffTable, RequirementDetails, ShortlistButton, toSeries } from '@/components/admissions/data-views';
import { ButtonLink, Card, DemoBanner, DemoTag, ErrorState, LoadingCards, SectionTitle, Select } from '@/components/admissions/ui';
import { errorMessage } from '@/lib/admissions';
import { useLaunch } from '@/components/admissions/launch';

export default function ProgrammePage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({ queryKey: ['adm', 'offering', id], queryFn: () => getOffering(id) });
  const [sessionId, setSessionId] = useState('');
  const launch = useLaunch();
  const tools = launch.can('tools');
  const account = launch.can('account');
  const offering = query.data;
  const requirement = useMemo(() => {
    if (!offering?.requirements?.length) return null;
    return offering.requirements.find((item: Loose) => item.session.id === sessionId) ?? offering.requirements[0];
  }, [offering, sessionId]);

  if (query.isLoading) return <LoadingCards count={3} />;
  if (query.isError || !offering) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;

  const allCutoffs = [...offering.cutoffs, ...offering.institutionCutoffs];

  return (
    <div className="space-y-5">
      <Link href={`/admissions/universities/${offering.institution.slug}`} className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-brand dark:text-muted-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {offering.institution.shortName || offering.institution.name}
      </Link>

      <header className="space-y-2">
        {offering.institution.isDemo && <DemoTag />}
        <h1 className="font-display text-[22px] font-semibold leading-tight tracking-tight text-gray-950 [text-wrap:balance] dark:text-foreground lg:text-3xl">{offering.course.name}</h1>
        <p className="text-base font-medium text-gray-800 dark:text-foreground">
          <Link href={`/admissions/universities/${offering.institution.slug}`} className="hover:text-brand hover:underline">
            {offering.institution.name}
          </Link>
        </p>
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-gray-600 dark:text-muted-foreground">
          <MapPin className="h-4 w-4" aria-hidden />
          {[offering.institution.city, offering.institution.state].filter(Boolean).join(', ')}
          {offering.degree && <span>· {offering.degree}</span>}
          {offering.durationYears && <span>· {offering.durationYears} years</span>}
          {offering.faculty && <span>· {offering.faculty}</span>}
        </p>
        <div className="grid gap-2 pt-1 sm:flex">
          {account && <CheckEligibilityButton offeringId={offering.id} />}
          {account && <ShortlistButton offeringId={offering.id} shortlisted={offering.shortlisted} onChange={() => query.refetch()} />}
          <ButtonLink href={`/admissions/courses/${offering.course.slug}`} variant="small">
            Compare this course elsewhere
          </ButtonLink>
        </div>
      </header>

      {offering.institution.isDemo && <DemoBanner />}

      <div className={tools ? 'grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]' : 'max-w-3xl'}>
        <Card>
          <SectionTitle
            title="Entry requirements"
            action={
              offering.requirements.length > 1 ? (
                <Select aria-label="Session" className="h-11 w-auto" value={requirement?.session.id ?? ''} onChange={(event) => setSessionId(event.target.value)}>
                  {offering.requirements.map((item: Loose) => (
                    <option key={item.id} value={item.session.id}>
                      {item.session.name}
                    </option>
                  ))}
                </Select>
              ) : undefined
            }
          />
          <RequirementDetails requirement={requirement} />
        </Card>

        {tools && (
        <div className="space-y-4">
          <Card>
            <SectionTitle title="Past cut-off marks" description="What was needed in earlier sessions. Future cut-offs can be higher or lower." />
            <CutoffChart series={toSeries(offering.cutoffs)} />
            <div className="mt-3">
              <CutoffTable cutoffs={allCutoffs} />
            </div>
            {offering.nationalMinimums?.length > 0 && (
              <div className="mt-3 border-t border-gray-100 pt-3 dark:border-border">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-foreground">JAMB national minimum</h3>
                <CutoffTable cutoffs={offering.nationalMinimums} />
              </div>
            )}
          </Card>
          <Card>
            <SectionTitle title="Aggregate calculator" />
            <AggregateCalculator formulas={offering.formulas as FormulaView[]} />
          </Card>
        </div>
        )}
      </div>
    </div>
  );
}
