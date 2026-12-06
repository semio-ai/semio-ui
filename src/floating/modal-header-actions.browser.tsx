import type { ReactNode } from "react";
import { afterEach, expect, test } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { Button } from "../buttons/button";
import { Modal } from "./modal";
// The real compiled stylesheet: the claim is about layout, and without it the
// header and buttons have no size.
import "../test-stylesheet";

afterEach(cleanup);

const warnings = <Button>2 warnings</Button>;

function Dialog(props: { headerActions?: ReactNode; dismissDisabled?: boolean }) {
  return (
    <Modal open onStateChange={() => {}} {...props}>
      <p>Body</p>
    </Modal>
  );
}

/** How far below the popup's top edge the body starts: what the header takes from it. */
async function bodyOffset(): Promise<number> {
  await expect.poll(() => document.querySelector("[role=dialog]")).not.toBeNull();
  const popup = document.querySelector<HTMLElement>("[role=dialog]")!;
  await expect.poll(() => getComputedStyle(popup).opacity).toBe("1");
  const body = page.getByText("Body").element();
  return body.getBoundingClientRect().top - popup.getBoundingClientRect().top;
}

/**
 * An actions-only dialog (no title or description) whose control comes and goes:
 * a count of warnings appearing must not push the body down, or a fixed-height
 * dialog's body shrinks under the user. Supplying the slot as `null` keeps the
 * header, at a button's height, before there is anything in it.
 */
test.each([
  { name: "with a close button", dismissDisabled: false },
  { name: "without a close button", dismissDisabled: true },
])("a header action appearing leaves the body where it was, $name", async (props) => {
  await page.viewport(1280, 800);
  const view = await render(
    <Dialog headerActions={null} dismissDisabled={props.dismissDisabled} />,
  );
  const empty = await bodyOffset();
  await view.rerender(<Dialog headerActions={warnings} dismissDisabled={props.dismissDisabled} />);
  await expect.element(page.getByRole("button", { name: "2 warnings" })).toBeVisible();
  expect(await bodyOffset()).toBe(empty);
  expect(empty).toBeGreaterThan(0);
});

/**
 * The control that shows the measurement can see the shift: with no slot
 * supplied, the same dialog has no header until the action arrives.
 */
test("without the slot supplied, the header arrives with the action and moves the body", async () => {
  await page.viewport(1280, 800);
  const view = await render(<Dialog />);
  const without = await bodyOffset();
  await view.rerender(<Dialog headerActions={warnings} />);
  await expect.element(page.getByRole("button", { name: "2 warnings" })).toBeVisible();
  expect(await bodyOffset()).toBeGreaterThan(without);
});
