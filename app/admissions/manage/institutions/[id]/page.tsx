'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Copy, ExternalLink, FlaskConical, Pencil, Plus } from 'lucide-react';
import { manage, type AggregateResult, type Loose } from '@/lib/api/admissions';
import { useCan } from '@/components/admissions/auth';
import { AggregateSteps } from '@/components/admissions/data-views';
import {
  CutoffForm,
  DeleteButton,
  InstitutionForm,
  OLEVEL_GRADES,
  RecordRow,
  RulesEditor,
  STATUS_LABEL,
  SourcePicker,
  TrustControls,
  cleanRules,
  institutionDraft,
  institutionPayload,
  manageExtra,
  numberOrNull,
  splitLines,
  statusTone,
  textOrNull,
  toDateInput,
  useAdmWrite,
  useSessions,
  useSubjects,
  type InstitutionDraft,
  type RuleDraft,
} from '@/components/admissions/manage-kit';
import { Button, Card, Chip, DemoTag, ErrorState, Field, Input, LoadingCards, Notice, SectionTitle, Select, StatusPill, Tabs, Textarea } from '@/components/admissions/ui';
import { cutoffKindLabel, errorMessage, examBodyLabel, factKindLabel, formatDate, institutionTypeLabel, label, ownershipLabel, score, scoreTypeLabel } from '@/lib/admissions';
import { naira } from '@/lib/money';

type Tab = 'profile' | 'courses' | 'cutoffs' | 'formulas' | 'facts';

export default function ManageInstitutionPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>('profile');
  const query = useQuery({ queryKey: ['adm', 'manage', 'institution', id], queryFn: () => manage.institution(id) });

  if (query.isLoading) return <LoadingCards count={3} />;
  if (query.isError || !query.data) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  const institution = query.data;

  return (
    <div className="space-y-5">
      <Link href="/admissions/manage/institutions" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-brand dark:text-muted-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All institutions
      </Link>
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill tone={statusTone(institution.status)}>{STATUS_LABEL[institution.status] ?? institution.status}</StatusPill>
          {institution.isDemo && <DemoTag />}
          <span className="text-xs text-gray-500">
            {label(ownershipLabel, institution.ownership)} {label(institutionTypeLabel, institution.type).toLowerCase()} · {institution.state}
          </span>
        </div>
        <h1 className="font-display text-[22px] font-semibold leading-tight tracking-tight text-gray-950 [text-wrap:balance] dark:text-foreground">{institution.name}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <TrustControls entityType="INSTITUTION" entityId={institution.id} verification={institution.effectiveVerification ?? institution.verification} sourceId={institution.sourceId} />
          {institution.status === 'PUBLISHED' && (
            <Link href={`/admissions/universities/${institution.slug}`} className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand hover:underline dark:text-accent2-300">
              Public page <ExternalLink className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </div>
      </header>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'profile', label: 'Profile' },
          { key: 'courses', label: 'Courses', count: institution.offerings.length },
          { key: 'cutoffs', label: 'Cut-offs' },
          { key: 'formulas', label: 'Formulas', count: institution.formulas.length },
          { key: 'facts', label: 'Fees and facts', count: institution.facts.length },
        ]}
      />

      {tab === 'profile' && <ProfileTab institution={institution} />}
      {tab === 'courses' && <CoursesTab institution={institution} />}
      {tab === 'cutoffs' && <CutoffsTab institution={institution} />}
      {tab === 'formulas' && <FormulasTab institution={institution} />}
      {tab === 'facts' && <FactsTab institution={institution} />}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Profile, status, faculties
 * ------------------------------------------------------------------------- */

function ProfileTab({ institution }: { institution: Loose }) {
  const router = useRouter();
  const canWrite = useCan('data.write');
  const canDelete = useCan('data.delete');
  const [form, setForm] = useState<InstitutionDraft>(() => institutionDraft(institution));
  useEffect(() => setForm(institutionDraft(institution)), [institution]);
  const save = useAdmWrite((input: Loose) => manage.updateInstitution(institution.id, input), (result: Loose) => (result.verification === 'UNVERIFIED' && institution.verification !== 'UNVERIFIED' ? 'Saved. It needs verifying again.' : 'Saved'));
  const setStatus = useAdmWrite((status: string) => manage.setInstitutionStatus(institution.id, status), (result: Loose) => `Now ${STATUS_LABEL[result.status]?.toLowerCase() ?? result.status}`);
  const remove = useAdmWrite(() => manage.deleteInstitution(institution.id), 'Institution deleted', () => router.push('/admissions/manage/institutions'));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Card>
        <SectionTitle title="Profile" description="Editing a verified profile sends it back to 'not yet verified'." />
        <fieldset disabled={!canWrite} className="space-y-4">
          <InstitutionForm value={form} onChange={setForm} showSlug />
          {canWrite && (
            <Button block loading={save.isPending} disabled={form.name.trim().length < 3 || !form.state} onClick={() => save.mutate(institutionPayload(form))}>
              Save profile
            </Button>
          )}
        </fieldset>
      </Card>
      <div className="space-y-4">
        <Card>
          <SectionTitle title="Publishing" />
          <p className="text-sm text-gray-600 dark:text-muted-foreground">
            Only published institutions appear on the public site. Archive one to hide it without losing its history.
          </p>
          {canWrite && (
            <div className="mt-3 grid gap-2">
              {institution.status !== 'PUBLISHED' && (
                <Button loading={setStatus.isPending && setStatus.variables === 'PUBLISHED'} onClick={() => setStatus.mutate('PUBLISHED')}>
                  Publish
                </Button>
              )}
              {institution.status !== 'DRAFT' && (
                <Button variant="secondary" loading={setStatus.isPending && setStatus.variables === 'DRAFT'} onClick={() => setStatus.mutate('DRAFT')}>
                  Move back to draft
                </Button>
              )}
              {institution.status !== 'ARCHIVED' && (
                <Button variant="secondary" loading={setStatus.isPending && setStatus.variables === 'ARCHIVED'} onClick={() => setStatus.mutate('ARCHIVED')}>
                  Archive
                </Button>
              )}
            </div>
          )}
          {canDelete && (
            <div className="mt-4 border-t border-gray-100 pt-4 dark:border-border">
              <p className="mb-2 text-xs text-gray-500">Deleting removes its courses, cut-offs and formulas too. Only possible when it is not published and no learner data uses it.</p>
              <DeleteButton what={institution.name} loading={remove.isPending} disabled={institution.status === 'PUBLISHED'} onConfirm={() => remove.mutate(undefined)} />
            </div>
          )}
        </Card>
        <FacultiesCard institution={institution} />
      </div>
    </div>
  );
}

function FacultiesCard({ institution }: { institution: Loose }) {
  const canWrite = useCan('data.write');
  const [facultyName, setFacultyName] = useState('');
  const [departmentName, setDepartmentName] = useState('');
  const [departmentFaculty, setDepartmentFaculty] = useState('');
  const addFaculty = useAdmWrite((name: string) => manage.createFaculty(institution.id, { name }), 'Faculty added', () => setFacultyName(''));
  const removeFaculty = useAdmWrite(manage.deleteFaculty, 'Faculty deleted');
  const addDepartment = useAdmWrite((input: Loose) => manage.createDepartment(institution.id, input), 'Department added', () => setDepartmentName(''));
  const removeDepartment = useAdmWrite(manageExtra.deleteDepartment, 'Department deleted');
  const loose: Loose[] = institution.departments ?? [];

  return (
    <Card>
      <SectionTitle title="Faculties and departments" />
      {institution.faculties.length === 0 && loose.length === 0 && <p className="text-sm text-gray-500">None yet.</p>}
      <ul className="divide-y divide-gray-100 dark:divide-border">
        {institution.faculties.map((faculty: Loose) => (
          <RecordRow
            key={faculty.id}
            title={faculty.name}
            meta={faculty.departments.length ? `${faculty.departments.length} departments` : 'No departments'}
            aside={canWrite ? <DeleteButton what={faculty.name} loading={removeFaculty.isPending && removeFaculty.variables === faculty.id} onConfirm={() => removeFaculty.mutate(faculty.id)} /> : undefined}
          >
            {faculty.departments.length > 0 && (
              <ul className="space-y-1">
                {faculty.departments.map((department: Loose) => (
                  <li key={department.id} className="flex items-center justify-between gap-2 rounded-xl bg-gray-50 px-3 py-1 text-sm dark:bg-muted/40">
                    {department.name}
                    {canWrite && <DeleteButton what={department.name} onConfirm={() => removeDepartment.mutate(department.id)} />}
                  </li>
                ))}
              </ul>
            )}
          </RecordRow>
        ))}
        {loose.map((department) => (
          <RecordRow key={department.id} title={department.name} meta="Department without a faculty" aside={canWrite ? <DeleteButton what={department.name} onConfirm={() => removeDepartment.mutate(department.id)} /> : undefined} />
        ))}
      </ul>
      {canWrite && (
        <div className="mt-4 space-y-4 border-t border-gray-100 pt-4 dark:border-border">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <Field label="New faculty">
              <Input value={facultyName} onChange={(event) => setFacultyName(event.target.value)} maxLength={160} placeholder="e.g. Faculty of Science" />
            </Field>
            <Button variant="small" loading={addFaculty.isPending} disabled={facultyName.trim().length < 2} onClick={() => addFaculty.mutate(facultyName.trim())}>
              <Plus className="h-4 w-4" aria-hidden /> Add
            </Button>
          </div>
          <div className="grid gap-2">
            <Field label="New department">
              <Input value={departmentName} onChange={(event) => setDepartmentName(event.target.value)} maxLength={160} placeholder="e.g. Department of Chemistry" />
            </Field>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              <Select aria-label="Faculty for the department" value={departmentFaculty} onChange={(event) => setDepartmentFaculty(event.target.value)}>
                <option value="">No faculty</option>
                {institution.faculties.map((faculty: Loose) => (
                  <option key={faculty.id} value={faculty.id}>
                    {faculty.name}
                  </option>
                ))}
              </Select>
              <Button variant="small" loading={addDepartment.isPending} disabled={departmentName.trim().length < 2} onClick={() => addDepartment.mutate({ name: departmentName.trim(), facultyId: departmentFaculty || null })}>
                <Plus className="h-4 w-4" aria-hidden /> Add
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ---------------------------------------------------------------------------
 * Courses (offerings) and their requirements
 * ------------------------------------------------------------------------- */

function CoursesTab({ institution }: { institution: Loose }) {
  const canWrite = useCan('data.write');
  const canDelete = useCan('data.delete');
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const remove = useAdmWrite(manage.deleteOffering, 'Course removed from this institution');

  return (
    <div className="space-y-4">
      {canWrite && (adding ? <AddOfferingCard institution={institution} onDone={() => setAdding(false)} /> : (
        <Button variant="secondary" onClick={() => setAdding(true)} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden /> Add a course
        </Button>
      ))}
      {institution.offerings.length === 0 ? (
        <Notice tone="info">No courses yet. Add the courses this institution offers, then their requirements.</Notice>
      ) : (
        <ul className="grid gap-3">
          {institution.offerings.map((offering: Loose) => (
            <li key={offering.id}>
              <Card>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-950 dark:text-foreground">{offering.course.name}</p>
                    <p className="text-xs text-gray-500">
                      {[offering.faculty?.name, offering.department?.name, offering.degree, offering.durationYears ? `${offering.durationYears} years` : null, STATUS_LABEL[offering.status]].filter(Boolean).join(' · ')}
                    </p>
                    <p className="mt-1 text-xs text-gray-600 dark:text-muted-foreground">
                      Requirements: {offering.requirements.length ? offering.requirements.map((requirement: Loose) => requirement.session.name).join(', ') : 'none yet'} · <span className="tabular-nums">{offering._count?.cutoffs ?? 0}</span> cut-offs
                    </p>
                  </div>
                  {canDelete && <DeleteButton what={`${offering.course.name} at this institution`} loading={remove.isPending && remove.variables === offering.id} onConfirm={() => remove.mutate(offering.id)} />}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <TrustControls entityType="OFFERING" entityId={offering.id} verification={offering.effectiveVerification ?? offering.verification} sourceId={offering.sourceId} />
                  <Button variant="small" onClick={() => setOpen(open === offering.id ? null : offering.id)} aria-expanded={open === offering.id}>
                    {open === offering.id ? 'Hide requirements' : 'Requirements'}
                  </Button>
                </div>
                {open === offering.id && (
                  <div className="mt-4 border-t border-gray-100 pt-4 dark:border-border">
                    <RequirementsPanel offeringId={offering.id} courseName={offering.course.name} />
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AddOfferingCard({ institution, onDone }: { institution: Loose; onDone: () => void }) {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(timer);
  }, [q]);
  const courses = useQuery({ queryKey: ['adm', 'manage', 'courses', 'picker', debounced], queryFn: () => manage.courses({ q: debounced, pageSize: 100 }) });
  const taken = new Set(institution.offerings.map((offering: Loose) => offering.courseId));
  const [form, setForm] = useState({ courseId: '', facultyId: '', departmentId: '', degree: '', durationYears: '', status: 'PUBLISHED', sourceId: '' });
  const departments: Loose[] = [...institution.faculties.flatMap((faculty: Loose) => faculty.departments), ...(institution.departments ?? [])].filter((department: Loose) => !form.facultyId || department.facultyId === form.facultyId);
  const add = useAdmWrite(manage.createOffering, 'Course added', onDone);
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));

  return (
    <Card>
      <SectionTitle title="Add a course" description="Courses come from the shared course list. Add a missing course on the Courses page first." />
      <div className="space-y-3">
        <Field label="Course">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <Input type="search" aria-label="Search courses" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search" />
            <Select aria-label="Course" value={form.courseId} onChange={set('courseId')}>
              <option value="">Choose a course</option>
              {courses.data?.items
                .filter((course) => !taken.has(course.id))
                .map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.name}
                  </option>
                ))}
            </Select>
          </div>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Faculty (optional)">
            <Select value={form.facultyId} onChange={(event) => setForm((current) => ({ ...current, facultyId: event.target.value, departmentId: '' }))}>
              <option value="">None</option>
              {institution.faculties.map((faculty: Loose) => (
                <option key={faculty.id} value={faculty.id}>
                  {faculty.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Department (optional)">
            <Select value={form.departmentId} onChange={set('departmentId')}>
              <option value="">None</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Degree here (optional)" hint="Only if it differs from the course's usual degree.">
            <Input value={form.degree} onChange={set('degree')} maxLength={40} placeholder="e.g. B.Sc (Ed)" />
          </Field>
          <Field label="Years (optional)">
            <Input type="number" inputMode="numeric" min={1} max={8} value={form.durationYears} onChange={set('durationYears')} />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={set('status')}>
              {Object.entries(STATUS_LABEL).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <SourcePicker value={form.sourceId} onChange={(sourceId) => setForm((current) => ({ ...current, sourceId }))} />
        <div className="grid gap-2 sm:flex">
          <Button
            loading={add.isPending}
            disabled={!form.courseId}
            onClick={() =>
              add.mutate({
                institutionId: institution.id,
                courseId: form.courseId,
                facultyId: form.facultyId || null,
                departmentId: form.departmentId || null,
                degree: textOrNull(form.degree),
                durationYears: numberOrNull(form.durationYears),
                status: form.status,
                sourceId: form.sourceId || null,
              })
            }
          >
            Add course
          </Button>
          <Button variant="secondary" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </div>
    </Card>
  );
}

function RequirementsPanel({ offeringId, courseName }: { offeringId: string; courseName: string }) {
  const canWrite = useCan('data.write');
  const sessions = useSessions();
  const query = useQuery({ queryKey: ['adm', 'manage', 'requirements', offeringId], queryFn: () => manage.requirements(offeringId) });
  const [editing, setEditing] = useState<Loose | 'new' | null>(null);
  const [copyTo, setCopyTo] = useState<Record<string, string>>({});
  const copy = useAdmWrite(({ id, sessionId }: { id: string; sessionId: string }) => manage.copyRequirement(id, sessionId), 'Copied. Check it against the new session before verifying.');
  const remove = useAdmWrite(manage.deleteRequirement, 'Requirement deleted');

  if (query.isLoading) return <p className="text-sm text-gray-500">Loading requirements…</p>;
  if (query.isError) return <Notice tone="danger">{errorMessage(query.error)}</Notice>;
  const rows = query.data ?? [];

  if (editing)
    return (
      <RequirementForm
        offeringId={offeringId}
        courseName={courseName}
        initial={editing === 'new' ? null : editing}
        usedSessions={rows.map((row) => row.sessionId as string)}
        onDone={() => setEditing(null)}
      />
    );

  return (
    <div className="space-y-3">
      {rows.length === 0 ? (
        <p className="text-sm text-gray-500">No requirements yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-border">
          {rows.map((row) => {
            const free = (sessions.data ?? []).filter((session) => !rows.some((other) => other.sessionId === session.id));
            return (
              <RecordRow
                key={row.id}
                title={`${row.session.name}: UTME ${row.minUtmeScore ?? '—'}+, ${row.olevelMinCredits} credits in up to ${row.olevelMaxSittings} sittings`}
                meta={`${(row.utmeRules as Loose[]).length} UTME rules · ${(row.olevelRules as Loose[]).length} O'Level rules · Post-UTME ${row.postUtmeRequired ? 'required' : 'not listed'}${row.source ? ` · ${row.source.title}` : ''}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <TrustControls entityType="REQUIREMENT" entityId={row.id} verification={row.effectiveVerification ?? row.verification} sourceId={row.sourceId} />
                  {canWrite && (
                    <>
                      <Button variant="small" onClick={() => setEditing(row)}>
                        <Pencil className="h-4 w-4" aria-hidden /> Edit
                      </Button>
                      {free.length > 0 && (
                        <span className="flex items-center gap-2">
                          <Select aria-label="Copy to session" className="h-11 w-36" value={copyTo[row.id] ?? ''} onChange={(event) => setCopyTo((current) => ({ ...current, [row.id]: event.target.value }))}>
                            <option value="">Copy to…</option>
                            {free.map((session) => (
                              <option key={session.id} value={session.id}>
                                {session.name}
                              </option>
                            ))}
                          </Select>
                          <Button variant="small" disabled={!copyTo[row.id]} loading={copy.isPending && copy.variables?.id === row.id} onClick={() => copy.mutate({ id: row.id, sessionId: copyTo[row.id] })} aria-label="Copy requirement">
                            <Copy className="h-4 w-4" aria-hidden />
                          </Button>
                        </span>
                      )}
                      <DeleteButton what={`the ${row.session.name} requirement`} loading={remove.isPending && remove.variables === row.id} onConfirm={() => remove.mutate(row.id)} />
                    </>
                  )}
                </div>
                {row.verificationNote && <p className="mt-1 text-xs text-gray-500">{row.verificationNote}</p>}
              </RecordRow>
            );
          })}
        </ul>
      )}
      {canWrite && (
        <Button variant="small" onClick={() => setEditing('new')}>
          <Plus className="h-4 w-4" aria-hidden /> Add requirements for a session
        </Button>
      )}
    </div>
  );
}

const ALL_BODIES = ['WAEC', 'NECO', 'NABTEB', 'WAEC_GCE', 'NECO_GCE'];

function RequirementForm({ offeringId, courseName, initial, usedSessions, onDone }: { offeringId: string; courseName: string; initial: Loose | null; usedSessions: string[]; onDone: () => void }) {
  const sessions = useSessions();
  const subjects = useSubjects();
  const [sessionId, setSessionId] = useState<string>(initial?.sessionId ?? '');
  const [minUtme, setMinUtme] = useState(initial?.minUtmeScore != null ? String(initial.minUtmeScore) : '');
  const [utmeRules, setUtmeRules] = useState<RuleDraft[]>((initial?.utmeRules as RuleDraft[]) ?? [{ pick: 1, from: ['ENG'] }]);
  const [olevelRules, setOlevelRules] = useState<RuleDraft[]>((initial?.olevelRules as RuleDraft[]) ?? [
    { pick: 1, from: ['ENG'], minGrade: 'C6' },
    { pick: 1, from: ['MTH'], minGrade: 'C6' },
  ]);
  const [credits, setCredits] = useState(String(initial?.olevelMinCredits ?? 5));
  const [sittings, setSittings] = useState(String(initial?.olevelMaxSittings ?? 2));
  const [bodies, setBodies] = useState<string[]>((initial?.acceptedBodies as string[]) ?? ALL_BODIES);
  const [postRequired, setPostRequired] = useState(Boolean(initial?.postUtmeRequired));
  const [postMin, setPostMin] = useState(initial?.postUtmeMinScore != null ? String(initial.postUtmeMinScore) : '');
  const [postMax, setPostMax] = useState(initial?.postUtmeMaxScore != null ? String(initial.postUtmeMaxScore) : '');
  const [directEntry, setDirectEntry] = useState<string>(initial?.directEntry ?? '');
  const [conditions, setConditions] = useState<string>(((initial?.otherConditions as string[]) ?? []).join('\n'));
  const [notes, setNotes] = useState<string>(initial?.notes ?? '');
  const [sourceId, setSourceId] = useState<string>(initial?.sourceId ?? '');
  const save = useAdmWrite(manage.saveRequirement, initial ? 'Requirements saved. They need verifying again.' : 'Requirements added', onDone);
  const editingSession = Boolean(initial);
  const subjectList = subjects.data ?? [];

  return (
    <div className="space-y-4">
      <p className="font-semibold text-gray-900 dark:text-foreground">
        {initial ? `Edit ${initial.session.name} requirements` : 'New requirements'} · {courseName}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Session">
          <Select value={sessionId} onChange={(event) => setSessionId(event.target.value)} disabled={editingSession}>
            <option value="">Choose a session</option>
            {sessions.data?.map((session) => (
              <option key={session.id} value={session.id} disabled={!editingSession && usedSessions.includes(session.id)}>
                {session.name}
                {!editingSession && usedSessions.includes(session.id) ? ' (already set)' : ''}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Minimum UTME score (optional)">
          <Input type="number" inputMode="numeric" min={0} max={400} value={minUtme} onChange={(event) => setMinUtme(event.target.value)} />
        </Field>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-gray-900 dark:text-foreground">UTME subject combination</p>
        <RulesEditor kind="utme" rules={utmeRules} onChange={setUtmeRules} subjects={subjectList} />
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-gray-900 dark:text-foreground">O&apos;Level subjects</p>
        <RulesEditor kind="olevel" rules={olevelRules} onChange={setOlevelRules} subjects={subjectList} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Credits needed">
          <Input type="number" inputMode="numeric" min={0} max={9} value={credits} onChange={(event) => setCredits(event.target.value)} />
        </Field>
        <Field label="Most sittings allowed">
          <Input type="number" inputMode="numeric" min={1} max={3} value={sittings} onChange={(event) => setSittings(event.target.value)} />
        </Field>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium text-gray-800 dark:text-foreground">Accepted exam bodies</p>
        <div className="flex flex-wrap gap-2">
          {ALL_BODIES.map((body) => (
            <Chip key={body} active={bodies.includes(body)} onClick={() => setBodies((current) => (current.includes(body) ? current.filter((item) => item !== body) : [...current, body]))}>
              {label(examBodyLabel, body)}
            </Chip>
          ))}
        </div>
      </div>
      <label className="flex min-h-[44px] items-center gap-3 text-sm text-gray-800 dark:text-foreground">
        <input type="checkbox" className="h-5 w-5 rounded border-gray-300" checked={postRequired} onChange={(event) => setPostRequired(event.target.checked)} />
        Post-UTME screening required
      </label>
      {postRequired && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Pass mark (optional)">
            <Input type="number" inputMode="decimal" min={0} value={postMin} onChange={(event) => setPostMin(event.target.value)} />
          </Field>
          <Field label="Out of (optional)">
            <Input type="number" inputMode="numeric" min={1} value={postMax} onChange={(event) => setPostMax(event.target.value)} />
          </Field>
        </div>
      )}
      <Field label="Direct entry (optional)">
        <Textarea value={directEntry} onChange={(event) => setDirectEntry(event.target.value)} maxLength={2000} className="min-h-[72px]" />
      </Field>
      <Field label="Other conditions (optional)" hint="One per line, e.g. 'Candidates must be 16 by October'.">
        <Textarea value={conditions} onChange={(event) => setConditions(event.target.value)} className="min-h-[72px]" />
      </Field>
      <Field label="Notes (optional)">
        <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} className="min-h-[72px]" />
      </Field>
      <SourcePicker value={sourceId} onChange={setSourceId} required />
      <div className="grid gap-2 sm:flex">
        <Button
          loading={save.isPending}
          disabled={!sessionId || !sourceId || bodies.length === 0}
          onClick={() =>
            save.mutate({
              offeringId,
              sessionId,
              minUtmeScore: numberOrNull(minUtme),
              utmeRules: cleanRules(utmeRules, 'utme'),
              olevelRules: cleanRules(olevelRules, 'olevel'),
              olevelMinCredits: numberOrNull(credits) ?? 5,
              olevelMaxSittings: numberOrNull(sittings) ?? 2,
              acceptedBodies: bodies,
              postUtmeRequired: postRequired,
              postUtmeMinScore: postRequired ? numberOrNull(postMin) : null,
              postUtmeMaxScore: postRequired ? numberOrNull(postMax) : null,
              directEntry: textOrNull(directEntry),
              otherConditions: splitLines(conditions),
              notes: textOrNull(notes),
              sourceId,
            })
          }
        >
          Save requirements
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Cut-offs
 * ------------------------------------------------------------------------- */

function CutoffsTab({ institution }: { institution: Loose }) {
  const canWrite = useCan('data.write');
  const [editing, setEditing] = useState<Loose | 'new' | null>(null);
  const query = useQuery({ queryKey: ['adm', 'manage', 'cutoffs', 'institution', institution.id], queryFn: () => manage.cutoffs({ institutionId: institution.id, pageSize: 100 }) });
  const remove = useAdmWrite(manage.deleteCutoff, 'Cut-off deleted');

  return (
    <div className="space-y-4">
      {canWrite &&
        (editing ? (
          <Card>
            <SectionTitle title={editing === 'new' ? 'Add a cut-off' : 'Edit cut-off'} description={editing !== 'new' ? 'Saving sends a verified cut-off back to "not yet verified".' : undefined} />
            <CutoffForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} institutionId={institution.id} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />
          </Card>
        ) : (
          <Button variant="secondary" onClick={() => setEditing('new')} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" aria-hidden /> Add a cut-off
          </Button>
        ))}
      <Card>
        <SectionTitle title="Cut-offs" description="Institution minimums and course cut-offs for every session." />
        {query.isLoading ? (
          <p className="text-sm text-gray-500">Loading…</p>
        ) : query.isError ? (
          <Notice tone="danger">{errorMessage(query.error)}</Notice>
        ) : !query.data?.items.length ? (
          <p className="text-sm text-gray-500">No cut-offs yet.</p>
        ) : (
          <>
            {query.data.total > query.data.items.length && <Notice className="mb-3">Showing the latest {query.data.items.length} of {query.data.total}. Use the Cut-offs page to filter by session.</Notice>}
            <ul className="divide-y divide-gray-100 dark:divide-border">
              {query.data.items.map((cutoff) => (
                <RecordRow
                  key={cutoff.id}
                  title={
                    <span>
                      {cutoff.offering?.course.name ?? 'Whole institution'} · {label(cutoffKindLabel, cutoff.kind)}
                      {cutoff.label ? ` (${cutoff.label})` : ''}
                    </span>
                  }
                  meta={`${cutoff.session.name} · ${label(scoreTypeLabel, cutoff.scoreType)}${cutoff.source ? ` · ${cutoff.source.title}` : ''}`}
                  aside={<span className="font-display text-xl font-semibold tabular-nums text-gray-950 dark:text-foreground">{score(cutoff.value, cutoff.maxScore)}</span>}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <TrustControls entityType="CUTOFF" entityId={cutoff.id} verification={cutoff.effectiveVerification ?? cutoff.verification} sourceId={cutoff.sourceId} />
                    {canWrite && (
                      <>
                        <Button variant="small" onClick={() => setEditing(cutoff)}>
                          <Pencil className="h-4 w-4" aria-hidden /> Edit
                        </Button>
                        <DeleteButton what="this cut-off" loading={remove.isPending && remove.variables === cutoff.id} onConfirm={() => remove.mutate(cutoff.id)} />
                      </>
                    )}
                  </div>
                </RecordRow>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Formulas
 * ------------------------------------------------------------------------- */

type ComponentDraft = {
  key: string;
  label: string;
  input: 'UTME_TOTAL' | 'POST_UTME' | 'OLEVEL_POINTS';
  weight: string;
  max: string;
  count: string;
  subjects: string[];
  mode: 'LISTED' | 'LISTED_PLUS_BEST';
  gradePoints: Record<string, string>;
};

const GRADE_POINT_GRADES = [...OLEVEL_GRADES, 'F9'];

function toDraft(component: Loose): ComponentDraft {
  return {
    key: component.key ?? '',
    label: component.label ?? '',
    input: component.input ?? 'UTME_TOTAL',
    weight: component.weight != null ? String(component.weight) : '',
    max: component.max != null ? String(component.max) : component.input === 'UTME_TOTAL' ? '400' : '100',
    count: component.count != null ? String(component.count) : '5',
    subjects: component.subjects ?? [],
    mode: component.mode ?? 'LISTED_PLUS_BEST',
    gradePoints: Object.fromEntries(Object.entries(component.gradePoints ?? {}).map(([grade, points]) => [grade, String(points)])),
  };
}

function fromDraft(component: ComponentDraft) {
  const base = { key: component.key.trim(), label: component.label.trim(), weight: Number(component.weight) };
  if (component.input === 'OLEVEL_POINTS')
    return {
      ...base,
      input: component.input,
      count: Number(component.count),
      subjects: component.subjects,
      mode: component.mode,
      gradePoints: Object.fromEntries(Object.entries(component.gradePoints).filter(([, points]) => points !== '').map(([grade, points]) => [grade, Number(points)])),
    };
  return { ...base, input: component.input, max: Number(component.max) };
}

function newComponent(input: ComponentDraft['input']): ComponentDraft {
  if (input === 'UTME_TOTAL') return toDraft({ key: 'utme', label: 'UTME', input, max: 400 });
  if (input === 'POST_UTME') return toDraft({ key: 'post', label: 'Post-UTME screening', input, max: 100 });
  return toDraft({ key: 'olevel', label: "O'Level", input, count: 5, subjects: ['ENG', 'MTH'], mode: 'LISTED_PLUS_BEST', gradePoints: {} });
}

function FormulasTab({ institution }: { institution: Loose }) {
  const canWrite = useCan('data.write');
  const [editing, setEditing] = useState<Loose | 'new' | null>(null);
  const remove = useAdmWrite(manage.deleteFormula, 'Formula deleted');

  if (editing) return <FormulaForm institution={institution} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />;
  return (
    <div className="space-y-4">
      {canWrite && (
        <Button variant="secondary" onClick={() => setEditing('new')} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden /> Add a formula
        </Button>
      )}
      <Card>
        <SectionTitle title="Aggregate formulas" description="How this institution combines scores for screening, per session." />
        {institution.formulas.length === 0 ? (
          <p className="text-sm text-gray-500">No formulas yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-border">
            {institution.formulas.map((formula: Loose) => (
              <RecordRow
                key={formula.id}
                title={`${formula.name} · ${formula.session.name}`}
                meta={`${(formula.components as Loose[]).map((component) => `${component.label} ${component.weight}`).join(' + ')} = ${formula.maxScore}${formula.offeringIds?.length ? ` · ${formula.offeringIds.length} courses` : ' · all courses'}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <TrustControls entityType="FORMULA" entityId={formula.id} verification={formula.effectiveVerification ?? formula.verification} sourceId={formula.sourceId} />
                  {canWrite && (
                    <>
                      <Button variant="small" onClick={() => setEditing(formula)}>
                        <Pencil className="h-4 w-4" aria-hidden /> Edit
                      </Button>
                      <DeleteButton what={formula.name} loading={remove.isPending && remove.variables === formula.id} onConfirm={() => remove.mutate(formula.id)} />
                    </>
                  )}
                </div>
              </RecordRow>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function FormulaForm({ institution, initial, onDone }: { institution: Loose; initial: Loose | null; onDone: () => void }) {
  const sessions = useSessions();
  const subjects = useSubjects();
  const [name, setName] = useState<string>(initial?.name ?? '');
  const [sessionId, setSessionId] = useState<string>(initial?.sessionId ?? '');
  const [maxScore, setMaxScore] = useState(initial?.maxScore != null ? String(initial.maxScore) : '100');
  const [rounding, setRounding] = useState<{ mode: string; decimals: string }>({ mode: initial?.rounding?.mode ?? 'NONE', decimals: String(initial?.rounding?.decimals ?? 2) });
  const [components, setComponents] = useState<ComponentDraft[]>(() => ((initial?.components as Loose[]) ?? []).map(toDraft));
  const [offeringIds, setOfferingIds] = useState<string[]>((initial?.offeringIds as string[]) ?? []);
  const [explanation, setExplanation] = useState<string>(initial?.explanation ?? '');
  const [sourceId, setSourceId] = useState<string>(initial?.sourceId ?? '');
  const [sample, setSample] = useState({ utme: '', post: '', grades: '' });
  const [test, setTest] = useState<{ problems: string[]; result: AggregateResult } | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const payloadFormula = useMemo(
    () => ({
      name: name.trim() || 'Draft formula',
      components: components.map(fromDraft),
      rounding: { mode: rounding.mode, decimals: Number(rounding.decimals) || 0 },
      maxScore: Number(maxScore),
    }),
    [name, components, rounding, maxScore],
  );
  useEffect(() => setTest(null), [payloadFormula]);
  const save = useAdmWrite(
    (input: Loose) => (initial ? manage.updateFormula(initial.id, input) : manage.createFormula(input)),
    initial ? 'Formula saved. It needs verifying again.' : 'Formula added',
    onDone,
  );
  const weightTotal = components.reduce((sum, component) => sum + (Number(component.weight) || 0), 0);
  const postComponent = components.find((component) => component.input === 'POST_UTME');
  const update = (index: number, patch: Partial<ComponentDraft>) => setComponents((current) => current.map((component, i) => (i === index ? { ...component, ...patch } : component)));
  const subjectName = (code: string) => subjects.data?.find((subject) => subject.code === code)?.name ?? code;

  async function runTest() {
    setTesting(true);
    setTestError(null);
    try {
      const grades = Object.fromEntries(
        sample.grades
          .split(/[,;\n]/)
          .map((pair) => pair.trim().split(/[\s:=]+/))
          .filter((pair) => pair.length === 2 && pair[0] && pair[1])
          .map(([code, grade]) => [code.toUpperCase(), grade.toUpperCase()]),
      );
      const result = await manage.testFormula({
        formula: payloadFormula,
        utmeTotal: numberOrNull(sample.utme),
        postUtme: sample.post && postComponent ? { score: Number(sample.post), maxScore: Number(postComponent.max) || 100 } : null,
        olevelGrades: Object.keys(grades).length ? grades : null,
      });
      setTest(result);
    } catch (error) {
      setTestError(errorMessage(error));
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <SectionTitle title={initial ? 'Edit formula' : 'New formula'} description="Copy the formula exactly as the institution publishes it, then test it with sample scores before saving." />
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name">
              <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="e.g. Post-UTME screening aggregate" />
            </Field>
            <Field label="Session">
              <Select value={sessionId} onChange={(event) => setSessionId(event.target.value)}>
                <option value="">Choose a session</option>
                {sessions.data?.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Maximum score" hint="The weights should add up to this.">
              <Input type="number" inputMode="decimal" min={1} value={maxScore} onChange={(event) => setMaxScore(event.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Rounding">
                <Select value={rounding.mode} onChange={(event) => setRounding((current) => ({ ...current, mode: event.target.value }))}>
                  <option value="NONE">None</option>
                  <option value="ROUND">Round</option>
                  <option value="FLOOR">Round down</option>
                  <option value="CEIL">Round up</option>
                </Select>
              </Field>
              <Field label="Decimals">
                <Input type="number" inputMode="numeric" min={0} max={4} value={rounding.decimals} onChange={(event) => setRounding((current) => ({ ...current, decimals: event.target.value }))} />
              </Field>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle title="Parts" description={<span>Weights add up to <span className="font-semibold tabular-nums">{weightTotal}</span> of <span className="tabular-nums">{maxScore || '—'}</span>.</span>} />
        <div className="space-y-3">
          {components.map((component, index) => (
            <div key={index} className="space-y-3 rounded-xl border border-gray-200 p-3 dark:border-border">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-gray-900 dark:text-foreground">
                  {component.input === 'UTME_TOTAL' ? 'UTME score' : component.input === 'POST_UTME' ? 'Post-UTME score' : "O'Level grade points"}
                </p>
                <DeleteButton what="this part" onConfirm={() => setComponents((current) => current.filter((_, i) => i !== index))} />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Label">
                  <Input value={component.label} onChange={(event) => update(index, { label: event.target.value })} maxLength={80} />
                </Field>
                <Field label="Key" hint="Short and unique, e.g. utme.">
                  <Input value={component.key} onChange={(event) => update(index, { key: event.target.value })} maxLength={30} />
                </Field>
                <Field label="Weight">
                  <Input type="number" inputMode="decimal" min={0} value={component.weight} onChange={(event) => update(index, { weight: event.target.value })} />
                </Field>
              </div>
              {component.input !== 'OLEVEL_POINTS' ? (
                <Field label="Scored out of">
                  <Input type="number" inputMode="numeric" min={1} value={component.max} onChange={(event) => update(index, { max: event.target.value })} />
                </Field>
              ) : (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Subjects counted">
                      <Input type="number" inputMode="numeric" min={1} max={9} value={component.count} onChange={(event) => update(index, { count: event.target.value })} />
                    </Field>
                    <Field label="Which subjects">
                      <Select value={component.mode} onChange={(event) => update(index, { mode: event.target.value as ComponentDraft['mode'] })}>
                        <option value="LISTED_PLUS_BEST">Listed subjects, then best of the rest</option>
                        <option value="LISTED">Only the listed subjects</option>
                      </Select>
                    </Field>
                  </div>
                  <div>
                    <p className="mb-1.5 text-sm font-medium text-gray-800 dark:text-foreground">Listed subjects</p>
                    <div className="flex flex-wrap gap-1.5">
                      {component.subjects.map((code) => (
                        <button key={code} type="button" onClick={() => update(index, { subjects: component.subjects.filter((item) => item !== code) })} className="inline-flex min-h-[36px] items-center rounded-full bg-brand-50 px-3 text-xs font-semibold text-brand dark:bg-brand/30 dark:text-accent2-300" aria-label={`Remove ${subjectName(code)}`}>
                          {subjectName(code)} ×
                        </button>
                      ))}
                    </div>
                    <Select className="mt-2" aria-label="Add a listed subject" value="" onChange={(event) => event.target.value && update(index, { subjects: [...component.subjects, event.target.value] })}>
                      <option value="">Add a subject…</option>
                      {subjects.data
                        ?.filter((subject) => subject.isOlevel && !component.subjects.includes(subject.code))
                        .map((subject) => (
                          <option key={subject.code} value={subject.code}>
                            {subject.name}
                          </option>
                        ))}
                    </Select>
                  </div>
                  <div>
                    <p className="mb-1.5 text-sm font-medium text-gray-800 dark:text-foreground">Points per grade</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-9">
                      {GRADE_POINT_GRADES.map((grade) => (
                        <label key={grade} className="text-center text-xs font-semibold text-gray-600">
                          {grade}
                          <Input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            className="mt-1 px-2 text-center"
                            value={component.gradePoints[grade] ?? ''}
                            onChange={(event) => update(index, { gradePoints: { ...component.gradePoints, [grade]: event.target.value } })}
                          />
                        </label>
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-gray-500">Leave a grade empty if it scores nothing.</p>
                  </div>
                </div>
              )}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {(['UTME_TOTAL', 'POST_UTME', 'OLEVEL_POINTS'] as const).map((input) => (
              <Button key={input} variant="small" disabled={components.length >= 6} onClick={() => setComponents((current) => [...current, newComponent(input)])}>
                <Plus className="h-4 w-4" aria-hidden /> {input === 'UTME_TOTAL' ? 'UTME' : input === 'POST_UTME' ? 'Post-UTME' : "O'Level"}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle title="Applies to" description="Leave all unticked if the formula covers every course." />
        <div className="grid gap-1 sm:grid-cols-2">
          {institution.offerings.map((offering: Loose) => (
            <label key={offering.id} className="flex min-h-[44px] items-center gap-3 text-sm text-gray-800 dark:text-foreground">
              <input
                type="checkbox"
                className="h-5 w-5 rounded border-gray-300"
                checked={offeringIds.includes(offering.id)}
                onChange={(event) => setOfferingIds((current) => (event.target.checked ? [...current, offering.id] : current.filter((item) => item !== offering.id)))}
              />
              {offering.course.name}
            </label>
          ))}
        </div>
        <Field label="Explanation for learners (optional)" className="mt-3">
          <Textarea value={explanation} onChange={(event) => setExplanation(event.target.value)} maxLength={3000} className="min-h-[72px]" />
        </Field>
        <div className="mt-3">
          <SourcePicker value={sourceId} onChange={setSourceId} required />
        </div>
      </Card>

      <Card>
        <SectionTitle title="Test with sample scores" description="Check the result against a worked example from the brochure." />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="UTME score">
            <Input type="number" inputMode="numeric" min={0} max={400} value={sample.utme} onChange={(event) => setSample((current) => ({ ...current, utme: event.target.value }))} />
          </Field>
          <Field label="Post-UTME score">
            <Input type="number" inputMode="decimal" min={0} value={sample.post} onChange={(event) => setSample((current) => ({ ...current, post: event.target.value }))} disabled={!postComponent} />
          </Field>
          <Field label="O'Level grades" hint="e.g. ENG B3, MTH A1, BIO B2">
            <Input value={sample.grades} onChange={(event) => setSample((current) => ({ ...current, grades: event.target.value }))} />
          </Field>
        </div>
        <Button variant="secondary" className="mt-3 w-full sm:w-auto" loading={testing} disabled={!components.length} onClick={runTest}>
          <FlaskConical className="h-4 w-4" aria-hidden /> Test formula
        </Button>
        {testError && <Notice tone="danger" className="mt-3">{testError}</Notice>}
        {test && (
          <div className="mt-4 space-y-3">
            {test.problems.length > 0 ? (
              <Notice tone="warning" title="Fix these before saving">
                <ul className="list-disc pl-4">
                  {test.problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              </Notice>
            ) : (
              <Notice tone="success">The formula is valid.</Notice>
            )}
            <AggregateSteps result={test.result} />
          </div>
        )}
      </Card>

      <div className="grid gap-2 sm:flex">
        <Button
          loading={save.isPending}
          disabled={!sessionId || !sourceId || name.trim().length < 2 || components.length === 0}
          onClick={() =>
            save.mutate({
              institutionId: institution.id,
              sessionId,
              name: name.trim(),
              offeringIds,
              components: payloadFormula.components,
              rounding: payloadFormula.rounding,
              maxScore: payloadFormula.maxScore,
              explanation: textOrNull(explanation),
              sourceId,
            })
          }
        >
          Save formula
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Facts
 * ------------------------------------------------------------------------- */

const emptyFact = { kind: 'FEES', sessionId: '', title: '', body: '', amountMin: '', amountMax: '', eventDate: '', sortOrder: '0', sourceId: '' };

function FactsTab({ institution }: { institution: Loose }) {
  const canWrite = useCan('data.write');
  const sessions = useSessions();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<typeof emptyFact | null>(null);
  const reset = () => {
    setForm(null);
    setEditingId(null);
  };
  const save = useAdmWrite((input: Loose) => (editingId ? manageExtra.updateFact(editingId, input) : manage.createFact(input)), editingId ? 'Saved' : 'Added', reset);
  const remove = useAdmWrite(manage.deleteFact, 'Deleted');
  const set = (key: keyof typeof emptyFact) => (event: { target: { value: string } }) => setForm((current) => (current ? { ...current, [key]: event.target.value } : current));
  const money = form && (form.kind === 'FEES' || form.kind === 'ACCOMMODATION');

  return (
    <div className="space-y-4">
      {canWrite &&
        (form ? (
          <Card>
            <SectionTitle title={editingId ? 'Edit' : 'Add fees or a fact'} description="Fees must cite a source." />
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Kind">
                  <Select value={form.kind} onChange={set('kind')}>
                    {Object.entries(factKindLabel).map(([value, text]) => (
                      <option key={value} value={value}>
                        {text}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Session (optional)">
                  <Select value={form.sessionId} onChange={set('sessionId')}>
                    <option value="">Any session</option>
                    {sessions.data?.map((session) => (
                      <option key={session.id} value={session.id}>
                        {session.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="Title">
                <Input value={form.title} onChange={set('title')} maxLength={160} placeholder="e.g. First-year school fees" />
              </Field>
              <Field label="Details">
                <Textarea value={form.body} onChange={set('body')} maxLength={6000} />
              </Field>
              {money && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Lowest amount in naira (optional)">
                    <Input type="number" inputMode="numeric" min={0} value={form.amountMin} onChange={set('amountMin')} />
                  </Field>
                  <Field label="Highest amount in naira (optional)">
                    <Input type="number" inputMode="numeric" min={0} value={form.amountMax} onChange={set('amountMax')} />
                  </Field>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Date (optional)">
                  <Input type="date" value={form.eventDate} onChange={set('eventDate')} />
                </Field>
                <Field label="Order (optional)">
                  <Input type="number" inputMode="numeric" min={0} value={form.sortOrder} onChange={set('sortOrder')} />
                </Field>
              </div>
              <SourcePicker value={form.sourceId} onChange={(sourceId) => setForm((current) => (current ? { ...current, sourceId } : current))} required={form.kind === 'FEES'} />
              <div className="grid gap-2 sm:flex">
                <Button
                  loading={save.isPending}
                  disabled={form.title.trim().length < 2 || form.body.trim().length < 2 || (form.kind === 'FEES' && !form.sourceId)}
                  onClick={() =>
                    save.mutate({
                      institutionId: institution.id,
                      sessionId: form.sessionId || null,
                      kind: form.kind,
                      title: form.title.trim(),
                      body: form.body.trim(),
                      amountMin: money ? numberOrNull(form.amountMin) : null,
                      amountMax: money ? numberOrNull(form.amountMax) : null,
                      eventDate: form.eventDate || null,
                      sortOrder: numberOrNull(form.sortOrder) ?? 0,
                      sourceId: form.sourceId || null,
                    })
                  }
                >
                  Save
                </Button>
                <Button variant="secondary" onClick={reset}>
                  Cancel
                </Button>
              </div>
            </div>
          </Card>
        ) : (
          <Button variant="secondary" onClick={() => setForm(emptyFact)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" aria-hidden /> Add fees or a fact
          </Button>
        ))}
      <Card>
        <SectionTitle title="Fees and facts" />
        {institution.facts.length === 0 ? (
          <p className="text-sm text-gray-500">Nothing yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-border">
            {institution.facts.map((fact: Loose) => (
              <RecordRow
                key={fact.id}
                title={fact.title}
                meta={`${label(factKindLabel, fact.kind)}${fact.session ? ` · ${fact.session.name}` : ''}${fact.eventDate ? ` · ${formatDate(fact.eventDate)}` : ''}`}
                aside={
                  fact.amountMin != null || fact.amountMax != null ? (
                    <span className="font-display text-base font-semibold tabular-nums text-gray-950 dark:text-foreground">
                      {fact.amountMin != null && fact.amountMax != null && fact.amountMin !== fact.amountMax ? `${naira(fact.amountMin)} – ${naira(fact.amountMax)}` : naira(fact.amountMin ?? fact.amountMax)}
                    </span>
                  ) : undefined
                }
              >
                <p className="mb-2 line-clamp-2 text-sm text-gray-600 dark:text-muted-foreground">{fact.body}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <TrustControls entityType="FACT" entityId={fact.id} verification={fact.effectiveVerification ?? fact.verification} sourceId={fact.sourceId} />
                  {canWrite && (
                    <>
                      <Button
                        variant="small"
                        onClick={() => {
                          setEditingId(fact.id);
                          setForm({
                            kind: fact.kind,
                            sessionId: fact.sessionId ?? '',
                            title: fact.title,
                            body: fact.body,
                            amountMin: fact.amountMin != null ? String(fact.amountMin) : '',
                            amountMax: fact.amountMax != null ? String(fact.amountMax) : '',
                            eventDate: toDateInput(fact.eventDate),
                            sortOrder: String(fact.sortOrder ?? 0),
                            sourceId: fact.sourceId ?? '',
                          });
                        }}
                      >
                        <Pencil className="h-4 w-4" aria-hidden /> Edit
                      </Button>
                      <DeleteButton what={fact.title} loading={remove.isPending && remove.variables === fact.id} onConfirm={() => remove.mutate(fact.id)} />
                    </>
                  )}
                </div>
              </RecordRow>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
