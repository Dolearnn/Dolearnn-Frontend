'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import QuizIncomplete from '@/components/quiz/QuizIncomplete';
import QuizResults from '@/components/quiz/QuizResults';
import QuizRunner from '@/components/quiz/QuizRunner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api/client';
import { isIncompleteView, isSubmittedView, quizKeys } from '@/lib/api/quiz';
import { canRetry, loadQuizAttempt } from '@/lib/quiz-device';

export default function QuizAttemptPage() {
  const params = useParams<{ id: string }>();
  const pathname = usePathname();
  const practicePath = '/student/practice';

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: quizKeys.attempt(params.id),
    queryFn: () => loadQuizAttempt(params.id),
    // Runs with no network too: the paper may be on this device.
    networkMode: 'always',
    // The in-progress view is seeded by the start request and replaced by the
    // graded view on submit. Never refetch it underneath someone taking a quiz.
    staleTime: Infinity,
    retry: (count, err) =>
      !(err instanceof ApiError && [404, 410].includes(err.status)) && count < 1,
  });

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (isError || !data) {
    const expired = error instanceof ApiError && error.status === 410;
    const unreachable = isError && canRetry(error);
    return (
      <div className="max-w-md mx-auto rounded-2xl border border-gray-200 dark:border-border bg-white dark:bg-card p-8 text-center">
        <p className="text-base font-semibold text-gray-900 dark:text-foreground">
          {expired ? 'This quiz has expired' : 'We could not open this quiz'}
        </p>
        <p className="text-sm text-gray-500 dark:text-muted-foreground mt-1 mb-5">
          {unreachable
            ? 'We could not reach DoLearnn. Check your network and try again.'
            : error instanceof Error
              ? error.message
              : 'Please try again.'}
        </p>
        {unreachable && (
          <Button onClick={() => void refetch()} className="mb-2 mr-2 h-11 rounded-xl px-5">
            Try again
          </Button>
        )}
        <Button asChild variant={unreachable ? 'outline' : 'default'} className="h-11 rounded-xl px-5">
          <Link href={practicePath}>Back to practice</Link>
        </Button>
      </div>
    );
  }

  if (isIncompleteView(data)) return <QuizIncomplete view={data} />;

  return isSubmittedView(data) ? (
    <QuizResults view={data} />
  ) : (
    <QuizRunner view={data} />
  );
}
