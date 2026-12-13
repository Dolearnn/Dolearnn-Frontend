import { apiFetch } from '@/lib/api/client';
import type { FlagType } from '@/lib/api/watch';

/* The Activity log's Students and Problems tabs (backend activity-view.service.ts). */

export const STAGES = ['SIGNED_UP', 'ACTIVATED', 'CAME_BACK', 'PRO'] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  SIGNED_UP: 'Signed up',
  ACTIVATED: 'Activated',
  CAME_BACK: 'Came back',
  PRO: 'Pro',
};

export type ActivitySummary = { activeStudents: number; quizzes: number; tutoringActions: number; problems: number };

export type StudentFlag = { type: FlagType; detail: string };

export type ActivityStudent = {
  id: string;
  name: string;
  department: string | null;
  stage: Stage;
  lastSeen: string;
  lastAction: { text: string; at: string; failed: boolean } | null;
  flag: StudentFlag | null;
};

export type StudentFilters = {
  page: number;
  search: string;
  department: string;
  stage: string;
  flagged: boolean;
  /** Lagos days, today being the first. Empty for any time. */
  seenDays: string;
};

export type StoryLine = { at: string; kind: 'did' | 'problem' | 'sent'; text: string };
export type StoryDay =
  | { kind: 'day'; date: string; lines: StoryLine[] }
  | { kind: 'quiet'; from: string; to: string; days: number };

export type StudentStory = {
  student: {
    id: string;
    name: string;
    department: string | null;
    stage: Stage;
    joinedAt: string;
    lastSeen: string;
    userAgent: string | null;
    /** Where the sign-up came from, e.g. improvement_card, and whose link it was. */
    source?: string | null;
    invitedBy?: string | null;
    whatsapp: string | null;
    flags: StudentFlag[];
    /** Super admins only. */
    contact: { email: string; ipAddress: string | null } | null;
  };
  from: string;
  days: StoryDay[];
};

export type ProblemPerson = {
  id: string;
  name: string;
  whatsapp: string | null;
  times: number;
  lastAt: string;
  sorted: 'GOT_THROUGH' | 'LINK_SENT' | null;
};

export type Problem = {
  key: string;
  title: string;
  reason: string | null;
  action: string;
  times: number;
  lastAt: string;
  /** Not signed in, so there is nobody to write to. */
  visitors: boolean;
  fix: 'RESET' | 'LOGIN' | 'MESSAGE' | 'DETAILS';
  people: ProblemPerson[];
  open: boolean;
};

export const activityKeys = {
  summary: ['admin', 'activity', 'summary'] as const,
  students: (filters: StudentFilters) => ['admin', 'activity', 'students', filters] as const,
  story: (id: string) => ['admin', 'activity', 'story', id] as const,
  problems: (days: number) => ['admin', 'activity', 'problems', days] as const,
};

export async function getActivitySummary() {
  return (await apiFetch<{ summary: ActivitySummary }>('/admin/audit/summary')).summary;
}

export function listActivityStudents(filters: StudentFilters) {
  const query = new URLSearchParams({ page: String(filters.page) });
  if (filters.search.trim()) query.set('search', filters.search.trim());
  if (filters.department) query.set('department', filters.department);
  if (filters.stage) query.set('stage', filters.stage);
  if (filters.seenDays) query.set('seenDays', filters.seenDays);
  if (filters.flagged) query.set('flagged', 'true');
  return apiFetch<{
    students: ActivityStudent[];
    pagination: { page: number; pageSize: number; total: number; totalPages: number };
  }>(`/admin/audit/students?${query}`);
}

export function getStudentStory(id: string) {
  return apiFetch<StudentStory>(`/admin/audit/students/${encodeURIComponent(id)}`);
}

export function listProblems(days: number) {
  return apiFetch<{ from: string; open: Problem[]; closed: Problem[] }>(`/admin/audit/problems?days=${days}`);
}
