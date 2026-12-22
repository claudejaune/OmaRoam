// What both facets share: the two switches the person has, and what each of their values means.
//
// There is no kind here. OmaSeek's pixel plugin stored its two switches in `localStorage` because the harness it ran in
// had nowhere else to put a plugin's own choice; Pi Roam has preferences, so these are preferences and they follow the
// person across machines the way the themes plugin's do.

import { oneOf } from "@earendil-works/pi-roam/v1";
import { pixelPlugin } from "./plugin.ts";

/** What the start screen's pixel field does. */
export const FIELD_MODES = ["off", "ambient", "interactive"] as const;
export type FieldMode = (typeof FIELD_MODES)[number];

/** What the start screen's headline does. */
export const HEADLINE_MODES = ["off", "loop", "once"] as const;
export type HeadlineMode = (typeof HEADLINE_MODES)[number];

/**
 * The pixel field behind the start composer.
 *
 * `off` runs no canvas at all; `ambient` is the drifting lattice on its own; `interactive` adds the cursor's glow and
 * the press that stamps the Omarchy mark. The two live modes are one field with different ears, so switching between
 * them remounts it — which is also how it picks up a palette the themes plugin just changed.
 */
export const FIELD = pixelPlugin.preference<FieldMode>("field", {
	version: 1,
	schema: oneOf(...FIELD_MODES),
	default: "interactive",
});

/**
 * The headline's typewriter.
 *
 * `loop` is omarchy.org's rotation — type a phrase, hold, delete back to the front the phrases share, type on to the
 * next, forever. `once` types one phrase, chosen at random, and stops. `off` leaves Pi Roam's own headline alone,
 * which is the choice OmaSeek never offered: its harness's headline was decoration, and this one asks a question.
 */
export const HEADLINE = pixelPlugin.preference<HeadlineMode>("headline", {
	version: 1,
	schema: oneOf(...HEADLINE_MODES),
	default: "loop",
});
