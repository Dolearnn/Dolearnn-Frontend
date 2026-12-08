'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import { getMeta, manage, type Loose, type Subject } from '@/lib/api/admissions';
import { useCan } from '@/components/admissions/auth';
import { Button, Field, Input, Notice, Select, Sheet, StatusPill, Textarea, VerificationBadge } from '@/components/admissions/ui';
import { errorMessage, formatDateTime, institutionTypeLabel, label, ownershipLabel, sourceTypeLabel, verificationLabel } from '@/lib/admissions';
import { useToast } from '@/hooks/use-toast';

/*
 * Shared pieces for the data side of the admissions console: the source
 * picker, the verify control and its history, subject-rule editors and a few
 * API calls that lib/api/admissions.ts does not wrap yet.
 */

const send = <T,>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown) =>
  apiFetch<T>(`/admissions/manage${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });

export const manageExtra = {
  updateFaculty: (id: string, input: Loose) => send<Loose>('PUT', `/faculties/${id}`, input),
  deleteDepartment: (id: string) => send<Loose>('DELETE', `/departments/${id}`),
  updateFact: (id: string, input: Loose) => send<Loose>('PUT', `/facts/${id}`, input),
  updateAnnouncement: (id: string, input: Loose) => send<Loose>('PUT', `/announcements/${id}`, input),
  updateSource: (id: string, input: Loose) => send<Loose>('PUT', `/sources/${id}`, input),
};

export const ENTITY_TYPES = ['INSTITUTION', 'OFFERING', 'REQUIREMENT', 'CUTOFF', 'FORMULA', 'FACT', 'ANNOUNCEMENT'] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

export const STATUS_LABEL: Record<string, string> = { DRAFT: 'Draft', PUBLISHED: 'Published', ARCHIVED: 'Archived' };
export const statusTone = (status: string) => (status === 'PUBLISHED' ? 'green' : status === 'DRAFT' ? 'amber' : 'gray') as 'green' | 'amber' | 'gray';

/* ---------------------------------------------------------------------------
 * Small helpers
 * ------------------------------------------------------------------------- */

/** "" becomes null, other text is trimmed. */
export const textOrNull = (value: string | null | undefined) => {
  const trimmed = (value ?? '').trim();
  return trimmed ? trimmed : null;
};

/** "" becomes null, otherwise a number (NaN also becomes null). */
export const numberOrNull = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const toDateInput = (value: string | Date | null | undefined) => (value ? new Date(value).toISOString().slice(0, 10) : '');

export const splitLines = (value: string) =>
  value
    .split(/\n|;/)
    .map((item) => item.trim())
    .filter(Boolean);

export function useSessions() {
  return useQuery({ queryKey: ['adm', 'manage', 'sessions'], queryFn: manage.sessions, staleTime: 5 * 60_000 });
}

export function useSubjects() {
  return useQuery({ queryKey: ['adm', 'manage', 'subjects'], queryFn: manage.subjects, staleTime: 5 * 60_000 });
}

/** Runs a write, shows a toast and refreshes everything under ['adm']. */
export function useAdmWrite<TInput, TResult = unknown>(fn: (input: TInput) => Promise<TResult>, success?: string | ((result: TResult) => string), onDone?: (result: TResult) => void) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: (result) => {
      if (success) toast({ title: typeof success === 'function' ? success(result) : success });
      queryClient.invalidateQueries({ queryKey: ['adm'] });
      onDone?.(result);
    },
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });
}

export function Pager({ page, total, pageSize, onChange }: { page: number; total: number; pageSize: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <Button variant="small" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span className="text-sm tabular-nums text-gray-600 dark:text-muted-foreground">
        Page {page} of {pages}
      </span>
      <Button variant="small" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </div>
  );
}

/** A delete button that asks first. */
export function DeleteButton({ onConfirm, what, loading, disabled }: { onConfirm: () => void; what: string; loading?: boolean; disabled?: boolean }) {
  return (
    <Button
      variant="smallDanger"
      loading={loading}
      disabled={disabled}
      aria-label={`Delete ${what}`}
      onClick={() => {
        if (window.confirm(`Delete ${what}? This cannot be undone.`)) onConfirm();
      }}
    >
      <Trash2 className="h-4 w-4" aria-hidden />
      <span className="sr-only sm:not-sr-only">Delete</span>
    </Button>
  );
}

/* ---------------------------------------------------------------------------
 * Sources
 * ------------------------------------------------------------------------- */

export const emptySource = { title: '', url: '', sourceType: 'OFFICIAL_WEBSITE', publisher: '', accessedAt: new Date().toISOString().slice(0, 10), notes: '' };

export function sourcePayload(form: typeof emptySource) {
  return {
    title: form.title.trim(),
    url: textOrNull(form.url),
    sourceType: form.sourceType,
    publisher: textOrNull(form.publisher),
    accessedAt: form.accessedAt,
    notes: textOrNull(form.notes),
  };
}

/** Create or edit a data source. */
export function SourceForm({ initial, sourceId, onSaved, onCancel }: { initial?: Partial<typeof emptySource>; sourceId?: string; onSaved: (source: Loose) => void; onCancel?: () => void }) {
  const [form, setForm] = useState({ ...emptySource, ...initial });
  const save = useAdmWrite((input: ReturnType<typeof sourcePayload>) => (sourceId ? manageExtra.updateSource(sourceId, input) : manage.createSource(input)), sourceId ? 'Source updated' : 'Source added', onSaved);
  const set = (key: keyof typeof emptySource) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));
  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 p-3 dark:border-border">
      <Field label="Title" hint="What the document or page is, e.g. 'UNILAG 2025/2026 admission brochure'.">
        <Input value={form.title} onChange={set('title')} maxLength={200} />
      </Field>
      <Field label="Web address (https)" hint="Leave empty for a printed brochure.">
        <Input type="url" inputMode="url" value={form.url} onChange={set('url')} placeholder="https://" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type">
          <Select value={form.sourceType} onChange={set('sourceType')}>
            {Object.entries(sourceTypeLabel).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Date you looked at it">
          <Input type="date" value={form.accessedAt} onChange={set('accessedAt')} />
        </Field>
      </div>
      <Field label="Publisher (optional)">
        <Input value={form.publisher} onChange={set('publisher')} maxLength={120} />
      </Field>
      <Field label="Notes (optional)">
        <Textarea value={form.notes} onChange={set('notes')} maxLength={1000} className="min-h-[72px]" />
      </Field>
      <div className="grid gap-2 sm:flex">
        <Button variant="smallPrimary" loading={save.isPending} disabled={form.title.trim().length < 3 || !form.accessedAt} onClick={() => save.mutate(sourcePayload(form))}>
          {sourceId ? 'Save source' : 'Add source'}
        </Button>
        {onCancel && (
          <Button variant="small" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}

/** Choose a source by searching; a new one can be added in place. */
export function SourcePicker({ value, onChange, required, label: text = 'Source' }: { value: string; onChange: (sourceId: string) => void; required?: boolean; label?: string }) {
  const canWrite = useCan('data.write');
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(timer);
  }, [q]);
  const sources = useQuery({ queryKey: ['adm', 'manage', 'sources', 'picker', debounced], queryFn: () => manage.sources({ q: debounced, pageSize: 50 }) });
  const items = sources.data?.items ?? [];

  return (
    <div className="space-y-2">
      <Field label={required ? `${text} (required)` : `${text} (optional)`} hint={required ? 'Every requirement, cut-off and formula must say where it came from.' : undefined}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <Input type="search" aria-label="Search sources" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search sources" />
          <Select aria-label={text} value={value} onChange={(event) => onChange(event.target.value)}>
            <option value="">{sources.isLoading ? 'Loading…' : required ? 'Choose a source' : 'No source'}</option>
            {value && !items.some((item) => item.id === value) && <option value={value}>Current source</option>}
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title} ({label(sourceTypeLabel, item.sourceType)})
              </option>
            ))}
          </Select>
        </div>
      </Field>
      {canWrite &&
        (adding ? (
          <SourceForm
            onSaved={(source) => {
              onChange(source.id);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand hover:underline dark:text-accent2-300">
            <Plus className="h-4 w-4" aria-hidden /> Add a new source
          </button>
        ))}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Verification
 * ------------------------------------------------------------------------- */

/** Badge plus "Verify" and "History" buttons for one record. */
export function TrustControls({ entityType, entityId, verification, sourceId, compact, sourceUnknown }: { entityType: EntityType; entityId: string; verification: string; sourceId?: string | null; compact?: boolean; sourceUnknown?: boolean }) {
  const canVerify = useCan('data.verify');
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <VerificationBadge status={verification} />
      {canVerify && (
        <Button variant="small" className={compact ? 'h-9 min-h-[44px] px-2.5 text-xs' : undefined} onClick={() => setVerifyOpen(true)}>
          <ShieldCheck className="h-4 w-4" aria-hidden /> Verify
        </Button>
      )}
      <Button variant="small" className={compact ? 'h-9 min-h-[44px] px-2.5 text-xs' : undefined} onClick={() => setHistoryOpen(true)} aria-label="Verification history">
        <History className="h-4 w-4" aria-hidden />
        <span className="sr-only sm:not-sr-only">History</span>
      </Button>
      <VerifySheet open={verifyOpen} onClose={() => setVerifyOpen(false)} entityType={entityType} entityId={entityId} current={verification} sourceId={sourceId ?? ''} sourceUnknown={sourceUnknown} />
      <HistorySheet open={historyOpen} onClose={() => setHistoryOpen(false)} entityType={entityType} entityId={entityId} />
    </div>
  );
}

export function VerifySheet({ open, onClose, entityType, entityId, current, sourceId, sourceUnknown }: { open: boolean; onClose: () => void; entityType: EntityType; entityId: string; current: string; sourceId: string; sourceUnknown?: boolean }) {
  const [status, setStatus] = useState(current === 'UNVERIFIED' ? 'VERIFIED' : current);
  const [source, setSource] = useState(sourceId);
  const [note, setNote] = useState('');
  const [reviewDueAt, setReviewDueAt] = useState('');
  useEffect(() => {
    if (open) {
      setStatus(current === 'UNVERIFIED' ? 'VERIFIED' : current);
      setSource(sourceId);
      setNote('');
      setReviewDueAt('');
    }
  }, [open, current, sourceId]);
  const verify = useAdmWrite(manage.verify, 'Verification saved', onClose);
  const trusted = status === 'VERIFIED' || status === 'OFFICIAL';

  return (
    <Sheet open={open} onClose={onClose} title="Verify this record">
      <div className="space-y-4">
        <p className="text-sm text-gray-600 dark:text-muted-foreground">
          Currently <span className="font-semibold">{label(verificationLabel, current)}</span>. Check the record against its source before you mark it verified.
        </p>
        <Field label="New status">
          <Select value={status} onChange={(event) => setStatus(event.target.value)}>
            {Object.entries(verificationLabel).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </Select>
        </Field>
        {status === 'OFFICIAL' && <Notice tone="info">Official needs an official source: the institution&apos;s website, brochure or announcement, or JAMB.</Notice>}
        <SourcePicker value={source} onChange={setSource} required={trusted && !sourceUnknown} />
        {sourceUnknown && trusted && !source && <p className="text-xs text-gray-500">Leave it empty to use the source already saved on the record.</p>}
        <Field label="Note (optional)" hint="What you checked, e.g. 'Matched page 14 of the brochure'.">
          <Textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} className="min-h-[72px]" />
        </Field>
        {trusted && (
          <Field label="Check again by (optional)" hint="Defaults to one year from today.">
            <Input type="date" value={reviewDueAt} onChange={(event) => setReviewDueAt(event.target.value)} />
          </Field>
        )}
        <Button
          block
          loading={verify.isPending}
          disabled={trusted && !source && !sourceUnknown}
          onClick={() => verify.mutate({ entityType, entityId, status: status as 'VERIFIED', sourceId: source || null, note: textOrNull(note), reviewDueAt: reviewDueAt || null })}
        >
          Save status
        </Button>
      </div>
    </Sheet>
  );
}

export function HistorySheet({ open, onClose, entityType, entityId }: { open: boolean; onClose: () => void; entityType: EntityType; entityId: string }) {
  const history = useQuery({ queryKey: ['adm', 'manage', 'history', entityType, entityId], queryFn: () => manage.history(entityType, entityId), enabled: open });
  return (
    <Sheet open={open} onClose={onClose} title="Verification history">
      {history.isLoading ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : history.isError ? (
        <Notice tone="danger">{errorMessage(history.error)}</Notice>
      ) : !history.data?.length ? (
        <p className="text-sm text-gray-500">No changes recorded yet.</p>
      ) : (
        <ol className="space-y-3">
          {history.data.map((event) => (
            <li key={event.id} className="rounded-2xl border border-gray-100 p-3 text-sm dark:border-border">
              <div className="flex flex-wrap items-center gap-1.5">
                {event.fromStatus ? <VerificationBadge status={event.fromStatus} /> : <StatusPill>New</StatusPill>}
                <span aria-hidden>→</span>
                <VerificationBadge status={event.toStatus} />
              </div>
              {event.note && <p className="mt-1.5 text-gray-700 dark:text-foreground">{event.note}</p>}
              <p className="mt-1 text-xs text-gray-500">{formatDateTime(event.createdAt)}</p>
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  );
}

/* ---------------------------------------------------------------------------
 * Subject rules (requirements)
 * ------------------------------------------------------------------------- */

export type RuleDraft = { pick: number; from: string[]; label?: string; minGrade?: string };

export const OLEVEL_GRADES = ['A1', 'B2', 'B3', 'C4', 'C5', 'C6', 'D7', 'E8'];

/** Edits a list of "pick N of these subjects" rules. */
export function RulesEditor({ rules, onChange, subjects, kind }: { rules: RuleDraft[]; onChange: (rules: RuleDraft[]) => void; subjects: Subject[]; kind: 'utme' | 'olevel' }) {
  const pool = subjects.filter((subject) => (kind === 'utme' ? subject.isUtme : subject.isOlevel));
  const name = (code: string) => subjects.find((subject) => subject.code === code)?.name ?? code;
  const update = (index: number, patch: Partial<RuleDraft>) => onChange(rules.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)));
  const places = rules.reduce((sum, rule) => sum + rule.pick, 0);

  return (
    <div className="space-y-3">
      {rules.map((rule, index) => (
        <div key={index} className="space-y-2 rounded-2xl border border-gray-200 p-3 dark:border-border">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-gray-900 dark:text-foreground">Rule {index + 1}</p>
            <button type="button" onClick={() => onChange(rules.filter((_, i) => i !== index))} className="flex h-11 w-11 items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-muted" aria-label={`Remove rule ${index + 1}`}>
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Field label="Pick">
              <Input type="number" inputMode="numeric" min={1} max={Math.max(1, rule.from.length)} value={rule.pick} onChange={(event) => update(index, { pick: Math.max(1, Number(event.target.value) || 1) })} />
            </Field>
            {kind === 'olevel' && (
              <Field label="Minimum grade">
                <Select value={rule.minGrade ?? 'C6'} onChange={(event) => update(index, { minGrade: event.target.value })}>
                  {OLEVEL_GRADES.map((grade) => (
                    <option key={grade}>{grade}</option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Label (optional)" className={kind === 'utme' ? 'sm:col-span-2' : undefined}>
              <Input value={rule.label ?? ''} onChange={(event) => update(index, { label: event.target.value })} maxLength={160} placeholder="e.g. Any science subject" />
            </Field>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {rule.from.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => update(index, { from: rule.from.filter((item) => item !== code), pick: Math.min(rule.pick, Math.max(1, rule.from.length - 1)) })}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-brand-50 px-3 text-xs font-semibold text-brand dark:bg-brand/30 dark:text-accent2-300"
                aria-label={`Remove ${name(code)}`}
              >
                {name(code)} <X className="h-3 w-3" aria-hidden />
              </button>
            ))}
          </div>
          <Select
            aria-label="Add a subject to this rule"
            value=""
            onChange={(event) => event.target.value && update(index, { from: [...rule.from, event.target.value] })}
          >
            <option value="">Add a subject…</option>
            {pool
              .filter((subject) => !rule.from.includes(subject.code))
              .map((subject) => (
                <option key={subject.code} value={subject.code}>
                  {subject.name} ({subject.code})
                </option>
              ))}
          </Select>
          {rule.pick > rule.from.length && <p className="text-xs font-medium text-red-600">Pick is more than the subjects listed.</p>}
        </div>
      ))}
      {kind === 'utme' && places > 4 && <Notice tone="danger">The UTME has four subjects, but these rules ask for {places}.</Notice>}
      <Button variant="small" onClick={() => onChange([...rules, kind === 'olevel' ? { pick: 1, from: [], minGrade: 'C6' } : { pick: 1, from: [] }])}>
        <Plus className="h-4 w-4" aria-hidden /> Add rule
      </Button>
    </div>
  );
}

/** Rules ready for the API: empty labels dropped, empty rules removed. */
export function cleanRules(rules: RuleDraft[], kind: 'utme' | 'olevel') {
  return rules
    .filter((rule) => rule.from.length > 0)
    .map((rule) => ({
      pick: rule.pick,
      from: rule.from,
      ...(rule.label?.trim() ? { label: rule.label.trim() } : {}),
      ...(kind === 'olevel' ? { minGrade: rule.minGrade ?? 'C6' } : {}),
    }));
}

/** A small read-only row used in lists: title, meta line and actions. */
export function RecordRow({ title, meta, children, aside }: { title: ReactNode; meta?: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <li className="py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-gray-900 dark:text-foreground">{title}</div>
          {meta && <div className="mt-0.5 text-xs text-gray-500 dark:text-muted-foreground">{meta}</div>}
        </div>
        {aside && <div className="flex-none">{aside}</div>}
      </div>
      {children && <div className="mt-2">{children}</div>}
    </li>
  );
}


/* ---------------------------------------------------------------------------
 * Institution form (create and edit)
 * ------------------------------------------------------------------------- */

export const emptyInstitution = {
  name: '',
  shortName: '',
  slug: '',
  type: 'UNIVERSITY',
  ownership: 'FEDERAL',
  state: '',
  city: '',
  description: '',
  website: '',
  admissionPortal: '',
  email: '',
  phone: '',
  address: '',
  logoUrl: '',
  coverUrl: '',
  yearFounded: '',
  isDemo: false,
  sourceId: '',
};
export type InstitutionDraft = typeof emptyInstitution;

export function institutionDraft(row: Loose): InstitutionDraft {
  const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));
  return {
    name: text(row.name),
    shortName: text(row.shortName),
    slug: text(row.slug),
    type: text(row.type) || 'UNIVERSITY',
    ownership: text(row.ownership) || 'FEDERAL',
    state: text(row.state),
    city: text(row.city),
    description: text(row.description),
    website: text(row.website),
    admissionPortal: text(row.admissionPortal),
    email: text(row.email),
    phone: text(row.phone),
    address: text(row.address),
    logoUrl: text(row.logoUrl),
    coverUrl: text(row.coverUrl),
    yearFounded: text(row.yearFounded),
    isDemo: Boolean(row.isDemo),
    sourceId: text(row.sourceId),
  };
}

export function institutionPayload(form: InstitutionDraft) {
  return {
    name: form.name.trim(),
    shortName: textOrNull(form.shortName),
    ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
    type: form.type,
    ownership: form.ownership,
    state: form.state,
    city: textOrNull(form.city),
    description: textOrNull(form.description),
    website: textOrNull(form.website),
    admissionPortal: textOrNull(form.admissionPortal),
    email: textOrNull(form.email),
    phone: textOrNull(form.phone),
    address: textOrNull(form.address),
    logoUrl: textOrNull(form.logoUrl),
    coverUrl: textOrNull(form.coverUrl),
    yearFounded: numberOrNull(form.yearFounded),
    isDemo: form.isDemo,
    sourceId: form.sourceId || null,
  };
}

export function InstitutionForm({ value, onChange, showSlug }: { value: InstitutionDraft; onChange: (value: InstitutionDraft) => void; showSlug?: boolean }) {
  const { data: meta } = useQuery({ queryKey: ['adm', 'meta'], queryFn: getMeta, staleTime: 10 * 60_000 });
  const set = (key: keyof InstitutionDraft) => (event: { target: { value: string } }) => onChange({ ...value, [key]: event.target.value });
  return (
    <div className="space-y-3">
      <Field label="Full name">
        <Input value={value.name} onChange={set('name')} maxLength={200} placeholder="e.g. University of Lagos" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Short name (optional)">
          <Input value={value.shortName} onChange={set('shortName')} maxLength={30} placeholder="e.g. UNILAG" />
        </Field>
        {showSlug && (
          <Field label="Web address" hint="Lowercase letters, numbers and dashes.">
            <Input value={value.slug} onChange={set('slug')} maxLength={120} />
          </Field>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type">
          <Select value={value.type} onChange={set('type')}>
            {Object.entries(institutionTypeLabel).map(([key, text]) => (
              <option key={key} value={key}>
                {text}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Ownership">
          <Select value={value.ownership} onChange={set('ownership')}>
            {Object.entries(ownershipLabel).map(([key, text]) => (
              <option key={key} value={key}>
                {text}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="State">
          <Select value={value.state} onChange={set('state')}>
            <option value="">Choose a state</option>
            {meta?.states.map((state) => (
              <option key={state}>{state}</option>
            ))}
          </Select>
        </Field>
        <Field label="City or town (optional)">
          <Input value={value.city} onChange={set('city')} maxLength={80} />
        </Field>
      </div>
      <Field label="Description (optional)">
        <Textarea value={value.description} onChange={set('description')} maxLength={4000} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Official website (https)">
          <Input type="url" inputMode="url" value={value.website} onChange={set('website')} placeholder="https://" />
        </Field>
        <Field label="Admission portal (https)">
          <Input type="url" inputMode="url" value={value.admissionPortal} onChange={set('admissionPortal')} placeholder="https://" />
        </Field>
        <Field label="Email (optional)">
          <Input type="email" inputMode="email" value={value.email} onChange={set('email')} maxLength={200} />
        </Field>
        <Field label="Phone (optional)">
          <Input type="tel" inputMode="tel" value={value.phone} onChange={set('phone')} maxLength={40} />
        </Field>
        <Field label="Logo image (https, optional)">
          <Input type="url" inputMode="url" value={value.logoUrl} onChange={set('logoUrl')} placeholder="https://" />
        </Field>
        <Field label="Year founded (optional)">
          <Input type="number" inputMode="numeric" value={value.yearFounded} onChange={set('yearFounded')} min={1900} max={new Date().getFullYear()} />
        </Field>
      </div>
      <Field label="Address (optional)">
        <Input value={value.address} onChange={set('address')} maxLength={300} />
      </Field>
      <SourcePicker value={value.sourceId} onChange={(sourceId) => onChange({ ...value, sourceId })} />
      <label className="flex min-h-[44px] items-center gap-3 text-sm text-gray-800 dark:text-foreground">
        <input type="checkbox" className="h-5 w-5 rounded border-gray-300" checked={value.isDemo} onChange={(event) => onChange({ ...value, isDemo: event.target.checked })} />
        Sample data for testing (shown with a &ldquo;Sample data&rdquo; label everywhere)
      </label>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Institution chooser and cut-off form
 * ------------------------------------------------------------------------- */

/** Searchable institution select for console forms and filters. */
export function InstitutionSelect({ value, onChange, label: text = 'Institution', allowAll }: { value: string; onChange: (id: string) => void; label?: string; allowAll?: string }) {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(timer);
  }, [q]);
  const list = useQuery({ queryKey: ['adm', 'manage', 'institutions', 'select', debounced], queryFn: () => manage.institutions({ q: debounced, pageSize: 100 }) });
  const items = list.data?.items ?? [];
  return (
    <Field label={text}>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Input type="search" aria-label="Search institutions" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search" />
        <Select aria-label={text} value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">{allowAll ?? 'Choose an institution'}</option>
          {value && !items.some((item) => item.id === value) && <option value={value}>Selected institution</option>}
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
      </div>
    </Field>
  );
}

const CUTOFF_KINDS: Record<string, string> = {
  NATIONAL_MINIMUM: 'National minimum (JAMB)',
  INSTITUTION_MINIMUM: 'Institution minimum',
  DEPARTMENTAL: 'Departmental cut-off',
  MERIT: 'Merit list',
  CATCHMENT: 'Catchment',
  ELDS: 'Educationally less developed states',
  SUPPLEMENTARY: 'Supplementary',
  ADMITTED_LOWEST: 'Lowest score admitted',
};

/** Create or edit one cut-off. Pass `institutionId` to fix the institution. */
export function CutoffForm({ initial, institutionId: fixedInstitution, onDone, onCancel }: { initial?: Loose | null; institutionId?: string; onDone: () => void; onCancel?: () => void }) {
  const sessions = useSessions();
  const [form, setForm] = useState({
    kind: (initial?.kind as string) ?? 'DEPARTMENTAL',
    scoreType: (initial?.scoreType as string) ?? 'UTME',
    institutionType: (initial?.institutionType as string) ?? 'UNIVERSITY',
    institutionId: (initial?.institutionId as string) ?? fixedInstitution ?? '',
    offeringId: (initial?.offeringId as string) ?? '',
    sessionId: (initial?.sessionId as string) ?? '',
    value: initial?.value !== undefined && initial?.value !== null ? String(initial.value) : '',
    maxScore: initial?.maxScore ? String(initial.maxScore) : '',
    label: (initial?.label as string) ?? '',
    notes: (initial?.notes as string) ?? '',
    sourceId: (initial?.sourceId as string) ?? '',
  });
  const national = form.kind === 'NATIONAL_MINIMUM';
  const institution = useQuery({
    queryKey: ['adm', 'manage', 'institution', form.institutionId],
    queryFn: () => manage.institution(form.institutionId),
    enabled: Boolean(form.institutionId) && !national,
  });
  const offerings: Loose[] = institution.data?.offerings ?? [];
  const save = useAdmWrite(
    (input: Loose) => (initial?.id ? manage.updateCutoff(initial.id, input) : manage.createCutoff(input)),
    initial?.id ? 'Cut-off saved. It needs verifying again.' : 'Cut-off added',
    onDone,
  );
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const defaultMax = form.scoreType === 'UTME' ? 400 : 100;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Kind">
          <Select value={form.kind} onChange={(event) => setForm((current) => ({ ...current, kind: event.target.value, ...(event.target.value === 'NATIONAL_MINIMUM' ? { scoreType: 'UTME' } : {}), ...(event.target.value === 'INSTITUTION_MINIMUM' ? { offeringId: '' } : {}) }))}>
            {Object.entries(CUTOFF_KINDS).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Score type">
          <Select value={form.scoreType} onChange={set('scoreType')} disabled={national}>
            <option value="UTME">UTME (out of 400)</option>
            <option value="AGGREGATE">Aggregate</option>
            <option value="POST_UTME">Post-UTME</option>
          </Select>
        </Field>
      </div>
      {national ? (
        <Field label="Applies to">
          <Select value={form.institutionType} onChange={set('institutionType')}>
            {Object.entries(institutionTypeLabel).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <>
          {!fixedInstitution && <InstitutionSelect value={form.institutionId} onChange={(institutionId) => setForm((current) => ({ ...current, institutionId, offeringId: '' }))} />}
          {form.kind !== 'INSTITUTION_MINIMUM' && (
            <Field label="Course" hint="Leave as 'Whole institution' for a cut-off that is not tied to one course.">
              <Select value={form.offeringId} onChange={set('offeringId')} disabled={!form.institutionId}>
                <option value="">Whole institution</option>
                {offerings.map((offering) => (
                  <option key={offering.id} value={offering.id}>
                    {offering.course.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Session">
          <Select value={form.sessionId} onChange={set('sessionId')}>
            <option value="">Choose</option>
            {sessions.data?.map((session) => (
              <option key={session.id} value={session.id}>
                {session.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Cut-off mark">
          <Input type="number" inputMode="decimal" min={0} value={form.value} onChange={set('value')} />
        </Field>
        <Field label="Out of" hint={form.scoreType === 'UTME' ? 'UTME is always 400.' : `Defaults to ${defaultMax}.`}>
          <Input type="number" inputMode="numeric" min={1} value={form.scoreType === 'UTME' ? '400' : form.maxScore} disabled={form.scoreType === 'UTME'} onChange={set('maxScore')} placeholder={String(defaultMax)} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Label (optional)" hint="e.g. 'Merit list 1' or 'Catchment: Lagos'.">
          <Input value={form.label} onChange={set('label')} maxLength={120} />
        </Field>
        <Field label="Notes (optional)">
          <Input value={form.notes} onChange={set('notes')} maxLength={1000} />
        </Field>
      </div>
      <SourcePicker value={form.sourceId} onChange={(sourceId) => setForm((current) => ({ ...current, sourceId }))} required />
      <div className="grid gap-2 sm:flex">
        <Button
          loading={save.isPending}
          disabled={!form.sessionId || form.value === '' || !form.sourceId || (!national && !form.institutionId)}
          onClick={() =>
            save.mutate({
              kind: form.kind,
              scoreType: national ? 'UTME' : form.scoreType,
              institutionType: national ? form.institutionType : null,
              institutionId: national ? null : form.institutionId,
              offeringId: national || form.kind === 'INSTITUTION_MINIMUM' ? null : form.offeringId || null,
              sessionId: form.sessionId,
              value: Number(form.value),
              maxScore: form.scoreType === 'UTME' ? 400 : numberOrNull(form.maxScore),
              label: textOrNull(form.label),
              notes: textOrNull(form.notes),
              sourceId: form.sourceId,
            })
          }
        >
          {initial?.id ? 'Save cut-off' : 'Add cut-off'}
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}
