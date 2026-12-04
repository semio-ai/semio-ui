import { useEffect, useState } from "react";
import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Result } from "@semio/utils";
import "../test-stylesheet";
import { useAddToast } from "../hooks/use-add-toast";
import { ActionMenu, type ActionMenuSpec } from "./action-menu";
import { ToastManager } from "./toast";

/**
 * The ActionMenu trigger names itself with the library Tooltip, never the browser's
 * native `title` tooltip, and the Tooltip it carries must not get in the way of the
 * Dropdown that the same button opens: both attach to the trigger through Radix `asChild`.
 */

const settle = async (frames = 4) => {
  for (let i = 0; i < frames; i++) {
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  }
};

/** The visible tooltip surface's text, or null when no tooltip is open. */
const shownTooltip = () => document.querySelector(".tooltip-content")?.textContent ?? null;

const spec = (onSelect: ActionMenuSpec["items"][number]["onSelect"]): ActionMenuSpec => ({
  icon: "copy",
  label: "Report actions",
  items: [{ id: "copy", label: "Copy report", onSelect }],
});

const trigger = () => page.getByRole("button", { name: "Report actions", exact: true });

test("an icon-only trigger shows its label in the library Tooltip and has no native title", async () => {
  await render(
    <div style={{ padding: 80 }}>
      <ActionMenu menu={spec(() => Result.Ok<void, string>(undefined))} iconOnly />
    </div>,
  );
  const button = trigger().element();
  expect(button.hasAttribute("title")).toBe(false);
  expect(button.querySelector("[title]")).toBeNull();
  expect(shownTooltip()).toBeNull();

  await trigger().hover();
  await expect.poll(shownTooltip).toContain("Report actions");
});

test("an icon-only trigger still opens its menu and runs the chosen item", async () => {
  const select = vi.fn(() => Result.Ok<string, string>("Report copied"));
  const feedback = vi.fn();
  await render(
    <div style={{ padding: 80 }}>
      <ActionMenu menu={spec(select)} iconOnly onFeedback={feedback} />
    </div>,
  );

  await trigger().hover();
  await expect.poll(shownTooltip).toContain("Report actions");
  await trigger().click();
  const copy = page.getByRole("menuitem", { name: "Copy report", exact: true });
  await expect.element(copy).toBeVisible();
  // Pressing the trigger dismisses its tooltip, so it does not sit over the open menu.
  await expect.poll(shownTooltip).toBeNull();

  await copy.click();
  await expect.element(copy).not.toBeInTheDocument();
  expect(select).toHaveBeenCalledOnce();
  await expect
    .poll(() => feedback.mock.calls.at(-1)?.[0])
    .toEqual({
      message: "Report copied",
      failed: false,
    });
});

test("control: a labelled trigger shows its label as text and carries no tooltip", async () => {
  await render(
    <div style={{ padding: 80 }}>
      <ActionMenu menu={spec(() => Result.Ok<void, string>(undefined))} />
    </div>,
  );
  const button = trigger().element();
  expect(button.hasAttribute("title")).toBe(false);
  expect(button.textContent).toContain("Report actions");

  await trigger().hover();
  await settle(30);
  expect(shownTooltip()).toBeNull();
});

test("Tab focus on an icon-only trigger shows its tooltip, and the trigger is one tab stop", async () => {
  await render(
    <div style={{ padding: 80 }}>
      <button type="button">Before</button>
      <ActionMenu menu={spec(() => Result.Ok<void, string>(undefined))} iconOnly />
      <button type="button">After</button>
    </div>,
  );
  page.getByRole("button", { name: "Before", exact: true }).element().focus();
  await userEvent.keyboard("{Tab}");
  await expect.element(trigger()).toHaveFocus();
  await expect.poll(shownTooltip).toContain("Report actions");

  await userEvent.keyboard("{Tab}");
  await expect.element(page.getByRole("button", { name: "After", exact: true })).toHaveFocus();
  await expect.poll(shownTooltip).toBeNull();

  // Opening the menu from the keyboard moves focus into it, which closes the tooltip.
  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  await expect.poll(shownTooltip).toContain("Report actions");
  await userEvent.keyboard("{Enter}");
  const copy = page.getByRole("menuitem", { name: "Copy report", exact: true });
  await expect.element(copy).toBeVisible();
  await expect.poll(shownTooltip).toBeNull();
});

test("the tooltip renders into the menu's portal container", async () => {
  let host: HTMLDivElement | null = null;
  function Fixture() {
    const [container, setContainer] = useState<HTMLDivElement | null>(null);
    host = container;
    return (
      <div style={{ padding: 80 }}>
        <ActionMenu
          menu={spec(() => Result.Ok<void, string>(undefined))}
          iconOnly
          portalContainer={container}
        />
        <div ref={setContainer} data-testid="popup-host" />
      </div>
    );
  }
  await render(<Fixture />);
  await expect.poll(() => host).not.toBeNull();

  await trigger().hover();
  await expect.poll(shownTooltip).toContain("Report actions");
  expect(host!.contains(document.querySelector(".tooltip-content"))).toBe(true);
});

test("in a toast stack, each trigger's tooltip is painted above the toasts", async () => {
  // The toast viewport out-ranks everything on the page, so a tooltip portalled to the
  // end of <body> is hidden wherever it overlaps a toast: its own toast, when there is
  // no room above it and it flips below, or a neighbour in the stack.
  const labels = ["First actions", "Second actions"];
  function AddToasts() {
    const add = useAddToast();
    useEffect(() => {
      for (const label of labels) {
        add({
          id: label,
          title: "Save failed",
          dismiss: 60_000,
          actionMenu: { ...spec(() => Result.Ok<void, string>(undefined)), label },
        });
      }
    }, [add]);
    return null;
  }
  await render(
    <ToastManager>
      <AddToasts />
      <p style={{ position: "fixed", bottom: 16, left: 16 }}>Elsewhere</p>
    </ToastManager>,
  );
  for (const label of labels) {
    const button = page.getByRole("button", { name: label, exact: true });
    await expect.element(button).toBeVisible();
    await button.hover();
    await expect.poll(shownTooltip).toContain(label);
    const surface = document.querySelector<HTMLElement>(".tooltip-content")!;
    const box = surface.getBoundingClientRect();
    const overlapsToast = [...document.querySelectorAll("li.card-overlay")].some((toast) => {
      const t = toast.getBoundingClientRect();
      return box.left < t.right && t.left < box.right && box.top < t.bottom && t.top < box.bottom;
    });
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    expect({ label, overlapsToast, onTop: hit !== null && surface.contains(hit) }).toEqual({
      label,
      overlapsToast,
      onTop: true,
    });
    await page.getByText("Elsewhere").hover();
    await expect.poll(shownTooltip).toBeNull();
  }
});
