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
		headlineHint: '"We can fix every..." headline rotation on New Session page: loop forever or just play once.',
		off: "Off",
		ambient: "Ambient",
		interactive: "Interactive",
		loop: "Loop",
		once: "Once",
	},
});

/**
 * omarchy.org's four hero phrases. The rotation deletes back to the front they share — "We can fix every" — so a
 * change here should keep that front, or the deletion becomes a full retype and the effect goes.
 */
export const PHRASES = [
	"We can fix every paper cut",
	"We can fix everything",
	"We can fix every missing app",
	"We can fix every incompatibility",
] as const;
