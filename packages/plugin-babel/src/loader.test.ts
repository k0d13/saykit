import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it, vi } from 'vitest';

const dir = mkdtempSync(join(tmpdir(), 'saykit-loader-'));

writeFileSync(
  join(dir, 'saykit.config.cjs'),
  `module.exports = {
    locales: ['en'],
    buckets: [{
      include: ['**/*.ts'],
      output: 'l/{locale}.{extension}',
      formatter: { extension: '.json', parse: () => [], stringify: () => '[]' },
      transformer: {
        match: () => true,
        extract: () => [],
        transform: (code, id, { development }) => ({
          code: code.replace('MARK', development ? 'DEV' : 'PROD'),
          map: { mappings: 'NEW' },
        }),
      },
    }],
  };`,
);
vi.spyOn(process, 'cwd').mockReturnValue(dir);

const { default: loader } = await import('./loader.js');

afterAll(() => rmSync(dir, { recursive: true, force: true }));

function run(file: string, code: string, development = false) {
  const callback = vi.fn();
  const getOptions = () => ({ development, configHash: '' });
  loader.call({ resourcePath: join(dir, file), getOptions, callback }, code, 'previous map');
  return callback.mock.lastCall;
}

it('transforms a file in the mode it is given, with a source map', () => {
  expect(run('app.ts', 'MARK')).toEqual([null, 'PROD', { mappings: 'NEW' }]);
  expect(run('app.ts', 'MARK', true)).toEqual([null, 'DEV', { mappings: 'NEW' }]);
});

it('passes on the code and map of a file with nothing to rewrite', () => {
  expect(run('app.ts', 'plain')).toEqual([null, 'plain', 'previous map']);
  expect(run('app.js', 'MARK')).toEqual([null, 'MARK', 'previous map']);
});
