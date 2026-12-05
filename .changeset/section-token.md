---
"@semio/ui": minor
---

`--color-layout-light-section` and `--color-layout-dark-section` are the fill of a section panel, the grouped rows inside a modal or a panel, and `.card-section` paints it. They default to the midpoint of `layout-*-inset` and `layout-*-deep-inset`, which stands apart from `layout-*-base` in both themes. An app that moves `layout-*-base`, or sets sections on another ground, sets the section token beside it so the two stay apart.
