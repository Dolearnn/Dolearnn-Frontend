'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link2, Megaphone, Pencil, Plus } from 'lucide-react';
import { card, CopyButton, DateField, errorText, Field, LoadError } from '@/components/admin/growth/parts';
import PageHeader from '@/components/dashboard/PageHeader';
import { fromLagosInput, lagosTime, toLagosInput } from '@/components/mock/time';
import { sheetContent, stickyFooter } from '@/components/quiz/pills';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { growthKeys, listAmbassadors } from '@/lib/api/growth';
import { getAdminMockEvents, mockKeys, saveMockEvent, type AdminMockEvent, type AdminMockEvents } from '@/lib/api/mock-events';
import { naira } from '@/lib/money';
import { cn } from '@/lib/utils';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.dolearnn.com').replace(/\/+$/, '');
const HOUR_MS = 60 * 60 * 1000;

// Where a link is posted. Each has its own, so the numbers show which one worked.
const PLACES = [
  { source: 'whatsapp', label: 'WhatsApp groups' },
  { source: 'webinar', label: 'In the webinar' },
  { source: 'tiktok', label: 'TikTok' },
  { source: 'school', label: 'Schools' },
  { source: 'church', label: 'Churches' },
];
const SOURCE_NAMES: Record<string, string> = {
  ...Object.fromEntries(PLACES.map((place) => [place.source, place.label])),
  ambassador: 'Ambassadors',
  mock_result: 'Shared results',
  direct: 'No source',
};

const eventLink = (code: string, source: string, ref?: string | null) =>
  `${SITE_URL}/mock/${code}?utm_source=${source}&utm_medium=event&utm_campaign=${code}${ref ? `&ref=${ref}` : ''}`;

function EventForm({ event, usualPrice, onSaved }: { event: AdminMockEvent | null; usualPrice: number; onSaved: (list: AdminMockEvents) => void }) {
  // A new event starts at the next full hour.
  const [first] = useState(() => Math.ceil(Date.now() / HOUR_MS) * HOUR_MS);
  const [name, setName] = useState(event?.name ?? '');
  const [startsAt, setStartsAt] = useState(toLagosInput(event?.startsAt ?? first));
  const [endsAt, setEndsAt] = useState(toLagosInput(event?.endsAt ?? first + 2 * HOUR_MS));
  const [hasOffer, setHasOffer] = useState(event ? event.offerPrice !== null : true);
  const [price, setPrice] = useState(String(event?.offerPrice ?? ''));
  const [offerEndsAt, setOfferEndsAt] = useState(toLagosInput(event?.offerEndsAt ?? first + 5 * HOUR_MS));

  const save = useMutation({
    mutationFn: () =>
      saveMockEvent(event?.id ?? null, {
        name: name.trim(),
        startsAt: fromLagosInput(startsAt),
        endsAt: fromLagosInput(endsAt),
        offerPrice: hasOffer ? Number(price) : null,
        offerEndsAt: hasOffer ? fromLagosInput(offerEndsAt) : null,
      }),
    onSuccess: onSaved,
  });

  return (
    <form
      className="min-w-0 space-y-4"
      onSubmit={(submitted) => {
        submitted.preventDefault();
        save.mutate();
      }}
    >
      <Field label="Name" hint="Students see this at the top of the mini-mock.">
        <Input required minLength={3} maxLength={80} placeholder="Saturday JAMB webinar" className="h-12 rounded-xl" value={name} onChange={(input) => setName(input.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <DateField label="Opens" value={startsAt} onChange={setStartsAt} />
        <DateField label="Closes" value={endsAt} onChange={setEndsAt} />
      </div>
      <p className="-mt-2 text-xs leading-5 text-gray-600 dark:text-muted-foreground">Nigerian time. Anyone who starts before it closes still gets their 20 minutes.</p>
      <div className="rounded-2xl bg-gray-50 p-4 dark:bg-white/5">
        <label className="flex min-h-[44px] items-center justify-between gap-3 text-sm font-medium text-gray-900 dark:text-foreground">
          Special price for the first month
          <Switch checked={hasOffer} onCheckedChange={setHasOffer} />
        </label>
        {hasOffer && (
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field label="Price (₦)" hint={`The usual price is ${naira(usualPrice)}.`}>
              <Input required type="number" inputMode="numeric" min={100} max={usualPrice - 1} className="h-12 rounded-xl" value={price} onChange={(input) => setPrice(input.target.value)} />
            </Field>
            <DateField label="Price ends" value={offerEndsAt} onChange={setOfferEndsAt} />
            <p className="text-xs leading-5 text-gray-600 dark:text-muted-foreground sm:col-span-2">
              For students who finish this mini-mock and have never paid. It stops by itself at that time.
            </p>
          </div>
        )}
      </div>
      {save.isError && (
        <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
          {errorText(save.error)}
        </p>
      )}
      <div className={stickyFooter}>
        <Button type="submit" className="h-12 w-full rounded-2xl text-[15px]" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : event ? 'Save changes' : 'Make the link'}
        </Button>
      </div>
    </form>
  );
}

function Links({ event }: { event: AdminMockEvent }) {
  const ambassadors = useQuery({ queryKey: growthKeys.ambassadors, queryFn: listAmbassadors, staleTime: 60_000 });
  const active = ambassadors.data?.ambassadors.filter((row) => !row.endedAt && row.code) ?? [];
  const row = (key: string, label: string, text: string) => (
    <li key={key} className="flex items-center justify-between gap-3 py-2">
      <span className="min-w-0 text-sm font-medium text-gray-900 dark:text-foreground">{label}</span>
      <CopyButton className="h-11 shrink-0 rounded-2xl px-4" label="Copy" text={text} />
    </li>
  );
  return (
    <div className="min-w-0">
      <p className="break-all rounded-2xl bg-gray-50 px-4 py-3 font-mono text-sm text-gray-900 dark:bg-white/5 dark:text-foreground">
        {`${SITE_URL}/mock/${event.code}`.replace(/^https?:\/\/(www\.)?/, '')}
      </p>
      <p className="mt-2 text-xs leading-5 text-gray-600 dark:text-muted-foreground">Easy to type from a slide. To see which place brought people, post its own link from below.</p>
      <ul className="mt-2 divide-y divide-gray-100 dark:divide-border">
        {PLACES.map((place) => row(place.source, place.label, eventLink(event.code, place.source)))}
        {active.map((person) => row(person.userId, `${person.name}, ${person.school}`, eventLink(event.code, 'ambassador', person.code)))}
      </ul>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs text-gray-600 dark:text-muted-foreground">{label}</dt>
      <dd className="font-display text-2xl font-bold tabular-nums text-gray-950 dark:text-foreground">{value}</dd>
    </div>
  );
}

function EventCard({ event, onEdit, onLinks }: { event: AdminMockEvent; onEdit: () => void; onLinks: () => void }) {
  const now = Date.now();
  const status = now < Date.parse(event.startsAt) ? 'Coming up' : now < Date.parse(event.endsAt) ? 'Open now' : 'Closed';
  return (
    <li className={card}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 font-display text-lg font-bold text-gray-950 dark:text-foreground">{event.name}</h2>
        <span
          className={cn(
            'shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold',
            status === 'Open now'
              ? 'bg-accent2-100 text-brand-700 dark:bg-accent2-500/15 dark:text-accent2-300'
              : 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-foreground/80',
          )}
        >
          {status}
        </span>
      </div>
      <p className="mt-1 text-sm leading-6 text-gray-600 dark:text-muted-foreground">
        Opens {lagosTime(event.startsAt)}, closes {lagosTime(event.endsAt)}.{' '}
        {event.offerPrice !== null && event.offerEndsAt ? `${naira(event.offerPrice)} for the first month, ends ${lagosTime(event.offerEndsAt)}.` : 'No special price.'}
      </p>
      <dl className="mt-4 grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-5">
        <Figure label="Started" value={event.started} />
        <Figure label="Finished" value={event.finished} />
        <Figure label="Joined" value={event.joined} />
        <Figure label="Paid" value={event.paid} />
        <Figure label="Average score" value={event.averagePercent === null ? '–' : `${event.averagePercent}%`} />
      </dl>
      {event.offerSales.count > 0 && (
        <p className="mt-3 text-sm text-gray-700 dark:text-foreground/85">
          {event.offerSales.count} paid the special price: {naira(event.offerSales.amount)} in all.
        </p>
      )}
      {event.sources.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-600 dark:text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-medium">Came from</th>
                <th scope="col" className="px-1 py-2 text-right sm:px-3 font-medium">Started</th>
                <th scope="col" className="px-1 py-2 text-right sm:px-3 font-medium">Finished</th>
                <th scope="col" className="px-1 py-2 text-right sm:px-3 font-medium">Joined</th>
                <th scope="col" className="py-2 pl-1 text-right sm:pl-3 font-medium">Paid</th>
              </tr>
            </thead>
            <tbody>
              {event.sources.map((row) => (
                <tr key={row.source} className="border-t border-gray-100 tabular-nums text-gray-800 dark:border-border dark:text-foreground/90">
                  <th scope="row" className="max-w-[6.5rem] truncate py-2 pr-2 sm:max-w-none text-left font-medium">{SOURCE_NAMES[row.source] ?? row.source}</th>
                  <td className="px-1 py-2 text-right sm:px-3">{row.started}</td>
                  <td className="px-1 py-2 text-right sm:px-3">{row.finished}</td>
                  <td className="px-1 py-2 text-right sm:px-3">{row.joined}</td>
                  <td className="py-2 pl-1 text-right sm:pl-3">{row.paid}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button className="h-11 rounded-2xl" onClick={onLinks}>
          <Link2 className="mr-2 h-4 w-4" aria-hidden /> Get the links
        </Button>
        <Button variant="outline" className="h-11 rounded-2xl" onClick={onEdit}>
          <Pencil className="mr-2 h-4 w-4" aria-hidden /> Change
        </Button>
      </div>
    </li>
  );
}

type Open = { what: 'new' } | { what: 'edit' | 'links'; event: AdminMockEvent } | null;

export default function AdminEventsPage() {
  const queryClient = useQueryClient();
  // During a live event the numbers move by the minute.
  const query = useQuery({ queryKey: mockKeys.admin, queryFn: getAdminMockEvents, refetchInterval: 30_000 });
  const [open, setOpen] = useState<Open>(null);
  const events = query.data?.events ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live events"
        description="A link to a free 20-minute JAMB mini-mock, for a webinar or a school visit."
        action={
          <Button className="h-12 rounded-2xl px-5" disabled={!query.data} onClick={() => setOpen({ what: 'new' })}>
            <Plus className="mr-2 h-4 w-4" aria-hidden /> New event
          </Button>
        }
      />
      {query.isLoading ? (
        <Skeleton className="h-64 rounded-3xl" />
      ) : !query.data ? (
        <LoadError what="The events" onRetry={() => void query.refetch()} />
      ) : events.length === 0 ? (
        <section className={cn(card, 'py-10 text-center')}>
          <Megaphone className="mx-auto h-8 w-8 text-gray-400" aria-hidden />
          <h2 className="mt-3 font-display text-lg font-bold text-gray-950 dark:text-foreground">No events yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-gray-600 dark:text-muted-foreground">
            Make one before your next webinar. Everyone gets the same questions, and their score as soon as they finish.
          </p>
        </section>
      ) : (
        <ul className="space-y-4">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onEdit={() => setOpen({ what: 'edit', event })} onLinks={() => setOpen({ what: 'links', event })} />
          ))}
        </ul>
      )}

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent className={cn(sheetContent, 'grid-cols-[minmax(0,1fr)] sm:max-h-[90dvh] sm:max-w-lg')}>
          <DialogHeader>
            <DialogTitle>{open?.what === 'links' ? `Links for ${open.event.name}` : open?.what === 'edit' ? 'Change the event' : 'New event'}</DialogTitle>
            <DialogDescription>
              {open?.what === 'links' ? 'Copy the link for each place you post it.' : '30 questions: 9 in Use of English and 7 in each of three subjects the student picks.'}
            </DialogDescription>
          </DialogHeader>
          {open?.what === 'links' ? (
            <Links event={open.event} />
          ) : (
            open && (
              <EventForm
                event={open.what === 'edit' ? open.event : null}
                usualPrice={query.data?.usualPrice ?? 0}
                onSaved={(list) => {
                  queryClient.setQueryData(mockKeys.admin, list);
                  // A new one is at the top of the list only if it is the latest, so find it by what was not there.
                  const made = open.what === 'new' ? list.events.find((row) => !events.some((old) => old.id === row.id)) : undefined;
                  setOpen(made ? { what: 'links', event: made } : null);
                }}
              />
            )
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
