// What both facets share: a palette's fifteen source colours, what the picker's values mean, and the person's own
// choices. The preferences are declared here (shared code) and registered on the server; the page reads and writes them.

import { oneOf, str } from "@earendil-works/pi-roam/v1";
import { themesPlugin } from "./plugin.ts";

/** A colour scheme: what `pi.chrome.theme` takes, minus `system`. */
export type Scheme = "light" | "dark";

/**
 * One theme's fifteen source colours, in Omarchy's own slots.
 *
 * These are what a theme *is* in this package: the three background layers, the two borders, the three text steps, the
 * brand and its ink, the input field, and the three state colours. `tokens.ts` is what they become on Pi Roam; nothing
 * else reads them.
 */
export type Palette = {
	readonly bg: string;
	readonly bgDeep: string;
	readonly surface: string;
	readonly surface2: string;
	readonly fieldBg: string;
	readonly borderSubtle: string;
	readonly borderStrong: string;
	readonly text: string;
	readonly textSecondary: string;
	readonly textMuted: string;
	readonly brand: string;
	readonly brandInk: string;
	readonly error: string;
	readonly success: string;
	readonly warn: string;
};

/** One theme as the picker lists it: its slug, its name, the scheme it declares, and its colours. */
export type ThemeEntry = {
	readonly id: string;
	readonly name: string;
	readonly scheme: Scheme;
	readonly palette: Palette;
	/** Whether the machine owns this theme (a `colors.toml` read off disk) rather than this package. */
	readonly custom?: boolean;
};

/** A theme installed on the machine, as the server reads it: its slug, name, and its `colors.toml` as key/value pairs. */
export type InstalledTheme = {
	readonly slug: string;
	readonly name: string;
	/** The file's own keys, underscores intact (`bright_green`), read by `desktop-palette.ts` on the page. */
	readonly colors: Record<string, string>;
};

/** What `/x/omaroam.themes/themes` answers: the machine's themes, and how many could not be read at all. */
export type ThemeCatalogue = {
	installed: InstalledTheme[];
	unreadable: number;
};

/**
 * The palette a light UI wears, and the palette a dark one wears.
 *
 * One slot per scheme, because the two are never both in force: a dark palette is only ever painted over a dark UI.
 * A value is a theme's slug, or one of the two words below.
 */
export const LIGHT_PALETTE = themesPlugin.preference<string>("light-palette", {
	version: 1,
	schema: str({ max: 128 }),
	default: "desktop",
});

/** The palette a dark UI wears; see `LIGHT_PALETTE`. */
export const DARK_PALETTE = themesPlugin.preference<string>("dark-palette", {
	version: 1,
	schema: str({ max: 128 }),
	default: "desktop",
});

/** Corner shape for the whole page: Omarchy's squircle, or its square. */
export const CORNERS = themesPlugin.preference<"squircle" | "square">("corners", {
	version: 1,
	schema: oneOf("squircle", "square"),
	default: "square",
});

/** `/x/omaroam.themes/themes`: the themes on the Pi's machine, which a page cannot list for itself. */
export const THEMES_PATH = themesPlugin.route("themes");

/** A palette value meaning "whatever the Omarchy desktop is wearing", falling back to `AUTOMATIC` with no desktop. */
export const FOLLOW_DESKTOP = "desktop";

/** A palette value meaning "Pi Roam's own palette" — the Appearance row's, with no Omarchy colours over it. */
export const PI_PALETTE = "pi";
