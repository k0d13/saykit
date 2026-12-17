import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { assembleRecord, readCatalogue, writeFileIfChanged } from './catalogue/index.js';
import { DECLARATION, generateModule, modulePath } from './catalogue/module.js';
import { type Bucket, type Resolved, toId } from './config/resolve.js';
import type { Message } from './config/schema.js';
import { logger } from './logger.js';

export interface CompiledModule {
  bucket: Bucket;
  locale: string;
  /** The generated `.js` module */
  path: string;
  /** Catalogue files read for it, most specific first, for a bundler's `addWatchFile` */
  sources: string[];
  count: number;
  written: boolean;
}

/**
 * Compile one locale's catalogue, and its fallbacks, into a module on disk.
 *
 * Synchronous, so a bundler config can compile while it is being evaluated.
 */
function compileLocale(
  config: Resolved,
  bucket: Bucket,
  locale: string,
  read: (locale: string) => Message[],
): CompiledModule {
  const chain = config.fallbackChain(locale);
  const sources = chain.map((l) => bucket.cataloguePath(l));
  const record = assembleRecord(chain.map(read));
  const path = modulePath(bucket, locale);

  mkdirSync(dirname(path), { recursive: true });
  const written = writeFileIfChanged(path, generateModule(record));
  writeFileIfChanged(path.replace(/\.js$/, '.d.ts'), DECLARATION);

  const count = Object.keys(record).length;
  const file = toId(config.root, path);
  logger().step(written ? `Wrote ${count} message(s) to ${file}` : `${file} is up to date`);
  return { bucket, locale, path, sources, count, written };
}

/** Every locale of a bucket, since each one merges its fallbacks and so all are redone. */
export function compileBucket(config: Resolved, bucket: Bucket) {
  // Fallback chains overlap, so each catalogue is parsed once
  const parsed = new Map<string, Message[]>();
  function read(locale: string) {
    let messages = parsed.get(locale);
    if (!messages) parsed.set(locale, (messages = readCatalogue(bucket, locale)));
    return messages;
  }

  return config.locales.map((locale) => compileLocale(config, bucket, locale, read));
}

export function compile(config: Resolved) {
  return config.buckets.flatMap((bucket) => compileBucket(config, bucket));
}

export function fileChanged(config: Resolved, path: string) {
  return config.buckets
    .filter((bucket) => bucket.isCatalogue(path))
    .flatMap((bucket) => compileBucket(config, bucket));
}
