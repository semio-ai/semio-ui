import { useCallback } from "react";
import { useTooltipStore, type ScreenPosition } from "./store";

export interface ShowTooltipOptions {
  screenPosition?: ScreenPosition;
  triggerId?: string;
}

export interface UseTooltipControlsResult {
  showTooltip: (anchorId: string, options?: ShowTooltipOptions) => void;
  hideTooltip: (anchorId: string) => void;
  dismissOverlay: (anchorId: string) => void;
  hideAll: () => void;
  isVisible: (anchorId: string) => boolean;
  clearManualPosition: (anchorId: string) => void;
}

/** The store as it is when a control is called: the actions read it then, not at render. */
const store = () => useTooltipStore.getState();

/**
 * Hook that provides imperative control over tooltips.
 * Useful for programmatically showing/hiding tooltips without direct user interaction.
 *
 * @returns Object with tooltip control functions
 */
export function useTooltipControls(): UseTooltipControlsResult {
  const showTooltip = useCallback((anchorId: string, options?: ShowTooltipOptions) => {
    const triggerId = options?.triggerId || "imperative";

    if (options?.screenPosition) {
      // Update anchor with manual position
      const anchor = store().anchors.get(anchorId);
      if (anchor) {
        // Create a new anchor config with the screen position
        store().registerAnchor({
          ...anchor,
          screenPosition: options.screenPosition,
        });
      }
    }

    store().showTooltip(anchorId, triggerId);
  }, []);

  const hideTooltip = useCallback((anchorId: string) => {
    // Hide from imperative trigger
    store().hideTooltip(anchorId, "imperative");

    // Clear manual screen position override when hiding
    const anchor = store().anchors.get(anchorId);
    if (anchor?.screenPosition) {
      store().registerAnchor({
        ...anchor,
        screenPosition: undefined,
      });
    }
  }, []);

  const dismissOverlayFn = useCallback((anchorId: string) => {
    store().dismissOverlay(anchorId);
  }, []);

  const hideAll = useCallback(() => {
    store().hideAll();
  }, []);

  // Visibility as rendered: a component asking during render re-renders when
  // an overlay shows or hides.
  const visibility = useTooltipStore((state) => state.visibility);
  const isVisible = useCallback(
    (anchorId: string) => {
      return visibility.get(anchorId)?.visible ?? false;
    },
    [visibility],
  );

  const clearManualPosition = useCallback((anchorId: string) => {
    const anchor = store().anchors.get(anchorId);
    if (anchor) {
      store().registerAnchor({
        ...anchor,
        screenPosition: undefined,
      });
    }
  }, []);

  return {
    showTooltip,
    hideTooltip,
    dismissOverlay: dismissOverlayFn,
    hideAll,
    isVisible,
    clearManualPosition,
  };
}
