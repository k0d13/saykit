# unplugin-saykit

> Universal build-tool plugin for [SayKit](https://saykit.js.org).

[![Coverage](https://codecov.io/gh/k0d13/saykit/graph/badge.svg?flag=plugin-unplugin)](https://codecov.io/gh/k0d13/saykit?flags%5B0%5D=plugin-unplugin)

Works with Vite, Rollup, Rolldown, Webpack, Rspack, esbuild, Farm, and Bun via [unplugin](https://github.com/unjs/unplugin).

## Install

```sh
pnpm add -D unplugin-saykit
```

## Usage

Create a [SayKit config](https://saykit.js.org/core-concepts/configuration) and run `pnpm saykit extract` to generate the source catalogue. The plugin compiles those files and rewrites macros in your application. Run `pnpm saykit extract --watch` alongside the dev server to keep the catalogue in sync with your source.

```ts title="vite.config.ts"
import saykit from 'unplugin-saykit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [saykit()],
});
```

Import from the subpath matching your bundler: `/vite`, `/rollup`, `/rolldown`, `/webpack`, `/rspack`, `/esbuild`, `/farm`, or `/bun`.

The Bun plugin also works without a bundler, when Bun runs your source directly. Preload `unplugin-saykit/bun/register`, which registers it on import:

```toml title="bunfig.toml"
preload = ['unplugin-saykit/bun/register']
```

Or pass it per command with `bun --preload unplugin-saykit/bun/register`.

The plugin compiles your catalogues into the `{locale}.js` modules your app imports when the build starts, and again in dev whenever a catalogue changes, so there is no `saykit compile` step to run first.

## Documentation

See [saykit.js.org/integrations/vite](https://saykit.js.org/integrations/vite).
