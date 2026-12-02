---
'unplugin-saykit': patch
---

Make `unplugin-saykit/bun` work under `Bun.plugin` in a runtime preload, compiling catalogues once at startup and transforming source files as they load, as unplugin's adapter only handles `Bun.build`
