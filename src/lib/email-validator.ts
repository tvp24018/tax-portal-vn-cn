const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export function normalizeEmail(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase();
}

export function isValidEmail(raw: unknown): boolean {
  const value = normalizeEmail(raw);
  if (!value || value.length > 254) return false;
  if (value.includes('..')) return false;
  return EMAIL_REGEX.test(value);
}