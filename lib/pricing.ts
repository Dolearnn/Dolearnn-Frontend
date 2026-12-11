/*
 * The prices shown on the public site, in one place. Only offers people can
 * actually buy today belong here. The learner plans must match the backend
 * (Dolearnn-Backend/src/features/billing/plans.ts), which sets what Paystack charges.
 */
export const PRICING = {
  // A school licence: class diagnostics, dashboards and reports for a year.
  schoolYear: 900_000,
  // Pro for 30 days, and for 90 days in one payment. What Paystack charges is
  // set in the backend's Plan table; keep these the same.
  proMonth: 7_000,
  proMonthDays: 30,
  pro3m: 20_000,
  pro3mDays: 90,
  // The Exam Season Pass is no longer sold. Kept for the admin screen, which
  // still lists passes bought earlier.
  examPass: 12_000,
  examPassMonths: 3,
  examPassFounding: 8_000,
  foundingEndsAt: '2027-01-01T00:00:00+01:00',
} as const;

// What the free plan includes each day / month (the backend enforces it).
export const FREE_LIMITS = {
  quizzesPerDay: 5,
  utmePapersPerMonth: 1,
} as const;

/** Today's Exam Season Pass price, and the usual price while the founding offer runs. */
export function examPassPrice(now = new Date()) {
  const founding = now < new Date(PRICING.foundingEndsAt);
  return { price: founding ? PRICING.examPassFounding : PRICING.examPass, was: founding ? PRICING.examPass : null };
}

// Facts about the question bank shown on the public site. Keep them true.
// `questions` is only the fallback for when the live count (GET /public/stats)
// cannot be fetched; never set it above the real bank.
export const BANK_FACTS = {
  questions: '4,000+',
  subjects: 20,
  exams: 6,
  utmeQuestions: 180,
  utmeHours: 2,
} as const;

/** A count rounded down for display: 15,480 -> "15,000+", 7,812 -> "7,500+". */
export function roundedDown(count: number) {
  const step = count >= 10_000 ? 1_000 : count >= 1_000 ? 500 : 100;
  return `${(Math.floor(count / step) * step).toLocaleString('en-NG')}+`;
}
