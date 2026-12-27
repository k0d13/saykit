import { defineConfig, type UserConfig } from 'tsdown';

const shared = {
  target: 'es2022',
  outputOptions: { comments: { jsdoc: false } },
} satisfies UserConfig;

export default defineConfig([
  { ...shared, entry: ['src/index.ts'] },
  {
    ...shared,
    entry: { 'index.production': 'src/index.ts' },
    clean: false,
    dts: false,
    minify: 'dce-only',
    inputOptions: { optimization: { inlineConst: true } },
    plugins: [
      {
        name: 'production',
        load(id) {
          if (/[\\/]src[\\/]build\.ts$/.test(id)) return 'export const PRODUCTION = true;';
        },
      },
    ],
  },
]);
