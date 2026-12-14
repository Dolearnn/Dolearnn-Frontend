import { apiFetch } from '@/lib/api/client';

/** For a DoLearnn ambassador: rewards and the friends who joined, by first name only. */
export interface AmbassadorView {
  school: string;
  paying: number;
  perReward: number;
  toNext: number;
  friends: Array<{ id: string; name: string; joinedAt: string; paid: boolean }>;
  rewards: Array<{ number: number; friends: number; earnedAt: string; airtimeSentAt: string | null }>;
}

export interface InviteSummary {
  code: string;
  // Accounts made with this learner's links.
  joined: number;
  // Of those, the ones whose payment earned days.
  paid: number;
  daysEarned: number;
  // Days of Pro each side gets.
  daysEach: number;
  ambassador?: AmbassadorView | null;
}

export const inviteSummaryKey = ['student', 'invites'] as const;

export function getInviteSummary() {
  return apiFetch<InviteSummary>('/student/invites');
}

/** Whether a code from a link still works, so the sign-up page only promises what will happen. */
export function checkInvite(code: string) {
  return apiFetch<{ valid: boolean; days: number; ambassador?: boolean }>(`/public/invites/${encodeURIComponent(code)}`);
}
