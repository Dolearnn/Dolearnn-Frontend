'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { manage, type Loose, type Subject } from '@/lib/api/admissions';
import { useCan } from '@/components/admissions/auth';
import { Toggle, useAdmAction } from '@/components/admissions/ops-kit';
import { Button, Card, ErrorState, Field, Input, LoadingCards, Notice, PageTitle, SectionTitle, Select, Sheet, StatusPill } from '@/components/admissions/ui';
import { errorMessage, formatDate, staffRoleLabel } from '@/lib/admissions';
import { naira } from '@/lib/money';

/** Every field of the backend settings schema (src/features/admissions/settings.ts), with its limits. */
const fields = [
  { key: 'platformFeePercent', label: 'Platform fee (%)', hint: 'Share of each paid consultation DoLearnn keeps.', min: 0, max: 100, step: 0.5, group: 'Consultations' },
  { key: 'minConsultationPrice', label: 'Lowest consultation price (₦)', hint: 'Consultants choose a price between the lowest and highest.', min: 0, group: 'Consultations' },
  { key: 'maxConsultationPrice', label: 'Highest consultation price (₦)', min: 0, group: 'Consultations' },
  { key: 'holdMinutes', label: 'Payment hold (minutes)', hint: 'How long an unpaid booking keeps its time. 5 to 120.', min: 5, max: 120, group: 'Bookings' },
  { key: 'minNoticeHours', label: 'Minimum notice (hours)', hint: 'Learners cannot book a time sooner than this.', min: 0, max: 168, group: 'Bookings' },
  { key: 'cancellationWindowHours', label: 'Full refund if cancelled at least (hours before)', min: 0, max: 168, group: 'Bookings' },
  { key: 'rescheduleWindowHours', label: 'Rescheduling closes (hours before)', min: 0, max: 168, group: 'Bookings' },
  { key: 'maxReschedules', label: 'Reschedules allowed per booking', min: 0, max: 10, group: 'Bookings' },
  { key: 'aiDailyMessagesFree', label: 'Analyst questions per day, free plan', hint: '0 turns the limit off.', min: 0, max: 1000, group: 'Admissions analyst' },
  { key: 'aiDailyMessagesPro', label: 'Analyst questions per day, Pro', hint: '0 turns the limit off.', min: 0, max: 5000, group: 'Admissions analyst' },
] as const;

type Key = (typeof fields)[number]['key'];

export default function ManageSettingsPage() {
  const canStaff = useCan('staff.manage');
  const canData = useCan('data.read');
  return (
    <div className="space-y-8">
      <PageTitle title="Settings" description="Opening to learners, consultation rules, analyst limits, staff access and reference data." />
      <LaunchStageCard />
      <SettingsForm />
      {canStaff && <Staff />}
      {canData && <Sessions />}
      {canData && <Subjects />}
    </div>
  );
}

const stages = [
  { value: 'CLOSED', title: 'Coming soon', body: 'Learners see only the coming-soon page with the "Tell me when it opens" form.' },
  { value: 'DIRECTORY', title: 'Step A: requirements', body: 'Universities, courses, course requirements and JAMB subjects. Cut-offs, the calculator, accounts and advisers stay closed.' },
  { value: 'OPEN', title: 'Step B: fully open', body: 'Everything, including cut-offs, the calculator, eligibility checks and recommendations. Advisers appear only once one is approved.' },
] as const;

function LaunchStageCard() {
  const canEdit = useCan('settings.manage');
  const query = useQuery({ queryKey: ['adm', 'manage', 'settings'], queryFn: manage.settings });
  const [stage, setStage] = useState<string>('');
  useEffect(() => {
    if (query.data) setStage(query.data.launchStage ?? 'CLOSED');
  }, [query.data]);
  const save = useAdmAction(() => manage.saveSettings({ launchStage: stage }), 'Opening stage saved. Learners see it within a minute.');
  const current = query.data?.launchStage ?? 'CLOSED';

  return (
    <Card>
      <SectionTitle title="Opening to learners" description="What learners can open. Staff always see everything. Add ?as=learner to any admissions address to see it as a learner does." />
      <fieldset className="grid gap-2 sm:grid-cols-3" disabled={!canEdit || query.isLoading}>
        <legend className="sr-only">Opening stage</legend>
        {stages.map((option) => (
          <label
            key={option.value}
            className={`flex cursor-pointer flex-col gap-1 rounded-2xl border p-3.5 text-left transition-colors ${stage === option.value ? 'border-brand bg-brand/[0.04] dark:border-accent2-400 dark:bg-muted' : 'border-gray-200 hover:border-gray-300 dark:border-border'}`}
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-gray-950 dark:text-foreground">
              <input type="radio" name="launch-stage" value={option.value} checked={stage === option.value} onChange={() => setStage(option.value)} className="h-4 w-4 accent-brand" />
              {option.title}
              {current === option.value && <StatusPill tone="green">Live</StatusPill>}
            </span>
            <span className="text-xs leading-relaxed text-gray-600 dark:text-muted-foreground">{option.body}</span>
          </label>
        ))}
      </fieldset>
      {canEdit ? (
        <Button
          className="mt-4 w-full sm:w-auto"
          disabled={!stage || stage === current}
          loading={save.isPending}
          onClick={() => {
            const chosen = stages.find((option) => option.value === stage);
            if (chosen && window.confirm(`Change what learners see to "${chosen.title}"?`)) save.mutate(undefined);
          }}
        >
          Save opening stage
        </Button>
      ) : (
        <p className="mt-3 text-xs text-gray-500">Only an admissions super admin can change this.</p>
      )}
    </Card>
  );
}

function SettingsForm() {
  const canEdit = useCan('settings.manage');
  const query = useQuery({ queryKey: ['adm', 'manage', 'settings'], queryFn: manage.settings });
  const [values, setValues] = useState<Record<Key, string> | null>(null);
  useEffect(() => {
    if (query.data) setValues(Object.fromEntries(fields.map((field) => [field.key, String(query.data[field.key] ?? '')])) as Record<Key, string>);
  }, [query.data]);
  const save = useAdmAction(
    () => manage.saveSettings(Object.fromEntries(fields.map((field) => [field.key, Number(values![field.key])]))),
    'Settings saved',
  );

  if (query.isLoading || !values) return query.isError ? <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} /> : <LoadingCards count={2} />;
  const groups = Array.from(new Set(fields.map((field) => field.group)));
  const fee = Number(values.platformFeePercent);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(undefined);
      }}
    >
      {!canEdit && <Notice tone="info">Only an admissions super admin can change these settings.</Notice>}
      {groups.map((group) => (
        <Card key={group}>
          <SectionTitle title={group} />
          <div className="grid gap-4 sm:grid-cols-2">
            {fields
              .filter((field) => field.group === group)
              .map((field) => (
                <Field key={field.key} label={field.label} htmlFor={`setting-${field.key}`} hint={'hint' in field ? field.hint : undefined}>
                  <Input
                    id={`setting-${field.key}`}
                    type="number"
                    inputMode="decimal"
                    required
                    disabled={!canEdit}
                    min={field.min}
                    max={'max' in field ? field.max : undefined}
                    step={'step' in field ? field.step : 1}
                    value={values[field.key]}
                    onChange={(event) => setValues((current) => ({ ...current!, [field.key]: event.target.value }))}
                  />
                </Field>
              ))}
          </div>
          {group === 'Consultations' && Number.isFinite(fee) && (
            <p className="mt-3 text-xs text-gray-500">
              Example: on a {naira(10000)} session, DoLearnn keeps {naira((10000 * fee) / 100)} and the consultant earns {naira(10000 - (10000 * fee) / 100)}.
            </p>
          )}
        </Card>
      ))}
      {canEdit && (
        <Button type="submit" loading={save.isPending} className="w-full sm:w-auto">
          Save settings
        </Button>
      )}
    </form>
  );
}

function Staff() {
  const query = useQuery({ queryKey: ['adm', 'manage', 'staff'], queryFn: manage.staff });
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('DATA_MANAGER');
  const grant = useAdmAction(() => manage.grantStaff(email.trim(), role), 'Access granted', () => setEmail(''));
  const revoke = useAdmAction((userId: string) => manage.revokeStaff(userId), 'Access removed');

  return (
    <section>
      <SectionTitle title="Staff" description="Who can use this console. Platform admins always have full access." />
      {query.isLoading ? (
        <LoadingCards count={1} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <ul className="divide-y divide-gray-100 dark:divide-border">
              {query.data?.platformAdmins.map((admin: Loose) => (
                <li key={admin.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-gray-900 dark:text-foreground">{admin.name}</span>
                    <span className="block truncate text-xs text-gray-500">{admin.email}</span>
                  </span>
                  <StatusPill tone="violet">Platform admin</StatusPill>
                </li>
              ))}
              {query.data?.staff.map((entry: Loose) => (
                <li key={entry.userId} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-gray-900 dark:text-foreground">{entry.user?.name}</span>
                    <span className="block truncate text-xs text-gray-500">
                      {entry.user?.email} · {staffRoleLabel[entry.role] ?? entry.role} · since {formatDate(entry.createdAt)}
                    </span>
                  </span>
                  <Button
                    variant="smallDanger"
                    loading={revoke.isPending && revoke.variables === entry.userId}
                    onClick={() => {
                      if (window.confirm(`Remove ${entry.user?.name}'s console access?`)) revoke.mutate(entry.userId);
                    }}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
            {query.data?.staff.length === 0 && <p className="pt-2 text-sm text-gray-500">No other staff yet.</p>}
          </Card>
          <Card>
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                grant.mutate(undefined);
              }}
            >
              <Field label="Email of their DoLearnn account" htmlFor="staff-email" hint="They must already have an account.">
                <Input id="staff-email" type="email" autoComplete="off" required value={email} onChange={(event) => setEmail(event.target.value)} />
              </Field>
              <Field label="Role" htmlFor="staff-role">
                <Select id="staff-role" value={role} onChange={(event) => setRole(event.target.value)}>
                  {Object.entries(staffRoleLabel).map(([value, text]) => (
                    <option key={value} value={value}>
                      {text}
                    </option>
                  ))}
                </Select>
              </Field>
              <ul className="space-y-1 text-xs text-gray-500">
                <li>Data manager: edits and verifies institutions, courses, requirements and cut-offs.</li>
                <li>Support agent: consultants, bookings, refunds, learner look-ups and tickets.</li>
                <li>Super admin: everything, including settings, staff and the audit log.</li>
              </ul>
              <Button type="submit" block loading={grant.isPending}>
                Give access
              </Button>
            </form>
          </Card>
        </div>
      )}
    </section>
  );
}

function Sessions() {
  const canWrite = useCan('data.write');
  const query = useQuery({ queryKey: ['adm', 'manage', 'sessions'], queryFn: manage.sessions });
  const [year, setYear] = useState('');
  const create = useAdmAction(() => manage.createSession(Number(year)), 'Session added', () => setYear(''));
  const setCurrent = useAdmAction((id: string) => manage.setCurrentSession(id), 'Current session changed');

  return (
    <section>
      <SectionTitle title="Academic sessions" description="The current session is the one learners are applying for. Requirements and cut-offs are stored per session." />
      <Card>
        {query.isLoading ? (
          <LoadingCards count={1} />
        ) : query.isError ? (
          <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-border">
            {query.data?.map((session) => (
              <li key={session.id} className="flex min-h-[52px] items-center justify-between gap-3 py-2">
                <span className="font-display font-semibold tabular-nums text-gray-950 dark:text-foreground">{session.name}</span>
                {session.isCurrent ? (
                  <StatusPill tone="green">Current</StatusPill>
                ) : (
                  canWrite && (
                    <Button
                      variant="small"
                      loading={setCurrent.isPending && setCurrent.variables === session.id}
                      onClick={() => {
                        if (window.confirm(`Make ${session.name} the current session? Eligibility checks and recommendations will use it.`)) setCurrent.mutate(session.id);
                      }}
                    >
                      Make current
                    </Button>
                  )
                )}
              </li>
            ))}
          </ul>
        )}
        {canWrite && (
          <form
            className="mt-4 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              create.mutate(undefined);
            }}
          >
            <Input type="number" inputMode="numeric" aria-label="Start year" placeholder="Start year, e.g. 2027" min={2000} value={year} required onChange={(event) => setYear(event.target.value)} />
            <Button type="submit" variant="secondary" loading={create.isPending} className="flex-none">
              Add
            </Button>
          </form>
        )}
      </Card>
    </section>
  );
}

function Subjects() {
  const canWrite = useCan('data.write');
  const query = useQuery({ queryKey: ['adm', 'manage', 'subjects'], queryFn: manage.subjects });
  const [editing, setEditing] = useState<Partial<Subject> & { aliases?: string[]; sortOrder?: number } | null>(null);

  return (
    <section>
      <SectionTitle
        title="Subjects"
        description="Codes used in requirements, results and formulas."
        action={
          canWrite ? (
            <Button variant="smallPrimary" onClick={() => setEditing({})}>
              Add a subject
            </Button>
          ) : undefined
        }
      />
      <Card>
        {query.isLoading ? (
          <LoadingCards count={1} />
        ) : query.isError ? (
          <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-border">
            {query.data?.map((subject) => (
              <li key={subject.code}>
                <button type="button" disabled={!canWrite} onClick={() => setEditing(subject)} className="flex min-h-[52px] w-full items-center justify-between gap-3 py-2 text-left disabled:cursor-default">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-gray-900 dark:text-foreground">
                      {subject.name} <span className="font-mono text-xs text-gray-500">{subject.code}</span>
                    </span>
                    {(subject as Loose).aliases?.length > 0 && <span className="block truncate text-xs text-gray-500">Also: {(subject as Loose).aliases.join(', ')}</span>}
                  </span>
                  <span className="flex flex-none gap-1">
                    {subject.isUtme && <StatusPill tone="blue">UTME</StatusPill>}
                    {subject.isOlevel && <StatusPill tone="gray">O&apos;Level</StatusPill>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {editing && <SubjectSheet subject={editing as Loose} onClose={() => setEditing(null)} />}
    </section>
  );
}

function SubjectSheet({ subject, onClose }: { subject: Loose; onClose: () => void }) {
  const existing = Boolean(subject.code);
  const [form, setForm] = useState({
    code: subject.code ?? '',
    name: subject.name ?? '',
    aliases: (subject.aliases ?? []).join(', '),
    isUtme: subject.isUtme ?? true,
    isOlevel: subject.isOlevel ?? true,
    sortOrder: String(subject.sortOrder ?? 0),
  });
  const save = useAdmAction(
    () =>
      manage.saveSubject({
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        aliases: form.aliases
          .split(',')
          .map((alias: string) => alias.trim())
          .filter((alias: string) => alias.length >= 2),
        isUtme: form.isUtme,
        isOlevel: form.isOlevel,
        sortOrder: Number(form.sortOrder) || 0,
      }),
    'Subject saved',
    onClose,
  );
  return (
    <Sheet open onClose={onClose} title={existing ? `Edit ${subject.name}` : 'New subject'}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(undefined);
        }}
      >
        <Field label="Code" htmlFor="subject-code" hint={existing ? 'Codes cannot change once used.' : '2 to 6 letters, e.g. LIT.'}>
          <Input id="subject-code" value={form.code} required disabled={existing} pattern="[A-Za-z]{2,6}" onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))} />
        </Field>
        <Field label="Name" htmlFor="subject-name">
          <Input id="subject-name" value={form.name} required minLength={2} maxLength={80} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
        </Field>
        <Field label="Other names" htmlFor="subject-aliases" hint="Separated by commas, e.g. Maths, General Mathematics. Up to 10.">
          <Input id="subject-aliases" value={form.aliases} onChange={(event) => setForm((current) => ({ ...current, aliases: event.target.value }))} />
        </Field>
        <Field label="Order" htmlFor="subject-order">
          <Input id="subject-order" type="number" inputMode="numeric" min={0} max={1000} value={form.sortOrder} onChange={(event) => setForm((current) => ({ ...current, sortOrder: event.target.value }))} />
        </Field>
        <Toggle checked={form.isUtme} onChange={(isUtme) => setForm((current) => ({ ...current, isUtme }))} label="Offered in the UTME" />
        <Toggle checked={form.isOlevel} onChange={(isOlevel) => setForm((current) => ({ ...current, isOlevel }))} label="Offered at O'Level" />
        <Button type="submit" block loading={save.isPending}>
          Save subject
        </Button>
      </form>
    </Sheet>
  );
}
