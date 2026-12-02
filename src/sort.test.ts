// Tests for the Library sort comparators.
// Run with: node --experimental-strip-types src/sort.test.ts

import { SORTS, blanksLead, buildSorts } from "./sort.ts";
import type { CatalogPhoto, ExifData } from "./safelight";

function photo(id: string, exif: Partial<ExifData>): CatalogPhoto {
  return {
    id,
    filename: id,
    mimeType: "image/x-nikon-nef",
    rating: 0,
    colorLabel: "none",
    flag: "none",
    keywords: [],
    dateCreated: 0,
    dateImported: 0,
    exif: exif as ExifData,
  } as CatalogPhoto;
}

function find(idSuffix: string) {
  const def = SORTS.find((s) => s.id.endsWith(idSuffix));
  if (!def) throw new Error(`no sort ${idSuffix}`);
  return def;
}

// Ascending order of ids when sorted by `idSuffix`.
function order(idSuffix: string, photos: CatalogPhoto[]): string[] {
  return [...photos].sort(find(idSuffix).compare).map((p) => p.id);
}

let passed = 0;
let failed = 0;
function check(name: string, got: string[], expected: string[]) {
  const ok = got.length === expected.length && got.every((v, i) => v === expected[i]);
  if (ok) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.log(`  ✗ ${name} — got [${got}], expected [${expected}]`);
  }
}

console.log("sort comparators:");

// Camera: by make+model, blanks last.
const cams = [
  photo("sony", { cameraMake: "Sony", cameraModel: "A7 IV" }),
  photo("nikon", { cameraMake: "Nikon", cameraModel: "D5300" }),
  photo("none", {}),
  photo("canon", { cameraMake: "Canon", cameraModel: "R5" }),
];
check("camera ascending, blanks last", order("camera", cams), [
  "canon",
  "nikon",
  "sony",
  "none",
]);

// Lens: alphabetical, blanks last.
const lenses = [
  photo("tele", { lens: "70-300mm f/4.5-6.3" }),
  photo("none", {}),
  photo("wide", { lens: "24-70mm f/2.8" }),
];
check("lens ascending, blanks last", order("lens", lenses), ["wide", "tele", "none"]);

// Focal length: numeric, blanks last.
const focals = [
  photo("f300", { focalLength: 300 }),
  photo("f50", { focalLength: 50 }),
  photo("none", {}),
  photo("f135", { focalLength: 135 }),
];
check("focal numeric, blanks last", order("focal", focals), [
  "f50",
  "f135",
  "f300",
  "none",
]);

// ISO: numeric, blanks last.
const isos = [
  photo("hi", { iso: 6400 }),
  photo("lo", { iso: 100 }),
  photo("mid", { iso: 800 }),
];
check("iso numeric", order("iso", isos), ["lo", "mid", "hi"]);

// All four sorts are registered with distinct ids/labels.
check(
  "four sorts registered",
  SORTS.map((s) => s.label),
  ["Camera", "Lens", "Focal length", "ISO"],
);

// Each sort compares EXIF values only, and says so: the Library then sorts
// again for an EXIF change, not for every rating or flag.
check(
  "every sort declares it reads exif",
  SORTS.map((s) => s.reads.join()),
  ["exif", "exif", "exif", "exif"],
);

// Blanks follow the direction by default: descending (the comparator flipped)
// puts them first, as core's own sorts do.
function flipped(defs: typeof SORTS, idSuffix: string, photos: CatalogPhoto[]): string[] {
  const def = defs.find((s) => s.id.endsWith(idSuffix));
  if (!def) throw new Error(`no sort ${idSuffix}`);
  return [...photos].sort((a, b) => -def.compare(a, b)).map((p) => p.id);
}
check("camera descending, blanks follow the direction", flipped(SORTS, "camera", cams), [
  "none",
  "sony",
  "nikon",
  "canon",
]);

// With blanks kept last, the comparator leads with them while descending, so
// the flip leaves them at the end in either direction.
let descending = false;
const keepLast = buildSorts(() => descending);
check(
  "camera ascending, blanks kept last",
  [...cams].sort(keepLast[0].compare).map((p) => p.id),
  ["canon", "nikon", "sony", "none"],
);
descending = true;
check("camera descending, blanks kept last", flipped(keepLast, "camera", cams), ["sony", "nikon", "canon", "none"]);
check("lens descending, blanks kept last", flipped(keepLast, "lens", lenses), ["tele", "wide", "none"]);
check("focal descending, blanks kept last", flipped(keepLast, "focal", focals), ["f300", "f135", "f50", "none"]);

// The preference leads with blanks only while it is on and the Library is descending.
check(
  "blanks lead only when kept last and descending",
  [blanksLead(false, "asc"), blanksLead(false, "desc"), blanksLead(true, "asc"), blanksLead(true, "desc")].map(String),
  ["false", "false", "false", "true"],
);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
