import { describe, expect, it } from 'vitest';
import { generateHash } from './hash.js';

describe('generateHash', () => {
  it('keeps existing catalogue keys stable with and without context', () => {
    expect(generateHash('my message')).toBe('vQhkQx');
    expect(generateHash('my message', 'some context')).toBe('NHsKx2');
  });

  it('treats an empty context as omitted', () => {
    expect(generateHash('my message', '')).toBe(generateHash('my message'));
  });
});
