'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { joinWaitlist } from '@/lib/api/admissions';
import { Button, Field, Input } from '@/components/admissions/ui';
import { errorMessage } from '@/lib/admissions';

/*
 * "Tell me when it opens": first name, WhatsApp number, course and school.
 * One entry per number; sending the form again updates the course and school.
 */

const COURSES = ['Medicine and Surgery', 'Law', 'Nursing Science', 'Computer Science', 'Accounting', 'Electrical and Electronics Engineering', 'Mechanical Engineering', 'Civil Engineering', 'Pharmacy', 'Economics', 'Mass Communication'];
const SCHOOLS = ['University of Lagos (UNILAG)', 'Obafemi Awolowo University (OAU)', 'University of Ibadan (UI)', 'Lagos State University (LASU)', 'University of Nigeria, Nsukka (UNN)', 'University of Benin (UNIBEN)', 'Ahmadu Bello University (ABU)', 'University of Ilorin (UNILORIN)', 'Covenant University', 'Not sure yet'];
const SAVED_KEY = 'adm-waitlist-name';

type Form = { firstName: string; whatsapp: string; course: string; school: string };
const empty: Form = { firstName: '', whatsapp: '', course: '', school: '' };

/** The same rule as the backend: a Nigerian mobile number, written any common way. */
export function isNigerianMobile(raw: string) {
  const digits = raw.replace(/[\s\-().]/g, '').replace(/^\+/, '');
  const local = /^234\d{10}$/.test(digits) ? digits.slice(3) : /^0\d{10}$/.test(digits) ? digits.slice(1) : /^\d{10}$/.test(digits) ? digits : '';
  return /^(70|80|81|90|91)\d{8}$/.test(local);
}

function check(form: Form): Partial<Record<keyof Form, string>> {
  const errors: Partial<Record<keyof Form, string>> = {};
  if (form.firstName.trim().length < 2) errors.firstName = 'Enter your first name.';
  if (!isNigerianMobile(form.whatsapp)) errors.whatsapp = 'Enter a Nigerian WhatsApp number, for example 0803 123 4567.';
  if (form.course.trim().length < 2) errors.course = 'Enter the course you want to study.';
  if (form.school.trim().length < 2) errors.school = 'Enter the school you want, or "Not sure yet".';
  return errors;
}

export function NotifyForm({ id = 'notify', compact }: { id?: string; compact?: boolean }) {
  const [form, setForm] = useState<Form>(empty);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [doneName, setDoneName] = useState<string | null>(null);

  useEffect(() => setDoneName(window.localStorage.getItem(SAVED_KEY)), []);

  const submit = useMutation({
    mutationFn: () => joinWaitlist({ firstName: form.firstName.trim(), whatsapp: form.whatsapp.trim(), course: form.course.trim(), school: form.school.trim() }),
    onSuccess: () => {
      const name = form.firstName.trim();
      window.localStorage.setItem(SAVED_KEY, name);
      setDoneName(name);
      setForm(empty);
    },
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const found = check(form);
    setErrors(found);
    if (Object.keys(found).length === 0) submit.mutate();
  };

  const set = (key: keyof Form) => (event: { target: { value: string } }) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  if (doneName !== null) {
    return (
      <div id={id} className="scroll-mt-24 rounded-2xl bg-accent2-50 p-4 text-left dark:bg-accent2-500/10" role="status">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-gray-950 dark:text-foreground">
          <CheckCircle2 className="h-5 w-5 flex-none text-accent2-600 dark:text-accent2-300" aria-hidden />
          {doneName ? `Thank you, ${doneName}.` : 'Thank you.'} You are on the list.
        </p>
        <p className="mt-1 text-[13px] leading-relaxed text-gray-600 dark:text-muted-foreground">We will send you one WhatsApp message when it opens.</p>
        <button
          type="button"
          className="mt-2 inline-flex min-h-[40px] items-center text-[13px] font-medium text-brand hover:underline dark:text-accent2-300"
          onClick={() => {
            window.localStorage.removeItem(SAVED_KEY);
            setDoneName(null);
          }}
        >
          Change my details or add someone else
        </button>
      </div>
    );
  }

  return (
    <form id={id} onSubmit={onSubmit} noValidate className="scroll-mt-24 space-y-3 text-left" aria-label="Tell me when it opens">
      <div className={compact ? 'grid gap-3' : 'grid gap-3 sm:grid-cols-2'}>
        <Field label="First name" htmlFor={`${id}-name`} error={errors.firstName}>
          <Input id={`${id}-name`} autoComplete="given-name" value={form.firstName} onChange={set('firstName')} maxLength={60} aria-invalid={Boolean(errors.firstName)} />
        </Field>
        <Field label="WhatsApp number" htmlFor={`${id}-whatsapp`} error={errors.whatsapp}>
          <Input id={`${id}-whatsapp`} type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" value={form.whatsapp} onChange={set('whatsapp')} maxLength={24} aria-invalid={Boolean(errors.whatsapp)} />
        </Field>
        <Field label="Course you want" htmlFor={`${id}-course`} error={errors.course}>
          <Input id={`${id}-course`} list={`${id}-courses`} placeholder="e.g. Medicine and Surgery" value={form.course} onChange={set('course')} maxLength={120} aria-invalid={Boolean(errors.course)} />
          <datalist id={`${id}-courses`}>
            {COURSES.map((course) => (
              <option key={course} value={course} />
            ))}
          </datalist>
        </Field>
        <Field label="School you want" htmlFor={`${id}-school`} error={errors.school}>
          <Input id={`${id}-school`} list={`${id}-schools`} placeholder="e.g. UNILAG" value={form.school} onChange={set('school')} maxLength={120} aria-invalid={Boolean(errors.school)} />
          <datalist id={`${id}-schools`}>
            {SCHOOLS.map((school) => (
              <option key={school} value={school} />
            ))}
          </datalist>
        </Field>
      </div>
      {submit.isError && (
        <p className="text-sm font-medium text-red-600" role="alert">
          {errorMessage(submit.error)}
        </p>
      )}
      <Button type="submit" loading={submit.isPending} className="w-full">
        Tell me when it opens
      </Button>
      <p className="text-xs leading-relaxed text-gray-500 dark:text-muted-foreground">We use your number only to tell you on WhatsApp when DoLearnn Admissions opens. We do not share it.</p>
    </form>
  );
}
