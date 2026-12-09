'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { LineChart, Pencil, Plus } from 'lucide-react';
import { manage, type Loose } from '@/lib/api/admissions';
import { useCan } from '@/components/admissions/auth';
import { CutoffForm, DeleteButton, InstitutionSelect, Pager, RecordRow, TrustControls, useAdmWrite, useSessions } from '@/components/admissions/manage-kit';
import { Button, Card, Chip, EmptyState, ErrorState, Field, LoadingCards, PageTitle, SectionTitle, Select, Sheet } from '@/components/admissions/ui';
import { cutoffKindLabel, errorMessage, institutionTypeLabel, label, score, scoreTypeLabel } from '@/lib/admissions';

const PAGE_SIZE = 30;

export default function ManageCutoffsPage() {
  const canWrite = useCan('data.write');
  const sessions = useSessions();
  const [institutionId, setInstitutionId] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [national, setNational] = useState(false);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Loose | 'new' | null>(null);
  useEffect(() => setPage(1), [institutionId, sessionId, national]);

  const query = useQuery({
    queryKey: ['adm', 'manage', 'cutoffs', { institutionId, sessionId, national, page }],
    queryFn: () => manage.cutoffs({ institutionId: national ? undefined : institutionId, sessionId, national: national ? true : undefined, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const remove = useAdmWrite(manage.deleteCutoff, 'Cut-off deleted');

  return (
    <div>
      <PageTitle
        title="Cut-off marks"
        description="Every cut-off must cite a source. Editing a verified one sends it back for checking."
        action={
          canWrite ? (
            <Button onClick={() => setEditing('new')} className="w-full sm:w-auto">
              <Plus className="h-4 w-4" aria-hidden /> Add cut-off
            </Button>
          ) : undefined
        }
      />

      <Card className="mb-4">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Chip active={!national} onClick={() => setNational(false)}>
              Institutions
            </Chip>
            <Chip active={national} onClick={() => setNational(true)}>
              JAMB national minimums
            </Chip>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            {!national && <InstitutionSelect value={institutionId} onChange={setInstitutionId} allowAll="All institutions" />}
            <Field label="Session">
              <Select value={sessionId} onChange={(event) => setSessionId(event.target.value)}>
                <option value="">All sessions</option>
                {sessions.data?.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingCards count={4} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={LineChart} title="No cut-offs match">Change the filters or add one.</EmptyState>
      ) : (
        <Card>
          <SectionTitle title={`${query.data.total} cut-offs`} />
          <ul className="divide-y divide-gray-100 dark:divide-border">
            {query.data.items.map((cutoff) => (
              <RecordRow
                key={cutoff.id}
                title={
                  cutoff.kind === 'NATIONAL_MINIMUM' ? (
                    `National minimum · ${label(institutionTypeLabel, cutoff.institutionType)}`
                  ) : (
                    <span>
                      {cutoff.institution ? (
                        <Link href={`/admissions/manage/institutions/${cutoff.institution.id}`} className="hover:text-brand hover:underline">
                          {cutoff.institution.name}
                        </Link>
                      ) : (
                        'Unknown institution'
                      )}
                      {' · '}
                      {cutoff.offering?.course.name ?? 'whole institution'}
                    </span>
                  )
                }
                meta={`${cutoff.session.name} · ${label(cutoffKindLabel, cutoff.kind)}${cutoff.label ? ` (${cutoff.label})` : ''} · ${label(scoreTypeLabel, cutoff.scoreType)}${cutoff.source ? ` · ${cutoff.source.title}` : ''}`}
                aside={<span className="font-display text-xl font-semibold tabular-nums text-gray-950 dark:text-foreground">{score(cutoff.value, cutoff.maxScore)}</span>}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <TrustControls entityType="CUTOFF" entityId={cutoff.id} verification={cutoff.effectiveVerification ?? cutoff.verification} sourceId={cutoff.sourceId} />
                  {canWrite && (
                    <>
                      <Button variant="small" onClick={() => setEditing(cutoff)}>
                        <Pencil className="h-4 w-4" aria-hidden /> Edit
                      </Button>
                      <DeleteButton what="this cut-off" loading={remove.isPending && remove.variables === cutoff.id} onConfirm={() => remove.mutate(cutoff.id)} />
                    </>
                  )}
                </div>
              </RecordRow>
            ))}
          </ul>
          <Pager page={page} total={query.data.total} pageSize={PAGE_SIZE} onChange={setPage} />
        </Card>
      )}

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add a cut-off' : 'Edit cut-off'}>
        {editing && (
          <CutoffForm
            key={editing === 'new' ? 'new' : editing.id}
            initial={editing === 'new' ? (national ? { kind: 'NATIONAL_MINIMUM', scoreType: 'UTME', sessionId } : { institutionId, sessionId }) : editing}
            onDone={() => setEditing(null)}
            onCancel={() => setEditing(null)}
          />
        )}
      </Sheet>
    </div>
  );
}
