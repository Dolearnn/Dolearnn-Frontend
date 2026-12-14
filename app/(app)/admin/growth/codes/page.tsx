'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Plus, Ticket } from 'lucide-react';
import CodeBatchSheet from '@/components/admin/growth/CodeBatchSheet';
import { card, DateField, errorText, Field, LoadError, shortDate } from '@/components/admin/growth/parts';
import { toLagosInput } from '@/components/mock/time';
import PageHeader from '@/components/dashboard/PageHeader';
import { sheetContent, stickyFooter } from '@/components/quiz/pills';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { createCodeBatch, growthKeys, listCodeBatches, MAX_CODES, type CodeBatchDetail } from '@/lib/api/growth';
import { naira } from '@/lib/money';
import { PRICING } from '@/lib/pricing';
import { cn } from '@/lib/utils';

const DAY_MS = 24 * 60 * 60 * 1000;
const USE_WITHIN_DAYS = 60;

function SellCodes({ open, onClose, onMade }: { open: boolean; onClose: () => void; onMade: (batch: CodeBatchDetail) => void }) {
  const queryClient = useQueryClient();
  const [buyer, setBuyer] = useState('');
  const [count, setCount] = useState('50');
  const [days, setDays] = useState('30');
  const [amount, setAmount] = useState('');
  const [bankReference, setBankReference] = useState('');
  const [lastDay, setLastDay] = useState(() => toLagosInput(Date.now() + USE_WITHIN_DAYS * DAY_MS).slice(0, 10));
  const paid = Number(amount || 0);
  const each = Number(count) > 0 ? Math.round(paid / Number(count)) : 0;
  const usual = Math.round((PRICING.proMonth / PRICING.proMonthDays) * Number(days || 0));

  const create = useMutation({
    mutationFn: () =>
      createCodeBatch({
        buyer: buyer.trim(),
        count: Number(count),
        days: Number(days),
        amount: paid,
        ...(bankReference.trim() ? { bankReference: bankReference.trim() } : {}),
        // To the end of the day, in Nigeria.
        expiresAt: new Date(`${lastDay}T23:59:59+01:00`).toISOString(),
      }),
    onSuccess: (batch) => {
      void queryClient.invalidateQueries({ queryKey: growthKeys.codes });
      setBuyer('');
      setAmount('');
      setBankReference('');
      onMade(batch);
    },
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={cn(sheetContent, 'grid-cols-[minmax(0,1fr)] sm:max-h-[90dvh] sm:max-w-md')}>
        <DialogHeader>
          <DialogTitle>New Pro codes</DialogTitle>
          <DialogDescription>Record the sale and get one code for each student.</DialogDescription>
        </DialogHeader>
        <form
          className="min-w-0 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate();
          }}
        >
          <Field label="School or lesson centre">
            <Input required minLength={3} maxLength={120} className="h-12 rounded-xl" value={buyer} onChange={(event) => setBuyer(event.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="How many codes">
              <Input required type="number" inputMode="numeric" min={1} max={MAX_CODES} className="h-12 rounded-xl" value={count} onChange={(event) => setCount(event.target.value)} />
            </Field>
            <Field label="Days of Pro each">
              <Input required type="number" inputMode="numeric" min={1} max={365} className="h-12 rounded-xl" value={days} onChange={(event) => setDays(event.target.value)} />
            </Field>
          </div>
          <Field
            label="Amount paid in all (₦)"
            hint={paid > 0 ? `${naira(each)} a student. One student alone pays about ${naira(usual)}.` : 'Leave empty if these are free.'}
          >
            <Input type="number" inputMode="numeric" min={0} className="h-12 rounded-xl" value={amount} onChange={(event) => setAmount(event.target.value)} />
          </Field>
          {paid > 0 && (
            <Field label="Bank reference" hint="From the bank alert. Each payment can be recorded once.">
              <Input required minLength={4} maxLength={60} className="h-12 rounded-xl" value={bankReference} onChange={(event) => setBankReference(event.target.value)} />
            </Field>
          )}
          <DateField label="Last day to use a code" type="date" value={lastDay} onChange={setLastDay} />
          {create.isError && (
            <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
              {errorText(create.error)}
            </p>
          )}
          <div className={stickyFooter}>
            <Button type="submit" className="h-12 w-full rounded-2xl text-[15px]" disabled={create.isPending}>
              {create.isPending ? 'Making the codes…' : `Make ${Number(count) || 0} codes`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminCodesPage() {
  const query = useQuery({ queryKey: growthKeys.codes, queryFn: listCodeBatches });
  const [adding, setAdding] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const batches = query.data ?? [];
  const sold = batches.reduce((sum, batch) => sum + batch.amount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pro codes"
        description="Codes sold together to a school or a lesson centre."
        action={
          <Button className="h-12 rounded-2xl px-5" onClick={() => setAdding(true)}>
            <Plus className="mr-2 h-4 w-4" aria-hidden /> New codes
          </Button>
        }
      />
      {query.isLoading ? (
        <Skeleton className="h-64 rounded-3xl" />
      ) : query.isError ? (
        <LoadError what="The codes" onRetry={() => void query.refetch()} />
      ) : batches.length === 0 ? (
        <section className={cn(card, 'py-10 text-center')}>
          <Ticket className="mx-auto h-8 w-8 text-gray-400" aria-hidden />
          <h2 className="mt-3 font-display text-lg font-bold text-gray-950 dark:text-foreground">No codes yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-gray-600 dark:text-muted-foreground">
            When a school pays, make its codes here and send them. Each student types one on their Plan page.
          </p>
        </section>
      ) : (
        <section className={card}>
          <p className="text-sm text-gray-600 dark:text-muted-foreground">
            <strong className="font-display text-2xl font-bold tabular-nums text-gray-950 dark:text-foreground">{naira(sold)}</strong> from code sales. This is not part of the
            revenue on Overview and Payments.
          </p>
          <ul className="mt-3 divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border">
            {batches.map((batch) => {
              const over = Date.parse(batch.expiresAt) <= Date.now();
              return (
                <li key={batch.id}>
                  <button
                    type="button"
                    onClick={() => setOpened(batch.id)}
                    className="flex w-full items-center gap-3 rounded-xl py-3.5 text-left hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-gray-950 dark:text-foreground">{batch.buyer}</span>
                      <span className="block text-sm text-gray-600 dark:text-muted-foreground">
                        {batch.days} days each · {batch.amount > 0 ? naira(batch.amount) : 'Free'} · {shortDate(batch.createdAt)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-sm">
                      <span className="block font-semibold tabular-nums text-gray-950 dark:text-foreground">
                        {batch.used} of {batch.codes} used
                      </span>
                      <span className="block text-gray-600 dark:text-muted-foreground">
                        {batch.cancelled > 0 ? `${batch.cancelled} cancelled` : over ? 'Ended' : `Until ${shortDate(batch.expiresAt)}`}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <SellCodes
        open={adding}
        onClose={() => setAdding(false)}
        onMade={(batch) => {
          setAdding(false);
          setOpened(batch.id);
        }}
      />
      <CodeBatchSheet id={opened} onClose={() => setOpened(null)} />
    </div>
  );
}
