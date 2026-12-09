'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, ExternalLink, Star, Video } from 'lucide-react';
import { cancelBooking, confirmBookingPayment, getConsultant, listMyBookings, payBooking, rescheduleBooking, reviewBooking, type Loose } from '@/lib/api/admissions';
import { SlotPicker } from '@/components/admissions/SlotPicker';
import { Button, ButtonLink, Card, EmptyState, ErrorState, Field, LoadingCards, Notice, PageTitle, Sheet, StatusPill, Textarea } from '@/components/admissions/ui';
import { bookingStatusLabel, errorMessage, formatDateTime, label, paymentStatusLabel } from '@/lib/admissions';
import { naira } from '@/lib/money';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const statusTone: Record<string, 'gray' | 'green' | 'amber' | 'red' | 'blue'> = {
  PENDING_PAYMENT: 'amber',
  CONFIRMED: 'green',
  COMPLETED: 'blue',
  CANCELLED: 'gray',
  EXPIRED: 'gray',
  NO_SHOW: 'red',
};

export default function ConsultationsPage() {
  return (
    <Suspense fallback={<LoadingCards count={2} />}>
      <Consultations />
    </Suspense>
  );
}

function Consultations() {
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const reference = params.get('reference') ?? params.get('trxref');
  const highlight = params.get('booking');
  const confirmedRef = useRef<string | null>(null);
  const bookings = useQuery({ queryKey: ['adm', 'bookings'], queryFn: listMyBookings });
  const confirm = useMutation({
    mutationFn: confirmBookingPayment,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['adm'] }),
  });

  // Back from Paystack: ask the server to check the payment once.
  useEffect(() => {
    if (!reference || confirmedRef.current === reference) return;
    confirmedRef.current = reference;
    confirm.mutate(reference);
  }, [reference, confirm]);

  const upcoming = (bookings.data ?? []).filter((booking) => ['PENDING_PAYMENT', 'CONFIRMED'].includes(booking.status));
  const past = (bookings.data ?? []).filter((booking) => !['PENDING_PAYMENT', 'CONFIRMED'].includes(booking.status));

  return (
    <div className="space-y-5">
      <PageTitle title="Consultations" description="Your bookings with admissions advisers." action={<ButtonLink href="/admissions/consult" variant="small">Book a session</ButtonLink>} />

      {reference && (
        <div>
          {confirm.isPending && <Notice tone="info">Checking your payment…</Notice>}
          {confirm.isSuccess && confirm.data?.status === 'CONFIRMED' && <Notice tone="success" title="Payment received">Your session is confirmed. We have sent you the details.</Notice>}
          {confirm.isSuccess && confirm.data?.status !== 'CONFIRMED' && (
            <Notice tone="warning" title="Payment not confirmed yet">
              {confirm.data?.paymentStatus === 'REFUND_PENDING' || confirm.data?.paymentStatus === 'REFUNDED'
                ? 'The time was no longer available when your payment arrived, so we are refunding you.'
                : 'Paystack has not confirmed this payment yet. If you were charged, it will update shortly; you do not need to pay again.'}
            </Notice>
          )}
          {confirm.isError && <Notice tone="danger">{errorMessage(confirm.error)}</Notice>}
          <button type="button" className="mt-1 min-h-[44px] text-sm font-semibold text-brand dark:text-accent2-300" onClick={() => router.replace('/admissions/dashboard/consultations')}>
            Dismiss
          </button>
        </div>
      )}

      {bookings.isLoading ? (
        <LoadingCards count={2} />
      ) : bookings.isError ? (
        <ErrorState message={errorMessage(bookings.error)} onRetry={() => bookings.refetch()} />
      ) : !bookings.data?.length ? (
        <EmptyState icon={CalendarClock} title="No consultations yet" action={<ButtonLink href="/admissions/consult" block>Find an adviser</ButtonLink>}>
          Book a one-to-one session for help choosing courses and institutions.
        </EmptyState>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-gray-950 dark:text-foreground">Upcoming</h2>
            {upcoming.length === 0 ? <p className="text-sm text-gray-500">Nothing upcoming.</p> : upcoming.map((booking) => <BookingCard key={booking.id} booking={booking} highlight={booking.id === highlight} />)}
          </section>
          {past.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-gray-950 dark:text-foreground">Past</h2>
              {past.map((booking) => (
                <BookingCard key={booking.id} booking={booking} highlight={booking.id === highlight} />
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function BookingCard({ booking, highlight }: { booking: Loose; highlight: boolean }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [sheet, setSheet] = useState<'cancel' | 'reschedule' | 'review' | null>(null);
  const policy = booking.policy ?? {};
  const onError = (error: unknown) => toast({ title: errorMessage(error), variant: 'destructive' });
  const pay = useMutation({
    mutationFn: () => payBooking(booking.id),
    onSuccess: (result) => {
      window.location.href = result.authorizationUrl;
    },
    onError,
  });

  return (
    <Card className={cn(highlight && 'ring-2 ring-accent2-400')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-base font-semibold text-gray-950 dark:text-foreground">{formatDateTime(booking.startsAt)}</p>
          <p className="text-sm text-gray-700 dark:text-foreground">
            <Link href={`/admissions/consult/${booking.consultant.id}`} className="hover:text-brand hover:underline">
              {booking.consultant.displayName}
            </Link>{' '}
            · {booking.category.name}
          </p>
          <p className="mt-0.5 text-xs text-gray-500">
            Ref {booking.reference} · {booking.price > 0 ? naira(booking.price) : 'Free'} · {label(paymentStatusLabel, booking.paymentStatus)}
          </p>
        </div>
        <StatusPill tone={statusTone[booking.status] ?? 'gray'}>{label(bookingStatusLabel, booking.status)}</StatusPill>
      </div>

      {booking.status === 'PENDING_PAYMENT' && booking.holdExpiresAt && (
        <Notice tone="warning" className="mt-3">
          We are holding this time until {formatDateTime(booking.holdExpiresAt)}. Pay before then to confirm it.
        </Notice>
      )}
      {booking.meetingUrl && (
        <a href={booking.meetingUrl} target="_blank" rel="noopener noreferrer" className="mt-3 flex h-11 items-center justify-center gap-2 rounded-xl bg-accent2-400 text-sm font-semibold text-brand hover:bg-accent2-300">
          <Video className="h-4 w-4" aria-hidden /> Join the session <ExternalLink className="h-4 w-4" aria-hidden />
        </a>
      )}
      <details className="mt-3 text-sm">
        <summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-gray-800 dark:text-foreground">What you asked about</summary>
        <p className="whitespace-pre-line text-gray-700 dark:text-foreground">{booking.concern}</p>
      </details>
      {booking.followUp && (
        <div className="mt-2 rounded-xl bg-gray-50 p-3 text-sm dark:bg-muted/40">
          <p className="font-semibold text-gray-900 dark:text-foreground">Notes from your adviser</p>
          <p className="mt-1 whitespace-pre-line text-gray-700 dark:text-foreground">{booking.followUp}</p>
        </div>
      )}
      {booking.status === 'CANCELLED' && (
        <p className="mt-2 text-sm text-gray-600">
          Cancelled{booking.cancelledBy ? ` by ${({ LEARNER: 'you', CONSULTANT: 'the adviser', ADMIN: 'DoLearnn' } as Record<string, string>)[booking.cancelledBy] ?? 'DoLearnn'}` : ''}
          {booking.cancelReason ? `: ${booking.cancelReason}` : ''}.
        </p>
      )}
      {booking.refund && (
        <p className="mt-2 text-sm text-gray-700 dark:text-foreground">
          Refund of {naira(booking.refund.amount)}: {label(paymentStatusLabel, booking.refund.status)}
          {booking.refund.refundedAt ? ` on ${formatDateTime(booking.refund.refundedAt)}` : ''}. Paystack refunds can take a few working days to reach your bank.
        </p>
      )}
      {booking.review && (
        <p className="mt-2 flex items-center gap-1 text-sm text-gray-700 dark:text-foreground">
          You rated this session <span className="font-semibold tabular-nums">{booking.review.rating}/5</span>
        </p>
      )}

      <div className="mt-3 grid gap-2 sm:flex sm:flex-wrap">
        {policy.canPay && (
          <Button variant="smallPrimary" loading={pay.isPending} onClick={() => pay.mutate()}>
            Pay {naira(booking.price)}
          </Button>
        )}
        {policy.canReschedule && (
          <Button variant="small" onClick={() => setSheet('reschedule')}>
            Change time
          </Button>
        )}
        {policy.canCancel && (
          <Button variant="smallDanger" onClick={() => setSheet('cancel')}>
            Cancel
          </Button>
        )}
        {policy.canReview && (
          <Button variant="smallPrimary" onClick={() => setSheet('review')}>
            <Star className="h-4 w-4" aria-hidden /> Leave a review
          </Button>
        )}
        {['CONFIRMED', 'COMPLETED', 'NO_SHOW', 'CANCELLED'].includes(booking.status) && booking.price > 0 && (
          <ButtonLink href={`/admissions/dashboard/support?booking=${booking.id}`} variant="small">
            Report a problem
          </ButtonLink>
        )}
      </div>

      <Sheet open={sheet === 'cancel'} onClose={() => setSheet(null)} title="Cancel this booking?">
        {sheet === 'cancel' && <CancelForm booking={booking} onDone={() => { setSheet(null); queryClient.invalidateQueries({ queryKey: ['adm'] }); }} />}
      </Sheet>
      <Sheet open={sheet === 'reschedule'} onClose={() => setSheet(null)} title="Choose a new time">
        {sheet === 'reschedule' && <RescheduleForm booking={booking} onDone={() => { setSheet(null); queryClient.invalidateQueries({ queryKey: ['adm'] }); }} />}
      </Sheet>
      <Sheet open={sheet === 'review'} onClose={() => setSheet(null)} title="How was your session?">
        {sheet === 'review' && <ReviewForm booking={booking} onDone={() => { setSheet(null); queryClient.invalidateQueries({ queryKey: ['adm'] }); }} />}
      </Sheet>
    </Card>
  );
}

function CancelForm({ booking, onDone }: { booking: Loose; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const mutation = useMutation({ mutationFn: () => cancelBooking(booking.id, reason.trim() || undefined), onSuccess: onDone });
  const policy = booking.policy ?? {};
  return (
    <div className="space-y-4">
      {booking.status === 'PENDING_PAYMENT' ? (
        <p className="text-sm text-gray-700 dark:text-foreground">You have not paid yet, so nothing is charged. The time is released for others.</p>
      ) : policy.refundOnCancel ? (
        <Notice tone="success">You are cancelling at least {policy.cancellationWindowHours} hours before the session, so you get a full refund of {naira(booking.price)}.</Notice>
      ) : booking.paymentStatus === 'PAID' ? (
        <Notice tone="warning">This session starts in less than {policy.cancellationWindowHours} hours, so cancelling now is not refunded. You can still change the time if that option is shown.</Notice>
      ) : null}
      <Field label="Reason (optional)" htmlFor="cancel-reason">
        <Textarea id="cancel-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} />
      </Field>
      {mutation.isError && <Notice tone="danger">{errorMessage(mutation.error)}</Notice>}
      <Button variant="danger" block loading={mutation.isPending} onClick={() => mutation.mutate()}>
        Cancel booking
      </Button>
    </div>
  );
}

function RescheduleForm({ booking, onDone }: { booking: Loose; onDone: () => void }) {
  const [slotId, setSlotId] = useState('');
  const consultant = useQuery({ queryKey: ['adm', 'consultant', booking.consultant.id], queryFn: () => getConsultant(booking.consultant.id) });
  const mutation = useMutation({ mutationFn: () => rescheduleBooking(booking.id, slotId), onSuccess: onDone });
  const policy = booking.policy ?? {};
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600 dark:text-muted-foreground">
        You can change the time up to {policy.rescheduleWindowHours} hours before the session, {policy.maxReschedules} {policy.maxReschedules === 1 ? 'time' : 'times'} in all. There is no extra charge.
      </p>
      {consultant.isLoading ? <LoadingCards count={1} /> : consultant.isError ? <Notice tone="danger">{errorMessage(consultant.error)}</Notice> : <SlotPicker slots={consultant.data?.slots ?? []} value={slotId} onChange={setSlotId} />}
      {mutation.isError && <Notice tone="danger">{errorMessage(mutation.error)}</Notice>}
      <Button block disabled={!slotId} loading={mutation.isPending} onClick={() => mutation.mutate()}>
        Move my booking
      </Button>
    </div>
  );
}

function ReviewForm({ booking, onDone }: { booking: Loose; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const mutation = useMutation({ mutationFn: () => reviewBooking(booking.id, { rating, comment: comment.trim() || undefined }), onSuccess: onDone });
  return (
    <div className="space-y-4">
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((value) => (
          <button key={value} type="button" role="radio" aria-checked={rating === value} aria-label={`${value} star${value === 1 ? '' : 's'}`} onClick={() => setRating(value)} className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-muted">
            <Star className={cn('h-7 w-7', value <= rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300')} aria-hidden />
          </button>
        ))}
      </div>
      <Field label="Comment (optional)" htmlFor="review-comment" hint="Shown publicly with your first name only.">
        <Textarea id="review-comment" value={comment} onChange={(event) => setComment(event.target.value)} maxLength={1000} />
      </Field>
      {mutation.isError && <Notice tone="danger">{errorMessage(mutation.error)}</Notice>}
      <Button block disabled={!rating} loading={mutation.isPending} onClick={() => mutation.mutate()}>
        Submit review
      </Button>
    </div>
  );
}
