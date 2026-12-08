'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useRef, useState, type MouseEvent } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import {
  familyKeys,
  saveFamilyStudentIntake,
} from '@/lib/api/family';
import { cn } from '@/lib/utils';
import { BUDGET_TIERS, DEFAULT_BUDGET, TUTORING_SUBJECTS } from '@/lib/catalog';
import type { DayOfWeek, IntakeForm, PreferredSchedule, TimeBlock } from '@/lib/types';

const SUBJECTS = TUTORING_SUBJECTS;

const DAYS: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TIME_BLOCKS: TimeBlock[] = ['Morning', 'Afternoon', 'Evening'];
const TIMEZONES = [
  'UTC',
  'Africa/Lagos',
  'Africa/Accra',
  'Africa/Johannesburg',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Asia/Dubai',
  'Asia/Kolkata',
] as const;

const daySchema = z.enum(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
const timeBlockSchema = z.enum(['Morning', 'Afternoon', 'Evening']);

const schema = z
  .object({
    subjects: z
      .array(
        z.enum(TUTORING_SUBJECTS),
      )
      .min(1, 'Pick at least one subject'),
    subjectOther: z.string().optional(),
    learningGoal: z.enum(['Exam prep', 'Catch up with school', 'General improvement']),
    currentLevel: z.enum(['Struggling', 'Average', 'Above average']),
    specificTopics: z.string().optional(),
    teacherGenderPref: z.enum(['No preference', 'Male', 'Female']),
    specialNotes: z.string().optional(),
    preferredSchedule: z
      .record(daySchema, timeBlockSchema)
      .refine((schedule) => Object.keys(schedule).length > 0, {
        message: 'Pick at least one day and time',
      }),
    timezone: z.enum(TIMEZONES),
    sessionsPerWeek: z.enum(['1', '2', '3', 'Flexible']),
    budget: z.enum(['Under ₦5,000', '₦5,000–₦10,000', '₦10,000–₦20,000', '₦20,000+', 'Not sure yet']),
  })
  .refine(
    (v) =>
      !v.subjects.includes('Other') ||
      (v.subjectOther?.trim().length ?? 0) >= 2,
    {
      path: ['subjectOther'],
      message: 'Please specify the subject',
    },
  );

type Values = z.infer<typeof schema>;

const steps = [
  { key: 'about', label: 'Learning needs' },
  { key: 'pref', label: 'Preferences' },
  { key: 'time', label: 'Availability & budget' },
] as const;

type SubjectValue = Values['subjects'][number];
const KNOWN_SUBJECTS: readonly SubjectValue[] = SUBJECTS;

function defaultsFromIntake(initial?: IntakeForm): Values {
  if (!initial) {
    return {
      subjects: [],
      subjectOther: '',
      learningGoal: 'Exam prep',
      currentLevel: 'Average',
      specificTopics: '',
      teacherGenderPref: 'No preference',
      specialNotes: '',
      preferredSchedule: {},
      timezone: 'Africa/Lagos',
      sessionsPerWeek: '1',
      budget: DEFAULT_BUDGET,
    };
  }

  const knownSubjects = (initial.subjects ?? []).filter((subject): subject is SubjectValue =>
    (KNOWN_SUBJECTS as readonly string[]).includes(subject),
  );
  const hasOther = Boolean(initial.subjectOther?.trim());
  const subjects = Array.from(
    new Set<SubjectValue>([...knownSubjects, ...(hasOther ? (['Other'] as const) : [])]),
  );
  const timezone: Values['timezone'] =
    initial.timezone && (TIMEZONES as readonly string[]).includes(initial.timezone)
      ? (initial.timezone as Values['timezone'])
      : 'UTC';
  const sessionsPerWeek: Values['sessionsPerWeek'] =
    initial.sessionsPerWeek === 'Flexible'
      ? 'Flexible'
      : initial.sessionsPerWeek === 1
        ? '1'
        : initial.sessionsPerWeek === 2
          ? '2'
          : initial.sessionsPerWeek === 3
            ? '3'
            : '1';

  return {
    subjects,
    subjectOther: initial.subjectOther ?? '',
    // 'Learn a new skill' is no longer offered; older intakes fall back to general improvement.
    learningGoal:
      initial.learningGoal === 'Learn a new skill' ? 'General improvement' : initial.learningGoal,
    currentLevel: initial.currentLevel,
    specificTopics: initial.specificTopics ?? '',
    teacherGenderPref: initial.teacherGenderPref,
    specialNotes: initial.specialNotes ?? '',
    preferredSchedule: initial.preferredSchedule ?? {},
    timezone,
    sessionsPerWeek,
    budget: (BUDGET_TIERS as string[]).includes(initial.budget) ? initial.budget : DEFAULT_BUDGET,
  };
}

export default function IntakeWizard({
  childId,
  initial,
  prefill,
}: {
  childId: string;
  initial?: IntakeForm;
  // Values suggested elsewhere (for example from quiz results). They override
  // the saved intake for the fields they contain, and nothing is saved until
  // the family submits the form.
  prefill?: Partial<
    Pick<
      Values,
      'subjects' | 'subjectOther' | 'learningGoal' | 'currentLevel' | 'specificTopics'
    >
  >;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [step, setStep] = useState(0);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      ...defaultsFromIntake(initial),
      // An undefined suggestion must not wipe out a real default.
      ...(Object.fromEntries(
        Object.entries(prefill ?? {}).filter(([, value]) => value !== undefined),
      ) as Partial<Values>),
    },
  });

  const fieldsPerStep: Record<number, (keyof Values)[]> = {
    0: ['subjects', 'subjectOther', 'learningGoal', 'currentLevel', 'specificTopics'],
    1: ['teacherGenderPref', 'specialNotes'],
    2: ['preferredSchedule', 'timezone', 'sessionsPerWeek', 'budget'],
  };

  const next = async () => {
    const ok = await form.trigger(fieldsPerStep[step]);
    if (ok) setStep((s) => Math.min(s + 1, steps.length - 1));
  };

  const back = () => setStep((s) => Math.max(s - 1, 0));

  const mutation = useMutation({
    mutationFn: (intake: IntakeForm) => saveFamilyStudentIntake(childId, intake),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: familyKeys.students });
      queryClient.invalidateQueries({ queryKey: familyKeys.student(childId) });
      toast({
        title: 'Tutor request sent',
        description: 'We will match you with a tutor and let you know.',
      });
      router.push('/student/sessions');
      router.refresh();
    },
    onError: (error) => {
      toast({
        title: 'Could not send your request',
        description:
          error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (values: Values) => {
    const firstPreferredDay =
      DAYS.find((day) => values.preferredSchedule[day]) ?? 'Mon';
    const intake: IntakeForm = {
      subject:
        values.subjects[0] === 'Other' && values.subjectOther?.trim()
          ? values.subjectOther.trim()
          : values.subjects[0],
      subjects: values.subjects,
      subjectOther:
        values.subjects.includes('Other') ? values.subjectOther?.trim() : undefined,
      learningGoal: values.learningGoal,
      currentLevel: values.currentLevel,
      specificTopics: values.specificTopics || undefined,
      teacherGenderPref: values.teacherGenderPref,
      specialNotes: values.specialNotes || undefined,
      preferredSchedule: values.preferredSchedule,
      preferredDays: DAYS.filter((day) => values.preferredSchedule[day]),
      preferredTime: values.preferredSchedule[firstPreferredDay] ?? 'Evening',
      timezone: values.timezone,
      sessionsPerWeek:
        values.sessionsPerWeek === 'Flexible'
          ? 'Flexible'
          : (Number(values.sessionsPerWeek) as 1 | 2 | 3),
      budget: values.budget,
    };
    mutation.mutate(intake);
  };

  // The request is only sent by a deliberate press on the Send button. A click
  // that started elsewhere (a dropdown option closing over the button, or the
  // Next button turning into Send under the pointer) must not send it.
  const sendPressStarted = useRef(false);
  const handleSendClick = (event: MouseEvent<HTMLButtonElement>) => {
    const fromKeyboard = event.detail === 0;
    const deliberate = fromKeyboard || sendPressStarted.current;
    sendPressStarted.current = false;
    if (!deliberate) return;
    void form.handleSubmit(onSubmit)();
  };

  return (
    <div className="space-y-6">
      <Stepper current={step} />
      <Form {...form}>
        {/* Never submits on its own (e.g. Enter in a field); only the Send button sends. */}
        <form onSubmit={(event) => event.preventDefault()} className="space-y-6">
          {step === 0 && <StepA form={form} />}
          {step === 1 && <StepB form={form} />}
          {step === 2 && <StepAvailability form={form} />}

          <div className="grid grid-cols-[auto_1fr] gap-2 pt-2 sm:flex sm:justify-between">
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-2xl px-5"
              onClick={back}
              disabled={step === 0}
            >
              Back
            </Button>
            {step < steps.length - 1 ? (
              <Button
                key="next"
                type="button"
                onClick={next}
                className="h-12 rounded-2xl px-6 text-[15px]"
              >
                Next
              </Button>
            ) : (
              <Button
                key="send"
                type="button"
                disabled={mutation.isPending}
                onPointerDown={() => {
                  sendPressStarted.current = true;
                }}
                onClick={handleSendClick}
                className="h-12 rounded-2xl px-6 text-[15px]"
              >
                {mutation.isPending ? 'Sending...' : 'Send tutor request'}
              </Button>
            )}
          </div>
        </form>
      </Form>
    </div>
  );
}

function Stepper({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2">
      {steps.map((s, i) => (
        <li key={s.key} className="flex items-center gap-2">
          <span
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full font-display text-sm font-bold',
              i <= current
                ? 'bg-brand text-white dark:bg-accent2-500 dark:text-brand'
                : 'bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-muted-foreground',
              i === current && 'ring-4 ring-brand/15 dark:ring-accent2-500/20',
            )}
          >
            {i + 1}
          </span>
          <span
            className={cn(
              'text-sm hidden sm:inline',
              i === current ? 'font-semibold text-brand dark:text-accent2-400' : 'text-gray-500 dark:text-muted-foreground',
            )}
          >
            {s.label}
          </span>
          {i < steps.length - 1 && (
            <span className="h-px w-6 bg-gray-200 dark:bg-border sm:w-12" />
          )}
        </li>
      ))}
    </ol>
  );
}

type FormApi = ReturnType<typeof useForm<Values>>;

function StepA({ form }: { form: FormApi }) {
  return (
    <div className="space-y-4">
      <FormField
        control={form.control}
        name="subjects"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Which subjects do you need a tutor for?</FormLabel>
            <FormControl>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SUBJECTS.map((subject) => {
                  const checked = field.value?.includes(subject);
                  return (
                    <label
                      key={subject}
                      className={cn(
                        'flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm cursor-pointer transition-colors',
                        checked
                          ? 'border-brand bg-brand-50 text-brand dark:border-accent2-400 dark:bg-accent2-500/15 dark:text-accent2-300'
                          : 'border-gray-200 hover:border-brand/40 dark:border-border',
                      )}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) => {
                          const set = new Set(field.value ?? []);
                          if (value) set.add(subject);
                          else set.delete(subject);
                          field.onChange(Array.from(set));
                        }}
                      />
                      {subject}
                    </label>
                  );
                })}
              </div>
            </FormControl>
            <FormMessage />
            {form.watch('subjects').includes('Other') && (
              <FormField
                control={form.control}
                name="subjectOther"
                render={({ field: otherField }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        placeholder="e.g. Chess, Spanish, Guitar"
                        {...otherField}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="learningGoal"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Learning goal</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="Exam prep">Exam prep</SelectItem>
                <SelectItem value="Catch up with school">
                  Catch up with school
                </SelectItem>
                <SelectItem value="General improvement">
                  General improvement
                </SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="currentLevel"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Current level</FormLabel>
            <FormControl>
              <RadioGroup
                value={field.value}
                onValueChange={field.onChange}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2"
              >
                {(['Struggling', 'Average', 'Above average'] as const).map((v) => (
                  <label
                    key={v}
                    className="flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm cursor-pointer transition-colors border-gray-200 hover:border-brand/40 has-[input:checked]:border-brand has-[input:checked]:bg-brand-50 dark:border-border dark:has-[input:checked]:border-accent2-400 dark:has-[input:checked]:bg-accent2-500/15"
                  >
                    <RadioGroupItem value={v} />
                    <span className="text-sm">{v}</span>
                  </label>
                ))}
              </RadioGroup>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="specificTopics"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Specific topics (optional)</FormLabel>
            <FormControl>
              <Textarea
                placeholder="e.g. struggles with algebra and word problems"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

function StepB({ form }: { form: FormApi }) {
  return (
    <div className="space-y-4">
      <FormField
        control={form.control}
        name="teacherGenderPref"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Teacher gender preference</FormLabel>
            <FormControl>
              <RadioGroup
                value={field.value}
                onValueChange={field.onChange}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2"
              >
                {(['No preference', 'Male', 'Female'] as const).map((v) => (
                  <label
                    key={v}
                    className="flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm cursor-pointer transition-colors border-gray-200 hover:border-brand/40 has-[input:checked]:border-brand has-[input:checked]:bg-brand-50 dark:border-border dark:has-[input:checked]:border-accent2-400 dark:has-[input:checked]:bg-accent2-500/15"
                  >
                    <RadioGroupItem value={v} />
                    <span className="text-sm">{v}</span>
                  </label>
                ))}
              </RadioGroup>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="specialNotes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Special notes (optional)</FormLabel>
            <FormControl>
              <Textarea
                placeholder="e.g. shy, short attention span, needs extra patience"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

function StepAvailability({ form }: { form: FormApi }) {
  return (
    <div className="space-y-4">
      <FormField
        control={form.control}
        name="preferredSchedule"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Preferred days and times</FormLabel>
            <FormControl>
              <div className="space-y-2">
                {DAYS.map((d) => {
                  const schedule = (field.value ?? {}) as PreferredSchedule;
                  const checked = !!schedule[d];
                  return (
                    <div
                      key={d}
                      className={cn(
                        'grid grid-cols-[auto_1fr] sm:grid-cols-[120px_1fr] gap-3 items-center rounded-2xl border px-3 py-3 dark:border-border',
                        checked
                          ? 'border-brand bg-accent2-50'
                          : 'border-gray-200',
                      )}
                    >
                      <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(c) => {
                            const next: PreferredSchedule = { ...schedule };
                            if (c) next[d] = next[d] ?? 'Evening';
                            else delete next[d];
                            field.onChange(next);
                          }}
                        />
                        {d}
                      </label>
                      <Select
                        value={schedule[d]}
                        disabled={!checked}
                        onValueChange={(time) => {
                          field.onChange({
                            ...schedule,
                            [d]: time as TimeBlock,
                          });
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select time" />
                        </SelectTrigger>
                        <SelectContent>
                          {TIME_BLOCKS.map((block) => (
                            <SelectItem key={block} value={block}>
                              {block}
                              {block === 'Morning' && ' (6am-12pm)'}
                              {block === 'Afternoon' && ' (12pm-5pm)'}
                              {block === 'Evening' && ' (5pm-10pm)'}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })}
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="timezone"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Timezone</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {TIMEZONES.map((timezone) => (
                  <SelectItem key={timezone} value={timezone}>
                    {timezone}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="sessionsPerWeek"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Sessions per week</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="1">1</SelectItem>
                  <SelectItem value="2">2</SelectItem>
                  <SelectItem value="3">3</SelectItem>
                  <SelectItem value="Flexible">Flexible</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="budget"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Your budget per session</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {BUDGET_TIERS.map((tier) => (
                    <SelectItem key={tier} value={tier}>
                      {tier}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500 dark:text-muted-foreground">
                We agree a price with you before you pay anything.
              </p>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  );
}

function StepC({ form }: { form: FormApi }) {
  return (
    <div className="space-y-4">
      <FormField
        control={form.control}
        name="preferredSchedule"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Preferred days and times</FormLabel>
            <FormControl>
              <div className="space-y-2">
                {DAYS.map((d) => {
                  const schedule = (field.value ?? {}) as PreferredSchedule;
                  const checked = !!schedule[d];
                  return (
                    <div
                      key={d}
                      className={cn(
                        'grid grid-cols-[auto_1fr] sm:grid-cols-[120px_1fr] gap-3 items-center rounded-2xl border px-3 py-3 dark:border-border',
                        checked
                          ? 'border-brand bg-accent2-50'
                          : 'border-gray-200',
                      )}
                    >
                      <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(c) => {
                            const next: PreferredSchedule = { ...schedule };
                            if (c) next[d] = next[d] ?? 'Evening';
                            else delete next[d];
                            field.onChange(next);
                          }}
                        />
                        {d}
                      </label>
                      <Select
                        value={schedule[d]}
                        disabled={!checked}
                        onValueChange={(time) => {
                          field.onChange({
                            ...schedule,
                            [d]: time as TimeBlock,
                          });
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select time" />
                        </SelectTrigger>
                        <SelectContent>
                          {TIME_BLOCKS.map((block) => (
                            <SelectItem key={block} value={block}>
                              {block}
                              {block === 'Morning' && ' (6am-12pm)'}
                              {block === 'Afternoon' && ' (12pm-5pm)'}
                              {block === 'Evening' && ' (5pm-10pm)'}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })}
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="timezone"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Timezone</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {TIMEZONES.map((timezone) => (
                  <SelectItem key={timezone} value={timezone}>
                    {timezone}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="sessionsPerWeek"
          render={({ field }) => (
            <FormItem className="hidden">
              <FormLabel>Sessions per week</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="Morning">Morning (6am–12pm)</SelectItem>
                  <SelectItem value="Afternoon">
                    Afternoon (12pm–5pm)
                  </SelectItem>
                  <SelectItem value="Evening">Evening (5pm–10pm)</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="sessionsPerWeek"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Sessions per week</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="1">1</SelectItem>
                  <SelectItem value="2">2</SelectItem>
                  <SelectItem value="3">3</SelectItem>
                  <SelectItem value="Flexible">Flexible</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <FormField
        control={form.control}
        name="budget"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Your budget per session</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {BUDGET_TIERS.map((tier) => (
                  <SelectItem key={tier} value={tier}>
                    {tier}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-500 dark:text-muted-foreground">
              We agree a price with you before you pay anything.
            </p>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
