'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BookOpen, ChevronRight, Search } from 'lucide-react';
import { getMeta, listCourses } from '@/lib/api/admissions';
import { Button, EmptyState, ErrorState, Input, LoadingCards, PageTitle, Select, cardClass } from '@/components/admissions/ui';
import { errorMessage } from '@/lib/admissions';
import { cn } from '@/lib/utils';

export default function CoursesPage() {
  return (
    <Suspense fallback={<LoadingCards count={4} />}>
      <Courses />
    </Suspense>
  );
}

function Courses() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [debounced, setDebounced] = useState(q);
  const [field, setField] = useState(params.get('field') ?? '');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => setPage(1), [debounced, field]);

  const { data: meta } = useQuery({ queryKey: ['adm', 'meta'], queryFn: getMeta, staleTime: 10 * 60_000 });
  const query = useQuery({
    queryKey: ['adm', 'courses', { debounced, field, page }],
    queryFn: () => listCourses({ q: debounced, field, page, pageSize: 30 }),
    placeholderData: keepPreviousData,
  });
  const pages = query.data ? Math.max(1, Math.ceil(query.data.total / 30)) : 1;

  return (
    <div>
      <PageTitle title="Explore courses" description="Pick a course to see which institutions offer it, their requirements and past cut-offs side by side." />
      <div className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_240px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" aria-hidden />
          <Input type="search" aria-label="Search courses" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search, e.g. Nursing" className="pl-10" />
        </div>
        <Select aria-label="Field" value={field} onChange={(event) => setField(event.target.value)}>
          <option value="">All fields</option>
          {meta?.fields.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </Select>
      </div>

      {query.isLoading ? (
        <LoadingCards count={6} className="sm:grid-cols-2" />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={BookOpen} title="No courses match">Try another name. Courses are listed under their common name, e.g. &ldquo;Law&rdquo; or &ldquo;Computer Science&rdquo;.</EmptyState>
      ) : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2">
            {query.data.items.map((course) => (
              <li key={course.id}>
                <Link href={`/admissions/courses/${course.slug}`} className={cn(cardClass, 'group flex items-center gap-3 p-4 transition hover:border-brand/40')}>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-gray-950 group-hover:text-brand dark:text-foreground">{course.name}</span>
                    <span className="mt-0.5 block text-xs text-gray-500 dark:text-muted-foreground">
                      {[course.field, course.degree, course.durationYears ? `${course.durationYears} years` : null].filter(Boolean).join(' · ')}
                    </span>
                    <span className="mt-1 block text-xs font-medium tabular-nums text-gray-700 dark:text-foreground">
                      {course.institutionCount} {course.institutionCount === 1 ? 'institution' : 'institutions'}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 flex-none text-gray-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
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
