import { apiFetch } from '@/lib/api/client';

// ── Pro codes for schools ───────────────────────────────────────────────────

export interface CodeBatch {
  id: string;
  buyer: string;
  days: number;
  amount: number;
  bankReference: string | null;
  note: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface CodeBatchRow extends CodeBatch {
  codes: number;
  used: number;
  cancelled: number;
}

export interface CodeBatchDetail extends CodeBatch {
  codes: Array<{ id: string; code: string; usedAt: string | null; cancelledAt: string | null; user: { id: string; name: string } | null }>;
}

export interface CodeBatchInput {
  buyer: string;
  count: number;
  days: number;
  amount: number;
  bankReference?: string;
  note?: string;
  expiresAt: string;
}

export const growthKeys = {
  codes: ['growth', 'codes'] as const,
  batch: (id: string) => ['growth', 'codes', id] as const,
  ambassadors: ['growth', 'ambassadors'] as const,
};

export const MAX_CODES = 500;

export const listCodeBatches = async () => (await apiFetch<{ batches: CodeBatchRow[] }>('/admin/codes')).batches;
export const getCodeBatch = (id: string) => apiFetch<CodeBatchDetail>(`/admin/codes/${encodeURIComponent(id)}`);
export const createCodeBatch = (input: CodeBatchInput) =>
  apiFetch<CodeBatchDetail>('/admin/codes', { method: 'POST', body: JSON.stringify(input) });
export const cancelUnusedCodes = (id: string) =>
  apiFetch<CodeBatchDetail>(`/admin/codes/${encodeURIComponent(id)}/cancel-unused`, { method: 'POST' });

/** "ABCD-EFGH" is easier to read out and type. The server ignores the dash. */
export const shownCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

// A code from a school's message (/register?code=...), kept through sign-up
// until the learner reaches the Plan page.
const CODE_KEY = 'dolearn.pro.code';

export function rememberProCode(code: string | null | undefined) {
  if (!code) return;
  try {
    window.localStorage.setItem(CODE_KEY, code.slice(0, 40));
  } catch {
    // Storage unavailable: the learner types the code instead.
  }
}

export function readProCode() {
  try {
    return window.localStorage.getItem(CODE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function forgetProCode() {
  try {
    window.localStorage.removeItem(CODE_KEY);
  } catch {
    // Nothing to clean up.
  }
}

export const redeemProCode = (code: string) =>
  apiFetch<{ buyer: string; days: number; endsAt: string }>('/billing/redeem', { method: 'POST', body: JSON.stringify({ code }) });

// ── Ambassadors ─────────────────────────────────────────────────────────────

export interface AmbassadorRow {
  userId: string;
  name: string;
  email: string;
  whatsapp: string | null;
  school: string;
  code: string | null;
  since: string;
  endedAt: string | null;
  joined: number;
  paying: number;
  rewards: Array<{ number: number; earnedAt: string; airtimeSentAt: string | null }>;
}

export interface AmbassadorList {
  perReward: number;
  ambassadors: AmbassadorRow[];
}

export const listAmbassadors = () => apiFetch<AmbassadorList>('/admin/ambassadors');
export const addAmbassador = (input: { email: string; school: string }) =>
  apiFetch<AmbassadorList>('/admin/ambassadors', { method: 'POST', body: JSON.stringify(input) });
export const endAmbassador = (userId: string) =>
  apiFetch<AmbassadorList>(`/admin/ambassadors/${encodeURIComponent(userId)}/end`, { method: 'POST' });
export const markAirtimeSent = (userId: string, number: number) =>
  apiFetch<AmbassadorList>(`/admin/ambassadors/${encodeURIComponent(userId)}/rewards/${number}/sent`, { method: 'POST' });
