'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Star, UserRound, Users } from 'lucide-react';
import { manage, type Loose } from '@/lib/api/admissions';
import { Pager, Toggle, opsApi, statusTone, useAdmAction } from '@/components/admissions/ops-kit';
import { Button, Card, Chip, EmptyState, ErrorState, Field, Input, LoadingCards, Notice, PageTitle, Sheet, StatusPill, Tabs, Textarea, cardClass } from '@/components/admissions/ui';
import { consultantStatusLabel, errorMessage, formatDate, label } from '@/lib/admissions';
import { naira } from '@/lib/money';
import { cn } from '@/lib/utils';

type Tab = 'applications' | 'categories' | 'reviews';

export default function ManageConsultantsPage() {
  const [tab, setTab] = useState<Tab>('applications');
  return (
    <div>
      <PageTitle title="Consultants" description="Review applications, manage consultation topics and moderate reviews." />
      <Tabs<Tab>
        className="mb-5"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'applications', label: 'Consultants' },
          { key: 'categories', label: 'Topics' },
          { key: 'reviews', label: 'Reviews' },
        ]}
      />
      {tab === 'applications' && <Applications />}
      {tab === 'categories' && <Categories />}
      {tab === 'reviews' && <Reviews />}
    </div>
  );
}

const statuses = ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'] as const;

function Applications() {
  const [status, setStatus] = useState<string>('PENDING');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Loose | null>(null);
  const query = useQuery({ queryKey: ['adm', 'manage', 'consultants', status, page], queryFn: () => opsApi.consultants(status, page) });

  return (
    <div className="space-y-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {statuses.map((value) => (
          <Chip key={value} active={status === value} onClick={() => { setStatus(value); setPage(1); }}>
            {consultantStatusLabel[value]}
          </Chip>
        ))}
        <Chip active={!status} onClick={() => { setStatus(''); setPage(1); }}>
          All
        </Chip>
      </div>

      {query.isLoading ? (
        <LoadingCards count={3} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={Users} title="Nobody here">
          {status === 'PENDING' ? 'No applications are waiting for review.' : 'No consultants with this status.'}
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {query.data.items.map((consultant) => (
            <li key={consultant.id}>
              <button type="button" onClick={() => setOpen(consultant)} className={cn(cardClass, 'block w-full p-4 text-left transition hover:border-brand/40')}>
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block font-semibold text-gray-950 dark:text-foreground">{consultant.displayName}</span>
                    <span className="block truncate text-xs text-gray-500">
                      {consultant.user.name} · {consultant.user.email}
                    </span>
                  </span>
                  <StatusPill tone={statusTone(consultant.status)}>{label(consultantStatusLabel, consultant.status)}</StatusPill>
                </div>
                <p className="mt-2 text-sm text-gray-700 dark:text-foreground">
                  {consultant.price > 0 ? naira(consultant.price) : 'Free'} · {consultant.sessionMinutes} min ·{' '}
                  {consultant.yearsExperience !== null ? `${consultant.yearsExperience} years` : 'experience not given'}
                  {consultant.experienceVerified ? ' (checked)' : ''}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Applied {formatDate(consultant.createdAt)} · <span className="tabular-nums">{consultant._count.bookings}</span> bookings · <span className="tabular-nums">{consultant._count.reviews}</span> reviews
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} total={query.data?.total ?? 0} pageSize={50} onChange={setPage} />
      {open && <DecisionSheet consultant={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function DecisionSheet({ consultant, onClose }: { consultant: Loose; onClose: () => void }) {
  const [note, setNote] = useState(consultant.statusNote ?? '');
  const [experienceVerified, setExperienceVerified] = useState<boolean>(consultant.experienceVerified);
  const decide = useAdmAction(
    (status: 'APPROVED' | 'REJECTED' | 'SUSPENDED') => manage.decideConsultant(consultant.id, { status, note: note.trim() || null, experienceVerified }),
    (result) => `Saved: ${label(consultantStatusLabel, result.status)}`,
    onClose,
  );

  return (
    <Sheet open onClose={onClose} title={consultant.displayName}>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 flex-none items-center justify-center overflow-hidden rounded-xl bg-brand-50 text-brand">
            {consultant.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={consultant.photoUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <UserRound className="h-6 w-6" aria-hidden />
            )}
          </span>
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-gray-900 dark:text-foreground">{consultant.user.name}</p>
            <p className="truncate text-gray-500">{consultant.user.email}</p>
          </div>
          <StatusPill tone={statusTone(consultant.status)}>{label(consultantStatusLabel, consultant.status)}</StatusPill>
        </div>
        <p className="whitespace-pre-line text-sm text-gray-700 dark:text-foreground">{consultant.bio}</p>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-gray-50 p-2.5 dark:bg-muted/40">
            <dt className="text-xs text-gray-500">Price</dt>
            <dd className="font-display font-semibold tabular-nums">{consultant.price > 0 ? naira(consultant.price) : 'Free'}</dd>
          </div>
          <div className="rounded-xl bg-gray-50 p-2.5 dark:bg-muted/40">
            <dt className="text-xs text-gray-500">Session</dt>
            <dd className="font-display font-semibold tabular-nums">{consultant.sessionMinutes} min</dd>
          </div>
        </dl>
        <div>
          <p className="text-sm font-semibold text-gray-900 dark:text-foreground">Stated experience</p>
          <p className="text-sm text-gray-700 dark:text-foreground">{consultant.yearsExperience !== null ? `${consultant.yearsExperience} years` : 'Not given'}</p>
          {consultant.qualifications.length > 0 ? (
            <ul className="mt-1 list-disc pl-5 text-sm text-gray-700 dark:text-foreground">
              {consultant.qualifications.map((item: string) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">No qualifications listed.</p>
          )}
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-900 dark:text-foreground">Topics</p>
          <p className="text-sm text-gray-700 dark:text-foreground">{consultant.categories.map((item: Loose) => item.name).join(', ') || 'None'}</p>
        </div>
        {consultant.meetingUrl && (
          <p className="break-all text-sm text-gray-700 dark:text-foreground">
            <span className="font-semibold">Default meeting link:</span> {consultant.meetingUrl}
          </p>
        )}

        <Toggle checked={experienceVerified} onChange={setExperienceVerified} label="Experience checked" hint="Only switch on after checking their qualifications and experience yourself. Learners see a badge." />
        <Field label="Note to the consultant" htmlFor="decision-note" hint="Required when you do not approve. Sent to them by notification.">
          <Textarea id="decision-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} />
        </Field>
        <div className="grid gap-2 sm:grid-cols-3">
          <Button loading={decide.isPending && decide.variables === 'APPROVED'} onClick={() => decide.mutate('APPROVED')}>
            {consultant.status === 'APPROVED' ? 'Save' : 'Approve'}
          </Button>
          {consultant.status !== 'APPROVED' && consultant.status !== 'SUSPENDED' && (
            <Button variant="secondary" loading={decide.isPending && decide.variables === 'REJECTED'} onClick={() => decide.mutate('REJECTED')}>
              Ask for changes
            </Button>
          )}
          {consultant.status !== 'SUSPENDED' && (
            <Button variant="danger" loading={decide.isPending && decide.variables === 'SUSPENDED'} onClick={() => decide.mutate('SUSPENDED')}>
              Suspend
            </Button>
          )}
        </div>
        {consultant.status !== 'SUSPENDED' && <p className="text-xs text-gray-500">Suspending takes their free times off sale. Booked sessions stay; handle them from Bookings.</p>}
      </div>
    </Sheet>
  );
}

function Categories() {
  const query = useQuery({ queryKey: ['adm', 'manage', 'categories'], queryFn: manage.categories });
  const [editing, setEditing] = useState<Loose | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="smallPrimary" onClick={() => setEditing({})}>
          Add a topic
        </Button>
      </div>
      {query.isLoading ? (
        <LoadingCards count={3} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {query.data?.map((category) => (
            <li key={category.id}>
              <button type="button" onClick={() => setEditing(category)} className={cn(cardClass, 'block w-full p-4 text-left transition hover:border-brand/40')}>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-gray-950 dark:text-foreground">{category.name}</span>
                  <StatusPill tone={category.active ? 'green' : 'gray'}>{category.active ? 'Shown' : 'Hidden'}</StatusPill>
                </div>
                {category.description && <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">{category.description}</p>}
                <p className="mt-1 text-xs text-gray-500">
                  /{category.slug} · order <span className="tabular-nums">{category.sortOrder}</span> · <span className="tabular-nums">{category._count?.consultants ?? 0}</span> consultants ·{' '}
                  <span className="tabular-nums">{category._count?.bookings ?? 0}</span> bookings
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
      {editing && <CategorySheet category={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function CategorySheet({ category, onClose }: { category: Loose; onClose: () => void }) {
  const [form, setForm] = useState({
    name: category.name ?? '',
    slug: category.slug ?? '',
    description: category.description ?? '',
    sortOrder: String(category.sortOrder ?? 0),
    active: category.active ?? true,
  });
  const save = useAdmAction(
    () =>
      manage.saveCategory(category.id ?? null, {
        name: form.name.trim(),
        slug: form.slug.trim(),
        description: form.description.trim() || null,
        sortOrder: Number(form.sortOrder) || 0,
        active: form.active,
      }),
    'Topic saved',
    onClose,
  );
  const slugFromName = (name: string) =>
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60);

  return (
    <Sheet open onClose={onClose} title={category.id ? 'Edit topic' : 'New topic'}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(undefined);
        }}
      >
        <Field label="Name" htmlFor="cat-name">
          <Input
            id="cat-name"
            value={form.name}
            required
            minLength={3}
            maxLength={80}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value, slug: category.id ? current.slug : slugFromName(event.target.value) }))}
          />
        </Field>
        <Field label="Web address" htmlFor="cat-slug" hint="Lower-case letters, numbers and dashes, 3 to 60 characters.">
          <Input id="cat-slug" value={form.slug} required pattern="[a-z0-9-]{3,60}" onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value }))} />
        </Field>
        <Field label="Description" htmlFor="cat-description">
          <Textarea id="cat-description" value={form.description} maxLength={400} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
        </Field>
        <Field label="Order" htmlFor="cat-order" hint="Lower numbers are listed first.">
          <Input id="cat-order" type="number" inputMode="numeric" min={0} max={1000} value={form.sortOrder} onChange={(event) => setForm((current) => ({ ...current, sortOrder: event.target.value }))} />
        </Field>
        <Toggle checked={form.active} onChange={(active) => setForm((current) => ({ ...current, active }))} label="Show to learners and consultants" />
        <Button type="submit" block loading={save.isPending}>
          Save topic
        </Button>
      </form>
    </Sheet>
  );
}

function Reviews() {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ['adm', 'manage', 'reviews', page], queryFn: () => opsApi.reviews(page) });
  const hide = useAdmAction((input: { id: string; hidden: boolean }) => manage.setReviewHidden(input.id, input.hidden), (result) => (result.hidden ? 'Review hidden' : 'Review shown'));

  if (query.isLoading) return <LoadingCards count={3} />;
  if (query.isError) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  if (!query.data?.items.length) return <EmptyState icon={Star} title="No reviews yet">Learners can review a consultant after a completed session.</EmptyState>;

  return (
    <div className="space-y-3">
      <Notice tone="info">Hide reviews that are abusive, share personal details or are not about the session. Hidden reviews do not count towards the rating.</Notice>
      <ul className="grid gap-3">
        {query.data.items.map((review) => (
          <li key={review.id}>
            <Card className={cn(review.hidden && 'opacity-70')}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-foreground">
                    {review.user?.name} on {review.consultant?.displayName}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-gray-500" aria-label={`${review.rating} out of 5`}>
                    {Array.from({ length: 5 }, (_, star) => (
                      <Star key={star} className={star < review.rating ? 'h-3.5 w-3.5 fill-amber-400 text-amber-400' : 'h-3.5 w-3.5 text-gray-300'} aria-hidden />
                    ))}
                    <span className="ml-1">{formatDate(review.createdAt)}</span>
                  </p>
                </div>
                <Button variant={review.hidden ? 'small' : 'smallDanger'} loading={hide.isPending && hide.variables?.id === review.id} onClick={() => hide.mutate({ id: review.id, hidden: !review.hidden })}>
                  {review.hidden ? 'Show again' : 'Hide'}
                </Button>
              </div>
              {review.comment && <p className="mt-2 text-sm text-gray-700 dark:text-foreground">{review.comment}</p>}
              {review.hidden && <p className="mt-1 text-xs font-medium text-gray-500">Hidden from learners</p>}
            </Card>
          </li>
        ))}
      </ul>
      <Pager page={page} total={query.data.total} pageSize={50} onChange={setPage} />
    </div>
  );
}
