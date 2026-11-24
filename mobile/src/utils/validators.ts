export type Maybe = string | undefined;

export const required = (v: string, label: string): Maybe => (v.trim() ? undefined : `${label} is required`);

export const fullName = (v: string): Maybe =>
  required(v, 'Full name') ??
  (/^\p{L}[\p{L} .'\-]{1,98}$/u.test(v.trim()) ? undefined : 'Enter a valid full name (letters only)');

export const email = (v: string): Maybe =>
  required(v, 'Email address') ??
  (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? undefined : 'Enter a valid email address');

export const phone = (v: string): Maybe => {
  const r = required(v, 'Phone number');
  if (r) return r;
  const digits = v.replace(/\D/g, '');
  return /^\+?[0-9][0-9\s-]{6,18}$/.test(v.trim()) && digits.length >= 7 && digits.length <= 15
    ? undefined
    : 'Enter a valid phone number (7-15 digits)';
};

export const username = (v: string): Maybe =>
  required(v, 'Username') ??
  (/^[A-Za-z0-9_]{4,20}$/.test(v.trim()) ? undefined : '4-20 characters: letters, numbers, underscores');

export const identifier = (v: string): Maybe =>
  required(v, 'Email or username') ?? (v.trim().length < 3 ? 'Enter at least 3 characters' : undefined);

export const password = (v: string): Maybe => {
  if (!v) return 'Password is required';
  if (v.length < 8) return 'Use at least 8 characters';
  if (v.length > 72) return 'Password is too long (72 max)';
  if (!/[a-z]/.test(v)) return 'Add a lowercase letter';
  if (!/[A-Z]/.test(v)) return 'Add an uppercase letter';
  if (!/[0-9]/.test(v)) return 'Add a number';
  return undefined;
};

export const confirm = (v: string, original: string): Maybe =>
  !v ? 'Please confirm your password' : v === original ? undefined : 'Passwords do not match';

/** Removes empty entries so an errors object only contains real errors. */
export function compact<K extends string>(o: Record<K, Maybe>): Partial<Record<K, string>> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v)) as Partial<Record<K, string>>;
}
