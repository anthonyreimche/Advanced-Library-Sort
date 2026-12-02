// Slot positions. An item without an `order` takes core's default of 100 and
// then sits by registration order among the other unordered items, so it moves
// when the extension is disabled and re-enabled.

/** The search bar leads the Library subbar. */
export const SEARCH_BAR_ORDER = 0;

/** The Search button sits before the default-ordered toolbar items. */
export const SEARCH_TOGGLE_ORDER = 90;
