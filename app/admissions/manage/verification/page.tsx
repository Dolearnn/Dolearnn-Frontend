'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ExternalLink, FileText, Pencil, Plus, Search, ShieldCheck } from 'lucide-react';
import { manage, type Loose } from '@/lib/api/admissions';
import { useCan } from '@/components/admissions/auth';
import { Pager, RecordRow, SourceForm, TrustControls, toDateInput, type EntityType } from '@/components/admissions/manage-kit';
import { Button, Card, EmptyState, ErrorState, Input, LoadingCards, PageTitle, SectionTitle, Sheet, Tabs } from '@/components/admissions/ui';
import { errorMessage, formatDate, label, sourceTypeLabel } from '@/lib/admissions';

type TabKey = 'unverified' | 'due' | 'outdated' | 'sources';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'unverified', label: 'Not verified' },
  { key: 'due', label: 'Due for review' },
  { key: 'outdated', label: 'Outdated' },
  { key: 'sources', label: 'Sources' },
];

const GROUPS: Array<{ key: string; title: string }> = [
  { key: 'institutions', title: 'Institutions' },
  { key: 'requirements', title: 'Requirements' },
  { key: 'cutoffs', title: 'Cut-offs' },
  { key: 'formulas', title: 'Aggregate formulas' },
];

const TAB_HELP: Record<Exclude<TabKey, 'sources'>, string> = {
  unverified: 'Records nobody has checked against a source yet. Learners see them marked as not verified.',
  due: 'Verified records whose review date falls in the next 30 days.',
  outdated: 'Records marked outdated, or verified records whose review date has passed.',
};

export default function ManageVerificationPage() {
  const [tab, setTab] = useState<TabKey>('unverified');
  return (
    <div>
      <PageTitle title="Verification" description="Check records against their sources. Only verified or official data is presented to learners as confirmed." />
      <Tabs tabs={TABS} value={tab} onChange={setTab} className="mb-4" />
      {tab === 'sources' ? <SourcesPanel /> : <QueuePanel kind={tab} />}
    </div>
  );
}

function QueuePanel({ kind }: { kind: Exclude<TabKey, 'sources'> }) {
  const query = useQuery({ queryKey: ['adm', 'manage', 'queue', kind], queryFn: () => manage.queue(kind) });
  const total = GROUPS.reduce((sum, group) => sum + ((query.data?.[group.key] as Loose[] | undefined)?.length ?? 0), 0);

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600 dark:text-muted-foreground">{TAB_HELP[kind]}</p>
      {query.isLoading ? (
        <LoadingCards count={3} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : total === 0 ? (
        <EmptyState icon={ShieldCheck} title="Nothing here">
          {kind === 'unverified' ? 'Every record has been checked.' : 'No records need attention.'}
        </EmptyState>
      ) : (
        GROUPS.map((group) => {
          const items = (query.data?.[group.key] as Loose[] | undefined) ?? [];
          if (!items.length) return null;
          return (
            <Card key={group.key}>
              <SectionTitle title={group.title} description={items.length >= 50 ? 'Showing the 50 most recently changed.' : undefined} />
              <ul className="divide-y divide-gray-100 dark:divide-border">
                {items.map((item) => (
                  <RecordRow
                    key={item.id}
                    title={item.title}
                    meta={
                      <span>
                        {item.institution ? (
                          <Link href={`/admissions/manage/institutions/${item.institution.id}`} className="font-medium text-brand hover:underline dark:text-accent2-300">
                            {item.institution.name}
                          </Link>
                        ) : (
                          'JAMB national'
                        )}
                        {item.reviewDueAt ? ` · review by ${formatDate(item.reviewDueAt)}` : ''}
                        {` · changed ${formatDate(item.updatedAt)}`}
                      </span>
                    }
                  >
                    <TrustControls entityType={item.entityType as EntityType} entityId={item.id} verification={item.verification} sourceUnknown compact />
                  </RecordRow>
                ))}
              </ul>
            </Card>
          );
        })
      )}
    </div>
  );
}

const SOURCE_PAGE_SIZE = 30;

function SourcesPanel() {
  const canWrite = useCan('data.write');
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Loose | 'new' | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => setPage(1), [debounced]);

  const query = useQuery({
    queryKey: ['adm', 'manage', 'sources', { debounced, page }],
    queryFn: () => manage.sources({ q: debounced, page, pageSize: SOURCE_PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" aria-hidden />
          <Input type="search" aria-label="Search sources" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search by title, address or publisher" className="pl-10" />
        </div>
        {canWrite && (
          <Button onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" aria-hidden /> Add source
          </Button>
        )}
      </div>

      {query.isLoading ? (
        <LoadingCards count={3} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={FileText} title="No sources found">
          {debounced ? 'Try another search.' : 'Add the brochure, web page or JAMB notice your data comes from.'}
        </EmptyState>
      ) : (
        <Card>
          <SectionTitle title={`${query.data.total} sources`} />
          <ul className="divide-y divide-gray-100 dark:divide-border">
            {query.data.items.map((source) => (
              <RecordRow
                key={source.id}
                title={source.title}
                meta={[label(sourceTypeLabel, source.sourceType), source.publisher, `looked at ${formatDate(source.accessedAt)}`].filter(Boolean).join(' · ')}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {source.url && (
                    <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] max-w-full items-center gap-1.5 truncate text-sm font-semibold text-brand hover:underline dark:text-accent2-300">
                      <ExternalLink className="h-4 w-4 flex-none" aria-hidden />
                      <span className="truncate">Open source</span>
                    </a>
                  )}
                  {canWrite && (
                    <Button variant="small" onClick={() => setEditing(source)}>
                      <Pencil className="h-4 w-4" aria-hidden /> Edit
                    </Button>
                  )}
                </div>
                {source.notes && <p className="mt-1 text-xs text-gray-600 dark:text-muted-foreground">{source.notes}</p>}
              </RecordRow>
            ))}
          </ul>
          <Pager page={page} total={query.data.total} pageSize={SOURCE_PAGE_SIZE} onChange={setPage} />
        </Card>
      )}

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add a source' : 'Edit source'}>
        {editing && (
          <SourceForm
            key={editing === 'new' ? 'new' : editing.id}
            sourceId={editing === 'new' ? undefined : editing.id}
            initial={
              editing === 'new'
                ? undefined
                : {
                    title: editing.title ?? '',
                    url: editing.url ?? '',
                    sourceType: editing.sourceType ?? 'OFFICIAL_WEBSITE',
                    publisher: editing.publisher ?? '',
                    accessedAt: toDateInput(editing.accessedAt),
                    notes: editing.notes ?? '',
                  }
            }
            onSaved={() => setEditing(null)}
            onCancel={() => setEditing(null)}
          />
        )}
      </Sheet>
    </div>
  );
}
