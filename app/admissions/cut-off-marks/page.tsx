'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { getCutoffs, type FormulaView } from '@/lib/api/admissions';
import { InstitutionCoursePicker, type PickerValue } from '@/components/admissions/InstitutionCoursePicker';
import { AggregateCalculator, CutoffChart, CutoffTable } from '@/components/admissions/data-views';
import { Card, DemoBanner, ErrorState, LoadingCards, Notice, PageTitle, SectionTitle } from '@/components/admissions/ui';
import { errorMessage } from '@/lib/admissions';

export default function CutoffMarksPage() {
  const [picked, setPicked] = useState<PickerValue | null>(null);
  const query = useQuery({
    queryKey: ['adm', 'cutoffs', picked?.institutionSlug, picked?.courseSlug],
    queryFn: () => getCutoffs(picked!.institutionSlug, picked!.courseSlug || undefined),
    enabled: Boolean(picked?.institutionSlug),
  });
  const data = query.data;

  return (
    <div className="space-y-5">
      <PageTitle title="Cut-off marks" description="Past cut-offs for an institution or one of its courses, and an aggregate calculator using its published formula." />
      <Card>
        <InstitutionCoursePicker value={picked} onChange={setPicked} requireCourse={false} />
      </Card>

      {!picked?.institutionSlug ? (
        <Notice tone="info" title="Past cut-offs are a guide, not a promise">
          Cut-offs move from year to year with the number of applicants and places. We show each mark with its session and source so you can judge it yourself.
        </Notice>
      ) : query.isLoading ? (
        <LoadingCards count={2} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : (
        data && (
          <div className="space-y-4">
            {data.institution.isDemo && <DemoBanner />}
            <Card>
              <SectionTitle
                title={data.course ? `${data.course.name} at ${data.institution.name}` : data.institution.name}
                description={
                  data.offeringId ? (
                    <Link href={`/admissions/programmes/${data.offeringId}`} className="text-brand hover:underline dark:text-accent2-300">
                      See requirements and check eligibility
                    </Link>
                  ) : (
                    'General cut-offs for the institution. Choose a course to see departmental cut-offs.'
                  )
                }
              />
              <CutoffChart series={data.series} />
              <div className="mt-4">
                <CutoffTable cutoffs={data.cutoffs} />
              </div>
            </Card>
            <Card>
              <SectionTitle title="Aggregate calculator" />
              <AggregateCalculator formulas={data.formulas as FormulaView[]} />
            </Card>
          </div>
        )
      )}
    </div>
  );
}
