import { useRef, useState } from "react";
import type { Result } from "@semio/utils";
import { Button } from "../buttons/button";
import { resolveIcon, type IconName } from "../icons/registry";
import { NestedItem } from "../nested-elements/item";
import { Size, Variant } from "../types";
import { Dropdown } from "./dropdown";
import { Tooltip } from "./tooltip";

export interface ActionMenuItem {
  id: string;
  label: string;
  icon?: IconName;
  description?: string;
  disabled?: boolean;
  /** Success optionally supplies feedback; failures supply a user-facing explanation. */
  onSelect: () => Result<string | void, string> | Promise<Result<string | void, string>>;
}

export interface ActionMenuSpec {
  icon: IconName;
  label: string;
  items: ActionMenuItem[];
}

export interface ActionMenuFeedback {
  message: string;
  failed: boolean;
}

/** A caller-configured action menu. The caller owns all domain behavior and messages. */
export function ActionMenu({
  menu,
  iconOnly = false,
  variant = Variant.Default,
  side = "bottom",
  onOpenChange,
  onBusyChange,
  onFeedback,
  portalContainer,
}: {
  menu: ActionMenuSpec;
  iconOnly?: boolean;
  variant?: Variant;
  side?: "top" | "bottom";
  onOpenChange?: (open: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
  onFeedback?: (feedback: ActionMenuFeedback | undefined) => void;
  portalContainer?: HTMLElement | null;
}) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [feedback, setFeedback] = useState<ActionMenuFeedback>();
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const publish = (value: ActionMenuFeedback | undefined) => {
    setFeedback(value);
    onFeedback?.(value);
  };
  const run = async (item: ActionMenuItem) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    onBusyChange?.(true);
    publish(undefined);
    try {
      // Invoke synchronously in the selection event, before awaiting, for browser user activation.
      const result = await item.onSelect();
      result.match(
        (message) => {
          if (message) publish({ message, failed: false });
        },
        (message) => publish({ message, failed: true }),
      );
    } catch {
      publish({ message: "Could not complete this action. Try again.", failed: true });
    } finally {
      busyRef.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  };
  return (
    <>
      <Dropdown
        side={side}
        matchTriggerWidth={false}
        contentClassName="max-w-72"
        onOpenChange={onOpenChange}
        portalContainer={portalContainer}
        trigger={
          <Button
            size={iconOnly ? Size.Sm : Size.Md}
            variant={variant}
            visuals="inverted-border"
            leftIcon={
              iconOnly ? (
                // The Tooltip wraps the glyph rather than the button: the button is already
                // the Dropdown's `asChild` trigger, and a second Radix trigger slotted onto
                // the same element would have to forward its ref and handlers through
                // `Tooltip`, which does not. The span fills the button's square glyph box,
                // so hovering anywhere on the button shows the label. Keyboard focus lands
                // on the button, never the span, so the button opens the controlled
                // tooltip itself. It portals with the menu because a caller passes a
                // container when the page's body sits beneath its own layer, as a toast's
                // viewport does.
                <Tooltip
                  content={menu.label}
                  controlledState={[tooltipOpen, setTooltipOpen]}
                  portalContainer={portalContainer}
                >
                  <span className="grid size-full place-items-center">
                    {resolveIcon(menu.icon)}
                  </span>
                </Tooltip>
              ) : (
                menu.icon
              )
            }
            rightIcon={iconOnly ? undefined : "menu-trigger"}
            altText={menu.label}
            aria-disabled={busy || undefined}
            onFocus={
              iconOnly
                ? (event) => {
                    // Only keyboard focus: a pointer press already showed the label on
                    // hover, and focus the menu hands back after a pointer choice should
                    // not raise it again.
                    if (event.currentTarget.matches(":focus-visible")) setTooltipOpen(true);
                  }
                : undefined
            }
            onBlur={iconOnly ? () => setTooltipOpen(false) : undefined}
          >
            {iconOnly ? undefined : menu.label}
          </Button>
        }
      >
        {menu.items.map((item) => (
          <NestedItem
            key={item.id}
            left={item.icon}
            description={item.description}
            disabled={busy || item.disabled}
            onClick={() => void run(item)}
          >
            {item.label}
          </NestedItem>
        ))}
      </Dropdown>
      {!onFeedback && (
        <span role="status" className={feedback ? "text-sm" : "sr-only"}>
          {feedback?.message ?? null}
        </span>
      )}
    </>
  );
}
