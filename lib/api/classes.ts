import { apiFetch } from '@/lib/api/client';
import type { Department } from '@/lib/api/billing';

export type ClassKind = 'MATHS' | 'ENGLISH' | 'DEPARTMENT' | 'MOCK_REVIEW';
export type JoinState = 'NOT_YET' | 'OPEN' | 'ENDED' | 'CANCELLED';
export type SeriesKey = 'MATHS' | 'ENGLISH' | Department | 'MOCK_REVIEW';

export const SERIES: Array<{ key: SeriesKey; label: string }> = [
  { key: 'MATHS', label: 'Mathematics (Mon 6 pm)' },
  { key: 'ENGLISH', label: 'English (Wed 6 pm)' },
  { key: 'SCIENCE', label: 'Science class (Fri 6 pm)' },
  { key: 'ARTS', label: 'Arts class (Fri 6 pm)' },
  { key: 'COMMERCIAL', label: 'Commercial class (Fri 6 pm)' },
  { key: 'MOCK_REVIEW', label: 'Mock review (Sat 10 am)' },
];

export interface LearnerClass {
  id: string;
  kind: ClassKind;
  department: Department | null;
  subjectName: string;
  topic: string | null;
  startsAt: string;
  durationMins: number;
  teacherName: string | null;
  cancelled: boolean;
  // Their own class; false for the other core class they may also join.
  placed: boolean;
  joinOpensAt: string;
  joinState: JoinState;
  attended: boolean;
  // A free learner may join this one: it is, or can be, their free class.
  freeToJoin?: boolean;
  hasRecording: boolean;
}

export interface MyClasses {
  isPro: boolean;
  // A new student's first class is free, and they have not used it yet.
  freeClass?: boolean;
  placement: { department: Department | null; core: 'MATHS' | 'ENGLISH' };
  next: LearnerClass | null;
  upcoming: LearnerClass[];
  earlier: LearnerClass[];
}

export interface LearnerClassDetail extends LearnerClass {
  isPro: boolean;
  recordingUrl: string | null;
  notesUrl: string | null;
  notes: string | null;
}

export interface AdminClass {
  id: string;
  kind: ClassKind;
  department: Department | null;
  subjectName: string;
  topic: string | null;
  startsAt: string;
  durationMins: number;
  teacherId: string | null;
  teacherName: string | null;
  meetLink: string | null;
  published: boolean;
  cancelledAt: string | null;
  recordingUrl: string | null;
  notesUrl: string | null;
  notes: string | null;
  attended: number;
}

export interface Timetable {
  month: string;
  cycleStartsAt: string | null;
  classes: AdminClass[];
  teachers: Array<{ id: string; name: string; subjects: string[] }>;
  fill: { proLearners: number; SCIENCE: number; ARTS: number; COMMERCIAL: number; NONE: number; MATHS: number; ENGLISH: number };
}

export interface ClassRegister {
  class: AdminClass;
  joined: Array<{ id: string; name: string; joinedAt: string }>;
  missed: Array<{ id: string; name: string }>;
}

export interface PublicTimetable {
  classes: Array<{ kind: ClassKind; department: Department | null; subjectName: string; topic: string | null; startsAt: string }>;
  nextStartsAt: string | null;
}

export type ClassChanges = Partial<{
  subjectName: string;
  topic: string | null;
  startsAt: string;
  durationMins: number;
  teacherId: string | null;
  meetLink: string | null;
  cancelled: boolean;
}>;

export type RecordingInput = { recordingUrl: string | null; notesUrl: string | null; notes: string | null };

export const classKeys = {
  mine: ['classes', 'mine'] as const,
  one: (id: string) => ['classes', 'one', id] as const,
  timetable: (month: string) => ['classes', 'admin', month] as const,
  register: (id: string) => ['classes', 'register', id] as const,
  teacher: ['classes', 'teacher'] as const,
};

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

// Learners
export const getMyClasses = () => apiFetch<MyClasses>('/classes/mine');
export const getMyClass = (id: string) => apiFetch<LearnerClassDetail>(`/classes/${encodeURIComponent(id)}`);
export const joinClass = (id: string) => apiFetch<{ meetLink: string }>(`/classes/${encodeURIComponent(id)}/join`, { method: 'POST' });

// Teachers
export const getTeacherClasses = () => apiFetch<{ classes: AdminClass[] }>('/teacher/classes');
export const getTeacherRegister = (id: string) => apiFetch<ClassRegister>(`/teacher/classes/${encodeURIComponent(id)}/attendance`);
export const saveTeacherRecording = (id: string, input: RecordingInput) =>
  apiFetch<AdminClass>(`/teacher/classes/${encodeURIComponent(id)}/recording`, json('PUT', input));

// Admin
export const getTimetable = (month: string) => apiFetch<Timetable>(`/admin/classes?month=${encodeURIComponent(month)}`);
export const setCycleStart = (cycleStartsAt: string | null) => apiFetch<{ cycleStartsAt: string | null }>('/admin/classes/cycle-start', json('PUT', { cycleStartsAt }));
export const generateMonth = (input: {
  month: string;
  mockReview: boolean;
  series: Partial<Record<SeriesKey, { teacherId?: string | null; meetLink?: string | null }>>;
}) => apiFetch<{ added: number }>('/admin/classes/generate', json('POST', input));
export const publishMonth = (month: string) => apiFetch<{ published: number }>('/admin/classes/publish', json('POST', { month }));
export const updateClass = (id: string, changes: ClassChanges) => apiFetch<AdminClass>(`/admin/classes/${encodeURIComponent(id)}`, json('PATCH', changes));
export const deleteClass = (id: string) => apiFetch<{ deleted: boolean }>(`/admin/classes/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const getAdminRegister = (id: string) => apiFetch<ClassRegister>(`/admin/classes/${encodeURIComponent(id)}/attendance`);
export const saveAdminRecording = (id: string, input: RecordingInput) =>
  apiFetch<AdminClass>(`/admin/classes/${encodeURIComponent(id)}/recording`, json('PUT', input));

export const KIND_LABELS: Record<ClassKind, string> = {
  MATHS: 'Mathematics',
  ENGLISH: 'English',
  DEPARTMENT: 'Department class',
  MOCK_REVIEW: 'Mock review',
};

/** "Mon 15 Mar, 6 pm" in Nigerian time. */
export function classTime(value: string) {
  const date = new Date(value);
  const day = date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });
  const time = date.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' }).replace(':00', '');
  return `${day}, ${time}`;
}

export function lagosMonth(date = new Date()) {
  return new Date(date.getTime() + 60 * 60 * 1000).toISOString().slice(0, 7);
}
