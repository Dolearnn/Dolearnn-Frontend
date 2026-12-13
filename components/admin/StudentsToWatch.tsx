'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import SendResetLink from '@/components/admin/SendResetLink';
import WatchSettingsDialog from '@/components/admin/WatchSettingsDialog';
import { sheetContent } from '@/components/quiz/pills';
import { groupName } from '@/lib/api/metrics';
import {
  FLAG_TYPES,
  getWatchList,
  handleFlag,
  reopenFlag,
  watchKeys,
  type FlagType,
  type HandledFlag,
  type WatchedStudent,
  type WatchFlag,
} from '@/lib/api/watch';
import { cn } from '@/lib/utils';

const FIRST_SHOWN = 6;

// What each flag is called, what staff should do, and how the message starts.
export const FLAGS: Record<FlagType, { label: string; action: string; message: string }> = {
  LOCKED_OUT: {
    label: 'Locked out',
    action: 'Send a reset link',
    message: 'it looks like you are having trouble signing in. Can we help you get back in?',
  },
  PRO_ENDING: {
    label: 'Pro ending',
    action: 'Remind them to renew',
    message: 'your Pro plan ends soon. Would you like to renew so you keep your live classes and unlimited practice?',
  },
  MISSED_CLASS: {
    label: 'Missed classes',
    action: 'Ask what got in the way',
    message: 'we missed you in your last live classes. Is everything okay? The recordings are on your Classes page.',
  },
  SCORE_DROP: {
    label: 'Score dropping',
    action: 'Ask their teacher to go over the weak topics',
    message: 'we noticed your recent scores have dropped a little. Which topic is giving you trouble?',
  },
  INACTIVE: {
    label: 'Inactive',
    action: 'Message or call them',
    message: 'we have not seen you practise for a few days. A 10-minute quiz today will get you going again.',
  },
  STUCK: {
    label: 'Stuck on a topic',
    action: 'Offer one-to-one tutoring',
    message: 'one topic has been hard for you for a while. Would you like a teacher to go through it with you?',
  },
  FREE_LIMIT: {
    label: 'Reached the free limit',
    action: 'Invite them to Pro',
    message: 'you are practising a lot, well done! Pro gives you unlimited quizzes and live classes. Would you like to try it?',
  },
};

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });
}

function greeting(student: WatchedStudent, flag: WatchFlag) {
  return `Hi ${student.name.split(' ')[0]}, this is DoLearnn. ${sentence(FLAGS[flag.type].message)}`;
}

function sentence(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Students who are slipping, what to do, and who dealt with it. */
export default function StudentsToWatch() {
  const query = useQuery({ queryKey: watchKeys.list, queryFn: getWatchList, staleTime: 60_000, refetchInterval: 5 * 60_000 });
  const [tab, setTab] = useState<'open' | 'handled'>('open');
  const [type, setType] = useState<FlagType | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [handling, setHandling] = useState<{ student: WatchedStudent; flag: WatchFlag } | null>(null);
  const [editing, setEditing] = useState(false);

  const list = query.data;
  // Once the last student of a kind is handled, its filter goes too.
  const filter = type && list && list.counts[type] > 0 ? type : null;
  const matching = list?.students.filter((student) => !filter || student.flags.some((flag) => flag.type === filter)) ?? [];
  const shown = showAll ? matching : matching.slice(0, FIRST_SHOWN);

  return (
    <section
      id="watch"
      aria-labelledby="watch-title"
      className="scroll-mt-20 overflow-hidden rounded-3xl border border-gray-200/80 bg-white dark:border-border dark:bg-card"
    >
      <div className="p-4 sm:p-6 sm:pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="watch-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
              Students to watch
            </h2>
            <p className="mt-0.5 text-sm text-gray-500 dark:text-muted-foreground">
              Each one stays here until you mark it handled or the problem goes away.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => setEditing(true)}
            disabled={!list}
            className="h-11 shrink-0 rounded-2xl px-4"
            aria-label="Change when students are listed"
          >
            <Settings2 className="h-4 w-4 sm:mr-1.5" aria-hidden />
            <span className="hidden sm:inline">Settings</span>
          </Button>
        </div>

        {list && (
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-gray-100 p-1 dark:bg-white/5 sm:max-w-xs" role="radiogroup" aria-label="Show">
            {(
              [
                ['open', `To do (${list.students.length})`],
                ['handled', 'Handled'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={tab === value}
                onClick={() => setTab(value)}
                className={cn(
                  'h-11 rounded-xl px-3 text-sm font-semibold tabular-nums transition-colors',
                  tab === value
                    ? 'bg-white text-gray-950 shadow-sm dark:bg-accent2-500 dark:text-brand'
                    : 'text-gray-600 dark:text-muted-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {list && tab === 'open' && list.students.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by reason">
            {FLAG_TYPES.filter((item) => list.counts[item] > 0).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={filter === item}
                onClick={() => setType(filter === item ? null : item)}
                className={cn(
                  'h-10 rounded-full px-3.5 text-sm font-medium tabular-nums transition-colors',
                  filter === item
                    ? 'bg-brand text-white dark:bg-accent2-500 dark:text-brand'
                    : 'bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-muted-foreground',
                )}
              >
                {FLAGS[item].label} {list.counts[item]}
              </button>
            ))}
          </div>
        )}
      </div>

      {query.isLoading ? (
        <div className="space-y-2 px-4 pb-4 sm:px-6 sm:pb-6">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
        </div>
      ) : !list ? (
        <p className="px-4 pb-4 text-sm text-red-700 dark:text-red-300 sm:px-6 sm:pb-6">
          This list could not load. Refresh to try again.
        </p>
      ) : tab === 'handled' ? (
        <HandledList flags={list.handled} />
      ) : list.students.length === 0 ? (
        <p className="flex items-center gap-2 border-t border-gray-100 px-4 py-5 text-sm text-gray-700 dark:border-border dark:text-foreground/90 sm:px-6">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-accent2-600 dark:text-accent2-400" aria-hidden />
          Nobody needs a message right now.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border">
            {shown.map((student) => (
              <li key={student.id} className="px-4 py-4 sm:px-6">
                <p className="text-sm font-semibold text-gray-950 dark:text-foreground">
                  {student.name}
                  {student.department && (
                    <span className="font-normal text-gray-500 dark:text-muted-foreground">
                      {' '}
                      · {groupName('department', student.department)}
                    </span>
                  )}
                </p>
                <ul className="mt-2 space-y-3">
                  {student.flags.map((flag) => (
                    <li key={flag.id} className="sm:flex sm:items-start sm:justify-between sm:gap-4">
                      <div className="min-w-0">
                        <p className="text-sm text-gray-800 dark:text-foreground">
                          <strong className="font-semibold">{FLAGS[flag.type].label}.</strong> {flag.detail}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-muted-foreground">
                          {FLAGS[flag.type].action} · listed {shortDate(flag.raisedAt)}
                        </p>
                        {flag.type === 'LOCKED_OUT' && <SendResetLink userId={student.id} />}
                      </div>
                      <div className="mt-2 flex shrink-0 gap-2 sm:mt-0">
                        {flag.type !== 'LOCKED_OUT' && <MessageLink student={student} flag={flag} />}
                        <Button onClick={() => setHandling({ student, flag })} className="h-11 rounded-2xl px-4 max-sm:flex-1">
                          Mark handled
                          <span className="sr-only">
                            : {student.name}, {FLAGS[flag.type].label}
                          </span>
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {matching.length > FIRST_SHOWN && (
            <div className="border-t border-gray-100 p-3 dark:border-border">
              <Button variant="ghost" onClick={() => setShowAll(!showAll)} className="h-11 w-full rounded-2xl">
                {showAll ? 'Show fewer' : `Show all ${matching.length}`}
              </Button>
            </div>
          )}
        </>
      )}

      {list && tab === 'open' && (
        <p className="border-t border-gray-100 px-4 py-3 text-xs leading-5 text-gray-500 dark:border-border dark:text-muted-foreground sm:px-6">
          Students who stopped practising more than {list.newInactiveLimitDays} days ago are not added.
        </p>
      )}

      {handling && <HandleDialog {...handling} onClose={() => setHandling(null)} />}
      {editing && list && <WatchSettingsDialog settings={list.settings} onClose={() => setEditing(false)} />}
    </section>
  );
}

/** WhatsApp when the student gave a number, otherwise the Messages page. */
function MessageLink({ student, flag }: { student: WatchedStudent; flag: WatchFlag }) {
  return (
    <Button asChild variant="outline" className="h-11 rounded-2xl px-4 max-sm:flex-1">
      {student.whatsapp ? (
        <a
          href={`https://wa.me/${student.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(greeting(student, flag))}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          WhatsApp<span className="sr-only"> {student.name}</span>
        </a>
      ) : (
        <Link href={`/admin/messages?to=${student.id}`}>
          Message<span className="sr-only"> {student.name}</span>
        </Link>
      )}
    </Button>
  );
}

function HandleDialog({ student, flag, onClose }: { student: WatchedStudent; flag: WatchFlag; onClose: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const refresh = () => queryClient.invalidateQueries({ queryKey: watchKeys.list });
  const save = useMutation({
    mutationFn: () => handleFlag(flag.id, note),
    onSuccess: async () => {
      await refresh();
      onClose();
    },
    onError: (error) => {
      // Most likely another admin got there first: show the list as it is now.
      void refresh();
      onClose();
      toast({
        title: 'Not marked as handled',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('max-h-[90dvh] max-w-md', sheetContent)}>
        <DialogHeader>
          <DialogTitle>Mark {student.name} as handled?</DialogTitle>
          <DialogDescription>
            {FLAGS[flag.type].label}. {flag.detail}. Your name and the time are saved with it.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="watch-note">What did you do? (optional)</Label>
            <Textarea
              id="watch-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={300}
              rows={3}
              placeholder="e.g. Sent a WhatsApp message, will start again on Monday"
            />
          </div>
          <Button type="submit" disabled={save.isPending} className="h-12 w-full rounded-2xl">
            {save.isPending ? 'Saving…' : 'Mark handled'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function HandledList({ flags }: { flags: HandledFlag[] }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const reopen = useMutation({
    mutationFn: (id: string) => reopenFlag(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: watchKeys.list }),
    onError: (error) =>
      toast({
        title: 'Could not put it back',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      }),
  });

  if (flags.length === 0) {
    return (
      <p className="border-t border-gray-100 px-4 py-5 text-sm text-gray-500 dark:border-border dark:text-muted-foreground sm:px-6">
        Nothing handled in the last 30 days.
      </p>
    );
  }
  return (
    <ul className="max-h-[28rem] divide-y divide-gray-100 overflow-y-auto border-t border-gray-100 dark:divide-border dark:border-border">
      {flags.map((flag) => (
        <li key={flag.id} className="flex items-start gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1 text-sm">
            <p className="text-gray-800 dark:text-foreground">
              <strong className="font-semibold text-gray-950 dark:text-foreground">{flag.student.name}</strong> ·{' '}
              {FLAGS[flag.type].label}. {flag.detail}
            </p>
            {flag.note && <p className="text-gray-700 dark:text-foreground/90">{flag.note}</p>}
            <p className="text-xs text-gray-500 dark:text-muted-foreground">
              {flag.handledBy ?? 'An admin'}, {shortDate(flag.handledAt)}
              {flag.resolvedAt ? ` · resolved ${shortDate(flag.resolvedAt)}` : ' · not resolved yet'}
            </p>
          </div>
          {!flag.resolvedAt && (
            <Button
              variant="outline"
              disabled={reopen.isPending}
              onClick={() => reopen.mutate(flag.id)}
              className="h-11 shrink-0 rounded-2xl px-4"
            >
              Put back<span className="sr-only"> {flag.student.name}</span>
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
