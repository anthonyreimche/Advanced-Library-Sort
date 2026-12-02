// The extension's Preferences section.

import type { SettingsContribution } from "./safelight";

export const BLANKS_LAST_KEY = "blanksLast";

export const settingsContribution: SettingsContribution = {
  title: "Advanced Library Sort",
  fields: [
    {
      key: BLANKS_LAST_KEY,
      label: "Always sort photos missing the info last",
      hint: "For Camera, Lens, Focal length and ISO. Off, they follow the sort direction, as Captured does.",
      type: "boolean",
      default: false,
    },
  ],
};
