# A Discord book club bot with Carbon

Discord needs every translation of a command name when you register it. When someone runs that command, the bot needs just one language for the reply. Compare the command constructor with the handler in [pick.ts](./src/commands/pick.ts).

## Run from the repository root

```sh
cp examples/carbon/.dev.vars.example examples/carbon/.dev.vars   # fill in your bot's credentials
pnpm install
pnpm build
pnpm --filter carbon-example dev       # wrangler dev
```

The build goes through `tsdown` with `unplugin-saykit/rolldown` (see `tsdown.config.ts`), the same
plugin as the Vite examples, just a different adapter entry.

> Only typechecking and the build are verified in this repo; actually talking to Discord needs a
> registered application and a public URL.

After changing source messages, run `pnpm --filter carbon-example extract` in a separate terminal.

## Where to look

| Concern                                                     | Where                         |
| ----------------------------------------------------------- | ----------------------------- |
| `SayPlugin`, installs `interaction.say` / `guild.say`       | `src/index.ts`                |
| `createWithSay(catalogue)`, bound once beside the catalogue | `src/i18n.ts`                 |
| `withSay(Command)`: `(properties)`, run once per locale     | `src/commands/pick.ts`        |
| `withSay(CommandWithSubcommands)` + localised options       | `src/commands/leaderboard.ts` |
| `withSay(Button)` / `withSay(Modal)`: `(properties)` only   | `pick.ts`, `join.ts`          |
| `interaction.say`: the invoking user's locale               | everywhere                    |
| `guild.say`: the **server's** `preferred_locale`            | `src/commands/announce.ts`    |
| `say.plural` / `say.ordinal` / `say.select` outside React   | `leaderboard.ts`              |

## When to pass a function to `withSay`

```ts
class PickCommand extends withSay(Command) {
  constructor() {
    super((say) => ({ name: say`pick`, description: say`…` }));
  }
}

class RemindMeButton extends withSay(Button) {
  constructor(say: View) {
    super({ label: say`Remind me the day before` });
  }
}
```

For a **command**, `properties` is a function and it is called once for every configured locale,
receiving that locale's view.
The results are folded into Discord's `name_localizations` and `description_localizations`, so a
French user sees `/choix` and a German user sees `/auswahl`: one registration, every language.

For a **component or modal**, there is nothing pre-registered with Discord: the object is built at
the moment someone is looking at it. So the overload takes plain properties, already resolved
against whichever view you passed in, usually `interaction.say`.

## `interaction.say` vs `guild.say`

`interaction.say` is the view for `interaction.rawData.locale`, the language of the one
person who ran the command. That is right for ephemeral replies and modals.

`guild.say` is the view for the guild's `preferred_locale`. Use it when the message is for the
whole channel: `/announce` posts in the server's language because it would be strange for a public
notice to appear in Japanese only because the person who triggered it reads Japanese.

Both views are immutable. Formatting an announcement in the server’s language leaves the user’s reply unchanged.

## Locale codes

`saykit.config.ts` uses Discord's own codes (`en-US`, `fr`, `de`, `ja`) rather than bare language
tags. Discord sends those exact strings, so `catalogue.match` lands an exact hit instead of falling back
to a broader language match.

`src/i18n.ts` writes `en-US` first, so it is the catalogue's default locale. That is not for
rendering: it decides which locale becomes the _default_ name and description when the command
definitions are built, with the others attached as localisations.

Further reading: the [Carbon integration docs](../../website/content/integrations/carbon.mdx).
