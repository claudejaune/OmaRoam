// The texts people read on this plugin's page, and the phrases the headline types.
//
// The texts are OmaSeek's, word for word. The phrases are content, not chrome: omarchy.org's hero rotates four of
// them, and the rotation only works because all four begin with the same front.

import { pixelPlugin } from "./plugin.ts";

export const messages = pixelPlugin.messages({
	en: {
		section: "OmaPixel",
		field: "Pixel field:",
		fieldHint: "Cool pixel animations on the New Session page",
		headline: "Headline:",
		headlineHint: "Pi Roam's own question, with the tail typed in rotation: loop forever or just play once.",
		off: "Off",
		ambient: "Ambient",
		interactive: "Interactive",
		loop: "Loop",
		once: "Once",
	},
});

/**
 * What stands before the typed tail: Pi Roam's own question, kept whole, with the Omarchy verb hung on it.
 */
export const PREFIX = "What do you want to do? Fix ";

/**
 * The tails the rotation types. It deletes back to the front they share — "every" — so a change here should keep that
 * front, or the deletion becomes a full retype and the effect goes.
 */
export const PHRASES = ["every paper cut?", "everything?", "every missing app?", "every incompatibility?"] as const;
