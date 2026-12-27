---
'@saykit/format-po': patch
---

Read `.po` files about 100 times faster on large catalogues, with a built-in parser in place of `pofile`. Flags written `#, c-format, fuzzy` are now all recognised, and `#|` previous text no longer ends up in the message before it
