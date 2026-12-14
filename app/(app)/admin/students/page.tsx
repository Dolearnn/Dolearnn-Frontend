'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import StudentPanel from '@/components/admin/activity/StudentPanel';
import LeadPanel from '@/components/admin/students/LeadPanel';
import MergeSheet from '@/components/admin/students/MergeSheet';
import PeopleList from '@/components/admin/students/PeopleList';
import PageHeader from '@/components/dashboard/PageHeader';
import { Button } from '@/components/ui/button';
import { PLANS, type Person } from '@/lib/api/people';

const PAGE = '/admin/students';
const CHOOSE = 'choose';

export default function AdminStudentsPage() {
  return (
    <Suspense fallback={null}>
      <Students />
    </Suspense>
  );
}

// The open student (?student=) and the merge (?merge=) live in the address, so
// Back closes them. ?plan=LEAD is where the old Leads page now leads.
function Students() {
  const params = useSearchParams();
  const router = useRouter();
  const [lead, setLead] = useState<Person | null>(null);
  const studentId = params.get('student');
  const merge = params.get('merge');
  const startPlan = PLANS.find((plan) => plan === params.get('plan')) ?? '';
  const go = (query = '') => router.push(`${PAGE}${query}`, { scroll: false });

  return (
    <div>
      <PageHeader
        title="Students"
        description="Everyone in one list, from people who only left their email to paying students."
        action={
          <Button variant="outline" onClick={() => go(`?merge=${CHOOSE}`)} className="h-11 rounded-2xl px-4 max-sm:w-full">
            Merge duplicates
          </Button>
        }
      />
      <PeopleList startPlan={startPlan} onOpen={(person) => (person.kind === 'lead' ? setLead(person) : go(`?student=${person.id}`))} />

      {lead && <LeadPanel lead={lead} onClose={() => setLead(null)} />}
      {studentId && (
        <StudentPanel id={studentId} onClose={() => go()} onEverything={() => router.push(`/admin/audit?tab=everything&user=${studentId}`)} />
      )}
      {merge && (
        <MergeSheet
          key={merge}
          startWith={merge === CHOOSE ? null : merge}
          onClose={() => go()}
          onOpenStudent={(id) => go(`?student=${id}`)}
        />
      )}
    </div>
  );
}
