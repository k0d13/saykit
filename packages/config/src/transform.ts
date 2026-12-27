import { resolve } from 'node:path';
import type { Resolved } from './config/resolve.js';
import type { TransformOptions } from './config/schema.js';

/** Every dev server and test runner sets one of these; a build that sets nothing may be shipped. */
function isDevelopment() {
  return process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';
}

export function transform(
  config: Resolved,
  code: string,
  file: string,
  { development = isDevelopment() }: TransformOptions = {},
) {
  const bucket = config.buckets.find((b) => b.includes(file));
  const id = resolve(config.root, file.replace(/\?.*$/, ''));
  return bucket?.transformer.transform(code, id, { development });
}
