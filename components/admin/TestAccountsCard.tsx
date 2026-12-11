'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FlaskConical, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { listTestAccounts, metricKeys, setTestAccount } from '@/lib/api/metrics';

/*
 * Accounts left out of every admin number. example.com addresses are always
 * test accounts; staff add the learner accounts they test with here.
 */
export default function TestAccountsCard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const query = useQuery({ queryKey: metricKeys.testAccounts, queryFn: listTestAccounts });
  const mutation = useMutation({
    mutationFn: ({ address, isTest }: { address: string; isTest: boolean }) => setTestAccount(address, isTest),
    onSuccess: (account, { isTest }) => {
      setEmail('');
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast({ title: isTest ? `${account.name} is now a test account` : `${account.name} counts as a learner again` });
    },
    onError: (error) =>
      toast({ title: 'Could not change it', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' }),
  });

  const accounts = query.data ?? [];
  const own = accounts.filter((account) => !/@example\.com$/i.test(account.email));
  const exampleCount = accounts.length - own.length;

  return (
    <section aria-labelledby="test-accounts-title" className="rounded-3xl border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card">
      <h2 id="test-accounts-title" className="flex items-center gap-2 font-display text-lg font-bold text-gray-950 dark:text-foreground">
        <FlaskConical className="h-5 w-5 text-brand dark:text-accent2-300" aria-hidden /> Test accounts
      </h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">
        Left out of every number on these pages. Add the learner accounts the team tests with.
      </p>

      <form
        className="mt-4 grid gap-2 sm:flex"
        onSubmit={(event) => {
          event.preventDefault();
          if (email.trim()) mutation.mutate({ address: email.trim(), isTest: true });
        }}
      >
        <label htmlFor="test-account-email" className="sr-only">
          Email of the account
        </label>
        <Input
          id="test-account-email"
          type="email"
          inputMode="email"
          autoComplete="off"
          placeholder="email of the account"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-12 rounded-2xl"
        />
        <Button type="submit" disabled={mutation.isPending || !email.trim()} className="h-12 shrink-0 rounded-2xl px-5">
          Mark as test
        </Button>
      </form>

      {own.length > 0 && (
        <ul className="mt-4 divide-y divide-gray-100 dark:divide-border">
          {own.map((account) => (
            <li key={account.id} className="flex items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-gray-900 dark:text-foreground">{account.name}</span>
                <span className="block truncate text-xs text-gray-500 dark:text-muted-foreground">{account.email}</span>
              </span>
              <button
                type="button"
                onClick={() => mutation.mutate({ address: account.email, isTest: false })}
                disabled={mutation.isPending}
                aria-label={`Count ${account.name} as a learner again`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {exampleCount > 0 && (
        <p className="mt-3 text-xs text-gray-500 dark:text-muted-foreground">
          Plus {exampleCount} example.com {exampleCount === 1 ? 'account' : 'accounts'}, always left out.
        </p>
      )}
    </section>
  );
}
