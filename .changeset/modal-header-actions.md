---
"@semio/ui": minor
---

`Modal` and `TabbedModal` take `headerActions`: controls rendered in the title row, just left of the close button. They sit outside the title, so the heading's accessible name stays the title alone, and outside the body, so a control that appears or disappears never resizes the dialog's content.
