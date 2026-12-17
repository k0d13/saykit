import type { inspect as Inspect, InspectContext } from 'node:util';

/** Freeze an object, having node inspect it as `Kind<'locale'> {}`. */
export function seal<T extends object>(
  target: T,
  kind: string,
  locale: () => string | undefined,
): T {
  return Object.freeze(
    Object.defineProperty(target, Symbol.for('nodejs.util.inspect.custom'), {
      value: (_depth: number, context: InspectContext, inspect: typeof Inspect) => {
        const current = locale();
        return `${kind}<${current === undefined ? 'unset' : inspect(current, context)}> {}`;
      },
    }),
  );
}
