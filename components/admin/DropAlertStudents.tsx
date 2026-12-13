'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import StudentsBehindDialog from '@/components/admin/StudentsBehindDialog';
import { getMetrics, metricKeys, type ComparedKey } from '@/lib/api/metrics';

/**
 * A big-drop alert links to /admin?drop=<number>&from=...&to=... Opens the
 * students behind that number, for the days the alert was about.
 */
export default function DropAlertStudents() {
  const params = useSearchParams();
  const router = useRouter();
  const [drop, from, to] = [params.get('drop'), params.get('from'), params.get('to')];
  const query = useQuery({ queryKey: metricKeys.report('week'), queryFn: () => getMetrics('week'), staleTime: 60_000, enabled: Boolean(drop) });
  const metric = query.data?.comparison?.rows.find((row) => row.key === drop)?.key as ComparedKey | undefined;

  if (!metric || !from || !to || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to))) return null;
  return (
    <StudentsBehindDialog
      key={`${metric}${from}`}
      target={{ metric, from, to, label: query.data?.definitions.find((item) => item.key === metric)?.label ?? metric }}
      onClose={() => router.replace('/admin', { scroll: false })}
    />
  );
}
