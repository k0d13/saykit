import { readFileSync } from 'node:fs';
import { loadConfig } from '@saykit/config';
import unplugin from './index.js';

/**
 * The Bun plugin, for `Bun.build` and for `Bun.plugin` in a runtime preload.
 *
 * unplugin's adapter only fits `Bun.build` (the runtime builder has no `config` or `onStart`),
 * so a preload compiles once, then transforms each source file as it loads.
 */
export default function sayKitBunPlugin(options?: never): ReturnType<typeof unplugin.bun> {
  return {
    name: 'saykit',
    setup(build) {
      // Typed as always present, but undefined under `Bun.plugin`
      if (build.config) return unplugin.bun(options).setup(build);

      const config = loadConfig();
      config.compile();
      // Source run directly rather than built, so it is only production when told so
      const development = process.env.NODE_ENV !== 'production';

      // Bun's filter engine drops lookaheads containing `[\\/]`, so match node_modules loosely.
      // Synchronous, as an async load makes the module async and a later `require()` of it fails
      build.onLoad({ filter: /^(?!.*node_modules).*\.[cm]?[jt]sx?$/ }, ({ path }) => {
        const code = readFileSync(path, 'utf8');
        return {
          contents: config.transform(code, path, { development })?.code ?? code,
          loader: path.match(/([jt]sx?)$/)![1] as 'js' | 'jsx' | 'ts' | 'tsx',
        };
      });
    },
  };
}
