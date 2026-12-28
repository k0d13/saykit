# saykit

> Type-safe i18n library with compile-time macro transforms.

[![Coverage](https://codecov.io/gh/k0d13/saykit/graph/badge.svg?flag=integration)](https://codecov.io/gh/k0d13/saykit?flags%5B0%5D=integration)

The core runtime for [SayKit](https://saykit.js.org). It loads compiled translations, matches language preferences and formats messages with `Intl`. You can use it directly in JavaScript and TypeScript or through the [React](https://saykit.js.org/integrations/react) and [Carbon](https://saykit.js.org/integrations/carbon) integrations.

- `createCatalogue` groups the languages your app supports. You can import messages up front or load them on demand.
- `createView` binds compiled messages to one locale. A catalogue creates and caches these views for you.
- `createStore` tracks the active view and notifies subscribers when the language changes.

Write messages with `` say`...` ``, `say.plural`, `say.ordinal` and `say.select`. Use `say.number`, `say.date` and `say.time` to format values in the same locale.

## Install

```sh
pnpm add saykit
```

For tagged templates and other macros, install [`@saykit/config`](https://www.npmjs.com/package/@saykit/config) and a build plugin such as [`unplugin-saykit`](https://www.npmjs.com/package/unplugin-saykit) or [`babel-plugin-saykit`](https://www.npmjs.com/package/babel-plugin-saykit). The [installation guide](https://saykit.js.org/getting-started/installation) covers the full setup for each framework.

Run `pnpm saykit extract` to generate the locale modules imported below. The plugin rewrites the macros into runtime calls when you build.

## Usage

```ts
import { createCatalogue } from 'saykit';
import en from './locales/en.js';
import fr from './locales/fr.js';

const catalogue = createCatalogue({ en, fr });

const say = catalogue.locale('en');
const name = 'Ada';
const count = 3;
const total = 12.5;

say`Hello, ${name}!`;
say.plural(count, { one: '1 item', other: `${count} items` });
say`Total: ${say.number(total, { style: '::currency/EUR' })}`;
say.date(new Date(), { style: 'long' });
```

In a browser, where the locale can change, hold a store instead of a view:

```ts
import { createStore } from 'saykit';

const store = createStore(catalogue, 'en');

store.subscribe((say) => render(say));

await store.set('fr');

store.say`Hello, ${name}!`;
```

Read `store.say` each time you render. A view saved before `store.set('fr')` still formats the previous language. A subscriber runs after a switch, so call your render function once when the app starts.

## Documentation

[Runtime guide](https://saykit.js.org/core-concepts/runtime) · [API reference](https://saykit.js.org/reference/api/saykit) · [Lazy loading](https://saykit.js.org/guides/dynamic-loading)
