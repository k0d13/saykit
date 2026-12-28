# Deploy summaries from YAML and email templates

The [formatter](./yaml-formatter.ts) reads and writes YAML catalogues. The [transformer](./email-transformer.ts) finds messages in `.email` templates and turns each template into a module the CLI can import. You can use either piece independently.

## Run from the repository root

```sh
pnpm install
pnpm build
pnpm --filter custom-formatter-example extract
pnpm --filter custom-formatter-example build
pnpm --filter custom-formatter-example start

LANG=fr_FR.UTF-8 pnpm --filter custom-formatter-example start   # in French
```

## Where to look

| Concern                                                    | Where                  |
| ---------------------------------------------------------- | ---------------------- |
| A custom `Formatter` (`extension` / `parse` / `stringify`) | `yaml-formatter.ts`    |
| `existingContent`: not clobbering human edits              | `yaml-formatter.ts`    |
| `messageKey`: keying messages the way the runtime expects  | both files             |
| A custom `Transformer` (`match` / `extract` / `transform`) | `email-transformer.ts` |
| Compiling a **non-JS** file into a module                  | `email-transformer.ts` |
| Ambient types for the generated module                     | `src/templates.d.ts`   |
| Locale from `LC_ALL` / `LC_MESSAGES` / `LANG`              | `src/i18n.ts`          |

## Writing a formatter

```ts
interface Formatter {
  extension: `.${string}`;
  parse(content: string): Message[];
  stringify(messages: Message[], context: { locale: string; existingContent?: string }): string;
}
```

That is the whole contract. `Formatter` is a Zod schema in
[`@saykit/config`](../../packages/config/src/config/schema.ts), so a mistake in the shape is reported when
the config loads rather than halfway through an extraction run.

Two details are easy to get wrong, and this example is written to show both:

**Key messages with `messageKey`, not with the source text.** The transformer compiles the same
id into `say.call({ id })` at the call site, and that is what the runtime looks up. Keying on the
raw text instead produces a catalogue the runtime silently cannot read, and collides for two
messages with the same text but different `context`.

**Preserve metadata when rewriting a file.** The YAML formatter reads `existingContent` to keep top-level fields. It reuses an existing translation only when the incoming message has none. Extraction itself leaves other languages' existing files alone.

## Writing a transformer

```ts
interface Transformer {
  match(id: string): boolean;
  extract(code: string, id: string): Message[];
  transform(code: string, id: string): string | { code: string; map?: SourceMap };
}
```

`@saykit/transform-js` rewrites macros _inside_ JavaScript. Nothing requires that. The `.email`
transformer here owns a plain-text template format:

```
# Sent to the on-call engineer once a deploy finishes.
{actor} deployed {sha} to {environment}. {changed} files changed, {duration} elapsed.
```

`extract` lifts the body into a `Message` (with the `#` lines as translator comments), and
`transform` returns JavaScript:

```js
export default function render(say, values = {}) {
  const args = Object.fromEntries(
    Object.entries(values).map(([name, value]) => ['_' + name, value]),
  );
  return say.call({ id: 'a1b2c3', ...args });
}
```

The id above is illustrative. The transformer uses `messageKey` to generate the real one. Callers pass `{ actor: 'Ada' }` and the generated function supplies `_actor`, the key the compiler uses for `{actor}`.

The bundler imports the generated module. [templates.d.ts](./src/templates.d.ts) tells TypeScript what that import returns. Passing a view to `render` lets the same template work with any loaded locale.

## Transformers compose

```ts
transformer: [js(), email()],
```

A bucket accepts an array. Each transformer declares what it owns via `match`, and a file is only
handed to the ones that claim it: `js()` takes `.ts`, `email()` takes `.email`. Extraction unions
their results; transformation pipes the file through each matching one in order.

## Importing them

`saykit.config.ts` picks both up relatively, straight off disk:

```ts
import email from './email-transformer.ts';
import yaml from './yaml-formatter.ts';
```

Note the `.ts`: the config is handed to the runtime as it sits, so specifiers are resolved by Node
and nothing rewrites the extension for you. That needs Node 22.18+ (or Bun, Deno, or `tsx`) to read
TypeScript. Bare specifiers work too, so a formatter you intend to reuse across projects can just as
well be a published package.

Further reading: the [custom formatter](../../website/content/guides/custom-formatter.mdx) and
[custom transformer](../../website/content/guides/custom-transformer.mdx) guides.
