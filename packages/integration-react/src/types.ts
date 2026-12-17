import type { ReactNode } from 'react';
import type { Named } from 'saykit';

/**
 * What a message may contain: anything React renders, plus `{{ name: value }}` placeholders,
 * which the type checker sees as object children and the transform removes before render.
 */
export type SayNode = ReactNode | Named<unknown> | Iterable<SayNode>;

export type PropsWithSayChildren<P = unknown> = P & { children?: SayNode };

export type PropsWithJSXSafeKeys<T> = {
  [
    K in keyof T as K extends number | `${number}${string}`
      ? `_${K}`
      : K extends `_${number}${string}`
        ? never
        : K
  ]: T[K];
};

/**
 * Map the compiled value props back to their identifiers by stripping exactly one underscore:
 * `_0` is `0`, `__link` is a tag named `_link`. Keys change, so the input type is not preserved.
 */
export function resolveValuePropKeys(props: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const key in props) {
    if (key.startsWith('_')) result[key.slice(1)] = props[key];
    else result[key] = props[key];
  }
  return result;
}
