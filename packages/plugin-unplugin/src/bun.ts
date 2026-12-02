import { readFileSync } from 'node:fs';
import { loadConfig } from '@saykit/config';
import unplugin from './index.js';

/**
 * The Bun plugin, for `Bun.build` and for `Bun.plugin` in a runtime preload.
 *
 * unplugin's adapter only fits `Bun.build`: at runtime the builder has no `config` or `onStart`,
 * and `onLoad` has to return contents for every file it matches. So a preload gets its own path
 * that compiles once, then transforms each source file as it loads.
 */
export default (options?: never): ReturnType<typeof unplugin.bun> => ({
  name: 'saykit',
  setup(build) {
    // Typed as always present, but undefined under `Bun.plugin`
    if (build.config) return unplugin.bun(options).setup(build);

    const config = loadConfig();
    config.compile();

    // Bun's filter engine drops lookaheads containing `[\\/]`, so match node_modules loosely.
    // Kept synchronous: an async load makes Bun treat the module as async, so a later `require()`
    // of it fails, as when a tool like Vite requires `saykit.config.ts`
    build.onLoad({ filter: /^(?!.*node_modules).*\.[cm]?[jt]sx?$/ }, ({ path }) => {
      const code = readFileSync(path, 'utf8');
      return {
        contents: config.transform(code, path) ?? code,
        loader: path.match(/([jt]sx?)$/)![1] as 'js' | 'jsx' | 'ts' | 'tsx',
      };
    });
  },
});
