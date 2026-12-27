# unplugin-saykit

## 0.14.1

### Patch Changes

- @saykit/config@0.14.1

## 0.14.0

### Minor Changes

- 98d3f4b: Generate source maps in the bundler plugin. A transformer may return `{ code, map }` as well as a string, and `config.transform` and the built-in transformers now always return the object

### Patch Changes

- 98d3f4b: Never throw for a message missing from the catalogue: in development its source text is shown until it is extracted, and in production its id is written with a warning
- Updated dependencies [9263f6f]
- Updated dependencies [04c2021]
- Updated dependencies [98d3f4b]
- Updated dependencies [98d3f4b]
- Updated dependencies [9263f6f]
  - @saykit/config@0.14.0

## 0.13.3

### Patch Changes

- ebbbe42: Update dependencies
- Updated dependencies [86bdf4a]
- Updated dependencies [86bdf4a]
- Updated dependencies [ebbbe42]
  - @saykit/config@0.13.3

## 0.13.2

### Patch Changes

- 8ee1009: Add `unplugin-saykit/bun/register`, which registers the Bun runtime plugin on import, so it can be named straight in `--preload` or `bunfig.toml` with no preload file of your own
- 8ee1009: Load files synchronously in the Bun runtime plugin, so a module it transforms can still be loaded with `require()`, which Vite does for `saykit.config.ts`
- @saykit/config@0.13.2

## 0.13.1

### Patch Changes

- a8e9142: Make `unplugin-saykit/bun` work under `Bun.plugin` in a runtime preload, compiling catalogues once at startup and transforming source files as they load, as unplugin's adapter only handles `Bun.build`
- @saykit/config@0.13.1

## 0.13.0

### Minor Changes

- 9f8ee32: Compile catalogues from the build plugins, so no `saykit compile` script is needed before dev or build. `unplugin-saykit` compiles when the build starts and recompiles in watch mode when a catalogue changes. For Next.js and Metro, wrap the config with `withSayKit` from `babel-plugin-saykit/next` or `babel-plugin-saykit/metro`, which compiles when the config loads and watches outside production. Unchanged modules are no longer rewritten, and writes are atomic so parallel workers never read a half-written module. `saykit compile` stays for setups without a plugin, such as plain Babel

### Patch Changes

- Updated dependencies [1d88938]
- Updated dependencies [43f56a7]
- Updated dependencies [9711908]
- Updated dependencies [9f8ee32]
  - @saykit/config@0.13.0

## 0.12.0

### Minor Changes

- 26ac4d5: Compile catalogues to data modules with `saykit compile`, and drop the runtime message parser

### Patch Changes

- Updated dependencies [26ac4d5]
  - @saykit/config@0.12.0

## 0.11.1

### Patch Changes

- @saykit/config@0.11.1

## 0.11.0

### Patch Changes

- @saykit/config@0.11.0

## 0.10.0

### Patch Changes

- @saykit/config@0.10.0

## 0.9.1

### Patch Changes

- @saykit/config@0.9.1

## 0.9.0

### Patch Changes

- 70e4957: Stop publishing the test bundle, which took the package from 574kb to 4kb
- Updated dependencies [70e4957]
- Updated dependencies [e876c1e]
  - @saykit/config@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [08900e6]
- Updated dependencies [d9e5520]
  - @saykit/config@0.8.0

## 0.7.0

### Patch Changes

- Updated dependencies [400a3f2]
- Updated dependencies [400a3f2]
- Updated dependencies [2a77e73]
  - @saykit/config@0.7.0

## 0.6.1

### Patch Changes

- Updated dependencies [7f5137f]
  - @saykit/config@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [30917de]
- Updated dependencies [06bee33]
  - @saykit/config@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies [0fd3084]
- Updated dependencies [9a74035]
- Updated dependencies [ff0ff8d]
  - @saykit/config@0.5.0

## 0.4.1

### Patch Changes

- Updated dependencies [579023e]
- Updated dependencies [0571e96]
  - @saykit/config@0.4.1

## 0.4.0

### Patch Changes

- b4f44a0: Load `.json` catalogues as bare JSON instead of an ESM module.
- Updated dependencies [ccaa461]
- Updated dependencies [326a4d9]
- Updated dependencies [0e96dec]
  - @saykit/config@0.4.0

## 0.3.0

### Minor Changes

- 299fc6c: Write extraction only to the source locale, add message fallbacks, and add a `clean` command.

  Extracted messages are now written to the source locale catalogue only, rather than to every locale. Other locales fall back to the source message when a translation is missing, keeping non-source catalogues focused on real translations. A new `clean` command removes generated catalogue output.

### Patch Changes

- Updated dependencies [299fc6c]
  - @saykit/config@0.3.0

## 0.2.0

### Minor Changes

- 60a8deb: Bump dependencies

### Patch Changes

- Updated dependencies [84550a2]
- Updated dependencies [60a8deb]
- Updated dependencies [44f6f29]
  - @saykit/config@0.2.0

## 0.1.0

### Minor Changes

- ba51e2f: First numbered release

### Patch Changes

- 7f680cd: Initial release
- d7101cb: Split babel transformers into separate transform-js and transform-jsx packages
- 292a0de: Add support for importing translation files directly
- Updated dependencies [ba51e2f]
- Updated dependencies [7520aa8]
- Updated dependencies [7f680cd]
- Updated dependencies [7b75d7c]
- Updated dependencies [d7101cb]
- Updated dependencies [292a0de]
  - @saykit/config@0.1.0
