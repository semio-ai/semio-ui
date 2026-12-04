---
"@semio/ui": patch
---

An icon-only `ActionMenu` trigger names itself with the library `Tooltip` on hover instead of the browser's native `title` tooltip. The trigger no longer sets a `title` attribute, so the browser shows no second, unstyled tooltip; its accessible name still comes from the menu label through `aria-label`. The tooltip also opens when the trigger takes keyboard focus, and it renders into the menu's `portalContainer`, so it shows above a toast stack. A labelled trigger shows its label as text and carries no tooltip.
