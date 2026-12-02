// Tests for the extension's Preferences section.
// Run with: node --experimental-strip-types src/settings.test.ts

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BLANKS_LAST_KEY, settingsContribution } from "./settings.ts";

const manifest = JSON.parse(readFileSync(new URL("../safelight.json", import.meta.url), "utf8"));

// Preferences heads the section with its title, falling back to the raw
// extension id, so the section is named for the extension as the README says.
assert.equal(settingsContribution.title, manifest.name);
assert.equal(settingsContribution.title, "Advanced Library Sort");

assert.deepEqual(
  settingsContribution.fields.map((f) => f.key),
  [BLANKS_LAST_KEY],
);

console.log("settings tests passed");
