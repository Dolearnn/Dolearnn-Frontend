'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Minus, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { dailyKeys, getDailySettings, saveDailyPlan, type DailyPlan } from '@/lib/api/daily';

/** The exam and subjects the next quizzes are made of. */
export default function DailySettingsCard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: dailyKeys.settings, queryFn: getDailySettings });
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const saved = query.data?.plan;

  useEffect(() => {
    if (saved) setPlan(saved);
  }, [saved]);

  const save = useMutation({
    mutationFn: saveDailyPlan,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: dailyKeys.settings });
      toast({ title: 'Saved', description: "Used from tomorrow's quiz." });
    },
    onError: (error) =>
      toast({
        title: 'Could not save',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      }),
  });

  if (query.isLoading) return <Skeleton className="h-80 rounded-3xl" />;
  if (!query.data || !plan) {
    return (
      <div className="rounded-3xl bg-red-50 p-5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
        <p>The quiz settings could not load.</p>
        <button type="button" className="mt-2 font-semibold underline" onClick={() => query.refetch()}>Try again</button>
      </div>
    );
  }

  const { exams, total } = query.data;
  const subjects = exams.find((exam) => exam.slug === plan.examSlug)?.subjects ?? [];
  const chosen = plan.subjects.map((row) => ({ ...row, ...subjects.find((subject) => subject.slug === row.slug) }));
  const others = subjects.filter((subject) => !plan.subjects.some((row) => row.slug === subject.slug));
  const sum = plan.subjects.reduce((count, row) => count + row.count, 0);
  const changed = JSON.stringify(plan) !== JSON.stringify(saved);

  const chooseExam = (examSlug: string) => {
    const offered = exams.find((exam) => exam.slug === examSlug)?.subjects ?? [];
    // Keep the subjects the new exam has too.
    setPlan({ examSlug, subjects: plan.subjects.filter((row) => offered.some((subject) => subject.slug === row.slug)) });
  };
  const setCount = (slug: string, count: number) =>
    setPlan({ ...plan, subjects: plan.subjects.map((row) => (row.slug === slug ? { ...row, count } : row)) });

  return (
    <section aria-labelledby="daily-settings-title" className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-6">
      <h2 id="daily-settings-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">What the quiz is made of</h2>
      <p className="mt-0.5 text-sm text-gray-500 dark:text-muted-foreground">
        {total} questions a day from the question bank. Unused ones come first, then those used longest ago.
      </p>

      <div className="mt-4">
        <Select value={plan.examSlug} onValueChange={chooseExam}>
          <SelectTrigger aria-label="Exam" className="h-11 rounded-2xl sm:w-64"><SelectValue placeholder="Exam" /></SelectTrigger>
          <SelectContent>
            {exams.map((exam) => <SelectItem key={exam.slug} value={exam.slug}>{exam.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <ul className="mt-3 divide-y divide-gray-100 dark:divide-border">
        {chosen.map((row) => (
          <li key={row.slug} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-900 dark:text-foreground">{row.name ?? row.slug}</p>
              <p className="text-xs tabular-nums text-gray-500 dark:text-muted-foreground">
                {(row.questions ?? 0).toLocaleString('en-GB')} questions in the bank
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button size="icon" variant="outline" className="h-10 w-10 rounded-full" aria-label={`Fewer ${row.name} questions`} disabled={row.count <= 1} onClick={() => setCount(row.slug, row.count - 1)}>
                <Minus className="h-4 w-4" aria-hidden />
              </Button>
              <span className="w-8 text-center font-display text-lg font-bold tabular-nums text-gray-950 dark:text-foreground" aria-label={`${row.count} a day`}>{row.count}</span>
              <Button size="icon" variant="outline" className="h-10 w-10 rounded-full" aria-label={`More ${row.name} questions`} disabled={row.count >= total} onClick={() => setCount(row.slug, row.count + 1)}>
                <Plus className="h-4 w-4" aria-hidden />
              </Button>
              <Button size="icon" variant="ghost" className="h-10 w-10 rounded-full text-gray-500 dark:text-muted-foreground" aria-label={`Remove ${row.name}`} onClick={() => setPlan({ ...plan, subjects: plan.subjects.filter((item) => item.slug !== row.slug) })}>
                <X className="h-4 w-4" aria-hidden />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      {others.length > 0 && (
        <Select
          key={plan.subjects.length}
          onValueChange={(slug) => setPlan({ ...plan, subjects: [...plan.subjects, { slug, count: Math.max(1, total - sum) }] })}
        >
          <SelectTrigger aria-label="Add a subject" className="mt-2 h-11 rounded-2xl sm:w-64"><SelectValue placeholder="Add a subject" /></SelectTrigger>
          <SelectContent>
            {others.map((subject) => <SelectItem key={subject.slug} value={subject.slug}>{subject.name}</SelectItem>)}
          </SelectContent>
        </Select>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button className="h-11 rounded-2xl px-5" disabled={!changed || sum !== total || save.isPending} onClick={() => save.mutate(plan)}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
        <p role="status" className={sum === total ? 'text-sm text-gray-500 dark:text-muted-foreground' : 'text-sm font-medium text-amber-700 dark:text-amber-300'}>
          {sum === total ? "Changes start with tomorrow's quiz." : `The numbers add up to ${sum}. They must add up to ${total}.`}
        </p>
      </div>
    </section>
  );
}
