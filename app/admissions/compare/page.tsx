'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { compareInstitutions, listInstitutions, type Loose } from '@/lib/api/admissions';
import { Card, DemoTag, ErrorState, Field, LoadingCards, Notice, PageTitle, SectionTitle, Select, VerificationBadge } from '@/components/admissions/ui';
import { errorMessage, institutionTypeLabel, label, ownershipLabel, score } from '@/lib/admissions';

export default function ComparePage() {
  const [slugs, setSlugs] = useState<string[]>([]);
  const all = useQuery({ queryKey: ['adm', 'institutions', 'compare-list'], queryFn: () => listInstitutions({ pageSize: 100, sort: 'name' }) });
  const compare = useQuery({ queryKey: ['adm', 'compare', slugs], queryFn: () => compareInstitutions(slugs), enabled: slugs.length >= 2 });
  const institutions: Loose[] = compare.data?.institutions ?? [];

  const rows: Array<{ label: string; render: (institution: Loose) => React.ReactNode }> = [
    { label: 'Type', render: (i) => label(institutionTypeLabel, i.type) },
    { label: 'Ownership', render: (i) => label(ownershipLabel, i.ownership) },
    { label: 'Location', render: (i) => [i.city, i.state].filter(Boolean).join(', ') },
    { label: 'Courses listed', render: (i) => <span className="tabular-nums">{i.courseCount}</span> },
    {
      label: 'General UTME cut-off',
      render: (i) =>
        i.generalCutoff ? (
          <span>
            <span className="font-display font-bold tabular-nums">{score(i.generalCutoff.value)}</span> <span className="text-xs text-gray-500">({i.generalCutoff.session.name})</span>
            <VerificationBadge className="mt-1" status={i.generalCutoff.verification} />
          </span>
        ) : (
          '—'
        ),
    },
    { label: 'Aggregate formula', render: (i) => (i.formula ? `${i.formula.name} (${i.formula.session.name})` : 'Not recorded') },
    { label: 'Data status', render: (i) => <span className="flex flex-col items-start gap-1"><VerificationBadge status={i.verification} />{i.isDemo && <DemoTag />}</span> },
  ];

  return (
    <div className="space-y-5">
      <PageTitle title="Compare institutions" description="Choose two to four institutions to see them side by side." />
      <Card>
        <Field label="Add an institution" htmlFor="compare-add">
          <Select
            id="compare-add"
            value=""
            disabled={slugs.length >= 4}
            onChange={(event) => event.target.value && setSlugs((current) => [...current, event.target.value].slice(0, 4))}
          >
            <option value="">{slugs.length >= 4 ? 'You can compare up to four' : 'Choose an institution'}</option>
            {all.data?.items
              .filter((item) => !slugs.includes(item.slug))
              .map((item) => (
                <option key={item.id} value={item.slug}>
                  {item.name}
                </option>
              ))}
          </Select>
        </Field>
        {slugs.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {slugs.map((slug) => (
              <li key={slug}>
                <button
                  type="button"
                  onClick={() => setSlugs((current) => current.filter((item) => item !== slug))}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-gray-100 px-3 text-sm font-medium text-gray-800 hover:bg-gray-200 dark:bg-muted dark:text-foreground"
                  aria-label={`Remove ${all.data?.items.find((item) => item.slug === slug)?.name ?? slug}`}
                >
                  {all.data?.items.find((item) => item.slug === slug)?.shortName || all.data?.items.find((item) => item.slug === slug)?.name || slug}
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {slugs.length < 2 ? (
        <Notice tone="info">Add at least two institutions.</Notice>
      ) : compare.isLoading ? (
        <LoadingCards count={2} />
      ) : compare.isError ? (
        <ErrorState message={errorMessage(compare.error)} onRetry={() => compare.refetch()} />
      ) : (
        <>
          <Card className="overflow-x-auto p-0 sm:p-0">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-border">
                  <th className="sticky left-0 bg-white p-3 text-xs font-semibold text-gray-500 dark:bg-card" />
                  {institutions.map((institution) => (
                    <th key={institution.id} className="p-3 align-top">
                      <Link href={`/admissions/universities/${institution.slug}`} className="font-semibold text-gray-950 hover:text-brand hover:underline dark:text-foreground">
                        {institution.name}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label} className="border-b border-gray-100 last:border-0 dark:border-border">
                    <th scope="row" className="sticky left-0 bg-white p-3 text-xs font-semibold text-gray-500 dark:bg-card">
                      {row.label}
                    </th>
                    {institutions.map((institution) => (
                      <td key={institution.id} className="p-3 align-top text-gray-800 dark:text-foreground">
                        {row.render(institution)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card>
            <SectionTitle title="Courses they all offer" />
            {compare.data?.sharedCourses?.length ? (
              <ul className="flex flex-wrap gap-2">
                {compare.data.sharedCourses.map((course: Loose) => (
                  <li key={course.id}>
                    <Link href={`/admissions/courses/${course.slug}`} className="inline-flex min-h-[44px] items-center rounded-full border border-gray-300 px-4 text-sm font-medium text-gray-800 hover:border-brand hover:text-brand dark:border-border dark:text-foreground">
                      {course.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">No course is listed at all of them.</p>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
