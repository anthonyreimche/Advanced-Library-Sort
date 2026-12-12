// The Library toolbar's Search button: opens or closes the search bar, lit
// while it is open. Styled as the toolbar's own action buttons, and named with
// the live shortcut so a rebound key reads correctly.

import { h, api } from "./runtime";
import { searchStore } from "./search-store";
import { TOGGLE_SEARCH_ACTION, useShortcut, withShortcut } from "./shortcut";

export function SearchToggle() {
  const ui = api().ui;
  const store = searchStore();
  const visible: boolean = store((s) => s.visible);
  const toggle: () => void = store((s) => s.toggle);
  const combo = useShortcut(api(), TOGGLE_SEARCH_ACTION);
  const t = api().i18n.useT();
  return h(
    ui.ToolbarButton,
    {
      onClick: toggle,
      title: withShortcut(visible ? t("Close the library search") : t("Search the library"), combo),
      "aria-label": t("Toggle library search"),
      active: visible,
    },
    t("Search"),
  );
}
