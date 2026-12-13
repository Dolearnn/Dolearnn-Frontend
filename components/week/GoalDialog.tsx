'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { sheetContent, stickyFooter } from '@/components/quiz/pills';
import { useToast } from '@/hooks/use-toast';
import { saveWeeklyGoal, weekKeys, type WeeklyGoal } from '@/lib/api/week';
import { cn } from '@/lib/utils';

// The limits match the backend (src/features/week/week.routes.ts).
const TARGETS: Array<{ key: keyof WeeklyGoal; label: string; hint: string; min: number; max: number }> = [
  { key: 'practiceDays', label: 'Practice days', hint: 'Any quiz, Daily or Arena game counts', min: 1, max: 7 },
  { key: 'classes', label: 'Live classes', hint: 'Joined with the class link', min: 0, max: 5 },
  { key: 'retakes', label: 'Retakes', hint: 'Test a weak topic again', min: 0, max: 5 },
];

/** Set or change the weekly goal. Live classes are only asked of Pro learners. */
export default function GoalDialog({ goal, isPro, onClose }: { goal: WeeklyGoal | null; isPro: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [values, setValues] = useState<WeeklyGoal>(goal ?? { practiceDays: 5, classes: isPro ? 2 : 0, retakes: 1 });
  const targets = TARGETS.filter((target) => target.key !== 'classes' || isPro);

  const save = useMutation({
    mutationFn: () => saveWeeklyGoal(values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: weekKeys.mine });
      onClose();
    },
    onError: (error) =>
      toast({
        title: 'Could not save your goal',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      }),
  });

  const step = (key: keyof WeeklyGoal, by: number) => setValues((current) => ({ ...current, [key]: current[key] + by }));
  const stepButton =
    'flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 text-gray-900 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-35 dark:border-border dark:text-foreground dark:hover:bg-white/5';

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('max-h-[85vh] max-w-md overflow-y-auto', sheetContent)}>
        <DialogHeader>
          <DialogTitle>Your weekly goal</DialogTitle>
          <DialogDescription>It starts again every Monday. Change it whenever you like.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y divide-gray-100 dark:divide-border">
          {targets.map(({ key, label, hint, min, max }) => (
            <li key={key} className="flex items-center gap-3 py-4" role="group" aria-label={label}>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-950 dark:text-foreground">{label}</p>
                <p className="text-xs leading-5 text-gray-500 dark:text-muted-foreground">{hint}</p>
              </div>
              <button type="button" className={stepButton} onClick={() => step(key, -1)} disabled={values[key] <= min} aria-label={`Fewer: ${label}`}>
                <Minus className="h-4 w-4" aria-hidden />
              </button>
              <output aria-live="polite" className="w-7 text-center font-display text-2xl font-extrabold tabular-nums text-gray-950 dark:text-foreground">
                {values[key]}
              </output>
              <button type="button" className={stepButton} onClick={() => step(key, 1)} disabled={values[key] >= max} aria-label={`More: ${label}`}>
                <Plus className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <div className={stickyFooter}>
          <Button type="button" onClick={() => save.mutate()} disabled={save.isPending} className="h-12 w-full rounded-2xl">
            {save.isPending ? 'Saving…' : 'Save goal'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
