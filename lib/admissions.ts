/*
 * Labels and small helpers shared by the DoLearnn Admissions pages.
 * Every page links under /admissions so links work both on the main site and
 * on admissions.dolearnn.com (middleware.ts maps that host onto /admissions).
 */

import { ApiError } from '@/lib/api/client';

export const ADM = '/admissions';

export const institutionTypeLabel: Record<string, string> = {
  UNIVERSITY: 'University',
  POLYTECHNIC: 'Polytechnic',
  COLLEGE_OF_EDUCATION: 'College of education',
  MONOTECHNIC: 'Monotechnic',
  OTHER: 'Other',
};

export const ownershipLabel: Record<string, string> = {
  FEDERAL: 'Federal',
  STATE: 'State',
  PRIVATE: 'Private',
};

export const examBodyLabel: Record<string, string> = {
  WAEC: 'WAEC (WASSCE)',
  NECO: 'NECO (SSCE)',
  NABTEB: 'NABTEB',
  WAEC_GCE: 'WAEC GCE',
  NECO_GCE: 'NECO GCE',
};

export const examSeriesLabel: Record<string, string> = {
  MAY_JUNE: 'May/June',
  NOV_DEC: 'Nov/Dec',
};

export const sittingStatusLabel: Record<string, string> = {
  RELEASED: 'Results out',
  AWAITING: 'Awaiting results',
  WITHHELD: 'Withheld',
};

export const cutoffKindLabel: Record<string, string> = {
  NATIONAL_MINIMUM: 'National minimum (JAMB)',
  INSTITUTION_MINIMUM: 'Institution minimum',
  DEPARTMENTAL: 'Departmental cut-off',
  MERIT: 'Merit list',
  CATCHMENT: 'Catchment',
  ELDS: 'Educationally less developed states',
  SUPPLEMENTARY: 'Supplementary',
  ADMITTED_LOWEST: 'Lowest score admitted',
};

export const scoreTypeLabel: Record<string, string> = {
  UTME: 'UTME',
  AGGREGATE: 'Aggregate',
  POST_UTME: 'Post-UTME',
};

export const verificationLabel: Record<string, string> = {
  OFFICIAL: 'Official',
  VERIFIED: 'Verified',
  UNVERIFIED: 'Not yet verified',
  OUTDATED: 'May be out of date',
};

export const verificationHelp: Record<string, string> = {
  OFFICIAL: 'Checked against an official source such as the institution or JAMB.',
  VERIFIED: 'Checked by the DoLearnn data team against a named source.',
  UNVERIFIED: 'Collected but not yet checked. Confirm it with the institution before you rely on it.',
  OUTDATED: 'This record is due for review and may have changed.',
};

export const outcomeLabel: Record<string, string> = {
  ELIGIBLE: 'Eligible',
  NOT_ELIGIBLE: 'Not eligible',
  INCOMPLETE: 'Incomplete information',
  UNABLE_TO_VERIFY: 'Unable to verify',
};

export const checkStatusLabel: Record<string, string> = {
  MET: 'Met',
  NOT_MET: 'Does not meet',
  MISSING: 'Missing',
  PENDING: 'Pending',
  UNKNOWN: 'Unknown',
  MANUAL: 'Check yourself',
  WARNING: 'Note',
};

export const tierLabel: Record<string, string> = {
  COMPETITIVE: 'Competitive',
  REACH: 'Reach',
  ALTERNATIVE: 'Alternative',
};

export const tierHelp: Record<string, string> = {
  COMPETITIVE: 'You meet the requirements and your score is at or above the most recent benchmark we have.',
  REACH: 'You meet the requirements but your score is a little below the most recent benchmark.',
  ALTERNATIVE: 'Related courses or institutions where your results line up better.',
};

export const factKindLabel: Record<string, string> = {
  FEES: 'Fees',
  ACCOMMODATION: 'Accommodation',
  POST_UTME: 'Post-UTME screening',
  DIRECT_ENTRY: 'Direct entry',
  APPLICATION_PROCEDURE: 'How to apply',
  CALENDAR: 'Calendar',
  CONTACT: 'Contact',
  OTHER: 'Other',
};

export const announcementKindLabel: Record<string, string> = {
  APPLICATION_OPEN: 'Applications open',
  POST_UTME_REGISTRATION: 'Post-UTME registration',
  SCREENING_DATE: 'Screening date',
  DEADLINE: 'Deadline',
  ADMISSION_LIST: 'Admission list',
  REQUIREMENT_CHANGE: 'Requirement change',
  OTHER: 'Other',
};

export const bookingStatusLabel: Record<string, string> = {
  PENDING_PAYMENT: 'Awaiting payment',
  CONFIRMED: 'Confirmed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'Missed',
  EXPIRED: 'Expired',
};

export const paymentStatusLabel: Record<string, string> = {
  UNPAID: 'Unpaid',
  PAID: 'Paid',
  FAILED: 'Failed',
  REFUND_PENDING: 'Refund pending',
  REFUNDED: 'Refunded',
  NOT_REQUIRED: 'Free',
};

export const consultantStatusLabel: Record<string, string> = {
  PENDING: 'Waiting for review',
  APPROVED: 'Approved',
  REJECTED: 'Not approved',
  SUSPENDED: 'Suspended',
};

export const ticketKindLabel: Record<string, string> = {
  SUPPORT: 'Help',
  DATA_ISSUE: 'Report wrong data',
  BOOKING_DISPUTE: 'Booking problem',
};

export const ticketStatusLabel: Record<string, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

export const staffRoleLabel: Record<string, string> = {
  SUPER_ADMIN: 'Admissions super admin',
  DATA_MANAGER: 'Data manager',
  SUPPORT_AGENT: 'Support agent',
};

export const sourceTypeLabel: Record<string, string> = {
  OFFICIAL_WEBSITE: 'Official website',
  OFFICIAL_BROCHURE: 'Official brochure',
  JAMB: 'JAMB',
  OFFICIAL_ANNOUNCEMENT: 'Official announcement',
  NEWS: 'News report',
  OTHER: 'Other',
};

export const label = (map: Record<string, string>, value: string | null | undefined) =>
  value ? (map[value] ?? value.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())) : '';

const lagos = 'Africa/Lagos';

export function formatDate(value: string | Date | null | undefined, withYear = true) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}), timeZone: lagos });
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-NG', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: lagos,
  });
}

export function formatTime(value: string | Date) {
  return new Date(value).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', timeZone: lagos });
}

/** Calendar day in Lagos, e.g. "2026-12-09", for grouping slots by day. */
export function lagosDay(value: string | Date) {
  return new Date(value).toLocaleDateString('en-CA', { timeZone: lagos });
}

export function score(value: number | null | undefined, max?: number | null) {
  if (value === null || value === undefined) return '—';
  const shown = Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '');
  return max ? `${shown}/${max}` : shown;
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/**
 * Where to go after signing in. Only same-site paths are allowed: "practice"
 * (the existing guest flow) or any path under /admissions.
 */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value === 'practice') return value;
  if (!value.startsWith('/admissions')) return null;
  if (value.includes('//') || value.includes(':') || value.includes('\\')) return null;
  return value;
}

export function signInHref(next: string) {
  return `/login?next=${encodeURIComponent(next)}`;
}

export function registerHref(next: string) {
  return `/register?next=${encodeURIComponent(next)}`;
}

/** Saves JSON as a file download. */
export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Saves rows as a CSV download. */
export function downloadCsv(filename: string, rows: Array<Record<string, unknown>>) {
  if (!rows.length) return;
  const columns = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
  const cell = (value: unknown) => {
    const text = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const csv = [columns.join(','), ...rows.map((row) => columns.map((column) => cell(row[column])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Parses CSV text (quoted fields supported) into objects keyed by the header row. */
export function parseCsv(text: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += char;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((cells) => cells.some((cell) => cell.trim()));
  if (!header) return [];
  const keys = header.map((key) => key.trim());
  return body.map((cells) => Object.fromEntries(keys.map((key, index) => [key, (cells[index] ?? '').trim()])));
}
