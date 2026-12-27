# @saykit/format-po

## 0.14.1

No changes in this release.

## 0.14.0

### Patch Changes

- 04c2021: Read `.po` files about 100 times faster on large catalogues, with a built-in parser in place of `pofile`. Flags written `#, c-format, fuzzy` are now all recognised, and `#|` previous text no longer ends up in the message before it

## 0.13.3

### Patch Changes

- 86bdf4a: Stop a translator comment starting `id:` replacing the message id in PO catalogues
- 86bdf4a: Stop the PO formatter reordering the array it is given

## 0.13.2

No changes in this release.

## 0.13.1

No changes in this release.

## 0.13.0

### Minor Changes

- 9711908: Read PO flags on parse and carry them on `Message`, so ones a translation tool writes, like `fuzzy`, survive when SayKit rewrites a catalogue, and treat a `fuzzy` translation as untranslated on compile, falling back as gettext does
- 9711908: Add a `flags` option that writes `#,` flags on every message entry but not the header, such as `icu-message-format` for Weblate

## 0.12.0

No changes in this release.

## 0.11.1

## 0.11.0

## 0.10.0

## 0.9.1

## 0.9.0

### Patch Changes

- 70e4957: Ship smaller builds, keeping doc comments in the type declarations rather than the code

## 0.8.0

## 0.7.0

## 0.6.1

## 0.6.0

## 0.5.0

### Minor Changes

- 0a68c79: Add `includeReferences` and `includeLineNumbers` to the JSON formatter, and export the PO formatter's `FormatterOptions` type

## 0.4.1

## 0.4.0

## 0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [84550a2]
- Updated dependencies [60a8deb]
- Updated dependencies [44f6f29]
  - @saykit/config@0.2.0

## 0.1.0

### Minor Changes

- ba51e2f: First numbered release

### Patch Changes

- 923fc09: Add formatter options for PO references and make line numbers opt-in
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
