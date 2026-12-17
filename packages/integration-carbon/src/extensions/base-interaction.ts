import { type APIInteraction, BaseInteraction } from '@buape/carbon';
import type { View } from 'saykit';
import { defineSay } from './define-say.js';

declare module '@buape/carbon' {
  // oxlint-disable-next-line no-unused-vars
  interface BaseInteraction<T extends APIInteraction> {
    get say(): View;
  }
}

export function applyBaseInteractionExtension() {
  type Interaction = BaseInteraction<Extract<APIInteraction, { locale: string }>>;
  return defineSay<Interaction>(
    BaseInteraction.prototype,
    (interaction) => interaction.rawData.locale,
  );
}
