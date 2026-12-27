import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import * as z from 'zod';
import { type Resolved, resolveConfig } from './resolve.js';
import { Config } from './schema.js';

const CANDIDATES = ['js', 'cjs', 'mjs', 'ts', 'mts', 'cts'].map((ext) => `saykit.config.${ext}`);
const TYPESCRIPT = new Set(['.ts', '.mts', '.cts']);

/** Requires `path` without leaving it in (or reading it from) the require cache. */
function requireFresh(path: string) {
  const require = createRequire(path);
  const resolved = require.resolve(path);
  delete require.cache[resolved];
  const module = require(path);
  delete require.cache[resolved];
  return module?.default ?? module;
}

/** Explains only why a config can never be read; other errors already describe themselves. */
function diagnose(error: unknown, path: string) {
  const code = (error as NodeJS.ErrnoException | null)?.code;

  if (code === 'ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX') {
    return 'Enums, namespaces and parameter properties are not erasable, so no runtime will read them.';
  }
  if (code === 'ERR_REQUIRE_ASYNC_MODULE') {
    return 'The config is loaded synchronously, so it cannot use top-level await.';
  }

  // Without TypeScript support, annotations surface as an uncoded `SyntaxError`
  // (runtimes that support it attach a code to genuine syntax errors)
  const unreadable =
    code === 'ERR_UNKNOWN_FILE_EXTENSION' || (!code && error instanceof SyntaxError);
  if (unreadable && TYPESCRIPT.has(extname(path).toLowerCase())) {
    return 'Reading this config needs Node 22.18+, or a runtime that loads TypeScript itself (Bun, Deno, tsx).';
  }
}

/** The config in `cwd` or its nearest parent folder with one. */
function find(cwd: string) {
  let dir = cwd;
  while (true) {
    const file = CANDIDATES.map((name) => join(dir, name)).find((path) => existsSync(path));
    if (file) return file;
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

/**
 * Finds the config from `cwd` upwards, then loads and validates it. Nothing is copied or rewritten,
 * so `__dirname`, `import.meta.dirname` and relative specifiers resolve against its own directory.
 */
export function load(cwd: string): Resolved {
  const file = find(cwd);
  if (!file) throw new Error(`Could not find config file in ${cwd} or any parent folder`);

  let raw: unknown;
  try {
    raw = requireFresh(file);
  } catch (error) {
    const hint = diagnose(error, file);
    throw new Error(hint ? `Failed to import module. ${hint}` : 'Failed to import module', {
      cause: error,
    });
  }

  const parsed = Config.safeParse(raw);
  if (!parsed.success) throw new Error(`Invalid config ${file}\n${z.prettifyError(parsed.error)}`);
  return resolveConfig(parsed.data, file);
}
