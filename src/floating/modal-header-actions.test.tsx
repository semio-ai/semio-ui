// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Modal } from "./modal";
import { TabbedModal } from "./tabbed-modal";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("renders header actions in a visible header when the modal has no title or description", () => {
  render(
    <Modal open onStateChange={() => {}} headerActions={<button type="button">2 warnings</button>}>
      Body
    </Modal>,
  );
  const action = screen.getByRole("button", { name: "2 warnings" });
  expect(action.closest(".hidden")).toBeNull();
});

test("keeps header actions out of the title, so the heading is named by the title alone", () => {
  render(
    <Modal
      open
      title="Upload"
      onStateChange={() => {}}
      headerActions={<button type="button">1 error</button>}
    >
      Body
    </Modal>,
  );
  expect(screen.getByRole("heading", { name: "Upload" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "1 error" })).toBeTruthy();
});

test("forwards header actions from TabbedModal", () => {
  render(
    <TabbedModal
      open
      title="Upload"
      onStateChange={() => {}}
      headerActions={<button type="button">1 warning</button>}
    >
      {[{ key: "a", title: "A", content: "Tab A" }]}
    </TabbedModal>,
  );
  expect(screen.getByRole("button", { name: "1 warning" })).toBeTruthy();
});
