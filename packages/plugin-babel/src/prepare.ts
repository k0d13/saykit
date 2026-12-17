import { loadConfig } from '@saykit/config';

/** Set once catalogues are compiled, so worker processes inherit it and skip doing it again. */
const MARKER = 'SAYKIT_CATALOGUES_PREPARED';

/**
 * Compile catalogues while a bundler config is evaluated, and watch them outside production.
 *
 * Next and Metro have no build-start hook a Babel plugin can reach, so this runs synchronously.
 * Worker processes may re-evaluate the config and inherit the env, so only the first one compiles.
 */
export function prepareCatalogues() {
  if (process.env[MARKER]) return;

  const config = loadConfig();
  config.compile();
  if (process.env.NODE_ENV !== 'production') config.watch();

  process.env[MARKER] = String(process.pid);
}
