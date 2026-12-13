import { apiFetch } from '@/lib/api/client';

/* The admin Messages page (backend src/features/messages). */
export type Channel = 'in_app' | 'email' | 'whatsapp';
export type Band = 'struggling' | 'average' | 'strong';

export type Audience =
  | { type: 'student'; userId: string }
  | { type: 'group'; group: string }
  | { type: 'band'; subjectId: string; band: Band; stage?: string };

export type Wording = { title: string; body: string; cta: string };
export type Draft = Wording & { audience: Audience; channels: Channel[]; destination: string };

export type MessageOptions = {
  groups: Array<{ group: string; name: string; count: number }>;
  subjects: Array<{ id: string; name: string }>;
  destinations: Array<{ key: string; label: string }>;
  details: string[];
  emailReady: boolean;
  largeGroup: number;
};

export type Preview = {
  total: number;
  count: number;
  channels: Record<Channel, number>;
  left: { hadToday: number; missingDetail: number; cannotReach: number };
  largeGroup: boolean;
  quietNow: boolean;
  emailReady: boolean;
  sample: { to: string; title: string; body: string } | null;
};

export type Results = { sent: number; opened: number; clicked: number; acted: number };

export type Broadcast = Wording & {
  id: string;
  audienceLabel: string;
  channels: Channel[];
  status: 'SCHEDULED' | 'SENDING' | 'SENT' | 'CANCELLED';
  scheduledAt: string;
  finishedAt: string | null;
  by: string | null;
  results: Results;
};

export type BroadcastPerson = {
  id: string;
  name: string;
  inApp: boolean;
  emailed: boolean;
  emailFailed: boolean;
  whatsappAt: string | null;
  opened: boolean;
  clicked: boolean;
  acted: boolean;
  whatsappUrl: string | null;
};

export type BroadcastDetail = Broadcast & { destinationLabel: string; people: BroadcastPerson[] };

export type AutoMessage = {
  kind: string;
  name: string;
  when: string;
  channels: Channel[];
  acted: string;
  enabled: boolean;
  edited: boolean;
  // Written from each student's week, so its words cannot be edited.
  fixed: boolean;
  wording: Wording;
  original: Wording;
  sample: Record<string, string>;
  results: Results;
};

export type StudentHit = { id: string; name: string; email: string };

export const messageKeys = {
  all: ['admin', 'messages'] as const,
  options: ['admin', 'messages', 'options'] as const,
  list: ['admin', 'messages', 'list'] as const,
  detail: (id: string) => ['admin', 'messages', 'detail', id] as const,
  preview: (draft: unknown) => ['admin', 'messages', 'preview', draft] as const,
  students: (query: string) => ['admin', 'messages', 'students', query] as const,
  auto: ['admin', 'messages', 'auto'] as const,
};

const post = <T>(path: string, body: unknown = {}) => apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const getMessageOptions = () => apiFetch<MessageOptions>('/admin/messages/options');

export async function listMessages() {
  return (await apiFetch<{ messages: Broadcast[] }>('/admin/messages')).messages;
}

export async function getMessage(id: string) {
  return (await apiFetch<{ message: BroadcastDetail }>(`/admin/messages/${encodeURIComponent(id)}`)).message;
}

export async function findStudents(query: string) {
  return (await apiFetch<{ students: StudentHit[] }>(`/admin/messages/students?q=${encodeURIComponent(query)}`)).students;
}

export async function previewMessage(draft: Draft & { sendAt: string | null }) {
  return (await post<{ preview: Preview }>('/admin/messages/preview', draft)).preview;
}

export const testMessage = (draft: Draft) => post<{ to: string }>('/admin/messages/test', draft);

export async function sendMessage(input: Draft & { sendAt: string | null; confirmLargeGroup: boolean }) {
  return (await post<{ message: { id: string; count: number } }>('/admin/messages', input)).message;
}

export const cancelMessage = (id: string) => post(`/admin/messages/${encodeURIComponent(id)}/cancel`);

export const markWhatsappSent = (id: string, sendId: string) =>
  post(`/admin/messages/${encodeURIComponent(id)}/people/${encodeURIComponent(sendId)}/whatsapp`);

export const getAutoMessages = () => apiFetch<{ emailsOn: boolean; messages: AutoMessage[] }>('/admin/messages/auto');

/** wording: null goes back to our own words. */
export const saveAutoMessage = (kind: string, input: { enabled?: boolean; wording?: Wording | null }) =>
  apiFetch(`/admin/messages/auto/${encodeURIComponent(kind)}`, { method: 'PUT', body: JSON.stringify(input) });

export const testAutoMessage = (kind: string, wording: Wording) =>
  post<{ to: string }>(`/admin/messages/auto/${encodeURIComponent(kind)}/test`, wording);

/** A message's button was tapped in an email or WhatsApp. Never blocks the page. */
export function reportMessageTap(sendId: string) {
  post(`/public/messages/${encodeURIComponent(sendId)}/click`).catch(() => undefined);
}
