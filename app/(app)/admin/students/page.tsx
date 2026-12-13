'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import StudentPanel from '@/components/admin/activity/StudentPanel';
import StudentsTab from '@/components/admin/activity/StudentsTab';
import PageHeader from '@/components/dashboard/PageHeader';

export default function AdminStudentsPage() {
  return (
    <Suspense fallback={null}>
      <Students />
    </Suspense>
  );
}

// The open student lives in the address, so Back closes the panel.
function Students() {
  const studentId = useSearchParams().get('student');
  const router = useRouter();

  return (
    <div>
      <PageHeader title="Students" description="Everyone who has signed up. Open a student to see their days and write to them." />
      <StudentsTab onOpen={(id) => router.push(`/admin/students?student=${id}`, { scroll: false })} />
      {studentId && (
        <StudentPanel
          id={studentId}
          onClose={() => router.push('/admin/students', { scroll: false })}
          onEverything={() => router.push(`/admin/audit?tab=everything&user=${studentId}`)}
        />
      )}
    </div>
  );
}
