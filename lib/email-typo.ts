// Mistyped email domains seen at sign-up, and what was meant. A learner who
// signs up as name@gmil.com never gets a single email from us, so the form
// offers the fix before the account is created.
const DOMAIN_FIXES: Record<string, string> = {
  'gmil.com': 'gmail.com',
  'gmall.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.comm': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yhoo.com': 'yahoo.com',
  'yahoo.co': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'outlook.co': 'outlook.com',
  'outlook.con': 'outlook.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'iclod.com': 'icloud.com',
  'icloud.con': 'icloud.com',
};

/** The email with its domain corrected, or null when the domain looks fine. */
export function suggestEmail(email: string) {
  const value = email.trim();
  const at = value.lastIndexOf('@');
  if (at < 1) return null;
  const fixed = DOMAIN_FIXES[value.slice(at + 1).toLowerCase()];
  return fixed ? `${value.slice(0, at)}@${fixed}` : null;
}
