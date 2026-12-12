// Saved-search list edits for the saved searches panel, kept free of React and
// the runtime so they can be tested directly.

import type { ColorLabel, EditedFilter, LibraryFilter } from "./safelight";

/** api.i18n.t's shape: the interface language's text for an English key. */
export type Translate = (key: string, values?: Readonly<Record<string, string | number>>) => string;

/** The English key itself with its placeholders filled, as Safelight shows a
 *  key no locale file has: the text of helpers called without a translator. */
export const english: Translate = (key, values) =>
  key.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

export interface SavedSearch {
  id: string;
  name: string;
  query: string;
  /** Searches saved before Safelight 3.2.6 have no `edited`. */
  filter: Omit<LibraryFilter, "edited"> & { edited?: EditedFilter };
}

const RATING_OP_SYMBOL: Record<string, string> = {
  lt: "<",
  lte: "≤",
  gt: ">",
  gte: "≥",
  eq: "=",
  neq: "≠",
};

/** Between a summary's parts. A native tooltip keeps every space, so a wider
 *  gap there would not match the row label, where HTML collapses it. */
export const SUMMARY_SEPARATOR = " · ";

/** How a summary names each filter value, keyed for translation. */
export const SUMMARY_WORDS: {
  flag: Readonly<Record<Exclude<LibraryFilter["flag"], "any">, string>>;
  label: Readonly<Record<ColorLabel, string>>;
  edited: Readonly<Record<Exclude<EditedFilter, "any">, string>>;
} = {
  flag: { pick: "pick", reject: "reject" },
  label: { none: "none", red: "red", yellow: "yellow", green: "green", blue: "blue", purple: "purple" },
  edited: { edited: "edited", unedited: "unedited" },
};

/** Short human summary of a filter, e.g. "≥3★ · red · edited"; "" while it
 *  narrows nothing. */
export function filterSummary(f: SavedSearch["filter"], t: Translate = english): string {
  const parts: string[] = [];
  if (f.rating > 0 || f.ratingOp !== "gte") parts.push(`${RATING_OP_SYMBOL[f.ratingOp] ?? "≥"}${f.rating}★`);
  if (f.flag !== "any") parts.push(t(SUMMARY_WORDS.flag[f.flag]));
  if (f.label !== "any") parts.push(t(SUMMARY_WORDS.label[f.label]));
  if (f.keywords.length) parts.push(f.keywords.join(", "));
  if (f.edited && f.edited !== "any") parts.push(t(SUMMARY_WORDS.edited[f.edited]));
  return parts.join(SUMMARY_SEPARATOR);
}

const ALL_PHOTOS = "all photos";

/** What a saved search narrows by: its query, then its filters. */
export function savedSummary(s: SavedSearch): string {
  return [s.query.trim(), filterSummary(s.filter)].filter(Boolean).join(SUMMARY_SEPARATOR) || ALL_PHOTOS;
}

/** The muted text after a row's name, leaving out what only repeats the name
 *  (a search saved without a name of its own is named after its query). */
export function savedDetail(s: SavedSearch, t: Translate = english): string {
  const name = s.name.trim();
  const parts = [s.query.trim(), filterSummary(s.filter, t)].filter(Boolean);
  const all = t(ALL_PHOTOS);
  if (parts.length === 0) return name === all ? "" : all;
  return parts.filter((p) => p !== name).join(SUMMARY_SEPARATOR);
}

/** A row's tooltip: the row's own text in full, since a long name is cut off. */
export function savedRowTitle(s: SavedSearch, t: Translate = english): string {
  const detail = savedDetail(s, t);
  return detail
    ? t("Apply this saved search: {name} · {detail}", { name: s.name, detail })
    : t("Apply this saved search: {name}", { name: s.name });
}

/** The whole Library filter a saved search puts back: one saved before the
 *  Edits filter existed sets Edits to All. */
export function restoredFilter(s: SavedSearch): LibraryFilter {
  return { ...s.filter, edited: s.filter.edited ?? "any" };
}

/** An id no entry in `list` uses. The fallback is for a runtime without
 *  crypto.randomUUID (an insecure context). */
export function newSearchId(list: readonly SavedSearch[]): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const used = new Set(list.map((s) => s.id));
  let n = list.length;
  while (used.has(`s_${n}`)) n += 1;
  return `s_${n}`;
}

export function withSavedSearch(list: readonly SavedSearch[], fields: Omit<SavedSearch, "id">): SavedSearch[] {
  return [...list, { id: newSearchId(list), ...fields }];
}

export function withoutSavedSearch(list: readonly SavedSearch[], id: string): SavedSearch[] {
  return list.filter((s) => s.id !== id);
}
