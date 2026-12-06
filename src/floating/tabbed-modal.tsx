import { ReactNode, type MouseEvent } from "react";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { TabChild, useTabsState } from "../hooks/use-tabs-state";
import { TabsRow, TabsContent } from "../layouts/tabs";
import { Variant } from "../types";
import { Modal } from "./modal";

export interface TabbedModalProps {
  children: TabChild[];
  open: boolean;
  title?: string | ReactNode;
  description?: string | ReactNode;
  headerBottom?: ReactNode;
  /** See `Modal.headerActions`. Forwarded as-is. */
  headerActions?: ReactNode;
  footerStatus?: ReactNode;
  dismissDisabled?: boolean;
  showDisabledClose?: boolean;
  submitDisabled?: boolean;
  submitText?: string;
  onStateChange: (open: boolean) => void;
  onTabChange?: (selected: string) => void;
  selected?: string; // Optional selected tab key, defaults to first tab if not provided
  onSubmit?: (event: MouseEvent) => void;
  onCancel?: (event: MouseEvent) => void;
  variant?: Variant;
  /** See `Modal.closeOnSubmitClick`. Forwarded as-is. */
  closeOnSubmitClick?: boolean;
  /** Custom container for the dialog portal. Defaults to `document.body`. */
  portalContainer?: HTMLElement | null;
}

/**
 * A modal dialog with an integrated tabbed interface for organizing content.
 *
 * Composes our `Modal` (base-ui Dialog) with base-ui's `Tabs` primitive: the
 * tab row renders in the modal header below the description, and the modal
 * footer (cancel/submit) applies globally across tabs. Tab content swaps
 * instantly when the selection changes — no slide animation.
 *
 * Features:
 * - Automatic tab state management via `useTabsState`
 * - Tab row rendered in the modal header (below `description`, above any
 *   consumer-supplied `headerBottom`)
 * - Icons, labels, or both on tabs
 * - All standard modal functionality (submit/cancel, dismissal, scroll)
 * - Automatic placeholder content when no tabs are provided
 *
 * @example
 * ```tsx
 * const [isOpen, setIsOpen] = useState(false);
 * const tabs = [
 *   {
 *     key: "general",
 *     title: "General Settings",
 *     icon: <IconSettings />,
 *     content: <GeneralSettingsForm />
 *   },
 *   {
 *     key: "advanced",
 *     title: "Advanced",
 *     icon: <IconCode />,
 *     variant: Variant.Warning,
 *     content: <AdvancedSettingsForm />
 *   }
 * ];
 *
 * <TabbedModal
 *   open={isOpen}
 *   onStateChange={setIsOpen}
 *   title="Application Settings"
 *   description="Configure your application settings"
 *   children={tabs}
 *   submitText="Save Settings"
 *   onSubmit={(event) => handleSave()}
 *   onCancel={(event) => setIsOpen(false)}
 *   variant={Variant.Primary}
 * />
 * ```
 *
 * @param children - Array of tab objects, each containing key, title, content, and optional icon/variant
 * @param open - Controls whether the modal is visible
 * @param title - Optional title displayed in the modal header
 * @param description - Optional description text below the title
 * @param headerBottom - Optional additional content rendered below tabs but within header area
 * @param dismissDisabled - When true, prevents closing modal via ESC key or click-away
 * @param submitDisabled - When true, disables the submit button
 * @param submitText - Text for the submit button (defaults to "Submit")
 * @param onStateChange - Callback fired when modal should open/close
 * @param onSubmit - Optional callback for submit button click (shows submit button when provided)
 * @param onCancel - Optional callback for cancel button click (shows cancel button when provided)
 * @param variant - Visual variant for styling the modal and buttons
 */
export function TabbedModal({
  children,
  open,
  title,
  description,
  headerBottom,
  headerActions,
  footerStatus,
  dismissDisabled = false,
  showDisabledClose = false,
  submitDisabled,
  submitText = "Submit",
  onStateChange,
  onTabChange,
  selected,
  onSubmit,
  onCancel,
  variant,
  closeOnSubmitClick,
  portalContainer,
}: TabbedModalProps) {
  const { childrenTabs } = useTabsState(children, selected, undefined, "No tabs");

  const tabsContent = <TabsContent childrenTabs={childrenTabs} />;

  const combinedHeaderBottom = (
    <>
      <TabsRow visuals="both" selected={selected} tabsContainerClassName="px-0.5 pb-0.5">
        {childrenTabs}
      </TabsRow>
      {headerBottom}
    </>
  );

  return (
    <TabsPrimitive.Root
      // Fall back to the first tab when the consumer hasn't passed a
      // `selected` — `TabsPrimitive.Root` is controlled, so leaving
      // `value` as `undefined` would render with no active tab (and an
      // unaligned indicator). `childrenTabs` always has at least one
      // entry thanks to `useTabsState`'s placeholder.
      value={selected ?? childrenTabs[0]?.key}
      onValueChange={(value) => {
        if (typeof value === "string") {
          onTabChange?.(value);
        }
      }}
    >
      <Modal
        open={open}
        title={title}
        description={description}
        headerBottom={combinedHeaderBottom}
        headerActions={headerActions}
        footerStatus={footerStatus}
        dismissDisabled={dismissDisabled}
        showDisabledClose={showDisabledClose}
        submitDisabled={submitDisabled}
        submitText={submitText}
        onStateChange={onStateChange}
        onSubmit={onSubmit}
        onCancel={onCancel}
        variant={variant}
        closeOnSubmitClick={closeOnSubmitClick}
        portalContainer={portalContainer}
      >
        {tabsContent}
      </Modal>
    </TabsPrimitive.Root>
  );
}
