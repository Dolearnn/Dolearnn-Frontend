/** True for a number WhatsApp can reach: a Nigerian mobile, or any number written with +. */
export function phoneLooksRight(raw: string) {
  const text = raw.trim();
  const digits = text.replace(/\D/g, '');
  if (text.startsWith('+') && !digits.startsWith('234')) return digits.length >= 8 && digits.length <= 15;
  const local = digits.replace(/^234/, '').replace(/^0/, '');
  return /^[789]\d{9}$/.test(local);
}

/** +2348031234567 is shown back as 0803 123 4567, the way people type it. */
export function localPhone(stored: string | null) {
  if (!stored) return '';
  if (!stored.startsWith('+234')) return stored;
  const digits = `0${stored.slice(4)}`;
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
}
