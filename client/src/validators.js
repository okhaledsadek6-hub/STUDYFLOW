// Small pure validators used for real-time form validation. Each returns an error message or ''.
export const required = label => v => (String(v ?? '').trim() ? '' : `${label} is required.`);
export const minLength = (label, n) => v => (String(v ?? '').trim().length >= n ? '' : `${label} must be at least ${n} characters.`);
export const maxLength = (label, n) => v => (String(v ?? '').length <= n ? '' : `${label} must be at most ${n} characters.`);
export const email = v => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v ?? '').trim()) ? '' : 'Enter a valid email address.');
export const password = v => {
  const s = String(v ?? '');
  if (s.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Za-z]/.test(s)) return 'Password must contain a letter.';
  if (!/\d/.test(s)) return 'Password must contain a number.';
  return '';
};
export const futureOrToday = v => (!v || new Date(v) >= new Date(new Date().toDateString()) ? '' : 'Date cannot be in the past.');
export const compose = (...rules) => (v, all) => { for (const r of rules) { const m = r(v, all); if (m) return m; } return ''; };
