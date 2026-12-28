# A task board in React

Switch languages with the network panel open. Vite loads the selected language on demand. Switch back to see the catalogue reuse the view it already has.

## Run from the repository root

```sh
pnpm install
pnpm build
pnpm --filter react-example dev
```

After changing source messages, run `pnpm --filter react-example extract` in a separate terminal.

## Where to look

| API                                                        | Where                              |
| ---------------------------------------------------------- | ---------------------------------- |
| `createCatalogue({ ...thunks })`, no eager catalogues      | `src/i18n.ts`                      |
| `catalogue.load(locale)`, async, cached per locale         | `src/i18n.ts`                      |
| `createStore(catalogue)`, handed straight to `SayProvider` | `src/i18n.ts`, `src/main.tsx`      |
| `useSay()` to read, `store.set()` to switch                | `src/components/locale-picker.tsx` |
| `<Say>` with interpolation                                 | throughout                         |
| `<Say>` with **nested elements** → `<0>` / `<1>` tags      | `board.tsx`, `task-card.tsx`       |
| `<Say.Plural>` including an exact `_0` branch              | `board.tsx`, `task-card.tsx`       |
| `<Say.Ordinal>` nested inside a sentence                   | `board.tsx`                        |
| `<Say.Select>` over a union type                           | `task-card.tsx`                    |
| Two transformers in one bucket (`.ts` + `.tsx`)            | `saykit.config.ts`                 |

## How a translated link keeps its destination

```tsx
<Say>
  Nothing here. <a href="#new">Add a task</a> or drag one across from <strong>To do</strong>.
</Say>
```

extracts as a single entry:

```
Nothing here. <0>Add a task</0> or drag one across from <1>To do</1>.
```

A translator gets one sentence with two numbered placeholders, and can reorder or renest them for
their language. At render time `@saykit/react` parses those tags back out and substitutes the
original React elements: the `href` and any event handlers survive, because the elements were never
serialised in the first place.

## Numeric branches and the `_` prefix

JSX attribute names cannot be numbers, so an exact-match branch such as ICU's `=0` is written `_0`:

```tsx
<Say.Plural
  _={open}
  _0="Everything is done."
  one={<>{open} task still open</>}
  other={<>{open} tasks still open</>}
/>
```

`_` is the value being matched; `_0`, `_1`, … are exact numeric branches; everything else is a CLDR
category. The `_`-prefix is stripped during extraction, so the catalogue holds standard ICU.

## Code-split catalogues

[i18n.ts](./src/i18n.ts) calls `await catalogue.load(initial)` before creating the store. That gives React a translated first render. The [picker](./src/components/locale-picker.tsx) calls `store.set()` on later switches. The store waits for the new messages before it tells React to render again.

Further reading: the [React integration docs](../../website/content/integrations/react.mdx).
