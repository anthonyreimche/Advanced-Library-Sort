// Tests for the extension in the interface's language (Safelight 3.2.11, #326).
// Run with: node --experimental-strip-types src/i18n.test.ts
//
// Its text is keyed by the English: the search bar, the toolbar button and the
// Smart Searches panel read it through api.i18n, and what it registers (the
// sorts, the shortcut, the panel's title, Preferences ▸ Advanced Library Sort)
// Safelight translates under the same keys. The components need the app's
// React, so their keys are read from the source: every t("…") literal. The
// saved-search helpers run here with a translator that records what they ask.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { buildSorts } from "./sort.ts";
import { settingsContribution } from "./settings.ts";
import { SUMMARY_WORDS, filterSummary, savedDetail, savedRowTitle, type SavedSearch, type Translate } from "./saved-searches.ts";

const manifest = JSON.parse(readFileSync(new URL("../safelight.json", import.meta.url), "utf8"));
const LOCALES = new URL("../locales/", import.meta.url);
const locale = (code: string): Record<string, string> => JSON.parse(readFileSync(new URL(`${code}.json`, LOCALES), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const source = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
/** The string literals `pattern` captures in `text`, unescaped. */
const literals = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((m) => JSON.parse(`"${m[1]}"`) as string);

// The manifest declares exactly the shipped locale files, and the Safelight that reads them.
{
  const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
  assert.deepEqual([...manifest.languages.available].sort(), files);
  assert.equal(manifest.minAppVersion, "3.2.11");
}

/** A saved search with every filter narrowing, named `name`. */
const saved = (filter: Partial<SavedSearch["filter"]>, name = "Keepers"): SavedSearch => ({
  id: "s",
  name,
  query: "",
  filter: { rating: 0, ratingOp: "gte", flag: "any", label: "any", keywords: [], edited: "any", ...filter },
});

/** Every key the extension shows. */
function shownKeys(): Set<string> {
  const keys = new Set<string>([manifest.name, settingsContribution.title ?? ""]);
  for (const f of settingsContribution.fields) {
    keys.add(f.label);
    if (f.hint) keys.add(f.hint);
  }
  for (const s of buildSorts(() => false)) keys.add(s.label);
  // The shortcut's label and the panel's title, as index.ts registers them.
  for (const k of literals(source("./index.ts"), /^\s*(?:label|title): "((?:[^"\\]|\\.)*)",\r?$/gm)) keys.add(k);
  for (const file of ["./SearchBar.ts", "./SearchToggle.ts", "./SmartSearches.ts"]) {
    for (const k of literals(source(file), /\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(k);
  }
  const record: Translate = (key) => {
    keys.add(key);
    return key;
  };
  for (const flag of Object.keys(SUMMARY_WORDS.flag) as (keyof typeof SUMMARY_WORDS.flag)[]) filterSummary(saved({ flag }).filter, record);
  for (const label of Object.keys(SUMMARY_WORDS.label) as (keyof typeof SUMMARY_WORDS.label)[]) filterSummary(saved({ label }).filter, record);
  for (const edited of Object.keys(SUMMARY_WORDS.edited) as (keyof typeof SUMMARY_WORDS.edited)[]) filterSummary(saved({ edited }).filter, record);
  savedRowTitle(saved({ rating: 3 }), record);
  savedRowTitle(saved({}), record);
  savedRowTitle(saved({}, "all photos"), record);
  keys.delete("");
  return keys;
}

// Every key it shows is in every locale file, with no unused keys and the same placeholders.
{
  const keys = [...shownKeys()].sort();
  for (const code of manifest.languages.available) {
    const table = locale(code);
    assert.deepEqual(keys.filter((k) => !(k in table)), [], `${code} is missing`);
    assert.deepEqual(Object.keys(table).filter((k) => !keys.includes(k)), [], `${code} has unused`);
    for (const k of keys) assert.deepEqual(placeholders(table[k]), placeholders(k), `${code} ${k}`);
  }
}

// A saved search's row reads in the language in use; with no translator, in English.
{
  const fr = locale("fr");
  const t: Translate = (key, values) =>
    (fr[key] ?? key).replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));
  const picks = saved({ flag: "pick", label: "red" });
  assert.equal(filterSummary(picks.filter, t), `${fr.pick} · ${fr.red}`);
  assert.equal(savedRowTitle(picks, t), fr["Apply this saved search: {name} · {detail}"].replace("{name}", "Keepers").replace("{detail}", `${fr.pick} · ${fr.red}`));
  assert.equal(savedRowTitle(picks), "Apply this saved search: Keepers · pick · red");
}

console.log("i18n.test.ts: all passed");
