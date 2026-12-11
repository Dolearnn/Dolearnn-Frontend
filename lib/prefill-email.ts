// Carries an email from one sign-in screen to the next (e.g. "Log in instead"
// after sign-up finds the account exists) without putting it in the address bar.
const KEY = 'dolearn.prefill.email';

export function stashEmail(email: string) {
  try {
    window.sessionStorage.setItem(KEY, email);
  } catch {
    // Storage unavailable: the next form simply starts empty.
  }
}

/** Reads the stashed email once; it is cleared so it never reappears later. */
export function takeStashedEmail() {
  try {
    const email = window.sessionStorage.getItem(KEY);
    if (email) window.sessionStorage.removeItem(KEY);
    return email;
  } catch {
    return null;
  }
}
