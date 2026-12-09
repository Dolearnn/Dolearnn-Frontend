'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Building2, ChevronRight, Plus, Search } from 'lucide-react';
import { manage } from '@/lib/api/admissions';
import { useCan } from '@/components/admissions/auth';
import { InstitutionForm, Pager, STATUS_LABEL, emptyInstitution, institutionPayload, statusTone, useAdmWrite } from '@/components/admissions/manage-kit';
import { Button, DemoTag, EmptyState, ErrorState, Input, LoadingCards, PageTitle, Select, Sheet, StatusPill, VerificationBadge, cardClass } from '@/components/admissions/ui';
import { errorMessage, institutionTypeLabel, label, ownershipLabel, verificationLabel } from '@/lib/admissions';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 25;

export default function ManageInstitutionsPage() {
  const router = useRouter();
  const canWrite = useCan('data.write');
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [verification, setVerification] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(emptyInstitution);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => setPage(1), [debounced, status, verification]);

  const query = useQuery({
    queryKey: ['adm', 'manage', 'institutions', { debounced, status, verification, page }],
    queryFn: () => manage.institutions({ q: debounced, status, verification, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const create = useAdmWrite(manage.createInstitution, 'Institution created as a draft', (created) => {
    setCreating(false);
    setForm(emptyInstitution);
    router.push(`/admissions/manage/institutions/${created.id}`);
  });

  return (
    <div>
      <PageTitle
        title="Institutions"
        description="New institutions start as drafts. Publish one when its profile, courses and sources are ready."
        action={
          canWrite ? (
            <Button onClick={() => setCreating(true)} className="w-full sm:w-auto">
              <Plus className="h-4 w-4" aria-hidden /> Add institution
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_200px_200px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" aria-hidden />
          <Input type="search" aria-label="Search institutions" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Name, short name or state" className="pl-10" />
        </div>
        <Select aria-label="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Any status</option>
          {Object.entries(STATUS_LABEL).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </Select>
        <Select aria-label="Verification" value={verification} onChange={(event) => setVerification(event.target.value)}>
          <option value="">Any verification</option>
          {Object.entries(verificationLabel).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </Select>
      </div>

      {query.isLoading ? (
        <LoadingCards count={4} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={Building2} title="No institutions found">
          {debounced || status || verification ? 'Try other filters.' : 'Add the first institution to get started.'}
        </EmptyState>
      ) : (
        <>
          <p className="mb-3 text-sm text-gray-600 dark:text-muted-foreground">
            <span className="font-semibold tabular-nums text-gray-900 dark:text-foreground">{query.data.total}</span> {query.data.total === 1 ? 'institution' : 'institutions'}
          </p>
          <ul className="grid gap-3">
            {query.data.items.map((item) => (
              <li key={item.id}>
                <Link href={`/admissions/manage/institutions/${item.id}`} className={cn(cardClass, 'group flex items-center gap-3 p-4 transition hover:border-brand/40')}>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-gray-950 group-hover:text-brand dark:text-foreground">
                      {item.name}
                      {item.shortName ? <span className="text-gray-400"> ({item.shortName})</span> : null}
                    </span>
                    <span className="mt-0.5 block text-xs text-gray-500 dark:text-muted-foreground">
                      {label(ownershipLabel, item.ownership)} {label(institutionTypeLabel, item.type).toLowerCase()} · {[item.city, item.state].filter(Boolean).join(', ')}
                    </span>
                    <span className="mt-2 flex flex-wrap items-center gap-1.5">
                      <StatusPill tone={statusTone(item.status)}>{STATUS_LABEL[item.status] ?? item.status}</StatusPill>
                      <VerificationBadge status={item.effectiveVerification ?? item.verification} />
                      {item.isDemo && <DemoTag />}
                      <span className="text-xs tabular-nums text-gray-500">
                        {item.counts?.offerings ?? 0} courses · {item.counts?.cutoffs ?? 0} cut-offs · {item.counts?.formulas ?? 0} formulas
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 flex-none text-gray-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <Pager page={page} total={query.data.total} pageSize={PAGE_SIZE} onChange={setPage} />
        </>
      )}

      <Sheet open={creating} onClose={() => setCreating(false)} title="Add an institution">
        <InstitutionForm value={form} onChange={setForm} />
        <Button block className="mt-5" loading={create.isPending} disabled={form.name.trim().length < 3 || !form.state} onClick={() => create.mutate(institutionPayload(form))}>
          Create draft
        </Button>
      </Sheet>
    </div>
  );
}
