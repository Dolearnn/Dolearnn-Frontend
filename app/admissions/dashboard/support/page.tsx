'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LifeBuoy } from 'lucide-react';
import { createTicket, listMyBookings, listMyTickets, type Loose } from '@/lib/api/admissions';
import { Button, Card, EmptyState, ErrorState, Field, Input, LoadingCards, Notice, PageTitle, SectionTitle, Select, StatusPill, Textarea } from '@/components/admissions/ui';
import { errorMessage, formatDateTime, label, ticketKindLabel, ticketStatusLabel } from '@/lib/admissions';
import { useToast } from '@/hooks/use-toast';

type Kind = 'SUPPORT' | 'DATA_ISSUE' | 'BOOKING_DISPUTE';

export default function SupportPage() {
  return (
    <Suspense fallback={<LoadingCards count={2} />}>
      <Support />
    </Suspense>
  );
}

function Support() {
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const bookingParam = params.get('booking');
  const [kind, setKind] = useState<Kind>(bookingParam ? 'BOOKING_DISPUTE' : 'SUPPORT');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [bookingId, setBookingId] = useState(bookingParam ?? '');
  const [page, setPage] = useState('');
  const tickets = useQuery({ queryKey: ['adm', 'tickets'], queryFn: listMyTickets });
  const bookings = useQuery({ queryKey: ['adm', 'bookings'], queryFn: listMyBookings, enabled: kind === 'BOOKING_DISPUTE' });
  const create = useMutation({
    mutationFn: () =>
      createTicket({
        kind,
        subject: subject.trim(),
        body: kind === 'DATA_ISSUE' && page.trim() ? `${body.trim()}\n\nPage: ${page.trim()}` : body.trim(),
        entityType: kind === 'BOOKING_DISPUTE' ? 'BOOKING' : null,
        entityId: kind === 'BOOKING_DISPUTE' ? bookingId || null : null,
      }),
    onSuccess: () => {
      toast({ title: 'Sent. We will reply in your alerts.' });
      setSubject('');
      setBody('');
      setPage('');
      queryClient.invalidateQueries({ queryKey: ['adm', 'tickets'] });
    },
  });

  return (
    <div className="space-y-5">
      <PageTitle title="Help" description="Ask a question, report data that looks wrong, or raise a problem with a consultation." />
      <Card>
        <SectionTitle title="New request" />
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate();
          }}
        >
          <Field label="What is it about?" htmlFor="ticket-kind">
            <Select id="ticket-kind" value={kind} onChange={(event) => setKind(event.target.value as Kind)}>
              {Object.entries(ticketKindLabel).map(([value, text]) => (
                <option key={value} value={value}>{text}</option>
              ))}
            </Select>
          </Field>
          {kind === 'BOOKING_DISPUTE' && (
            <Field label="Which consultation?" htmlFor="ticket-booking">
              <Select id="ticket-booking" value={bookingId} onChange={(event) => setBookingId(event.target.value)} required>
                <option value="">Choose a booking</option>
                {bookings.data?.map((booking: Loose) => (
                  <option key={booking.id} value={booking.id}>
                    {formatDateTime(booking.startsAt)} · {booking.consultant.displayName} ({booking.reference})
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {kind === 'DATA_ISSUE' && (
            <Field label="Page with the problem (optional)" htmlFor="ticket-page" hint="Paste the link, or name the institution and course.">
              <Input id="ticket-page" value={page} onChange={(event) => setPage(event.target.value)} maxLength={300} />
            </Field>
          )}
          <Field label="Subject" htmlFor="ticket-subject">
            <Input id="ticket-subject" value={subject} onChange={(event) => setSubject(event.target.value)} minLength={4} maxLength={160} required />
          </Field>
          <Field label="Details" htmlFor="ticket-body" hint={kind === 'DATA_ISSUE' ? 'Say what is wrong and, if you can, where the correct information is published.' : undefined}>
            <Textarea id="ticket-body" value={body} onChange={(event) => setBody(event.target.value)} minLength={10} maxLength={3500} required />
          </Field>
          {create.isError && <Notice tone="danger">{errorMessage(create.error)}</Notice>}
          <Button type="submit" block className="sm:w-auto" loading={create.isPending} disabled={subject.trim().length < 4 || body.trim().length < 10}>
            Send
          </Button>
        </form>
      </Card>

      <section>
        <SectionTitle title="Your requests" />
        {tickets.isLoading ? (
          <LoadingCards count={2} />
        ) : tickets.isError ? (
          <ErrorState message={errorMessage(tickets.error)} onRetry={() => tickets.refetch()} />
        ) : !tickets.data?.length ? (
          <EmptyState icon={LifeBuoy} title="No requests yet" />
        ) : (
          <ul className="space-y-3">
            {tickets.data.map((ticket: Loose) => (
              <li key={ticket.id}>
                <Card>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-950 dark:text-foreground">{ticket.subject}</p>
                      <p className="text-xs text-gray-500">
                        {label(ticketKindLabel, ticket.kind)} · {formatDateTime(ticket.createdAt)}
                      </p>
                    </div>
                    <StatusPill tone={ticket.status === 'RESOLVED' || ticket.status === 'CLOSED' ? 'green' : ticket.status === 'IN_PROGRESS' ? 'blue' : 'amber'}>{label(ticketStatusLabel, ticket.status)}</StatusPill>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm text-gray-700 dark:text-foreground">{ticket.body}</p>
                  {ticket.resolution && (
                    <div className="mt-3 rounded-2xl bg-gray-50 p-3 text-sm dark:bg-muted/40">
                      <p className="font-semibold text-gray-900 dark:text-foreground">Reply from DoLearnn</p>
                      <p className="mt-1 whitespace-pre-line text-gray-700 dark:text-foreground">{ticket.resolution}</p>
                    </div>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
