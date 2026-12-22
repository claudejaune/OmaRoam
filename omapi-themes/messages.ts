// The texts people read on this plugin's page. They are OmaSeek's, word for word: a picker that has been translated
// into friendlier language is a picker that no longer matches the screenshots and habits people came with.

import { themesPlugin } from "./plugin.ts";

export const messages = themesPlugin.messages({
	en: {
		section: "OmaThemes",
		scheme: "Scheme",
		light: "Light",
		dark: "Dark",
		// The chip renames itself, because it is the one control whose meaning the desktop changes: with Theme Sync on
		// the page it follows the desktop's theme, not the browser's, and "System" would promise the wrong thing.
		system: "System",
		omarchy: "Omarchy",
		followHint: "Automatically change based on current Omarchy theme",
		corners: "Corners",
		squircle: "Squircle",
		square: "Square",
		themes: "Themes",
		themesWord: "themes",
		installedWord: "installed",
		unreadableWord: "unreadable",
		automatic: "automatic",
		active: "active",
		custom: "custom",
		noteNoReport: "Omarchy Theme Sync has not reported a theme",
		noteNoColors: "the desktop theme reported no colors",
	},
});
