'use client';

import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  type AdminPlanFilters,
  type AdminPlanPurchase,
  type AdminSubscription,
  type CheckoutLead,
  type Department,
  type PlanProduct,
  type SubscriptionStatus,
} from '@/lib/api/billing';
import { naira } from '@/lib/money';
import { PRICING } from '@/lib/pricing';
import { cn } from '@/lib/utils';

const numberFormat = new Intl.NumberFormat();

function shortDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

const DEPARTMENTS: Department[] = ['SCIENCE', 'ARTS', 'COMMERCIAL'];
const PRODUCTS: PlanProduct[] = ['PRO_MONTH', 'PRO_3M', 'EXAM_PASS'];

const STATUS_LABELS: Record<SubscriptionStatus, string> = {
  NONE: 'No plan',
  ACTIVE: 'Active',
  GRACE: 'Grace',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
};

const STATUS_STYLES: Record<SubscriptionStatus, string> = {
  NONE: 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-muted-foreground',
  ACTIVE: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  GRACE: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  EXPIRED: 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-muted-foreground',
  CANCELLED: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
};

const selectClass =
  'h-11 w-full rounded-2xl border border-gray-200 bg-white px-3 text-sm font-medium text-gray-900 dark:border-border dark:bg-card dark:text-foreground';

/** Pro payments and subscriptions, filtered by plan and department, with manual payments and refunds. */
export default function PlanSalesCard() {
  const [recording, setRecording] = useState(false);
  const [refunding, setRefunding] = useState<AdminPlanPurchase | null>(null);
  const [view, setView] = useState<'payments' | 'subscriptions'>('payments');
  const [filters, setFilters] = useState<AdminPlanFilters>({});
  const query = useQuery({
    queryKey: billingKeys.adminReport(filters),
    queryFn: () => getAdminPlanPurchases(filters),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
  const figures = query.data?.figures;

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

      <div className="mt-5 grid grid-cols-2 gap-3 sm:max-w-md">
        <label className="space-y-1 text-xs font-medium text-gray-500 dark:text-muted-foreground">
          Plan
          <select
            className={selectClass}
            value={filters.product ?? ''}
            onChange={(event) => setFilters((current) => ({ ...current, product: (event.target.value || undefined) as PlanProduct | undefined }))}
          >
            <option value="">All plans</option>
            {PRODUCTS.map((product) => (
              <option key={product} value={product}>
                {PRODUCT_NAMES[product]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium text-gray-500 dark:text-muted-foreground">
          Department
          <select
            className={selectClass}
            value={filters.department ?? ''}
            onChange={(event) =>
              setFilters((current) => ({ ...current, department: (event.target.value || undefined) as Department | undefined }))
            }
          >
            <option value="">All departments</option>
            {DEPARTMENTS.map((department) => (
              <option key={department} value={department}>
                {DEPARTMENT_NAMES[department]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {query.isLoading ? (
        <Skeleton className="mt-5 h-40 w-full rounded-2xl" />
      ) : query.isError || !query.data || !figures ? (
        <p className="mt-5 text-sm text-red-600">Plan sales could not load. Refresh to try again.</p>
      ) : (
        <div className={cn(query.isFetching && 'opacity-60 transition-opacity')}>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Figure label="Revenue this month" value={naira(figures.revenueThisMonth)} note="After refunds" />
            <Figure label="Active Pro" value={numberFormat.format(figures.activePro)} note="Including grace days" />
            <Figure label="Renewals due" value={numberFormat.format(figures.renewalsDue)} note={`Ending in ${figures.renewalsDueDays} days`} />
            <Figure
              label="Failed"
              value={numberFormat.format(figures.failed)}
              note={`Last ${figures.failedWithinDays} days`}
              warn={figures.failed > 0}
            />
          </dl>

          <div className="mt-5 grid grid-cols-2 gap-1 rounded-2xl bg-gray-100 p-1 dark:bg-white/5 sm:max-w-xs" role="tablist" aria-label="Show">
            {(
              [
                ['payments', `Payments (${query.data.purchases.length})`],
                ['subscriptions', `Subscriptions (${query.data.subscriptions.length})`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={view === value}
                onClick={() => setView(value)}
                className={cn(
                  'min-h-11 rounded-xl text-sm font-semibold transition-colors',
                  view === value ? 'bg-white text-gray-950 shadow-sm dark:bg-card dark:text-foreground' : 'text-gray-600 dark:text-muted-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {view === 'payments' ? (
            <Payments purchases={query.data.purchases} onRefund={setRefunding} />
          ) : (
            <Subscriptions rows={query.data.subscriptions} />
          )}
        </div>
      )}

      {query.data && query.data.leads.length > 0 && <Leads leads={query.data.leads} />}

      {recording && <RecordPlanDialog onClose={() => setRecording(false)} />}
      {refunding && <RefundDialog purchase={refunding} onClose={() => setRefunding(null)} />}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-4 rounded-2xl bg-gray-50 px-4 py-3 text-sm text-gray-600 dark:bg-white/5 dark:text-muted-foreground">{children}</p>
  );
}

function Payments({ purchases, onRefund }: { purchases: AdminPlanPurchase[]; onRefund: (purchase: AdminPlanPurchase) => void }) {
  if (purchases.length === 0) return <Empty>No plan payments match these filters.</Empty>;
  return (
    <ul className="mt-3 divide-y divide-gray-100 dark:divide-white/10">
      {purchases.map((purchase) => (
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
              ) : purchase.status === 'FAILED' ? (
                <>
                  <span className="font-semibold text-red-700 dark:text-red-300">Failed</span> · {PRODUCT_NAMES[purchase.product]}
                  {purchase.learner.department ? ` · ${DEPARTMENT_NAMES[purchase.learner.department]}` : ''} · Paystack
                  {purchase.channel ? `, ${purchase.channel.replace('_', ' ')}` : ''} · {shortDate(purchase.createdAt)} · ref {purchase.reference}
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
                onClick={() => onRefund(purchase)}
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
              (purchase.refundedAt || purchase.status === 'FAILED') && 'text-gray-400 line-through decoration-1 dark:text-muted-foreground',
            )}
          >
            {purchase.amount < 0 ? `−${naira(-purchase.amount)}` : naira(purchase.amount)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Who has Pro, until when, and who has just dropped off: the renewal list. */
function Subscriptions({ rows }: { rows: AdminSubscription[] }) {
  if (rows.length === 0) return <Empty>No learners on Pro, or recently off it, match these filters.</Empty>;
  return (
    <ul className="mt-3 divide-y divide-gray-100 dark:divide-white/10">
      {rows.map((row) => {
        const live = row.status === 'ACTIVE' || row.status === 'GRACE';
        return (
          <li key={row.userId} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-foreground">
                <span className="truncate">{row.name}</span>
                <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold', STATUS_STYLES[row.status])}>
                  {STATUS_LABELS[row.status]}
                </span>
              </p>
              <p className="text-xs leading-5 text-gray-500 dark:text-muted-foreground">
                {[
                  row.product ? PRODUCT_NAMES[row.product] : null,
                  row.department ? DEPARTMENT_NAMES[row.department] : null,
                  row.status === 'GRACE' && row.graceUntil
                    ? `ended ${shortDate(row.proUntil)}, grace to ${shortDate(row.graceUntil)}`
                    : live
                      ? `ends ${shortDate(row.proUntil)}`
                      : row.proUntil
                        ? `ended ${shortDate(row.proUntil)}`
                        : null,
                  row.payments > 1 ? `${row.payments} payments` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            {row.whatsapp && (
              <a
                href={`https://wa.me/${row.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                  `Hi ${row.name.split(' ')[0]}, this is DoLearnn. ${
                    live ? `Your Pro plan ends on ${shortDate(row.proUntil)}.` : 'Your Pro plan has ended.'
                  } Would you like to renew?`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 shrink-0 items-center rounded-2xl border border-gray-200 px-3 text-sm font-semibold text-gray-900 hover:bg-gray-50 dark:border-border dark:text-foreground dark:hover:bg-white/5"
              >
                WhatsApp<span className="sr-only"> {row.name}</span>
              </a>
            )}
          </li>
        );
      })}
    </ul>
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

function Figure({ label, value, note, warn }: { label: string; value: string; note: string; warn?: boolean }) {
  return (
    <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/5">
      <dt className="text-xs font-medium text-gray-600 dark:text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          'mt-0.5 font-display text-xl font-bold tabular-nums',
          warn ? 'text-red-700 dark:text-red-300' : 'text-gray-950 dark:text-foreground',
        )}
      >
        {value}
      </dd>
      <dd className="text-[11px] text-gray-500 dark:text-muted-foreground">{note}</dd>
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
      <DialogContent className={cn('max-h-[90dvh] max-w-md', sheetContent)}>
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
            <Button type="button" variant="outline" onClick={onClose} className="h-12 rounded-2xl px-6">
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={refund.isPending || reason.trim().length < 3} className="h-12 rounded-2xl px-6">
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
      <DialogContent className={cn('max-h-[90dvh] max-w-md', sheetContent)}>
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
            <Button type="button" variant="outline" onClick={onClose} className="h-12 rounded-2xl px-6">
              Cancel
            </Button>
            <Button type="submit" disabled={record.isPending || !email || !amountValid || bankReference.trim().length < 4} className="h-12 rounded-2xl px-6">
              {record.isPending ? 'Recording…' : 'Record and switch Pro on'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
