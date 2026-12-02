---
'unplugin-saykit': patch
---

Load files synchronously in the Bun runtime plugin, so a module it transforms can still be loaded with `require()`, which Vite does for `saykit.config.ts`
