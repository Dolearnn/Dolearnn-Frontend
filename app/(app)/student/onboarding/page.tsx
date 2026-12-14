'use client';

import { readPlanIntent } from '@/lib/api/billing';
import { readProCode } from '@/lib/api/growth';
import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getQuizCatalog, quizKeys } from '@/lib/api/quiz';
import {
  getLearnerProfile,
  studentKeys,
  updateLearnerProfile,
  type LearnerStage,
} from '@/lib/api/student';
import { cn } from '@/lib/utils';

const STAGES: Array<{ value: LearnerStage; label: string }> = [
  { value: 'SS2', label: 'SS2 student' },
  { value: 'SS3', label: 'SS3 student' },
  { value: 'RECENT_SCHOOL_LEAVER', label: 'Recent school leaver' },
  { value: 'OTHER', label: 'Another stage' },
];

// Exams with practice questions in DoLearnn (names must match the exams in the question bank),
// plus other Nigerian exams learners may be writing.
const COMMON_EXAMS = ['WAEC', 'JAMB UTME', 'NECO', 'Post-UTME', 'IGCSE / GCSE', 'SAT', 'GCE', 'NABTEB'];

const UTME_ENGLISH_SLUG = 'use-of-english';
const isJamb = (exam: string) => /jamb|utme/i.test(exam) && !/post/i.test(exam);
// Today in Nigeria, as the date input writes it (YYYY-MM-DD).
const today = () => new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);

export default function StudentOnboardingPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [stage, setStage] = useState<LearnerStage>('SS3');
  const [externalExams, setExternalExams] = useState<string[]>([]);
  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [examDate, setExamDate] = useState('');
  const [customExam, setCustomExam] = useState('');
  const [error, setError] = useState('');

  const profileQuery = useQuery({ queryKey: studentKeys.profile, queryFn: getLearnerProfile });
  const catalogQuery = useQuery({ queryKey: quizKeys.catalog, queryFn: getQuizCatalog, staleTime: 5 * 60_000 });

  useEffect(() => {
    const profile = profileQuery.data;
    if (!profile) return;
    if (profile.stage) setStage(profile.stage);
    setExternalExams(profile.externalExams);
    setSubjectIds(profile.subjectIds);
    // A date that has passed is dropped, so the learner sets the next one.
    const saved = profile.examDate?.slice(0, 10) ?? '';
    setExamDate(saved >= today() ? saved : '');
  }, [profileQuery.data]);

  // JAMB is Use of English plus exactly three subjects. Applied when JAMB is
  // the only exam chosen (the server checks the same rule).
  const jambOnly = externalExams.length > 0 && externalExams.every(isJamb);
  const english = catalogQuery.data?.subjects.find((subject) => subject.slug === UTME_ENGLISH_SLUG);
  const hasEnglish = Boolean(english && subjectIds.includes(english.id));
  const otherSubjects = subjectIds.length - (hasEnglish ? 1 : 0);
  const jambProblem = !jambOnly
    ? null
    : !hasEnglish
      ? 'JAMB needs Use of English. Add it, then choose three more subjects.'
      : otherSubjects !== 3
        ? `JAMB is Use of English plus exactly 3 other subjects. You have chosen ${otherSubjects}.`
        : null;

  const examOptions = useMemo(
    () => [...new Set([...(catalogQuery.data?.exams.map((exam) => exam.name) ?? []), ...COMMON_EXAMS])],
    [catalogQuery.data?.exams],
  );

  const save = useMutation({
    mutationFn: updateLearnerProfile,
    onSuccess: (profile) => {
      queryClient.setQueryData(studentKeys.profile, profile);
      // Came from a "Get Pro" button on the pricing page: straight to paying.
      router.replace(readPlanIntent() || readProCode() ? '/student/plan' : '/student');
    },
    onError: (problem) => setError(problem instanceof Error ? problem.message : 'Could not save your learning plan.'),
  });

  const toggleExam = (name: string) =>
    setExternalExams((current) =>
      current.includes(name) ? current.filter((item) => item !== name) : [...current, name],
    );

  const addCustomExam = () => {
    const value = customExam.trim();
    if (value.length < 2) return;
    setExternalExams((current) => (current.includes(value) ? current : [...current, value]));
    setCustomExam('');
  };

  const toggleSubject = (id: string) =>
    setSubjectIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );

  const submit = () => {
    setError('');
    if (externalExams.length === 0) {
      setError('Choose or add at least one exam.');
      return;
    }
    if (subjectIds.length === 0) {
      setError('Choose at least one subject.');
      return;
    }
    if (jambProblem) {
      setError(jambProblem);
      return;
    }
    if (examDate && examDate < today()) {
      setError('Your exam date has already passed. Choose a date in the future.');
      return;
    }
    save.mutate({ stage, externalExams, subjectIds, examDate: examDate || null });
  };

  return (
    <div className="mx-auto max-w-4xl pb-10">
      <p className="text-sm font-medium text-brand dark:text-accent2-400">Your plan</p>
      <h1 className="mt-1 max-w-2xl font-display text-[28px] font-extrabold leading-tight tracking-tight text-gray-950 dark:text-foreground sm:text-4xl">
        Tell DoLearnn what you are preparing for.
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-600 dark:text-muted-foreground">
        Takes about a minute. You can change this later.
      </p>

      {profileQuery.data?.guestBaseline && (
        <div className="mt-6 rounded-3xl bg-accent2-50 p-4 dark:bg-accent2-500/10">
          <p className="text-sm font-semibold text-brand dark:text-accent2-400">Warm-up carried over</p>
          <p className="mt-1 text-sm text-gray-800 dark:text-foreground/90">
            {profileQuery.data.guestBaseline.correct} of {profileQuery.data.guestBaseline.total} correct
            {profileQuery.data.guestBaseline.weakTopics.length > 0
              ? `. Start by checking ${profileQuery.data.guestBaseline.weakTopics.join(', ')}.`
              : '. Your first quiz will show where to go next.'}
          </p>
        </div>
      )}

      <div className="mt-9 space-y-10">
        <fieldset>
          <legend className="flex items-center gap-2.5 font-display text-lg font-bold text-gray-950 dark:text-foreground"><StepNumber n={1} />Where are you now?</legend>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STAGES.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={stage === item.value}
                onClick={() => setStage(item.value)}
                className={cn(
                  'min-h-14 rounded-2xl border-2 px-3 py-2 text-left text-sm font-semibold transition-[border-color,background-color,transform] active:scale-[0.98]',
                  stage === item.value
                    ? 'border-brand bg-brand text-white dark:border-accent2-500 dark:bg-accent2-500 dark:text-brand'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-brand dark:border-border dark:bg-card dark:text-foreground',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="flex items-center gap-2.5 font-display text-lg font-bold text-gray-950 dark:text-foreground"><StepNumber n={2} />Which exams are you writing?</legend>
          <p className="mt-1 text-sm text-gray-500 dark:text-muted-foreground">Choose any that apply, or add one that is not listed.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {examOptions.map((name) => {
              const selected = externalExams.includes(name);
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleExam(name)}
                  className={cn(
                    'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm transition-colors active:scale-[0.98]',
                    selected
                      ? 'border-brand bg-accent2-100 font-medium text-brand dark:border-accent2-400 dark:bg-accent2-500/15 dark:text-accent2-300'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-brand dark:border-border dark:bg-card dark:text-foreground',
                  )}
                >
                  {selected && <Check className="h-3.5 w-3.5" />} {name}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex max-w-md gap-2">
            <Input
              value={customExam}
              onChange={(event) => setCustomExam(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addCustomExam();
                }
              }}
              placeholder="Add another exam"
              aria-label="Exam name"
              className="h-11 rounded-xl"
            />
            <Button type="button" variant="outline" className="h-11 w-12 shrink-0 rounded-xl px-0" onClick={addCustomExam} aria-label="Add exam">
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          {externalExams.filter((name) => !examOptions.includes(name)).map((name) => (
            <button key={name} type="button" onClick={() => toggleExam(name)} className="mt-2 mr-2 inline-flex min-h-9 items-center gap-1 rounded-full bg-gray-100 px-3 text-xs font-medium text-gray-700 dark:bg-white/10 dark:text-foreground">
              {name} <X className="h-3 w-3" />
            </button>
          ))}
        </fieldset>

        <fieldset>
          <legend className="flex items-center gap-2.5 font-display text-lg font-bold text-gray-950 dark:text-foreground"><StepNumber n={3} />Which subjects do you want to work on?</legend>
          <p className="mt-1 text-sm text-gray-500 dark:text-muted-foreground">
            {jambOnly
              ? 'JAMB is Use of English plus exactly 3 other subjects.'
              : 'Pick the ones that matter most. You can add more later.'}
          </p>
          {jambOnly && (
            <p
              role="status"
              className={cn(
                'mt-2 inline-flex rounded-full px-3 py-1 text-sm font-semibold',
                jambProblem
                  ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300'
                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
              )}
            >
              {hasEnglish ? 'Use of English' : 'No Use of English yet'} + {otherSubjects} of 3 subjects
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {(catalogQuery.data?.subjects ?? []).map((subject) => {
              const selected = subjectIds.includes(subject.id);
              return (
                <button
                  key={subject.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleSubject(subject.id)}
                  className={cn(
                    'flex min-h-14 items-center justify-between gap-2 rounded-2xl border-2 px-3.5 text-left text-sm font-semibold transition-[border-color,background-color,transform] active:scale-[0.98]',
                    selected
                      ? 'border-brand bg-brand text-white dark:border-accent2-500 dark:bg-accent2-500 dark:text-brand'
                      : 'border-gray-200 bg-white text-gray-800 hover:border-brand/40 dark:border-border dark:bg-card dark:text-foreground',
                  )}
                >
                  <span className="min-w-0">{subject.name}</span> {selected && <Check className="h-4 w-4 shrink-0" />}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="exam-date" className="flex items-center gap-2.5 font-display text-lg font-bold text-gray-950 dark:text-foreground"><StepNumber n={4} />Nearest exam date <span className="font-sans text-sm font-normal text-gray-500">(optional)</span></label>
          <Input id="exam-date" type="date" min={today()} value={examDate} onChange={(event) => setExamDate(event.target.value)} className="mt-3 h-11 max-w-xs rounded-xl" />
        </div>
      </div>

      {error && <p className="mt-6 text-sm font-medium text-red-600" role="alert">{error}</p>}

      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 -mx-4 mt-8 bg-gradient-to-t from-gray-50 via-gray-50/95 to-transparent px-4 pb-2 pt-6 dark:from-background dark:via-background/95 lg:static lg:mx-0 lg:bg-none lg:px-0 lg:pb-0">
        <Button type="button" onClick={submit} disabled={save.isPending || catalogQuery.isLoading} className="h-12 w-full rounded-2xl px-6 text-[15px] shadow-lg sm:w-auto lg:shadow-none">
          {save.isPending ? 'Saving…' : 'Save and continue'}
          {!save.isPending && <ArrowRight className="ml-2 h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}

function StepNumber({ n }: { n: number }) {
  return (
    <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent2-100 font-display text-sm font-bold text-brand dark:bg-accent2-500/20 dark:text-accent2-400">
      {n}
    </span>
  );
}
