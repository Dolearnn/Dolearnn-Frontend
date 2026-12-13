'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ToastAction } from '@/components/ui/toast';
import { useToast } from '@/hooks/use-toast';
import { getAuthUser } from '@/lib/api/auth-storage';
import { ApiError } from '@/lib/api/client';
import { saveQuizAnswers, submitQuizAttempt } from '@/lib/api/quiz';
import { QUIZ_CLOSED, afterHandIn, canRetry, forgetQuiz, keepAnswers, openQuizzes, unsentQuizzes, within } from '@/lib/quiz-device';

const TRY_AGAIN_MS = 30_000;

/**
 * Sends answers and finished papers left on this device when the network was
 * down and the quiz was closed. Runs when the app opens, when the network
 * returns, and every 30 seconds while something is still waiting.
 */
export default function SendKeptAnswers() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let busy = false;
    let stopped = false;

    const run = async () => {
      if (busy || stopped) return;
      busy = true;
      clearTimeout(timer);
      const user = getAuthUser();
      let waiting = false;
      for (const { attemptId, answers = {}, handIn } of user ? unsentQuizzes(user.id) : []) {
        if (openQuizzes.has(attemptId)) continue;
        try {
          if (handIn) {
            const view = await within(45_000, (signal) => submitQuizAttempt(attemptId, answers, signal));
            afterHandIn(queryClient, attemptId, view);
            toast({
              title: 'Your finished quiz was sent',
              description: 'It was waiting on this device for the network.',
              action: (
                <ToastAction altText="See the result" onClick={() => router.push(`/student/practice/attempt/${attemptId}`)}>
                  See result
                </ToastAction>
              ),
            });
          } else {
            await within(20_000, (signal) => saveQuizAnswers(attemptId, answers, { signal }));
            // Opened again meanwhile: the quiz looks after its own answers.
            if (!openQuizzes.has(attemptId)) keepAnswers(attemptId, { unsent: false });
          }
        } catch (error) {
          if (canRetry(error)) {
            waiting = true;
            break;
          }
          if (error instanceof ApiError && error.status === 404) forgetQuiz(attemptId);
        }
      }
      busy = false;
      if (waiting && !stopped) timer = setTimeout(run, TRY_AGAIN_MS);
    };

    void run();
    window.addEventListener('online', run);
    window.addEventListener(QUIZ_CLOSED, run);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener('online', run);
      window.removeEventListener(QUIZ_CLOSED, run);
    };
  }, [queryClient, router, toast]);

  return null;
}
