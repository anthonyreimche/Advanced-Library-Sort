// Saved searches panel (Library dock, headed with the extension's name): save
// a query + the current rating/flag/label filter as a named combo, restore it
// in one click, delete it. Persisted per-extension via api.settings, so it survives restarts and
// syncs across windows. Lives entirely in the extension — core's Folders panel
// is untouched.

import { h, R, api } from "./runtime";
import { searchStore } from "./search-store";
import { isQueryActive } from "./query";
import { searchIcon } from "./icons";
import { TOGGLE_SEARCH_ACTION, useShortcut, withShortcut } from "./shortcut";
import {
  filterSummary,
  restoredFilter,
  savedDetail,
  savedRowTitle,
  SUMMARY_SEPARATOR,
  withSavedSearch,
  withoutSavedSearch,
  type SavedSearch,
} from "./saved-searches";
import type { LibraryFilter } from "./safelight";

const KEY = "savedSearches";

function load(): SavedSearch[] {
  const raw = api().settings.get<SavedSearch[]>(KEY, []);
  return Array.isArray(raw) ? raw : [];
}

function save(list: SavedSearch[]): void {
  api().settings.set(KEY, list);
}

export function SmartSearchesPanel() {
  const ui = api().ui;
  const tokens = ui.tokens;
  const t = api().i18n.useT();
  const react = R();
  const [list, setList] = react.useState(load);
  const [name, setName] = react.useState("");

  // Keep in sync with writes from other windows.
  react.useEffect(() => {
    return api().settings.onChange((key: string) => {
      if (key === KEY) setList(load());
    });
  }, []);

  const liveQuery: string = searchStore()((s) => s.query);
  const searching: boolean = searchStore()((s) => s.visible);
  const toggleSearch: () => void = searchStore()((s) => s.toggle);
  const combo = useShortcut(api(), TOGGLE_SEARCH_ACTION);
  const liveFilter: LibraryFilter = api().stores.useUIStore((s) => s.filter);
  const canSave = isQueryActive(liveQuery) || filterSummary(liveFilter) !== "";

  const commit = (next: SavedSearch[]) => {
    setList(next);
    save(next);
  };

  const onSave = () => {
    const label =
      name.trim() ||
      liveQuery.trim() ||
      filterSummary(liveFilter, t) ||
      t("Untitled search");
    commit(withSavedSearch(list, { name: label, query: liveQuery, filter: liveFilter }));
    setName("");
  };

  const onApply = (s: SavedSearch) => {
    searchStore().getState().apply(s.query, isQueryActive(s.query));
    // setFilter merges a full LibraryFilter, so this fully restores the combo.
    api().stores.useUIStore.getState().setFilter(restoredFilter(s));
  };

  const onDelete = (id: string) => {
    commit(withoutSavedSearch(list, id));
  };

  return h(
    ui.Stack,
    { gap: 8, style: { padding: 12 } },
    h(
      ui.Row,
      { gap: 4, align: "stretch" },
      // Opens the Library's search bar: what it finds is what Save stores. The
      // toolbar's Search button toggles the same state, so it takes that look.
      h(
        ui.ToolbarButton,
        {
          onClick: toggleSearch,
          title: withShortcut(searching ? t("Close the library search") : t("Search the library"), combo),
          "aria-label": t("Toggle library search"),
          active: searching,
        },
        searchIcon(13),
      ),
      h(ui.TextInput, {
        value: name,
        onChange: setName,
        placeholder: t("Name this search…"),
        onKeyDown: (e: { key: string }) => {
          if (e.key === "Enter" && canSave) onSave();
        },
        style: { flex: 1, minWidth: 0 },
      }),
      h(
        ui.Button,
        {
          variant: "secondary",
          size: "sm",
          onClick: onSave,
          disabled: !canSave,
          title: canSave
            ? t("Save the current search + filters")
            : combo
              ? t("Search the library ({combo}) or set a filter first", { combo })
              : t("Search the library or set a filter first"),
        },
        t("Save"),
      ),
    ),
    list.length === 0
      ? null
      : h(
          ui.List,
          { ariaLabel: t("Saved searches") },
          ...list.map((s: SavedSearch) => {
            const detail = savedDetail(s, t);
            return h(ui.ListRow, {
              key: s.id,
              leading: h("span", { style: { display: "flex", color: tokens.textMuted } }, searchIcon(12)),
              label: detail
                ? h(react.Fragment, null, s.name, h("span", { style: { color: tokens.textMuted } }, `${SUMMARY_SEPARATOR}${detail}`))
                : s.name,
              onClick: () => onApply(s),
              title: savedRowTitle(s, t),
              onRemove: () => onDelete(s.id),
              removeLabel: t("Delete {name}", { name: s.name }),
            });
          }),
        ),
  );
}
