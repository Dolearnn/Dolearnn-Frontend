'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { idlePill, selectedPill } from '@/components/quiz/pills';
import { useToast } from '@/hooks/use-toast';
import { CONFIDENCE, sendSelfCheck, weekKeys, weekRange, type Attended, type SelfCheckState } from '@/lib/api/week';
import { cn } from '@/lib/utils';

const ATTENDED: Array<{ value: Attended; label: string }> = [
  { value: 'ALL', label: 'Yes, all' },
  { value: 'SOME', label: 'Some' },
  { value: 'NONE', label: 'No' },
];

const card = 'rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-6';

function Choices<T extends string | number>({
  name,
  legend,
  options,
  value,
  onChange,
}: {
  name: string;
  legend: string;
  options: Array<{ value: T; label: string }>;
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-gray-950 dark:text-foreground">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'flex min-h-[44px] cursor-pointer items-center rounded-full border px-4 text-sm font-medium transition-colors [&:has(:focus-visible)]:ring-2 [&:has(:focus-visible)]:ring-ring',
              value === option.value ? selectedPill : idlePill,
            )}
          >
            <input type="radio" name={name} className="sr-only" checked={value === option.value} onChange={() => onChange(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Three quick questions on Sunday. The teachers of the learner's live classes can read the answers. */
export default function SelfCheckCard({ check }: { check: SelfCheckState }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [confidence, setConfidence] = useState<number | null>(null);
  const [hardest, setHardest] = useState('');
  const [attended, setAttended] = useState<Attended | null>(null);

  const send = useMutation({
    mutationFn: () => sendSelfCheck({ confidence: confidence!, hardest: hardest.trim(), ...(attended ? { attended } : {}) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: weekKeys.mine }),
    onError: (error) =>
      toast({
        title: 'Could not send your answers',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      }),
  });

  if (check.answers) {
    const label = CONFIDENCE.find((option) => option.value === check.answers!.confidence)?.label;
    return (
      <section aria-labelledby="self-check" className={cn(card, 'flex items-start gap-3')}>
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent2-700 dark:text-accent2-400" aria-hidden />
        <div className="min-w-0">
          <h2 id="self-check" className="font-semibold text-gray-950 dark:text-foreground">
            Weekly check done
          </h2>
          <p className="mt-1 break-words text-sm leading-6 text-gray-600 dark:text-muted-foreground">
            Confidence: {label}. Hardest: {check.answers.hardest}.{check.teacherReads && ' Your class teacher can see this.'}
          </p>
        </div>
      </section>
    );
  }

  const ready = confidence !== null && hardest.trim().length >= 2 && (!check.askAttendance || attended !== null);

  return (
    <section aria-labelledby="self-check" className={card}>
      <h2 id="self-check" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
        How did your week go?
      </h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">
        {weekRange(check.weekStart)}.{' '}
        {check.teacherReads ? 'Your class teacher reads your answers, so they know what to help with.' : 'A minute to look back before the next week.'}
      </p>
      <form
        className="mt-5 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) send.mutate();
        }}
      >
        <Choices name="confidence" legend="How confident do you feel?" options={CONFIDENCE} value={confidence} onChange={setConfidence} />
        <div>
          <label htmlFor="hardest" className="text-sm font-semibold text-gray-950 dark:text-foreground">
            What was hardest?
          </label>
          {check.suggestions.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {check.suggestions.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={hardest === topic}
                  onClick={() => setHardest(topic)}
                  className={cn('min-h-[44px] rounded-full border px-4 text-left text-sm font-medium transition-colors', hardest === topic ? selectedPill : idlePill)}
                >
                  {topic}
                </button>
              ))}
            </div>
          )}
          <Input
            id="hardest"
            value={hardest}
            maxLength={200}
            onChange={(event) => setHardest(event.target.value)}
            placeholder={check.suggestions.length > 0 ? 'Or type another topic' : 'A topic, e.g. Logarithms'}
            className="mt-2 h-12 rounded-2xl text-base sm:text-sm"
          />
        </div>
        {check.askAttendance && (
          <Choices name="attended" legend="Did you attend your live classes?" options={ATTENDED} value={attended} onChange={setAttended} />
        )}
        <Button type="submit" disabled={!ready || send.isPending} className="h-12 w-full rounded-2xl px-6 sm:w-auto">
          {send.isPending ? 'Sending…' : check.teacherReads ? 'Send to my teacher' : 'Save my answers'}
        </Button>
      </form>
    </section>
  );
}
