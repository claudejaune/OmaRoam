// What the person's three choices actually paint: the scheme in force, the theme it wears, and the one case the picker
// has to explain.
//
// Pure on purpose — every input is passed in, so the rules are testable without a page, a desktop, or Omarchy.
//
// The scheme is Pi Roam's own (`pi.chrome.theme`: System, Light, Dark). This package never overrides it and never
// mirrors it; it answers one question underneath it, which palette that scheme wears. That is the whole reason OmaSeek
// needed its localStorage note, its grace timer and its microtask repair: it was fighting a harness that stored the
// palette and the scheme in one place and kept re-adopting the scheme. Here the two are separate stores by design.

import type { InstalledTheme, Palette, Scheme, ThemeEntry } from "./contract.ts";
import { FOLLOW_DESKTOP, PI_PALETTE } from "./contract.ts";
import { paletteFrom, portAgrees, schemeFrom } from "./desktop-palette.ts";
import { AUTOMATIC, PORTS } from "./palettes.ts";

/** A machine theme's id prefix: its own namespace, so an overlaid copy of a stock slug never collides with the port. */
const LOCAL = "local:";

/** What the picker lists and the applier paints from: the 22 ports and the machine's own themes, in one list. */
export type Catalogue = {
	readonly entries: readonly ThemeEntry[];
	/** How many themes on the machine could not be read at all. */
	readonly unreadable: number;
};

/** The machine's themes, read through the same derivation the live desktop theme goes through. */
export function catalogueFor(installed: readonly InstalledTheme[], unreadable: number): Catalogue {
	const entries: ThemeEntry[] = [...PORTS];
	let skipped = unreadable;
	for (const theme of installed) {
		const palette = paletteFrom(theme.colors);
		if (palette === null) {
			skipped += 1;
			continue;
		}
		entries.push({
			id: `${LOCAL}${theme.slug}`,
			name: theme.name,
			scheme: schemeFrom(theme.colors, null),
			palette,
			custom: true,
		});
	}
	entries.sort((left, right) => left.name.localeCompare(right.name));
	return { entries, unreadable: skipped };
}

/** What the desktop contributes to a choice: Theme Sync's report, and the browser's own scheme. */
export type DesktopState = Pick<
	Choice,
	"desktopLive" | "desktopMode" | "desktopTheme" | "desktopColors" | "desktopInstalled" | "osScheme"
>;

/** Everything `resolve` needs, read by the caller: the person's choices, the desktop's state, and the catalogue. */
export type Choice = {
	/** `pi.chrome.theme`: the scheme the person chose, `system` meaning "the device's, or the desktop's". */
	readonly appearance: "system" | "light" | "dark";
	/** The palette chosen for a light UI, and for a dark one: a slug, `desktop`, or `pi`. */
	readonly light: string;
	readonly dark: string;
	/** The desktop as Theme Sync reports it, and its colours where it has them. */
	readonly desktopLive: boolean;
	readonly desktopMode: "light" | "dark" | null;
	readonly desktopTheme: string;
	readonly desktopColors: Readonly<Record<string, string>> | null;
	/** Whether the extension is on the page at all — which decides what the `system` chip means. */
	readonly desktopInstalled: boolean;
	/** The browser's own scheme, for `system` with no desktop. */
	readonly osScheme: Scheme;
	readonly catalogue: Catalogue;
};

/** What the page should be wearing: a scheme, a theme (`null`: Pi Roam's own palette), and anything to say about it. */
export type Resolution = {
	readonly scheme: Scheme;
	readonly entry: ThemeEntry | null;
	/** The theme in force's colours, so a card can light up even when it is a desktop theme nobody listed. */
	readonly palette: Palette | null;
	/** What the picker owes the reader when the palette is not the desktop's, or `""` when nothing is wrong. */
	readonly note: "" | "noteNoReport" | "noteNoColors";
};

/** The scheme in force: the person's, or the desktop's, or the browser's. */
export function schemeInForce(choice: Choice): Scheme {
	if (choice.appearance !== "system") return choice.appearance;
	// The extension's own `mode` defaults a theme that names none to dark, and most community themes name none, so the
	// colours are asked first — Omarchy resolves such a theme from its background, and so do we.
	if (choice.desktopLive) return schemeFrom(choice.desktopColors, choice.desktopMode);
	return choice.osScheme;
}

function byId(catalogue: Catalogue, id: string): ThemeEntry | null {
	return catalogue.entries.find((entry) => entry.id === id) ?? null;
}

/** The desktop's own theme as an entry: its port while the port still agrees, then the machine's copy, then a derivation. */
function desktopEntry(choice: Choice, scheme: Scheme): ThemeEntry | null {
	if (!choice.desktopLive || choice.desktopTheme === "") return null;
	const slug = choice.desktopTheme;

	const port = byId(choice.catalogue, slug);
	if (port !== null && portAgrees(choice.desktopColors, port.palette.bg)) return port;

	const read = byId(choice.catalogue, `${LOCAL}${slug}`);
	if (read !== null) return read;

	// Nothing listed it — a desktop on another machine than the Pi, seen only through the extension. Derive it from the
	// colours the extension carries, which is the same reading, from the same code, as a theme read off disk.
	const palette = paletteFrom(choice.desktopColors);
	if (palette === null) return null;
	return { id: `${LOCAL}${slug}`, name: slug, scheme, palette, custom: true };
}

/**
 * What to paint.
 *
 * A theme the person picked by hand is worn as it stands, and is a scheme statement as well — the caller moves
 * `pi.chrome.theme` to match, so a palette the desktop no longer drives never leaves the Omarchy chip lit claiming it
 * still does. `desktop` follows the desktop and falls back to the automatic Catppuccin pair wherever there is nothing
 * to follow; `pi` steps aside and lets Pi Roam's own palette through.
 */
export function resolve(choice: Choice): Resolution {
	const scheme = schemeInForce(choice);
	const wanted = scheme === "light" ? choice.light : choice.dark;

	if (wanted === PI_PALETTE) return { scheme, entry: null, palette: null, note: "" };

	if (wanted === FOLLOW_DESKTOP) {
		const followed = desktopEntry(choice, scheme);
		return { scheme, entry: followed, palette: followed?.palette ?? null, note: noteFor(choice, followed) };
	}

	const picked = byId(choice.catalogue, wanted);
	if (picked !== null) return { scheme, entry: picked, palette: picked.palette, note: "" };
	// A pick whose theme is gone — an uninstalled theme, a card from a desktop that is no longer reporting. The
	// automatic pair stands in, and the picker shows the pick as unlit rather than pretending.
	const automatic = byId(choice.catalogue, AUTOMATIC[scheme]);
	return { scheme, entry: automatic, palette: automatic?.palette ?? null, note: "" };
}

/**
 * The one thing the picker still has to explain: a desktop it is not wearing, and neither case is the reader's fault.
 *
 * - **Installed but silent.** The extension is on the page and its native host has never answered, so there is not even
 *   a theme name to follow.
 * - **Named but unpaintable.** The desktop reported a theme with no port and no readable colours — the one case the
 *   derivation cannot cover.
 *
 * A ported theme and a derived one are both the desktop's own palette, and saying so on every page would be noise.
 */
function noteFor(choice: Choice, followed: ThemeEntry | null): "" | "noteNoReport" | "noteNoColors" {
	if (!choice.desktopInstalled) return "";
	if (!choice.desktopLive) return "noteNoReport";
	if (choice.desktopTheme === "" || followed !== null) return "";
	return "noteNoColors";
}
