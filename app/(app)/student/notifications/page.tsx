'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import NotificationList from '@/components/dashboard/NotificationList';
import PageHeader from '@/components/dashboard/PageHeader';
import ReminderToggle from '@/components/quiz/ReminderToggle';
import { PageShellSkeleton } from '@/components/dashboard/Skeletons';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationsSeen,
  notificationKeys,
  setNotificationRead,
} from '@/lib/api/notifications';
import { trackEvent } from '@/lib/api/activity';

function actionLabel(link: string) {
  if (link.startsWith('/student/practice?mission=retake:')) return 'Retake';
  if (link.startsWith('/student/practice?mission=')) return 'Start my mission';
  if (link === '/student/practice') return 'See them';
  if (link === '/student/week') return 'Open my week';
  if (link === '/student') return 'Start';
  if (link.startsWith('/student/classes')) return 'Open the class';
  if (link.startsWith('/student/plan')) return 'See my plan';
  return 'Open';
}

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

  const loaded = notificationsQuery.isSuccess;
  useEffect(() => {
    if (loaded) markNotificationsSeen();
  }, [loaded]);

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
          // A message with somewhere to go: the mission, the class, the plan.
          // Opening it is what the Messages report counts as acting on it.
          notification.link?.startsWith('/') ? (
            <Link
              href={notification.link}
              onClick={() => trackEvent({ event: 'message_acted', notificationId: notification.id })}
              className="mt-2 inline-flex h-10 items-center rounded-full bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700 dark:bg-accent2-500 dark:text-brand"
            >
              {notification.cta ?? actionLabel(notification.link)}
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
