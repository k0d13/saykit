import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { loadConfig } from '@saykit/config';
import type { LoaderOptions } from './loader.js';
import { prepareCatalogues } from './prepare.js';

/** The Next phases that build anything; `next start` serves what a build already compiled. */
const BUILD_PHASES = new Set(['phase-development-server', 'phase-production-build']);

const SOURCES = '*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}';

type NextContext = { defaultConfig: object };
type NextConfigFunction<T> = (phase: string, context: NextContext) => T | Promise<T>;

/** The parts of a Next config this changes. Next's own types are not a dependency. */
interface BundlerConfig {
  turbopack?: { rules?: Record<string, unknown> };
  webpack?: ((config: WebpackConfig, context: unknown) => WebpackConfig) | null;
}

interface WebpackConfig {
  module: { rules: unknown[] };
}

/** A Turbopack rule's `condition`, which leaves out `node_modules`, is new in Next 16. */
function supportsTurbopackRule() {
  try {
    const { version } = createRequire(join(process.cwd(), 'package.json'))('next/package.json');
    return Number.parseInt(version, 10) >= 16;
  } catch {
    return true;
  }
}

/** Run the loader over the app's own source, in whichever bundler Next uses. */
function addLoader<T extends BundlerConfig>(nextConfig: T, phase: string): T {
  const options: LoaderOptions = {
    development: phase === 'phase-development-server',
    configHash: createHash('sha256').update(readFileSync(loadConfig().file)).digest('hex'),
  };
  const use = { loader: join(__dirname, 'loader.cjs'), options };

  const { turbopack, webpack } = nextConfig;
  const result: T = {
    ...nextConfig,
    webpack(config: WebpackConfig, context: unknown) {
      const own = webpack?.(config, context) ?? config;
      own.module.rules.push({
        test: /\.[cm]?[jt]sx?$/,
        exclude: /node_modules/,
        enforce: 'pre',
        use: [use],
      });
      return own;
    },
  };

  // Next stops a build that would ignore the app's `webpack` config, unless `turbopack` is set
  const ignoresWebpack = process.env.TURBOPACK === 'auto' && webpack && !turbopack;
  if (ignoresWebpack && !options.development) return result;

  if (supportsTurbopackRule()) {
    const rule = { condition: { not: 'foreign' }, loaders: [use] };
    result.turbopack = { ...turbopack, rules: { [SOURCES]: rule, ...turbopack?.rules } };
  }
  return result;
}

/**
 * Wrap a Next config so SayKit runs in the build: macros are rewritten by a loader ahead of SWC, and
 * catalogues are compiled before Next builds anything.
 *
 * ```js
 * import { withSayKit } from 'babel-plugin-saykit/next';
 * export default withSayKit({});
 * ```
 *
 * Under `next dev` catalogues are also watched, rewriting every locale that falls back to an edited
 * one.
 * `next start` compiles nothing, so needs no SayKit config. Takes a config object or function.
 */
export function withSayKit<T extends object>(
  nextConfig: T | NextConfigFunction<T> = {} as T,
): NextConfigFunction<T> {
  return (phase, context) => {
    const config =
      typeof nextConfig === 'function'
        ? (nextConfig as NextConfigFunction<T>)(phase, context)
        : nextConfig;
    if (!BUILD_PHASES.has(phase)) return config;

    prepareCatalogues();
    return config instanceof Promise
      ? config.then((resolved) => addLoader(resolved, phase))
      : addLoader(config, phase);
  };
}
