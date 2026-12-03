import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Result } from "@semio/utils";
import "../test-stylesheet";
import { ActionMenu, type ActionMenuSpec } from "./action-menu";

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
