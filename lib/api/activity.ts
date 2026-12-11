import { apiFetch } from '@/lib/api/client';
import { getAuthToken } from '@/lib/api/auth-storage';

/**
 * Tells the server a signed-in user opened a page, for the admin activity log.
 * Never blocks or breaks the page: failures are ignored.
 */
export function trackPageView(path: string, title?: string) {
  apiFetch<null>('/activity/page-view', {
    method: 'POST',
    body: JSON.stringify({ path, ...(title ? { title } : {}) }),
  }).catch(() => undefined);
}

type ClientEvent =
  | { event: 'upgrade_viewed'; where: string; plan?: string }
  | { event: 'share_sent'; what: string; channel: string }
  | { event: 'message_acted'; notificationId: string };

/**
 * Product events that happen in the browser (seeing an upgrade offer,
 * sharing, opening a message). Signed-in users only; failures are ignored.
 */
export function trackEvent(input: ClientEvent) {
  if (!getAuthToken()) return;
  apiFetch<null>('/activity/event', { method: 'POST', body: JSON.stringify(input) }).catch(() => undefined);
}
