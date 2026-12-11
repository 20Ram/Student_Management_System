import { describe, expect, it } from 'vitest';
import { numberRule, moneyRule, academicYearRule, requiredText } from '../shared/utils/validation';
import { decodeJwt, getTokenExpiry } from '../shared/utils/jwt';
import { validateDocumentFile, extensionOf, isPreviewable } from '../shared/utils/files';
import { saveSession, loadSession, getToken, clearSession, savePending, loadPending } from '../shared/utils/session';
import { normalizeError, applyFieldErrors } from '../shared/utils/errors';
import { currentAcademicYear, formatBytes, formatNumber, initials } from '../shared/utils/format';
import { roleHome } from '../shared/utils/constants';

describe('form validation', () => {
  it.each(['', ' ', null, 'abc', 'Infinity', '-1', '121'])('rejects invalid age %s', value => {
    expect(numberRule({ label: 'Age', min: 1, max: 120 }).validate(value)).not.toBe(true);
  });
  it.each(['1', '20', '120'])('accepts age %s', value => {
    expect(numberRule({ label: 'Age', min: 1, max: 120 }).validate(value)).toBe(true);
  });
  it.each(['0', '-1', '1.001', 'abc', '', '10000001'])('rejects money %s', value => {
    expect(moneyRule({ label: 'Fee' }).validate(value)).not.toBe(true);
  });
  it.each(['1', '1.25', '10000000'])('accepts money %s', value => {
    expect(moneyRule({ label: 'Fee' }).validate(value)).toBe(true);
  });
  it('validates academic years and required text', () => {
    expect(academicYearRule.validate('2026-2027')).toBe(true);
    expect(academicYearRule.validate('2026-2028')).not.toBe(true);
    expect(academicYearRule.validate('invalid')).not.toBe(true);
    expect(requiredText('Name').validate('  ')).not.toBe(true);
    expect(requiredText('Name').validate('Ada')).toBe(true);
  });
});

describe('documents', () => {
  it.each(['report.PDF', 'report.docx', 'photo.JPEG', 'photo.png'])('accepts supported file %s', name => {
    expect(validateDocumentFile({ name, size: 10 })).toBeNull();
  });
  it('rejects missing, empty, unsupported and oversized files', () => {
    for (const file of [null, { name: 'a.pdf', size: 0 }, { name: 'a.exe', size: 10 }, { name: 'a.pdf', size: 5242881 }]) {
      expect(validateDocumentFile(file)).toEqual(expect.any(String));
    }
    expect(validateDocumentFile({ name: 'a.pdf', size: 5242880 })).toBeNull();
    expect(extensionOf('no-extension')).toBe('');
    expect(isPreviewable('', 'a.pdf')).toBe(true);
    expect(isPreviewable('', 'a.docx')).toBe(false);
  });
});

describe('sessions and JWT', () => {
  const token = claims => `header.${btoa(JSON.stringify(claims))}.signature`;
  it('decodes expiry and rejects malformed claims', () => {
    expect(decodeJwt('garbage')).toBeNull();
    expect(getTokenExpiry(token({ exp: 123 }))).toBe(123000);
    expect(getTokenExpiry(token({ exp: '123' }))).toBeNull();
    expect(getTokenExpiry(token({}))).toBeNull();
    expect(getTokenExpiry(token({ exp: 0 }))).toBe(0);
  });
  it('persists and clears session and pending flow', () => {
    saveSession({ token: 'abc', user: { id: 1 } });
    savePending({ email: 'test@example.test', flow: 'login' });
    expect(getToken()).toBe('abc');
    expect(loadSession().user.id).toBe(1);
    expect(loadPending().flow).toBe('login');
    clearSession();
    expect(loadSession()).toBeNull();
    expect(loadPending()).toBeNull();
    sessionStorage.setItem('sms.session', '{invalid');
    expect(loadSession()).toBeNull();
  });
});

describe('errors and display', () => {
  it('maps API validation errors to form fields', () => {
    const details = normalizeError({ isAxiosError: true, response: { status: 400, data: { errors: { 'dto.Email': ['Invalid email'] } } } });
    expect(details.message).toBe('Invalid email');
    const calls = [];
    expect(applyFieldErrors((...args) => calls.push(args), details, { email: 'email' })).toBe(true);
    expect(calls[0][0]).toBe('email');
  });
  it('handles network errors and avoids displaying HTML error pages', () => {
    expect(normalizeError({ isAxiosError: true }).kind).toBe('network');
    expect(normalizeError({ isAxiosError: true, response: { status: 500, data: '<html>secret</html>' } }).message).not.toContain('secret');
  });
  it('formats boundaries and role homes', () => {
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatNumber(null)).toBe('-');
    expect(initials('Ada Lovelace')).toBe('AL');
    expect(currentAcademicYear(new Date(2026, 4, 31))).toBe('2025-2026');
    expect(currentAcademicYear(new Date(2026, 5, 1))).toBe('2026-2027');
    expect(roleHome('Admin')).toBe('/admin/dashboard');
    expect(roleHome('unknown')).toBe('/login');
  });
});
