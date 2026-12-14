'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ToastAction } from '@/components/ui/toast';
import SendResetLink from '@/components/admin/SendResetLink';
import { useToast } from '@/hooks/use-toast';
import { alertKeys, getAdminAlerts, handleAlert, reopenAlert, type ActNowAlert } from '@/lib/api/alerts';
import { watchKeys } from '@/lib/api/watch';

// What the one button on each kind of item says.
const ACTIONS: Record<string, string> = {
  TUTOR_WAITING: 'Open requests',
  PAYMENT_FAILED: 'Open payments',
  PAYMENT_CHECK: 'Check payment',
  REFUND_FAILED: 'Open bookings',
  QUESTION_REPORTED: 'Check questions',
  CLASS_NO_LINK: 'Add the link',
  LESSON_REQUEST: 'Open request',
  OFF_PLATFORM: 'Open teachers',
  DISPUTE: 'Open dispute',
  PARENT_REPORTS: 'Send reports',
  BIG_DROP: 'See the students',
  AI_SPENDING: 'See AI spending',
};

export function useAdminAlerts(enabled = true) {
  return useQuery({
    queryKey: alertKeys.list,
    queryFn: getAdminAlerts,
    enabled,
    staleTime: 60_000,
    refetchInterval: 2 * 60_000,
    refetchIntervalInBackground: false,
  });
}

function ago(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.round(hours / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

/** Act now, then Today: the inside of the bell, and the top of the notifications page. */
export default function AlertList({ onNavigate }: { onNavigate?: () => void }) {
  const query = useAdminAlerts();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: alertKeys.list }),
      // A locked-out learner is on both lists.
      queryClient.invalidateQueries({ queryKey: watchKeys.list }),
    ]);
  const problem = (error: unknown) => {
    void refresh();
    toast({
      title: 'That did not work',
      description: error instanceof Error ? error.message : 'Please try again.',
      variant: 'destructive',
    });
  };

  const reopen = useMutation({ mutationFn: (id: string) => reopenAlert(id), onSuccess: refresh, onError: problem });
  const handle = useMutation({
    mutationFn: (alert: ActNowAlert) => handleAlert(alert.id),
    onSuccess: async (_result, alert) => {
      await refresh();
      toast({
        title: 'Marked handled',
        description: alert.title,
        action: (
          <ToastAction altText="Undo" onClick={() => reopen.mutate(alert.id)}>
            Undo
          </ToastAction>
        ),
      });
    },
    onError: problem,
  });

  if (query.isLoading) {
    return (
      <div className="space-y-2 p-4">
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-14 rounded-2xl" />
      </div>
    );
  }
  if (!query.data) {
    return (
      <div className="p-4 text-sm text-red-700 dark:text-red-300">
        <p>This list could not load.</p>
        <button type="button" onClick={() => query.refetch()} className="mt-1 min-h-[44px] font-semibold underline">
          {query.isFetching ? 'Trying again…' : 'Try again'}
        </button>
      </div>
    );
  }

  const { actNow, today } = query.data;
  return (
    <>
      <section aria-labelledby="act-now-title">
        <h3 id="act-now-title" className="flex items-center gap-2 px-4 pb-2 pt-4 text-sm font-semibold text-gray-950 dark:text-foreground">
          Act now
          {actNow.length > 0 && (
            <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold tabular-nums text-white">{actNow.length}</span>
          )}
        </h3>
        {actNow.length === 0 ? (
          <p className="flex items-center gap-2 px-4 pb-4 text-sm text-gray-600 dark:text-muted-foreground">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-accent2-600 dark:text-accent2-400" aria-hidden />
            Nothing is waiting for you.
          </p>
        ) : (
          <ul className="space-y-2 px-2 pb-2">
            {actNow.map((alert) => (
              <li key={alert.id} className="rounded-2xl bg-red-50 p-3 dark:bg-red-500/10">
                <p className="text-sm font-semibold text-gray-950 dark:text-foreground">{alert.title}</p>
                <p className="mt-0.5 break-words text-sm leading-5 text-gray-700 dark:text-foreground/80">{alert.body}</p>
                <p className="mt-0.5 text-xs text-gray-600 dark:text-muted-foreground">{ago(alert.createdAt)}</p>
                <div className="mt-2 flex flex-wrap items-start gap-x-1 gap-y-2">
                  {alert.kind === 'LOCKED_OUT' ? (
                    <div className="-mt-2">
                      <SendResetLink userId={alert.link?.split('/').pop() ?? ''} />
                    </div>
                  ) : (
                    alert.link && (
                      <Button asChild className="h-10 rounded-full px-4">
                        <Link href={alert.link} onClick={onNavigate}>
                          {ACTIONS[alert.kind] ?? 'Open'}
                          <span className="sr-only">: {alert.title}</span>
                        </Link>
                      </Button>
                    )
                  )}
                  {alert.canHandle && (
                    <Button
                      variant="ghost"
                      disabled={handle.isPending}
                      onClick={() => handle.mutate(alert)}
                      className="h-10 rounded-full px-4 hover:bg-red-100 dark:hover:bg-white/10"
                    >
                      Mark handled<span className="sr-only">: {alert.title}</span>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="today-title" className="border-t border-gray-100 dark:border-border">
        <h3 id="today-title" className="px-4 pb-1 pt-4 text-sm font-semibold text-gray-950 dark:text-foreground">
          Today
        </h3>
        {today.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-gray-600 dark:text-muted-foreground">
            New payments, tutor requests and students to watch show here.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 pb-2 dark:divide-border">
            {today.map((group) => (
              <li key={group.kind} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium tabular-nums text-gray-950 dark:text-foreground">{group.title}</p>
                  {group.detail && <p className="truncate text-sm text-gray-600 dark:text-muted-foreground">{group.detail}</p>}
                </div>
                <Button asChild variant="outline" className="h-10 shrink-0 rounded-full px-4">
                  <Link href={group.link} onClick={onNavigate}>
                    Open<span className="sr-only">: {group.title}</span>
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
