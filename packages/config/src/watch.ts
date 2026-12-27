import { mkdirSync, statSync, watch } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import picomatch from 'picomatch';
import { compileBucket } from './compile.js';
import type { Resolved } from './config/resolve.js';
import { logger } from './logger.js';

/**
 * Watch a directory recursively, calling `onChange` once a path has been quiet for `delay` ms.
 * Failures in `onChange` are logged, so a catalogue caught mid-edit never kills the watcher.
 *
 * @param keepAlive Whether the watcher holds the process open. Off, it never outlives its owner.
 * @returns A function that stops watching
 */
export function watchDirectory(
  root: string,
  onChange: (path: string) => void | Promise<void>,
  keepAlive = false,
  delay = 50,
) {
  mkdirSync(root, { recursive: true });
  const timers = new Map<string, NodeJS.Timeout>();

  const watcher = watch(root, { recursive: true }, (_event, filename) => {
    if (!filename) return;
    const path = join(root, filename);
    clearTimeout(timers.get(path));
    const timer = setTimeout(async () => {
      timers.delete(path);
      try {
        await onChange(path);
      } catch (error) {
        logger().error(error);
      }
    }, delay);
    timers.set(path, keepAlive ? timer : timer.unref());
  });
  watcher.on('error', (error) => logger().error(error));
  if (!keepAlive) watcher.unref();

  return () => {
    for (const timer of timers.values()) clearTimeout(timer);
    watcher.close();
  };
}

function contains(parent: string, child: string) {
  const path = relative(parent, child);
  // Absolute when the two are on different Windows drives
  return !isAbsolute(path) && path.split(sep)[0] !== '..';
}

/**
 * The folders to watch for source changes: the config's, plus those of any `include` reaching
 * outside it, such as `../../packages/ui/src`. None is inside another, so each change is seen once.
 */
export function sourceRoots(config: Pick<Resolved, 'root' | 'buckets'>) {
  const roots = [config.root];
  for (const pattern of config.buckets.flatMap((bucket) => bucket.include)) {
    const base = resolve(config.root, picomatch.scan(pattern).base);
    const stats = statSync(base, { throwIfNoEntry: false });
    // Skipped rather than watched, as watching would create the missing folder
    if (stats) roots.push(stats.isDirectory() ? base : dirname(base));
  }
  const distinct = [...new Set(roots)];
  return distinct.filter((root) => !distinct.some((r) => r !== root && contains(r, root)));
}

/**
 * Recompile a bucket whenever one of its catalogues changes. Each is watched from its output path
 * up to the first placeholder: `_locales/{locale}/messages.json` watches `_locales`.
 */
export function watchCatalogues(config: Resolved) {
  const stops = config.buckets.map((bucket) => {
    const prefix = bucket.output.slice(0, bucket.output.indexOf('{'));
    const root = resolve(config.root, /[\\/]$/.test(prefix) ? prefix : dirname(prefix));
    return watchDirectory(root, (path) => {
      if (bucket.isCatalogue(path)) compileBucket(config, bucket);
    });
  });
  return () => stops.forEach((stop) => stop());
}
