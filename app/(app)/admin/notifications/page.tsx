'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import SendResetLink from '@/components/admin/SendResetLink';
import NotificationList from '@/components/dashboard/NotificationList';
import PageHeader from '@/components/dashboard/PageHeader';
import { PageShellSkeleton } from '@/components/dashboard/Skeletons';
import {
  listNotifications,
  markAllNotificationsRead,
  notificationKeys,
  setNotificationRead,
} from '@/lib/api/notifications';

export default function AdminNotificationsPage() {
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
    <NotificationList
      initialItems={notificationsQuery.data ?? []}
      emptyDescription="Student deactivation alerts and operational updates will appear here."
      renderAction={(notification) => {
        // "Learner locked out" alerts point at /admin/unlock/:userId.
        const userId = notification.link?.match(/^\/admin\/unlock\/([\w-]+)$/)?.[1];
        return userId ? <SendResetLink userId={userId} /> : null;
      }}
      onMarkAllRead={() => markAllMutation.mutateAsync()}
      onToggleRead={async (id, read) => {
        await readMutation.mutateAsync({ id, read });
      }}
    />
  );
}
