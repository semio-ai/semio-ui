---
"@semio/ui": patch
---

`@semio/ui` depends on `@semio/utils` ^0.7.0, so an app that installs utils 0.7 shares one copy with ui instead of also installing 0.6. Through utils 0.7, `alpha()` and `altColor()` accept any CSS colour, and `closestFrame` returns a frame's exact time.
