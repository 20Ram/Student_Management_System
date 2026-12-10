import { EMAIL_PATTERN } from './format';

export const emailRules = {
  required: 'Email is required',
  pattern: { value: EMAIL_PATTERN, message: 'Enter a valid email address' },
  maxLength: { value: 254, message: 'Email is too long' },
};

export const requiredText = (label) => ({
  validate: (v) => (v && String(v).trim().length > 0) || `${label} is required`,
});

/** Numeric text-field rule. Values stay strings in the form and are converted on submit. */
export const numberRule = ({ label, min, max, required = true }) => ({
  validate: (v) => {
    if (v == null || String(v).trim() === '') return required ? `${label} is required` : true;
    const n = Number(v);
    if (!Number.isFinite(n)) return `${label} must be a number`;
    if (min != null && n < min) return `${label} must be at least ${min}`;
    if (max != null && n > max) return `${label} must be at most ${max}`;
    return true;
  },
});

/** Money text-field rule: positive, at most 2 decimals (the server column is decimal(10,2)). */
export const moneyRule = ({ label, min = 1, max = 10000000 }) => ({
  validate: (v) => {
    if (v === '' || v == null) return `${label} is required`;
    if (!/^\d+(\.\d{1,2})?$/.test(String(v).trim())) return `${label} must be a number with at most 2 decimals`;
    const n = Number(v);
    if (n < min) return `${label} must be at least ${min}`;
    if (n > max) return `${label} must be at most ${max.toLocaleString('en-IN')}`;
    return true;
  },
});

/** CreateClassDto: YYYY-YYYY. We also require the second year to follow the first (the API doesn't, but anything else is a typo). */
export const academicYearRule = {
  required: 'Academic year is required',
  validate: (v) => {
    const m = /^(\d{4})-(\d{4})$/.exec(String(v).trim());
    if (!m) return 'Use the format YYYY-YYYY, e.g. 2025-2026';
    return Number(m[2]) === Number(m[1]) + 1 || 'The second year must follow the first, e.g. 2025-2026';
  },
};
