// The texts people read on this plugin's page, and the phrases the headline types.
//
// The phrases are content, not chrome, so they live with the messages rather than in the engine: omarchy.org's hero
// rotates four of them, and the rotation only works because all four begin with the same front.

import { pixelPlugin } from "./plugin.ts";

export const messages = pixelPlugin.messages({
	en: {
		section: "Omarchy pixel",
		hint: "The omarchy.org hero, on Pi Roam's start screen: a dithered pixel field behind the composer, and the headline that types itself.",
		field: "Pixel field",
		fieldHint:
			"The drifting lattice behind the composer. Interactive adds the glow under the cursor and the mark a press stamps.",
		headline: "Headline",
		headlineHint: "“We can fix every…” typed in rotation. Off leaves Pi Roam's own question alone.",
		off: "Off",
		ambient: "Ambient",
		interactive: "Interactive",
		loop: "Loop",
		once: "Once",
	},
	de: {
		section: "Omarchy-Pixel",
		hint: "Der omarchy.org-Hero auf Pi Roams Startbildschirm: ein Raster aus Pixeln hinter dem Composer, und die Überschrift, die sich selbst tippt.",
		field: "Pixel-Feld",
		fieldHint:
			"Das treibende Raster hinter dem Composer. Interaktiv ergänzt den Schein unter dem Cursor und das Zeichen, das ein Druck prägt.",
		headline: "Überschrift",
		headlineHint: "„We can fix every…“ in der Wiederholung. Aus lässt Pi Roams eigene Frage in Ruhe.",
		off: "Aus",
		ambient: "Umgebung",
		interactive: "Interaktiv",
		loop: "Schleife",
		once: "Einmal",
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
