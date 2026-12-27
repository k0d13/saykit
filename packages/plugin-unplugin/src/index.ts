import { loadConfig } from '@saykit/config';
import { createUnplugin } from 'unplugin';

/**
 * Compile catalogues into the modules the app imports, and rewrite `say` call sites into the
 * descriptors the runtime formats.
 *
 * Catalogues compile at build start and on change in watch mode, as plain `.js` modules.
 * One plugin rather than a list, so each bundler entry is typed as a single plugin.
 */
export default createUnplugin<undefined, false>((_options?: never) => {
  const config = loadConfig();

  // Webpack and Rspack go by their `mode`, which need not match `NODE_ENV`
  let development: boolean | undefined;
  function readMode(compiler: { options: { mode?: string } }) {
    if (compiler.options.mode) development = compiler.options.mode === 'development';
  }

  return {
    name: 'saykit',
    enforce: 'pre',

    buildStart() {
      // Catalogues are not in the module graph, so ask the bundler to watch them for us
      const sources = config.compile().flatMap((module) => module.sources);
      for (const path of sources) this.addWatchFile(path);
    },

    watchChange(id) {
      // A catalogue saved mid-edit can fail to parse; report it and let the next save recompile
      try {
        config.fileChanged(id);
      } catch (error) {
        console.error('[saykit] Failed to compile catalogues', error);
      }
    },

    transform: {
      filter: { id: { exclude: /node_modules/ } },
      handler(code, id) {
        const result = config.transform(code, id, { development });
        // Nothing for an untouched file, or the bundler would expect a source map for it
        return result && result.code !== code ? result : undefined;
      },
    },

    webpack: readMode,
    rspack: readMode,
  };
});
