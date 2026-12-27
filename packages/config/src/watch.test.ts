import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { project } from './fixture.js';
import { sourceRoots } from './watch.js';
import { loadConfig } from './index.js';

const msg = (id: string) => ({ message: id, id });

/** The fixture as a monorepo, its config moved into `apps/web` with these include patterns. */
function monorepo(include: string[]) {
  const { dir, write, readJson, exists } = project();
  write(
    'apps/web/saykit.config.cjs',
    `const { buckets, ...config } = require('../../saykit.config.cjs');
    module.exports = { ...config, buckets: [{ ...buckets[0], include: ${JSON.stringify(include)} }] };`,
  );
  write('apps/web/src/app.ts', [msg('app')]);
  write('packages/ui/src/button.ts', [msg('button')]);
  return { dir, write, readJson, exists, config: loadConfig({ cwd: join(dir, 'apps/web') }) };
}

describe('sourceRoots', () => {
  const roots = (include: string[]) => {
    const { dir, config } = monorepo(include);
    return sourceRoots(config).map((root) => root.slice(dir.length).replaceAll('\\', '/'));
  };

  it('is only the config folder when every include is inside it', () => {
    expect(roots(['src/**/*.ts', '*.ts'])).toEqual(['/apps/web']);
  });

  it('adds the folder of an include outside it, once', () => {
    expect(
      roots(['src/**/*.ts', '../../packages/ui/src/**/*.ts', '../../packages/ui/src/*.tsx']),
    ).toEqual(['/apps/web', '/packages/ui/src']);
  });

  it('watches the containing folder of an include naming a single file', () => {
    expect(roots(['../../packages/ui/src/button.ts'])).toEqual(['/apps/web', '/packages/ui/src']);
  });

  it('drops folders already inside another', () => {
    expect(roots(['src/**/*.ts', '../../{apps,packages}/*/src/**/*.ts'])).toEqual(['']);
  });

  it('skips a folder that does not exist, without creating it', () => {
    expect(roots(['../../packages/missing/**/*.ts'])).toEqual(['/apps/web']);
  });
});

describe('extract --watch', () => {
  it('extracts again when a file in a sibling package changes', async () => {
    const { config, write, readJson } = monorepo(['src/**/*.ts', '../../packages/ui/src/**/*.ts']);
    const ids = () => readJson('apps/web/l/en/m.json').map((m: { id: string }) => m.id);

    // Never settles while watching
    void config.extract({ watch: true });
    await vi.waitFor(() => expect(ids().sort()).toEqual(['app', 'button']), { timeout: 3000 });

    // Rewritten on each try, as an edit made before the watcher starts goes unseen
    await vi.waitFor(
      () => {
        write('packages/ui/src/button.ts', [msg('dialog')]);
        expect(ids().sort()).toEqual(['app', 'dialog']);
      },
      { timeout: 4000, interval: 200 },
    );
  });
});
