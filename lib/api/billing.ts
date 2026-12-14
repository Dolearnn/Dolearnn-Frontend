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
  // True while the days running now are free ones from an invite.
  free?: boolean;
  // Where those days came from.
  freeFrom?: 'INVITE' | 'CODE' | 'AMBASSADOR' | null;
  proUntil: string | null;
  // During grace: when Pro switches off unless the learner renews.
  graceUntil: string | null;
  graceDays: number;
  // True for a free learner account (the limits below apply).
  limited: boolean;
  limits: { quizzesPerDay: number; utmePapersPerMonth: number };
  usage: { quizzesToday: number; utmePapersThisMonth: number };
  // The "Why Pro" moments this learner has been shown (missing from an older server).
  whyPro?: { seen: string[]; lastShownAt: string | null };
  products: PlanOffer[];
  // A live event's price, already in `products`.
  eventOffer?: { event: string; endsAt: string } | null;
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
  learner: { name: string; email: string; department?: Department | null; whatsapp?: string | null };
  note: string | null;
  // PAID; REVERSAL for the negative entry a refund adds; FAILED when Paystack declined it.
  status: 'PAID' | 'REVERSAL' | 'FAILED';
  createdAt: string;
  bankReference: string | null;
  recordedBy: string | null;
  refundedAt: string | null;
  refundReason: string | null;
}

export interface AdminSubscription {
  userId: string;
  name: string;
  email: string;
  department: Department | null;
  whatsapp: string | null;
  status: SubscriptionStatus;
  product: PlanProduct | null;
  proUntil: string | null;
  graceUntil: string | null;
  payments: number;
}

export interface AdminPlanFilters {
  product?: PlanProduct;
  department?: Department;
}

export interface AdminPlanReport {
  figures: {
    revenueThisMonth: number;
    activePro: number;
    renewalsDue: number;
    failed: number;
    renewalsDueDays: number;
    failedWithinDays: number;
  };
  purchases: AdminPlanPurchase[];
  // Learners on Pro now, or whose Pro ended in the last 30 days.
  subscriptions: AdminSubscription[];
  totals: Array<{ product: PlanProduct; count: number; amount: number }>;
  activeProLearners: number;
  // Filled in their details to pay in the last 30 days, but are not on Pro.
  leads: CheckoutLead[];
}

export const billingKeys = {
  me: ['billing', 'me'] as const,
  confirm: (reference: string) => ['billing', 'confirm', reference] as const,
  adminPurchases: ['billing', 'admin', 'purchases'] as const,
  adminReport: (filters: AdminPlanFilters) => ['billing', 'admin', 'purchases', filters] as const,
};

export const PRODUCT_NAMES: Record<PlanProduct, string> = {
  PRO_MONTH: 'Pro Monthly',
  PRO_3M: 'Pro 3 Months',
  EXAM_PASS: 'Exam Season Pass',
};

/** True when the server turned a quiz down because the free plan's limit is used. */
export function isPlanLimitError(error: unknown) {
  return error instanceof ApiError && error.code === 'PLAN_LIMIT';
}

export function getMyBilling() {
  return apiFetch<MyBilling>('/billing/me');
}

export type WhyProMoment = 'average_result' | 'free_limit' | 'streak' | 'exam_near';
export type WhyProClick = 'plans' | 'free_class';

/** "Why Pro" was shown, or a button on it was pressed. Never holds up the page. */
export function sendWhyPro(moment: WhyProMoment, clicked?: WhyProClick) {
  apiFetch<null>('/billing/why-pro', { method: 'POST', body: JSON.stringify({ moment, clicked }) }).catch(() => undefined);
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

export function getAdminPlanPurchases(filters: AdminPlanFilters = {}) {
  const params = new URLSearchParams();
  if (filters.product) params.set('product', filters.product);
  if (filters.department) params.set('department', filters.department);
  const query = params.toString();
  return apiFetch<AdminPlanReport>(`/admin/plans/purchases${query ? `?${query}` : ''}`);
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

// ── Details before paying ───────────────────────────────────────────────────

export type Department = 'SCIENCE' | 'ARTS' | 'COMMERCIAL';
export type DetailsStage = 'SS2' | 'SS3' | 'RECENT_SCHOOL_LEAVER' | 'OTHER';

export interface CheckoutDetails {
  department: Department | null;
  stage: DetailsStage | null;
  examYear: number | null;
  school: string | null;
  state: string | null;
  // International form, e.g. +2348031234567.
  whatsapp: string | null;
  parentWhatsapp: string | null;
  under18: boolean | null;
  guardianName: string | null;
  guardianConsentAt: string | null;
  externalExams: string[];
  subjects: Array<{ id: string; name: string }>;
  // True when the learner may go on to pay.
  complete: boolean;
}

export interface CheckoutDetailsInput {
  department: Department;
  stage?: DetailsStage | null;
  examYear?: number | null;
  school?: string | null;
  state?: string | null;
  whatsapp: string;
  parentWhatsapp?: string | null;
  under18: boolean;
  guardianName?: string | null;
  guardianConsent?: boolean;
  plan?: PlanProduct | null;
}

export const detailsKey = ['billing', 'details'] as const;

export function getCheckoutDetails() {
  return apiFetch<CheckoutDetails>('/billing/details');
}

/** Saved before Paystack opens, so the details are kept even if the payment is abandoned. */
export function saveCheckoutDetails(input: CheckoutDetailsInput) {
  return apiFetch<CheckoutDetails>('/billing/details', { method: 'PUT', body: JSON.stringify(input) });
}

export interface CheckoutLead {
  id: string;
  name: string;
  email: string;
  department: Department | null;
  whatsapp: string | null;
  parentWhatsapp: string | null;
  state: string | null;
  checkoutPlan: PlanProduct | null;
  checkoutDetailsAt: string | null;
}

export const DEPARTMENT_NAMES: Record<Department, string> = {
  SCIENCE: 'Science',
  ARTS: 'Arts',
  COMMERCIAL: 'Commercial',
};

export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta',
  'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT Abuja', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi',
  'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara',
] as const;
