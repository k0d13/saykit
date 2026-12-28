# @saykit/transform-jsx

> JSX and TSX transformer for [SayKit](https://saykit.js.org).

[![Coverage](https://codecov.io/gh/k0d13/saykit/graph/badge.svg?flag=transform-jsx)](https://codecov.io/gh/k0d13/saykit?flags%5B0%5D=transform-jsx)

Extracts and rewrites the `<Say>` macro (and its `<Say.Plural>`, `<Say.Ordinal>`, `<Say.Select>` sub-components) in `.jsx` and `.tsx` files. It also handles tagged templates and `say` helpers in these files. Use it inside a `saykit.config.ts` bucket alongside [`@saykit/transform-js`](https://github.com/k0d13/saykit/tree/main/packages/transform-js).

## Install

```sh
pnpm add -D @saykit/config @saykit/transform-js @saykit/transform-jsx
```

## Usage

```ts title="saykit.config.ts"
import js from '@saykit/transform-js';
import jsx from '@saykit/transform-jsx';

// inside a bucket:
include: ['src/**/*.{js,jsx,ts,tsx}'],
transformer: [js(), jsx()],
```

## Documentation

See [saykit.js.org](https://saykit.js.org).
