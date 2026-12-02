// Tests for the manifest.
// Run with: node --experimental-strip-types src/manifest.test.ts

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("../safelight.json", import.meta.url), "utf8"));

// The Extensions window matches the store's card to an installed copy it did
// not install itself (a dev folder, an import) through the repository, and
// finds updates there; without it the card offers Install for an installed copy.
assert.equal(manifest.repository, "anthonyreimche/Advanced-Library-Sort");

console.log("manifest.test.ts: all passed");
