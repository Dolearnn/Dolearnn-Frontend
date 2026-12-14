/*
 * Pages that send someone to sign up or log in and want them back. Only these,
 * and only on this site, so a link cannot send anyone elsewhere after sign-in.
 */
const MOCK = /^\/mock\/[A-Za-z0-9]{3,12}$/;

export const isMockPath = (path?: string) => Boolean(path && MOCK.test(path));

export function safeReturnPath(value?: string) {
  if (!value) return undefined;
  if (isMockPath(value)) return value;
  if (!value.startsWith('/admissions')) return undefined;
  if (value.includes('//') || value.includes(':') || value.includes('\\')) return undefined;
  return value;
}

/** Whether to go back there after signing in, whatever the person's role. */
export const isReturnPath = (path?: string) => Boolean(safeReturnPath(path));
