import { apiFetch } from '@/lib/api/client';
import type { SiteHistory, Trouble } from '@/lib/site-health';

export type SiteHealth = {
  // False until the alert topic is set on the server.
  alertsOn: boolean;
  lastHour: {
    requests: number;
    errors: number;
    turnedAway: number;
    // 95 of every 100 answers were faster than this.
    slowMs: number | null;
  };
  troubles: Trouble[];
  history: SiteHistory;
};

export const siteHealthKeys = { report: ['admin', 'site-health'] as const };

export async function getSiteHealth() {
  return (await apiFetch<{ health: SiteHealth }>('/admin/site-health')).health;
}

export const sendTestAlert = () => apiFetch<null>('/admin/site-health/test-alert', { method: 'POST' });
