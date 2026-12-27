import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const dir = mkdtempSync(join(tmpdir(), 'saykit-prepare-'));

writeFileSync(
  join(dir, 'saykit.config.cjs'),
  `module.exports = {
    locales: ['en'],
    buckets: [{
      include: ['**/*.ts'],
      output: '{locale}.{extension}',
      formatter: { extension: '.json', parse: (c) => JSON.parse(c), stringify: () => '[]' },
      transformer: { match: () => true, extract: () => [], transform: (code) => code },
    }],
  };`,
);
const cwd = vi.spyOn(process, 'cwd').mockReturnValue(dir);

const { withSayKit: withNext } = await import('./next.js');
const { withSayKit: withMetro } = await import('./metro.js');

const MARKER = 'SAYKIT_CATALOGUES_PREPARED';
const NODE_ENV = process.env.NODE_ENV;

beforeEach(() => {
  delete process.env[MARKER];
  // Production, so no watcher is left behind by a test
  process.env.NODE_ENV = 'production';
  rmSync(join(dir, 'en.js'), { force: true });
  writeFileSync(join(dir, 'en.json'), JSON.stringify([{ message: 'Hi', translation: 'Hi' }]));
});

afterAll(() => {
  delete process.env[MARKER];
  process.env.NODE_ENV = NODE_ENV;
  rmSync(dir, { recursive: true, force: true });
});

const context = { defaultConfig: {} };

describe('withSayKit (next)', () => {
  it('compiles catalogues and keeps the config while building', () => {
    const input = { reactStrictMode: true };
    expect(withNext(input)('phase-production-build', context)).toMatchObject(input);
    expect(input).toEqual({ reactStrictMode: true });
    expect(readFileSync(join(dir, 'en.js'), 'utf8')).toContain('Hi');
    expect(process.env[MARKER]).toBe(String(process.pid));
  });

  it('compiles under next dev', () => {
    withNext({})('phase-development-server', context);
    expect(existsSync(join(dir, 'en.js'))).toBe(true);
  });

  it('leaves the catalogues alone under next start', () => {
    const input = { reactStrictMode: true };
    expect(withNext(input)('phase-production-server', context)).toBe(input);
    expect(existsSync(join(dir, 'en.js'))).toBe(false);
  });

  it('passes the phase and context through to a config function', () => {
    const config = vi.fn(() => ({ reactStrictMode: true }));
    expect(withNext(config)('phase-production-server', context)).toEqual({ reactStrictMode: true });
    expect(config).toHaveBeenCalledWith('phase-production-server', context);
  });

  it('leaves compiling to the process that already did it', () => {
    process.env[MARKER] = '1';
    withNext({})('phase-production-build', context);
    expect(existsSync(join(dir, 'en.js'))).toBe(false);
  });
});

describe('withSayKit (next) loader', () => {
  const build = 'phase-production-build';
  const TURBOPACK = process.env.TURBOPACK;

  afterEach(() => {
    if (TURBOPACK === undefined) delete process.env.TURBOPACK;
    else process.env.TURBOPACK = TURBOPACK;
    cwd.mockReturnValue(dir);
  });

  function rulesOf(config: unknown) {
    return Object.entries((config as { turbopack: { rules: object } }).turbopack.rules);
  }

  function optionsOf(config: unknown) {
    return rulesOf(config)[0]![1].loaders[0].options;
  }

  /** A folder for each version, as Node remembers what it resolved in the last one. */
  function enterAppOn(version: string) {
    const app = join(dir, `next-${version}`);
    mkdirSync(join(app, 'node_modules/next'), { recursive: true });
    writeFileSync(join(app, 'node_modules/next/package.json'), JSON.stringify({ version }));
    cwd.mockReturnValue(app);
  }

  it("runs before the app's own Turbopack rules and leaves out dependencies", () => {
    const own = { loaders: ['own'] };
    const config = withNext({ turbopack: { root: '/', rules: { '*.svg': own } } })(build, context);
    const [[, rule], ...rest] = rulesOf(config) as [[string, object], ...unknown[]];
    expect(rule).toMatchObject({ condition: { not: 'foreign' } });
    expect(rest).toEqual([['*.svg', own]]);
    expect(config).toMatchObject({ turbopack: { root: '/' } });
  });

  it("adds a webpack rule to what the app's own function returns", () => {
    const webpack = vi.fn(() => ({ module: { rules: ['own'] } }));
    const config = withNext({ webpack })(build, context) as unknown as {
      webpack(config: object, context: object): { module: { rules: unknown[] } };
    };
    const [input, webpackContext] = [{}, {}];
    const { rules } = config.webpack(input, webpackContext).module;
    expect(webpack).toHaveBeenCalledWith(input, webpackContext);
    expect(rules).toEqual(['own', expect.objectContaining({ enforce: 'pre' })]);
  });

  it('waits for an async config', async () => {
    const config = await withNext(async () => ({ reactStrictMode: true }))(build, context);
    expect(config).toMatchObject({ reactStrictMode: true });
    expect(rulesOf(config)).toHaveLength(1);
  });

  it('tells the loader the mode, and a changed config by its hash', () => {
    const before = optionsOf(withNext({})(build, context));
    const file = join(dir, 'saykit.config.cjs');
    const source = readFileSync(file, 'utf8');
    writeFileSync(file, `${source}\n// edited`);
    const after = optionsOf(withNext({})('phase-development-server', context));
    writeFileSync(file, source);

    expect([before.development, after.development]).toEqual([false, true]);
    expect(after.configHash).not.toBe(before.configHash);
  });

  it('adds no Turbopack rule before Next 16', () => {
    enterAppOn('15.5.31');
    expect(withNext({})(build, context)).not.toHaveProperty('turbopack');
    enterAppOn('16.0.0');
    expect(withNext({})(build, context)).toHaveProperty('turbopack');
  });

  it('lets Next stop a build that would ignore a webpack config', () => {
    process.env.TURBOPACK = 'auto';
    const webpack = () => ({ module: { rules: [] } });
    expect(withNext({ webpack })(build, context)).not.toHaveProperty('turbopack');
    expect(withNext({ webpack, turbopack: {} })(build, context)).toHaveProperty('turbopack.rules');
  });
});

describe('withSayKit (metro)', () => {
  it('compiles catalogues and returns the config untouched', () => {
    const input = { reactStrictMode: true };
    expect(withMetro(input)).toBe(input);
    expect(readFileSync(join(dir, 'en.js'), 'utf8')).toContain('Hi');
    expect(process.env[MARKER]).toBe(String(process.pid));
  });

  it('leaves compiling to the process that already did it', () => {
    process.env[MARKER] = '1';
    withMetro({});
    expect(existsSync(join(dir, 'en.js'))).toBe(false);
  });
});
