import { existsSync } from 'node:fs';
import { glob, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { messageKey, writeCatalogue } from './catalogue/index.js';
import { compileBucket } from './compile.js';
import { type Bucket, type Resolved, toId } from './config/resolve.js';
import type { Message } from './config/schema.js';
import { logger } from './logger.js';
import { sourceRoots, watchDirectory } from './watch.js';

/**
 * Expand a bucket's include and exclude patterns into a list of files.
 * Stats each match because Bun's `glob` does not yet support `withFileTypes`.
 */
async function globBucket(root: string, bucket: Bucket) {
  const paths: string[] = [];
  const options = { cwd: root, exclude: [...bucket.exclude] };
  for await (const match of glob([...bucket.include], options)) {
    const path = join(root, match);
    try {
      if ((await stat(path)).isFile()) paths.push(path);
    } catch (error) {
      // The file may be removed between glob and stat
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  return paths;
}

function unique(items: string[]) {
  return [...new Set(items)];
}

/** Merge by key, unioning comments and references; the first occurrence's metadata wins. */
function merge(messages: Message[]) {
  const merged = new Map<string, Message>();
  for (const message of messages) {
    const key = messageKey(message);
    const existing = merged.get(key) ?? message;
    merged.set(key, {
      ...existing,
      comments: unique([...existing.comments, ...message.comments]),
      references: unique([...existing.references, ...message.references]),
    });
  }
  return [...merged.values()];
}

export function bucketExtractor(config: Resolved, bucket: Bucket) {
  const byFile = new Map<string, Message[]>();
  const id = (path: string) => toId(config.root, path);

  /** @returns Whether the file's contribution changed */
  async function index(path: string) {
    const code = await readFile(path, 'utf8').catch(() => '');
    // Relative to the config folder, so catalogues do not depend on where the CLI runs from
    const messages = code
      ? bucket.transformer.extract(code, path).map((message) => ({
          ...message,
          translation: message.translation ?? message.message,
          references: message.references.map(id),
        }))
      : [];

    if (!messages.length) {
      if (!byFile.delete(path)) return false;
      logger().step(`Removed stale entries for ${id(path)}`);
      return true;
    }
    byFile.set(path, messages);
    logger().step(`Found ${messages.length} message(s) in ${id(path)}`);
    return true;
  }

  // Config-declared messages lead so their metadata wins the merge
  const messages = () => merge([...bucket.messages, ...[...byFile.values()].flat()]);

  function write() {
    const merged = messages();

    // Only the source locale is written: the TMS owns the others, and touching them
    // causes huge diffs and destroys orphaned translations
    logger().info(`Writing ${merged.length} messages to ${config.sourceLocale}`);
    writeCatalogue(bucket, config.sourceLocale, merged);

    // Header-only catalogues for missing locales, so a TMS like Weblate can register them.
    // Existing files are left untouched
    for (const locale of config.locales.slice(1)) {
      if (existsSync(bucket.cataloguePath(locale))) continue;
      logger().step(`Creating empty locale file for ${locale}`);
      writeCatalogue(bucket, locale, []);
    }

    compileBucket(config, bucket);
  }

  async function scan() {
    logger().info(`Scanning bucket: ${bucket.include}`);
    const paths = await globBucket(config.root, bucket);
    await Promise.all(paths.map(index));
    logger().step(`Found ${paths.length} file(s)`);
  }

  return { index, scan, messages, write };
}

/**
 * Scan sources, write the source locale, bootstrap missing locales, then compile. With `watch`,
 * a changed catalogue only recompiles, and a changed source file is re-extracted.
 */
export async function extract(config: Resolved, options: { watch?: boolean } = {}) {
  const extractors = config.buckets.map((bucket) => ({
    bucket,
    ...bucketExtractor(config, bucket),
  }));
  await Promise.all(
    extractors.map(async (e) => {
      await e.scan();
      e.write();
    }),
  );
  logger().success('Extraction complete');
  if (!options.watch) return;

  logger().header('👀 Watching for changes');
  async function onChange(path: string) {
    for (const { bucket, index, write } of extractors) {
      // Checked first, since a broad `include` can match the catalogues too
      if (bucket.isCatalogue(path)) compileBucket(config, bucket);
      else if (bucket.includes(path) && (await index(path))) write();
    }
  }
  for (const root of sourceRoots(config)) watchDirectory(root, onChange, true);
  await new Promise<never>(() => {});
}
