'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api/client';
import { getEmailToFix, peopleKeys, saveEmail } from '@/lib/api/people';

/** The email a student signs in with, and a way to correct it when it was typed wrongly. */
export default function FixEmail({ userId, onDone }: { userId: string; onDone: () => void }) {
  const client = useQueryClient();
  const current = useQuery({ queryKey: peopleKeys.email(userId), queryFn: () => getEmailToFix(userId) });
  const [typed, setTyped] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (email: string) => saveEmail(userId, email),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: peopleKeys.all });
      void client.invalidateQueries({ queryKey: ['admin', 'activity'] });
    },
  });

  if (save.isSuccess) {
    return (
      <div role="status" className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-950 dark:bg-emerald-500/10 dark:text-emerald-100">
        <p className="font-semibold">Email corrected</p>
        <p className="mt-1 break-words">
          They now sign in with {save.data.email} and the same password.{' '}
          {save.data.emailed ? 'We sent a message there to tell them.' : 'The message to tell them could not be sent, so please let them know.'}
        </p>
        <Button variant="outline" onClick={onDone} className="mt-3 h-11 rounded-2xl px-4">
          Done
        </Button>
      </div>
    );
  }
  if (current.isLoading) return <Skeleton className="h-32 rounded-2xl" />;
  if (!current.data) return <p className="text-sm text-red-700 dark:text-red-300">The email could not load. Please try again.</p>;

  const email = typed ?? current.data.suggestion ?? current.data.email;
  const taken = save.error instanceof ApiError && save.error.code === 'EMAIL_TAKEN';
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(email);
      }}
      className="rounded-2xl bg-gray-100 p-4 text-sm dark:bg-white/5"
    >
      <p className="text-gray-600 dark:text-muted-foreground">
        Now: <span className="break-all font-medium text-gray-950 dark:text-foreground">{current.data.email}</span>
      </p>
      {current.data.suggestion && <p className="mt-1 text-amber-800 dark:text-amber-300">This looks mistyped. Check the correction below.</p>}
      <label htmlFor="fix-email" className="mt-3 block font-semibold text-gray-950 dark:text-foreground">
        Correct email
      </label>
      <Input
        id="fix-email"
        type="email"
        required
        autoComplete="off"
        value={email}
        onChange={(event) => setTyped(event.target.value)}
        aria-describedby="fix-email-note"
        className="mt-1.5 h-11 rounded-2xl bg-white dark:bg-background"
      />
      <p id="fix-email-note" className="mt-2 text-xs leading-5 text-gray-600 dark:text-muted-foreground">
        They will sign in with this email, so check it with them first. Their password stays the same.
      </p>
      {save.isError && (
        <div role="alert" className="mt-2 text-red-700 dark:text-red-300">
          <p>{save.error instanceof Error ? save.error.message : 'That did not save. Please try again.'}</p>
          {taken && (
            <Link href={`/admin/students?merge=${userId}`} className="inline-flex min-h-[44px] items-center font-semibold underline">
              Merge two accounts
            </Link>
          )}
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <Button type="submit" disabled={save.isPending || email.trim().toLowerCase() === current.data.email} className="h-11 rounded-2xl px-5">
          {save.isPending ? 'Saving…' : 'Save email'}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone} className="h-11 rounded-2xl px-4">
          Cancel
        </Button>
      </div>
    </form>
  );
}
