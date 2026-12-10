export const formatDateTime = (value) => {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '-'
    : d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const formatBytes = (bytes) => {
  if (bytes == null || Number.isNaN(Number(bytes))) return '-';
  const n = Number(bytes);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

export const formatNumber = (value, digits = 1) =>
  value == null || Number.isNaN(Number(value)) ? '-' : Number(value).toFixed(digits).replace(/\.0+$/, '');

export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const formatCurrency = (value, currency = 'INR') => {
  if (value == null || Number.isNaN(Number(value))) return '-';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: 2 }).format(Number(value));
};
 
export const formatDate = (value) => {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

const asUtc = (v) => (typeof v === 'string' && !/[zZ]$|[+-]\d{2}:?\d{2}$/.test(v) ? `${v}Z` : v);
export const formatUtcDateTime = (value) => formatDateTime(asUtc(value));

/** "B.Tech Computer Science · Sem 3 · A · 2025-2026" from a class-like object (any DTO that carries these fields). */
export const classLabel = (c) => {
  if (!c) return '-';
  const course = c.courseName ?? c.CourseName ?? '';
  return [course, `Sem ${c.semester}`, `Sec ${c.section}`, c.academicYear].filter(Boolean).join(' · ');
};

/** Academic years are YYYY-YYYY; suggest the current one (the year starts in June in India). */
export const currentAcademicYear = (now = new Date()) => {
  const y = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  return `${y}-${y + 1}`;
};
