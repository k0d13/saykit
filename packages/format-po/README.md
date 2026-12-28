# @saykit/format-po

> Gettext PO file formatter for [SayKit](https://saykit.js.org).

[![Coverage](https://codecov.io/gh/k0d13/saykit/graph/badge.svg?flag=format-po)](https://codecov.io/gh/k0d13/saykit?flags%5B0%5D=format-po)

Reads and writes Gettext PO catalogues. Each entry keeps the original message, its translation, translator comments and source references together. Plurals and selections use ICU MessageFormat inside `msgid` and `msgstr`.

## Install

```sh
pnpm add -D @saykit/config @saykit/format-po
```

## Usage

```ts title="saykit.config.ts"
import po from '@saykit/format-po';

// inside a bucket:
formatter: po(),
```

Copy an entry from the source catalogue into `fr.po`. Keep `msgid`, context and any `#. id:` comment intact. Translate `msgstr` and keep the placeholder name.

```po
msgid "Hello, {name}!"
msgstr "Bonjour, {name} !"
```

A `fuzzy` flag tells the compiler to use the fallback until someone reviews the translation and removes the flag.

### Options

- `includeReferences` (default `true`): include `#: file:line` source references.
- `includeLineNumbers` (default `true`): include line numbers in those references.
- `flags` (default `[]`): `#,` flags written on every message entry, such as `icu-message-format` for Weblate. Flags already on an entry in the existing file are kept.

## Documentation

See [saykit.js.org/core-concepts/formats](https://saykit.js.org/core-concepts/formats).
