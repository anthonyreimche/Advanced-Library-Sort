// Ids shared by the keybinding and the controls that name it, and the label
// helpers that show the live combo, so a rebound key reads correctly.

import type { SafelightAPI } from "./safelight";

export const ID = "com.safelight.advanced-library-sort";
export const TOGGLE_SEARCH_ACTION = `${ID}.focus`;

/** "Label (Combo)", or the label alone when the action is unbound. */
export function withShortcut(label: string, combo: string): string {
  return combo ? `${label} (${combo})` : label;
}

/** Action `actionId`'s live combo, re-rendering the caller when it is rebound. */
export function useShortcut(keys: Pick<SafelightAPI, "stores" | "keybindings">, actionId: string): string {
  keys.stores.useKeybindings((s) => s.overrides[actionId]);
  return keys.keybindings.getBinding(actionId);
}
