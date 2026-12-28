# Run SayKit with Babel and Node

The build has two jobs. `saykit compile` generates JavaScript from the PO files. Babel rewrites the macros and copies the compiled messages into `dist` so Node can import them directly.

## Run from the repository root

```sh
pnpm install
pnpm build
pnpm --filter babel-example start
```

```text
[en]
Welcome to the library
3 books on loan
Your card expires soon

[fr]
Bienvenue à la bibliothèque
3 livres empruntés
Your card expires soon
```

The last line is untranslated in `fr.po`, so it resolves through the fallback chain to the
English source string, merged in at compile time rather than looked up at runtime.

## What to look at

| Thing                                                  | Where               |
| ------------------------------------------------------ | ------------------- |
| `plugins: ['saykit']`, no options and nothing else     | `babel.config.js`   |
| `import en from './locales/en.js'`, an ordinary import | `src/main.ts`       |
| Each message compiled to data, with its ICU above it   | `src/locales/fr.js` |

Open `dist/main.js` after a build: no `.po` file, no PO parser, no message parser and no
SayKit extractor, just `say.call()` invocations against the imported locale modules.

Open `src/locales/fr.js` to see what those modules hold: each message as plain data, with
every number and date format already resolved to its `Intl` options. See the
[Babel integration docs](../../website/content/integrations/babel.mdx).
