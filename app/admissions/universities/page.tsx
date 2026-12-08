'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Building2, GitCompare, Search, SlidersHorizontal } from 'lucide-react';
import { getMeta, listInstitutions } from '@/lib/api/admissions';
import { InstitutionCard } from '@/components/admissions/data-views';
import { Button, EmptyState, ErrorState, Input, LoadingCards, PageTitle, Select } from '@/components/admissions/ui';
import { errorMessage, institutionTypeLabel, ownershipLabel } from '@/lib/admissions';

export default function UniversitiesPage() {
  return (
    <Suspense fallback={<LoadingCards count={4} />}>
      <Universities />
    </Suspense>
  );
}

function Universities() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [debounced, setDebounced] = useState(q);
  const [type, setType] = useState(params.get('type') ?? '');
  const [ownership, setOwnership] = useState(params.get('ownership') ?? '');
  const [state, setState] = useState(params.get('state') ?? '');
  const [course, setCourse] = useState(params.get('course') ?? '');
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => setPage(1), [debounced, type, ownership, state, course, sort]);

  const { data: meta } = useQuery({ queryKey: ['adm', 'meta'], queryFn: getMeta, staleTime: 10 * 60_000 });
  const query = useQuery({
    queryKey: ['adm', 'institutions', { debounced, type, ownership, state, course, sort, page }],
    queryFn: () => listInstitutions({ q: debounced, type, ownership, state, course, sort, page, pageSize: 20 }),
    placeholderData: keepPreviousData,
  });
  const pages = query.data ? Math.max(1, Math.ceil(query.data.total / 20)) : 1;
  const filtered = Boolean(type || ownership || state || course);

  return (
    <div>
      <PageTitle
        title="Explore universities"
        description="Universities, polytechnics and colleges with their courses, requirements and past cut-offs."
        action={
          <Link href="/admissions/compare" className="inline-flex h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white px-3.5 text-sm font-semibold text-gray-800 hover:bg-gray-50 dark:border-border dark:bg-card dark:text-foreground">
            <GitCompare className="h-4 w-4" aria-hidden /> Compare
          </Link>
        }
      />

      <div className="mb-4 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" aria-hidden />
          <Input type="search" aria-label="Search institutions" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search by name, e.g. UNILAG" className="pl-12" />
        </div>
        <Button variant="secondary" className="px-4 md:hidden" onClick={() => setShowFilters((value) => !value)} aria-expanded={showFilters} aria-label="Filters">
          <SlidersHorizontal className="h-4 w-4" aria-hidden />
          {filtered && <span className="h-2 w-2 rounded-full bg-accent2-500" />}
        </Button>
      </div>

      <div className={`${showFilters ? 'grid' : 'hidden'} mb-5 gap-2 sm:grid-cols-2 md:grid md:grid-cols-5`}>
        <Select aria-label="Type" value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">All types</option>
          {Object.entries(institutionTypeLabel).map(([value, text]) => (
            <option key={value} value={value}>{text}</option>
          ))}
        </Select>
        <Select aria-label="Ownership" value={ownership} onChange={(event) => setOwnership(event.target.value)}>
          <option value="">Federal, state and private</option>
          {Object.entries(ownershipLabel).map(([value, text]) => (
            <option key={value} value={value}>{text}</option>
          ))}
        </Select>
        <Select aria-label="State" value={state} onChange={(event) => setState(event.target.value)}>
          <option value="">All states</option>
          {meta?.states.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </Select>
        <Input aria-label="Offers course" value={course} onChange={(event) => setCourse(event.target.value)} placeholder="Offers course…" />
        <Select aria-label="Sort" value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="name">Sort by name</option>
          <option value="state">Sort by state</option>
          <option value="courses">Most courses</option>
        </Select>
      </div>

      {query.isLoading ? (
        <LoadingCards count={6} className="sm:grid-cols-2" />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={Building2} title="No institutions match">
          {filtered || debounced ? 'Try fewer filters or another spelling.' : 'Institutions will appear here once the data team publishes them.'}
        </EmptyState>
      ) : (
        <>
          <p className="mb-3 text-sm text-gray-600 dark:text-muted-foreground">
            <span className="font-semibold tabular-nums text-gray-900 dark:text-foreground">{query.data.total}</span> {query.data.total === 1 ? 'institution' : 'institutions'}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {query.data.items.map((institution) => (
              <InstitutionCard key={institution.id} institution={institution} />
            ))}
          </div>
          {pages > 1 && (
            <div className="mt-6 flex items-center justify-between gap-3">
              <Button variant="small" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
              <span className="text-sm tabular-nums text-gray-600 dark:text-muted-foreground">Page {page} of {pages}</span>
              <Button variant="small" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
