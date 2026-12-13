import { apiFetch } from '@/lib/api/client';

export interface WeeklyGoal {
  practiceDays: number;
  classes: number;
  retakes: number;
}

export type Attended = 'ALL' | 'SOME' | 'NONE';

export interface SubjectWeek {
  name: string;
  now: number | null;
  nowQuizzes: number;
  before: number | null;
  beforeQuizzes: number;
  change: number | null;
}

export interface SelfCheckState {
  weekStart: string;
  answers: { confidence: number; hardest: string; attended: Attended | null } | null;
  // Whether a live class teacher can read the answers.
  teacherReads: boolean;
  askAttendance: boolean;
  suggestions: string[];
}

export interface MyWeek {
  weekStart: string;
  // 0 is Monday, 6 is Sunday.
  today: number;
  isPro: boolean;
  goal: WeeklyGoal | null;
  progress: { days: boolean[]; practiceDays: number; classes: number; retakes: number };
  classesThisWeek: number;
  subjects: SubjectWeek[];
  // A move of this many points or more is a real change.
  realChangePoints: number;
  retake: {
    attemptId: string;
    subject: string;
    at: string;
    before: number;
    after: number;
    change: number;
    topics: Array<{ name: string; before: number; after: number }>;
  } | null;
  // Set on Sunday, and on Monday for the week before.
  selfCheck: SelfCheckState | null;
}

export interface TeacherSelfChecks {
  weeks: Array<{
    weekStart: string;
    checks: Array<{
      id: string;
      name: string;
      confidence: number;
      low: boolean;
      hardest: string;
      attended: Attended | null;
    }>;
  }>;
}

export const weekKeys = {
  mine: ['student', 'week'] as const,
  teacher: ['teacher', 'self-checks'] as const,
};

export const CONFIDENCE: Array<{ value: number; label: string }> = [
  { value: 1, label: 'Not confident' },
  { value: 2, label: 'A little' },
  { value: 3, label: 'Fairly' },
  { value: 4, label: 'Very' },
];

export const getMyWeek = () => apiFetch<{ week: MyWeek }>('/student/week').then((response) => response.week);

export const saveWeeklyGoal = (goal: WeeklyGoal) =>
  apiFetch<{ goal: WeeklyGoal }>('/student/week/goal', { method: 'PUT', body: JSON.stringify(goal) });

export const sendSelfCheck = (input: { confidence: number; hardest: string; attended?: Attended }) =>
  apiFetch<{ weekStart: string; sentToTeacher: boolean }>('/student/week/self-check', {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const getTeacherSelfChecks = () => apiFetch<TeacherSelfChecks>('/teacher/classes/self-checks');

/** "7 to 13 Dec" for the week starting on that Monday. */
export function weekRange(weekStart: string) {
  const start = new Date(`${weekStart}T00:00:00Z`);
  const end = new Date(start.getTime() + 6 * 86_400_000);
  const month = (date: Date) => date.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
  const from = month(start) === month(end) ? `${start.getUTCDate()}` : `${start.getUTCDate()} ${month(start)}`;
  return `${from} to ${end.getUTCDate()} ${month(end)}`;
}
