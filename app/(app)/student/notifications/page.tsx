'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import NotificationList from '@/components/dashboard/NotificationList';
import PageHeader from '@/components/dashboard/PageHeader';
import ReminderToggle from '@/components/quiz/ReminderToggle';
import { PageShellSkeleton } from '@/components/dashboard/Skeletons';
import {
  listNotifications,
  markAllNotificationsRead,
  notificationKeys,
  setNotificationRead,
} from '@/lib/api/notifications';

export default function FamilyNotificationsPage() {
  const queryClient = useQueryClient();
  const notificationsQuery = useQuery({
    queryKey: notificationKeys.all,
    queryFn: listNotifications,
  });
  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
  const readMutation = useMutation({
    mutationFn: ({ id, read }: { id: string; read: boolean }) =>
      setNotificationRead(id, read),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });

  if (notificationsQuery.isLoading) {
    return <PageShellSkeleton />;
  }

  if (notificationsQuery.isError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Notifications" description="" />
        <div className="rounded-3xl bg-red-50 p-5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          <p>We could not load notifications right now.</p>
          <button
            type="button"
            onClick={() => notificationsQuery.refetch()}
            disabled={notificationsQuery.isFetching}
            className="mt-2 font-semibold underline disabled:opacity-60"
          >
            {notificationsQuery.isFetching ? 'Trying again…' : 'Try again'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <NotificationList
        initialItems={notificationsQuery.data ?? []}
        emptyDescription="Session updates and feedback will appear here."
        renderAction={(notification) =>
          // "Today's mission" carries the link that starts its five questions.
          notification.link?.startsWith('/student/practice?mission=') ? (
            <Link
              href={notification.link}
              className="mt-2 inline-flex h-10 items-center rounded-full bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700 dark:bg-accent2-500 dark:text-brand"
            >
              Start my mission
            </Link>
          ) : null
        }
        onMarkAllRead={() => markAllMutation.mutateAsync()}
        onToggleRead={async (id, read) => {
          await readMutation.mutateAsync({ id, read });
        }}
      />
      <ReminderToggle />
    </>
  );
}
