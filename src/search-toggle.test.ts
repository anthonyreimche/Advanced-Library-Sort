// Tests for opening and closing the search bar, and the shortcut in its tooltips.
// Run with: node --experimental-strip-types src/search-toggle.test.ts

import assert from "node:assert/strict";
import { applied, toggledFrom, toggled } from "./search-store.ts";
import { TOGGLE_SEARCH_ACTION, useShortcut, withShortcut } from "./shortcut.ts";

// Opening shows the bar and keeps whatever is in the box.
assert.deepEqual(toggled({ visible: false, query: "" }), { visible: true, query: "" });

// Closing hides the bar and empties the box, so the grid shows every photo again.
assert.deepEqual(toggled({ visible: true, query: "heron" }), { visible: false, query: "" });

// Applying a saved search with a query opens the bar, so the query that
// narrows the grid is on screen.
assert.deepEqual(applied({ visible: false, query: "" }, "lens:tamron iso:>100", true), {
  visible: true,
  query: "lens:tamron iso:>100",
});
// A filter-only saved search leaves the bar as it was.
assert.deepEqual(applied({ visible: false, query: "heron" }, "", false), { visible: false, query: "" });
assert.deepEqual(applied({ visible: true, query: "heron" }, "", false), { visible: true, query: "" });

// The shortcut toggles the bar only in the Library; elsewhere the state is untouched.
const open = { visible: true, query: "nikon" };
assert.equal(toggledFrom(open, "develop"), open);
assert.deepEqual(toggledFrom(open, "library"), { visible: false, query: "" });
assert.deepEqual(toggledFrom({ visible: false, query: "" }, "library"), { visible: true, query: "" });

// The live combo follows the label; an unbound action shows the label alone.
assert.equal(withShortcut("Search the library", "Ctrl+F"), "Search the library (Ctrl+F)");
assert.equal(withShortcut("Search the library", "Ctrl+Shift+K"), "Search the library (Ctrl+Shift+K)");
assert.equal(withShortcut("Search the library", ""), "Search the library");

console.log("search-toggle tests passed");

// A tooltip naming the shortcut subscribes to the action's rebind, so it
// re-renders with the new combo instead of keeping the old one.
{
  let combo = "Ctrl+F";
  const selectors: Array<(s: { overrides: Record<string, string> }) => unknown> = [];
  const keys = {
    stores: {
      useKeybindings: (selector: (s: { overrides: Record<string, string> }) => unknown) => {
        selectors.push(selector);
        return selector({ overrides: {} });
      },
    },
    keybindings: { getBinding: (id: string) => (id === TOGGLE_SEARCH_ACTION ? combo : "") },
  };
  assert.equal(useShortcut(keys, TOGGLE_SEARCH_ACTION), "Ctrl+F");
  assert.equal(selectors.length, 1);
  const [selector] = selectors;
  assert.notEqual(
    selector({ overrides: {} }),
    selector({ overrides: { [TOGGLE_SEARCH_ACTION]: "Ctrl+Shift+K" } }),
  );
  assert.equal(selector({ overrides: { other: "Ctrl+Shift+K" } }), selector({ overrides: {} }));
  combo = "Ctrl+Shift+K";
  assert.equal(useShortcut(keys, TOGGLE_SEARCH_ACTION), "Ctrl+Shift+K");
}

console.log("shortcut subscription tests passed");
