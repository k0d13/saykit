# A library loans page in TypeScript

Change the language and watch the due dates, fines and loan counts update. Start in [main.ts](./src/main.ts) to see how a DOM app replaces its current view and renders again.

## Run from the repository root

```sh
pnpm install
pnpm build
pnpm --filter vanilla-example dev
```

## Changing the copy

Edit a message in `src/main.ts`, then re-extract:

```sh
pnpm --filter vanilla-example extract
```

Check `src/locales/en.po` for the new entry. Existing translations stay untouched, so copy the entry to `fr.po` and translate its `msgstr`. Until then, French readers see the English text for that entry.

## How the build fits together

The [Vite plugin](./vite.config.ts) compiles PO files to JavaScript when Vite starts. It also rewrites each tagged template into a `say.call(...)` lookup. The browser imports the generated modules directly.

## Where to look

| API                                                           | Where                                 |
| ------------------------------------------------------------- | ------------------------------------- |
| `createCatalogue({ ...messages })`                            | `src/i18n.ts`                         |
| `catalogue.match(navigator.languages)`, locale detection      | `src/main.ts`                         |
| `catalogue.locale(code)`, runtime locale switching            | `src/main.ts` (the language picker)   |
| `` say`…` `` with interpolation                               | `src/main.ts`                         |
| `say({ context })` to disambiguate identical source text      | `src/main.ts` (`My loans`)            |
| `say.plural` with CLDR categories **and** an exact `0` case   | `renderSummary`                       |
| `say.ordinal`, nested _inside_ a `` say`…` `` template        | `renderSummary`                       |
| `say.select` over a union type                                | `statusLabel`                         |
| `// Translators:` comments carried into the catalogue         | `dueLabel`, `renderSummary`           |
| `say.locale` fed to `Intl.NumberFormat` / `Intl.DisplayNames` | `renderSummary`, `renderLocalePicker` |

Compare the plural branches in `pl.po` and `ja.po`. Polish uses `one`, `few`, `many` and `other`. Japanese only needs `other` for cardinal plurals.

Further reading: [core concepts](../../website/content/core-concepts) and the
[Vite integration docs](../../website/content/integrations).
