'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Building2, GitCompare, Search, SlidersHorizontal } from 'lucide-react';
import { getMeta, listInstitutions } from '@/lib/api/admissions';
import { InstitutionCard } from '@/components/admissions/data-views';
import { Button, ButtonLink, EmptyState, ErrorState, Input, ListGroup, LoadingCards, PageTitle, Select } from '@/components/admissions/ui';
import { errorMessage, institutionTypeLabel, ownershipLabel } from '@/lib/admissions';
import { useLaunch } from '@/components/admissions/launch';

export default function UniversitiesPage() {
  return (
    <Suspense fallback={<LoadingCards count={4} />}>
      <Universities />
    </Suspense>
  );
}

function Universities() {
  const params = useSearchParams();
  const launch = useLaunch();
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
          launch.can('tools') ? (
            <ButtonLink href="/admissions/compare" variant="small">
              <GitCompare className="h-4 w-4" aria-hidden /> Compare institutions
            </ButtonLink>
          ) : undefined
        }
      />

      <div className="mb-4 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" aria-hidden />
          <Input type="search" aria-label="Search institutions" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search by name, e.g. UNILAG" className="pl-10" />
        </div>
        <Button variant="secondary" className="relative w-11 px-0 md:hidden" onClick={() => setShowFilters((value) => !value)} aria-expanded={showFilters} aria-label="Filters">
          <SlidersHorizontal className="h-4 w-4" aria-hidden />
          {filtered && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent2-500" />}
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
          <option value="">All owners</option>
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
        <LoadingCards count={6} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={Building2} title="No institutions match">
          {filtered || debounced ? 'Try fewer filters or another spelling.' : 'Institutions will appear here once the data team publishes them.'}
        </EmptyState>
      ) : (
        <>
          <p className="mb-2 px-1 text-xs text-gray-500 dark:text-muted-foreground">
            <span className="font-semibold tabular-nums text-gray-700 dark:text-foreground">{query.data.total}</span> {query.data.total === 1 ? 'institution' : 'institutions'}
          </p>
          <ListGroup label="Institutions" columns={2}>
            {query.data.items.map((institution) => (
              <InstitutionCard key={institution.id} institution={institution} />
            ))}
          </ListGroup>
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
