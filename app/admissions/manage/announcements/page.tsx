'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Archive, BellRing, Megaphone, Pencil, Plus, Send } from 'lucide-react';
import { manage, type Loose } from '@/lib/api/admissions';
import { useCan } from '@/components/admissions/auth';
import {
  DeleteButton,
  InstitutionSelect,
  Pager,
  RecordRow,
  STATUS_LABEL,
  SourcePicker,
  TrustControls,
  manageExtra,
  statusTone,
  textOrNull,
  toDateInput,
  useAdmWrite,
  useSessions,
} from '@/components/admissions/manage-kit';
import { Button, Card, Chip, EmptyState, ErrorState, Field, Input, LoadingCards, Notice, PageTitle, SectionTitle, Select, Sheet, StatusPill, Textarea } from '@/components/admissions/ui';
import { announcementKindLabel, errorMessage, formatDate, label } from '@/lib/admissions';

const PAGE_SIZE = 20;
const STATUSES = ['', 'DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
const TRUSTED = ['VERIFIED', 'OFFICIAL'];

const emptyAnnouncement = { institutionId: '', sessionId: '', kind: 'APPLICATION_OPEN', title: '', body: '', eventDate: '', deadline: '', sourceId: '' };
type AnnouncementDraft = typeof emptyAnnouncement;

export default function ManageAnnouncementsPage() {
  const canWrite = useCan('data.write');
  const canDelete = useCan('data.delete');
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('');
  const [institutionId, setInstitutionId] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Loose | 'new' | null>(null);
  useEffect(() => setPage(1), [status, institutionId]);

  const query = useQuery({
    queryKey: ['adm', 'manage', 'announcements', { status, institutionId, page }],
    queryFn: () => manage.announcements({ status: status || undefined, institutionId: institutionId || undefined, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const setAnnouncementStatus = useAdmWrite(
    ({ id, next }: { id: string; next: 'PUBLISHED' | 'ARCHIVED' }) => manage.setAnnouncementStatus(id, next),
    (result: Loose) => {
      if (result.status === 'ARCHIVED') return 'Announcement archived';
      if (result.notified > 0) return `Published. ${result.notified} ${result.notified === 1 ? 'follower was' : 'followers were'} notified.`;
      return result.reason ? `Published. ${result.reason}` : 'Published. No followers to notify.';
    },
  );
  const remove = useAdmWrite(manage.deleteAnnouncement, 'Announcement deleted');

  return (
    <div>
      <PageTitle
        title="Announcements"
        description="Dates and news from institutions: application windows, screening, deadlines and admission lists."
        action={
          canWrite ? (
            <Button onClick={() => setEditing('new')} className="w-full sm:w-auto">
              <Plus className="h-4 w-4" aria-hidden /> New announcement
            </Button>
          ) : undefined
        }
      />

      <Notice tone="info" title="When followers are told" className="mb-4">
        Learners who follow an institution get a notification only when a <span className="font-semibold">verified</span> announcement is published, and only once per announcement. Publishing an unverified one shows it on the institution page without notifying anyone. Verify it, then press publish again to notify. Editing a verified announcement sends it back to not verified.
      </Notice>

      <Card className="mb-4">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((value) => (
              <Chip key={value || 'all'} active={status === value} onClick={() => setStatus(value)}>
                {value ? STATUS_LABEL[value] : 'All'}
              </Chip>
            ))}
          </div>
          <InstitutionSelect value={institutionId} onChange={setInstitutionId} allowAll="All institutions" />
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingCards count={3} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={Megaphone} title="No announcements">
          {status || institutionId ? 'Change the filters to see more.' : 'Add the first one when an institution shares news.'}
        </EmptyState>
      ) : (
        <Card>
          <SectionTitle title={`${query.data.total} announcements`} />
          <ul className="divide-y divide-gray-100 dark:divide-border">
            {query.data.items.map((item) => {
              const verification = (item.effectiveVerification ?? item.verification) as string;
              const trusted = TRUSTED.includes(verification);
              const busy = setAnnouncementStatus.isPending && setAnnouncementStatus.variables?.id === item.id;
              return (
                <RecordRow
                  key={item.id}
                  title={item.title}
                  meta={
                    <span>
                      <Link href={`/admissions/manage/institutions/${item.institution.id}`} className="font-medium text-brand hover:underline dark:text-accent2-300">
                        {item.institution.name}
                      </Link>
                      {` · ${label(announcementKindLabel, item.kind)}`}
                      {item.session ? ` · ${item.session.name}` : ''}
                      {item.eventDate ? ` · on ${formatDate(item.eventDate)}` : ''}
                      {item.deadline ? ` · closes ${formatDate(item.deadline)}` : ''}
                    </span>
                  }
                  aside={
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusPill tone={statusTone(item.status)}>{STATUS_LABEL[item.status] ?? item.status}</StatusPill>
                      {item.notifiedAt && (
                        <StatusPill tone="blue">
                          <BellRing className="mr-1 h-3 w-3" aria-hidden /> Followers told
                        </StatusPill>
                      )}
                    </div>
                  }
                >
                  <p className="line-clamp-3 text-sm text-gray-700 dark:text-foreground">{item.body}</p>
                  {item.source && <p className="mt-1 text-xs text-gray-500">Source: {item.source.title}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <TrustControls entityType="ANNOUNCEMENT" entityId={item.id} verification={verification} sourceId={item.sourceId} />
                    {canWrite && (
                      <>
                        {item.status !== 'PUBLISHED' && (
                          <Button variant="smallPrimary" loading={busy} onClick={() => setAnnouncementStatus.mutate({ id: item.id, next: 'PUBLISHED' })}>
                            <Send className="h-4 w-4" aria-hidden /> Publish
                          </Button>
                        )}
                        {item.status === 'PUBLISHED' && trusted && !item.notifiedAt && (
                          <Button variant="smallPrimary" loading={busy} onClick={() => setAnnouncementStatus.mutate({ id: item.id, next: 'PUBLISHED' })}>
                            <BellRing className="h-4 w-4" aria-hidden /> Notify followers
                          </Button>
                        )}
                        {item.status !== 'ARCHIVED' && (
                          <Button variant="small" loading={busy} onClick={() => setAnnouncementStatus.mutate({ id: item.id, next: 'ARCHIVED' })}>
                            <Archive className="h-4 w-4" aria-hidden /> Archive
                          </Button>
                        )}
                        <Button variant="small" onClick={() => setEditing(item)}>
                          <Pencil className="h-4 w-4" aria-hidden /> Edit
                        </Button>
                      </>
                    )}
                    {canDelete && <DeleteButton what={`"${item.title}"`} loading={remove.isPending && remove.variables === item.id} onConfirm={() => remove.mutate(item.id)} />}
                  </div>
                </RecordRow>
              );
            })}
          </ul>
          <Pager page={page} total={query.data.total} pageSize={PAGE_SIZE} onChange={setPage} />
        </Card>
      )}

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'New announcement' : 'Edit announcement'}>
        {editing && <AnnouncementForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} defaultInstitution={institutionId} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

function draftFrom(row: Loose | null, defaultInstitution: string): AnnouncementDraft {
  if (!row) return { ...emptyAnnouncement, institutionId: defaultInstitution };
  return {
    institutionId: row.institutionId ?? row.institution?.id ?? '',
    sessionId: row.sessionId ?? '',
    kind: row.kind ?? 'OTHER',
    title: row.title ?? '',
    body: row.body ?? '',
    eventDate: toDateInput(row.eventDate),
    deadline: toDateInput(row.deadline),
    sourceId: row.sourceId ?? '',
  };
}

function AnnouncementForm({ initial, defaultInstitution, onDone }: { initial: Loose | null; defaultInstitution: string; onDone: () => void }) {
  const sessions = useSessions();
  const [form, setForm] = useState<AnnouncementDraft>(() => draftFrom(initial, defaultInstitution));
  const set = (key: keyof AnnouncementDraft) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const wasTrusted = initial ? TRUSTED.includes((initial.effectiveVerification ?? initial.verification) as string) : false;
  const save = useAdmWrite(
    (input: Loose) => (initial ? manageExtra.updateAnnouncement(initial.id, input) : manage.createAnnouncement(input)),
    initial ? (wasTrusted ? 'Saved. It needs verifying again before followers are told.' : 'Announcement saved') : 'Announcement saved as a draft',
    onDone,
  );
  const titleLength = form.title.trim().length;
  const bodyLength = form.body.trim().length;
  const valid = Boolean(form.institutionId) && titleLength >= 4 && titleLength <= 160 && bodyLength >= 10 && bodyLength <= 6000;

  return (
    <div className="space-y-3">
      {initial ? (
        <p className="text-sm text-gray-600 dark:text-muted-foreground">
          For <span className="font-semibold">{initial.institution?.name}</span>
        </p>
      ) : (
        <InstitutionSelect value={form.institutionId} onChange={(institutionId) => setForm((current) => ({ ...current, institutionId }))} />
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Kind">
          <Select value={form.kind} onChange={set('kind')}>
            {Object.entries(announcementKindLabel).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Session (optional)">
          <Select value={form.sessionId} onChange={set('sessionId')}>
            <option value="">No session</option>
            {sessions.data?.map((session) => (
              <option key={session.id} value={session.id}>
                {session.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Title" hint={`${titleLength}/160 characters, at least 4.`}>
        <Input value={form.title} onChange={set('title')} maxLength={160} placeholder="e.g. Post-UTME registration opens" />
      </Field>
      <Field label="Details" hint={`${bodyLength}/6000 characters, at least 10. Say exactly what the institution said.`}>
        <Textarea value={form.body} onChange={set('body')} maxLength={6000} className="min-h-[140px]" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Event date (optional)">
          <Input type="date" value={form.eventDate} onChange={set('eventDate')} />
        </Field>
        <Field label="Deadline (optional)">
          <Input type="date" value={form.deadline} onChange={set('deadline')} />
        </Field>
      </div>
      <SourcePicker value={form.sourceId} onChange={(sourceId) => setForm((current) => ({ ...current, sourceId }))} />
      {!form.sourceId && <p className="text-xs text-gray-500">Without a source this announcement cannot be verified, so followers will not be notified.</p>}
      <Button
        block
        loading={save.isPending}
        disabled={!valid}
        onClick={() =>
          save.mutate({
            institutionId: form.institutionId,
            sessionId: form.sessionId || null,
            kind: form.kind,
            title: form.title.trim(),
            body: form.body.trim(),
            eventDate: form.eventDate || null,
            deadline: form.deadline || null,
            sourceId: textOrNull(form.sourceId),
          })
        }
      >
        Save announcement
      </Button>
    </div>
  );
}
