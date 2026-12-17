import { Guild } from '@buape/carbon';
import type { View } from 'saykit';
import { defineSay } from './define-say.js';

declare module '@buape/carbon' {
  interface Guild {
    get say(): View;
  }
}

export function applyGuildExtension() {
  return defineSay<Guild>(Guild.prototype, (guild) => guild.rawData.preferred_locale);
}
