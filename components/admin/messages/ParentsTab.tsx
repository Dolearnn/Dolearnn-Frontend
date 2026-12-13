'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { sheetContent } from '@/components/quiz/pills';
import { alertKeys } from '@/lib/api/alerts';
import { listParentReports, markParentReportSent, parentReportKeys, type ParentReportList, type ParentReportRow } from '@/lib/api/parent-report';
import { cn } from '@/lib/utils';
import { card, lagosTime } from './parts';

const students = (count: number) => `${count} ${count === 1 ? 'student' : 'students'}`;

const sunday = (day: string) =>
  new Date(`${day}T12:00:00+01:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });

/** The Sunday reports to parents: written by the server, sent by an admin with one tap each. */
export default function ParentsTab() {
  const [reading, setReading] = useState<ParentReportRow | null>(null);
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: parentReportKeys.admin, queryFn: listParentReports, staleTime: 30_000 });
  const sent = useMutation({
    mutationFn: markParentReportSent,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: parentReportKeys.admin }),
        queryClient.invalidateQueries({ queryKey: alertKeys.list }),
      ]),
  });

  if (query.isLoading) return <Skeleton className="h-72 rounded-3xl" />;
  if (!query.data) {
    return <p className={cn(card, 'p-5 text-sm text-red-700 dark:text-red-300')}>The reports could not load. Refresh to try again.</p>;
  }
  const { reports, weekEnd, quietNow } = query.data;
  const waiting = reports.filter((row) => row.whatsappUrl && !row.whatsappAt).length;

  return (
    <div className="space-y-4">
      {weekEnd && (
        <section className={cn(card, 'overflow-hidden')} aria-labelledby="parents-title">
          <div className="p-4 sm:px-6">
            <h2 id="parents-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
              {sunday(weekEnd)}
            </h2>
            <p className="mt-0.5 text-sm leading-5 text-gray-600 dark:text-muted-foreground" role="status">
              {waiting > 0
                ? `${waiting} still to send. Tap WhatsApp, then press send there.`
                : `All done. ${reports.filter((row) => row.opened).length} of ${reports.filter((row) => row.whatsappAt).length} opened so far.`}
            </p>
            {waiting > 0 && quietNow && (
              <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm leading-5 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                It is between 9 pm and 7 am in Lagos. Better to send these in the morning.
              </p>
            )}
          </div>
          <ul className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border">
            {reports.map((row) => (
              <li key={row.id} className="flex items-center gap-3 px-4 py-3 sm:px-6">
                <button
                  type="button"
                  onClick={() => setReading(row)}
                  className="min-h-[44px] min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="block truncate text-sm font-semibold text-gray-950 dark:text-foreground">{row.name}</span>
                  <span className="block text-sm text-gray-600 dark:text-muted-foreground">{statusLine(row)}</span>
                </button>
                {row.whatsappUrl && (
                  <Button asChild variant={row.whatsappAt ? 'ghost' : 'outline'} className="h-11 shrink-0 rounded-2xl px-4">
                    <a href={row.whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={() => sent.mutate(row.id)}>
                      {row.whatsappAt ? 'Open again' : 'WhatsApp'}
                      <span className="sr-only"> {row.name}&apos;s report</span>
                    </a>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <NextSunday data={query.data} />
      {reading && (
        <Dialog open onOpenChange={(open) => !open && setReading(null)}>
          <DialogContent className={cn('max-h-[85vh] max-w-lg overflow-y-auto', sheetContent)}>
            <DialogHeader>
              <DialogTitle>{reading.name}</DialogTitle>
              <DialogDescription>{reading.parentName ? `To ${reading.parentName}` : 'To their parent'}</DialogDescription>
            </DialogHeader>
            <p className="min-w-0 whitespace-pre-wrap break-words rounded-2xl bg-[#e7fbe9] p-4 text-sm leading-6 text-gray-900 dark:bg-emerald-500/10 dark:text-foreground">
              {reading.text.replace(/\*/g, '')}
            </p>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function statusLine(row: ParentReportRow) {
  if (row.opened && row.whatsappAt) return 'Parent opened it';
  if (row.whatsappAt) return `Sent ${lagosTime(row.whatsappAt)}`;
  if (row.stopped) return 'Reports stopped';
  return row.whatsappUrl ? 'Not sent yet' : 'No parent number';
}

/** What happens next Sunday, and who is missing out. */
function NextSunday({ data: { on, next } }: { data: ParentReportList }) {
  return (
    <section className={cn(card, 'p-4 sm:px-6')} aria-labelledby="next-sunday-title">
      <h2 id="next-sunday-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
        {on ? 'Next: Sunday, 6 pm' : 'Parent reports are off'}
      </h2>
      <p className="mt-0.5 text-sm leading-6 text-gray-600 dark:text-muted-foreground">
        {!on
          ? 'Nothing is written on Sundays. Turn them on under Automatic.'
          : next.ready > 0
            ? `A report is written for ${students(next.ready)} on Pro. You get a note in the bell when they are ready to send.`
            : 'No Pro student has a parent’s number yet, so nothing will be written.'}
        {on && next.noNumber > 0 && ` ${students(next.noNumber)} on Pro ${next.noNumber === 1 ? 'has' : 'have'} no parent’s number: they can add it on their Progress page.`}
        {on && next.stopped > 0 && ` Stopped for ${next.stopped}.`}
      </p>
    </section>
  );
}
