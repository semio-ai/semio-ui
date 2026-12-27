import { expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
// The real compiled stylesheet: alignment, color and transitions are all CSS, and
// with every class inert there is nothing to measure.
import "../test-stylesheet";
import { SliderNumberField } from "./slider-number-field";

const NAME = "Head";

async function renderSlider(onLabelChange: (label: string) => void = () => {}) {
  const { container } = await render(
    <div style={{ width: "300px" }}>
      <SliderNumberField
        value={0.35}
        min={0}
        max={1}
        label={NAME}
        onLabelChange={onLabelChange}
        onChange={() => {}}
        units="mm"
      />
    </div>,
  );
  const inputs = [...container.querySelectorAll("input")];
  return {
    field: container.querySelector("label")!,
    name: inputs.find((input) => input.value === NAME)!,
    value: inputs.find((input) => input.value === "0.35")!,
  };
}

test("the name starts at the left edge of its box", async () => {
  const { name } = await renderSlider();
  // The name ignores the pointer until the field has focus, which hides it from
  // hit testing too.
  name.style.transition = "none";
  name.style.pointerEvents = "auto";

  const style = getComputedStyle(name);
  const context = document.createElement("canvas").getContext("2d")!;
  context.font = style.font;
  const textWidth = context.measureText(NAME).width;
  const box = name.getBoundingClientRect();
  // Alignment only shows when the box has room to spare.
  expect(box.width).toBeGreaterThan(textWidth * 2);

  // An input's text has no rect of its own, so ask which character is drawn where
  // the last one ends when the text starts at the left padding.
  const textEnd = box.left + parseFloat(style.paddingLeft) + textWidth;
  const caret = document.caretPositionFromPoint(textEnd - 1, box.top + box.height / 2);
  expect(caret?.offsetNode).toBe(name);
  expect(caret?.offset).toBe(NAME.length);
});

test("the name's color changes at once", async () => {
  const { name } = await renderSlider();
  const style = getComputedStyle(name);
  const light = style.color;
  document.documentElement.classList.add("dark");
  try {
    // With a transition on color, the first read after a change is still the old color.
    const first = style.color;
    expect(first).not.toBe(light);
    name.style.transition = "none";
    expect(first).toBe(style.color);
  } finally {
    document.documentElement.classList.remove("dark");
  }
});

test("a double-click on the name edits the value, and a later click renames", async () => {
  const onLabelChange = vi.fn();
  const { field, name, value } = await renderSlider(onLabelChange);
  await userEvent.dblClick(field, { position: { x: 20, y: 10 } });
  expect(document.activeElement).toBe(value);
  await expect.poll(() => value.readOnly).toBe(false);

  await expect.poll(() => getComputedStyle(name).pointerEvents).toBe("auto");
  await userEvent.click(name);
  expect(document.activeElement).toBe(name);
  await userEvent.keyboard("{End}s");
  expect(onLabelChange).toHaveBeenCalledWith(`${NAME}s`);
});
