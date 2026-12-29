// Calendar arithmetic on local dates, written as YYYY-MM-DD so they sort as text.
const pad = n => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const noon = key => new Date(`${key}T12:00`);

export function addDays(key, n) {
  const d = noon(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
export const weekKey = key => addDays(key, -((noon(key).getDay() + 6) % 7)); // that week's Monday
const FIRST_WEEK = '2026-01-05';
export const weekIndex = key => Math.floor(daysBetween(FIRST_WEEK, weekKey(key)) / 7);
export const weekStart = index => addDays(FIRST_WEEK, index * 7);
export const isDay = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(+noon(s));
export const longDate = key => noon(key).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' });
export const shortDate = key => noon(key).toLocaleDateString('en', { month: 'short', day: 'numeric' });
export const left = n => (n <= 1 ? 'Ends today' : `${n} days left`);
export const mod = (n, m) => ((n % m) + m) % m;
