'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import DailyPlayersCard from '@/components/admin/DailyPlayersCard';
import DailySettingsCard from '@/components/admin/DailySettingsCard';
import PageHeader from '@/components/dashboard/PageHeader';
import { MathText } from '@/components/quiz/MathText';
import { Skeleton } from '@/components/ui/skeleton';
import { dailyKeys, getDailyToday } from '@/lib/api/daily';

/** The longest line of a question, which is enough to find it in the bank. */
function searchFor(text: string) {
  return text
    .split(/[\r\n]+/)
    .reduce((longest, line) => (line.trim().length > longest.length ? line.trim() : longest), '')
    .slice(0, 100);
}

function TodaysQuestions() {
  const query = useQuery({ queryKey: dailyKeys.today, queryFn: getDailyToday });
  if (query.isLoading) return <Skeleton className="h-96 rounded-3xl" />;
  if (!query.data) {
    return (
      <div className="rounded-3xl bg-red-50 p-5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
        <p>Today&apos;s questions could not load.</p>
        <button type="button" className="mt-2 font-semibold underline" onClick={() => query.refetch()}>Try again</button>
      </div>
    );
  }

  return (
    <section aria-labelledby="daily-today-title" className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-6">
      <h2 id="daily-today-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
        Today&apos;s quiz <span className="tabular-nums">#{query.data.number}</span>
      </h2>
      <p className="mt-0.5 text-sm text-gray-500 dark:text-muted-foreground">
        Everyone gets these questions. A correction reaches people who answer it from now on.
      </p>
      <ol className="mt-3 divide-y divide-gray-100 dark:divide-border">
        {query.data.questions.map((question) => (
          <li key={question.id} className="py-3.5">
            <p className="whitespace-pre-line text-sm font-medium text-gray-900 dark:text-foreground"><MathText text={question.text} /></p>
            <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">
              Answer: <MathText text={question.options.find((option) => option.id === question.correctOptionId)?.text ?? ''} />
            </p>
            <p className="mt-1 flex items-center gap-3 text-xs text-gray-500 dark:text-muted-foreground">
              {question.subject}
              {question.source === 'bank' && (
                <Link
                  href={`/admin/content/questions?search=${encodeURIComponent(searchFor(question.text))}`}
                  className="inline-flex min-h-[44px] items-center font-semibold text-brand underline-offset-4 hover:underline dark:text-accent2-400"
                >
                  Open in the question bank
                </Link>
              )}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function AdminDailyPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Daily quiz" description="A new quiz is made from the question bank each midnight." />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <DailySettingsCard />
        <DailyPlayersCard />
      </div>
      <TodaysQuestions />
    </div>
  );
}
