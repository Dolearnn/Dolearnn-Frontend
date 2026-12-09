'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, ClipboardCheck, Trash2 } from 'lucide-react';
import { checkEligibility, deleteEligibility, getMeta, listEligibility, type Loose } from '@/lib/api/admissions';
import { InstitutionCoursePicker, type PickerValue } from '@/components/admissions/InstitutionCoursePicker';
import { Button, Card, DemoTag, EmptyState, ErrorState, Field, LoadingCards, Notice, OutcomeBadge, PageTitle, SectionTitle, Select } from '@/components/admissions/ui';
import { errorMessage, formatDateTime } from '@/lib/admissions';
import { useToast } from '@/hooks/use-toast';

export default function EligibilityPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [picked, setPicked] = useState<PickerValue | null>(null);
  const [sessionId, setSessionId] = useState('');
  const meta = useQuery({ queryKey: ['adm', 'meta'], queryFn: getMeta, staleTime: 10 * 60_000 });
  const reports = useQuery({ queryKey: ['adm', 'eligibility'], queryFn: listEligibility });
  const check = useMutation({
    mutationFn: () => checkEligibility({ offeringId: picked!.offeringId, sessionId: sessionId || null, save: true }),
    onSuccess: (report) => {
      queryClient.invalidateQueries({ queryKey: ['adm'] });
      router.push(`/admissions/dashboard/eligibility/${report.id}`);
    },
  });
  const remove = useMutation({
    mutationFn: deleteEligibility,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['adm', 'eligibility'] }),
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });

  return (
    <div className="space-y-5">
      <PageTitle title="Eligibility checker" description="Compare your saved results with a course's published requirements, one rule at a time." />
      <Card>
        <SectionTitle title="New check" />
        <div className="space-y-4">
          <InstitutionCoursePicker value={picked} onChange={setPicked} />
          <Field label="Session" htmlFor="elig-session" hint="Defaults to the current admissions session.">
            <Select id="elig-session" value={sessionId} onChange={(event) => setSessionId(event.target.value)}>
              <option value="">Current session{meta.data?.currentSession ? ` (${meta.data.currentSession.name})` : ''}</option>
              {meta.data?.sessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.name}
                </option>
              ))}
            </Select>
          </Field>
          {check.isError && <Notice tone="danger">{errorMessage(check.error)}</Notice>}
          <Button block className="sm:w-auto" disabled={!picked?.offeringId} loading={check.isPending} onClick={() => check.mutate()}>
            <ClipboardCheck className="h-4 w-4" aria-hidden /> Check my eligibility
          </Button>
          <p className="text-xs text-gray-500 dark:text-muted-foreground">
            We use the results on <Link href="/admissions/dashboard/profile" className="font-semibold text-brand hover:underline dark:text-accent2-300">your profile</Link>. Update them first if anything has changed.
          </p>
        </div>
      </Card>

      <section>
        <SectionTitle title="Saved reports" />
        {reports.isLoading ? (
          <LoadingCards count={2} />
        ) : reports.isError ? (
          <ErrorState message={errorMessage(reports.error)} onRetry={() => reports.refetch()} />
        ) : !reports.data?.length ? (
          <EmptyState icon={ClipboardCheck} title="No reports yet">Your checks are saved here so you can come back to them or download them.</EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {reports.data.map((report: Loose) => (
              <li key={report.id} className="flex items-center gap-2 rounded-[20px] border border-gray-200/80 bg-white p-2 pl-4 dark:border-border dark:bg-card">
                <Link href={`/admissions/dashboard/eligibility/${report.id}`} className="flex min-w-0 flex-1 items-center justify-between gap-2 py-2">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-gray-950 dark:text-foreground">{report.course.name}</span>
                    <span className="block truncate text-xs text-gray-500">{report.institution.name}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <OutcomeBadge outcome={report.outcome} />
                      {report.institution.isDemo && <DemoTag />}
                    </span>
                    <span className="mt-1 block text-xs text-gray-500">
                      {report.session} · {formatDateTime(report.createdAt)}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 flex-none text-gray-400" aria-hidden />
                </Link>
                <Button variant="ghost" aria-label="Delete report" loading={remove.isPending && remove.variables === report.id} onClick={() => confirm('Delete this report?') && remove.mutate(report.id)}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
