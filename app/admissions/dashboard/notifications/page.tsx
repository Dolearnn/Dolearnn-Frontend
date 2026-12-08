'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { listMyNotifications } from '@/lib/api/admissions';
import { markAllNotificationsRead, setNotificationRead } from '@/lib/api/notifications';
import { Button, EmptyState, ErrorState, LoadingCards, PageTitle, cardClass } from '@/components/admissions/ui';
import { errorMessage, formatDateTime } from '@/lib/admissions';
import { cn } from '@/lib/utils';

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['adm', 'notifications'], queryFn: listMyNotifications });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['adm'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };
  const markOne = useMutation({ mutationFn: (id: string) => setNotificationRead(id, true), onSuccess: refresh });
  const markAll = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: refresh });
  const unread = (query.data ?? []).filter((item) => !item.read).length;

  return (
    <div className="space-y-5">
      <PageTitle
        title="Alerts"
        description="Announcements from institutions you follow, booking updates and replies from support."
        action={
          unread > 0 ? (
            <Button variant="small" loading={markAll.isPending} onClick={() => markAll.mutate()}>
              <CheckCheck className="h-4 w-4" aria-hidden /> Mark all read
            </Button>
          ) : undefined
        }
      />
      {query.isLoading ? (
        <LoadingCards count={3} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.length ? (
        <EmptyState icon={Bell} title="No alerts yet">Save institutions to hear about their announcements.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {query.data.map((item) => {
            const body = (
              <>
                <div className="flex items-start justify-between gap-2">
                  <p className={cn('text-sm', item.read ? 'font-medium text-gray-700 dark:text-muted-foreground' : 'font-semibold text-gray-950 dark:text-foreground')}>{item.title}</p>
                  {!item.read && <span className="mt-1.5 h-2.5 w-2.5 flex-none rounded-full bg-accent2-500" aria-label="Unread" />}
                </div>
                <p className="mt-0.5 whitespace-pre-line text-sm text-gray-600 dark:text-muted-foreground">{item.body}</p>
                <p className="mt-1 text-xs text-gray-500">{formatDateTime(item.createdAt)}</p>
              </>
            );
            return (
              <li key={item.id}>
                {item.link ? (
                  <Link href={item.link} onClick={() => !item.read && markOne.mutate(item.id)} className={cn(cardClass, 'block p-4 transition hover:border-brand/40')}>
                    {body}
                  </Link>
                ) : (
                  <button type="button" onClick={() => !item.read && markOne.mutate(item.id)} className={cn(cardClass, 'block w-full p-4 text-left')}>
                    {body}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
