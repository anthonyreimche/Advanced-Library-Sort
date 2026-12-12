# Advanced Library Sort

**Find any shot in seconds.** This extension brings camera, lens, focal-length
and ISO sorting and a live search bar to your Safelight Library — so a folder of
thousands of frames becomes something you can actually navigate.

## Sort the way you shoot

Adds four new orders to the Library's sort menu, alongside the built-ins:

- **Camera** — group by camera body (make + model)
- **Lens** — group by the lens used
- **Focal length** — order from widest to longest
- **ISO** — order from cleanest to noisiest

Use the toolbar's direction toggle to flip any of them. Photos missing that
piece of info go to the end in ascending order and to the start in descending
order, as the built-in sorts do. To keep them at the end either way, turn on
*Always sort photos missing the info last* under *Preferences ▸ Extensions ▸
Advanced Library Sort*.

## Search as you type

Click **Search** in the Library toolbar, or the magnifier in the **Advanced
Library Sort** panel, or press **Ctrl+F** in the Library (**Cmd+F** on a Mac;
rebindable under *Preferences ▸ Shortcuts*). Start typing and the grid filters
instantly.

Type plain words to match across filename, keywords, camera, lens, and capture
settings — or target a single field with `field:value`. Multiple terms are
combined, so each one narrows the results further.

| You type | You get |
| --- | --- |
| `heron 300mm` | shots tagged *heron* taken at 300mm |
| `lens:70-300 iso:>3200` | a 70-300 lens, ISO above 3200 |
| `camera:D5300 date:2025-08` | that camera, in August 2025 |
| `filename:DSC_04` | filenames containing *DSC_04* |
| `edited:no label:red` | red-labelled shots you haven't edited yet |
| `edited:2026-11` | shots you last edited in November 2026 |

**Fields:** `filename`, `keyword`, `camera`, `lens`, `type`, `label` (or
`colour`), `iso`, `focal`, `date`, `edited`.

**File type** (`type`, or `ext`): `type:raw` finds every RAW format Safelight
opens, and so does the plain word `raw`. Anything else matches the file extension or its format, so `ext:jpg`,
`type:jpeg`, `type:png`, `ext:arw` and `type:tif` all work.

**Edits** (`edited`, Safelight 3.2.6 and later): `edited:yes` finds the shots
you've edited, `edited:no` the ones you haven't (undoing every step counts as
unedited). Any other value matches the day you last edited it, like `date:`
does for the capture date. To sort by when you last edited, use **Edited** in
the Library's own sort menu.

**Numbers** (`iso`, `focal`) accept ranges and comparisons:
`iso:6400`, `iso:>3200`, `focal:<=50`, `focal:200-300`.

## Save your go-to searches

The **Advanced Library Sort** panel (docked on the left of the Library) keeps
your favourite query and filter combos one click away — *Keepers from this trip*,
*Telephoto wildlife*, *Anything over ISO 6400* — whatever you reach for often.
Click its magnifier to open the search, type, then name it and press **Save**.
Clicking a saved search opens the search bar with its query, so you can always
see what is narrowing the grid.

## Languages

From 1.4.0, on Safelight 3.2.11 or newer, the search bar, the panel, the sorts and Preferences ▸ Advanced Library Sort follow Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text. The query words (`lens:`, `iso:`, `date:` and the rest) stay in English, and a saved search keeps the name it was saved with.

## Privacy

Everything runs locally over the photos already in your catalogue. No indexing
service, no network requests, no data leaves your machine.

---

MIT licensed · by Anthony Reimche
