// A palette read off a machine's own `colors.toml`.
//
// The 22 home-page themes have hand-tuned ports in `palettes.ts`. A theme from `~/.config/omarchy/themes` — a community
// theme, or the reader's own overlaid copy of a stock one — matches none of them, and its own colours are the only
// faithful answer. This module is that reading: a `colors.toml` map in, the fifteen slots `tokens.ts` consumes out.
// Nothing here touches the DOM or the extension; `desktop.ts` and the server facet are the only files that do, and they
// hand the map over. That is also why the same function serves both the live desktop theme and a directory listing:
// one implementation of what a `colors.toml` means, the one checked against all 22 real files.
//
// **Names are Omarchy's, long form first.** A `colors.toml` writes `dark_background`, `lighter_background`,
// `darker_background`, and every one of Omarchy's own themes does. The short forms (`dark_bg`) are legacy aliases its
// resolver still accepts, so each lookup tries the long name and then the short one. A theme that predates the
// semantic palette entirely — one whose `colors.toml` was generated from an `alacritty.toml` — carries `background`,
// `foreground`, `accent`, `selection` and `color0..15` and nothing else, which is what the ANSI fallbacks are for.
//
// **The constants below are measured, not chosen.** Omarchy hand-authors the values it does not take from
// `colors.toml` — the two borders, the two dim text steps, the brand ink — so porting one of the 22 is a lookup rather
// than a judgement. A community theme has no such table, but the *relationships* those values obey are stable, and
// each ratio here is the blend that best fits all 22 ports at once, fitted by least squares over RGB.
//
// The map is deliberately forgiving: a key a theme omits, or spells in a way `color.ts` cannot parse, falls through to
// the next candidate and finally to something derived from the two anchors that really matter — the background and the
// foreground — so a half-written `colors.toml` still yields a coherent palette rather than a page painted in grey.

import { contrast, hexOf, isColor, mix } from "./color.ts";
import type { Palette, Scheme } from "./contract.ts";

/** `surface` as a step from `bg` toward `lighter_background`: fitted at 0.47, mean RGB error 4.0 over the 22 ports. */
const SURFACE_STEP = 0.47;

/** `borderSubtle` as a lift of `text` over `bg` — 0.09, mean error 13.3. */
const BORDER_SUBTLE_STEP = 0.09;

/** `borderStrong` as the same lift — 0.31, mean error 33.0. Omarchy tunes this one more loosely. */
const BORDER_STRONG_STEP = 0.31;

/** `textSecondary`: `text` stepped toward `bg` — 0.16, between the ports' median and their spread. */
const TEXT_SECONDARY_STEP = 0.16;

/** `textMuted`, the same step further — 0.34, against a measured median of 0.30. */
const TEXT_MUTED_STEP = 0.34;

/**
 * The three background steps Omarchy hand-authors, for a theme that names none.
 *
 * Each is the fraction of the way from `background` toward the anchor its direction runs — black for a dark theme's
 * two deeper steps, the text for its raised one and for all three of a light theme's — that lands on the median of the
 * 22 stock themes' own value. Only a palette generated from an `alacritty.toml` reaches them; one that has layers
 * states them outright, and a theme with no layers would otherwise paint its sidebar, its cards and its fields in the
 * page colour.
 */
const STEPS = {
	dark: { deep: 0.264, deepest: 0.471, raised: 0.077 },
	light: { deep: 0.065, deepest: 0.129, raised: 0.103 },
} as const;

/** What a dark theme's deeper layers step toward. */
const BLACK = "#000000";

/** The two inks Omarchy inks a brand fill with, and the pair every port picks between. */
const DARK_INK = "#0c0e10";
const LIGHT_INK = "#ffffff";

/** The first of `keys` that holds a usable colour, or `null`. */
function first(colors: Readonly<Record<string, string>> | null, keys: readonly string[]): string | null {
	if (colors === null || typeof colors !== "object") return null;
	for (const key of keys) {
		const value = colors[key];
		if (isColor(value)) return value.trim();
	}
	return null;
}

/** The theme's own step, or the measured one when it names none. */
function layer(
	colors: Readonly<Record<string, string>> | null,
	keys: readonly string[],
	bg: string,
	text: string,
	light: boolean,
	which: "deep" | "deepest" | "raised",
): string {
	const named = first(colors, keys);
	if (named !== null) return named;
	const anchor = !light && which !== "raised" ? BLACK : text;
	return mix(bg, anchor, STEPS[light ? "light" : "dark"][which]);
}

/** The ink that reads on a brand fill, of Omarchy's two. */
function inkOn(brand: string): string {
	return contrast(brand, LIGHT_INK) >= contrast(brand, DARK_INK) ? LIGHT_INK : DARK_INK;
}

/**
 * Omarchy's own light/dark test (`omarchy-theme-color`): the three channels summed, above 382 is a light background.
 * Shorthand is expanded here where the shell resolver would fall through to dark, because a `#fff` background is light
 * however it is spelled.
 */
function isLight(value: string | null): boolean | null {
	const hex = hexOf(value);
	if (hex === null) return null;
	const n = Number.parseInt(hex.slice(1), 16);
	return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255) > 382;
}

/**
 * The scheme Omarchy would resolve for these colours.
 *
 * Its own precedence: the `mode` key, then the legacy `theme_type`, then the background's channel sum, and dark as the
 * last word. Where the map comes from decides how much of it is visible — `window.omarchy` carries a live theme's
 * colours with `mode` stripped and answers `dark` itself for a theme that names none, so for a desktop in force the
 * background is the first thing that actually answers. A map read by the server out of an installed theme's own file
 * still has the key, and is believed.
 *
 * This matters because two thirds of the community themes sampled name no mode at all, and the extension's own default
 * would quietly call every one of them dark.
 */
export function schemeFrom(colors: Readonly<Record<string, string>> | null, fallback: Scheme | null): Scheme {
	if (colors !== null && typeof colors === "object") {
		const declared = colors.mode ?? colors.theme_type;
		if (declared === "light" || declared === "dark") return declared;
		const light = isLight(first(colors, ["background", "bg", "color0"]));
		if (light !== null) return light ? "light" : "dark";
	}
	return fallback === "light" || fallback === "dark" ? fallback : "dark";
}

/**
 * Whether a port still describes what the desktop is wearing.
 *
 * A stock theme can be *overlaid*: Omarchy's own guide calls a user theme directory with the same slug the preferred
 * way to tweak one, and the stock files are copied first with the reader's winning on top. The slug then still names
 * this package's port while the colours underneath have moved, so a port is worn only while its page colour is still
 * the desktop's. The background is the one an overlay is built on; the rest of a port is this package's reading of the
 * theme's *look*, which the home page and the desktop disagree about for 7 of the 22 whatever anybody has done.
 */
export function portAgrees(colors: Readonly<Record<string, string>> | null, portBg: string): boolean {
	const live = hexOf(first(colors, ["background", "bg", "color0"]));
	const ported = hexOf(portBg);
	return live === null || ported === null || live === ported;
}

/**
 * The fifteen slots, read from a `colors.toml`.
 *
 * Only two keys are required — a background and a foreground — because those are the two every Omarchy theme has and
 * everything else is stepped off. Every other slot prefers the theme's own value and falls back to a derived one.
 *
 * The two dim text steps are the exception, deliberately: Omarchy's `muted` is what it paints *inactive and disabled*
 * text with, and on several of the 22 it is far too dim for caption text (Hackerman's `#2d3450` on `#0b0c16` is
 * 1.9:1). The measured steps keep the relationship every port was built on instead.
 */
export function paletteFrom(colors: Readonly<Record<string, string>> | null): Palette | null {
	const bg = first(colors, ["background", "bg", "color0"]);
	const text = first(colors, ["foreground", "fg", "color7"]);
	if (bg === null || text === null) return null;

	// The direction a theme's own steps run in: the only thing its background can say, and what
	// `omarchy-theme-color` reads it for.
	const light = isLight(bg) === true;
	const brand = first(colors, ["accent", "blue", "color4"]) ?? text;

	return {
		bg,
		bgDeep: layer(colors, ["dark_background", "dark_bg"], bg, text, light, "deep"),
		surface2: layer(colors, ["lighter_background", "lighter_bg"], bg, text, light, "raised"),
		surface: mix(bg, layer(colors, ["lighter_background", "lighter_bg"], bg, text, light, "raised"), SURFACE_STEP),
		fieldBg: layer(colors, ["darker_background", "darker_bg"], bg, text, light, "deepest"),
		borderSubtle: mix(bg, text, BORDER_SUBTLE_STEP),
		borderStrong: mix(bg, text, BORDER_STRONG_STEP),
		brand,
		brandInk: inkOn(brand),
		text,
		textSecondary: mix(text, bg, TEXT_SECONDARY_STEP),
		textMuted: mix(text, bg, TEXT_MUTED_STEP),
		// The three state colours Omarchy takes straight from the ANSI palette, with the named keys first because a
		// theme's `color1` is a terminal slot and not always its error red.
		error: first(colors, ["red", "color1"]) ?? text,
		success: first(colors, ["green", "color2"]) ?? text,
		warn: first(colors, ["yellow", "orange", "color3"]) ?? text,
	};
}
