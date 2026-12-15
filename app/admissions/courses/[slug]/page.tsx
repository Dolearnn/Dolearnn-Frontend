'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Bookmark, BookmarkCheck, ChevronRight } from 'lucide-react';
import { getCourse, saveCourse, unsaveCourse, type Loose } from '@/lib/api/admissions';
import { useAdmissionsUser } from '@/components/admissions/auth';
import { Button, Card, DemoTag, ErrorState, LoadingCards, Notice, PageTitle, Select, VerificationBadge, cardClass } from '@/components/admissions/ui';
import { errorMessage, label, ownershipLabel, score } from '@/lib/admissions';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';
import { signInHref } from '@/lib/admissions';
import { useLaunch } from '@/components/admissions/launch';

type Sort = 'name' | 'utme' | 'benchmark';

export default function CoursePage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAdmissionsUser();
  const router = useRouter();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ['adm', 'course', slug], queryFn: () => getCourse(slug) });
  const [ownership, setOwnership] = useState('');
  const [sort, setSort] = useState<Sort>('name');
  const launch = useLaunch();
  const tools = launch.can('tools');
  const save = useMutation({
    mutationFn: () => (query.data?.saved ? unsaveCourse(query.data.id) : saveCourse(query.data!.id)),
    onSuccess: () => query.refetch(),
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });

  const rows = useMemo(() => {
    const list: Loose[] = (query.data?.offerings ?? []).filter((offering: Loose) => !ownership || offering.institution.ownership === ownership);
    const value = (offering: Loose) => (sort === 'utme' ? offering.requirement?.minUtmeScore : offering.latestBenchmark?.scoreType === 'UTME' ? offering.latestBenchmark.value : null);
    return [...list].sort((a, b) => {
      if (sort === 'name') return a.institution.name.localeCompare(b.institution.name);
      return (value(a) ?? -1) - (value(b) ?? -1);
    });
  }, [query.data, ownership, sort]);

  if (query.isLoading) return <LoadingCards count={3} />;
  if (query.isError || !query.data) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  const course = query.data;

  return (
    <div className="space-y-5">
      <Link href="/admissions/courses" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-brand dark:text-muted-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All courses
      </Link>
      <PageTitle
        eyebrow={[course.field, course.degree, course.durationYears ? `${course.durationYears} years` : null].filter(Boolean).join(' · ')}
        title={course.name}
        description={course.description ?? undefined}
        action={
          !launch.can('account') ? undefined : <Button variant="secondary" loading={save.isPending} onClick={() => (user ? save.mutate() : router.push(signInHref(window.location.pathname)))} aria-pressed={Boolean(course.saved)}>
            {course.saved ? <BookmarkCheck className="h-4 w-4" aria-hidden /> : <Bookmark className="h-4 w-4" aria-hidden />}
            {course.saved ? 'Saved' : 'Save course'}
          </Button>
        }
      />
      {course.careers?.length > 0 && (
        <p className="text-sm text-gray-600 dark:text-muted-foreground">
          <span className="font-semibold text-gray-900 dark:text-foreground">Careers:</span> {course.careers.join(', ')}
        </p>
      )}

      <Card>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-gray-950 dark:text-foreground">Where you can study it</h2>
            <p className="text-sm text-gray-600 dark:text-muted-foreground">
              <span className="tabular-nums">{course.offerings.length}</span> {course.offerings.length === 1 ? 'institution' : 'institutions'}. Requirements for {course.currentSession?.name ?? 'the current session'} where we have them.
            </p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
            <Select aria-label="Ownership" className="h-11" value={ownership} onChange={(event) => setOwnership(event.target.value)}>
              <option value="">All</option>
              {Object.entries(ownershipLabel).map(([value, text]) => (
                <option key={value} value={value}>{text}</option>
              ))}
            </Select>
            <Select aria-label="Sort" className="h-11" value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
              <option value="name">By name</option>
              <option value="utme">Lowest UTME minimum</option>
              {tools && <option value="benchmark">Lowest past cut-off</option>}
            </Select>
          </div>
        </div>

        {/* Phones: cards. Larger screens: a comparison table. */}
        <ul className="grid gap-3 md:hidden">
          {rows.map((offering) => (
            <li key={offering.id}>
              <Link href={`/admissions/programmes/${offering.id}`} className={cn(cardClass, 'block p-4')}>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-gray-950 dark:text-foreground">{offering.institution.name}</span>
                  <ChevronRight className="h-5 w-5 flex-none text-gray-400" aria-hidden />
                </div>
                <p className="text-xs text-gray-500">
                  {label(ownershipLabel, offering.institution.ownership)} · {offering.institution.state}
                </p>
                <div className={cn('mt-3 grid gap-2 text-sm', tools ? 'grid-cols-2' : 'grid-cols-1')}>
                  <div className="rounded-xl bg-gray-50 p-2.5 dark:bg-muted/40">
                    <p className="text-xs text-gray-500">UTME minimum</p>
                    <p className="font-display text-lg font-semibold tabular-nums">{offering.requirement?.minUtmeScore ?? '—'}</p>
                  </div>
                  {tools && <div className="rounded-xl bg-gray-50 p-2.5 dark:bg-muted/40">
                    <p className="text-xs text-gray-500">Latest cut-off</p>
                    <p className="font-display text-lg font-semibold tabular-nums">{offering.latestBenchmark ? score(offering.latestBenchmark.value, offering.latestBenchmark.maxScore) : '—'}</p>
                    {offering.latestBenchmark && <p className="text-xs text-gray-500">{offering.latestBenchmark.session.name}</p>}
                  </div>}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {offering.requirement && <VerificationBadge status={offering.requirement.verification} />}
                  {offering.institution.isDemo && <DemoTag />}
                </div>
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs text-gray-500 dark:border-border">
                <th className="py-2 pr-3 font-semibold">Institution</th>
                <th className="py-2 pr-3 font-semibold">UTME minimum</th>
                <th className="py-2 pr-3 font-semibold">UTME subjects</th>
                <th className="py-2 pr-3 font-semibold">Post-UTME</th>
                {tools && <th className="py-2 pr-3 font-semibold">Latest cut-off</th>}
                <th className="py-2 font-semibold">Data</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((offering) => (
                <tr key={offering.id} className="border-b border-gray-100 align-top last:border-0 dark:border-border">
                  <td className="py-3 pr-3">
                    <Link href={`/admissions/programmes/${offering.id}`} className="font-semibold text-gray-950 hover:text-brand hover:underline dark:text-foreground">
                      {offering.institution.name}
                    </Link>
                    <p className="text-xs text-gray-500">
                      {label(ownershipLabel, offering.institution.ownership)} · {offering.institution.state}
                    </p>
                  </td>
                  <td className="py-3 pr-3 font-display text-base font-semibold tabular-nums">{offering.requirement?.minUtmeScore ?? '—'}</td>
                  <td className="max-w-[260px] py-3 pr-3 text-xs text-gray-700 dark:text-foreground">
                    {offering.requirement?.utmeRules?.length
                      ? offering.requirement.utmeRules.map((rule: Loose) => (rule.subjects?.length > rule.pick ? `${rule.pick} of ${rule.subjects.map((s: Loose) => s.name).join('/')}` : rule.subjects?.map((s: Loose) => s.name).join(', '))).join('; ')
                      : 'Not recorded'}
                  </td>
                  <td className="py-3 pr-3 text-xs">{offering.requirement ? (offering.requirement.postUtmeRequired ? `Yes${offering.requirement.postUtmeMinScore ? `, ${offering.requirement.postUtmeMinScore}+` : ''}` : 'Not listed') : '—'}</td>
                  {tools && <td className="py-3 pr-3">
                    {offering.latestBenchmark ? (
                      <>
                        <span className="font-display text-base font-semibold tabular-nums">{score(offering.latestBenchmark.value, offering.latestBenchmark.maxScore)}</span>
                        <p className="text-xs text-gray-500">{offering.latestBenchmark.session.name}</p>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>}
                  <td className="py-3">
                    <div className="flex flex-col items-start gap-1">
                      {offering.requirement ? <VerificationBadge status={offering.requirement.verification} /> : <span className="text-xs text-gray-500">No requirements</span>}
                      {offering.requirementFromEarlierSession && <span className="text-xs text-amber-700">{offering.requirement.session.name} rules</span>}
                      {offering.institution.isDemo && <DemoTag />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="text-sm text-gray-500">No institutions match this filter.</p>}
      </Card>
      {tools && <Notice tone="info">Cut-offs are from past sessions and can change. A score above a past cut-off does not guarantee admission.</Notice>}
    </div>
  );
}
