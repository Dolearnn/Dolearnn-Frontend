'use client';

import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CalendarX2, Search } from 'lucide-react';
import { manage, type Loose } from '@/lib/api/admissions';
import { useCan } from '@/components/admissions/auth';
import { Pager, Toggle, statusTone, useAdmAction } from '@/components/admissions/ops-kit';
import { Button, Detail, EmptyState, ErrorState, Field, Input, LoadingCards, Notice, PageTitle, Select, Sheet, StatusPill, Textarea, cardClass } from '@/components/admissions/ui';
import { bookingStatusLabel, errorMessage, formatDateTime, label, paymentStatusLabel } from '@/lib/admissions';
import { naira } from '@/lib/money';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 30;

export default function ManageBookingsPage() {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => setPage(1), [debounced, status, paymentStatus]);

  const query = useQuery({
    queryKey: ['adm', 'manage', 'bookings', { debounced, status, paymentStatus, page }],
    queryFn: () => manage.bookings({ q: debounced, status, paymentStatus, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const open = query.data?.items.find((item) => item.id === openId) ?? null;

  return (
    <div>
      <PageTitle title="Bookings" description="Every consultation booking with its payments. Cancel, refund or record a manual refund here." />
      <div className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_200px_200px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" aria-hidden />
          <Input type="search" aria-label="Search bookings" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Reference, learner or consultant" className="pl-10" />
        </div>
        <Select aria-label="Booking status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(bookingStatusLabel).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </Select>
        <Select aria-label="Payment status" value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value)}>
          <option value="">All payments</option>
          {Object.entries(paymentStatusLabel).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </Select>
      </div>

      {query.isLoading ? (
        <LoadingCards count={4} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={CalendarX2} title="No bookings found">
          {debounced || status || paymentStatus ? 'Try other filters.' : 'Bookings appear here once learners book consultants.'}
        </EmptyState>
      ) : (
        <>
          <p className="mb-3 text-sm text-gray-600 dark:text-muted-foreground">
            <span className="font-semibold tabular-nums text-gray-900 dark:text-foreground">{query.data.total}</span> {query.data.total === 1 ? 'booking' : 'bookings'}
          </p>
          <ul className="grid gap-3">
            {query.data.items.map((booking) => (
              <li key={booking.id}>
                <button type="button" onClick={() => setOpenId(booking.id)} className={cn(cardClass, 'block w-full p-4 text-left transition hover:border-brand/40')}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-950 dark:text-foreground">
                        {booking.user?.name} with {booking.consultant?.displayName}
                      </p>
                      <p className="text-xs text-gray-500">
                        {booking.reference} · {booking.category?.name}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <StatusPill tone={statusTone(booking.status)}>{label(bookingStatusLabel, booking.status)}</StatusPill>
                      <StatusPill tone={statusTone(booking.paymentStatus)}>{label(paymentStatusLabel, booking.paymentStatus)}</StatusPill>
                    </div>
                  </div>
                  <p className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-gray-700 dark:text-foreground">
                    <span>{formatDateTime(booking.startsAt)}</span>
                    <span className="font-display font-semibold tabular-nums">{booking.price > 0 ? naira(booking.price) : 'Free'}</span>
                  </p>
                </button>
              </li>
            ))}
          </ul>
          <Pager page={page} total={query.data.total} pageSize={PAGE_SIZE} onChange={setPage} />
        </>
      )}
      {open && <BookingSheet booking={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function BookingSheet({ booking, onClose }: { booking: Loose; onClose: () => void }) {
  const canRefund = useCan('payments.refund');
  const [mode, setMode] = useState<'view' | 'cancel' | 'refund'>('view');
  const [reason, setReason] = useState('');
  const [refund, setRefund] = useState(true);
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentId, setPaymentId] = useState<string | null>(null);

  const cancel = useAdmAction(() => manage.cancelBooking(booking.id, reason.trim(), refund), 'Booking cancelled', () => setMode('view'));
  const doRefund = useAdmAction(
    () => manage.refund(paymentId!, note.trim(), amount ? Number(amount) : undefined),
    (result) => (result?.status === 'REFUNDED' ? 'Refunded through Paystack' : 'Refund recorded. Finish it in Paystack, then mark it refunded.'),
    () => setMode('view'),
  );
  const markDone = useAdmAction((id: string) => manage.markRefunded(id), 'Marked as refunded');
  const cancellable = booking.status === 'PENDING_PAYMENT' || booking.status === 'CONFIRMED';
  const payment = booking.payments?.find((item: Loose) => item.id === paymentId);

  return (
    <Sheet open onClose={onClose} title={`Booking ${booking.reference}`}>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          <StatusPill tone={statusTone(booking.status)}>{label(bookingStatusLabel, booking.status)}</StatusPill>
          <StatusPill tone={statusTone(booking.paymentStatus)}>{label(paymentStatusLabel, booking.paymentStatus)}</StatusPill>
        </div>
        <dl>
          <Detail term="Learner">
            {booking.user?.name}
            <span className="block text-xs font-normal text-gray-500">{booking.user?.email}</span>
          </Detail>
          <Detail term="Consultant">{booking.consultant?.displayName}</Detail>
          <Detail term="Topic">{booking.category?.name}</Detail>
          <Detail term="Time">{formatDateTime(booking.startsAt)}</Detail>
          <Detail term="Price">{booking.price > 0 ? naira(booking.price) : 'Free'}</Detail>
          <Detail term="Platform fee">{naira(booking.platformFee)}</Detail>
          <Detail term="Consultant earns">{naira(booking.consultantEarning)}</Detail>
          {booking.rescheduleCount > 0 && <Detail term="Rescheduled">{booking.rescheduleCount}×</Detail>}
          {booking.cancelledAt && (
            <Detail term="Cancelled">
              {formatDateTime(booking.cancelledAt)}
              {booking.cancelledBy ? ` by ${booking.cancelledBy.toLowerCase()}` : ''}
              {booking.cancelReason && <span className="block text-xs font-normal text-gray-500">{booking.cancelReason}</span>}
            </Detail>
          )}
        </dl>
        <div>
          <p className="text-sm font-semibold text-gray-900 dark:text-foreground">Learner&apos;s question</p>
          <p className="mt-1 whitespace-pre-line text-sm text-gray-700 dark:text-foreground">{booking.concern}</p>
        </div>
        {booking.review && (
          <p className="text-sm text-gray-700 dark:text-foreground">
            <span className="font-semibold">Review:</span> {booking.review.rating}/5{booking.review.comment ? `, “${booking.review.comment}”` : ''}
            {booking.review.hidden ? ' (hidden)' : ''}
          </p>
        )}

        <div>
          <p className="text-sm font-semibold text-gray-900 dark:text-foreground">Payments</p>
          {!booking.payments?.length ? (
            <p className="mt-1 text-sm text-gray-500">No payment attempts.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {booking.payments.map((item: Loose) => (
                <li key={item.id} className="rounded-xl border border-gray-100 p-3 text-sm dark:border-border">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display font-semibold tabular-nums">{naira(item.amount)}</span>
                    <StatusPill tone={statusTone(item.status)}>{label(paymentStatusLabel, item.status)}</StatusPill>
                  </div>
                  <p className="mt-1 break-all text-xs text-gray-500">
                    {item.reference} · {item.gateway}
                    {item.channel ? ` · ${item.channel}` : ''}
                    {item.paidAt ? ` · paid ${formatDateTime(item.paidAt)}` : ''}
                  </p>
                  {item.refundAmount !== null && (
                    <p className="mt-1 text-xs text-gray-700 dark:text-foreground">
                      Refund {naira(item.refundAmount)}
                      {item.refundedAt ? ` on ${formatDateTime(item.refundedAt)}` : ' waiting'}
                      {item.refundNote ? `: ${item.refundNote}` : ''}
                    </p>
                  )}
                  {canRefund && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {item.status === 'PAID' && (
                        <Button
                          variant="small"
                          onClick={() => {
                            setPaymentId(item.id);
                            setAmount('');
                            setNote('');
                            setMode('refund');
                          }}
                        >
                          Refund
                        </Button>
                      )}
                      {item.status === 'REFUND_PENDING' && (
                        <Button variant="small" loading={markDone.isPending} onClick={() => markDone.mutate(item.id)}>
                          Mark refunded
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {mode === 'view' && cancellable && (
          <Button variant="secondary" block onClick={() => setMode('cancel')}>
            Cancel this booking
          </Button>
        )}

        {mode === 'cancel' && (
          <form
            className="space-y-3 rounded-xl border border-red-200 p-3 dark:border-red-900"
            onSubmit={(event) => {
              event.preventDefault();
              cancel.mutate(undefined);
            }}
          >
            <Field label="Reason" htmlFor="cancel-reason" hint="Shared with the learner and the consultant. At least 5 characters.">
              <Textarea id="cancel-reason" value={reason} minLength={5} maxLength={500} required onChange={(event) => setReason(event.target.value)} />
            </Field>
            {booking.paymentStatus === 'PAID' && <Toggle checked={refund} onChange={setRefund} label="Refund the learner in full" />}
            <div className="grid gap-2 sm:grid-cols-2">
              <Button type="submit" variant="danger" loading={cancel.isPending} disabled={reason.trim().length < 5}>
                Cancel booking
              </Button>
              <Button variant="secondary" onClick={() => setMode('view')}>
                Keep it
              </Button>
            </div>
          </form>
        )}

        {mode === 'refund' && payment && (
          <form
            className="space-y-3 rounded-xl border border-gray-200 p-3 dark:border-border"
            onSubmit={(event) => {
              event.preventDefault();
              doRefund.mutate(undefined);
            }}
          >
            <Notice tone="info">With Paystack switched on, the refund is sent automatically. Otherwise it is recorded as waiting: pay it back yourself, then tap Mark refunded.</Notice>
            <Field label={`Amount (up to ${naira(payment.amount)})`} htmlFor="refund-amount" hint="Leave empty to refund the full amount.">
              <Input id="refund-amount" type="number" inputMode="numeric" min={1} max={payment.amount} value={amount} onChange={(event) => setAmount(event.target.value)} />
            </Field>
            <Field label="Note" htmlFor="refund-note" hint="Why you are refunding. At least 5 characters.">
              <Textarea id="refund-note" value={note} minLength={5} maxLength={500} required onChange={(event) => setNote(event.target.value)} />
            </Field>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button type="submit" loading={doRefund.isPending} disabled={note.trim().length < 5}>
                Refund {amount ? naira(Number(amount)) : naira(payment.amount)}
              </Button>
              <Button variant="secondary" onClick={() => setMode('view')}>
                Back
              </Button>
            </div>
          </form>
        )}
      </div>
    </Sheet>
  );
}
