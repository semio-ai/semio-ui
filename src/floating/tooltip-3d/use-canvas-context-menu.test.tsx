// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import type { ThreeEvent } from "@react-three/fiber";
import { takeDropdownOpenLock, releaseDropdownOpenLock } from "../dropdown-coordinator";
import { useTooltipStore } from "./store";
import { useCanvasContextMenu, type UseCanvasContextMenuResult } from "./use-canvas-context-menu";
import { useTooltipControls } from "./use-tooltip-controls";
import { useTooltipTrigger } from "./use-tooltip-trigger";

/** A right-click on a mesh, as R3F hands it over. */
function rightClick(): ThreeEvent<PointerEvent> {
  return {
    point: { x: 1, y: 2, z: 3 },
    nativeEvent: {
      defaultPrevented: false,
      preventDefault: () => {},
      stopPropagation: () => {},
      clientX: 10,
      clientY: 20,
    },
  } as unknown as ThreeEvent<PointerEvent>;
}

const menus = new Map<string, UseCanvasContextMenuResult>();
let renders = 0;

function Menu({ id }: { id: string }) {
  renders += 1;
  menus.set(id, useCanvasContextMenu({ id, items: () => id }));
  return null;
}

/** Store notifications while `run` runs. */
function notificationsDuring(run: () => void): number {
  let count = 0;
  const unsubscribe = useTooltipStore.subscribe(() => {
    count += 1;
  });
  try {
    run();
  } finally {
    unsubscribe();
  }
  return count;
}

const flushMicrotasks = () => act(async () => {});

afterEach(() => {
  menus.clear();
  renders = 0;
  useTooltipStore.setState({
    anchors: new Map(),
    triggers: new Map(),
    positions: new Map(),
    cursorPositions: new Map(),
    visibility: new Map(),
  });
});

describe("useCanvasContextMenu", () => {
  it("leaves the store untouched until a menu opens, however many are mounted", () => {
    const ids = Array.from({ length: 200 }, (_, index) => `menu-${index}`);
    let view: ReturnType<typeof render> | undefined;
    expect(
      notificationsDuring(() => {
        view = render(
          <>
            {ids.map((id) => (
              <Menu key={id} id={id} />
            ))}
          </>,
        );
      }),
    ).toBe(0);
    expect(useTooltipStore.getState().anchors.size).toBe(0);
    expect(notificationsDuring(() => view!.unmount())).toBe(0);
  });

  it("does not re-render a menu when the overlay store changes", () => {
    render(<Menu id="still" />);
    const before = renders;
    act(() => {
      useTooltipStore.getState().registerAnchor({ id: "other", content: null, positioning: {} });
      useTooltipStore.getState().showTooltip("other", "test");
    });
    expect(renders).toBe(before);
  });

  it("registers the menu's content and shows it on a right-click", async () => {
    render(<Menu id="opened" />);
    act(() => menus.get("opened")!.onContextMenu(rightClick()));
    await flushMicrotasks();
    const state = useTooltipStore.getState();
    expect(state.anchors.get("opened")?.mode).toBe("context-menu");
    expect(state.anchors.get("opened")?.screenPosition).toEqual({ x: 10, y: 20 });
    expect(state.isTooltipVisible("opened")).toBe(true);
  });

  it("is dismissed by a dropdown opening, and dismisses one already open", async () => {
    const dropdownClose = vi.fn();
    takeDropdownOpenLock(dropdownClose);
    render(<Menu id="locked" />);

    act(() => menus.get("locked")!.onContextMenu(rightClick()));
    await flushMicrotasks();
    expect(dropdownClose).toHaveBeenCalledTimes(1);
    expect(useTooltipStore.getState().isTooltipVisible("locked")).toBe(true);

    const nextDropdown = vi.fn();
    act(() => takeDropdownOpenLock(nextDropdown));
    expect(useTooltipStore.getState().isTooltipVisible("locked")).toBe(false);
    releaseDropdownOpenLock(nextDropdown);
  });

  it("holds the dropdown lock again when opened a second time", async () => {
    render(<Menu id="twice" />);
    for (let round = 0; round < 2; round += 1) {
      act(() => menus.get("twice")!.onContextMenu(rightClick()));
      await flushMicrotasks();
      expect(useTooltipStore.getState().isTooltipVisible("twice")).toBe(true);
      const dropdown = vi.fn();
      act(() => takeDropdownOpenLock(dropdown));
      expect(useTooltipStore.getState().isTooltipVisible("twice")).toBe(false);
      releaseDropdownOpenLock(dropdown);
    }
  });

  it("stops watching the store once the menu hides", async () => {
    // Each subscription the menu makes, as the unsubscribe it was handed.
    const original = useTooltipStore.subscribe as (...args: unknown[]) => () => void;
    const released: ReturnType<typeof vi.fn>[] = [];
    const subscribe = vi.spyOn(useTooltipStore, "subscribe").mockImplementation(((
      ...args: unknown[]
    ) => {
      const tracked = vi.fn(original(...args));
      released.push(tracked);
      return tracked;
    }) as typeof useTooltipStore.subscribe);
    try {
      render(<Menu id="watched" />);
      act(() => menus.get("watched")!.onContextMenu(rightClick()));
      await flushMicrotasks();
      expect(released).toHaveLength(1);
      expect(released[0]).not.toHaveBeenCalled();

      act(() => useTooltipStore.getState().dismissOverlay("watched"));
      expect(released[0]).toHaveBeenCalled();
    } finally {
      subscribe.mockRestore();
    }
  });

  it("removes an opened menu's anchor when it unmounts", async () => {
    const view = render(<Menu id="gone" />);
    act(() => menus.get("gone")!.onContextMenu(rightClick()));
    await flushMicrotasks();
    view.unmount();
    expect(useTooltipStore.getState().anchors.has("gone")).toBe(false);
    expect(useTooltipStore.getState().visibility.has("gone")).toBe(false);
  });
});

describe("the overlay store", () => {
  it("leaves its state as it is when removing an anchor it holds nothing for", () => {
    const before = useTooltipStore.getState();
    expect(notificationsDuring(() => before.unregisterAnchor("never-registered"))).toBe(0);
    expect(useTooltipStore.getState()).toBe(before);
  });

  it("removes an anchor that was registered but never shown", () => {
    const store = useTooltipStore.getState();
    store.registerAnchor({ id: "quiet", content: null, positioning: {} });
    store.unregisterAnchor("quiet");
    expect(useTooltipStore.getState().anchors.has("quiet")).toBe(false);
  });

  it.each(["positions", "cursorPositions", "visibility", "triggers"] as const)(
    "removes an id it holds only in %s",
    (map) => {
      const entry = {
        positions: { x: 1, y: 1 },
        cursorPositions: { x: 1, y: 1 },
        visibility: { visible: false, triggers: new Set<string>() },
        triggers: new Set(["t"]),
      }[map];
      useTooltipStore.setState({ [map]: new Map([["lone", entry]]) });
      useTooltipStore.getState().unregisterAnchor("lone");
      expect(useTooltipStore.getState()[map].has("lone")).toBe(false);
    },
  );

  it("drops an overlay's position when it hides, so it shows again from a fresh one", () => {
    const store = useTooltipStore.getState();
    for (const id of ["hidden", "dismissed", "all"]) {
      store.registerAnchor({ id, content: null, positioning: {} });
      store.showTooltip(id, "t");
      store.updateAnchorPosition(id, { x: 5, y: 5 });
    }
    expect(useTooltipStore.getState().positions.size).toBe(3);

    store.hideTooltip("hidden", "t");
    expect(useTooltipStore.getState().positions.has("hidden")).toBe(false);
    store.dismissOverlay("dismissed");
    expect(useTooltipStore.getState().positions.has("dismissed")).toBe(false);
    expect(useTooltipStore.getState().positions.has("all")).toBe(true);
    store.hideAll();
    expect(useTooltipStore.getState().positions.size).toBe(0);
  });

  it("keeps an overlay's position while another trigger still shows it", () => {
    const store = useTooltipStore.getState();
    store.registerAnchor({ id: "held", content: null, positioning: {} });
    store.showTooltip("held", "first");
    store.showTooltip("held", "second");
    store.updateAnchorPosition("held", { x: 5, y: 5 });
    store.hideTooltip("held", "first");
    expect(useTooltipStore.getState().positions.has("held")).toBe(true);
  });
});

describe("useTooltipControls", () => {
  it("answers visibility as rendered, re-rendering when an overlay shows or hides", () => {
    const seen: boolean[] = [];
    function Probe() {
      seen.push(useTooltipControls().isVisible("probe"));
      return null;
    }
    render(<Probe />);
    const mounted = seen.length;
    // Registering an anchor changes no visibility, and re-renders nothing.
    act(() => {
      useTooltipStore.getState().registerAnchor({ id: "probe", content: null, positioning: {} });
    });
    expect(seen.length).toBe(mounted);

    act(() => useTooltipStore.getState().showTooltip("probe", "t"));
    expect(seen.at(-1)).toBe(true);
    act(() => useTooltipStore.getState().hideTooltip("probe", "t"));
    expect(seen.at(-1)).toBe(false);
  });

  it("places an overlay where it is told to while shown, and clears the place when hidden", () => {
    let controls: ReturnType<typeof useTooltipControls> | undefined;
    function Probe() {
      controls = useTooltipControls();
      return null;
    }
    render(<Probe />);
    useTooltipStore.getState().registerAnchor({ id: "placed", content: null, positioning: {} });
    act(() => controls!.showTooltip("placed", { screenPosition: { x: 3, y: 4 } }));
    expect(useTooltipStore.getState().getEffectivePosition("placed")).toEqual({ x: 3, y: 4 });
    act(() => controls!.hideTooltip("placed"));
    expect(useTooltipStore.getState().anchors.get("placed")?.screenPosition).toBeUndefined();
    expect(useTooltipStore.getState().isTooltipVisible("placed")).toBe(false);
  });
});

describe("useTooltipTrigger", () => {
  it("does not re-render when the overlay store changes", () => {
    let triggerRenders = 0;
    function Trigger() {
      triggerRenders += 1;
      useTooltipTrigger("anchor");
      return null;
    }
    render(<Trigger />);
    const before = triggerRenders;
    act(() => {
      useTooltipStore.getState().registerAnchor({ id: "anchor", content: null, positioning: {} });
      useTooltipStore.getState().showTooltip("anchor", "test");
    });
    expect(triggerRenders).toBe(before);
  });
});
