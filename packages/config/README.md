# @saykit/config

> Configuration schema and CLI for [SayKit](https://saykit.js.org).

[![Coverage](https://codecov.io/gh/k0d13/saykit/graph/badge.svg?flag=config)](https://codecov.io/gh/k0d13/saykit?flags%5B0%5D=config)

Provides the `defineConfig` helper, `loadConfig` for build tools, and the `saykit` CLI that extracts messages from your source and compiles catalogues into the modules your app imports.

## Install

```sh
pnpm add -D @saykit/config @saykit/format-po @saykit/transform-js
```

## Configuration

```ts title="saykit.config.ts"
import { defineConfig } from '@saykit/config';
import po from '@saykit/format-po';
import js from '@saykit/transform-js';

export default defineConfig({
  locales: ['en', 'en-GB', 'en-NZ', 'fr'],
  // Optional per-locale fallback chains, most specific first. The source locale
  // (the first entry in `locales`) is always the final fallback.
  fallbackLocales: {
    'en-NZ': ['en-GB'],
  },
  buckets: [
    {
      include: ['src/**/*.ts'],
      output: 'src/locales/{locale}.{extension}',
      formatter: po(),
      transformer: js(),
    },
  ],
});
```

## CLI

```sh
saykit extract           # extract messages once
saykit extract --watch   # extract and watch for changes
saykit extract --check   # fail if extraction would change a catalogue, for CI
saykit compile           # compile catalogues to {locale}.js modules
saykit clean             # prune dead entries from other locales
```

Run `pnpm saykit extract` after editing source messages. It regenerates `en.po`, creates any missing locale files and compiles all four locales. Existing translations stay intact. Here, a missing New Zealand translation falls back to British English and then to the source.

Commit the PO files and generated `.d.ts` files. Ignore the generated `.js` if your build compiles the catalogues.

Run `pnpm saykit clean` **after extraction**. It compares translations with the source catalogue on disk, removes obsolete keys and empty translations, then writes the remaining entries through the formatter.

`saykit extract --check` extracts in memory and writes nothing. It exits with 1 and lists the
messages that would be added (`+`), removed (`-`) or updated (`~`) when the source catalogue is out
of date, or when a locale file would be created. Two flags make it stricter for non-source locales:

- `--untranslated` fails on source messages a locale has no translation for, whether missing, empty
  or fuzzy
- `--orphaned` fails on entries the source no longer has, the ones `clean` would remove

## Programmatic use

`defineConfig` is a typed identity; `loadConfig` finds `saykit.config.*` in `cwd` or the nearest parent containing one, validates it and returns the config with its operations. Relative paths in the config resolve against the config's folder.

```ts
import { loadConfig } from '@saykit/config';

const config = loadConfig();
config.compile(); // every bucket and locale, skipping unchanged writes
config.fileChanged(path); // a catalogue changed: recompile what reads it
config.watch(); // recompile on catalogue changes, returns a stop function
await config.extract({ watch: false });
await config.check({ untranslated: true, orphaned: true }); // out-of-date catalogues, [] when none
config.clean();
config.transform(code, file); // undefined when no bucket includes the file
```

The message IR for transform authors lives in `@saykit/config/messages`.

## Documentation

[Configuration](https://saykit.js.org/core-concepts/configuration) · [CLI reference](https://saykit.js.org/reference/cli)
