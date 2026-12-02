import saykit from '../bun.js';

// Registers the runtime plugin on import, so it can be named straight in `preload`
Bun.plugin(saykit());
