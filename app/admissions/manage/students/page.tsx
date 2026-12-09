'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronRight, Search, UsersRound } from 'lucide-react';
import { opsApi, Pager } from '@/components/admissions/ops-kit';
import { EmptyState, ErrorState, Input, LoadingCards, Notice, PageTitle, cardClass } from '@/components/admissions/ui';
import { errorMessage, formatDate } from '@/lib/admissions';
import { cn } from '@/lib/utils';

export default function ManageStudentsPage() {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 400);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => setPage(1), [debounced]);

  const query = useQuery({
    queryKey: ['adm', 'manage', 'students', debounced, page],
    queryFn: () => opsApi.students(debounced, page),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-5">
      <PageTitle title="Learners" description="Learners who created an admissions profile. Open one only when you need to help them." />
      <Notice tone="warning" title="Every view is recorded">
        Opening this list or a learner&apos;s profile writes an entry to the audit log with your name. Look only at what you need for a support request.
      </Notice>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" aria-hidden />
        <Input type="search" aria-label="Search learners" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Name or email" className="pl-10" />
      </div>

      {query.isLoading ? (
        <LoadingCards count={4} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={UsersRound} title="No learners found">
          {debounced ? 'Try another name or email.' : 'No learner has created an admissions profile yet.'}
        </EmptyState>
      ) : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2">
            {query.data.items.map((profile) => (
              <li key={profile.id}>
                <Link href={`/admissions/manage/students/${profile.user.id}`} className={cn(cardClass, 'flex items-center gap-3 p-4 transition hover:border-brand/40')}>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-gray-950 dark:text-foreground">{profile.user.name}</span>
                    <span className="block truncate text-xs text-gray-500">{profile.user.email}</span>
                    <span className="mt-1 block text-xs text-gray-600 dark:text-muted-foreground">
                      <span className="tabular-nums">{profile._count.utme}</span> UTME · <span className="tabular-nums">{profile._count.sittings}</span> O&apos;Level sittings ·{' '}
                      <span className="tabular-nums">{profile._count.postUtme}</span> Post-UTME · updated {formatDate(profile.updatedAt)}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 flex-none text-gray-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <Pager page={page} total={query.data.total} pageSize={30} onChange={setPage} />
        </>
      )}
    </div>
  );
}
