import type { Catalogue } from 'saykit';
import { kSay } from '#/constants.js';

/**
 * Add a `say` getter to a Carbon prototype, in the closest locale to the one `target` reports.
 *
 * @returns A function that removes it
 */
export function defineSay<T>(prototype: object, localeOf: (target: T) => string | undefined) {
  Object.defineProperty(prototype, 'say', {
    // So it can be removed, or defined again
    configurable: true,
    get(this: T) {
      const catalogue = Reflect.get(globalThis, kSay) as Catalogue | undefined;
      if (!catalogue)
        throw new Error('No catalogue registered, add SayPlugin to your Carbon client');

      // Views are immutable and memoised, so no need to clone the catalogue for its own locale
      return catalogue.locale(catalogue.match([localeOf(this)]));
    },
  });

  return function remove() {
    Object.defineProperty(prototype, 'say', { value: undefined });
  };
}
