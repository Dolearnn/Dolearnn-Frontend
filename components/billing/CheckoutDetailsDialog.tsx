'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { idlePill, selectedPill, sheetContent, stickyFooter } from '@/components/quiz/pills';
import {
  DEPARTMENT_NAMES,
  detailsKey,
  getCheckoutDetails,
  NIGERIAN_STATES,
  saveCheckoutDetails,
  type CheckoutDetails,
  type Department,
  type DetailsStage,
  type PlanOffer,
} from '@/lib/api/billing';
import { naira } from '@/lib/money';
import { cn } from '@/lib/utils';

const STAGES: Array<{ value: DetailsStage; label: string }> = [
  { value: 'SS2', label: 'SS2' },
  { value: 'SS3', label: 'SS3' },
  { value: 'RECENT_SCHOOL_LEAVER', label: 'School leaver' },
  { value: 'OTHER', label: 'Other' },
];

const thisYear = new Date().getFullYear();
const EXAM_YEARS = [thisYear, thisYear + 1, thisYear + 2];

/** True for a number WhatsApp can reach: a Nigerian mobile, or any number written with +. */
function phoneLooksRight(raw: string) {
  const text = raw.trim();
  const digits = text.replace(/\D/g, '');
  if (text.startsWith('+') && !digits.startsWith('234')) return digits.length >= 8 && digits.length <= 15;
  const local = digits.replace(/^234/, '').replace(/^0/, '');
  return /^[789]\d{9}$/.test(local);
}

/** +2348031234567 is shown back as 0803 123 4567, the way people type it. */
function localPhone(stored: string | null) {
  if (!stored) return '';
  if (!stored.startsWith('+234')) return stored;
  const digits = `0${stored.slice(4)}`;
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
}

type FormState = {
  department: Department | null;
  stage: DetailsStage | null;
  examYear: number | null;
  school: string;
  state: string;
  whatsapp: string;
  parentWhatsapp: string;
  under18: boolean | null;
  guardianName: string;
  guardianConsent: boolean;
};

function fromSaved(details: CheckoutDetails): FormState {
  return {
    department: details.department,
    stage: details.stage,
    examYear: details.examYear && EXAM_YEARS.includes(details.examYear) ? details.examYear : null,
    school: details.school ?? '',
    state: details.state ?? '',
    whatsapp: localPhone(details.whatsapp),
    parentWhatsapp: localPhone(details.parentWhatsapp),
    under18: details.under18,
    guardianName: details.guardianName ?? '',
    guardianConsent: Boolean(details.guardianConsentAt),
  };
}

function problemsOf(form: FormState) {
  const problems: Partial<Record<keyof FormState, string>> = {};
  if (!form.department) problems.department = 'Choose your department.';
  if (!form.whatsapp.trim()) problems.whatsapp = 'Enter your WhatsApp number.';
  else if (!phoneLooksRight(form.whatsapp)) problems.whatsapp = 'Enter a WhatsApp number like 0803 123 4567.';
  if (form.parentWhatsapp.trim() && !phoneLooksRight(form.parentWhatsapp)) {
    problems.parentWhatsapp = 'Enter a WhatsApp number like 0803 123 4567.';
  }
  if (form.under18 === null) problems.under18 = 'Tell us whether you are under 18.';
  if (form.under18) {
    if (!form.guardianName.trim()) problems.guardianName = 'Enter the name of your parent or guardian.';
    if (!form.parentWhatsapp.trim()) problems.parentWhatsapp = "Enter your parent or guardian's WhatsApp number.";
    if (!form.guardianConsent) problems.guardianConsent = 'A parent or guardian must agree before you pay.';
  }
  return problems;
}

/**
 * The short form a learner fills in before paying. It is saved first, so the
 * details are kept even if they never finish the payment; `onReady` then opens
 * the payment page.
 */
export default function CheckoutDetailsDialog({
  offer,
  paying,
  onReady,
  onClose,
}: {
  offer: PlanOffer;
  // True while the payment page is being opened after the details were saved.
  paying: boolean;
  onReady: () => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: detailsKey, queryFn: getCheckoutDetails, staleTime: 0 });
  const [form, setForm] = useState<FormState | null>(null);
  const [showProblems, setShowProblems] = useState(false);

  useEffect(() => {
    if (query.data) setForm((current) => current ?? fromSaved(query.data));
  }, [query.data]);

  const save = useMutation({
    mutationFn: (values: FormState) =>
      saveCheckoutDetails({
        department: values.department!,
        stage: values.stage,
        examYear: values.examYear,
        school: values.school.trim() || null,
        state: values.state || null,
        whatsapp: values.whatsapp.trim(),
        parentWhatsapp: values.parentWhatsapp.trim() || null,
        under18: values.under18!,
        guardianName: values.under18 ? values.guardianName.trim() : null,
        guardianConsent: values.under18 ? values.guardianConsent : false,
        plan: offer.product,
      }),
    onSuccess: (saved) => {
      queryClient.setQueryData(detailsKey, saved);
      onReady();
    },
  });

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => (current ? { ...current, [key]: value } : current));
  const problems = form ? problemsOf(form) : {};
  const shown = showProblems ? problems : {};
  const busy = save.isPending || paying;

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className={cn('max-h-[92vh] max-w-md overflow-y-auto', sheetContent)}>
        <DialogHeader>
          <DialogTitle>Your details</DialogTitle>
          <DialogDescription>
            A few details so we can place you in the right class and reach you on WhatsApp. Then you pay {naira(offer.price)} for{' '}
            {offer.name}.
          </DialogDescription>
        </DialogHeader>

        {query.isError ? (
          <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
            Your details could not load. Close this and try again.
          </p>
        ) : !form || !query.data ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-2xl" />
          </div>
        ) : (
          <form
            noValidate
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              setShowProblems(true);
              const first = Object.keys(problemsOf(form))[0];
              if (first) {
                document.getElementById(`details-${first}`)?.focus();
                return;
              }
              save.mutate(form);
            }}
          >
            <Choice
              id="details-department"
              legend="Department"
              required
              error={shown.department}
              options={(Object.keys(DEPARTMENT_NAMES) as Department[]).map((value) => ({ value, label: DEPARTMENT_NAMES[value] }))}
              value={form.department}
              onChange={(value) => set('department', value)}
            />

            <Choice
              id="details-stage"
              legend="Class"
              options={STAGES}
              value={form.stage}
              onChange={(value) => set('stage', value)}
            />

            <Choice
              id="details-examYear"
              legend={`Exam year${query.data.externalExams.length ? ` (${query.data.externalExams.join(', ')})` : ''}`}
              options={EXAM_YEARS.map((year) => ({ value: year, label: String(year) }))}
              value={form.examYear}
              onChange={(value) => set('examYear', value)}
            />

            <div className="rounded-2xl bg-gray-50 px-4 py-3 text-sm leading-6 text-gray-700 dark:bg-white/5 dark:text-foreground/85">
              <p className="font-medium text-gray-900 dark:text-foreground">Your subjects</p>
              <p>{query.data.subjects.length ? query.data.subjects.map((subject) => subject.name).join(', ') : 'None chosen yet.'}</p>
              <Link href="/student/onboarding" className="font-semibold text-brand underline-offset-2 hover:underline dark:text-accent2-400">
                Change exams or subjects
              </Link>
            </div>

            <Field id="details-whatsapp" label="Your WhatsApp number" required error={shown.whatsapp}>
              <Input
                id="details-whatsapp"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0803 123 4567"
                value={form.whatsapp}
                onChange={(event) => set('whatsapp', event.target.value)}
                aria-invalid={Boolean(shown.whatsapp)}
                aria-describedby={shown.whatsapp ? 'details-whatsapp-error' : undefined}
                className="h-12 rounded-2xl"
              />
            </Field>

            <Choice
              id="details-under18"
              legend="Are you under 18?"
              required
              error={shown.under18}
              options={[
                { value: true, label: 'Yes, under 18' },
                { value: false, label: 'No, 18 or older' },
              ]}
              value={form.under18}
              onChange={(value) => set('under18', value)}
            />

            {form.under18 && (
              <Field id="details-guardianName" label="Parent or guardian's name" required error={shown.guardianName}>
                <Input
                  id="details-guardianName"
                  autoComplete="off"
                  maxLength={80}
                  value={form.guardianName}
                  onChange={(event) => set('guardianName', event.target.value)}
                  aria-invalid={Boolean(shown.guardianName)}
                  aria-describedby={shown.guardianName ? 'details-guardianName-error' : undefined}
                  className="h-12 rounded-2xl"
                />
              </Field>
            )}

            <Field
              id="details-parentWhatsapp"
              label={form.under18 ? "Parent or guardian's WhatsApp number" : "Parent's WhatsApp number (optional)"}
              required={Boolean(form.under18)}
              hint={form.under18 ? undefined : 'For the weekly progress report.'}
              error={shown.parentWhatsapp}
            >
              <Input
                id="details-parentWhatsapp"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="0706 123 4567"
                value={form.parentWhatsapp}
                onChange={(event) => set('parentWhatsapp', event.target.value)}
                aria-invalid={Boolean(shown.parentWhatsapp)}
                aria-describedby={shown.parentWhatsapp ? 'details-parentWhatsapp-error' : undefined}
                className="h-12 rounded-2xl"
              />
            </Field>

            {form.under18 && (
              <div>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-6 text-gray-800 dark:text-foreground">
                  <input
                    id="details-guardianConsent"
                    type="checkbox"
                    checked={form.guardianConsent}
                    onChange={(event) => set('guardianConsent', event.target.checked)}
                    aria-describedby={shown.guardianConsent ? 'details-guardianConsent-error' : undefined}
                    className="mt-1 h-5 w-5 shrink-0 rounded border-gray-300 accent-brand"
                  />
                  <span>My parent or guardian knows about this payment and agrees to it.</span>
                </label>
                <ErrorText id="details-guardianConsent-error" message={shown.guardianConsent} />
              </div>
            )}

            <Field id="details-school" label="School (optional)">
              <Input
                id="details-school"
                autoComplete="organization"
                maxLength={120}
                value={form.school}
                onChange={(event) => set('school', event.target.value)}
                className="h-12 rounded-2xl"
              />
            </Field>

            <Field id="details-state" label="State (optional)">
              <select
                id="details-state"
                value={form.state}
                onChange={(event) => set('state', event.target.value)}
                className="h-12 w-full rounded-2xl border border-input bg-background px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              >
                <option value="">Choose a state</option>
                {NIGERIAN_STATES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>

            {save.isError && (
              <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                {save.error instanceof Error && save.error.message !== 'Validation failed'
                  ? save.error.message
                  : 'Your details could not be saved. Check them and try again.'}
              </p>
            )}

            <div className={stickyFooter}>
              <Button type="submit" disabled={busy} className="h-12 w-full rounded-2xl text-[15px]">
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                {paying ? 'Opening Paystack…' : save.isPending ? 'Saving…' : `Continue to pay ${naira(offer.price)}`}
              </Button>
              <p className="mt-2 text-center text-xs text-gray-500 dark:text-muted-foreground">
                We only use your numbers for your class and your progress reports.
              </p>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ErrorText({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-sm text-red-600 dark:text-red-400">
      {message}
    </p>
  );
}

function Field({
  id,
  label,
  required = false,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-red-600"> *</span>}
      </Label>
      {children}
      {hint && !error && <p className="text-xs text-gray-500 dark:text-muted-foreground">{hint}</p>}
      <ErrorText id={`${id}-error`} message={error} />
    </div>
  );
}

function Choice<T extends string | number | boolean>({
  id,
  legend,
  required = false,
  error,
  options,
  value,
  onChange,
}: {
  id: string;
  legend: string;
  required?: boolean;
  error?: string;
  options: Array<{ value: T; label: string }>;
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-gray-900 dark:text-foreground">
        {legend}
        {required && <span className="text-red-600"> *</span>}
      </legend>
      <div role="radiogroup" aria-label={legend} className="flex flex-wrap gap-2">
        {options.map((option, index) => (
          <button
            key={String(option.value)}
            // The first pill takes focus when this group has the first problem.
            id={index === 0 ? id : undefined}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              'min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors',
              value === option.value ? selectedPill : idlePill,
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      <ErrorText id={`${id}-error`} message={error} />
    </fieldset>
  );
}
