import { Plugin } from '@buape/carbon';
import type { Catalogue } from 'saykit';
import { kSay } from './constants.js';
import { applyBaseInteractionExtension } from './extensions/base-interaction.js';
import { applyGuildExtension } from './extensions/guild.js';

/**
 * A Carbon plugin providing a singleton {@link Catalogue}.
 *
 * `SayPlugin` registers the catalogue globally and extends interactions and guilds,
 * so handlers can reach a view for their own locale.
 *
 * @example
 * ```ts
 * const catalogue = createCatalogue({ ... });
 * const client = new Client({ ... }, { ... }, [new SayPlugin(catalogue)]);
 * ```
 */
export class SayPlugin extends Plugin {
  id = 'saykit';

  constructor(catalogue: Catalogue) {
    super();
    Reflect.set(globalThis, kSay, catalogue);
    applyBaseInteractionExtension();
    applyGuildExtension();
  }
}
