// The extension's own state: the live search query. Created through the app's
// zustand factory (api.stores.create) so the SearchBar and any panel re-render
// reactively, and the central grid-filter subscription (index.ts) can read it.

import type { AppModule, AppStore, SafelightAPI } from "./safelight";

export interface SearchState {
  query: string;
  setQuery(q: string): void;
  /** Whether the search bar is shown. */
  visible: boolean;
  setVisible(v: boolean): void;
  /** Opens the bar, or closes it and clears the query: the shortcut and both toggles. */
  toggle(): void;
  /** The shortcut's toggle, which acts only in the Library. */
  toggleIn(module: AppModule): void;
  /** Sets a saved search's query, opening the bar when the query filters. */
  apply(query: string, active: boolean): void;
}

type BarState = { visible: boolean; query: string };

/** The bar after a toggle: opening keeps the box, closing empties it. */
export function toggled(s: BarState): BarState {
  return s.visible ? { visible: false, query: "" } : { visible: true, query: s.query };
}

/** The shortcut's toggle: the bar lives in the Library, so elsewhere it does nothing. */
export function toggledFrom(s: BarState, module: AppModule): BarState {
  return module === "library" ? toggled(s) : s;
}

/** The bar after applying a saved search: a query that narrows the grid is
 *  always shown, never left filtering from a closed bar. */
export function applied(s: BarState, query: string, active: boolean): BarState {
  return { visible: s.visible || active, query };
}

let store: AppStore<SearchState> | null = null;

export function initSearchStore(api: SafelightAPI): AppStore<SearchState> {
  store = api.stores.create<SearchState>((set) => ({
    // Hidden until invoked, so it never steals focus on
    // startup or occupies space when unused.
    query: "",
    setQuery: (q) => set({ query: q }),
    visible: false,
    setVisible: (v) => set({ visible: v }),
    toggle: () => set(toggled),
    toggleIn: (module) => set((s) => toggledFrom(s, module)),
    apply: (query, active) => set((s) => applied(s, query, active)),
  }));
  return store;
}

export function searchStore(): AppStore<SearchState> {
  if (!store) throw new Error("[library-search] search store used before activate()");
  return store;
}
