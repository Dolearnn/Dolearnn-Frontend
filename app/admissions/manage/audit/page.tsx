'use client';

import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ScrollText } from 'lucide-react';
import { opsApi, Pager } from '@/components/admissions/ops-kit';
import { EmptyState, ErrorState, Input, LoadingCards, PageTitle, StatusPill, cardClass } from '@/components/admissions/ui';
import { errorMessage, formatDateTime } from '@/lib/admissions';
import { cn } from '@/lib/utils';

export default function ManageAuditPage() {
  const [action, setAction] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(action.trim().toUpperCase()), 400);
    return () => clearTimeout(timer);
  }, [action]);
  useEffect(() => setPage(1), [debounced]);

  const query = useQuery({
    queryKey: ['adm', 'manage', 'audit', debounced, page],
    queryFn: () => opsApi.audit(debounced, page),
    placeholderData: keepPreviousData,
  });

  return (
    <div>
      <PageTitle title="Audit log" description="Admissions actions by learners and staff, including every view of a learner's data. Newest first." />
      <Input
        aria-label="Filter by action"
        value={action}
        onChange={(event) => setAction(event.target.value)}
        placeholder="Exact action code, e.g. ADM_STUDENT_VIEWED"
        className="mb-5 sm:max-w-md"
      />
      {query.isLoading ? (
        <LoadingCards count={4} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={ScrollText} title="No entries">
          {debounced ? 'No entries with that action code.' : 'Nothing has been recorded yet.'}
        </EmptyState>
      ) : (
        <>
          <p className="mb-3 text-sm text-gray-600 dark:text-muted-foreground">
            <span className="font-semibold tabular-nums text-gray-900 dark:text-foreground">{query.data.total.toLocaleString('en-NG')}</span> entries
          </p>
          <ol className={cn(cardClass, 'divide-y divide-gray-100 px-4 dark:divide-border')}>
            {query.data.items.map((entry) => (
              <li key={entry.id} className="py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 text-sm text-gray-900 dark:text-foreground">{entry.summary}</p>
                  {entry.outcome && entry.outcome !== 'SUCCESS' && <StatusPill tone="red">{entry.outcome.toLowerCase()}</StatusPill>}
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  {entry.actor ? `${entry.actor.name} (${entry.actor.email})` : 'System'} · {formatDateTime(entry.createdAt)}
                </p>
                <p className="mt-0.5 break-all font-mono text-[11px] text-gray-400">
                  {entry.action}
                  {entry.entityType ? ` · ${entry.entityType}` : ''}
                  {entry.entityId ? ` ${entry.entityId}` : ''}
                </p>
              </li>
            ))}
          </ol>
          <Pager page={page} total={query.data.total} pageSize={50} onChange={setPage} />
        </>
      )}
    </div>
  );
}
