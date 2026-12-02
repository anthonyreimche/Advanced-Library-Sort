// Tests for the saved-search list edits.
// Run with: node --experimental-strip-types src/saved-searches.test.ts

import assert from "node:assert/strict";
import {
  filterSummary,
  newSearchId,
  restoredFilter,
  savedDetail,
  savedRowTitle,
  savedSummary,
  SUMMARY_SEPARATOR,
  withSavedSearch,
  withoutSavedSearch,
  type SavedSearch,
} from "./saved-searches.ts";
import type { LibraryFilter } from "./safelight";

const filter: LibraryFilter = { rating: 0, ratingOp: "gte", flag: "any", label: "any", keywords: [], edited: "any" };
const fields = (name: string) => ({ name, query: name.toLowerCase(), filter });

// Save A, B; delete A; save B again; delete one B: the other B remains.
{
  let list: SavedSearch[] = [];
  list = withSavedSearch(list, fields("A"));
  list = withSavedSearch(list, fields("B"));
  list = withoutSavedSearch(list, list[0].id);
  list = withSavedSearch(list, fields("B"));
  assert.equal(new Set(list.map((s) => s.id)).size, 2, "every saved search has its own id");
  list = withoutSavedSearch(list, list[0].id);
  assert.equal(list.length, 1);
  assert.equal(list[0].name, "B");
}

// Without randomUUID the fallback still avoids every id in the list.
{
  const randomUUID = crypto.randomUUID;
  Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
  try {
    const list = [
      { id: "s_0", ...fields("A") },
      { id: "s_2", ...fields("B") },
    ];
    const id = newSearchId(list);
    assert.ok(!list.some((s) => s.id === id), `fallback id ${id} is unused`);
  } finally {
    Object.defineProperty(crypto, "randomUUID", { value: randomUUID, configurable: true });
  }
}

// The summary names every filter that narrows the grid, the Edits filter too.
{
  assert.equal(filterSummary(filter), "");
  assert.equal(filterSummary({ ...filter, rating: 3, label: "red" }), "≥3★ · red");
  assert.equal(filterSummary({ ...filter, edited: "edited" }), "edited");
  assert.equal(filterSummary({ ...filter, flag: "pick", edited: "unedited" }), "pick · unedited");
}

// A search saved before the Edits filter existed restores with Edits at All,
// rather than keeping whatever Edits is set to now.
{
  const { edited: _, ...older } = { ...filter, flag: "pick" as const };
  const saved: SavedSearch = { id: "old", name: "Picks", query: "", filter: older };
  assert.deepEqual(restoredFilter(saved), { ...filter, flag: "pick" });
  const current: SavedSearch = { id: "new", name: "Edited picks", query: "", filter: { ...filter, flag: "pick", edited: "edited" } };
  assert.equal(restoredFilter(current).edited, "edited");
}

// A row reads its query and filters after the name; one that would only repeat
// the name (saved without a name of its own) shows the name alone.
{
  const keepers: SavedSearch = { id: "k", name: "Keepers", query: "lens:tamron iso:>100", filter: { ...filter, rating: 3 } };
  assert.equal(savedSummary(keepers), "lens:tamron iso:>100 · ≥3★");
  assert.equal(savedDetail(keepers), "lens:tamron iso:>100 · ≥3★");
  assert.equal(savedSummary({ ...keepers, query: "", filter }), "all photos");
  assert.equal(savedDetail({ ...keepers, name: "lens:tamron", query: "lens:tamron", filter }), "");
  assert.equal(savedDetail({ ...keepers, name: "lens:tamron", query: "lens:tamron" }), "≥3★");
}

// A native tooltip keeps every space, so the query, the filters and the parts
// of a filter all take the one separator: "nikon · red", never "nikon  ·  red".
{
  const redNikon: SavedSearch = { id: "r", name: "Red Nikon", query: "nikon", filter: { ...filter, label: "red", rating: 3 } };
  assert.equal(SUMMARY_SEPARATOR, " · ");
  assert.equal(filterSummary(redNikon.filter), "≥3★ · red");
  assert.equal(savedSummary(redNikon), "nikon · ≥3★ · red");
  assert.equal(savedDetail(redNikon), "nikon · ≥3★ · red");
  assert.ok(!savedSummary(redNikon).includes("  "));
}

// A long name is cut off in its row, so the row's tooltip carries the name in
// full, followed by what the row shows after it.
{
  const wildlife: SavedSearch = {
    id: "w",
    name: "Telephoto wildlife keepers from the autumn trip",
    query: "camera:nikon focal:100-300",
    filter: { ...filter, rating: 1 },
  };
  assert.equal(
    savedRowTitle(wildlife),
    "Apply this saved search: Telephoto wildlife keepers from the autumn trip · camera:nikon focal:100-300 · ≥1★",
  );
  assert.equal(
    savedRowTitle({ ...wildlife, name: "camera:nikon", query: "camera:nikon", filter }),
    "Apply this saved search: camera:nikon",
  );
}

console.log("saved-searches.test.ts: all passed");
