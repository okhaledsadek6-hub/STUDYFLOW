import { describe, test, expect } from 'vitest';
import { email, password, required, minLength, compose, futureOrToday } from '../validators.js';

describe('validators', () => {
  test('email accepts valid and rejects invalid addresses', () => {
    expect(email('a@b.co')).toBe('');
    expect(email('not-an-email')).not.toBe('');
    expect(email('a@b')).not.toBe('');
  });

  test('password needs 8+ characters, a letter and a number', () => {
    expect(password('Secret123')).toBe('');
    expect(password('short1')).toMatch(/8 characters/);
    expect(password('12345678')).toMatch(/letter/);
    expect(password('abcdefgh')).toMatch(/number/);
  });

  test('required, minLength and compose return the first failing message', () => {
    expect(required('Name')('  ')).toBe('Name is required.');
    expect(minLength('Name', 3)('ab')).toMatch(/at least 3/);
    const rule = compose(required('Title'), minLength('Title', 3));
    expect(rule('')).toBe('Title is required.');
    expect(rule('ab')).toMatch(/at least 3/);
    expect(rule('abc')).toBe('');
  });

  test('futureOrToday rejects past dates', () => {
    expect(futureOrToday('2000-01-01')).not.toBe('');
    expect(futureOrToday('')).toBe('');
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    expect(futureOrToday(tomorrow)).toBe('');
  });
});
