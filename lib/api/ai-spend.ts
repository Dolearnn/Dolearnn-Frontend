import { apiFetch } from '@/lib/api/client';

type Amount = { costUsd: number; calls: number };

export type AiSpend = {
  // False when no AI key is set on the server.
  enabled: boolean;
  // "2026-12", Lagos time.
  month: string;
  limitUsd: number;
  spentUsd: number;
  // New AI answers are paused.
  reached: boolean;
  warnPercent: number;
  calls: number;
  features: Array<Amount & { feature: string; label: string }>;
  // This month so far, every day included.
  days: Array<Amount & { day: string }>;
  // Oldest first, ending with this month.
  months: Array<Amount & { month: string }>;
};

export const aiSpendKeys = { report: ['admin', 'ai-spend'] as const };

export async function getAiSpend() {
  return (await apiFetch<{ spend: AiSpend }>('/admin/ai-spend')).spend;
}

export async function saveAiLimit(monthlyLimitUsd: number) {
  return (
    await apiFetch<{ spend: AiSpend }>('/admin/ai-spend/limit', { method: 'PUT', body: JSON.stringify({ monthlyLimitUsd }) })
  ).spend;
}
