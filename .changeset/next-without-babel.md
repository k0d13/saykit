---
'babel-plugin-saykit': patch
---

Rewrite macros in Next.js with a loader that `withSayKit` adds, so apps no longer need a `.babelrc` and compile with SWC again. An existing `.babelrc` keeps working, and `@babel/core` is now an optional peer dependency
