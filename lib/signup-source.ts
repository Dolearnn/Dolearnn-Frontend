/*
 * Where a visitor came from, kept from their first visit until they sign up:
 * the UTM tags on the link they followed, the code of the learner who shared
 * it, the site that sent them, and the page they landed on. Sent with the
 * sign-up so reports can group learners by source. Nothing personal is stored.
 */
const KEY = 'dolearn.signup.source';
const MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000;

export type SignupSource = {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  /** The code of the learner whose link was followed. */
  ref?: string;
  referrer?: string;
  landingPath?: string;
};

type Stored = SignupSource & { at: number };

/**
 * Call on every page load. The first visit with a source wins; a new UTM link
 * replaces it, but never drops a friend's code: their free days depend on it.
 */
export function rememberSignupSource() {
  if (typeof window === 'undefined') return;
  try {
    const params = new URLSearchParams(window.location.search);
    const utm = {
      utmSource: params.get('utm_source')?.slice(0, 100) || undefined,
      utmMedium: params.get('utm_medium')?.slice(0, 100) || undefined,
      utmCampaign: params.get('utm_campaign')?.slice(0, 100) || undefined,
      ref: params.get('ref')?.slice(0, 20) || undefined,
    };
    let referrer: string | undefined;
    try {
      const host = document.referrer ? new URL(document.referrer).hostname : '';
      referrer = host && host !== window.location.hostname ? host : undefined;
    } catch {
      referrer = undefined;
    }

    const existing = readStored();
    const hasUtm = Boolean(utm.utmSource || utm.utmMedium || utm.utmCampaign || utm.ref);
    if (existing && !hasUtm) return;
    if (!existing || hasUtm) {
      const value: Stored = { ...utm, ref: utm.ref ?? existing?.ref, referrer, landingPath: window.location.pathname.slice(0, 300), at: Date.now() };
      window.localStorage.setItem(KEY, JSON.stringify(value));
    }
  } catch {
    // Private browsing or storage full: sign-up still works, without a source.
  }
}

function readStored(): Stored | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Stored;
    if (!value.at || Date.now() - value.at > MAX_AGE_MS) return null;
    return value;
  } catch {
    return null;
  }
}

/** The source to send with a sign-up, if any. */
export function signupSource(): SignupSource | undefined {
  if (typeof window === 'undefined') return undefined;
  const stored = readStored();
  if (!stored) return { landingPath: window.location.pathname };
  const { at: _at, ...source } = stored;
  return source;
}
