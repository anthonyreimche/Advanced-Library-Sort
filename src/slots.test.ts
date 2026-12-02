// Tests for where the extension's slot items sit among other extensions' items.
// Run with: node --experimental-strip-types src/slots.test.ts

import assert from "node:assert/strict";
import { SEARCH_BAR_ORDER, SEARCH_TOGGLE_ORDER } from "./slots.ts";

// Core sorts a slot's items by `order`, which defaults to 100, and keeps
// registration order between equal ones.
const DEFAULT_ORDER = 100;
type Item = { id: string; order?: number };
const placed = (items: Item[]) =>
  [...items].sort((a, b) => (a.order ?? DEFAULT_ORDER) - (b.order ?? DEFAULT_ORDER)).map((i) => i.id);

const search: Item = { id: "search", order: SEARCH_TOGGLE_ORDER };
const loupe: Item = { id: "loupe" };

// Search sits before an unordered toolbar item (Magnifier Loupe) whichever
// registered first, so disabling and re-enabling the extension doesn't move it.
assert.deepEqual(placed([search, loupe]), ["search", "loupe"]);
assert.deepEqual(placed([loupe, search]), ["search", "loupe"]);

// The search bar leads the subbar.
assert.equal(SEARCH_BAR_ORDER, 0);

console.log("slots.test.ts: all passed");
