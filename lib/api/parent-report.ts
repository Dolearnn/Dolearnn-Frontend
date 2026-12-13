import { apiFetch } from '@/lib/api/client';

/* The weekly parent report (backend src/features/week/parent-report.ts). */
export type WeekReport = {
  firstName: string;
  weekStart: string;
  weekEnd: string;
  // 0 is Monday, 7 once the week is over.
  today: number;
  days: boolean[];
  practiceDays: number;
  questions: number;
  scorePercent: number | null;
  lastWeekPercent: number | null;
  improved: { name: string; subject: string; from: number; to: number } | null;
  focus: { name: string; subject: string; percent: number } | null;
  nextClass: { subject: string; startsAt: string } | null;
  exam: { name: string; days: number } | null;
  // Null when no Sunday report is set up.
  reportsOn: boolean | null;
};

export type ParentContact = { whatsapp: string | null; on: boolean };

export type MyParentReport =
  | { isPro: false }
  | { isPro: true; text: string; link: string; whatsappUrl: string; parent: ParentContact };

export type ParentReportRow = {
  id: string;
  name: string;
  parentName: string | null;
  text: string;
  whatsappAt: string | null;
  opened: boolean;
  stopped: boolean;
  whatsappUrl: string | null;
};

export type ParentReportList = {
  on: boolean;
  weekEnd: string | null;
  reports: ParentReportRow[];
  next: { ready: number; noNumber: number; stopped: number };
  quietNow: boolean;
};

export const parentReportKeys = {
  mine: ['student', 'parent-report'] as const,
  page: (id: string) => ['parent-report', id] as const,
  admin: ['admin', 'messages', 'parents'] as const,
};

export async function getMyParentReport() {
  return (await apiFetch<{ parentReport: MyParentReport }>('/student/week/parent-report')).parentReport;
}

export async function saveParentContact(input: { whatsapp?: string; on: boolean }) {
  return (await apiFetch<{ parent: ParentContact }>('/student/week/parent-report', { method: 'PUT', body: JSON.stringify(input) })).parent;
}

export async function getParentReportPage(id: string) {
  return (await apiFetch<{ report: WeekReport }>(`/public/parent-report/${encodeURIComponent(id)}`)).report;
}

export const setSundayReports = (id: string, on: boolean) =>
  apiFetch<{ reportsOn: boolean }>(`/public/parent-report/${encodeURIComponent(id)}/sunday`, { method: 'POST', body: JSON.stringify({ on }) });

export const listParentReports = () => apiFetch<ParentReportList>('/admin/messages/parents');

export const markParentReportSent = (id: string) =>
  apiFetch(`/admin/messages/parents/${encodeURIComponent(id)}/whatsapp`, { method: 'POST', body: '{}' });
