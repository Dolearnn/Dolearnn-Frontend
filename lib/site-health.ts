import { API_URL } from '@/lib/api/config';

export type Incident = { id: string; kind: 'DOWN' | 'ERRORS' | 'SLOW' | 'BUSY'; startedAt: string; endedAt: string | null };
export type SiteHistory = {
  // Null until the site is being watched.
  since: string | null;
  uptimePercent: number | null;
  // The last 30 days, newest first.
  incidents: Incident[];
};
export type Trouble = Exclude<Incident['kind'], 'DOWN'>;

export const INCIDENT_WORDS: Record<Incident['kind'], string> = {
  DOWN: 'DoLearnn was down',
  ERRORS: 'Some pages showed errors',
  SLOW: 'Pages were slow',
  BUSY: 'Some people were asked to wait',
};

export type ServerState = { server: boolean; database: boolean; troubles: Trouble[] };

/** Runs on the hosting of the website, so it works while the server is down. */
export async function checkServer(waitMs: number): Promise<ServerState> {
  try {
    const response = await fetch(`${API_URL}/health/ready`, { cache: 'no-store', signal: AbortSignal.timeout(waitMs) });
    const body = await response.json().catch(() => null);
    // Anything but the server's own words comes from the hosting in front of it.
    if (typeof body?.database !== 'boolean') return { server: false, database: false, troubles: [] };
    return { server: true, database: body.database, troubles: body.troubles ?? [] };
  } catch {
    return { server: false, database: false, troubles: [] };
  }
}

/**
 * Whether the server answers at all. The server replies to this without
 * touching its database, so asking every minute costs the database nothing
 * and lets Neon's compute fall asleep between real visitors.
 */
export async function checkServerAlive(waitMs: number): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/health`, { cache: 'no-store', signal: AbortSignal.timeout(waitMs) });
    const body = await response.json().catch(() => null);
    // Anything but the server's own words comes from the hosting in front of it.
    return body?.service === 'dolearn-backend';
  } catch {
    return false;
  }
}

export async function loadHistory(waitMs: number): Promise<SiteHistory | null> {
  try {
    const response = await fetch(`${API_URL}/health/history`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(waitMs) });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export function howLong({ startedAt, endedAt }: Incident) {
  if (!endedAt) return 'Still going on';
  const minutes = Math.max(1, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`;
}

/** Lagos time, whoever is looking. */
export const lagosTime = (value: string | Date, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) =>
  new Date(value).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', ...options });
