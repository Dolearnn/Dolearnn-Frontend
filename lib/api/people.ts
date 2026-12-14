import type { Stage, StudentFlag } from '@/lib/api/activity-log';
import type { PlanProduct } from '@/lib/api/billing';
import { apiFetch } from '@/lib/api/client';
import type { Band } from '@/lib/api/messages';

/* The Students page (backend admin/people and admin/accounts). */

export const PLANS = ['LEAD', 'FREE', 'PRO', 'EXPIRED', 'ARCHIVED'] as const;
export type PersonPlan = (typeof PLANS)[number];
export const PLAN_LABELS: Record<PersonPlan, string> = {
  LEAD: 'Not signed up',
  FREE: 'Free',
  PRO: 'Pro',
  EXPIRED: 'Expired',
  ARCHIVED: 'Archived',
};

export const BAND_LABELS: Record<Band, string> = { struggling: 'Struggling', average: 'Average', strong: 'Strong' };

export const LEVEL_LABELS: Record<string, string> = {
  SS2: 'SS2',
  SS3: 'SS3',
  RECENT_SCHOOL_LEAVER: 'School leaver',
  OTHER: 'Other class',
};

export type LeadStatus = 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'ARCHIVED';
export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  QUALIFIED: 'Interested',
  ARCHIVED: 'Archived',
};

export type Person = {
  kind: 'student' | 'lead';
  id: string;
  name: string | null;
  department: string | null;
  level: string | null;
  plan: PersonPlan;
  stage: Exclude<Stage, 'PRO'> | null;
  band: Band | null;
  joinedAt: string;
  lastSeen: string;
  flag: StudentFlag | null;
  /** Leads only: how to reach them, as they have no account to open. */
  email: string | null;
  phone: string | null;
  leadStatus: LeadStatus | null;
  leadSources: Array<'WAITLIST' | 'NEWSLETTER'> | null;
};

export type PeopleFilters = {
  page: number;
  search: string;
  plan: PersonPlan | '';
  department: string;
  level: string;
  band: string;
  stage: string;
  seenDays: string;
  flagged: boolean;
};

export type PersonRecord = {
  plan: 'FREE' | 'PRO';
  expired: boolean;
  proUntil: string | null;
  quizzes: number;
  scores: Array<{ id: string; name: string; scorePercent: number; submittedAt: string }>;
  payments: Array<{ id: string; product: PlanProduct; amount: number; paidAt: string | null; refundedAt: string | null }>;
  mergedAccounts: number;
};

export type Account = {
  id: string;
  name: string;
  email: string;
  suggestedEmail: string | null;
  whatsapp: string | null;
  signIn: string[];
  isTest: boolean;
  joinedAt: string;
  lastSeen: string;
  plan: 'FREE' | 'PRO';
  proUntil: string | null;
  payments: number;
  quizzes: number;
};

export type DuplicatePair = {
  accounts: Array<{ id: string; name: string; email: string; isTest: boolean; joinedAt: string }>;
  reasons: Array<'WHATSAPP' | 'EMAIL' | 'NAME'>;
};

export const peopleKeys = {
  all: ['admin', 'people'] as const,
  list: (filters: PeopleFilters) => ['admin', 'people', 'list', filters] as const,
  record: (id: string) => ['admin', 'people', 'record', id] as const,
  email: (id: string) => ['admin', 'people', 'email', id] as const,
  duplicates: ['admin', 'people', 'duplicates'] as const,
  compare: (first: string, second: string) => ['admin', 'people', 'compare', first, second] as const,
};

export function listPeople({ page, flagged, ...filters }: PeopleFilters) {
  const query = new URLSearchParams({ page: String(page) });
  for (const [name, value] of Object.entries(filters)) if (value.trim()) query.set(name, value.trim());
  if (flagged) query.set('flagged', 'true');
  return apiFetch<{
    people: Person[];
    counts: Record<PersonPlan, number>;
    pagination: { page: number; pageSize: number; total: number; totalPages: number };
  }>(`/admin/people?${query}`);
}

export const getPersonRecord = (id: string) => apiFetch<PersonRecord>(`/admin/people/${encodeURIComponent(id)}`);

export const getEmailToFix = (id: string) =>
  apiFetch<{ name: string; email: string; suggestion: string | null }>(`/admin/accounts/${encodeURIComponent(id)}/email`);

export const saveEmail = (id: string, email: string) =>
  apiFetch<{ email: string; emailed: boolean }>(`/admin/accounts/${encodeURIComponent(id)}/email`, {
    method: 'PUT',
    body: JSON.stringify({ email }),
  });

export const listDuplicates = async () => (await apiFetch<{ pairs: DuplicatePair[] }>('/admin/accounts/duplicates')).pairs;

export const compareAccounts = async (first: string, second: string) =>
  (await apiFetch<{ accounts: [Account, Account] }>(`/admin/accounts/compare?${new URLSearchParams({ first, second })}`)).accounts;

export const mergeAccounts = async (input: { keepId: string; removeId: string; emailFromId: string }) =>
  (await apiFetch<{ account: Account }>('/admin/accounts/merge', { method: 'POST', body: JSON.stringify(input) })).account;

export const saveLeadStatus = (id: string, status: LeadStatus) =>
  apiFetch(`/admin/leads/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
