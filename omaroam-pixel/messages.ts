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
 * What stands before the typed tail: Pi Roam's own question, kept whole, with the Omarchy verb hung on it. It is
 * never typed and never deleted, so the heading always reads as a question even mid-rotation.
 */
export const PREFIX = "What do you want to do? Fix every";

/**
 * The tails the rotation types. Each carries its own join to the fixed front — a space, or nothing at all for
 * "everything" — so the seam is spelled where it belongs and the front stays whole.
 */
export const PHRASES = [" paper cut?", "thing?", " missing app?", " incompatibility?"] as const;
