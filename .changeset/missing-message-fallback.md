---
'saykit': patch
'@saykit/config': patch
'@saykit/react': patch
'@saykit/transform-js': patch
'@saykit/transform-jsx': patch
'unplugin-saykit': patch
---

Never throw for a message missing from the catalogue: in development its source text is shown until it is extracted, and in production its id is written with a warning
