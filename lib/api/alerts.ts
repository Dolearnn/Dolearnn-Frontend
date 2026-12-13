import { apiFetch } from '@/lib/api/client';

/* The admin bell (backend src/features/alerts): one list shared by every admin. */
export type ActNowAlert = {
  id: string;
  kind: string;
  title: string;
  body: string;
  link: string | null;
  createdAt: string;
  /** False when the item only goes away once the work is done. */
  canHandle: boolean;
};

export type TodayGroup = { kind: string; title: string; detail: string | null; link: string };

export type DailySummary = { id: string; title: string; body: string; createdAt: string };

export type AdminAlerts = { actNow: ActNowAlert[]; today: TodayGroup[]; summaries: DailySummary[] };

export const alertKeys = { list: ['admin', 'alerts'] as const };

export async function getAdminAlerts() {
  const response = await apiFetch<{ alerts: AdminAlerts }>('/admin/alerts');
  return response.alerts;
}

export async function handleAlert(id: string) {
  await apiFetch(`/admin/alerts/${encodeURIComponent(id)}/handle`, { method: 'POST', body: JSON.stringify({}) });
}

export async function reopenAlert(id: string) {
  await apiFetch(`/admin/alerts/${encodeURIComponent(id)}/reopen`, { method: 'POST', body: JSON.stringify({}) });
}
