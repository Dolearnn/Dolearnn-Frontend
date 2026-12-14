'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { CopyButton, errorText, LoadError, shortDate } from '@/components/admin/growth/parts';
import { sheetContent } from '@/components/quiz/pills';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { cancelUnusedCodes, getCodeBatch, growthKeys, shownCode, type CodeBatchDetail } from '@/lib/api/growth';
import { naira } from '@/lib/money';
import { cn } from '@/lib/utils';

type Code = CodeBatchDetail['codes'][number];

const statusOf = (code: Code) => (code.usedAt ? 'Used' : code.cancelledAt ? 'Cancelled' : 'Not used');

const howTo = (days: number, until: string) =>
  `Each code gives one student ${days} days of DoLearnn Pro. 1. Go to dolearnn.com and create a free account, or log in. 2. Open Plan from the menu and type the code under "Have a code from your school?". Use it by ${until}.`;

function downloadCsv(batch: CodeBatchDetail) {
  // A cell that starts with = + - or @ would run as a formula in Excel.
  const cell = (value: string) => `"${value.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [['Code', 'Sign-up link', 'Status', 'Student', 'Used on'], ...batch.codes.map((code) => [shownCode(code.code), `https://www.dolearnn.com/register?code=${shownCode(code.code)}`, statusOf(code), code.user?.name ?? '', code.usedAt ? shortDate(code.usedAt) : ''])];
  const url = URL.createObjectURL(new Blob(['\uFEFF', rows.map((row) => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `pro-codes-${batch.buyer.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function Batch({ batch }: { batch: CodeBatchDetail }) {
  const queryClient = useQueryClient();
  const [sure, setSure] = useState(false);
  const unused = batch.codes.filter((code) => !code.usedAt && !code.cancelledAt);
  const used = batch.codes.filter((code) => code.usedAt).length;
  const cancel = useMutation({
    mutationFn: () => cancelUnusedCodes(batch.id),
    onSuccess: (next) => {
      queryClient.setQueryData(growthKeys.batch(batch.id), next);
      void queryClient.invalidateQueries({ queryKey: growthKeys.codes, exact: true });
      setSure(false);
    },
  });

  return (
    <>
      <DialogHeader>
        <DialogTitle>{batch.buyer}</DialogTitle>
        <DialogDescription>
          {used} of {batch.codes.length} used. {batch.days} days each, {batch.amount > 0 ? `${naira(batch.amount)} paid` : 'free'}, to use by {shortDate(batch.expiresAt)}.
          {batch.bankReference ? ` Bank reference ${batch.bankReference}.` : ''}
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
        <CopyButton
          variant="default"
          className="h-12 min-w-0 rounded-2xl px-4"
          label={`Copy the ${unused.length} unused codes`}
          text={`DoLearnn Pro codes for ${batch.buyer}\n\n${howTo(batch.days, shortDate(batch.expiresAt))}\n\n${unused.map((code) => shownCode(code.code)).join('\n')}`}
        />
        <Button type="button" variant="outline" className="h-12 min-w-0 rounded-2xl px-4" onClick={() => downloadCsv(batch)}>
          <Download className="mr-2 h-4 w-4" aria-hidden /> Download for Excel
        </Button>
      </div>
      <ul className="max-h-[45dvh] min-w-0 divide-y divide-gray-100 overflow-y-auto rounded-2xl border border-gray-200/80 px-3 dark:divide-border dark:border-border">
        {batch.codes.map((code) => (
          <li key={code.id} className="flex min-h-[44px] items-center justify-between gap-3 py-1.5 text-sm">
            <span className={cn('font-mono text-[15px] font-semibold tracking-wide', code.cancelledAt ? 'text-gray-500 line-through' : 'text-gray-950 dark:text-foreground')}>
              {shownCode(code.code)}
            </span>
            <span className="min-w-0 truncate text-right text-gray-600 dark:text-muted-foreground">
              {code.user && code.usedAt ? (
                <>
                  <Link href={`/admin/students/${code.user.id}`} className="font-medium text-brand hover:underline dark:text-accent2-400">
                    {code.user.name}
                  </Link>
                  , {shortDate(code.usedAt)}
                </>
              ) : (
                statusOf(code)
              )}
            </span>
          </li>
        ))}
      </ul>
      {unused.length > 0 &&
        (sure ? (
          <div className="rounded-2xl bg-red-50 p-4 text-sm leading-6 text-red-900 dark:bg-red-500/10 dark:text-red-200">
            <p>The {unused.length} unused codes will stop working. This cannot be undone. Students who used a code keep their Pro.</p>
            <div className="mt-3 flex gap-2">
              <Button type="button" variant="destructive" className="h-11 rounded-2xl" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
                Cancel {unused.length} codes
              </Button>
              <Button type="button" variant="ghost" className="h-11 rounded-2xl" onClick={() => setSure(false)}>
                Keep them
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setSure(true)}
            className="min-h-[44px] justify-self-start rounded-full text-sm font-semibold text-red-700 hover:underline dark:text-red-300"
          >
            Cancel the unused codes
          </button>
        ))}
      {cancel.isError && (
        <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
          {errorText(cancel.error)}
        </p>
      )}
    </>
  );
}

/** One sale: every code, who used it, and the list to send to the school. */
export default function CodeBatchSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const query = useQuery({ queryKey: growthKeys.batch(id ?? ''), queryFn: () => getCodeBatch(id!), enabled: Boolean(id) });
  return (
    <Dialog open={Boolean(id)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn(sheetContent, 'grid-cols-[minmax(0,1fr)] sm:max-h-[90dvh] sm:max-w-lg')}>
        {query.data ? (
          <Batch key={query.data.id} batch={query.data} />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Pro codes</DialogTitle>
              <DialogDescription className="sr-only">The codes in this sale</DialogDescription>
            </DialogHeader>
            {query.isError ? <LoadError what="The codes" onRetry={() => void query.refetch()} /> : <Skeleton className="h-72 rounded-2xl" />}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
