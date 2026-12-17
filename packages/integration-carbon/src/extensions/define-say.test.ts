import { describe, expect, it } from 'vitest';
import { defineSay } from './define-say.js';

describe('defineSay', () => {
  it('can be removed and defined again', () => {
    const prototype = {};
    defineSay(prototype, () => 'en')();
    expect(Reflect.get(prototype, 'say')).toBeUndefined();
    expect(() => defineSay(prototype, () => 'en')).not.toThrow();
  });
});
