// The texts people read on this plugin's page.

import { themesPlugin } from "./plugin.ts";

export const messages = themesPlugin.messages({
	en: {
		section: "Omarchy themes",
		hint: "Omarchy's palettes over Pi Roam's own colours. The scheme is the Appearance row's; this is which palette each scheme wears.",
		scheme: "Scheme",
		light: "Light",
		dark: "Dark",
		// The chip renames itself, because it is the one control whose meaning the desktop changes: with Theme Sync on
		// the page it follows the desktop's theme, not the browser's, and "System" would promise the wrong thing.
		system: "System",
		omarchy: "Omarchy",
		followHint: "Automatically change based on the current Omarchy theme",
		corners: "Corners",
		squircle: "Squircle",
		square: "Square",
		themes: "Themes",
		loading: "reading palettes…",
		active: "worn",
		custom: "on this machine",
		automatic: "automatic",
		noteNoReport: "Omarchy Theme Sync has not reported a theme",
		noteNoColors: "the desktop theme reported no colours",
		piPalette: "Pi Roam's own",
		following: "the desktop's own theme",
	},
	de: {
		section: "Omarchy-Themen",
		hint: "Omarchys Paletten über Pi Roams eigene Farben. Das Schema gehört zur Appearance-Zeile; hier entscheidet sich, welche Palette jedes Schema trägt.",
		scheme: "Schema",
		light: "Hell",
		dark: "Dunkel",
		system: "System",
		omarchy: "Omarchy",
		followHint: "Wechselt automatisch nach dem aktuellen Omarchy-Thema",
		corners: "Ecken",
		squircle: "Squircle",
		square: "Eckig",
		themes: "Themen",
		loading: "Paletten werden gelesen…",
		active: "aktiv",
		custom: "auf diesem Rechner",
		automatic: "automatisch",
		noteNoReport: "Omarchy Theme Sync hat kein Thema gemeldet",
		noteNoColors: "das Desktop-Thema lieferte keine Farben",
		piPalette: "Pi Roams eigenes",
		following: "das eigene Thema des Desktops",
	},
});
