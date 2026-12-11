import { apiFetch } from '@/lib/api/client';

/*
 * The shared admin numbers (backend src/features/metrics/metrics.service.ts).
 * Overview, Impact and the Monday email all read these, so each word means one
 * thing everywhere.
 */
export type MetricKey =
  | 'learners'
  | 'newSignups'
  | 'activated'
  | 'cameBack'
  | 'weeklyActive'
  | 'activeLearners'
  | 'scoreChange'
  | 'retakeChange'
  | 'freeToPro'
  | 'proRevenue'
  | 'classAttendance'
  | 'renewal'
  | 'failedActions';

export type MetricUnit = 'count' | 'percent' | 'points' | 'naira';

export type MetricDefinition = { key: MetricKey; label: string; unit: MetricUnit; definition: string };

export type MetricValue = { value: number | null; numerator?: number; denominator?: number };

export type MetricPeriod = {
  from: string;
  to: string;
  values: Record<MetricKey, MetricValue>;
};

export type MetricsReport = {
  generatedAt: string;
  period: 'week' | 'month';
  definitions: MetricDefinition[];
  current: MetricPeriod & {
    details: {
      signupsBySource: Array<{ source: string; signups: number; activated: number; cameBack: number; paid: number }>;
      proPayments: number;
      classes: { held: number; joins: number };
      renewalsWaiting: number;
      failedTop: Array<{ action: string; reason: string | null; count: number }>;
    };
  };
  previous: MetricPeriod;
  cohorts: Array<{ weekStart: string; size: number; week1: number | null; week2: number | null; week4: number | null; week8: number | null }>;
};

export type TestAccount = { id: string; name: string; email: string; role: string; createdAt: string };

export const metricKeys = {
  report: (period: 'week' | 'month') => ['admin', 'metrics', period] as const,
  testAccounts: ['admin', 'metrics', 'test-accounts'] as const,
};

export async function getMetrics(period: 'week' | 'month' = 'week') {
  const response = await apiFetch<{ metrics: MetricsReport }>(`/admin/metrics?period=${period}`);
  return response.metrics;
}

export async function listTestAccounts() {
  const response = await apiFetch<{ accounts: TestAccount[] }>('/admin/metrics/test-accounts');
  return response.accounts;
}

export async function setTestAccount(email: string, isTest: boolean) {
  const response = await apiFetch<{ account: TestAccount }>('/admin/metrics/test-accounts', {
    method: 'PUT',
    body: JSON.stringify({ email, isTest }),
  });
  return response.account;
}

const count = new Intl.NumberFormat('en-NG');

/** A metric value as shown on a tile: 1,204 · 38% · +6.5 pts · ₦7,000. */
export function formatMetric(unit: MetricUnit, value: number | null) {
  if (value === null) return '–';
  if (unit === 'percent') return `${Math.round(value)}%`;
  if (unit === 'points') return `${value > 0 ? '+' : ''}${value} pts`;
  if (unit === 'naira') return `₦${count.format(value)}`;
  return count.format(value);
}
