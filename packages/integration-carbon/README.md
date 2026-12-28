# @saykit/carbon

> [Carbon](https://carbon.buape.com) Discord bot integration for [SayKit](https://saykit.js.org).

[![Coverage](https://codecov.io/gh/k0d13/saykit/graph/badge.svg?flag=integration-carbon)](https://codecov.io/gh/k0d13/saykit?flags%5B0%5D=integration-carbon)

Registers a shared catalogue with your Carbon client, helps command and component classes expose translated metadata, and adds locale-aware `interaction.say` and `guild.say` properties.

## Install

```sh
pnpm add @saykit/carbon saykit @buape/carbon
```

## Set up the catalogue

Compile the catalogues before registering commands. A command needs a view for every locale, so load all of them first.

```ts title="src/i18n.ts"
import { createWithSay } from '@saykit/carbon';
import { createCatalogue } from 'saykit';
import en from './locales/en-US.js';
import fr from './locales/fr.js';

export const catalogue = createCatalogue({ 'en-US': en, fr });
export const withSay = createWithSay(catalogue);
```

## Register a command

```ts
import { Client, Command, type CommandInteraction } from '@buape/carbon';
import { SayPlugin } from '@saykit/carbon';
import { catalogue, withSay } from './i18n.js';

class PingCommand extends withSay(Command) {
  constructor() {
    super((say) => ({
      name: say`ping`,
      description: say`Ping the bot!`,
    }));
  }

  async run(interaction: CommandInteraction) {
    await interaction.reply({ content: interaction.say`Pong!` });
  }
}

const client = new Client({/* options */}, { commands: [new PingCommand()] }, [
  new SayPlugin(catalogue),
]);
```

## Documentation

[Carbon integration guide](https://saykit.js.org/integrations/carbon) at [saykit.js.org](https://saykit.js.org).
