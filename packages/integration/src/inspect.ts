import type { inspect as Inspect, InspectContext } from 'node:util';

/** Has `console.log` in Node print `Kind<'locale'> {}`. */
export function label(target: object, kind: string, locale: () => string | undefined) {
  Object.defineProperty(target, Symbol.for('nodejs.util.inspect.custom'), {
    value: (_depth: number, context: InspectContext, inspect: typeof Inspect) => {
      const current = locale();
      return `${kind}<${current === undefined ? 'unset' : inspect(current, context)}> {}`;
    },
  });
}
