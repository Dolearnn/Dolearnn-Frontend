'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, BadgeCheck, Star, UserRound } from 'lucide-react';
import { createBooking, getConsultant, payBooking, type Loose } from '@/lib/api/admissions';
import { useAdmissionsUser } from '@/components/admissions/auth';
import { SlotPicker } from '@/components/admissions/SlotPicker';
import { Button, ButtonLink, Card, ErrorState, Field, LoadingCards, Notice, SectionTitle, Select, Textarea } from '@/components/admissions/ui';
import { errorMessage, formatDate, formatDateTime, signInHref } from '@/lib/admissions';
import { naira } from '@/lib/money';
import { useToast } from '@/hooks/use-toast';

export default function ConsultantPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAdmissionsUser();
  const query = useQuery({ queryKey: ['adm', 'consultant', id], queryFn: () => getConsultant(id) });
  const [slotId, setSlotId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [concern, setConcern] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [heldBooking, setHeldBooking] = useState<Loose | null>(null);

  const book = useMutation({
    mutationFn: async () => {
      const booking = heldBooking ?? (await createBooking({ slotId, categoryId, concern: concern.trim() }));
      setHeldBooking(booking);
      if (booking.status === 'CONFIRMED') return { booking, url: null as string | null };
      const payment = await payBooking(booking.id);
      return { booking, url: payment.authorizationUrl };
    },
    onSuccess: ({ booking, url }) => {
      if (url) {
        window.location.href = url;
        return;
      }
      toast({ title: 'Booked. Your session is confirmed.' });
      router.push(`/admissions/dashboard/consultations?booking=${booking.id}`);
    },
    onError: (err) => {
      setError(errorMessage(err));
      query.refetch();
    },
  });

  if (query.isLoading) return <LoadingCards count={3} />;
  if (query.isError || !query.data) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  const { consultant, slots, reviews } = query.data;
  const slot = slots.find((item: Loose) => item.id === slotId);
  const ready = slotId && categoryId && concern.trim().length >= 10;

  return (
    <div className="space-y-5">
      <Link href="/admissions/consult" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-brand dark:text-muted-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All advisers
      </Link>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="space-y-4">
          <Card>
            <div className="flex items-start gap-4">
              <span className="flex h-16 w-16 flex-none items-center justify-center overflow-hidden rounded-xl bg-brand-50 text-brand dark:bg-brand/30">
                {consultant.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={consultant.photoUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <UserRound className="h-8 w-8" aria-hidden />
                )}
              </span>
              <div className="min-w-0">
                <h1 className="font-display text-xl font-semibold text-gray-950 dark:text-foreground">{consultant.displayName}</h1>
                <p className="mt-0.5 text-sm text-gray-600 dark:text-muted-foreground">
                  {consultant.yearsExperience !== null ? `${consultant.yearsExperience} years' experience` : 'Admissions consultant'}
                </p>
                {consultant.experienceVerified ? (
                  <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Experience checked by DoLearnn
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-gray-500">Experience as stated by the consultant</p>
                )}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-gray-50 p-2.5 dark:bg-muted/40">
                <p className="font-display text-lg font-semibold tabular-nums">{consultant.price > 0 ? naira(consultant.price) : 'Free'}</p>
                <p className="text-xs text-gray-500">per session</p>
              </div>
              <div className="rounded-xl bg-gray-50 p-2.5 dark:bg-muted/40">
                <p className="font-display text-lg font-semibold tabular-nums">{consultant.sessionMinutes}</p>
                <p className="text-xs text-gray-500">minutes</p>
              </div>
              <div className="rounded-xl bg-gray-50 p-2.5 dark:bg-muted/40">
                <p className="font-display text-lg font-semibold tabular-nums">{consultant.ratingCount > 0 ? Number(consultant.ratingAvg).toFixed(1) : '—'}</p>
                <p className="text-xs text-gray-500">{consultant.ratingCount} {consultant.ratingCount === 1 ? 'review' : 'reviews'}</p>
              </div>
            </div>
            <p className="mt-4 whitespace-pre-line text-sm text-gray-700 dark:text-foreground">{consultant.bio}</p>
            {consultant.qualifications?.length > 0 && (
              <div className="mt-4">
                <h2 className="text-sm font-semibold text-gray-900 dark:text-foreground">Qualifications</h2>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-gray-700 dark:text-foreground">
                  {consultant.qualifications.map((item: string) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card>
            <SectionTitle title="Reviews" />
            {reviews.length === 0 ? (
              <p className="text-sm text-gray-500">No reviews yet. Only learners who completed a session can leave one.</p>
            ) : (
              <ul className="divide-y divide-gray-100 dark:divide-border">
                {reviews.map((review: Loose, index: number) => (
                  <li key={index} className="py-3">
                    <div className="flex items-center gap-1" aria-label={`${review.rating} out of 5`}>
                      {Array.from({ length: 5 }, (_, star) => (
                        <Star key={star} className={star < review.rating ? 'h-4 w-4 fill-amber-400 text-amber-400' : 'h-4 w-4 text-gray-300'} aria-hidden />
                      ))}
                      <span className="ml-2 text-xs text-gray-500">
                        {review.author} · {formatDate(review.createdAt)}
                      </span>
                    </div>
                    {review.comment && <p className="mt-1 text-sm text-gray-700 dark:text-foreground">{review.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="h-fit">
          <SectionTitle title="Book a session" />
          {!user ? (
            <div className="space-y-3">
              <p className="text-sm text-gray-600 dark:text-muted-foreground">Sign in to choose a time. Your booking and payment stay in your DoLearnn account.</p>
              <ButtonLink href={signInHref(`/admissions/consult/${id}`)} block>
                Sign in to book
              </ButtonLink>
            </div>
          ) : heldBooking && heldBooking.status === 'PENDING_PAYMENT' && error ? (
            <div className="space-y-3">
              <Notice tone="warning" title="Your time is held, but payment did not start">
                {error}
              </Notice>
              <p className="text-sm text-gray-600">
                We are holding {formatDateTime(heldBooking.startsAt)} for you{heldBooking.holdExpiresAt ? ` until ${formatDateTime(heldBooking.holdExpiresAt)}` : ''}.
              </p>
              <Button block loading={book.isPending} onClick={() => { setError(null); book.mutate(); }}>
                Try payment again
              </Button>
              <ButtonLink href="/admissions/dashboard/consultations" variant="secondary" block>
                See my bookings
              </ButtonLink>
            </div>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                setError(null);
                book.mutate();
              }}
            >
              <Field label="Topic" htmlFor="book-category">
                <Select id="book-category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} required>
                  <option value="">Choose a topic</option>
                  {consultant.categories.map((item: Loose) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <div>
                <p className="mb-2 text-sm font-medium text-gray-800 dark:text-foreground">Time</p>
                <SlotPicker slots={slots} value={slotId} onChange={setSlotId} />
              </div>
              <Field label="What do you need help with?" htmlFor="book-concern" hint="A few sentences: your results, the courses you are thinking about and your main question. At least 10 characters.">
                <Textarea id="book-concern" value={concern} onChange={(event) => setConcern(event.target.value)} maxLength={1500} required />
              </Field>
              {error && <Notice tone="danger">{error}</Notice>}
              {slot && (
                <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-700 dark:bg-muted/40 dark:text-foreground">
                  {formatDateTime(slot.startsAt)}, {consultant.sessionMinutes} minutes, {consultant.price > 0 ? naira(consultant.price) : 'free'}.
                </p>
              )}
              <Button type="submit" block disabled={!ready} loading={book.isPending}>
                {consultant.price > 0 ? `Book and pay ${naira(consultant.price)}` : 'Book free session'}
              </Button>
              <p className="text-xs text-gray-500 dark:text-muted-foreground">
                We hold the time for you while you pay. Cancel early enough and you get a full refund; see the policy on your bookings page.
              </p>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
