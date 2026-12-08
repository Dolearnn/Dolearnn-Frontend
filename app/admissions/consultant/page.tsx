'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, CalendarPlus, ExternalLink, Trash2 } from 'lucide-react';
import {
  addSlots,
  completeConsultation,
  consultantCancel,
  getMyConsultant,
  listCategories,
  listConsultantBookings,
  listMySlots,
  markNoShow,
  removeSlot,
  saveFollowUp,
  saveMyConsultant,
  setMeetingUrl,
  type Loose,
} from '@/lib/api/admissions';
import { RequireSignIn } from '@/components/admissions/auth';
import { statusTone, useAdmAction } from '@/components/admissions/ops-kit';
import {
  Button,
  ButtonLink,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingCards,
  Notice,
  PageTitle,
  SectionTitle,
  Select,
  Sheet,
  Stat,
  StatusPill,
  Tabs,
  Textarea,
} from '@/components/admissions/ui';
import { bookingStatusLabel, consultantStatusLabel, errorMessage, formatDateTime, formatTime, label, lagosDay, paymentStatusLabel } from '@/lib/admissions';
import { naira } from '@/lib/money';

export default function ConsultantWorkspacePage() {
  return (
    <RequireSignIn reason="Sign in with the DoLearnn account you want to use as a consultant.">
      <Workspace />
    </RequireSignIn>
  );
}

type Tab = 'bookings' | 'availability' | 'profile';

function Workspace() {
  const query = useQuery({ queryKey: ['adm', 'consultant', 'me'], queryFn: getMyConsultant });
  const [tab, setTab] = useState<Tab>('bookings');

  if (query.isLoading) return <LoadingCards count={3} />;
  if (query.isError || !query.data) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  const { consultant, stats } = query.data;

  if (!consultant)
    return (
      <div className="space-y-5">
        <PageTitle
          title="Become an admissions consultant"
          description="Help Nigerian students choose courses and institutions. You set your own price and times; learners pay through DoLearnn and you are paid your share after each completed session."
        />
        <Notice tone="info" title="How approval works">
          The DoLearnn team reviews every application. Tell us honestly about your experience: we may check it, and learners see whether it has been checked. Consultants give guidance only and must never promise admission.
        </Notice>
        <Card>
          <ProfileForm />
        </Card>
      </div>
    );

  if (consultant.status !== 'APPROVED')
    return (
      <div className="space-y-5">
        <PageTitle title="Your consultant application" eyebrow={label(consultantStatusLabel, consultant.status)} />
        {consultant.status === 'PENDING' && (
          <Notice tone="info" title="Waiting for review">
            The admissions team will review your profile and notify you. You can still improve it below.
          </Notice>
        )}
        {consultant.status === 'REJECTED' && (
          <Notice tone="warning" title="Changes needed">
            {consultant.statusNote ?? 'Your application was not approved yet.'} Update your profile and save it to send it for review again.
          </Notice>
        )}
        {consultant.status === 'SUSPENDED' && (
          <Notice tone="danger" title="Your consultant profile is suspended">
            {consultant.statusNote ? `${consultant.statusNote}. ` : ''}Learners cannot book you. Contact the admissions team through Help on your dashboard.
          </Notice>
        )}
        {consultant.status !== 'SUSPENDED' && (
          <Card>
            <ProfileForm consultant={consultant} />
          </Card>
        )}
        {consultant.status === 'SUSPENDED' && <ButtonLink href="/admissions/dashboard/support">Contact the team</ButtonLink>}
      </div>
    );

  return (
    <div className="space-y-5">
      <PageTitle
        title="Consultant workspace"
        description={`${consultant.displayName} · ${consultant.price > 0 ? naira(consultant.price) : 'Free'} per ${consultant.sessionMinutes}-minute session`}
        action={
          <ButtonLink href={`/admissions/consult/${consultant.id}`} variant="small">
            View my public profile
          </ButtonLink>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Upcoming sessions" value={stats.upcoming} />
        <Stat label="Completed" value={stats.completed} />
        <Stat label="Earned" value={naira(stats.earnings)} sub="Paid, completed sessions" />
        <Stat label="Open times" value={stats.openSlots} sub="In the future" />
      </div>
      {stats.openSlots === 0 && (
        <Notice tone="warning" title="Learners cannot book you yet">
          Add some available times in Availability.
        </Notice>
      )}
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'bookings', label: 'Sessions' },
          { key: 'availability', label: 'Availability' },
          { key: 'profile', label: 'Profile' },
        ]}
      />
      {tab === 'bookings' && <Bookings />}
      {tab === 'availability' && <Availability sessionMinutes={consultant.sessionMinutes} />}
      {tab === 'profile' && (
        <Card>
          <ProfileForm consultant={consultant} />
        </Card>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Profile (apply or edit)
 * ------------------------------------------------------------------------- */

function ProfileForm({ consultant }: { consultant?: Loose }) {
  const categories = useQuery({ queryKey: ['adm', 'categories'], queryFn: listCategories, staleTime: 10 * 60_000 });
  const [form, setForm] = useState({
    displayName: consultant?.displayName ?? '',
    photoUrl: consultant?.photoUrl ?? '',
    bio: consultant?.bio ?? '',
    qualifications: (consultant?.qualifications ?? []).join('\n'),
    yearsExperience: consultant?.yearsExperience === null || consultant?.yearsExperience === undefined ? '' : String(consultant.yearsExperience),
    price: consultant ? String(consultant.price) : '',
    sessionMinutes: String(consultant?.sessionMinutes ?? 45),
    meetingUrl: consultant?.meetingUrl ?? '',
    categoryIds: (consultant?.categories ?? []).map((item: Loose) => item.id) as string[],
  });
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const save = useAdmAction(
    () =>
      saveMyConsultant({
        displayName: form.displayName.trim(),
        photoUrl: form.photoUrl.trim() || null,
        bio: form.bio.trim(),
        qualifications: form.qualifications
          .split('\n')
          .map((line: string) => line.trim())
          .filter(Boolean)
          .slice(0, 10),
        yearsExperience: form.yearsExperience === '' ? null : Number(form.yearsExperience),
        price: Number(form.price) || 0,
        sessionMinutes: Number(form.sessionMinutes),
        meetingUrl: form.meetingUrl.trim() || null,
        categoryIds: form.categoryIds,
      }),
    consultant ? (consultant.status === 'REJECTED' ? 'Sent for review again' : 'Profile saved') : 'Application sent. We will notify you after review.',
  );

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(undefined);
      }}
    >
      <SectionTitle title={consultant ? 'Your profile' : 'Your application'} description="Learners see everything here except your meeting link." />
      <Field label="Name learners see" htmlFor="c-name">
        <Input id="c-name" value={form.displayName} required minLength={2} maxLength={80} onChange={(event) => set({ displayName: event.target.value })} />
      </Field>
      <Field label="About you" htmlFor="c-bio" hint="Your background and how you help students. At least 40 characters.">
        <Textarea id="c-bio" value={form.bio} required minLength={40} maxLength={2000} className="min-h-[140px]" onChange={(event) => set({ bio: event.target.value })} />
      </Field>
      <Field label="Qualifications" htmlFor="c-quals" hint="One per line, up to 10. Changing these or your experience means they are checked again.">
        <Textarea id="c-quals" value={form.qualifications} onChange={(event) => set({ qualifications: event.target.value })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Years of experience" htmlFor="c-years">
          <Input id="c-years" type="number" inputMode="numeric" min={0} max={60} value={form.yearsExperience} onChange={(event) => set({ yearsExperience: event.target.value })} />
        </Field>
        <Field label="Price per session (₦)" htmlFor="c-price" hint="0 for free sessions. DoLearnn keeps a share of paid sessions.">
          <Input id="c-price" type="number" inputMode="numeric" min={0} required value={form.price} onChange={(event) => set({ price: event.target.value })} />
        </Field>
        <Field label="Session length" htmlFor="c-minutes">
          <Select id="c-minutes" value={form.sessionMinutes} onChange={(event) => set({ sessionMinutes: event.target.value })}>
            {[20, 30, 45, 60, 90].map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} minutes
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-gray-800 dark:text-foreground">Topics you can help with</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {categories.data?.map((category) => (
            <Chip
              key={category.id}
              active={form.categoryIds.includes(category.id)}
              onClick={() =>
                set({ categoryIds: form.categoryIds.includes(category.id) ? form.categoryIds.filter((id) => id !== category.id) : [...form.categoryIds, category.id].slice(0, 9) })
              }
            >
              {category.name}
            </Chip>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Photo link (optional)" htmlFor="c-photo" hint="A full https:// address to a square photo.">
          <Input id="c-photo" type="url" inputMode="url" value={form.photoUrl} onChange={(event) => set({ photoUrl: event.target.value })} />
        </Field>
        <Field label="Default meeting link (optional)" htmlFor="c-meeting" hint="Google Meet or Zoom room. Shared only with booked learners. Without one, each session gets its own video link.">
          <Input id="c-meeting" type="url" inputMode="url" value={form.meetingUrl} onChange={(event) => set({ meetingUrl: event.target.value })} />
        </Field>
      </div>
      <Button type="submit" loading={save.isPending} disabled={form.categoryIds.length === 0} className="w-full sm:w-auto">
        {consultant ? (consultant.status === 'REJECTED' ? 'Save and send for review' : 'Save profile') : 'Send application'}
      </Button>
    </form>
  );
}

/* ---------------------------------------------------------------------------
 * Sessions
 * ------------------------------------------------------------------------- */

function Bookings() {
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const query = useQuery({ queryKey: ['adm', 'consultant', 'bookings', scope], queryFn: () => listConsultantBookings(scope) });
  const [open, setOpen] = useState<{ booking: Loose; action: 'complete' | 'followup' | 'cancel' | 'meeting' } | null>(null);
  const noShow = useAdmAction((id: string) => markNoShow(id), 'Marked as missed');

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Chip active={scope === 'upcoming'} onClick={() => setScope('upcoming')}>
          Upcoming
        </Chip>
        <Chip active={scope === 'past'} onClick={() => setScope('past')}>
          Past
        </Chip>
      </div>
      {query.isLoading ? (
        <LoadingCards count={2} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.length ? (
        <EmptyState icon={CalendarDays} title={scope === 'upcoming' ? 'No upcoming sessions' : 'No past sessions'}>
          {scope === 'upcoming' ? 'Confirmed bookings appear here. Make sure you have open times in Availability.' : 'Completed, missed and cancelled sessions appear here.'}
        </EmptyState>
      ) : (
        <ul className="grid gap-3">
          {query.data.map((booking) => {
            const started = new Date(booking.startsAt).getTime() <= Date.now();
            const confirmed = booking.status === 'CONFIRMED';
            return (
              <li key={booking.id}>
                <Card>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-950 dark:text-foreground">{booking.learner?.name}</p>
                      <p className="text-xs text-gray-500">
                        {booking.category?.name} · {booking.reference}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <StatusPill tone={statusTone(booking.status)}>{label(bookingStatusLabel, booking.status)}</StatusPill>
                      {booking.price > 0 && <StatusPill tone={statusTone(booking.paymentStatus)}>{label(paymentStatusLabel, booking.paymentStatus)}</StatusPill>}
                    </div>
                  </div>
                  <p className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-gray-800 dark:text-foreground">
                    <span className="font-semibold">{formatDateTime(booking.startsAt)}</span>
                    <span className="tabular-nums">{booking.price > 0 ? `You earn ${naira(booking.consultantEarning)}` : 'Free session'}</span>
                  </p>
                  <p className="mt-2 whitespace-pre-line rounded-2xl bg-gray-50 p-3 text-sm text-gray-700 dark:bg-muted/40 dark:text-foreground">{booking.concern}</p>
                  {booking.meetingUrl && confirmed && (
                    <a href={booking.meetingUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand hover:underline dark:text-accent2-300">
                      Join the meeting <ExternalLink className="h-4 w-4" aria-hidden />
                    </a>
                  )}
                  {booking.cancelReason && (
                    <p className="mt-2 text-xs text-gray-500">
                      Cancelled{booking.cancelledBy ? ` by ${booking.cancelledBy.toLowerCase()}` : ''}: {booking.cancelReason}
                    </p>
                  )}
                  {booking.followUp && (
                    <div className="mt-2">
                      <p className="text-xs font-semibold text-gray-500">Your written guidance</p>
                      <p className="whitespace-pre-line text-sm text-gray-700 dark:text-foreground">{booking.followUp}</p>
                    </div>
                  )}
                  {booking.review && (
                    <p className="mt-2 text-sm text-gray-700 dark:text-foreground">
                      Review: <span className="tabular-nums">{booking.review.rating}/5</span>
                      {booking.review.comment ? `, “${booking.review.comment}”` : ''}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {confirmed && !started && (
                      <>
                        <Button variant="small" onClick={() => setOpen({ booking, action: 'meeting' })}>
                          {booking.meetingUrl ? 'Change meeting link' : 'Add meeting link'}
                        </Button>
                        <Button variant="smallDanger" onClick={() => setOpen({ booking, action: 'cancel' })}>
                          Cancel session
                        </Button>
                      </>
                    )}
                    {confirmed && started && (
                      <>
                        <Button variant="smallPrimary" onClick={() => setOpen({ booking, action: 'complete' })}>
                          Mark complete
                        </Button>
                        <Button variant="small" loading={noShow.isPending && noShow.variables === booking.id} onClick={() => noShow.mutate(booking.id)}>
                          Learner did not come
                        </Button>
                      </>
                    )}
                    {booking.status === 'COMPLETED' && (
                      <Button variant="small" onClick={() => setOpen({ booking, action: 'followup' })}>
                        {booking.followUp ? 'Edit guidance' : 'Add written guidance'}
                      </Button>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      {open && <BookingAction booking={open.booking} action={open.action} onClose={() => setOpen(null)} />}
    </div>
  );
}

function BookingAction({ booking, action, onClose }: { booking: Loose; action: 'complete' | 'followup' | 'cancel' | 'meeting'; onClose: () => void }) {
  const [text, setText] = useState(action === 'followup' ? booking.followUp ?? '' : action === 'meeting' ? booking.meetingUrl ?? '' : '');
  const run = useAdmAction(
    () => {
      if (action === 'complete') return completeConsultation(booking.id, text.trim() || undefined);
      if (action === 'followup') return saveFollowUp(booking.id, text.trim());
      if (action === 'cancel') return consultantCancel(booking.id, text.trim());
      return setMeetingUrl(booking.id, text.trim());
    },
    { complete: 'Session completed', followup: 'Guidance saved and sent', cancel: 'Session cancelled. The learner will be refunded.', meeting: 'Meeting link saved' }[action],
    onClose,
  );
  const config = {
    complete: { title: 'Mark session complete', field: 'Written guidance (optional)', hint: 'A short summary and next steps for the learner. You can add it later.', min: 0, button: 'Mark complete' },
    followup: { title: 'Written guidance', field: 'Guidance for the learner', hint: 'At least 10 characters. The learner is notified.', min: 10, button: 'Save guidance' },
    cancel: { title: 'Cancel this session', field: 'Reason', hint: 'Shared with the learner. At least 5 characters.', min: 5, button: 'Cancel session' },
    meeting: { title: 'Meeting link', field: 'Meeting link', hint: 'A full https:// address, e.g. a Google Meet or Zoom link.', min: 8, button: 'Save link' },
  }[action];

  return (
    <Sheet open onClose={onClose} title={config.title}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          run.mutate(undefined);
        }}
      >
        <p className="text-sm text-gray-600 dark:text-muted-foreground">
          {booking.learner?.name} · {formatDateTime(booking.startsAt)}
        </p>
        {action === 'cancel' && (
          <Notice tone="warning">When you cancel, the learner always gets a full refund and the time is taken off your calendar. Cancelling often may affect your profile.</Notice>
        )}
        <Field label={config.field} htmlFor="booking-action-text" hint={config.hint}>
          {action === 'meeting' ? (
            <Input id="booking-action-text" type="url" inputMode="url" required value={text} onChange={(event) => setText(event.target.value)} />
          ) : (
            <Textarea id="booking-action-text" value={text} maxLength={action === 'cancel' ? 500 : 4000} className="min-h-[140px]" onChange={(event) => setText(event.target.value)} />
          )}
        </Field>
        <Button type="submit" block variant={action === 'cancel' ? 'danger' : 'primary'} loading={run.isPending} disabled={text.trim().length < config.min}>
          {config.button}
        </Button>
      </form>
    </Sheet>
  );
}

/* ---------------------------------------------------------------------------
 * Availability
 * ------------------------------------------------------------------------- */

const weekdays = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
];

const slotStatus: Record<string, string> = { OPEN: 'Open', HELD: 'Being paid for', BOOKED: 'Booked', BLOCKED: 'Blocked' };

function Availability({ sessionMinutes }: { sessionMinutes: number }) {
  const query = useQuery({ queryKey: ['adm', 'consultant', 'slots'], queryFn: listMySlots });
  const [adding, setAdding] = useState(false);
  const remove = useAdmAction((id: string) => removeSlot(id), 'Time removed');

  const days = useMemo(() => {
    const map = new Map<string, Loose[]>();
    for (const slot of query.data ?? []) {
      if (new Date(slot.endsAt).getTime() < Date.now()) continue;
      const key = lagosDay(slot.startsAt);
      map.set(key, [...(map.get(key) ?? []), slot]);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [query.data]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-600 dark:text-muted-foreground">Your times for the next 60 days, in Nigerian time (WAT). Each slot is {sessionMinutes} minutes.</p>
        <Button variant="smallPrimary" onClick={() => setAdding(true)}>
          <CalendarPlus className="h-4 w-4" aria-hidden /> Add times
        </Button>
      </div>
      {query.isLoading ? (
        <LoadingCards count={2} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : days.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No times yet" action={<Button block onClick={() => setAdding(true)}>Add times</Button>}>
          Add the times you are free. Learners can book any open time.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {days.map(([day, slots]) => (
            <li key={day}>
              <Card>
                <p className="font-semibold text-gray-950 dark:text-foreground">
                  {new Date(`${day}T12:00:00+01:00`).toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' })}
                </p>
                <ul className="mt-2 divide-y divide-gray-100 dark:divide-border">
                  {slots.map((slot) => (
                    <li key={slot.id} className="flex min-h-[48px] items-center justify-between gap-2">
                      <span className="text-sm tabular-nums text-gray-800 dark:text-foreground">
                        {formatTime(slot.startsAt)} – {formatTime(slot.endsAt)}
                      </span>
                      <span className="flex items-center gap-2">
                        <StatusPill tone={slot.status === 'OPEN' ? 'green' : slot.status === 'BOOKED' ? 'blue' : slot.status === 'HELD' ? 'amber' : 'gray'}>{slotStatus[slot.status] ?? slot.status}</StatusPill>
                        {(slot.status === 'OPEN' || slot.status === 'BLOCKED') && !slot.bookingId && (
                          <button
                            type="button"
                            aria-label={`Remove ${formatTime(slot.startsAt)}`}
                            disabled={remove.isPending}
                            onClick={() => remove.mutate(slot.id)}
                            className="flex h-11 w-11 items-center justify-center rounded-xl text-gray-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {adding && <AddTimes onClose={() => setAdding(false)} />}
      <p className="text-xs text-gray-500">
        Booked times cannot be removed. To miss a booked session, cancel it under Sessions so the learner is refunded. See{' '}
        <Link href="/admissions/how-it-works" className="underline">
          how bookings work
        </Link>
        .
      </p>
    </div>
  );
}

function AddTimes({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<'weekly' | 'once'>('weekly');
  const [days, setDays] = useState<number[]>([1, 3, 5]);
  const [times, setTimes] = useState<string[]>(['16:00']);
  const [newTime, setNewTime] = useState('');
  const [weeks, setWeeks] = useState('4');
  const [from, setFrom] = useState('');
  const [once, setOnce] = useState<string[]>([]);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');

  const add = useAdmAction(
    () =>
      mode === 'weekly'
        ? addSlots({ weekly: { weekdays: days, times, weeks: Number(weeks), ...(from ? { from: new Date(`${from}T00:00:00+01:00`).toISOString() } : {}) } })
        : addSlots({ startsAt: once.map((value) => new Date(`${value}:00+01:00`).toISOString()) }),
    (result) => `${result.added} ${result.added === 1 ? 'time' : 'times'} added${result.skipped ? `, ${result.skipped} skipped because they overlap` : ''}`,
    onClose,
  );

  const addTime = () => {
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(newTime) && !times.includes(newTime)) setTimes([...times, newTime].sort().slice(0, 12));
    setNewTime('');
  };

  return (
    <Sheet open onClose={onClose} title="Add available times">
      <div className="space-y-4">
        <div className="flex gap-2">
          <Chip active={mode === 'weekly'} onClick={() => setMode('weekly')}>
            Every week
          </Chip>
          <Chip active={mode === 'once'} onClick={() => setMode('once')}>
            Specific times
          </Chip>
        </div>

        {mode === 'weekly' ? (
          <>
            <fieldset>
              <legend className="text-sm font-medium text-gray-800 dark:text-foreground">Days</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {weekdays.map((day) => (
                  <Chip key={day.value} active={days.includes(day.value)} onClick={() => setDays(days.includes(day.value) ? days.filter((value) => value !== day.value) : [...days, day.value])}>
                    {day.label}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-medium text-gray-800 dark:text-foreground">Start times (WAT)</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {times.map((value) => (
                  <Chip key={value} active onClick={() => setTimes(times.filter((item) => item !== value))}>
                    {value} ×
                  </Chip>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <Input type="time" aria-label="Add a start time" value={newTime} onChange={(event) => setNewTime(event.target.value)} />
                <Button variant="secondary" className="flex-none" onClick={addTime} disabled={!newTime}>
                  Add
                </Button>
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <Field label="For how many weeks" htmlFor="slot-weeks">
                <Select id="slot-weeks" value={weeks} onChange={(event) => setWeeks(event.target.value)}>
                  {Array.from({ length: 8 }, (_, index) => index + 1).map((value) => (
                    <option key={value} value={value}>
                      {value} {value === 1 ? 'week' : 'weeks'}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Starting (optional)" htmlFor="slot-from">
                <Input id="slot-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
              </Field>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
              <Input type="date" aria-label="Date" value={date} onChange={(event) => setDate(event.target.value)} />
              <Input type="time" aria-label="Time" value={time} onChange={(event) => setTime(event.target.value)} />
              <Button
                variant="secondary"
                disabled={!date || !time}
                onClick={() => {
                  const value = `${date}T${time}`;
                  if (!once.includes(value)) setOnce([...once, value].sort().slice(0, 100));
                  setTime('');
                }}
              >
                Add
              </Button>
            </div>
            {once.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {once.map((value) => (
                  <Chip key={value} active onClick={() => setOnce(once.filter((item) => item !== value))}>
                    {formatDateTime(new Date(`${value}:00+01:00`))} ×
                  </Chip>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">Add a date and time (WAT), then tap Add. Repeat for each time.</p>
            )}
          </>
        )}

        <p className="text-xs text-gray-500">Times that overlap ones you already have are skipped. Times in the past are ignored.</p>
        <Button block loading={add.isPending} disabled={mode === 'weekly' ? days.length === 0 || times.length === 0 : once.length === 0} onClick={() => add.mutate(undefined)}>
          Add times
        </Button>
      </div>
    </Sheet>
  );
}
