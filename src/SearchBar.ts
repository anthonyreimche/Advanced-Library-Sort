// The Library search bar. Mounted into the "library-subbar" slot, it renders
// its own full-width bar directly below the toolbar — or nothing when hidden.
// Toggled with Ctrl+F (handler in index.ts), the toolbar's Search button, the
// panel's magnifier, or the close button. Filtering is
// wired centrally in index.ts (debounced); this component is pure UI.
//
// Layout uses inline styles (not Tailwind classes): extensions load at runtime,
// so the app's Tailwind build never scans this file — only classes the core app
// already uses would resolve. Inline styles + CSS variables always apply.

import { h, R, api } from "./runtime";
import { searchStore } from "./search-store";
import { isQueryActive } from "./query";
import { searchIcon } from "./icons";
import { TOGGLE_SEARCH_ACTION, useShortcut, withShortcut } from "./shortcut";

export function SearchBar() {
  const ui = api().ui;
  const t = ui.tokens;
  const react = R();
  const store = searchStore();
  const query: string = store((s) => s.query);
  const setQuery: (q: string) => void = store((s) => s.setQuery);
  const visible: boolean = store((s) => s.visible);
  const setVisible: (v: boolean) => void = store((s) => s.setVisible);
  const fieldRef = react.useRef<HTMLDivElement>(null);
  const combo = useShortcut(api(), TOGGLE_SEARCH_ACTION);

  // Focus (and select) the field whenever the bar becomes visible.
  react.useEffect(() => {
    if (!visible) return;
    const el = fieldRef.current?.querySelector("input");
    if (el) {
      el.focus();
      el.select();
    }
  }, [visible]);

  if (!visible) return null;

  const close = () => {
    setQuery("");
    setVisible(false);
  };

  const active = isQueryActive(query);

  const field = h(
    "div",
    {
      ref: fieldRef,
      style: {
        position: "relative",
        display: "flex",
        alignItems: "center",
        width: "20rem",
        maxWidth: "100%",
      },
    },
    h(
      "span",
      {
        style: {
          position: "absolute",
          left: "9px",
          top: "50%",
          transform: "translateY(-50%)",
          display: "flex",
          color: t.textMuted,
          pointerEvents: "none",
        },
      },
      searchIcon(14),
    ),
    h(ui.TextInput, {
      value: query,
      onChange: setQuery,
      placeholder: "Search in library…",
      title:
        "Search filename, keywords, camera, lens, ISO, date. Try: heron 300mm · lens:70-300 · iso:>3200 · date:2024-06",
      onKeyDown: (e: { key: string }) => {
        // Esc clears the text, or closes the bar when it's already empty.
        if (e.key === "Escape") {
          if (query) setQuery("");
          else close();
        }
      },
      style: { paddingLeft: 28, paddingRight: 26 },
    }),
    active
      ? h(
          ui.Button,
          {
            variant: "ghost",
            size: "icon",
            onClick: () => setQuery(""),
            title: "Clear text (Esc)",
            "aria-label": "Clear search text",
            style: { position: "absolute", right: 4, top: "50%", transform: "translateY(-50%)" },
          },
          "×",
        )
      : null,
  );

  const closeButton = h(
    ui.Button,
    {
      variant: "ghost",
      size: "icon",
      onClick: close,
      title: withShortcut("Close search", combo),
      "aria-label": "Close search",
    },
    "×",
  );

  return h(
    "div",
    {
      style: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "8px",
        padding: "6px 12px",
        borderBottom: `1px solid ${t.borderSubtle}`,
        background: t.surface1,
      },
    },
    field,
    closeButton,
  );
}
