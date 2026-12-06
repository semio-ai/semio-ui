---
"@semio/ui": minor
---

`Modal` and `TabbedModal` take `headerActions`: controls rendered in the title row, just left of the close button. They sit outside the title, so the heading's accessible name stays the title alone, and outside the body, so a control that appears or disappears never resizes the dialog's content. Supplying the slot, as `null` while it is empty, keeps the header at least a button tall from the first render, so a dialog without a title or description does not gain a header, and lose body height, when its first control appears.
