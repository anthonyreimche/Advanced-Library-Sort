// Advanced Library Sort — optional SafeLight extension.
//
// Adds Library sort orders (camera, lens, focal length, ISO) to
// the toolbar's sort dropdown, plus a live search bar (filename / keyword /
// EXIF / query syntax) and a "Smart Searches" panel for saved query+filter
// combos. All logic lives here; core only provides generic hooks: a grid-filter
// predicate registry, a UI slot, and a Library-sort registry. The grid (and
// culling navigation) apply our predicate and comparator automatically.

import type { SafelightAPI } from "./safelight";
import { initRuntime } from "./runtime";
import { initSearchStore } from "./search-store";
import { buildMatcher, isQueryActive, queryReadsEdits } from "./query";
import { blanksLead, buildSorts } from "./sort";
import { SearchBar } from "./SearchBar";
import { SearchToggle } from "./SearchToggle";
import { ID, TOGGLE_SEARCH_ACTION } from "./shortcut";
import { SmartSearchesPanel } from "./SmartSearches";
import { BLANKS_LAST_KEY, settingsContribution } from "./settings";
import { SEARCH_BAR_ORDER, SEARCH_TOGGLE_ORDER } from "./slots";

const GRID_FILTER_ID = `${ID}.filter`;
const DEBOUNCE_MS = 150;

let stopSettings: (() => void) | null = null;

export function activate(api: SafelightAPI): void {
  initRuntime(api);
  const store = initSearchStore(api);

  // ── Sort orders (camera / lens / focal length / ISO) ───────────────────────
  // Added to the core sort dropdown; core resolves the comparator by id.
  let keepBlanksLast = api.settings.get<boolean>(BLANKS_LAST_KEY, false);
  const sorts = buildSorts(() =>
    blanksLead(keepBlanksLast, api.stores.useUIStore.getState().sortDirection),
  );
  const registerSorts = () => {
    for (const sort of sorts) api.registerLibrarySort(sort);
  };
  registerSorts();
  api.registerSettings(settingsContribution);
  // A fresh registration is what makes the Library sort again.
  stopSettings = api.settings.onChange((key, value) => {
    if (key !== BLANKS_LAST_KEY) return;
    keepBlanksLast = value === true;
    registerSorts();
  });

  // ── Search ─────────────────────────────────────────────────────────────────
  // Rebuild the grid predicate from the current query and (re)register it.
  // Re-registering the same id replaces the entry, so the grid re-derives.
  const applyFilter = () => {
    const { query } = store.getState();
    api.registerGridFilter({
      id: GRID_FILTER_ID,
      test: buildMatcher(query, api.catalog.editedAt, api.library.isRawName),
      // An empty box reads no photo field; a query may read any of them.
      reads: isQueryActive(query) ? undefined : [],
      // An edited: term reads edit times, which are no photo field.
      readsEdits: queryReadsEdits(query),
      // "Clear filters" (core) empties the search box too.
      onClear: () => store.getState().setQuery(""),
    });
  };

  // Register once up-front (matches everything while the box is empty), then
  // debounce updates so we don't rebuild on every keystroke.
  applyFilter();
  let timer: number | undefined;
  store.subscribe((s, prev) => {
    if (s.query === prev.query) return;
    if (timer !== undefined) window.clearTimeout(timer);
    timer = window.setTimeout(applyFilter, DEBOUNCE_MS);
  });

  // The search bar gets its own full-width bar below the Library toolbar.
  api.registerSlot({
    id: `${ID}.bar`,
    slot: "library-subbar",
    component: SearchBar,
    order: SEARCH_BAR_ORDER,
  });

  // The toolbar's Search button, beside the other Library actions.
  api.registerSlot({
    id: `${ID}.toggle`,
    slot: "library-toolbar",
    component: SearchToggle,
    order: SEARCH_TOGGLE_ORDER,
  });

  // Ctrl+F (Cmd+F on a Mac) toggles the search bar, rebindable in
  // Preferences ▸ Shortcuts. Opening focuses it (SearchBar effect); closing
  // clears the query. Keybindings fire in every module, and the bar shows only
  // in the Library, so elsewhere the press must leave its state alone.
  api.registerKeybinding({
    id: TOGGLE_SEARCH_ACTION,
    label: "Toggle library search",
    category: "Library",
    defaultCombo: "Ctrl+F",
    handler: () => store.getState().toggleIn(api.stores.useUIStore.getState().activeModule),
  });

  // Saved searches panel, docked on the left of the Library. Core heads an
  // extension's only panel with the extension's name, not this title.
  api.registerPanel({
    id: `${ID}.smart`,
    title: "Smart Searches",
    component: SmartSearchesPanel,
    defaultDock: { module: "library", direction: "left", order: 20, height: 220 },
  });
}

export function deactivate(): void {
  // The host sweeps the registry (grid filter, slot, library sorts, panel,
  // keybinding, settings); the settings listener is ours to drop.
  stopSettings?.();
  stopSettings = null;
}
