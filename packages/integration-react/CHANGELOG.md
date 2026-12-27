# @saykit/react

## 0.14.1

No changes in this release.

## 0.14.0

### Patch Changes

- 04c2021: Render `<Say>` in about half the time, and follow the store once per `<SayProvider>` rather than once per message
- 98d3f4b: Never throw for a message missing from the catalogue: in development its source text is shown until it is extracted, and in production its id is written with a warning
- 2c3175f: Leave the `<Say.Plural>` and other macro errors out of production bundles
- 98d3f4b: Keep the elements inside `<Say>` mounted across renders, so an input no longer loses its text and focus when its parent renders
- 2c3175f: Build only a view in a `<SayProvider>` given a locale and its messages, so an app without a store no longer ships one

## 0.13.3

### Patch Changes

- 86bdf4a: Stop `<Say>` hanging on a `<` that does not start a tag
- 86bdf4a: Never create elements from values or translated text in `<Say>`, only from the elements written in the source. HTML typed into a translation now shows as text

## 0.13.2

No changes in this release.

## 0.13.1

No changes in this release.

## 0.13.0

No changes in this release.

## 0.12.0

### Minor Changes

- 26ac4d5: Compile catalogues to data modules with `saykit compile`, and drop the runtime message parser

## 0.11.1

### Patch Changes

- 6318cdd: Add a `bidiIsolation` option to `createCatalogue` and `createView`, so `'none'` can keep substituted values such as Discord mentions free of bidi isolation marks, and carry a view's options across the React server/client boundary

## 0.11.0

### Minor Changes

- b873167: Replace `<SayScope>` with `createWithSay` and `setSay` on the server, so a route segment establishes its own view instead of inheriting one from a parent that may not have rendered yet

### Patch Changes

- b6ac149: Format a lone `say.date`, `say.number`, `say.time` or `<Say.Date />` directly instead of extracting it, since it carries nothing a translator can change

## 0.10.0

### Minor Changes

- 588f32e: Follow a store from `SayProvider`, and replace the server helpers with `<SayScope>` and `getSay`
- e1509d9: Replace the `Say` class with a catalogue that owns the locales and immutable per-locale views that format

### Patch Changes

- 55719ed: Add `createStore`, which holds the current view and switches locale, and replace the catalogue's `loader` with a thunk per locale

## 0.9.1

## 0.9.0

### Patch Changes

- 70e4957: Ship smaller builds, keeping doc comments in the type declarations rather than the code

## 0.8.0

### Minor Changes

- 08900e6: Escape ICU's reserved characters in literal text, and write a plural or ordinal selector interpolated into its own branch as `#`

## 0.7.0

### Minor Changes

- 400a3f2: Add say.number, say.date, and say.time macros, and a plural offset

## 0.6.1

### Patch Changes

- 1a0b9d6: Accept named placeholders as `Say` children

## 0.6.0

### Minor Changes

- 90296f6: Compile message values behind an underscore so a value named `id` no longer displaces the message id
- 30917de: Add `say-tag` to name JSX placeholders, extract childless elements as self-closing tags, and compile message values behind an underscore so no name is reserved

### Patch Changes

- 6948695: Rebuild the `SayProvider` instance when the locale or messages change so locale switches reach descendants

## 0.5.0

## 0.2.1

### Patch Changes

- ec1c06d: Ship the default entry as `dist/index.mjs` rather than `dist/index.client.mjs`.

## 0.2.0

### Minor Changes

- 44f6f29: Add a `whitespace` prop to `<Say>` for controlling whitespace-only text nodes in the rendered output.

  When multiple elements sit inside a `<Say>` (e.g. two `<Text>` children), the literal whitespace between them is preserved in the compiled output as a bare string node. This is fine on the web, but stricter environments like React Native error when a string is rendered outside of a text component.

  Set `whitespace={false}` to drop whitespace-only text nodes from the rendered result:

  ```tsx
  <View>
    <Say whitespace={false}>
      <Text>Hello</Text>
      <Text>World</Text>
    </Say>
  </View>
  ```

  The default remains `true`, preserving existing (web-compatible) behaviour.

### Patch Changes

- saykit@0.2.0

## 0.1.0

### Minor Changes

- ba51e2f: First numbered release

### Patch Changes

- 7f680cd: Initial release
- d7101cb: Split babel transformers into separate transform-js and transform-jsx packages
- Updated dependencies [ba51e2f]
- Updated dependencies [7f680cd]
  - saykit@0.1.0
