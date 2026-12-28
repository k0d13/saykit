# A reading time extension for Chrome

Chrome reads the extension name from `_locales`. The popup uses SayKit to format reading times. Both use the translations in the same `messages.json` files.

## Run from the repository root

```sh
pnpm install
pnpm build
pnpm --filter browser-extension-example build
```

Then load `examples/browser-extension` as an unpacked extension in `chrome://extensions` with
Developer Mode on. `pnpm --filter browser-extension-example dev` rebuilds on change.

> Only typechecking and the build are verified in this repo; loading it in Chrome is manual.

After changing source messages, run `pnpm --filter browser-extension-example extract` in a separate terminal.

## Where to look

| Concern                                                         | Where              |
| --------------------------------------------------------------- | ------------------ |
| `json({ dialect: 'webextension' })`                             | `saykit.config.ts` |
| `{locale}` used as a **directory**, not a filename              | `saykit.config.ts` |
| Bucket-declared `messages` for the keys the manifest references | `saykit.config.ts` |
| `chrome.i18n.getUILanguage()` + `catalogue.match`               | `src/popup.ts`     |
| Keeping the catalogue out of the content script                 | `src/content.ts`   |

## Writing straight into `_locales/`

Chrome requires `_locales/<locale>/messages.json`. A bucket's `output` is a template, and `{locale}`
can sit anywhere in the path, including in a directory segment:

```ts
output: '_locales/{locale}/messages.{extension}',
formatter: json({ dialect: 'webextension' }),
```

`saykit extract` then produces exactly the file Chrome expects:

```json
{
  "extensionName": {
    "message": "Reading Time",
    "description": "The extension's name, shown in the Chrome Web Store and toolbar."
  }
}
```

Translator comments land in `description`, which is the field the Chrome Web Store's translation
tooling shows to translators. Context and source references have no standard slot in that format, so
they round-trip through `x-saykit-context` and `x-saykit-references`, extension fields Chrome
ignores.

## Hashed keys vs. manifest keys

By default SayKit keys a message by a hash of its text and context. That is fine for the runtime,
which looks messages up by the same hash, but it is no good for `manifest.json`, where you must
write the key by hand:

```json
{ "name": "__MSG_extensionName__" }
```

This bucket scans the TypeScript files in `src`, so it won't find strings in `manifest.json`. Declare them on the bucket, using each manifest key as the message id.

```ts
messages: {
  extensionName: {
    message: 'Reading Time',
    comments: ["The extension's name, shown in the Chrome Web Store and toolbar."],
  },
},
```

Declare any string that a non-JavaScript artefact owns, such as a manifest, a store listing or an
email subject, and let everything with a real call site stay hashed.

## Two i18n systems, one catalogue

Chrome reads the manifest strings from `messages.json`. The popup imports the compiled `messages.js` beside it so SayKit can handle ICU plurals. Chrome's `getMessage()` cannot evaluate those expressions.

Further reading: [message formats](../../website/content/core-concepts/formats.mdx).
