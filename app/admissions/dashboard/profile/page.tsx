'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Pencil, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  addPostUtme,
  addSitting,
  deleteMyData,
  deletePostUtme,
  deleteSitting,
  deleteUtme,
  exportMyData,
  getMeta,
  getProfile,
  listCourses,
  listInstitutions,
  saveProfile,
  saveUtme,
  updateSitting,
  type Loose,
  type Meta,
} from '@/lib/api/admissions';
import { Button, Card, Chip, EmptyState, ErrorState, Field, Input, LoadingCards, Notice, PageTitle, SectionTitle, Select, Sheet } from '@/components/admissions/ui';
import { downloadJson, errorMessage, examBodyLabel, examSeriesLabel, institutionTypeLabel, label, ownershipLabel, sittingStatusLabel } from '@/lib/admissions';
import { useToast } from '@/hooks/use-toast';

const STANDARD_GRADES = ['A1', 'B2', 'B3', 'C4', 'C5', 'C6', 'D7', 'E8', 'F9'];
const NABTEB_GRADES = ['A1', 'A2', 'A3', 'C4', 'C5', 'C6', 'P7', 'P8', 'F9'];
const gradesFor = (body: string) => (body === 'NABTEB' ? NABTEB_GRADES : STANDARD_GRADES);
const thisYear = new Date().getFullYear();

export default function ProfilePage() {
  const profile = useQuery({ queryKey: ['adm', 'profile'], queryFn: getProfile });
  const meta = useQuery({ queryKey: ['adm', 'meta'], queryFn: getMeta, staleTime: 10 * 60_000 });

  if (profile.isLoading || meta.isLoading) return <LoadingCards count={3} />;
  if (profile.isError) return <ErrorState message={errorMessage(profile.error)} onRetry={() => profile.refetch()} />;
  if (meta.isError || !meta.data) return <ErrorState message={errorMessage(meta.error)} onRetry={() => meta.refetch()} />;

  const data = profile.data!;
  if (!data.profile) return <Consent meta={meta.data} />;

  return (
    <div className="space-y-5">
      <PageTitle title="My results and preferences" description="Keep these up to date. Eligibility checks and recommendations use exactly what you enter here." />
      <Utme meta={meta.data} results={data.profile.utme} />
      <Sittings meta={meta.data} sittings={data.profile.sittings} />
      <PostUtme results={data.profile.postUtme} sessions={meta.data.sessions} />
      <Preferences meta={meta.data} profile={data.profile} preferredCourses={data.preferredCourses} />
      <Privacy />
    </div>
  );
}

/* ------------------------------------------------------------------------- */

function Consent({ meta }: { meta: Meta }) {
  const queryClient = useQueryClient();
  const [agreed, setAgreed] = useState(false);
  const [state, setState] = useState('');
  const mutation = useMutation({
    mutationFn: () => saveProfile({ consent: true, stateOfOrigin: state || null }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['adm'] }),
  });
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageTitle title="Create your admissions profile" description="It takes a few minutes. You need your UTME result slip and your O'Level results." />
      <Card>
        <ShieldCheck className="h-7 w-7 text-brand dark:text-accent2-300" aria-hidden />
        <h2 className="mt-2 font-display text-lg font-semibold text-gray-950 dark:text-foreground">How we use your results</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-gray-700 dark:text-foreground">
          <li>We store your UTME, O&apos;Level and Post-UTME results to check eligibility and suggest courses for you.</li>
          <li>We do not share them with institutions, consultants or anyone else. A consultant you book sees only what you write in your booking.</li>
          <li>The admissions analyst reads your results only when you ask it a question.</li>
          <li>Support staff can view them to help you; every view is recorded.</li>
          <li>You can download or delete your admissions data at any time from this page.</li>
        </ul>
        <div className="mt-5 space-y-4">
          <Field label="State of origin (optional)" htmlFor="origin" hint="Some institutions give catchment places by state.">
            <Select id="origin" value={state} onChange={(event) => setState(event.target.value)}>
              <option value="">Prefer not to say</option>
              {meta.states.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </Select>
          </Field>
          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-sm text-gray-800 dark:text-foreground">
            <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="mt-0.5 h-5 w-5 flex-none rounded border-gray-300 accent-[#044272]" />
            I agree that DoLearnn can store and use my results as described above.
          </label>
          {mutation.isError && <Notice tone="danger">{errorMessage(mutation.error)}</Notice>}
          <Button block disabled={!agreed} loading={mutation.isPending} onClick={() => mutation.mutate()}>
            Create my profile
          </Button>
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------------- */

function Utme({ meta, results }: { meta: Meta; results: Loose[] }) {
  const [editing, setEditing] = useState<Loose | null | 'new'>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const remove = useMutation({
    mutationFn: deleteUtme,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['adm'] }),
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });
  const name = (code: string) => meta.subjects.find((subject) => subject.code === code)?.name ?? code;

  return (
    <Card>
      <SectionTitle
        title="UTME"
        description="Your JAMB score and the four subjects you wrote."
        action={
          <Button variant="small" onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" aria-hidden /> Add a UTME result
          </Button>
        }
      />
      {results.length === 0 ? (
        <p className="text-sm text-gray-500">No UTME result yet.</p>
      ) : (
        <ul className="-mx-4 -mb-4 mt-3 divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border sm:-mx-5 sm:-mb-5">
          {results.map((result) => (
            <li key={result.id} className="px-4 py-3.5 sm:px-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-gray-500">UTME {result.examYear}</p>
                  <p className="font-display text-[26px] font-semibold leading-tight tabular-nums tracking-tight text-gray-950 dark:text-foreground">
                    {result.total}
                    <span className="text-sm font-medium text-gray-400">/400</span>
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" aria-label="Edit UTME result" onClick={() => setEditing(result)}>
                    <Pencil className="h-4 w-4" aria-hidden />
                  </Button>
                  <Button variant="ghost" aria-label="Delete UTME result" loading={remove.isPending && remove.variables === result.id} onClick={() => confirm('Delete this UTME result?') && remove.mutate(result.id)}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              </div>
              {result.scores.length > 0 ? (
                <ul className="mt-2 grid grid-cols-2 gap-x-6 sm:grid-cols-4">
                  {result.scores.map((score: Loose) => (
                    <li key={score.subjectCode} className="flex items-baseline justify-between gap-2 border-b border-gray-100 py-1.5 text-[13px] dark:border-border">
                      <span className="truncate text-gray-600 dark:text-muted-foreground">{name(score.subjectCode)}</span>
                      <span className="font-semibold tabular-nums text-gray-950 dark:text-foreground">{score.score}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-amber-700">Add your four subjects so we can check subject combinations.</p>
              )}
            </li>
          ))}
        </ul>
      )}
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add a UTME result' : 'Edit UTME result'}>
        {editing !== null && <UtmeForm meta={meta} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </Card>
  );
}

function UtmeForm({ meta, initial, onDone }: { meta: Meta; initial: Loose | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const utmeSubjects = meta.subjects.filter((subject) => subject.isUtme && subject.code !== 'ENG');
  const initialScores: Array<{ subjectCode: string; score: string }> = [
    { subjectCode: 'ENG', score: String(initial?.scores.find((score: Loose) => score.subjectCode === 'ENG')?.score ?? '') },
    ...(initial?.scores ?? []).filter((score: Loose) => score.subjectCode !== 'ENG').map((score: Loose) => ({ subjectCode: score.subjectCode, score: String(score.score) })),
  ];
  while (initialScores.length < 4) initialScores.push({ subjectCode: '', score: '' });
  const [examYear, setExamYear] = useState(String(initial?.examYear ?? thisYear));
  const [regNumber, setRegNumber] = useState(initial?.regNumber ?? '');
  const [scores, setScores] = useState(initialScores);
  const [totalOnly, setTotalOnly] = useState(initial && initial.scores.length === 0 ? String(initial.total) : '');
  const filled = scores.filter((score) => score.subjectCode && score.score !== '');
  const sum = filled.reduce((total, score) => total + Number(score.score), 0);

  const mutation = useMutation({
    mutationFn: () =>
      saveUtme({
        examYear: Number(examYear),
        regNumber: regNumber.trim() || null,
        scores: filled.map((score) => ({ subjectCode: score.subjectCode, score: Number(score.score) })),
        ...(filled.length < 4 && totalOnly ? { total: Number(totalOnly) } : {}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adm'] });
      onDone();
    },
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Exam year" htmlFor="utme-year">
          <Select id="utme-year" value={examYear} onChange={(event) => setExamYear(event.target.value)}>
            {Array.from({ length: 8 }, (_, index) => thisYear + 1 - index).map((year) => (
              <option key={year}>{year}</option>
            ))}
          </Select>
        </Field>
        <Field label="Reg. number (optional)" htmlFor="utme-reg">
          <Input id="utme-reg" value={regNumber} onChange={(event) => setRegNumber(event.target.value.replace(/[^A-Za-z0-9]/g, ''))} maxLength={20} autoComplete="off" />
        </Field>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-gray-800 dark:text-foreground">Subjects and scores (each out of 100)</legend>
        {scores.map((row, index) => (
          <div key={index} className="grid grid-cols-[1fr_88px] gap-2">
            {index === 0 ? (
              <div className="flex h-11 items-center rounded-xl bg-gray-50 px-3.5 text-sm font-medium text-gray-800 dark:bg-muted/40 dark:text-foreground">Use of English</div>
            ) : (
              <Select
                aria-label={`Subject ${index + 1}`}
                value={row.subjectCode}
                onChange={(event) => setScores((current) => current.map((item, i) => (i === index ? { ...item, subjectCode: event.target.value } : item)))}
              >
                <option value="">Choose a subject</option>
                {utmeSubjects.map((subject) => (
                  <option key={subject.code} value={subject.code} disabled={scores.some((item, i) => i !== index && item.subjectCode === subject.code)}>
                    {subject.name}
                  </option>
                ))}
              </Select>
            )}
            <Input
              aria-label={`Score ${index + 1}`}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              value={row.score}
              onChange={(event) => setScores((current) => current.map((item, i) => (i === index ? { ...item, score: event.target.value } : item)))}
            />
          </div>
        ))}
      </fieldset>
      {filled.length === 4 ? (
        <p className="flex items-center justify-between rounded-xl bg-gray-50 p-3 text-sm dark:bg-muted/40">
          <span>Total</span>
          <span className="font-display text-xl font-semibold tabular-nums">{sum}/400</span>
        </p>
      ) : (
        <Field label="Total (if you do not have the subject scores yet)" htmlFor="utme-total" hint="Subject scores give better checks. With only a total we cannot check your subject combination.">
          <Input id="utme-total" type="number" inputMode="numeric" min={0} max={400} value={totalOnly} onChange={(event) => setTotalOnly(event.target.value)} />
        </Field>
      )}
      {mutation.isError && <Notice tone="danger">{errorMessage(mutation.error)}</Notice>}
      <Button type="submit" block loading={mutation.isPending} disabled={filled.length < 4 && !totalOnly}>
        Save UTME result
      </Button>
    </form>
  );
}

/* ------------------------------------------------------------------------- */

function Sittings({ meta, sittings }: { meta: Meta; sittings: Loose[] }) {
  const [editing, setEditing] = useState<Loose | null | 'new'>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const remove = useMutation({
    mutationFn: deleteSitting,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['adm'] }),
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });
  const name = (code: string) => meta.subjects.find((subject) => subject.code === code)?.name ?? code;

  return (
    <Card>
      <SectionTitle
        title="O'Level sittings"
        description="Add each sitting separately (WAEC, NECO, NABTEB or GCE). We combine them as each course allows."
        action={
          <Button variant="small" onClick={() => setEditing('new')} disabled={sittings.length >= 6}>
            <Plus className="h-4 w-4" aria-hidden /> Add a sitting
          </Button>
        }
      />
      {sittings.length === 0 ? (
        <p className="text-sm text-gray-500">No sittings yet.</p>
      ) : (
        <ul className="-mx-4 -mb-4 mt-3 divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border sm:-mx-5 sm:-mb-5">
          {sittings.map((sitting) => (
            <li key={sitting.id} className="px-4 py-3.5 sm:px-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[15px] font-medium leading-snug text-gray-950 dark:text-foreground">
                    {label(examBodyLabel, sitting.body)} {sitting.examYear}
                    {sitting.examSeries ? ` (${label(examSeriesLabel, sitting.examSeries)})` : ''}
                  </p>
                  <p className="text-xs text-gray-500">
                    {label(sittingStatusLabel, sitting.status)} · {sitting.grades.length} subjects
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" aria-label="Edit sitting" onClick={() => setEditing(sitting)}>
                    <Pencil className="h-4 w-4" aria-hidden />
                  </Button>
                  <Button variant="ghost" aria-label="Delete sitting" loading={remove.isPending && remove.variables === sitting.id} onClick={() => confirm('Delete this sitting?') && remove.mutate(sitting.id)}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              </div>
              {sitting.grades.length > 0 && (
                <ul className="mt-2 grid grid-cols-2 gap-x-6 sm:grid-cols-3">
                  {sitting.grades.map((grade: Loose) => (
                    <li key={grade.subjectCode} className="flex items-baseline justify-between gap-2 border-b border-gray-100 py-1.5 text-[13px] dark:border-border">
                      <span className="truncate text-gray-600 dark:text-muted-foreground">{name(grade.subjectCode)}</span>
                      <span className="font-semibold tabular-nums text-gray-950 dark:text-foreground">{grade.grade}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? "Add an O'Level sitting" : 'Edit sitting'}>
        {editing !== null && <SittingForm meta={meta} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </Card>
  );
}

function SittingForm({ meta, initial, onDone }: { meta: Meta; initial: Loose | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const subjects = meta.subjects.filter((subject) => subject.isOlevel);
  const [body, setBody] = useState(initial?.body ?? 'WAEC');
  const [examYear, setExamYear] = useState(String(initial?.examYear ?? thisYear));
  const [examSeries, setExamSeries] = useState(initial?.examSeries ?? 'MAY_JUNE');
  const [status, setStatus] = useState(initial?.status ?? 'RELEASED');
  const [rows, setRows] = useState<Array<{ subjectCode: string; grade: string }>>(
    initial?.grades?.length ? initial.grades.map((grade: Loose) => ({ subjectCode: grade.subjectCode, grade: grade.grade })) : [{ subjectCode: 'ENG', grade: '' }, { subjectCode: 'MTH', grade: '' }, ...Array.from({ length: 5 }, () => ({ subjectCode: '', grade: '' }))],
  );
  const grades = gradesFor(body);
  const isGce = body.endsWith('_GCE');

  const mutation = useMutation({
    mutationFn: () => {
      const input = {
        body,
        examYear: Number(examYear),
        examSeries: isGce ? null : examSeries || null,
        status,
        grades: status === 'RELEASED' ? rows.filter((row) => row.subjectCode && row.grade) : [],
      };
      return initial ? updateSitting(initial.id, input) : addSitting(input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adm'] });
      onDone();
    },
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Exam" htmlFor="sitting-body" className="col-span-2 sm:col-span-1">
          <Select id="sitting-body" value={body} onChange={(event) => setBody(event.target.value)}>
            {Object.entries(examBodyLabel).map(([value, text]) => (
              <option key={value} value={value}>{text}</option>
            ))}
          </Select>
        </Field>
        <Field label="Year" htmlFor="sitting-year">
          <Select id="sitting-year" value={examYear} onChange={(event) => setExamYear(event.target.value)}>
            {Array.from({ length: 10 }, (_, index) => thisYear + 1 - index).map((year) => (
              <option key={year}>{year}</option>
            ))}
          </Select>
        </Field>
        {!isGce && (
          <Field label="Series" htmlFor="sitting-series">
            <Select id="sitting-series" value={examSeries ?? ''} onChange={(event) => setExamSeries(event.target.value)}>
              {Object.entries(examSeriesLabel).map(([value, text]) => (
                <option key={value} value={value}>{text}</option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Results" htmlFor="sitting-status">
          <Select id="sitting-status" value={status} onChange={(event) => setStatus(event.target.value)}>
            {Object.entries(sittingStatusLabel).map(([value, text]) => (
              <option key={value} value={value}>{text}</option>
            ))}
          </Select>
        </Field>
      </div>

      {status === 'RELEASED' ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-gray-800 dark:text-foreground">Subjects and grades</legend>
          {rows.map((row, index) => (
            <div key={index} className="grid grid-cols-[1fr_84px_44px] gap-2">
              <Select aria-label={`Subject ${index + 1}`} value={row.subjectCode} onChange={(event) => setRows((current) => current.map((item, i) => (i === index ? { ...item, subjectCode: event.target.value } : item)))}>
                <option value="">Choose a subject</option>
                {subjects.map((subject) => (
                  <option key={subject.code} value={subject.code} disabled={rows.some((item, i) => i !== index && item.subjectCode === subject.code)}>
                    {subject.name}
                  </option>
                ))}
              </Select>
              <Select aria-label={`Grade ${index + 1}`} value={row.grade} onChange={(event) => setRows((current) => current.map((item, i) => (i === index ? { ...item, grade: event.target.value } : item)))}>
                <option value="">—</option>
                {grades.map((grade) => (
                  <option key={grade}>{grade}</option>
                ))}
              </Select>
              <button type="button" aria-label="Remove subject" onClick={() => setRows((current) => current.filter((_, i) => i !== index))} className="flex h-11 w-11 items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-muted">
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ))}
          {rows.length < 12 && (
            <Button variant="ghost" onClick={() => setRows((current) => [...current, { subjectCode: '', grade: '' }])}>
              <Plus className="h-4 w-4" aria-hidden /> Add subject
            </Button>
          )}
        </fieldset>
      ) : (
        <Notice tone="info">Awaiting results are counted as pending. Add the grades when they are out.</Notice>
      )}
      {mutation.isError && <Notice tone="danger">{errorMessage(mutation.error)}</Notice>}
      <Button type="submit" block loading={mutation.isPending}>
        Save sitting
      </Button>
    </form>
  );
}

/* ------------------------------------------------------------------------- */

function PostUtme({ results, sessions }: { results: Loose[]; sessions: Meta['sessions'] }) {
  const [adding, setAdding] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const remove = useMutation({
    mutationFn: deletePostUtme,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['adm'] }),
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });
  return (
    <Card>
      <SectionTitle
        title="Post-UTME screening"
        description="Add scores once you have written an institution's screening."
        action={
          <Button variant="small" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" aria-hidden /> Add a score
          </Button>
        }
      />
      {results.length === 0 ? (
        <p className="text-sm text-gray-500">No Post-UTME scores yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-border">
          {results.map((result) => (
            <li key={result.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-gray-950 dark:text-foreground">{result.institution?.name}</p>
                <p className="text-xs text-gray-500">{[result.session?.name, result.screeningType].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-semibold tabular-nums">
                  {result.score}/{result.maxScore}
                </span>
                <Button variant="ghost" aria-label="Delete score" loading={remove.isPending && remove.variables === result.id} onClick={() => confirm('Delete this score?') && remove.mutate(result.id)}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a Post-UTME score">
        {adding && <PostUtmeForm sessions={sessions} onDone={() => setAdding(false)} />}
      </Sheet>
    </Card>
  );
}

function PostUtmeForm({ sessions, onDone }: { sessions: Meta['sessions']; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [institutionId, setInstitutionId] = useState('');
  const [sessionId, setSessionId] = useState(sessions.find((session) => session.isCurrent)?.id ?? '');
  const [score, setScore] = useState('');
  const [maxScore, setMaxScore] = useState('100');
  const [screeningType, setScreeningType] = useState('');
  const institutions = useQuery({ queryKey: ['adm', 'institutions', 'post-utme', q], queryFn: () => listInstitutions({ q, pageSize: 50 }) });
  const mutation = useMutation({
    mutationFn: () => addPostUtme({ institutionId, sessionId: sessionId || null, score: Number(score), maxScore: Number(maxScore), screeningType: screeningType.trim() || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adm'] });
      onDone();
    },
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <Field label="Institution" htmlFor="pu-institution">
        <Input type="search" aria-label="Search institutions" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Type to search" className="mb-2" />
        <Select id="pu-institution" value={institutionId} onChange={(event) => setInstitutionId(event.target.value)} required>
          <option value="">Choose an institution</option>
          {institutions.data?.items.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </Select>
      </Field>
      <Field label="Session" htmlFor="pu-session">
        <Select id="pu-session" value={sessionId} onChange={(event) => setSessionId(event.target.value)}>
          <option value="">Not sure</option>
          {sessions.map((session) => (
            <option key={session.id} value={session.id}>{session.name}</option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Your score" htmlFor="pu-score">
          <Input id="pu-score" type="number" inputMode="decimal" min={0} step="0.01" value={score} onChange={(event) => setScore(event.target.value)} required />
        </Field>
        <Field label="Out of" htmlFor="pu-max">
          <Input id="pu-max" type="number" inputMode="numeric" min={1} max={1000} value={maxScore} onChange={(event) => setMaxScore(event.target.value)} required />
        </Field>
      </div>
      <Field label="Type of screening (optional)" htmlFor="pu-type">
        <Input id="pu-type" value={screeningType} onChange={(event) => setScreeningType(event.target.value)} placeholder="e.g. CBT test, document screening" maxLength={80} />
      </Field>
      {mutation.isError && <Notice tone="danger">{errorMessage(mutation.error)}</Notice>}
      <Button type="submit" block loading={mutation.isPending} disabled={!institutionId || score === ''}>
        Save score
      </Button>
    </form>
  );
}

/* ------------------------------------------------------------------------- */

function Preferences({ meta, profile, preferredCourses }: { meta: Meta; profile: Loose; preferredCourses: Loose[] }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [stateOfOrigin, setStateOfOrigin] = useState<string>(profile.stateOfOrigin ?? '');
  const [states, setStates] = useState<string[]>(profile.preferredStates);
  const [types, setTypes] = useState<string[]>(profile.preferredTypes);
  const [ownership, setOwnership] = useState<string[]>(profile.preferredOwnership);
  const [courses, setCourses] = useState<Loose[]>(preferredCourses);
  const [courseQuery, setCourseQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(courseQuery.trim()), 250);
    return () => clearTimeout(timer);
  }, [courseQuery]);
  const found = useQuery({ queryKey: ['adm', 'courses', 'pref', debounced], queryFn: () => listCourses({ q: debounced, pageSize: 8 }), enabled: debounced.length >= 2 });
  const toggle = (list: string[], value: string, max: number) => (list.includes(value) ? list.filter((item) => item !== value) : list.length >= max ? list : [...list, value]);
  const dirty = useMemo(
    () =>
      stateOfOrigin !== (profile.stateOfOrigin ?? '') ||
      JSON.stringify(states) !== JSON.stringify(profile.preferredStates) ||
      JSON.stringify(types) !== JSON.stringify(profile.preferredTypes) ||
      JSON.stringify(ownership) !== JSON.stringify(profile.preferredOwnership) ||
      JSON.stringify(courses.map((course) => course.id)) !== JSON.stringify(profile.preferredCourseIds),
    [stateOfOrigin, states, types, ownership, courses, profile],
  );
  const mutation = useMutation({
    mutationFn: () =>
      saveProfile({ stateOfOrigin: stateOfOrigin || null, preferredStates: states, preferredTypes: types, preferredOwnership: ownership, preferredCourseIds: courses.map((course) => course.id) }),
    onSuccess: () => {
      toast({ title: 'Preferences saved' });
      queryClient.invalidateQueries({ queryKey: ['adm'] });
    },
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });

  return (
    <Card>
      <SectionTitle title="Preferences" description="Used to sort recommendations. They never change whether you are eligible." />
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-sm font-medium text-gray-800 dark:text-foreground">Courses you are interested in (up to 10)</p>
          {courses.length > 0 && (
            <ul className="mb-2 flex flex-wrap gap-2">
              {courses.map((course) => (
                <li key={course.id}>
                  <button type="button" onClick={() => setCourses((current) => current.filter((item) => item.id !== course.id))} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand px-3.5 text-sm font-medium text-white dark:bg-accent2-500 dark:text-brand" aria-label={`Remove ${course.name}`}>
                    {course.name} <X className="h-4 w-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Input type="search" aria-label="Search courses to add" value={courseQuery} onChange={(event) => setCourseQuery(event.target.value)} placeholder="Search courses to add" disabled={courses.length >= 10} />
          {debounced.length >= 2 && found.data && (
            <ul className="mt-2 flex flex-wrap gap-2">
              {found.data.items.filter((course) => !courses.some((item) => item.id === course.id)).map((course) => (
                <li key={course.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setCourses((current) => (current.length >= 10 ? current : [...current, { id: course.id, name: course.name, slug: course.slug }]));
                      setCourseQuery('');
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-gray-300 px-3.5 text-sm text-gray-800 hover:border-brand dark:border-border dark:text-foreground"
                  >
                    <Plus className="h-4 w-4" aria-hidden /> {course.name}
                  </button>
                </li>
              ))}
              {found.data.items.length === 0 && <li className="text-sm text-gray-500">No course found.</li>}
            </ul>
          )}
        </div>

        <Field label="State of origin" htmlFor="pref-origin">
          <Select id="pref-origin" value={stateOfOrigin} onChange={(event) => setStateOfOrigin(event.target.value)}>
            <option value="">Prefer not to say</option>
            {meta.states.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
        </Field>

        <div>
          <p className="mb-2 text-sm font-medium text-gray-800 dark:text-foreground">States you would like to study in (up to 10)</p>
          <div className="flex flex-wrap gap-2">
            {meta.states.map((name) => (
              <Chip key={name} active={states.includes(name)} onClick={() => setStates((current) => toggle(current, name, 10))}>
                {name}
              </Chip>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-gray-800 dark:text-foreground">Type of institution</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(institutionTypeLabel).map(([value, text]) => (
              <Chip key={value} active={types.includes(value)} onClick={() => setTypes((current) => toggle(current, value, 5))}>
                {text}
              </Chip>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-gray-800 dark:text-foreground">Ownership</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(ownershipLabel).map(([value, text]) => (
              <Chip key={value} active={ownership.includes(value)} onClick={() => setOwnership((current) => toggle(current, value, 3))}>
                {text}
              </Chip>
            ))}
          </div>
        </div>

        <Button block className="sm:w-auto" disabled={!dirty} loading={mutation.isPending} onClick={() => mutation.mutate()}>
          Save preferences
        </Button>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------------- */

function Privacy() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const exportData = useMutation({
    mutationFn: exportMyData,
    onSuccess: (data) => downloadJson('dolearnn-admissions-data.json', data),
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });
  const remove = useMutation({
    mutationFn: deleteMyData,
    onSuccess: () => {
      toast({ title: 'Your admissions data has been deleted' });
      setConfirming(false);
      queryClient.invalidateQueries({ queryKey: ['adm'] });
    },
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });
  return (
    <Card>
      <SectionTitle title="Your data" description="Download everything DoLearnn Admissions holds about you, or delete it." />
      <div className="grid gap-2 sm:flex">
        <Button variant="secondary" loading={exportData.isPending} onClick={() => exportData.mutate()}>
          <Download className="h-4 w-4" aria-hidden /> Download my data
        </Button>
        <Button variant="smallDanger" className="h-11 rounded-xl" onClick={() => setConfirming(true)}>
          <Trash2 className="h-4 w-4" aria-hidden /> Delete my admissions data
        </Button>
      </div>
      <Sheet open={confirming} onClose={() => setConfirming(false)} title="Delete admissions data?">
        <div className="space-y-4">
          <p className="text-sm text-gray-700 dark:text-foreground">
            This deletes your admissions profile, results, eligibility reports, recommendations, analyst conversations and saved items. It cannot be undone. Your bookings and payment records are kept because we need them for refunds and accounting. Your DoLearnn account itself is not deleted.
          </p>
          <Field label='Type "DELETE" to confirm' htmlFor="confirm-delete">
            <Input id="confirm-delete" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" />
          </Field>
          <Button variant="danger" block disabled={typed !== 'DELETE'} loading={remove.isPending} onClick={() => remove.mutate()}>
            Delete permanently
          </Button>
        </div>
      </Sheet>
      {!confirming && remove.isSuccess && <EmptyState title="Deleted">Your admissions data is gone. You can start again at any time.</EmptyState>}
    </Card>
  );
}
