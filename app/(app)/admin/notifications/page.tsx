'use client';

import AlertList, { useAdminAlerts } from '@/components/admin/AlertList';
import PageHeader from '@/components/dashboard/PageHeader';

const card = 'overflow-hidden rounded-3xl border border-gray-200/80 bg-white dark:border-border dark:bg-card';

function dayOf(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' });
}

export default function AdminNotificationsPage() {
  const query = useAdminAlerts();
  const summaries = query.data?.summaries ?? [];

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Notifications" description="Act-now items stay until someone handles them. All admins share this list." />
      <div className={card}>
        <AlertList />
      </div>

      {query.data && (
        <section className={card} aria-labelledby="summaries-title">
          <div className="p-4 sm:px-6">
            <h2 id="summaries-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
              Daily summaries
            </h2>
            <p className="mt-0.5 text-sm text-gray-500 dark:text-muted-foreground">
              New learners, Daily players, newsletter and waitlist. Sent to every admin by email at 8 pm.
            </p>
          </div>
          {summaries.length === 0 ? (
            <p className="border-t border-gray-100 px-4 py-5 text-sm text-gray-600 dark:border-border dark:text-muted-foreground sm:px-6">
              The first one comes at 8 pm.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border">
              {summaries.map((summary) => (
                <li key={summary.id} className="px-4 py-4 sm:px-6">
                  <p className="text-xs text-gray-500 dark:text-muted-foreground">{dayOf(summary.createdAt)}</p>
                  <p className="mt-0.5 text-sm font-semibold text-gray-950 dark:text-foreground">{summary.title}</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-6 text-gray-700 dark:text-foreground/80">{summary.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
