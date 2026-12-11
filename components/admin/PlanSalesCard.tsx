'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Crown, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { sheetContent } from '@/components/quiz/pills';
import { useToast } from '@/hooks/use-toast';
import {
  billingKeys,
  DEPARTMENT_NAMES,
  getAdminPlanPurchases,
  PRODUCT_NAMES,
  recordOfflinePlanPurchase,
  refundPlanPurchase,
  type AdminPlanPurchase,
  type CheckoutLead,
  type PlanProduct,
} from '@/lib/api/billing';
import { naira } from '@/lib/money';
import { PRICING } from '@/lib/pricing';
import { cn } from '@/lib/utils';

const numberFormat = new Intl.NumberFormat();

function shortDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

/** Pro sales, a way to record a bank transfer or centre sale, and refunds. */
export default function PlanSalesCard() {
  const [recording, setRecording] = useState(false);
  const [refunding, setRefunding] = useState<AdminPlanPurchase | null>(null);
  const query = useQuery({ queryKey: billingKeys.adminPurchases, queryFn: getAdminPlanPurchases, staleTime: 30_000 });
  const totals = query.data?.totals ?? [];
  const totalAmount = totals.reduce((sum, row) => sum + row.amount, 0);
  const count = (product: PlanProduct) => totals.find((row) => row.product === product)?.count ?? 0;
  // 90-day sales include Exam Season Passes sold before they were retired.
  const longPlans = count('PRO_3M') + count('EXAM_PASS');
  const months = count('PRO_MONTH');

  return (
    <section
      aria-labelledby="plan-sales-heading"
      className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="plan-sales-heading" className="flex items-center gap-2 font-display text-lg font-bold text-gray-950 dark:text-foreground">
            <Crown className="h-5 w-5 text-accent2-600" aria-hidden /> Pro plans
          </h2>
          <p className="mt-0.5 text-sm text-gray-500 dark:text-muted-foreground">
            Paystack payments appear here on their own. Record bank transfers and lesson-centre sales yourself.
          </p>
        </div>
        <Button type="button" onClick={() => setRecording(true)} className="h-11 shrink-0 rounded-2xl">
          <Plus className="mr-1.5 h-4 w-4" /> Record a payment
        </Button>
      </div>

      {query.isLoading ? (
        <Skeleton className="mt-5 h-40 w-full rounded-2xl" />
      ) : query.isError || !query.data ? (
        <p className="mt-5 text-sm text-red-600">Plan sales could not load. Refresh to try again.</p>
      ) : (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Figure label="Plan revenue, after refunds" value={naira(totalAmount)} />
            <Figure label="90-day plans sold" value={numberFormat.format(longPlans)} />
            <Figure label="30-day plans sold" value={numberFormat.format(months)} />
            <Figure label="Learners on Pro now" value={numberFormat.format(query.data.activeProLearners)} />
          </dl>

          {query.data.purchases.length === 0 ? (
            <p className="mt-5 rounded-2xl bg-gray-50 px-4 py-3 text-sm text-gray-600 dark:bg-white/5 dark:text-muted-foreground">
              No plan payments yet.
            </p>
          ) : (
            <ul className="mt-5 divide-y divide-gray-100 dark:divide-white/10">
              {query.data.purchases.map((purchase) => (
                <li key={purchase.id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900 dark:text-foreground">
                      {purchase.learner.name}{' '}
                      <span className="font-normal text-gray-500 dark:text-muted-foreground">{purchase.learner.email}</span>
                    </p>
                    <p className="text-xs leading-5 text-gray-500 dark:text-muted-foreground">
                      {purchase.status === 'REVERSAL' ? (
                        <>
                          Refund of {PRODUCT_NAMES[purchase.product]} · {shortDate(purchase.paidAt)}
                          {purchase.recordedBy ? ` · recorded by ${purchase.recordedBy}` : ''}
                          {purchase.note ? ` · ${purchase.note}` : ''}
                        </>
                      ) : (
                        <>
                          {PRODUCT_NAMES[purchase.product]}
                          {purchase.learner.department ? ` · ${DEPARTMENT_NAMES[purchase.learner.department]}` : ''} ·{' '}
                          {purchase.gateway === 'PAYSTACK'
                            ? `Paystack${purchase.channel ? `, ${purchase.channel.replace('_', ' ')}` : ''}`
                            : `Recorded by ${purchase.recordedBy ?? 'admin'}${purchase.bankReference ? `, bank ref ${purchase.bankReference}` : ''}`}{' '}
                          · {shortDate(purchase.paidAt)} ·{' '}
                          {purchase.refundedAt ? `Refunded ${shortDate(purchase.refundedAt)}` : `Pro to ${shortDate(purchase.endsAt)}`}
                          {purchase.note ? ` · ${purchase.note}` : ''}
                        </>
                      )}
                    </p>
                    {purchase.status === 'PAID' && !purchase.refundedAt && purchase.amount > 0 && (
                      <button
                        type="button"
                        onClick={() => setRefunding(purchase)}
                        className="-ml-2 mt-0.5 min-h-9 rounded-full px-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-500/10"
                      >
                        Record a refund
                      </button>
                    )}
                  </div>
                  <span
                    className={cn(
                      'shrink-0 font-display text-sm font-bold tabular-nums',
                      purchase.amount < 0 ? 'text-red-700 dark:text-red-300' : 'text-gray-950 dark:text-foreground',
                      purchase.refundedAt && 'line-through decoration-1',
                    )}
                  >
                    {purchase.amount < 0 ? `−${naira(-purchase.amount)}` : naira(purchase.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {query.data && query.data.leads.length > 0 && <Leads leads={query.data.leads} />}

      {recording && <RecordPlanDialog onClose={() => setRecording(false)} />}
      {refunding && <RefundDialog purchase={refunding} onClose={() => setRefunding(null)} />}
    </section>
  );
}

/** Learners who filled in their details to pay but are not on Pro: follow up on WhatsApp. */
function Leads({ leads }: { leads: CheckoutLead[] }) {
  return (
    <div className="mt-6 border-t border-gray-100 pt-5 dark:border-white/10">
      <h3 className="font-display text-base font-bold text-gray-950 dark:text-foreground">Started to pay, not on Pro</h3>
      <p className="mt-0.5 text-sm text-gray-500 dark:text-muted-foreground">
        They filled in their details in the last 30 days but have no active plan. A WhatsApp message often finishes the sale.
      </p>
      <ul className="mt-3 divide-y divide-gray-100 dark:divide-white/10">
        {leads.map((lead) => (
          <li key={lead.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-900 dark:text-foreground">{lead.name}</p>
              <p className="text-xs leading-5 text-gray-500 dark:text-muted-foreground">
                {[
                  lead.department ? DEPARTMENT_NAMES[lead.department] : null,
                  lead.checkoutPlan ? `wanted ${PRODUCT_NAMES[lead.checkoutPlan]}` : null,
                  lead.state,
                  shortDate(lead.checkoutDetailsAt),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            {lead.whatsapp && (
              <a
                href={`https://wa.me/${lead.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                  `Hi ${lead.name.split(' ')[0]}, this is DoLearnn. You started to get Pro but did not finish. Can we help with the payment?`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 shrink-0 items-center rounded-2xl border border-gray-200 px-3 text-sm font-semibold text-gray-900 hover:bg-gray-50 dark:border-border dark:text-foreground dark:hover:bg-white/5"
              >
                WhatsApp<span className="sr-only"> {lead.name}</span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/5">
      <dt className="text-xs text-gray-500 dark:text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-display text-xl font-bold tabular-nums text-gray-950 dark:text-foreground">{value}</dd>
    </div>
  );
}

function defaultAmount(product: PlanProduct) {
  return product === 'PRO_3M' ? PRICING.pro3m : PRICING.proMonth;
}

/** Records a refund. The money itself is sent back through the bank or Paystack. */
function RefundDialog({ purchase, onClose }: { purchase: AdminPlanPurchase; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [reason, setReason] = useState('');
  const refund = useMutation({
    mutationFn: () => refundPlanPurchase(purchase.id, reason.trim()),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: billingKeys.adminPurchases });
      toast({ title: 'Refund recorded', description: `${purchase.learner.name} is back on the free plan for this payment.` });
      onClose();
    },
    onError: (error) => {
      toast({
        title: 'Could not record the refund',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('max-w-md', sheetContent)}>
        <DialogHeader>
          <DialogTitle>Record a refund of {naira(purchase.amount)}</DialogTitle>
          <DialogDescription>
            For {purchase.learner.name}. This only records it: send the money back through the bank or Paystack yourself. The
            payment stays in the list, a matching minus entry is added, and the Pro time from this payment ends now. It cannot
            be undone.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            refund.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="refund-reason">Why is it being refunded?</Label>
            <Input
              id="refund-reason"
              required
              minLength={3}
              maxLength={300}
              placeholder="e.g. Paid twice by mistake"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="h-12 rounded-2xl"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onClose} className="h-12 rounded-2xl">
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={refund.isPending || reason.trim().length < 3} className="h-12 rounded-2xl">
              {refund.isPending ? 'Recording…' : 'Record refund'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RecordPlanDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [product, setProduct] = useState<PlanProduct>('PRO_MONTH');
  const [amount, setAmount] = useState(String(defaultAmount('PRO_MONTH')));
  const [bankReference, setBankReference] = useState('');
  const [note, setNote] = useState('');

  const record = useMutation({
    mutationFn: () =>
      recordOfflinePlanPurchase({ email, product, bankReference: bankReference.trim(), amount: Number(amount), note: note.trim() || undefined }),
    onSuccess: (purchase) => {
      void queryClient.invalidateQueries({ queryKey: billingKeys.adminPurchases });
      toast({
        title: 'Pro is on',
        description: `${PRODUCT_NAMES[purchase.product]} recorded. Pro runs to ${shortDate(purchase.endsAt)}.`,
      });
      onClose();
    },
    onError: (error) => {
      toast({
        title: 'Could not record the payment',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  const amountValid = /^\d+$/.test(amount);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('max-w-md', sheetContent)}>
        <DialogHeader>
          <DialogTitle>Record a plan payment</DialogTitle>
          <DialogDescription>
            For a bank transfer you have seen arrive, or a plan sold by a lesson centre. Pro switches on straight away for the
            learner with this email. Each bank reference can only be recorded once.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            record.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="plan-email">Learner&apos;s account email</Label>
            <Input
              id="plan-email"
              type="email"
              required
              autoComplete="off"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-12 rounded-2xl"
            />
          </div>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-gray-900 dark:text-foreground">Plan</legend>
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-gray-100 p-1 dark:bg-white/5" role="radiogroup" aria-label="Plan">
              {(['PRO_MONTH', 'PRO_3M'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={product === value}
                  onClick={() => {
                    setProduct(value);
                    setAmount(String(defaultAmount(value)));
                  }}
                  className={cn(
                    'min-h-11 rounded-xl text-sm font-semibold transition-colors',
                    product === value ? 'bg-white text-gray-950 shadow-sm dark:bg-card dark:text-foreground' : 'text-gray-600 dark:text-muted-foreground',
                  )}
                >
                  {PRODUCT_NAMES[value]}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="plan-amount">Amount paid (₦)</Label>
            <Input
              id="plan-amount"
              inputMode="numeric"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, ''))}
              className="h-12 rounded-2xl tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="plan-bank-ref">Bank reference</Label>
            <Input
              id="plan-bank-ref"
              required
              minLength={4}
              maxLength={60}
              autoComplete="off"
              placeholder="The reference on the transfer or receipt"
              value={bankReference}
              onChange={(event) => setBankReference(event.target.value)}
              className="h-12 rounded-2xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="plan-note">Note (optional)</Label>
            <Input
              id="plan-note"
              placeholder="e.g. Transfer seen 3 Dec, or the centre's name"
              maxLength={300}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className="h-12 rounded-2xl"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onClose} className="h-12 rounded-2xl">
              Cancel
            </Button>
            <Button type="submit" disabled={record.isPending || !email || !amountValid || bankReference.trim().length < 4} className="h-12 rounded-2xl">
              {record.isPending ? 'Recording…' : 'Record and switch Pro on'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
