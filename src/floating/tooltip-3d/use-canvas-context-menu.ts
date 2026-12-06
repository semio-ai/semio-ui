import { useRef, useEffect, useId, useCallback, createElement } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import type { ReactNode } from "react";
import {
  useKeybindingMap,
  KeybindingProvider,
  type KeybindingMap,
} from "../../keybinding-context";
import { takeDropdownOpenLock, releaseDropdownOpenLock } from "../dropdown-coordinator";
import { useTooltipStore, type ScreenPosition } from "./store";
import { useRootTooltipHost } from "./tooltip-context";

export interface CanvasContextMenuContext {
  /** World-space intersection point from R3F raycaster. */
  worldPosition: [number, number, number];
  /** Screen position relative to the overlay host container. */
  screenPosition: ScreenPosition;
}

export interface UseCanvasContextMenuOptions {
  /** Stable ID for the anchor. Auto-generated if omitted. */
  id?: string;
  /** Menu content builder. Receives the right-click context (world position, screen position). */
  items: (ctx: CanvasContextMenuContext) => ReactNode;
  /** Exclusion group for priority-based filtering. */
  group?: string;
  /** Priority within the group (higher wins). */
  priority?: number;
}

export interface UseCanvasContextMenuResult {
  /** Attach to an R3F mesh's onContextMenu prop. */
  onContextMenu: (event: ThreeEvent<PointerEvent>) => void;
  /** The anchor ID, for imperative control if needed. */
  anchorId: string;
}

interface PortalKeybindingProviderProps {
  value: KeybindingMap;
  children?: ReactNode;
}

const PortalKeybindingProvider = KeybindingProvider as (
  props: PortalKeybindingProviderProps,
) => ReactNode;

/**
 * Hook for right-click context menus on R3F meshes.
 *
 * Returns an `onContextMenu` handler to attach to any R3F mesh. When
 * triggered, the handler captures the world-space intersection point and
 * screen position, registers the menu's anchor in the overlay store with
 * content evaluated then, and shows an interactive menu at the cursor
 * location.
 *
 * A menu touches the overlay store only once it has been opened: until then
 * it holds no anchor and no store subscription. A canvas can carry a menu on
 * every one of thousands of meshes (a timeline's keys), and an anchor
 * registered per mesh at mount costs a copy of the store's anchors per
 * registration, so mounting them grows with the square of their count.
 *
 * @example
 * ```tsx
 * const { onContextMenu } = useCanvasContextMenu({
 *   items: (ctx) => (
 *     <>
 *       <NestedItem onClick={() => paste(ctx.worldPosition)}>Paste</NestedItem>
 *     </>
 *   ),
 * });
 *
 * <mesh onContextMenu={onContextMenu}>
 *   <planeGeometry />
 * </mesh>
 * ```
 */
export function useCanvasContextMenu(
  options: UseCanvasContextMenuOptions,
): UseCanvasContextMenuResult {
  const autoId = useId();
  const id = options.id ?? `ctx-menu-${autoId}`;
  const triggerId = `${id}-trigger`;
  const rootHost = useRootTooltipHost();

  // The store's actions alone: they never change, so a menu does not
  // re-render when another overlay's state does.
  const registerAnchor = useTooltipStore((state) => state.registerAnchor);
  const unregisterAnchor = useTooltipStore((state) => state.unregisterAnchor);
  const showTooltip = useTooltipStore((state) => state.showTooltip);
  const dismissOverlay = useTooltipStore((state) => state.dismissOverlay);

  // Store the latest context so the lazy content function reads it
  const contextRef = useRef<CanvasContextMenuContext>({
    worldPosition: [0, 0, 0],
    screenPosition: { x: 0, y: 0 },
  });
  const itemsRef = useRef(options.items);
  itemsRef.current = options.items;

  // Capture keybinding map from context — will be re-provided inside the
  // Radix portal so KeybindingHint components render correctly.
  const keybindingMap = useKeybindingMap();
  const keybindingMapRef = useRef(keybindingMap);
  keybindingMapRef.current = keybindingMap;

  // Whether this menu's anchor is in the store: it is registered when the
  // menu opens, and removed on unmount.
  const registered = useRef(false);

  // Participate in the global single-open-menu lock so opening any Dropdown
  // dismisses an open canvas context menu (mirrors the existing reverse: a
  // right-click already dismisses an open Dropdown via Radix's outside-press).
  // The canvas menu lives in its own overlay store, so without this it stayed
  // open when a Dropdown opened elsewhere. Hold the lock while visible; release
  // when hidden. `close` is stable so re-right-clicking doesn't evict itself.
  //
  // The visibility is watched from the moment the menu opens until it hides:
  // a subscription held for the menu's whole life runs on every change to the
  // store, once per mounted menu.
  const close = useCallback(() => dismissOverlay(id), [dismissOverlay, id]);
  const stopWatching = useRef<(() => void) | null>(null);
  const watchVisibility = useCallback(() => {
    if (stopWatching.current) return;
    const unsubscribe = useTooltipStore.subscribe(
      (state) => state.visibility.get(id)?.visible ?? false,
      (visible) => {
        if (visible) {
          takeDropdownOpenLock(close);
          return;
        }
        releaseDropdownOpenLock(close);
        unsubscribe();
        if (stopWatching.current === unsubscribe) stopWatching.current = null;
      },
    );
    stopWatching.current = unsubscribe;
  }, [id, close]);

  useEffect(
    () => () => {
      stopWatching.current?.();
      stopWatching.current = null;
      releaseDropdownOpenLock(close);
      if (registered.current) {
        registered.current = false;
        unregisterAnchor(id);
      }
    },
    [id, close, unregisterAnchor],
  );

  const onContextMenu = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      // If another scene (e.g. HUD) already handled this event, skip.
      // This prevents duplicate menus when HUD overlays the main canvas.
      if (event.nativeEvent.defaultPrevented) return;

      // Suppress the browser context menu
      event.nativeEvent.preventDefault();
      event.nativeEvent.stopPropagation();

      // Capture world position from R3F raycaster
      const point = event.point;
      const worldPosition: [number, number, number] = [point.x, point.y, point.z];

      // Convert client coords to container-relative screen position
      const rootContainer = rootHost?.containerRef.current;
      const rootRect = rootContainer?.getBoundingClientRect();
      const clientX = event.nativeEvent.clientX;
      const clientY = event.nativeEvent.clientY;
      const screenPosition: ScreenPosition = rootRect
        ? { x: clientX - rootRect.left, y: clientY - rootRect.top }
        : { x: clientX, y: clientY };

      contextRef.current = { worldPosition, screenPosition };

      // Dismiss any existing instance first (repositions on re-right-click),
      // then watch the visibility of the one about to show.
      dismissOverlay(id);
      watchVisibility();

      // Eagerly evaluate items with current state so the menu content
      // is a snapshot — standard context menu behavior.
      // Wrap in KeybindingProvider so KeybindingHint components work
      // inside the Radix portal (which escapes the React context tree).
      const ctx = contextRef.current;
      const rawContent = itemsRef.current(ctx);
      const content = createElement(
        PortalKeybindingProvider,
        { value: keybindingMapRef.current },
        rawContent,
      );

      // Update the anchor with the evaluated content and screen position
      registerAnchor({
        id,
        content,
        positioning: {
          side: "bottom",
          offset: 2,
          axis: "none",
        },
        mode: "context-menu",
        interactive: true,
        priority: options.priority,
        group: options.group,
        screenPosition,
      });
      registered.current = true;

      // Use a microtask to ensure the dismiss + re-register are processed
      queueMicrotask(() => {
        showTooltip(id, triggerId);
      });
    },
    [
      id,
      triggerId,
      rootHost,
      registerAnchor,
      dismissOverlay,
      watchVisibility,
      showTooltip,
      options.priority,
      options.group,
    ],
  );

  return { onContextMenu, anchorId: id };
}
