# A coffee shop with the Next.js App Router

Follow a product from its server-rendered description to the client-side basket button. Both use `<Say>`. The route layout gives them the same locale and compiled messages.

## Run from the repository root

```sh
pnpm install
pnpm build
pnpm --filter nextjs-example dev
```

Visit `/` for English (served by rewrite), `/fr`, or `/pl`. The chosen locale is persisted in the
`x-preferred-locale` cookie, so a later visit to `/` redirects accordingly.

After changing source messages, run `pnpm --filter nextjs-example extract` in a separate terminal.

## Where to look

| Concern                                                    | Where                                    |
| ---------------------------------------------------------- | ---------------------------------------- |
| `withSay`, establishing the view for a route segment       | `layout.tsx`, `page.tsx`                 |
| `getSay()` inside a plain server component                 | `src/app/[locale]/product-card.tsx`      |
| `SayProvider` at the root, taking its props from the scope | `src/app/[locale]/layout.tsx`            |
| `<Say>` in a **client** component                          | `add-to-cart.tsx`, `locale-switcher.tsx` |
| `generateStaticParams` maps over `catalogue.locales`       | `src/app/[locale]/layout.tsx`            |
| Locale detection: path → cookie → `Accept-Language`        | `src/proxy.ts`                           |
| SayKit wiring                                              | `next.config.mjs`                        |

## The server/client split

`@saykit/react` publishes its `.` entry twice and lets the bundler pick:

- In a **server** environment the `react-server` export condition resolves to a build where `<Say>`
  reads from `getSay()`, the view `withSay` put in React's request cache.
- In a **client** environment it resolves to the `"use client"` build, where `<Say>` reads from
  `useSay()`, the nearest `SayProvider`.

The component you write is identical in both cases:

```tsx
<Say>
  Roasted by <strong>{product.roaster}</strong>
</Say>
```

The provider reads the current view on the server and passes its locale and compiled messages to the client. Since those messages are data, React can serialise them.

## Why keep the locale list separate?

The [proxy](./src/proxy.ts) and the language picker both need the locale codes in [config.ts](./src/config.ts). Importing [i18n.ts](./src/i18n.ts) in the picker would also pull in a server-only module.

## Build setup

`withSayKit` in `next.config.mjs` is all of it:

```js
import { withSayKit } from 'babel-plugin-saykit/next';
export default withSayKit({});
```

It adds a loader that rewrites the macros before SWC compiles each file, under both Turbopack and
webpack, so there is no `.babelrc`.

`import en from './locales/en.js'` is an ordinary import of a module compiled from `en.po`.
`withSayKit` compiles every locale before Next builds anything, and under `next dev` recompiles
whenever a catalogue changes.

Further reading: the [Next.js integration docs](../../website/content/integrations/nextjs.mdx) and the
[React integration docs](../../website/content/integrations/react.mdx).
