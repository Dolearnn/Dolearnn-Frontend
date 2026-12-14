'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, MessageCircle, Plus } from 'lucide-react';
import { card, CopyButton, errorText, Field, LoadError, shortDate } from '@/components/admin/growth/parts';
import PageHeader from '@/components/dashboard/PageHeader';
import { sheetContent } from '@/components/quiz/pills';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { addAmbassador, endAmbassador, growthKeys, listAmbassadors, markAirtimeSent, type AmbassadorList, type AmbassadorRow } from '@/lib/api/growth';
import { localPhone } from '@/lib/phone';
import { cardLink } from '@/lib/share-card';
import { cn } from '@/lib/utils';

function AddDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (list: AmbassadorList) => void }) {
  const [email, setEmail] = useState('');
  const [school, setSchool] = useState('');
  const add = useMutation({
    mutationFn: () => addAmbassador({ email: email.trim(), school: school.trim() }),
    onSuccess: (list) => {
      setEmail('');
      setSchool('');
      onDone(list);
      onClose();
    },
  });
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={cn(sheetContent, 'grid-cols-[minmax(0,1fr)] sm:max-w-md')}>
        <DialogHeader>
          <DialogTitle>New ambassador</DialogTitle>
          <DialogDescription>They get Pro free for a year, and a page that shows the friends who join and pay.</DialogDescription>
        </DialogHeader>
        <form
          className="min-w-0 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            add.mutate();
          }}
        >
          <Field label="Email they sign in with" hint="They need a DoLearnn account first.">
            <Input required type="email" autoComplete="off" className="h-12 rounded-xl" value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          <Field label="School">
            <Input required minLength={3} maxLength={120} className="h-12 rounded-xl" value={school} onChange={(event) => setSchool(event.target.value)} />
          </Field>
          {add.isError && (
            <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
              {errorText(add.error)}
            </p>
          )}
          <Button type="submit" className="h-12 w-full rounded-2xl text-[15px]" disabled={add.isPending}>
            {add.isPending ? 'Adding…' : 'Add ambassador'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Ambassador({ row, perReward, onChange }: { row: AmbassadorRow; perReward: number; onChange: (list: AmbassadorList) => void }) {
  const { toast } = useToast();
  const [ending, setEnding] = useState(false);
  const failed = (error: unknown) => toast({ title: 'That did not work', description: errorText(error), variant: 'destructive' });
  const sent = useMutation({ mutationFn: (number: number) => markAirtimeSent(row.userId, number), onSuccess: onChange, onError: failed });
  const end = useMutation({ mutationFn: () => endAmbassador(row.userId), onSuccess: onChange, onError: failed });
  const due = row.rewards.filter((reward) => !reward.airtimeSentAt);

  return (
    <li className={cn(card, row.endedAt && 'opacity-75')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/admin/students/${row.userId}`} className="block truncate text-base font-semibold text-gray-950 hover:underline dark:text-foreground">
            {row.name}
          </Link>
          <p className="text-sm text-gray-600 dark:text-muted-foreground">{row.school}</p>
          <p className="text-sm text-gray-600 dark:text-muted-foreground">
            {row.endedAt ? `Ended ${shortDate(row.endedAt)}` : `Since ${shortDate(row.since)}`}
          </p>
        </div>
        <dl className="flex shrink-0 gap-5 text-right">
          <div className="flex flex-col-reverse">
            <dt className="text-xs text-gray-600 dark:text-muted-foreground">Joined</dt>
            <dd className="font-display text-2xl font-bold tabular-nums text-gray-950 dark:text-foreground">{row.joined}</dd>
          </div>
          <div className="flex flex-col-reverse">
            <dt className="text-xs text-gray-600 dark:text-muted-foreground">Paid</dt>
            <dd className="font-display text-2xl font-bold tabular-nums text-gray-950 dark:text-foreground">{row.paying}</dd>
          </div>
        </dl>
      </div>

      {due.map((reward) => (
        <div key={reward.number} className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-amber-950 dark:bg-amber-500/10 dark:text-amber-100">
          <p>
            <strong className="font-semibold">{reward.number * perReward} paying friends on {shortDate(reward.earnedAt)}.</strong> Send airtime to{' '}
            {row.whatsapp ? localPhone(row.whatsapp) : 'them. They have not given a WhatsApp number, so ask by email'}.
          </p>
          <Button className="mt-3 h-11 rounded-2xl" disabled={sent.isPending} onClick={() => sent.mutate(reward.number)}>
            I have sent it
          </Button>
        </div>
      ))}

      {!row.endedAt && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {row.code && <CopyButton className="h-11 rounded-2xl" label="Copy their link" text={cardLink('invite', row.code)} />}
          {row.whatsapp && (
            <Button asChild variant="outline" className="h-11 rounded-2xl">
              <a href={`https://wa.me/${row.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">
                <MessageCircle className="mr-2 h-4 w-4" aria-hidden /> WhatsApp
              </a>
            </Button>
          )}
          {ending ? (
            <span className="flex flex-wrap items-center gap-2 text-sm text-gray-700 dark:text-foreground/85">
              Their free Pro stops today.
              <Button variant="destructive" className="h-11 rounded-2xl" disabled={end.isPending} onClick={() => end.mutate()}>
                End it
              </Button>
              <Button variant="ghost" className="h-11 rounded-2xl" onClick={() => setEnding(false)}>
                Keep
              </Button>
            </span>
          ) : (
            <Button variant="ghost" className="h-11 rounded-2xl text-gray-600 dark:text-muted-foreground" onClick={() => setEnding(true)}>
              End
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

export default function AdminAmbassadorsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: growthKeys.ambassadors, queryFn: listAmbassadors });
  const [adding, setAdding] = useState(false);
  const show = (list: AmbassadorList) => queryClient.setQueryData(growthKeys.ambassadors, list);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ambassadors"
        description="One SS3 student per school. Airtime and a certificate for every 10 paying friends."
        action={
          <Button className="h-12 rounded-2xl px-5" onClick={() => setAdding(true)}>
            <Plus className="mr-2 h-4 w-4" aria-hidden /> New ambassador
          </Button>
        }
      />
      {query.isLoading ? (
        <Skeleton className="h-64 rounded-3xl" />
      ) : !query.data ? (
        <LoadError what="The ambassadors" onRetry={() => void query.refetch()} />
      ) : query.data.ambassadors.length === 0 ? (
        <section className={cn(card, 'py-10 text-center')}>
          <Award className="mx-auto h-8 w-8 text-gray-400" aria-hidden />
          <h2 className="mt-3 font-display text-lg font-bold text-gray-950 dark:text-foreground">No ambassadors yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-gray-600 dark:text-muted-foreground">
            Choose a student who already uses DoLearnn. They share their own link, and friends who join with it are counted here.
          </p>
        </section>
      ) : (
        <ul className="grid items-start gap-4 lg:grid-cols-2">
          {query.data.ambassadors.map((row) => (
            <Ambassador key={row.userId} row={row} perReward={query.data.perReward} onChange={show} />
          ))}
        </ul>
      )}
      <AddDialog open={adding} onClose={() => setAdding(false)} onDone={show} />
    </div>
  );
}
