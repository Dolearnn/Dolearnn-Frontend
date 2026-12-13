import { apiFetch } from '@/lib/api/client';

export interface InviteSummary {
  code: string;
  // Accounts made with this learner's links.
  joined: number;
  // Of those, the ones whose payment earned days.
  paid: number;
  daysEarned: number;
  // Days of Pro each side gets.
  daysEach: number;
}

export const inviteSummaryKey = ['student', 'invites'] as const;

export function getInviteSummary() {
  return apiFetch<InviteSummary>('/student/invites');
}

/** Whether a code from a link still works, so the sign-up page only promises what will happen. */
export function checkInvite(code: string) {
  return apiFetch<{ valid: boolean; days: number }>(`/public/invites/${encodeURIComponent(code)}`);
}
