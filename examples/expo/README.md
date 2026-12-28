# A habit tracker in Expo

The app starts in a language matched to the device. Open [habit-card.tsx](./src/habit-card.tsx) to see how `whitespace={false}` keeps stray spaces out of a React Native layout.

## Run from the repository root

```sh
pnpm install
pnpm build
pnpm --filter expo-example dev      # then press i, a, or w
```

> Only typechecking is verified in this repo; a native build needs Xcode or the Android SDK.

After changing source messages, run `pnpm --filter expo-example extract` in a separate terminal.

## Where to look

| Concern                                                   | Where                           |
| --------------------------------------------------------- | ------------------------------- |
| `<Say whitespace={false}>` for React Native               | `src/habit-card.tsx`            |
| Device locale via `expo-localization` + `catalogue.match` | `src/i18n.ts`                   |
| Babel macro transform                                     | `babel.config.js`               |
| `@saykit/format-json`: plain flat catalogues              | `saykit.config.ts`              |
| `<Say.Plural>` with a `_0` branch, `<Say.Select>`         | `App.tsx`, `src/habit-card.tsx` |
| Multi-line JSX copy collapsing to one catalogue entry     | `App.tsx`                       |

## The `whitespace` prop

When a message contains elements, SayKit renders it by parsing `<0>…</0>` tags back into React
elements and interleaving the surrounding text. On the web a stray `" of "` between two elements is
just a text node. In React Native, a bare string that is not inside a `<Text>` throws:

> Text strings must be rendered within a `<Text>` component.

So for messages whose placeholders sit adjacent to each other, pass `whitespace={false}` and the
renderer drops whitespace-only segments:

```tsx
<Say whitespace={false}>
  <Text style={styles.strong}>{habit.thisWeek}</Text> of{' '}
  <Text style={styles.strong}>{habit.target}</Text> this week
</Say>
```

It defaults to `true`, which is what you want on the web. Only reach for `false` where the layout
would otherwise produce loose strings between elements.

## Why Babel

Metro is not a Vite/Rollup-family bundler, so `unplugin-saykit` does not apply. Metro compiles every
module through Babel, and `babel-plugin-saykit` hooks in there instead to rewrite the macros.

```js
module.exports = function babelConfig(api) {
  api.cache(true);
  return { presets: ['babel-preset-expo'], plugins: ['saykit'] };
};
```

`import en from './locales/en.js'` is an ordinary import of a module compiled from `en.json`.
`withSayKit` in `metro.config.js` compiles every locale when Metro starts, and under `expo start`
recompiles whenever a catalogue changes. Each locale is a real file, so editing `en.json` rewrites
every locale that falls back to it and Metro reloads them as it would any other module.

```js
const { getDefaultConfig } = require('expo/metro-config');
const { withSayKit } = require('babel-plugin-saykit/metro');
module.exports = withSayKit(getDefaultConfig(__dirname));
```

Note `api.cache(true)`: without it Babel re-evaluates the config per file, and the plugin's config
lookup gets repeated for no benefit.

## Locale switching

[i18n.ts](./src/i18n.ts) matches the device's language list against English, French and Japanese. The app bundles all three compiled modules, so tapping a language calls `store.set` and updates the provider even when the device is offline.

Further reading: the [React integration docs](../../website/content/integrations/react.mdx) and the
[Babel integration docs](../../website/content/integrations/babel.mdx).
