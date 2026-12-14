'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { count, timeAgo } from '@/components/admin/activity/format';
import StudentPicker from '@/components/admin/messages/StudentPicker';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import type { StudentHit } from '@/lib/api/messages';
import { compareAccounts, getEmailToFix, listDuplicates, mergeAccounts, peopleKeys, type Account, type DuplicatePair } from '@/lib/api/people';
import { cn } from '@/lib/utils';
import { day } from './day';

const REASONS = { WHATSAPP: 'Same WhatsApp number', EMAIL: 'Nearly the same email', NAME: 'Same name' };
const muted = 'text-gray-600 dark:text-muted-foreground';
const heading = 'font-display text-base font-bold text-gray-950 dark:text-foreground';

/**
 * Two accounts of one student become one. Opened from the Students page (with
 * suggestions) or from a student (`startWith`), then: choose, compare, merge.
 */
export default function MergeSheet({
  startWith,
  onClose,
  onOpenStudent,
}: {
  startWith: string | null;
  onClose: () => void;
  onOpenStudent: (id: string) => void;
}) {
  const [pair, setPair] = useState<[string, string] | null>(null);

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <SheetHeader className="space-y-1 p-5 pr-12 text-left sm:p-6 sm:pr-12">
          <SheetTitle className="font-display text-xl font-bold">Merge two accounts</SheetTitle>
          <SheetDescription>For one student who signed up twice. All their work ends up on one account.</SheetDescription>
        </SheetHeader>
        <div className="px-5 pb-6 sm:px-6">
          {pair ? (
            <Compare pair={pair} onBack={() => setPair(null)} onClose={onClose} onOpenStudent={onOpenStudent} />
          ) : (
            <Choose startWith={startWith} onChosen={(first, second) => setPair([first, second])} />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Choose({ startWith, onChosen }: { startWith: string | null; onChosen: (first: string, second: string) => void }) {
  const [first, setFirst] = useState<StudentHit | null>(null);
  const [second, setSecond] = useState<StudentHit | null>(null);
  const start = useQuery({
    queryKey: peopleKeys.email(startWith ?? ''),
    queryFn: () => getEmailToFix(startWith!),
    enabled: Boolean(startWith),
  });
  const duplicates = useQuery({ queryKey: peopleKeys.duplicates, queryFn: listDuplicates });
  const firstId = startWith ?? first?.id;
  const pairs = (duplicates.data ?? []).filter((pair) => !startWith || pair.accounts.some(({ id }) => id === startWith));

  return (
    <div className="space-y-7">
      <section>
        <h3 className={heading}>{startWith ? 'Likely the same student' : 'Likely duplicates'}</h3>
        {duplicates.isLoading ? (
          <Skeleton className="mt-3 h-24 rounded-2xl" />
        ) : duplicates.isError ? (
          <p className="mt-1 text-sm text-red-700 dark:text-red-300">The suggestions could not load. You can still choose below.</p>
        ) : pairs.length === 0 ? (
          <p className={cn('mt-1 text-sm', muted)}>None found by name, email or WhatsApp number.</p>
        ) : (
          <>
            <p className={cn('mt-1 text-sm', muted)}>A suggestion only. Two students can share a name, and a family can share a phone.</p>
            <ul className="mt-3 space-y-2">
              {pairs.map((pair) => (
                <li key={pair.accounts.map(({ id }) => id).join(' ')}>
                  <Suggestion pair={pair} onChoose={() => onChosen(pair.accounts[0].id, pair.accounts[1].id)} />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section>
        <h3 className={heading}>Choose them yourself</h3>
        {startWith ? (
          <div className="mt-3 rounded-2xl bg-gray-100 px-4 py-3 text-sm dark:bg-white/5">
            <p className="truncate font-semibold text-gray-950 dark:text-foreground">{start.data?.name ?? 'This student'}</p>
            <p className={cn('truncate', muted)}>{start.data?.email}</p>
          </div>
        ) : (
          <StudentPicker student={first} onChange={setFirst} />
        )}
        {firstId && (
          <>
            <p className={cn('mt-4 text-sm', muted)}>Their other account</p>
            <StudentPicker student={second} onChange={setSecond} />
          </>
        )}
        {firstId && second && firstId === second.id && (
          <p className="mt-2 text-sm text-red-700 dark:text-red-300">That is the same account. Choose the other one.</p>
        )}
        {firstId && second && firstId !== second.id && (
          <Button onClick={() => onChosen(firstId, second.id)} className="mt-4 h-12 w-full rounded-2xl">
            Compare them
          </Button>
        )}
      </section>
    </div>
  );
}

function Suggestion({ pair, onChoose }: { pair: DuplicatePair; onChoose: () => void }) {
  return (
    <div className="rounded-2xl border border-gray-200 p-4 text-sm dark:border-border">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          {pair.accounts.map((account) => (
            <div key={account.id}>
              <p className="truncate font-semibold text-gray-950 dark:text-foreground">{account.name}</p>
              <p className={cn('break-all', muted)}>{account.email}</p>
            </div>
          ))}
        </div>
        <Button variant="outline" onClick={onChoose} className="h-11 shrink-0 rounded-2xl px-4">
          Compare<span className="sr-only"> the accounts of {pair.accounts[0].name}</span>
        </Button>
      </div>
      <p className="mt-2 text-xs text-gray-500 dark:text-muted-foreground">
        {pair.reasons.map((reason) => REASONS[reason]).join(' · ')}
        {pair.accounts[0].isTest && ' · Test accounts'}
      </p>
    </div>
  );
}

function Compare({
  pair,
  onBack,
  onClose,
  onOpenStudent,
}: {
  pair: [string, string];
  onBack: () => void;
  onClose: () => void;
  onOpenStudent: (id: string) => void;
}) {
  const client = useQueryClient();
  const [keepId, setKeepId] = useState<string | null>(null);
  const [emailFrom, setEmailFrom] = useState<string | null>(null);
  const merge = useMutation({
    mutationFn: mergeAccounts,
    onSuccess: () => {
      for (const key of [['admin', 'people', 'list'], peopleKeys.duplicates, ['admin', 'people', 'record'], ['admin', 'activity']]) {
        void client.invalidateQueries({ queryKey: key });
      }
    },
  });
  const query = useQuery({
    queryKey: peopleKeys.compare(...pair),
    queryFn: () => compareAccounts(...pair),
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });

  if (merge.isSuccess) {
    const account = merge.data;
    return (
      <div role="status">
        <h3 className={heading}>They are now one account</h3>
        <p className={cn('mt-1 text-sm leading-6', muted)}>
          {account.name} has {count(account.quizzes, 'quiz', 'quizzes')} and {count(account.payments, 'Pro payment')}
          {account.proUntil ? `, with Pro until ${day(account.proUntil)}` : ''}. Our emails go to{' '}
          <span className="break-all">{account.email}</span>, and either email signs in.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => onOpenStudent(account.id)} className="h-11 rounded-2xl px-5">
            Open this student
          </Button>
          <Button variant="outline" onClick={onClose} className="h-11 rounded-2xl px-5">
            Done
          </Button>
        </div>
      </div>
    );
  }

  const back = (
    <Button variant="ghost" onClick={onBack} disabled={merge.isPending} className="-ml-3 h-11 rounded-2xl px-3">
      <ArrowLeft className="mr-2 h-4 w-4" aria-hidden /> Choose others
    </Button>
  );
  if (query.isLoading) return <Skeleton className="h-64 rounded-2xl" />;
  if (!query.data) {
    return (
      <>
        {back}
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
          {query.error instanceof Error ? query.error.message : 'The accounts could not load. Please try again.'}
        </p>
      </>
    );
  }

  const accounts = query.data;
  const keep = accounts.find(({ id }) => id === keepId) ?? accounts[0];
  const other = accounts.find(({ id }) => id !== keep.id)!;
  // A mistyped address gets no email, so the good one is chosen to start with.
  const emailFromId = emailFrom ?? (keep.suggestedEmail && !other.suggestedEmail ? other.id : keep.id);

  return (
    <div className="space-y-6">
      {back}
      <fieldset disabled={merge.isPending}>
        <legend className={heading}>Which account should stay?</legend>
        <p className={cn('mt-1 text-sm', muted)}>
          Where the two disagree, like the department, this one wins. If both have a password, this one’s is the one that works.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {accounts.map((account) => (
            <Option key={account.id} name="keep" checked={keep.id === account.id} onChange={() => setKeepId(account.id)}>
              <AccountFacts account={account} />
            </Option>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={merge.isPending}>
        <legend className={heading}>Which email should we write to?</legend>
        <div className="mt-3 space-y-2">
          {accounts.map((account) => (
            <Option key={account.id} name="email" checked={emailFromId === account.id} onChange={() => setEmailFrom(account.id)}>
              <span className="break-all text-sm font-medium text-gray-950 dark:text-foreground">{account.email}</span>
              {account.suggestedEmail && <span className="block text-xs text-amber-800 dark:text-amber-300">This looks mistyped</span>}
            </Option>
          ))}
        </div>
      </fieldset>

      <div className="rounded-2xl bg-gray-100 p-4 text-sm leading-6 text-gray-800 dark:bg-white/5 dark:text-foreground/90">
        <p>
          {keep.name} will have {count(keep.quizzes + other.quizzes, 'quiz', 'quizzes')} and {count(keep.payments + other.payments, 'Pro payment')}.
          Scores, messages and lessons move too{keep.proUntil && other.proUntil ? ', and the Pro time of both is added up' : ''}. Either email will
          sign in.
        </p>
        <p className="mt-2 font-semibold">This cannot be undone. Check that both belong to the same student.</p>
      </div>
      {merge.isError && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {merge.error instanceof Error ? merge.error.message : 'The accounts were not merged. Please try again.'}
        </p>
      )}
      <Button
        onClick={() => merge.mutate({ keepId: keep.id, removeId: other.id, emailFromId })}
        disabled={merge.isPending}
        className="h-12 w-full rounded-2xl"
      >
        {merge.isPending ? 'Merging…' : 'Merge into one account'}
      </Button>
    </div>
  );
}

function Option({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label
      className={cn(
        'flex min-h-[48px] cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-ring',
        checked ? 'border-brand bg-gray-50 dark:border-accent2-500 dark:bg-white/5' : 'border-gray-200 dark:border-border',
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="mt-0.5 h-4 w-4 shrink-0 accent-brand dark:accent-accent2-500" />
      <span className="min-w-0">{children}</span>
    </label>
  );
}

function planFact({ proUntil, payments }: Account) {
  if (proUntil) return `Pro until ${day(proUntil)}`;
  return payments > 0 ? 'Pro has ended' : 'Free';
}

function AccountFacts({ account }: { account: Account }) {
  const facts = [
    count(account.quizzes, 'quiz', 'quizzes'),
    planFact(account),
    account.payments > 0 && count(account.payments, 'Pro payment'),
    `Joined ${day(account.joinedAt)}`,
    `Last active ${timeAgo(account.lastSeen).toLowerCase()}`,
    `Signs in with ${account.signIn.join(' or ') || 'no password yet'}`,
    account.whatsapp && `WhatsApp ${account.whatsapp}`,
    account.isTest && 'Test account',
  ].filter(Boolean);
  return (
    <span className="block text-sm">
      <span className="block break-words font-semibold text-gray-950 dark:text-foreground">{account.name}</span>
      <span className={cn('block break-all', muted)}>{account.email}</span>
      <span className={cn('mt-2 block space-y-0.5', muted)}>
        {facts.map((fact) => (
          <span key={String(fact)} className="block">
            {fact}
          </span>
        ))}
      </span>
    </span>
  );
}
