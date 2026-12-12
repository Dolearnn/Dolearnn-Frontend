import { apiFetch } from '@/lib/api/client';

/* Students to watch (backend src/features/watch). Most urgent kind first. */
export const FLAG_TYPES = [
  'LOCKED_OUT',
  'PRO_ENDING',
  'MISSED_CLASS',
  'SCORE_DROP',
  'INACTIVE',
  'STUCK',
  'FREE_LIMIT',
] as const;
export type FlagType = (typeof FLAG_TYPES)[number];

export type WatchSettings = {
  inactiveDays: number;
  failedSignIns: number;
  missedClasses: number;
  scoreDropPoints: number;
  stuckWeeks: number;
  proEndingDays: number;
  freeLimitDays: number;
};

export type WatchFlag = { id: string; type: FlagType; detail: string; raisedAt: string };

export type WatchedStudent = {
  id: string;
  name: string;
  email: string;
  department: string | null;
  whatsapp: string | null;
  flags: WatchFlag[];
};

export type HandledFlag = {
  id: string;
  type: FlagType;
  detail: string;
  student: { id: string; name: string };
  handledAt: string;
  handledBy: string | null;
  note: string | null;
  /** When the reason for the flag went away. */
  resolvedAt: string | null;
};

export type WatchList = {
  students: WatchedStudent[];
  counts: Record<FlagType, number>;
  settings: WatchSettings;
  newInactiveLimitDays: number;
  handled: HandledFlag[];
};

export const watchKeys = { list: ['admin', 'watch'] as const };

export async function getWatchList() {
  const response = await apiFetch<{ watch: WatchList }>('/admin/watch');
  return response.watch;
}

export async function handleFlag(id: string, note?: string) {
  await apiFetch(`/admin/watch/flags/${encodeURIComponent(id)}/handle`, {
    method: 'POST',
    body: JSON.stringify({ note: note?.trim() || undefined }),
  });
}

export async function reopenFlag(id: string) {
  await apiFetch(`/admin/watch/flags/${encodeURIComponent(id)}/reopen`, { method: 'POST', body: JSON.stringify({}) });
}

export async function saveWatchSettings(settings: WatchSettings) {
  await apiFetch('/admin/watch/settings', { method: 'PUT', body: JSON.stringify(settings) });
}
