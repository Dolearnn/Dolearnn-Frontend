'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { billingKeys } from '@/lib/api/billing';
import { redeemProCode } from '@/lib/api/growth';

const longDate = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** For a Pro code from a school or a lesson centre. Filled in when the learner came from a link with one. */
export default function RedeemCode({ code: given = '' }: { code?: string }) {
  const queryClient = useQueryClient();
  const [code, setCode] = useState(given);

  const redeem = useMutation({
    mutationFn: redeemProCode,
    onSuccess: () => {
      setCode('');
      void queryClient.invalidateQueries({ queryKey: billingKeys.me });
    },
  });

  return (
    <section aria-labelledby="redeem-heading" className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-6">
      <h2 id="redeem-heading" className="flex items-center gap-2 font-display text-lg font-bold text-gray-950 dark:text-foreground">
        <Ticket className="h-5 w-5 text-brand dark:text-accent2-400" aria-hidden /> Have a code from your school?
      </h2>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          redeem.mutate(code);
        }}
      >
        <Input
          aria-label="Pro code"
          aria-describedby={redeem.isError ? 'redeem-error' : undefined}
          aria-invalid={redeem.isError || undefined}
          value={code}
          onChange={(event) => {
            setCode(event.target.value.toUpperCase());
            if (redeem.isError) redeem.reset();
          }}
          placeholder="ABCD-EFGH"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={40}
          className="h-12 min-w-0 flex-1 rounded-2xl font-display text-lg font-bold tracking-[0.08em] placeholder:font-normal placeholder:text-gray-400"
        />
        <Button type="submit" className="h-12 rounded-2xl px-5 text-[15px]" disabled={redeem.isPending || code.trim().length < 4}>
          {redeem.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
          Use code
        </Button>
      </form>
      {redeem.isError && (
        <p id="redeem-error" role="alert" className="mt-2 text-sm font-medium text-red-700 dark:text-red-300">
          {redeem.error instanceof Error ? redeem.error.message : 'Please try again.'}
        </p>
      )}
      {redeem.isSuccess && (
        <p role="status" className="mt-3 flex items-start gap-2 text-sm leading-6 text-gray-900 dark:text-foreground">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent2-600" aria-hidden />
          <span>
            <strong className="font-semibold">Pro is on until {longDate(redeem.data.endsAt)}.</strong> From {redeem.data.buyer}.
          </span>
        </p>
      )}
    </section>
  );
}
