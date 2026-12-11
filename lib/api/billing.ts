import { apiFetch, ApiError } from '@/lib/api/client';

export type PlanProduct = 'PRO_MONTH' | 'PRO_3M' | 'EXAM_PASS';

// ACTIVE: paid up. GRACE: ran out a few days ago, still Pro. EXPIRED: back on
// Free. CANCELLED: the last payment was refunded. NONE: never paid.
export type SubscriptionStatus = 'NONE' | 'ACTIVE' | 'GRACE' | 'EXPIRED' | 'CANCELLED';

export interface PlanOffer {
  product: PlanProduct;
  name: string;
  days: number;
  months: number;
  price: number;
  // The usual price; higher than `price` while the founding offer runs.
  fullPrice: number;
  foundingEndsAt: string | null;
}

export interface PlanPurchase {
  id: string;
  product: PlanProduct;
  amount: number;
  gateway: 'PAYSTACK' | 'OFFLINE' | string;
  channel: string | null;
  reference: string;
  paidAt: string | null;
  startsAt: string | null;
  endsAt: string | null;
  refundedAt?: string | null;
}

export interface MyBilling {
  plan: 'FREE' | 'PRO';
  status: SubscriptionStatus;
  product: PlanProduct | null;
  proUntil: string | null;
  // During grace: when Pro switches off unless the learner renews.
  graceUntil: string | null;
  graceDays: number;
  // True for a free learner account (the limits below apply).
  limited: boolean;
  limits: { quizzesPerDay: number; utmePapersPerMonth: number };
  usage: { quizzesToday: number; utmePapersThisMonth: number };
  products: PlanOffer[];
  onlinePayment: boolean;
  purchases: PlanPurchase[];
}

export interface CheckoutResult {
  status: 'PENDING' | 'PAID' | 'FAILED';
  product: PlanProduct;
  endsAt: string | null;
}

export interface AdminPlanPurchase extends Omit<PlanPurchase, 'reference'> {
  reference: string;
  learner: { name: string; email: string };
  note: string | null;
  // PAID, or REVERSAL for the negative entry a refund adds.
  status: 'PAID' | 'REVERSAL';
  bankReference: string | null;
  recordedBy: string | null;
  refundedAt: string | null;
  refundReason: string | null;
}

export interface AdminPlanReport {
  purchases: AdminPlanPurchase[];
  totals: Array<{ product: PlanProduct; count: number; amount: number }>;
  activeProLearners: number;
}

export const billingKeys = {
  me: ['billing', 'me'] as const,
  confirm: (reference: string) => ['billing', 'confirm', reference] as const,
  adminPurchases: ['billing', 'admin', 'purchases'] as const,
};

export const PRODUCT_NAMES: Record<PlanProduct, string> = {
  PRO_MONTH: 'Pro, 30 days',
  PRO_3M: 'Pro, 90 days',
  EXAM_PASS: 'Exam Season Pass',
};

/** True when the server turned a quiz down because the free plan's limit is used. */
export function isPlanLimitError(error: unknown) {
  return error instanceof ApiError && error.code === 'PLAN_LIMIT';
}

export function getMyBilling() {
  return apiFetch<MyBilling>('/billing/me');
}

export function startCheckout(product: PlanProduct) {
  return apiFetch<{ authorizationUrl: string; reference: string }>('/billing/checkout', {
    method: 'POST',
    body: JSON.stringify({ product }),
  });
}

export function confirmCheckout(reference: string) {
  return apiFetch<CheckoutResult>('/billing/confirm', {
    method: 'POST',
    body: JSON.stringify({ reference }),
  });
}

export function getAdminPlanPurchases() {
  return apiFetch<AdminPlanReport>('/admin/plans/purchases');
}

export function recordOfflinePlanPurchase(input: {
  email: string;
  product: PlanProduct;
  bankReference: string;
  amount?: number;
  note?: string;
}) {
  return apiFetch<AdminPlanPurchase>('/admin/plans/purchases', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

/** Records a refund: the payment is kept, a reversal entry is added, Pro time from it ends. */
export function refundPlanPurchase(purchaseId: string, reason: string) {
  return apiFetch<{ refunded: boolean; reversalId: string }>(`/admin/plans/purchases/${encodeURIComponent(purchaseId)}/refund`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

// The plan a visitor picked on the pricing page (/register?plan=pro_monthly),
// remembered through sign-up and onboarding until they reach the Plan page.
const PLAN_INTENT_KEY = 'dolearn.plan.intent';
const PLAN_CODES: Record<string, PlanProduct> = { pro_monthly: 'PRO_MONTH', pro_3m: 'PRO_3M' };

export function planFromCode(code: string | null | undefined): PlanProduct | null {
  return (code && PLAN_CODES[code.toLowerCase()]) || null;
}

export function rememberPlanIntent(code: string | null | undefined) {
  const product = planFromCode(code);
  if (!product) return;
  try {
    window.sessionStorage.setItem(PLAN_INTENT_KEY, product);
  } catch {
    // Storage unavailable: the learner simply chooses again on the Plan page.
  }
}

export function readPlanIntent(clear = false): PlanProduct | null {
  try {
    const value = window.sessionStorage.getItem(PLAN_INTENT_KEY);
    if (clear) window.sessionStorage.removeItem(PLAN_INTENT_KEY);
    return value === 'PRO_MONTH' || value === 'PRO_3M' ? value : null;
  } catch {
    return null;
  }
}
