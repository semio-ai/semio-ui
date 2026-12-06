---
"@semio/ui": patch
---

The 3D overlay hooks scale to thousands of anchors on one canvas. `useCanvasContextMenu` touches the overlay store only once its menu opens: it registers no placeholder anchor at mount and watches the menu's visibility only while it may show, so mounting a menu per mesh no longer copies the store's anchors once per mesh. `useCanvasContextMenu`, `useTooltipAnchor` and `useTooltipTrigger` select the store's actions rather than subscribing to the whole store, so an overlay change no longer re-renders every anchor; `useTooltipControls` reads the store when a control is called, and re-renders only when an overlay shows or hides. `useTooltipAnchor` projects its screen position only while its overlay shows, and an overlay's projected position goes when it hides, so an overlay that shows is drawn from its next projection, never from where it last was. `unregisterAnchor` leaves the store untouched for an id it holds nothing for.
