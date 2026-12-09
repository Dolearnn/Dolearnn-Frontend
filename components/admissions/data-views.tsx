'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, BookmarkCheck, Building2, Calculator, ChevronRight, ClipboardCheck, Star } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  calculateAggregate,
  checkEligibility,
  getMeta,
  saveInstitution,
  shortlist,
  unsaveInstitution,
  unshortlist,
  type AggregateResult,
  type FormulaView,
  type Loose,
} from '@/lib/api/admissions';
import { useAdmissionsUser } from '@/components/admissions/auth';
import { Button, Card, DemoTag, Field, Input, Notice, Select, SourceLine, VerificationBadge } from '@/components/admissions/ui';
import {
  cutoffKindLabel,
  errorMessage,
  examBodyLabel,
  institutionTypeLabel,
  label,
  ownershipLabel,
  score,
  scoreTypeLabel,
  signInHref,
} from '@/lib/admissions';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

/* ---------------------------------------------------------------------------
 * Institutions
 * ------------------------------------------------------------------------- */

/** One institution as a row in a grouped list (wrap rows in ListGroup). */
export function InstitutionCard({ institution }: { institution: Loose }) {
  const place = [institution.city, institution.state].filter(Boolean).join(', ');
  const facts = [label(ownershipLabel, institution.ownership), label(institutionTypeLabel, institution.type)].filter(Boolean).join(' ');
  return (
    <li>
      <Link href={`/admissions/universities/${institution.slug}`} className="group flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-gray-50 active:bg-gray-100 dark:hover:bg-muted/50">
        <span className="mt-0.5 flex h-10 w-10 flex-none items-center justify-center overflow-hidden rounded-xl bg-gray-100 text-gray-500 outline outline-1 -outline-offset-1 outline-black/5 dark:bg-muted dark:text-muted-foreground">
          {institution.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={institution.logoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <Building2 className="h-[18px] w-[18px]" aria-hidden />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-snug text-gray-950 [text-wrap:pretty] dark:text-foreground">{institution.name}</span>
          <span className="mt-0.5 block text-[13px] leading-snug text-gray-500 dark:text-muted-foreground">
            {[facts, place].filter(Boolean).join(' · ')}
            {typeof institution.courseCount === 'number' && (
              <span className="tabular-nums">
                {' · '}
                {institution.courseCount} {institution.courseCount === 1 ? 'course' : 'courses'}
              </span>
            )}
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <VerificationBadge status={institution.verification} />
            {institution.isDemo && <DemoTag />}
          </span>
        </span>
        <ChevronRight className="mt-3 h-4 w-4 flex-none text-gray-300 transition-transform group-hover:translate-x-0.5 dark:text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

/** Follow an institution: saved to the dashboard, with announcement alerts. */
export function SaveInstitutionButton({ institutionId, saved, onChange, compact }: { institutionId: string; saved: boolean | null | undefined; onChange?: () => void; compact?: boolean }) {
  const { user } = useAdmissionsUser();
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => (saved ? unsaveInstitution(institutionId) : saveInstitution(institutionId, true)),
    onSuccess: () => {
      toast({ title: saved ? 'Removed from saved' : 'Saved. We will tell you about new announcements.' });
      queryClient.invalidateQueries({ queryKey: ['adm'] });
      onChange?.();
    },
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });
  return (
    <Button
      variant={compact ? 'small' : 'secondary'}
      loading={mutation.isPending}
      onClick={() => (user ? mutation.mutate() : router.push(signInHref(window.location.pathname)))}
      aria-pressed={Boolean(saved)}
    >
      {saved ? <BookmarkCheck className="h-4 w-4" aria-hidden /> : <Bookmark className="h-4 w-4" aria-hidden />}
      {saved ? 'Saved' : 'Save and follow'}
    </Button>
  );
}

export function ShortlistButton({ offeringId, shortlisted, onChange }: { offeringId: string; shortlisted: boolean | null | undefined; onChange?: () => void }) {
  const { user } = useAdmissionsUser();
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => (shortlisted ? unshortlist(offeringId) : shortlist(offeringId)),
    onSuccess: () => {
      toast({ title: shortlisted ? 'Removed from your shortlist' : 'Added to your shortlist' });
      queryClient.invalidateQueries({ queryKey: ['adm'] });
      onChange?.();
    },
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });
  return (
    <Button variant="small" loading={mutation.isPending} onClick={() => (user ? mutation.mutate() : router.push(signInHref(window.location.pathname)))} aria-pressed={Boolean(shortlisted)}>
      <Star className={cn('h-4 w-4', shortlisted && 'fill-current text-amber-500')} aria-hidden />
      {shortlisted ? 'Shortlisted' : 'Shortlist'}
    </Button>
  );
}

/** Runs a saved eligibility check for a course at an institution and opens the report. */
export function CheckEligibilityButton({ offeringId, block, variant = 'primary' }: { offeringId: string; block?: boolean; variant?: 'primary' | 'smallPrimary' }) {
  const { user } = useAdmissionsUser();
  const router = useRouter();
  const { toast } = useToast();
  const mutation = useMutation({
    mutationFn: () => checkEligibility({ offeringId, save: true }),
    onSuccess: (report) => router.push(report.id ? `/admissions/dashboard/eligibility/${report.id}` : '/admissions/dashboard/eligibility'),
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });
  return (
    <Button variant={variant} block={block} loading={mutation.isPending} onClick={() => (user ? mutation.mutate() : router.push(signInHref(window.location.pathname)))}>
      <ClipboardCheck className="h-4 w-4" aria-hidden />
      Check my eligibility
    </Button>
  );
}

/* ---------------------------------------------------------------------------
 * Requirements
 * ------------------------------------------------------------------------- */

function ruleText(rule: Loose) {
  const names: string[] = (rule.subjects ?? []).map((subject: Loose) => subject.name);
  if (rule.label) return rule.label as string;
  if (names.length === 0) return `${rule.pick} subject${rule.pick === 1 ? '' : 's'}`;
  if (rule.pick >= names.length) return names.join(', ');
  return `${rule.pick} of ${names.join(', ')}`;
}

export function RequirementDetails({ requirement, fromEarlierSession, targetSession }: { requirement: Loose | null | undefined; fromEarlierSession?: boolean; targetSession?: string }) {
  if (!requirement)
    return (
      <Notice tone="warning" title="No requirements on record yet">
        We have not collected the entry requirements for this course here. Check the institution&apos;s official brochure or the JAMB brochure.
      </Notice>
    );
  return (
    <div className="space-y-4">
      {fromEarlierSession && (
        <Notice tone="warning" title={`These are the ${requirement.session?.name} requirements`}>
          {targetSession ? `We do not have ${targetSession} requirements yet. ` : ''}Requirements can change between sessions, so confirm with the institution.
        </Notice>
      )}
      <dl className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-gray-50 p-3.5 dark:bg-muted/40">
          <dt className="text-xs font-medium text-gray-500 dark:text-muted-foreground">Minimum UTME score</dt>
          <dd className="mt-1 font-display text-2xl font-semibold tabular-nums text-gray-950 dark:text-foreground">{requirement.minUtmeScore ?? '—'}</dd>
        </div>
        <div className="rounded-xl bg-gray-50 p-3.5 dark:bg-muted/40">
          <dt className="text-xs font-medium text-gray-500 dark:text-muted-foreground">Post-UTME screening</dt>
          <dd className="mt-1 text-sm font-semibold text-gray-900 dark:text-foreground">
            {requirement.postUtmeRequired
              ? requirement.postUtmeMinScore !== null && requirement.postUtmeMinScore !== undefined
                ? `Required, ${requirement.postUtmeMinScore}${requirement.postUtmeMaxScore ? `/${requirement.postUtmeMaxScore}` : ''} or more`
                : 'Required'
              : 'Not listed as required'}
          </dd>
        </div>
      </dl>

      <div>
        <h3 className="text-sm font-semibold text-gray-900 dark:text-foreground">UTME subjects</h3>
        {requirement.utmeRules?.length ? (
          <ol className="mt-2 grid gap-2">
            {requirement.utmeRules.map((rule: Loose, index: number) => (
              <li key={index} className="flex gap-3 rounded-xl border border-gray-100 p-3 text-sm dark:border-border">
                <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-brand-50 text-xs font-semibold tabular-nums text-brand dark:bg-brand/30 dark:text-accent2-300">{index + 1}</span>
                <span className="text-gray-800 dark:text-foreground">{ruleText(rule)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">Not recorded.</p>
        )}
      </div>

      <div>
        <h3 className="text-sm font-semibold text-gray-900 dark:text-foreground">O&apos;Level (SSCE)</h3>
        <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">
          At least {requirement.olevelMinCredits} credits, in no more than {requirement.olevelMaxSittings} {requirement.olevelMaxSittings === 1 ? 'sitting' : 'sittings'}.
          {requirement.acceptedBodies?.length ? ` Accepted: ${requirement.acceptedBodies.map((body: string) => label(examBodyLabel, body)).join(', ')}.` : ''}
        </p>
        {requirement.olevelRules?.length > 0 && (
          <ul className="mt-2 grid gap-2">
            {requirement.olevelRules.map((rule: Loose, index: number) => (
              <li key={index} className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 p-3 text-sm dark:border-border">
                <span className="text-gray-800 dark:text-foreground">{ruleText(rule)}</span>
                <span className="flex-none text-xs font-medium text-gray-500 dark:text-muted-foreground">{rule.minGrade ? `${rule.minGrade} or better` : 'Credit'}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {requirement.directEntry && (
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-foreground">Direct entry</h3>
          <p className="mt-1 whitespace-pre-line text-sm text-gray-700 dark:text-foreground">{requirement.directEntry}</p>
        </div>
      )}
      {requirement.otherConditions?.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-foreground">Other conditions</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-gray-700 dark:text-foreground">
            {requirement.otherConditions.map((condition: string) => (
              <li key={condition}>{condition}</li>
            ))}
          </ul>
        </div>
      )}
      {requirement.notes && <p className="text-sm text-gray-600 dark:text-muted-foreground">{requirement.notes}</p>}
      <SourceLine source={requirement.source} verification={requirement.verification} lastVerifiedAt={requirement.lastVerifiedAt} collectedAt={requirement.collectedAt} />
      <p className="text-xs text-gray-500 dark:text-muted-foreground">Session: {requirement.session?.name}</p>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Cut-offs
 * ------------------------------------------------------------------------- */

/** Groups cut-off rows into one line per kind, score type and label. */
export function toSeries(cutoffs: Loose[]) {
  const map = new Map<string, Loose>();
  for (const cutoff of cutoffs) {
    const key = `${cutoff.kind}|${cutoff.scoreType}|${cutoff.label ?? ''}`;
    const line = map.get(key) ?? { kind: cutoff.kind, scoreType: cutoff.scoreType, label: cutoff.label, points: [] };
    line.points.push({ session: cutoff.session.name, startYear: cutoff.session.startYear, value: cutoff.value, verification: cutoff.verification });
    map.set(key, line);
  }
  return Array.from(map.values()).map((line) => ({ ...line, points: line.points.sort((a: Loose, b: Loose) => a.startYear - b.startYear) })) as Parameters<typeof CutoffChart>[0]['series'];
}

const seriesColors = ['#044272', '#2FB87F', '#D97706', '#7C3AED', '#DC2626'];

export function CutoffChart({ series }: { series: Array<{ kind: string; scoreType: string; label: string | null; points: Array<{ session: string; startYear: number; value: number; verification: string }> }> }) {
  const { rows, keys } = useMemo(() => {
    const keys = series.map((line, index) => ({ key: `s${index}`, name: `${label(cutoffKindLabel, line.kind)}${line.label ? ` (${line.label})` : ''} · ${label(scoreTypeLabel, line.scoreType)}` }));
    const years = new Map<number, Record<string, number | string>>();
    series.forEach((line, index) => {
      for (const point of line.points) {
        const row = years.get(point.startYear) ?? { session: point.session, startYear: point.startYear };
        row[`s${index}`] = point.value;
        years.set(point.startYear, row);
      }
    });
    return { rows: Array.from(years.values()).sort((a, b) => Number(a.startYear) - Number(b.startYear)), keys };
  }, [series]);

  if (rows.length < 2)
    return <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600 dark:bg-muted/40 dark:text-muted-foreground">A trend chart needs cut-offs from at least two sessions. The table below lists what we have.</p>;

  return (
    <div>
      <div className="h-64 w-full" role="img" aria-label="Cut-off marks by session">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="session" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} domain={['auto', 'auto']} allowDecimals={false} />
            <Tooltip contentStyle={{ borderRadius: 16, fontSize: 13 }} />
            {keys.map((key, index) => (
              <Line key={key.key} type="monotone" dataKey={key.key} name={key.name} stroke={seriesColors[index % seriesColors.length]} strokeWidth={2.5} dot={{ r: 4 }} connectNulls />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600 dark:text-muted-foreground">
        {keys.map((key, index) => (
          <li key={key.key} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: seriesColors[index % seriesColors.length] }} />
            {key.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CutoffTable({ cutoffs }: { cutoffs: Loose[] }) {
  if (!cutoffs.length) return <p className="text-sm text-gray-600 dark:text-muted-foreground">No cut-off marks on record yet.</p>;
  const sorted = [...cutoffs].sort((a, b) => b.session.startYear - a.session.startYear);
  return (
    <ul className="divide-y divide-gray-100 dark:divide-border">
      {sorted.map((cutoff) => (
        <li key={cutoff.id} className="py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 dark:text-foreground">
                {cutoff.session.name} · {label(cutoffKindLabel, cutoff.kind)}
                {cutoff.label ? ` (${cutoff.label})` : ''}
              </p>
              <p className="text-xs text-gray-500 dark:text-muted-foreground">{label(scoreTypeLabel, cutoff.scoreType)}</p>
            </div>
            <p className="flex-none font-display text-xl font-semibold tabular-nums text-gray-950 dark:text-foreground">{score(cutoff.value, cutoff.maxScore)}</p>
          </div>
          {cutoff.notes && <p className="mt-1 text-xs text-gray-600 dark:text-muted-foreground">{cutoff.notes}</p>}
          <SourceLine className="mt-1.5" source={cutoff.source} verification={cutoff.verification} lastVerifiedAt={cutoff.lastVerifiedAt} collectedAt={cutoff.collectedAt} />
        </li>
      ))}
    </ul>
  );
}

/* ---------------------------------------------------------------------------
 * Aggregate calculator
 * ------------------------------------------------------------------------- */

export function AggregateSteps({ result }: { result: AggregateResult }) {
  return (
    <div>
      <ol className="space-y-2">
        {result.steps.map((step) => (
          <li key={step.key} className="rounded-xl border border-gray-100 p-3 dark:border-border">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900 dark:text-foreground">
                  {step.label} <span className="font-normal text-gray-500">(weight {step.weight})</span>
                </p>
                <p className="mt-0.5 text-sm tabular-nums text-gray-600 dark:text-muted-foreground">{step.missing ? step.missing : step.working}</p>
              </div>
              <p className="flex-none font-display text-lg font-semibold tabular-nums text-gray-950 dark:text-foreground">{step.value === null ? '—' : score(step.value)}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex items-center justify-between rounded-xl bg-brand p-4 text-white">
        <span className="text-sm font-semibold">{result.total === null ? 'Total so far' : 'Aggregate'}</span>
        <span className="font-display text-2xl font-semibold tabular-nums">
          {score(result.total ?? result.partialTotal)}
          <span className="text-base font-semibold text-white/70">/{result.maxScore}</span>
        </span>
      </div>
      {result.missing.length > 0 && <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">Still needed for a full aggregate: {result.missing.join(', ')}.</p>}
    </div>
  );
}

export function AggregateCalculator({ formulas }: { formulas: FormulaView[] }) {
  const { user } = useAdmissionsUser();
  const { data: meta } = useQuery({ queryKey: ['adm', 'meta'], queryFn: getMeta, staleTime: 10 * 60_000 });
  const [formulaId, setFormulaId] = useState(formulas[0]?.id ?? '');
  const formula = formulas.find((item) => item.id === formulaId) ?? formulas[0];
  const [utme, setUtme] = useState('');
  const [postUtme, setPostUtme] = useState('');
  const [grades, setGrades] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState<string[]>([]);
  const [result, setResult] = useState<AggregateResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const components = (formula?.components ?? []) as Loose[];
  const utmeComponent = components.find((component) => component.input === 'UTME_TOTAL');
  const postComponent = components.find((component) => component.input === 'POST_UTME');
  const olevelComponent = components.find((component) => component.input === 'OLEVEL_POINTS');
  const scored = olevelComponent ? Object.keys(olevelComponent.gradePoints ?? {}) : [];
  const gradeOptions = [...scored, ...['D7', 'E8', 'F9'].filter((grade) => !scored.includes(grade))];
  const listed: string[] = olevelComponent?.subjects ?? [];
  const bestCount = olevelComponent ? Math.max(0, (olevelComponent.count ?? listed.length) - listed.length) : 0;
  const subjectName = (code: string) => meta?.subjects.find((subject) => subject.code === code)?.name ?? code;
  const otherSubjects = (meta?.subjects ?? []).filter((subject) => subject.isOlevel && !listed.includes(subject.code));

  const mutation = useMutation({
    mutationFn: (useMine: boolean) => {
      const olevelGrades = Object.fromEntries(Object.entries(grades).filter(([code, grade]) => code && grade));
      return calculateAggregate({
        formulaId: formula!.id,
        useMine,
        utmeTotal: utme ? Number(utme) : null,
        postUtme: postUtme && postComponent ? { score: Number(postUtme), maxScore: postComponent.max } : null,
        olevelGrades: Object.keys(olevelGrades).length ? olevelGrades : null,
      });
    },
    onSuccess: (data) => {
      setResult(data);
      setError(null);
    },
    onError: (err) => setError(errorMessage(err)),
  });

  if (!formula)
    return (
      <Notice tone="info" title="No aggregate formula on record">
        We have not recorded how this institution calculates its screening aggregate yet.
      </Notice>
    );

  return (
    <div className="space-y-4">
      {formulas.length > 1 && (
        <Field label="Formula" htmlFor="formula">
          <Select id="formula" value={formula.id} onChange={(event) => { setFormulaId(event.target.value); setResult(null); }}>
            {formulas.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.session.name})
              </option>
            ))}
          </Select>
        </Field>
      )}
      <div className="rounded-xl bg-gray-50 p-3.5 text-sm dark:bg-muted/40">
        <p className="font-semibold text-gray-900 dark:text-foreground">
          {formula.name} · {formula.session.name}
        </p>
        {formula.explanation && <p className="mt-1 text-gray-600 dark:text-muted-foreground">{formula.explanation}</p>}
        <SourceLine className="mt-2" source={formula.source} verification={formula.verification} lastVerifiedAt={formula.lastVerifiedAt as string | null} />
      </div>

      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate(false);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {utmeComponent && (
            <Field label={`UTME score (out of ${utmeComponent.max})`} htmlFor="calc-utme">
              <Input id="calc-utme" inputMode="numeric" type="number" min={0} max={utmeComponent.max} value={utme} onChange={(event) => setUtme(event.target.value)} placeholder="e.g. 250" />
            </Field>
          )}
          {postComponent && (
            <Field label={`Post-UTME score (out of ${postComponent.max})`} htmlFor="calc-post">
              <Input id="calc-post" inputMode="decimal" type="number" min={0} max={postComponent.max} value={postUtme} onChange={(event) => setPostUtme(event.target.value)} placeholder="Leave empty if not taken" />
            </Field>
          )}
        </div>

        {olevelComponent && (
          <fieldset>
            <legend className="text-sm font-medium text-gray-800 dark:text-foreground">
              O&apos;Level grades ({olevelComponent.count} subjects{listed.length ? `, including ${listed.map(subjectName).join(' and ')}` : ''})
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {listed.map((code) => (
                <GradeRow key={code} name={subjectName(code)} value={grades[code] ?? ''} options={gradeOptions} onChange={(grade) => setGrades((current) => ({ ...current, [code]: grade }))} />
              ))}
              {Array.from({ length: bestCount }, (_, index) => {
                const code = extra[index] ?? '';
                return (
                  <div key={`extra-${index}`} className="grid grid-cols-[1fr_88px] gap-2">
                    <Select
                      aria-label={`Other subject ${index + 1}`}
                      value={code}
                      onChange={(event) => {
                        const next = [...extra];
                        const previous = next[index];
                        next[index] = event.target.value;
                        setExtra(next);
                        setGrades((current) => {
                          const copy = { ...current };
                          if (previous) delete copy[previous];
                          return copy;
                        });
                      }}
                    >
                      <option value="">Another subject</option>
                      {otherSubjects.map((subject) => (
                        <option key={subject.code} value={subject.code} disabled={extra.includes(subject.code) && subject.code !== code}>
                          {subject.name}
                        </option>
                      ))}
                    </Select>
                    <Select aria-label="Grade" value={code ? grades[code] ?? '' : ''} disabled={!code} onChange={(event) => setGrades((current) => ({ ...current, [code]: event.target.value }))}>
                      <option value="">—</option>
                      {gradeOptions.map((grade) => (
                        <option key={grade}>{grade}</option>
                      ))}
                    </Select>
                  </div>
                );
              })}
            </div>
          </fieldset>
        )}

        {error && <Notice tone="danger">{error}</Notice>}
        <div className="grid gap-2 sm:flex">
          <Button type="submit" loading={mutation.isPending && !mutation.variables} className="w-full sm:w-auto">
            <Calculator className="h-4 w-4" aria-hidden /> Calculate
          </Button>
          {user && (
            <Button variant="secondary" loading={mutation.isPending && mutation.variables === true} className="w-full sm:w-auto" onClick={() => mutation.mutate(true)}>
              Use my saved results
            </Button>
          )}
        </div>
      </form>

      {result && (
        <Card className="p-4">
          <AggregateSteps result={result} />
          <p className="mt-3 text-xs text-gray-500 dark:text-muted-foreground">
            This only applies the published formula to the numbers you entered. It is not a prediction of admission.
          </p>
        </Card>
      )}
    </div>
  );
}

function GradeRow({ name, value, options, onChange }: { name: string; value: string; options: string[]; onChange: (grade: string) => void }) {
  return (
    <label className="grid grid-cols-[1fr_88px] items-center gap-2">
      <span className="truncate text-sm text-gray-800 dark:text-foreground">{name}</span>
      <Select value={value} onChange={(event) => onChange(event.target.value)} aria-label={`${name} grade`}>
        <option value="">—</option>
        {options.map((grade) => (
          <option key={grade}>{grade}</option>
        ))}
      </Select>
    </label>
  );
}
