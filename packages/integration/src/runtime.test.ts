import { describe, expect, it, vi } from 'vitest';
import { rememberCounts, toNumeric, toTime } from './runtime.js';

describe('rememberCounts', () => {
  it('returns what the function would, however often it is asked', () => {
    const numbers = [0, -0, 1, 2, 1023, 1024, 2048, -1, 1.5, 7n, 1e21, Infinity, Number.NaN];
    const { format } = new Intl.NumberFormat('ar-EG');
    const remembered = rememberCounts(format);
    for (const number of [...numbers, ...numbers.toReversed(), ...numbers])
      expect(remembered(number)).toBe(format(number));
  });

  it('asks once for a whole number below 1024, and every time for any other', () => {
    const format = vi.fn(String);
    const remembered = rememberCounts(format);
    for (const number of [5, 5, 1024, 1024, 5n, 5n]) remembered(number);
    expect(format).toHaveBeenCalledTimes(5);
  });
});

describe('toNumeric', () => {
  it('reads a number written as a string or a wrapper', () => {
    expect(toNumeric('42')).toBe(42);
    expect(toNumeric({ valueOf: () => 42 })).toBe(42);
  });

  // Keeps precision
  it('keeps a bigint a bigint', () => {
    expect(toNumeric(10n ** 25n)).toBe(10n ** 25n);
  });

  it('reads anything else as `NaN`', () => {
    expect(toNumeric('lots')).toBeNaN();
    expect(toNumeric('')).toBeNaN();
    expect(toNumeric(null)).toBeNaN();
  });
});

describe('toTime', () => {
  const when = new Date(2020, 0, 2);

  it('reads a Date, an epoch offset, a string or a wrapper', () => {
    expect(toTime(when)).toBe(when.getTime());
    expect(toTime(when.getTime())).toBe(when.getTime());
    expect(toTime('2020-01-02T00:00:00')).toBe(when.getTime());
    expect(toTime({ valueOf: () => when.getTime() })).toBe(when.getTime());
  });

  it('reads anything else as `NaN`', () => {
    expect(toTime('someday')).toBeNaN();
    expect(toTime(new Date(Number.NaN))).toBeNaN();
    expect(toTime(null)).toBeNaN();
    expect(toTime(true)).toBeNaN();
    // One past the largest timestamp, which `Intl` throws on
    expect(toTime(8.64e15 + 1)).toBeNaN();
  });
});
