//#region src/runtime.ts
let _react = null;
let _api = null;
function initRuntime(api) {
	_react = api.react;
	_api = api;
}
/** The scoped SafelightAPI captured at activate(). */
function api() {
	if (!_api) throw new Error("[library-search] api used before activate()");
	return _api;
}
/** The app's React namespace (createElement, useState, useEffect, useRef, …). */
function R() {
	if (!_react) throw new Error("[library-search] runtime used before activate()");
	return _react;
}
/** createElement shorthand. */
function h(type, props, ...children) {
	return R().createElement(type, props, ...children);
}
//#endregion
//#region src/search-store.ts
/** The bar after a toggle: opening keeps the box, closing empties it. */
function toggled(s) {
	return s.visible ? {
		visible: false,
		query: ""
	} : {
		visible: true,
		query: s.query
	};
}
/** The shortcut's toggle: the bar lives in the Library, so elsewhere it does nothing. */
function toggledFrom(s, module) {
	return module === "library" ? toggled(s) : s;
}
/** The bar after applying a saved search: a query that narrows the grid is
*  always shown, never left filtering from a closed bar. */
function applied(s, query, active) {
	return {
		visible: s.visible || active,
		query
	};
}
let store = null;
function initSearchStore(api) {
	store = api.stores.create((set) => ({
		query: "",
		setQuery: (q) => set({ query: q }),
		visible: false,
		setVisible: (v) => set({ visible: v }),
		toggle: () => set(toggled),
		toggleIn: (module) => set((s) => toggledFrom(s, module)),
		apply: (query, active) => set((s) => applied(s, query, active))
	}));
	return store;
}
function searchStore() {
	if (!store) throw new Error("[library-search] search store used before activate()");
	return store;
}
//#endregion
//#region src/query.ts
const EDIT_FIELDS = /* @__PURE__ */ new Set(["edited", "edit"]);
const YES = /* @__PURE__ */ new Set([
	"yes",
	"y",
	"true"
]);
const NO = /* @__PURE__ */ new Set([
	"no",
	"n",
	"false"
]);
const TYPE_SYNONYMS = {
	jpg: ["jpeg"],
	jpeg: ["jpg"],
	tif: ["tiff"],
	tiff: ["tif"]
};
/** Build a matcher from a raw query. Empty/whitespace matches everything.
*  Without `editedAt` (a Safelight older than 3.2.6), an edited: term matches
*  nothing; without `isRawName`, type:raw and a bare raw match nothing. */
function buildMatcher(raw, editedAt, isRawName) {
	const tokens = tokenize(raw);
	if (tokens.length === 0) return () => true;
	const clauses = tokens.map((token) => compileToken(token, editedAt, isRawName));
	return (photo) => clauses.every((c) => c(photo));
}
/** Whether a query has an edited: term, so its matcher reads edit times. */
function queryReadsEdits(raw) {
	return tokenize(raw).some((token) => {
		const colon = token.indexOf(":");
		return colon > 0 && colon < token.length - 1 && EDIT_FIELDS.has(token.slice(0, colon).toLowerCase());
	});
}
/** True when a query actually constrains anything (drives the active styling). */
function isQueryActive(raw) {
	return tokenize(raw).length > 0;
}
function tokenize(raw) {
	return raw.trim().split(/\s+/).filter(Boolean);
}
function compileToken(token, editedAt, isRawName) {
	const colon = token.indexOf(":");
	if (colon > 0) {
		const field = token.slice(0, colon).toLowerCase();
		const value = token.slice(colon + 1);
		if (value) {
			if (EDIT_FIELDS.has(field)) return editClause(value, editedAt);
			const clause = compileField(field, value, isRawName);
			if (clause) return clause;
			return freeText(value, isRawName);
		}
	}
	return freeText(token, isRawName);
}
function compileField(field, value, isRawName) {
	switch (field) {
		case "filename":
		case "file":
		case "name": return (p) => incl(p.filename, value);
		case "keyword":
		case "keywords":
		case "kw": return (p) => p.keywords.some((k) => incl(k, value));
		case "camera":
		case "make":
		case "model": return (p) => incl(p.exif.cameraMake, value) || incl(p.exif.cameraModel, value);
		case "lens": return (p) => incl(p.exif.lens, value);
		case "type":
		case "mime":
		case "ext": return typeClause(value, isRawName);
		case "label":
		case "colour":
		case "color": return (p) => p.colorLabel === value.toLowerCase();
		case "iso": return numClause(value, (p) => p.exif.iso);
		case "focal":
		case "focallength":
		case "mm": return numClause(value, (p) => p.exif.focalLength);
		case "date":
		case "day": return (p) => dateStr(p).includes(value.toLowerCase());
		default: return null;
	}
}
function editClause(value, editedAt) {
	if (!editedAt) return () => false;
	const v = value.toLowerCase();
	if (YES.has(v)) return (p) => editedAt(p.id) !== void 0;
	if (NO.has(v)) return (p) => editedAt(p.id) === void 0;
	return (p) => {
		const t = editedAt(p.id);
		return t !== void 0 && localDate(t).includes(v);
	};
}
function typeClause(value, isRawName) {
	const v = value.toLowerCase().replace(/^\./, "");
	if (v === "raw") return isRawName ? (p) => isRawName(p.filename) : () => false;
	const needles = [v, ...TYPE_SYNONYMS[v] ?? []];
	return (p) => {
		const ext = extension(p.filename);
		return needles.some((n) => incl(p.mimeType, n) || ext.includes(n));
	};
}
function incl(hay, needle) {
	return !!hay && hay.toLowerCase().includes(needle.toLowerCase());
}
function extension(filename) {
	const dot = filename.lastIndexOf(".");
	return dot === -1 ? "" : filename.slice(dot + 1).toLowerCase();
}
function freeText(token, isRawName) {
	const t = token.toLowerCase();
	return (p) => blob(p, isRawName).includes(t);
}
/** Searchable text for bare tokens: filename + keywords + a few EXIF facets,
*  encoded so "300mm", "iso6400", "6400" and "2024-06" all hit. */
function blob(p, isRawName) {
	const e = p.exif;
	return [
		p.filename,
		p.keywords.join(" "),
		p.mimeType,
		isRawName?.(p.filename) ? "raw" : "",
		p.colorLabel === "none" ? "" : p.colorLabel,
		e.cameraMake,
		e.cameraModel,
		e.lens,
		e.focalLength != null ? `${e.focalLength}mm` : "",
		e.iso != null ? `iso${e.iso} ${e.iso}` : "",
		dateStr(p)
	].filter(Boolean).join(" ").toLowerCase();
}
function numClause(value, get) {
	const cmp = parseNum(value);
	return (p) => {
		const n = get(p);
		return n != null && cmp(n);
	};
}
/** Parse ">3200", ">=3200", "<800", "=300", "300", "300mm", or "200-300". An
*  unparseable value never matches numerically. */
function parseNum(value) {
	const range = value.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/);
	if (range) {
		const lo = Number(range[1]);
		const hi = Number(range[2]);
		return (n) => n >= lo && n <= hi;
	}
	const m = value.match(/^(>=|<=|>|<|=)?\s*(\d+(?:\.\d+)?)\s*[a-z]*$/i);
	if (!m) return () => false;
	const target = Number(m[2]);
	switch (m[1]) {
		case ">": return (n) => n > target;
		case ">=": return (n) => n >= target;
		case "<": return (n) => n < target;
		case "<=": return (n) => n <= target;
		default: return (n) => n === target;
	}
}
/** Local YYYY-MM-DD for the capture date, or "" if unknown. */
function dateStr(p) {
	return p.dateCreated ? localDate(p.dateCreated) : "";
}
/** Local YYYY-MM-DD for a time in ms, or "" for an invalid one. */
function localDate(t) {
	const d = new Date(t);
	if (Number.isNaN(d.getTime())) return "";
	const mm = String(d.getMonth() + 1).padStart(2, "0");
	const dd = String(d.getDate()).padStart(2, "0");
	return `${d.getFullYear()}-${mm}-${dd}`;
}
//#endregion
//#region src/sort.ts
const PREFIX = "com.safelight.advanced-library-sort";
/** Kept last, blanks lead the ascending comparator while descending, so the flip ends with them. */
function blanksLead(keepLast, direction) {
	return keepLast && direction === "desc";
}
function blankOrder(aBlank, bBlank, lead) {
	if (aBlank && bBlank) return 0;
	if (!aBlank && !bBlank) return null;
	const sign = lead() ? -1 : 1;
	return aBlank ? sign : -sign;
}
function text(get, lead) {
	return (a, b) => {
		const av = (get(a) ?? "").trim().toLowerCase();
		const bv = (get(b) ?? "").trim().toLowerCase();
		return blankOrder(!av, !bv, lead) ?? av.localeCompare(bv);
	};
}
function num(get, lead) {
	return (a, b) => {
		const av = get(a);
		const bv = get(b);
		if (av == null || bv == null) return blankOrder(av == null, bv == null, lead) ?? 0;
		return av - bv;
	};
}
function cameraName(p) {
	return `${p.exif.cameraMake ?? ""} ${p.exif.cameraModel ?? ""}`.trim();
}
/** The four sorts; `lead` decides where blanks go, read on every compare. */
function buildSorts(lead) {
	return [
		{
			id: `${PREFIX}.camera`,
			label: "Camera",
			compare: text(cameraName, lead),
			reads: ["exif"]
		},
		{
			id: `${PREFIX}.lens`,
			label: "Lens",
			compare: text((p) => p.exif.lens, lead),
			reads: ["exif"]
		},
		{
			id: `${PREFIX}.focal`,
			label: "Focal length",
			compare: num((p) => p.exif.focalLength, lead),
			reads: ["exif"]
		},
		{
			id: `${PREFIX}.iso`,
			label: "ISO",
			compare: num((p) => p.exif.iso, lead),
			reads: ["exif"]
		}
	];
}
buildSorts(() => false);
//#endregion
//#region src/icons.ts
/** Magnifier sized to `size` px. Colour is inherited (currentColor). */
function searchIcon(size = 14) {
	return h("svg", {
		viewBox: "0 0 24 24",
		width: size,
		height: size,
		fill: "none",
		stroke: "currentColor",
		strokeWidth: 2,
		strokeLinecap: "round",
		strokeLinejoin: "round",
		"aria-hidden": "true",
		style: {
			display: "block",
			flexShrink: 0
		}
	}, h("circle", {
		cx: 11,
		cy: 11,
		r: 7
	}), h("line", {
		x1: 21,
		y1: 21,
		x2: 16.65,
		y2: 16.65
	}));
}
//#endregion
//#region src/shortcut.ts
const ID = "com.safelight.advanced-library-sort";
const TOGGLE_SEARCH_ACTION = `${ID}.focus`;
/** "Label (Combo)", or the label alone when the action is unbound. */
function withShortcut(label, combo) {
	return combo ? `${label} (${combo})` : label;
}
/** Action `actionId`'s live combo, re-rendering the caller when it is rebound. */
function useShortcut(keys, actionId) {
	keys.stores.useKeybindings((s) => s.overrides[actionId]);
	return keys.keybindings.getBinding(actionId);
}
//#endregion
//#region src/SearchBar.ts
function SearchBar() {
	const ui = api().ui;
	const tokens = ui.tokens;
	const react = R();
	const store = searchStore();
	const query = store((s) => s.query);
	const setQuery = store((s) => s.setQuery);
	const visible = store((s) => s.visible);
	const setVisible = store((s) => s.setVisible);
	const fieldRef = react.useRef(null);
	const combo = useShortcut(api(), TOGGLE_SEARCH_ACTION);
	const t = api().i18n.useT();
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
	const field = h("div", {
		ref: fieldRef,
		style: {
			position: "relative",
			display: "flex",
			alignItems: "center",
			width: "20rem",
			maxWidth: "100%"
		}
	}, h("span", { style: {
		position: "absolute",
		left: "9px",
		top: "50%",
		transform: "translateY(-50%)",
		display: "flex",
		color: tokens.textMuted,
		pointerEvents: "none"
	} }, searchIcon(14)), h(ui.TextInput, {
		value: query,
		onChange: setQuery,
		placeholder: t("Search in library…"),
		title: t("Search filename, keywords, camera, lens, ISO, date. Try: heron 300mm · lens:70-300 · iso:>3200 · date:2024-06"),
		onKeyDown: (e) => {
			if (e.key === "Escape") if (query) setQuery("");
			else close();
		},
		style: {
			paddingLeft: 28,
			paddingRight: 26
		}
	}), active ? h(ui.Button, {
		variant: "ghost",
		size: "icon",
		onClick: () => setQuery(""),
		title: t("Clear text (Esc)"),
		"aria-label": t("Clear search text"),
		style: {
			position: "absolute",
			right: 4,
			top: "50%",
			transform: "translateY(-50%)"
		}
	}, "×") : null);
	const closeButton = h(ui.Button, {
		variant: "ghost",
		size: "icon",
		onClick: close,
		title: withShortcut(t("Close search"), combo),
		"aria-label": t("Close search")
	}, "×");
	return h("div", { style: {
		display: "flex",
		alignItems: "center",
		justifyContent: "space-between",
		gap: "8px",
		padding: "6px 12px",
		borderBottom: `1px solid ${tokens.borderSubtle}`,
		background: tokens.surface1
	} }, field, closeButton);
}
//#endregion
//#region src/SearchToggle.ts
function SearchToggle() {
	const ui = api().ui;
	const store = searchStore();
	const visible = store((s) => s.visible);
	const toggle = store((s) => s.toggle);
	const combo = useShortcut(api(), TOGGLE_SEARCH_ACTION);
	const t = api().i18n.useT();
	return h(ui.ToolbarButton, {
		onClick: toggle,
		title: withShortcut(visible ? t("Close the library search") : t("Search the library"), combo),
		"aria-label": t("Toggle library search"),
		active: visible
	}, t("Search"));
}
//#endregion
//#region src/saved-searches.ts
/** The English key itself with its placeholders filled, as Safelight shows a
*  key no locale file has: the text of helpers called without a translator. */
const english = (key, values) => key.replace(/\{(\w+)\}/g, (token, name) => values?.[name] === void 0 ? token : String(values[name]));
const RATING_OP_SYMBOL = {
	lt: "<",
	lte: "≤",
	gt: ">",
	gte: "≥",
	eq: "=",
	neq: "≠"
};
/** Between a summary's parts. A native tooltip keeps every space, so a wider
*  gap there would not match the row label, where HTML collapses it. */
const SUMMARY_SEPARATOR = " · ";
/** How a summary names each filter value, keyed for translation. */
const SUMMARY_WORDS = {
	flag: {
		pick: "pick",
		reject: "reject"
	},
	label: {
		none: "none",
		red: "red",
		yellow: "yellow",
		green: "green",
		blue: "blue",
		purple: "purple"
	},
	edited: {
		edited: "edited",
		unedited: "unedited"
	}
};
/** Short human summary of a filter, e.g. "≥3★ · red · edited"; "" while it
*  narrows nothing. */
function filterSummary(f, t = english) {
	const parts = [];
	if (f.rating > 0 || f.ratingOp !== "gte") parts.push(`${RATING_OP_SYMBOL[f.ratingOp] ?? "≥"}${f.rating}★`);
	if (f.flag !== "any") parts.push(t(SUMMARY_WORDS.flag[f.flag]));
	if (f.label !== "any") parts.push(t(SUMMARY_WORDS.label[f.label]));
	if (f.keywords.length) parts.push(f.keywords.join(", "));
	if (f.edited && f.edited !== "any") parts.push(t(SUMMARY_WORDS.edited[f.edited]));
	return parts.join(SUMMARY_SEPARATOR);
}
const ALL_PHOTOS = "all photos";
/** The muted text after a row's name, leaving out what only repeats the name
*  (a search saved without a name of its own is named after its query). */
function savedDetail(s, t = english) {
	const name = s.name.trim();
	const parts = [s.query.trim(), filterSummary(s.filter, t)].filter(Boolean);
	const all = t(ALL_PHOTOS);
	if (parts.length === 0) return name === all ? "" : all;
	return parts.filter((p) => p !== name).join(SUMMARY_SEPARATOR);
}
/** A row's tooltip: the row's own text in full, since a long name is cut off. */
function savedRowTitle(s, t = english) {
	const detail = savedDetail(s, t);
	return detail ? t("Apply this saved search: {name} · {detail}", {
		name: s.name,
		detail
	}) : t("Apply this saved search: {name}", { name: s.name });
}
/** The whole Library filter a saved search puts back: one saved before the
*  Edits filter existed sets Edits to All. */
function restoredFilter(s) {
	return {
		...s.filter,
		edited: s.filter.edited ?? "any"
	};
}
/** An id no entry in `list` uses. The fallback is for a runtime without
*  crypto.randomUUID (an insecure context). */
function newSearchId(list) {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
	const used = new Set(list.map((s) => s.id));
	let n = list.length;
	while (used.has(`s_${n}`)) n += 1;
	return `s_${n}`;
}
function withSavedSearch(list, fields) {
	return [...list, {
		id: newSearchId(list),
		...fields
	}];
}
function withoutSavedSearch(list, id) {
	return list.filter((s) => s.id !== id);
}
//#endregion
//#region src/SmartSearches.ts
const KEY = "savedSearches";
function load() {
	const raw = api().settings.get(KEY, []);
	return Array.isArray(raw) ? raw : [];
}
function save(list) {
	api().settings.set(KEY, list);
}
function SmartSearchesPanel() {
	const ui = api().ui;
	const tokens = ui.tokens;
	const t = api().i18n.useT();
	const react = R();
	const [list, setList] = react.useState(load);
	const [name, setName] = react.useState("");
	react.useEffect(() => {
		return api().settings.onChange((key) => {
			if (key === KEY) setList(load());
		});
	}, []);
	const liveQuery = searchStore()((s) => s.query);
	const searching = searchStore()((s) => s.visible);
	const toggleSearch = searchStore()((s) => s.toggle);
	const combo = useShortcut(api(), TOGGLE_SEARCH_ACTION);
	const liveFilter = api().stores.useUIStore((s) => s.filter);
	const canSave = isQueryActive(liveQuery) || filterSummary(liveFilter) !== "";
	const commit = (next) => {
		setList(next);
		save(next);
	};
	const onSave = () => {
		commit(withSavedSearch(list, {
			name: name.trim() || liveQuery.trim() || filterSummary(liveFilter, t) || t("Untitled search"),
			query: liveQuery,
			filter: liveFilter
		}));
		setName("");
	};
	const onApply = (s) => {
		searchStore().getState().apply(s.query, isQueryActive(s.query));
		api().stores.useUIStore.getState().setFilter(restoredFilter(s));
	};
	const onDelete = (id) => {
		commit(withoutSavedSearch(list, id));
	};
	return h(ui.Stack, {
		gap: 8,
		style: { padding: 12 }
	}, h(ui.Row, {
		gap: 4,
		align: "stretch"
	}, h(ui.ToolbarButton, {
		onClick: toggleSearch,
		title: withShortcut(searching ? t("Close the library search") : t("Search the library"), combo),
		"aria-label": t("Toggle library search"),
		active: searching
	}, searchIcon(13)), h(ui.TextInput, {
		value: name,
		onChange: setName,
		placeholder: t("Name this search…"),
		onKeyDown: (e) => {
			if (e.key === "Enter" && canSave) onSave();
		},
		style: {
			flex: 1,
			minWidth: 0
		}
	}), h(ui.Button, {
		variant: "secondary",
		size: "sm",
		onClick: onSave,
		disabled: !canSave,
		title: canSave ? t("Save the current search + filters") : combo ? t("Search the library ({combo}) or set a filter first", { combo }) : t("Search the library or set a filter first")
	}, t("Save"))), list.length === 0 ? null : h(ui.List, { ariaLabel: t("Saved searches") }, ...list.map((s) => {
		const detail = savedDetail(s, t);
		return h(ui.ListRow, {
			key: s.id,
			leading: h("span", { style: {
				display: "flex",
				color: tokens.textMuted
			} }, searchIcon(12)),
			label: detail ? h(react.Fragment, null, s.name, h("span", { style: { color: tokens.textMuted } }, `${SUMMARY_SEPARATOR}${detail}`)) : s.name,
			onClick: () => onApply(s),
			title: savedRowTitle(s, t),
			onRemove: () => onDelete(s.id),
			removeLabel: t("Delete {name}", { name: s.name })
		});
	})));
}
//#endregion
//#region src/settings.ts
const BLANKS_LAST_KEY = "blanksLast";
const settingsContribution = {
	title: "Advanced Library Sort",
	fields: [{
		key: BLANKS_LAST_KEY,
		label: "Always sort photos missing the info last",
		hint: "For Camera, Lens, Focal length and ISO. Off, they follow the sort direction, as Captured does.",
		type: "boolean",
		default: false
	}]
};
//#endregion
//#region src/index.ts
const GRID_FILTER_ID = `${ID}.filter`;
const DEBOUNCE_MS = 150;
let stopSettings = null;
function activate(api) {
	initRuntime(api);
	const store = initSearchStore(api);
	let keepBlanksLast = api.settings.get(BLANKS_LAST_KEY, false);
	const sorts = buildSorts(() => blanksLead(keepBlanksLast, api.stores.useUIStore.getState().sortDirection));
	const registerSorts = () => {
		for (const sort of sorts) api.registerLibrarySort(sort);
	};
	registerSorts();
	api.registerSettings(settingsContribution);
	stopSettings = api.settings.onChange((key, value) => {
		if (key !== "blanksLast") return;
		keepBlanksLast = value === true;
		registerSorts();
	});
	const applyFilter = () => {
		const { query } = store.getState();
		api.registerGridFilter({
			id: GRID_FILTER_ID,
			test: buildMatcher(query, api.catalog.editedAt, api.library.isRawName),
			reads: isQueryActive(query) ? void 0 : [],
			readsEdits: queryReadsEdits(query),
			onClear: () => store.getState().setQuery("")
		});
	};
	applyFilter();
	let timer;
	store.subscribe((s, prev) => {
		if (s.query === prev.query) return;
		if (timer !== void 0) window.clearTimeout(timer);
		timer = window.setTimeout(applyFilter, DEBOUNCE_MS);
	});
	api.registerSlot({
		id: `${ID}.bar`,
		slot: "library-subbar",
		component: SearchBar,
		order: 0
	});
	api.registerSlot({
		id: `${ID}.toggle`,
		slot: "library-toolbar",
		component: SearchToggle,
		order: 90
	});
	api.registerKeybinding({
		id: TOGGLE_SEARCH_ACTION,
		label: "Toggle library search",
		category: "Library",
		defaultCombo: "Ctrl+F",
		handler: () => store.getState().toggleIn(api.stores.useUIStore.getState().activeModule)
	});
	api.registerPanel({
		id: `${ID}.smart`,
		title: "Smart Searches",
		component: SmartSearchesPanel,
		defaultDock: {
			module: "library",
			direction: "left",
			order: 20,
			height: 220
		}
	});
}
function deactivate() {
	stopSettings?.();
	stopSettings = null;
}
//#endregion
export { activate, deactivate };
