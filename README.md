# SayKit

> Compile-time i18n for JavaScript, TypeScript, React, Next.js, TanStack Start, Carbon, and more.

[![Coverage](https://codecov.io/gh/k0d13/saykit/graph/badge.svg)](https://codecov.io/gh/k0d13/saykit)
[![pkg.pr.new](https://pkg.pr.new/badge/k0d13/saykit)](https://pkg.pr.new/~/k0d13/saykit)

SayKit is a framework-agnostic internationalisation toolkit built around compile-time message extraction, typed configuration, and small runtime primitives. You write messages inline with tagged templates or JSX, and SayKit takes care of extracting them into translation files, generating stable identifiers, and rendering them at runtime.

> [!WARNING]
> SayKit is under active development. APIs may change before the stable 1.0 release.

## Highlights

- Tagged-template and JSX authoring: `` say`Hello, ${name}!` `` or `<Say>Hello, {name}!</Say>`
- Compile-time extraction from JS, TS, JSX, and TSX via Babel or unplugin
- ICU MessageFormat for plurals, ordinals, and select, compiled ahead of time
- Typed `saykit.config.ts` with a Zod-validated schema
- A small core runtime, with optional framework adapters
- Catalogues compile to plain `.js` modules that your bundler can import and split by locale

[Documentation](https://saykit.js.org) · [React quickstart](https://saykit.js.org/getting-started/quickstart)

## Run the vanilla example

From the repository root, run the [vanilla example](./examples/vanilla) and switch between English, French, Polish and Japanese.

```sh
pnpm install
pnpm build
pnpm --filter vanilla-example dev
```

## Add SayKit to a Vite project

Start with a TypeScript app. Install the runtime and the tools that handle PO files and transform tagged templates.

```sh
pnpm add saykit
pnpm add -D @saykit/config @saykit/format-po @saykit/transform-js unplugin-saykit
```

Create `saykit.config.ts` beside `package.json`. The first locale is the language you write in.

```ts title="saykit.config.ts"
import { defineConfig } from '@saykit/config';
import po from '@saykit/format-po';
import js from '@saykit/transform-js';

export default defineConfig({
  locales: ['en', 'fr'],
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

Add `saykit()` to the plugins in `vite.config.ts`.

```ts
import saykit from 'unplugin-saykit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [saykit()],
});
```

In `src/main.ts`, import the modules that extraction will generate.

```ts
import { createCatalogue } from 'saykit';
import en from './locales/en.js';
import fr from './locales/fr.js';

const catalogue = createCatalogue({ en, fr });
const say = catalogue.locale('fr');
const name = 'Ada';
document.body.textContent = say`Hello, ${name}!`;
```

Run `pnpm saykit extract`. Open `src/locales/fr.po` and add this entry below the header, leaving a blank line before it.

```po
msgid "Hello, {name}!"
msgstr "Bonjour, {name} !"
```

Run `pnpm dev`. You should see **Bonjour, Ada !**. Try `catalogue.match(navigator.languages)` in place of `'fr'` to follow the browser's language preferences.

Run `pnpm saykit extract --watch` in a second terminal while changing source messages. Extraction regenerates `en.po` and keeps existing translations intact. Commit the PO files and generated `.d.ts` declarations. You can ignore `src/locales/*.js` because the plugin compiles them at startup.

## React

Install `@saykit/react` and add `@saykit/transform-jsx` to your development dependencies. In the bucket above, import `jsx` from `@saykit/transform-jsx`, set `transformer: [js(), jsx()]` and widen `include` to `['src/**/*.{ts,tsx}']`.

```tsx title="src/app.tsx"
import { Say } from '@saykit/react';
import { SayProvider } from '@saykit/react/client';
import { createCatalogue, createStore } from 'saykit';
import en from './locales/en.js';
import fr from './locales/fr.js';

const store = createStore(createCatalogue({ en, fr }), 'en');

function Cart({ name, items }: { name: string; items: string[] }) {
  return (
    <p>
      <Say>
        Hello, <strong>{name}</strong>!
      </Say>{' '}
      <Say.Plural
        _={items.length}
        _0="Your cart is empty."
        one="You have 1 item."
        other={<>You have {items.length} items.</>}
      />
    </p>
  );
}

export function App() {
  return (
    <SayProvider store={store}>
      <Cart name="Ada" items={[]} />
    </SayProvider>
  );
}
```

Elements inside a message extract as numbered tags (`Hello, <0>{name}</0>!`), so translators can
reorder them and the original elements, handlers included, are put back at render time.
`store.set('fr')` switches every `<Say>` below the provider. On the server, `getSay()` and a
`withSay` bound with `createWithSay(catalogue)` from `@saykit/react/server` do the same job per
request.

For framework-specific setup, see the [React](./website/content/integrations/react.mdx) and
[Carbon](./website/content/integrations/carbon.mdx) integration docs.

## Examples

| Example                                             | Stack                                    | Read it for                                                      |
| --------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------- |
| [`vanilla`](./examples/vanilla)                     | TypeScript + Vite                        | Locale switching and plural forms                                |
| [`react`](./examples/react)                         | React 19 SPA + Vite                      | Stores, rich-text messages, code-split catalogues                |
| [`nextjs`](./examples/nextjs)                       | Next.js App Router                       | Server Components, `withSay`, locale detection in proxy.ts       |
| [`tanstack-start`](./examples/tanstack-start)       | TanStack Start + Vite                    | Fallback chains (`en-NZ → en-GB → en`), SSR locale negotiation   |
| [`expo`](./examples/expo)                           | Expo / React Native + Metro              | The `whitespace` prop, device locale                             |
| [`carbon`](./examples/carbon)                       | Carbon Discord bot on Cloudflare Workers | Per-locale command registration, `interaction.say` / `guild.say` |
| [`browser-extension`](./examples/browser-extension) | Chrome MV3 + Vite                        | The `webextension` JSON dialect, writing into `_locales/`        |
| [`custom-formatter`](./examples/custom-formatter)   | Node CLI + tsdown                        | Writing your own `Formatter` and `Transformer`                   |
| [Babel](./examples/babel)                           | Node + Babel                             | Running transformed code without a bundler                       |

## Packages

| Package                                             | Description                                                          |
| --------------------------------------------------- | -------------------------------------------------------------------- |
| [`saykit`](./packages/integration)                  | Core runtime: catalogues, views, macros, and `Intl` helpers          |
| [`@saykit/config`](./packages/config)               | Config schema (`defineConfig`) and the `saykit` CLI                  |
| [`@saykit/react`](./packages/integration-react)     | React integration: `<Say>`, `SayProvider`, server helpers            |
| [`@saykit/carbon`](./packages/integration-carbon)   | Carbon Discord-bot integration                                       |
| [`unplugin-saykit`](./packages/plugin-unplugin)     | Universal bundler plugin (Vite, Rollup, Webpack, esbuild, Rspack, …) |
| [`babel-plugin-saykit`](./packages/plugin-babel)    | Babel plugin and Next.js loader for SayKit                           |
| [`@saykit/transform-js`](./packages/transform-js)   | JS/TS macro transformer (used by plugins)                            |
| [`@saykit/transform-jsx`](./packages/transform-jsx) | JSX/TSX macro transformer (used by plugins)                          |
| [`@saykit/format-po`](./packages/format-po)         | Gettext PO formatter                                                 |
| [`@saykit/format-json`](./packages/format-json)     | JSON formatter, with ARB and WebExtension dialects                   |

## Agent skill

Install the [SayKit skill](https://skills.sh) for coding agents. You can review it in [`skills/saykit`](./skills/saykit/SKILL.md):

```sh
npx skills add k0d13/saykit
```

## Development

```sh
pnpm install
pnpm build      # build all packages
pnpm test run   # run the suite once
pnpm coverage   # run with V8 coverage
pnpm check      # type-check all packages
pnpm lint       # oxlint
pnpm format     # oxfmt
```

The repo uses [Turborepo](https://turbo.build/) for task orchestration and [Changesets](https://github.com/changesets/changesets) for versioning and publishing.
