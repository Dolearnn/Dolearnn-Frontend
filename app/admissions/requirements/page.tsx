'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { getOffering, type Loose } from '@/lib/api/admissions';
import { InstitutionCoursePicker, type PickerValue } from '@/components/admissions/InstitutionCoursePicker';
import { CheckEligibilityButton, RequirementDetails } from '@/components/admissions/data-views';
import { Card, DemoBanner, ErrorState, LoadingCards, Notice, PageTitle, SectionTitle } from '@/components/admissions/ui';
import { errorMessage } from '@/lib/admissions';
import { useLaunch } from '@/components/admissions/launch';

export default function RequirementsPage() {
  const [picked, setPicked] = useState<PickerValue | null>(null);
  const launch = useLaunch();
  const offering = useQuery({ queryKey: ['adm', 'offering', picked?.offeringId], queryFn: () => getOffering(picked!.offeringId), enabled: Boolean(picked?.offeringId) });
  const requirement: Loose | null = offering.data?.requirements?.[0] ?? null;

  return (
    <div className="space-y-5">
      <PageTitle title="Admission requirements" description="UTME subjects, minimum scores and O'Level grades for a course at an institution, with the session and source of each rule." />
      <Card>
        <InstitutionCoursePicker value={picked} onChange={setPicked} />
      </Card>

      {!picked?.offeringId ? (
        <Notice tone="info" title="How to read requirements">
          Every course lists its UTME subject combination, the lowest UTME score it accepts, and the O&apos;Level credits you need. Some institutions also hold a Post-UTME screening. Pick an institution and course above.
        </Notice>
      ) : offering.isLoading ? (
        <LoadingCards count={2} />
      ) : offering.isError ? (
        <ErrorState message={errorMessage(offering.error)} onRetry={() => offering.refetch()} />
      ) : (
        offering.data && (
          <div className="space-y-4">
            {offering.data.institution.isDemo && <DemoBanner />}
            <Card>
              <SectionTitle
                title={`${offering.data.course.name}`}
                description={
                  <Link href={`/admissions/programmes/${offering.data.id}`} className="text-brand hover:underline dark:text-accent2-300">
                    {offering.data.institution.name} · {launch.can('tools') ? 'see cut-offs and the calculator' : 'open the course page'}
                  </Link>
                }
              />
              <RequirementDetails requirement={requirement} />
              {launch.can('account') && (
                <div className="mt-5">
                  <CheckEligibilityButton offeringId={offering.data.id} block />
                </div>
              )}
            </Card>
          </div>
        )
      )}
    </div>
  );
}
