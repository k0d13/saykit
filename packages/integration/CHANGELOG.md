# saykit

## 0.14.1

No changes in this release.

## 0.14.0

### Minor Changes

- 04c2021: Create views without copying their messages in production, so a large catalogue no longer holds up the first render. Development still copies and freezes them

### Patch Changes

- 04c2021: Compile an inline message such as `say.number(x)` once, rather than on every call
- 98d3f4b: Never throw for a message missing from the catalogue: in development its source text is shown until it is extracted, and in production its id is written with a warning
- 2c3175f: Add a production build, which Vite, webpack and Next.js pick by themselves, without the checks, macro errors and inspect labels that only help in development
- 04c2021: Format plurals up to six times faster, by remembering the category and text of whole numbers below 1024
- 2c3175f: Cut the size of the runtime by about a third, by formatting messages directly rather than compiling each into functions first

## 0.13.3

### Patch Changes

- ee00fa6: Shrink the runtime, and format inline messages several times faster
- 86bdf4a: Restore `scope.use` correctly when restores run out of order

## 0.13.2

No changes in this release.

## 0.13.1

No changes in this release.

## 0.13.0

### Minor Changes

- ba8a0a3: Make `catalogue.match` case-insensitive and script-aware: guesses are canonicalised, then matched exactly, by language and script (`zh-HK` finds `zh-TW`), then by whole language subtag, so `fi` no longer matches `fil`

## 0.12.0

### Minor Changes

- 26ac4d5: Compile catalogues to data modules with `saykit compile`, and drop the runtime message parser

## 0.11.1

### Patch Changes

- 6318cdd: Add a `bidiIsolation` option to `createCatalogue` and `createView`, so `'none'` can keep substituted values such as Discord mentions free of bidi isolation marks, and carry a view's options across the React server/client boundary

## 0.11.0

### Patch Changes

- 1092130: Remove Catalogue.Options, createCatalogue takes Record<Locale, Catalogue.Source> directly
- b6ac149: Format a lone `say.date`, `say.number`, `say.time` or `<Say.Date />` directly instead of extracting it, since it carries nothing a translator can change

## 0.10.0

### Minor Changes

- 55719ed: Add `createStore`, which holds the current view and switches locale, and replace the catalogue's `loader` with a thunk per locale
- e1509d9: Replace the `Say` class with a catalogue that owns the locales and immutable per-locale views that format
- 7de7816: Add `createScope`, which resolves the view the work running right now is saying things in, over an `AsyncLocalStorage` on a server or one variable in a browser
- 5bd6473: Take a record of messages keyed by locale in `createCatalogue`, dropping `locales` and `defaultLocale`: the keys are the locales and the first is the fallback `match` resolves to

## 0.9.1

## 0.9.0

### Minor Changes

- e876c1e: Accept ICU skeletons as an argument style, so `{d, date, ::yyyyMMdd}` and `{n, number, ::currency/EUR}` format

### Patch Changes

- 70e4957: Ship smaller builds, keeping doc comments in the type declarations rather than the code

## 0.8.0

### Minor Changes

- 08900e6: Escape ICU's reserved characters in literal text, and write a plural or ordinal selector interpolated into its own branch as `#`

## 0.7.0

### Minor Changes

- 400a3f2: Add say.number, say.date, and say.time macros, and a plural offset

## 0.6.1

## 0.6.0

### Minor Changes

- 90296f6: Compile message values behind an underscore so a value named `id` no longer displaces the message id
- 90296f6: Name a placeholder by interpolating a single-key object, `${{ cartTotal: getTotal() }}`

## 0.5.0

## 0.2.1

## 0.2.0

## 0.1.0

### Minor Changes

- ba51e2f: First numbered release

### Patch Changes

- 7f680cd: Initial release
