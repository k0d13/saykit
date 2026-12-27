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
