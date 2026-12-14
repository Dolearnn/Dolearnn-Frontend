'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { openWhyPro } from '@/components/billing/WhyPro';
import { billingKeys, getMyBilling, isPlanLimitError } from '@/lib/api/billing';
import { quizKeys, startQuizAttempt } from '@/lib/api/quiz';
import { canShowWhyPro, limitOffer } from '@/lib/why-pro';

// Starts a quiz and opens it. The response already contains the questions, so
// it is placed straight into the cache and the attempt page needs no second request.
export function useStartQuiz() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: startQuizAttempt,
    onSuccess: (view) => {
      queryClient.setQueryData(quizKeys.attempt(view.attempt.id), view);
      // The free plan's "quizzes left today" has changed.
      void queryClient.invalidateQueries({ queryKey: billingKeys.me });
      // Never padded with repeats: a thin topic gives a shorter quiz, and says so.
      if (view.resumed) {
        toast({
          title: 'Continuing your unfinished quiz',
          description: 'You had already opened this one, so we brought it back with your answers.',
        });
      }
      if (view.shortened) {
        toast({
          title: `Only ${view.shortened.available} questions available`,
          description: `You asked for ${view.shortened.requested}. This is every question we have for this choice right now, so the quiz is shorter. Nothing is repeated.`,
        });
      }
      router.push(`/student/practice/attempt/${view.attempt.id}`);
    },
    onError: async (error, input) => {
      // A free account has used today's quizzes or this month's UTME paper:
      // say why Pro is worth it the first time, then go to the plans.
      if (isPlanLimitError(error)) {
        const billing = await queryClient.fetchQuery({ queryKey: billingKeys.me, queryFn: getMyBilling }).catch(() => undefined);
        if (billing && canShowWhyPro(billing, 'free_limit') && openWhyPro(limitOffer(billing, Boolean(input.utme)))) return;
        router.push(`/student/plan?reason=${input.utme ? 'utme' : 'quizzes'}`);
        return;
      }
      toast({
        title: 'Could not start the quiz',
        description:
          error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });
}
