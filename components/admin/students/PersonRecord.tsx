'use client';

import { useQuery } from '@tanstack/react-query';
import { timeAgo } from '@/components/admin/activity/format';
import { PRODUCT_NAMES } from '@/lib/api/billing';
import { formatMetric } from '@/lib/api/metrics';
import { getPersonRecord, peopleKeys } from '@/lib/api/people';
import { day } from './day';

const heading = 'font-display text-base font-bold text-gray-950 dark:text-foreground';
const note = 'mt-1 text-sm text-gray-600 dark:text-muted-foreground';
const rows = 'mt-1 divide-y divide-gray-100 text-sm dark:divide-border';

/** The student's latest scores and payments, above their day by day. */
export default function PersonRecord({ userId }: { userId: string }) {
  const { data, isError } = useQuery({ queryKey: peopleKeys.record(userId), queryFn: () => getPersonRecord(userId) });
  if (isError) return <p className="text-sm text-red-700 dark:text-red-300">The scores and payments could not load.</p>;
  if (!data) return null;

  const plan = data.plan === 'PRO' ? `Pro${data.proUntil ? ` until ${day(data.proUntil)}` : ''}` : data.expired ? 'Pro has ended' : 'Free plan';
  return (
    <div className="space-y-6">
      <section>
        <h3 className={heading}>Scores</h3>
        {data.scores.length === 0 ? (
          <p className={note}>No finished quiz yet.</p>
        ) : (
          <ul className={rows}>
            {data.scores.map((row) => (
              <li key={row.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="min-w-0 truncate text-gray-800 dark:text-foreground/90">{row.name}</span>
                <span className="shrink-0 text-gray-500 dark:text-muted-foreground">
                  {timeAgo(row.submittedAt)}
                  <strong className="ml-3 inline-block w-11 text-right font-semibold tabular-nums text-gray-950 dark:text-foreground">
                    {row.scorePercent}%
                  </strong>
                </span>
              </li>
            ))}
          </ul>
        )}
        {data.quizzes > data.scores.length && data.scores.length > 0 && (
          <p className={note}>
            The latest {data.scores.length} of {data.quizzes} quizzes.
          </p>
        )}
      </section>
      <section>
        <h3 className={heading}>Payments</h3>
        <p className={note}>
          {plan}
          {data.payments.length === 0 && ', no payments yet'}.
        </p>
        {data.payments.length > 0 && (
          <ul className={rows}>
            {data.payments.map((row) => (
              <li key={row.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="min-w-0 text-gray-800 dark:text-foreground/90">
                  {PRODUCT_NAMES[row.product]}
                  {row.refundedAt && <span className="text-red-700 dark:text-red-300"> (refunded)</span>}
                </span>
                <span className="shrink-0 tabular-nums text-gray-500 dark:text-muted-foreground">
                  {row.paidAt && day(row.paidAt)}
                  <strong className="ml-3 font-semibold text-gray-950 dark:text-foreground">{formatMetric('naira', row.amount)}</strong>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {data.mergedAccounts > 0 && (
        <p className="text-sm text-gray-600 dark:text-muted-foreground">
          {data.mergedAccounts === 1 ? 'Another account was' : `${data.mergedAccounts} other accounts were`} merged into this one.
        </p>
      )}
    </div>
  );
}
