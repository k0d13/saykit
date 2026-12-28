# A conference schedule in TanStack Start

Compare `/en-NZ` with `/en-GB`. A New Zealand visitor sees local wording where available, British wording next, then the original English. The route chooses a locale for each request. SayKit resolves missing translations when it compiles the files.

## Run from the repository root

```sh
pnpm install
pnpm build
pnpm --filter tanstack-start-example dev
```

`/` negotiates a locale from the cookie or `Accept-Language`; `/fr` and `/en-NZ` are explicit. The
route uses TanStack's optional path parameter syntax (`{-$locale}`), so the source locale needs no
prefix.

After changing source messages, run `pnpm --filter tanstack-start-example extract` in a separate terminal.

## Where to look

| Concern                                                   | Where                             |
| --------------------------------------------------------- | --------------------------------- |
| `fallbackLocales`: `en-NZ` to `en-GB` to `en`             | `saykit.config.ts`                |
| `@saykit/format-json` (plain flat catalogues)             | `saykit.config.ts`                |
| Cookie + `Accept-Language` negotiation on the server      | `src/routes/{-$locale}/route.tsx` |
| `catalogue.match(accepted)` to match language preferences | same                              |
| One shared catalogue, a view per request                  | `src/i18n.ts`                     |
| Locale resolved in a **loader**, so SSR emits final copy  | `src/routes/{-$locale}/route.tsx` |
| `useSay()` → `Intl.DateTimeFormat`                        | `src/routes/{-$locale}/index.tsx` |
| `<Say.Plural>`, `<Say.Select>`, `<Say.Ordinal>`           | `src/routes/{-$locale}/index.tsx` |

## Fallback chains

The locale list is `['en', 'en-GB', 'en-NZ', 'fr']` with:

```ts
fallbackLocales: { 'en-NZ': ['en-GB'] }
```

The source locale is always appended, so `en-NZ` resolves `en-NZ → en-GB → en`. In practice that
means `src/locales/en-NZ.json` only carries the strings that genuinely differ from British English;
everything else falls through. British spellings like _programme_ are written once in `en-GB.json`
and inherited by `en-NZ` for free.

Compilation merges the three files into `en-NZ.js`. A render only needs one lookup.

## Why one catalogue is enough

The catalogue has no active locale. Each route loader calls `catalogue.locale(locale)` and returns that view's locale and messages to the layout. Concurrent requests can share the catalogue safely.

## Rendering and hydration

TanStack Start server-renders ordinary React components, so there is no server/client split to
manage: a single `SayProvider` in the layout route covers both the SSR pass and hydration. `<Say>`
always resolves through `useSay()`.

Further reading: [core concepts](../../website/content/core-concepts) and the
[dynamic loading](../../website/content/guides/dynamic-loading.mdx) guide.
