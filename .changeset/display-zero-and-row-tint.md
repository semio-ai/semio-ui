---
"@semio/ui": minor
---

`formatDisplayValue` shows a value that rounds to zero without a sign: a tiny negative left by a drag displays as "0.00", not "-0.00". Only the text changes; the value keeps its precision.

`TreeRow` marks the element that paints its background tint with `data-row-tint`, so tests and consumers read a row's tint without depending on its markup structure.
