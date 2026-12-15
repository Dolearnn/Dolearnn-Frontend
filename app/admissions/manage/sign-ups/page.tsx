'use client';

import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BellRing, Download, Search } from 'lucide-react';
import { manage, type Loose } from '@/lib/api/admissions';
import { Pager, useAdmAction } from '@/components/admissions/ops-kit';
import { Button, Card, EmptyState, ErrorState, Input, LoadingCards, Notice, PageTitle, SectionTitle } from '@/components/admissions/ui';
import { errorMessage, formatDate } from '@/lib/admissions';
import { useToast } from '@/hooks/use-toast';

/** "Tell me when it opens" sign-ups from the coming-soon page. */
export default function ManageSignUpsPage() {
  const { toast } = useToast();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 400);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => setPage(1), [debounced]);

  const query = useQuery({
    queryKey: ['adm', 'manage', 'waitlist', debounced, page],
    queryFn: () => manage.waitlist({ q: debounced || undefined, page }),
    placeholderData: keepPreviousData,
  });
  const remove = useAdmAction((id: string) => manage.removeFromWaitlist(id), 'Removed from the list');

  const download = async () => {
    setExporting(true);
    try {
      const { rows } = await manage.exportWaitlist();
      const cell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
      const lines = [
        ['First name', 'WhatsApp', 'Course', 'School', 'Signed up', 'Messaged'].map(cell).join(','),
        ...rows.map((row: Loose) => [row.firstName, row.whatsapp, row.course, row.school, row.createdAt?.slice(0, 10), row.notifiedAt?.slice(0, 10) ?? ''].map(cell).join(',')),
      ];
      const blob = new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `admissions-sign-ups-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast({ title: errorMessage(error), variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  const data = query.data;

  return (
    <div className="space-y-5">
      <PageTitle
        title="Sign-ups"
        description="People who asked to be told on WhatsApp when Admissions opens."
        action={
          <Button variant="secondary" onClick={download} loading={exporting} disabled={!data?.all}>
            <Download className="h-4 w-4" aria-hidden /> Download CSV
          </Button>
        }
      />
      <Notice tone="warning" title="Names and phone numbers">
        Opening or downloading this list is recorded in the audit log. Use the numbers only to say Admissions is open.
      </Notice>

      {data && data.all > 0 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <SectionTitle title="People on the list" />
            <p className="font-display text-4xl font-semibold tabular-nums text-gray-950 dark:text-foreground">{data.all.toLocaleString('en-NG')}</p>
          </Card>
          <TopList title="Courses asked for" rows={data.topCourses} />
          <TopList title="Schools asked for" rows={data.topSchools} />
        </div>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" aria-hidden />
        <Input type="search" aria-label="Search sign-ups" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Name, number, course or school" className="pl-10" />
      </div>

      {query.isLoading ? (
        <LoadingCards count={3} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !data?.items.length ? (
        <EmptyState icon={BellRing} title={debounced ? 'No one matches' : 'No sign-ups yet'}>
          {debounced ? 'Try another name, number, course or school.' : 'Sign-ups from the coming-soon page appear here.'}
        </EmptyState>
      ) : (
        <>
          <Card className="p-0">
            <ul className="divide-y divide-gray-100 dark:divide-border">
              {data.items.map((row: Loose) => (
                <li key={row.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-950 dark:text-foreground">
                      {row.firstName}{' '}
                      <a href={`https://wa.me/${row.whatsapp.replace('+', '')}`} target="_blank" rel="noopener noreferrer" className="font-normal tabular-nums text-brand hover:underline dark:text-accent2-300">
                        {row.whatsapp}
                      </a>
                    </p>
                    <p className="truncate text-[13px] text-gray-600 dark:text-muted-foreground">
                      {row.course} · {row.school}
                    </p>
                    <p className="text-xs text-gray-500">Signed up {formatDate(row.createdAt)}</p>
                  </div>
                  <Button
                    variant="smallDanger"
                    loading={remove.isPending && remove.variables === row.id}
                    onClick={() => {
                      if (window.confirm(`Remove ${row.firstName} (${row.whatsapp}) from the list?`)) remove.mutate(row.id);
                    }}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
          <Pager page={page} total={data.total} pageSize={50} onChange={setPage} />
        </>
      )}
    </div>
  );
}

function TopList({ title, rows }: { title: string; rows: Array<{ name: string; count: number }> }) {
  return (
    <Card>
      <SectionTitle title={title} />
      <ol className="space-y-1.5">
        {rows.map((row) => (
          <li key={row.name} className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-gray-800 dark:text-foreground">{row.name}</span>
            <span className="font-display font-semibold tabular-nums text-gray-950 dark:text-foreground">{row.count}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
