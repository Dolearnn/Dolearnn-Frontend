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

export type MetricValue = { value: number | null; numerator?: number; denominator?: number; people?: number };

/** The metrics that are compared week by week and open the students behind them. */
export type ComparedKey = Exclude<MetricKey, 'learners' | 'activeLearners' | 'retakeChange' | 'failedActions'>;
export type MetricDimension = 'department' | 'class' | 'subject' | 'source' | 'device';

export type MetricChange = {
  /** Points for rates and scores, percent for counts and money. */
  change: number | null;
  changeUnit: 'points' | 'percent';
  flag: 'drop' | 'rise' | null;
};

export type ComparisonRow = MetricChange & {
  key: ComparedKey;
  unit: MetricUnit;
  now: MetricValue;
  before: MetricValue;
  /** The same days of 8 weeks, oldest first. */
  trend: Array<number | null>;
};

export type Mover = MetricChange & {
  key: ComparedKey;
  dimension: MetricDimension | null;
  group: string | null;
  now: MetricValue;
  before: MetricValue;
};

export type WeeklyComparison = {
  weekStarts: string[];
  rows: ComparisonRow[];
  movers: { drops: Mover[]; rises: Mover[] };
  rules: { points: number; percent: number; students: number };
};

export type MetricsPeriod = 'week' | 'last_week' | 'month';

export type StudentsBehindQuery = {
  metric: ComparedKey;
  from: string;
  to: string;
  show: 'all' | 'done' | 'missed';
  dimension?: MetricDimension;
  group?: string;
};

export type StudentBehind = {
  id: string;
  name: string;
  department: string | null;
  source: string | null;
  whatsapp: string | null;
  signedUpAt: string;
  lastActiveAt: string | null;
  detail: string | null;
};

export type MetricPeriod = {
  from: string;
  to: string;
  values: Record<MetricKey, MetricValue>;
};

export type MetricsReport = {
  generatedAt: string;
  period: MetricsPeriod;
  /** Learners with a quiz, mock, Daily or Arena game today. */
  activeToday: number;
  /** Null for a month. */
  comparison: WeeklyComparison | null;
  definitions: MetricDefinition[];
  current: MetricPeriod & {
    details: {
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
  report: (period: MetricsPeriod) => ['admin', 'metrics', period] as const,
  students: (query: StudentsBehindQuery) => ['admin', 'metrics', 'students', query] as const,
  testAccounts: ['admin', 'metrics', 'test-accounts'] as const,
};

export async function getMetrics(period: MetricsPeriod = 'week') {
  const response = await apiFetch<{ metrics: MetricsReport }>(`/admin/metrics?period=${period}`);
  return response.metrics;
}

/** The students a number was worked out from. */
export async function getStudentsBehind(query: StudentsBehindQuery) {
  const params = new URLSearchParams({ metric: query.metric, from: query.from, to: query.to, show: query.show });
  if (query.dimension && query.group) {
    params.set('dimension', query.dimension);
    params.set('group', query.group);
  }
  return apiFetch<{ total: number; students: StudentBehind[] }>(`/admin/metrics/students?${params}`);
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
  if (unit === 'naira') return `${value < 0 ? '−' : ''}₦${count.format(Math.abs(value))}`;
  return count.format(value);
}

/** The size of a change: "14 points", "20%". Whether it fell or rose is shown beside it. */
export function formatChange(change: MetricChange) {
  if (change.change === null) return 'Nothing to compare';
  const size = count.format(Math.abs(change.change));
  if (change.changeUnit === 'percent') return `${size}%`;
  return `${size} ${size === '1' ? 'point' : 'points'}`;
}

/** Departments, sources and devices as an admin would say them. */
export function groupName(dimension: MetricDimension, group: string) {
  if (dimension === 'source') return group === 'direct' ? 'Direct or typed in' : sentenceCase(group.replace(/_/g, ' '));
  if (dimension === 'department') return sentenceCase(group.replace(/_/g, ' ').toLowerCase());
  return sentenceCase(group);
}

function sentenceCase(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
