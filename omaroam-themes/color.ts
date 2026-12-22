// The colour arithmetic every palette builder here shares: the blend that derives a layer from two anchors, WCAG's
// luminance and contrast, and the one piece of arithmetic that decides whether a palette is *usable* rather than merely
// faithful (`distinctError`).
//
// Ported from OmaSeek unchanged, including the constants: they are fitted against Omarchy's 22 real themes, not chosen
// by eye, and changing one changes what every derived layer looks like on every theme at once.

/** The handful of CSS names a palette table might spell a colour with. */
const NAMED: Readonly<Record<string, string>> = {
	silver: "c0c0c0",
	white: "ffffff",
	black: "000000",
	gray: "808080",
	grey: "808080",
};

/** A hex triplet or sextet, and nothing else. */
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** How far apart two hues have to be before they read as different colours. */
const DISTINCT_HUE = 30;

/** The contrast two colours need before brightness alone tells them apart. */
const DISTINCT_CONTRAST = 3;

/** The hue an unusable error colour is turned to: red, and nothing else. */
const RED = 0;

/** That hue as a colour, for the check of whether a theme's *success* is already the red one. */
const RED_HEX = "#ff0000";

/** Chroma floor for that red, so a theme with no chroma at all still gets one. */
const RED_SATURATION = 0.7;

/**
 * How dark the red is allowed to stay, as relative luminance.
 *
 * Keeping the error's own brightness is the point of the solve, but a theme whose error is nearly black hands over a
 * red that is nearly black too — White's `#2a2a2a` became `#4d1717`, and on white both counts of a diff still read as
 * black. Below this the red is lifted to here, which costs the theme some of its own contrast and buys a colour a
 * reader can name.
 */
const RED_FLOOR = 0.08;

/** How much chroma a colour needs before its hue says anything at all. */
const CHROMATIC = 0.25;

/** How finely the red's lightness is searched for the error's own brightness. */
const RED_STEPS = 100;

/** Whether `value` is a colour this module can read, in any of the spellings a palette table uses. */
export function isColor(value: unknown): value is string {
	if (typeof value !== "string") return false;
	const raw = value.trim().toLowerCase();
	return NAMED[raw] !== undefined || HEX.test(raw);
}

/** One colour normalised to `#rrggbb`, or `null` when there is nothing to read. */
export function hexOf(value: unknown): string | null {
	if (typeof value !== "string") return null;
	const raw = value.trim().toLowerCase();
	const named = NAMED[raw];
	const hex = (named ?? (raw.charAt(0) === "#" ? raw.slice(1) : raw)).trim();
	const full =
		hex.length === 3
			? hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2)
			: hex;
	return /^[0-9a-f]{6}$/.test(full) ? `#${full}` : null;
}

function toRgb(value: string): readonly [number, number, number] {
	const hex = hexOf(value) ?? "#808080";
	const n = Number.parseInt(hex.slice(1), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(rgb: readonly number[]): string {
	let out = "#";
	for (const channel of rgb) {
		const byte = Math.max(0, Math.min(255, Math.round(channel)));
		const hex = byte.toString(16);
		out += hex.length < 2 ? `0${hex}` : hex;
	}
	return out;
}

/** Blend two colours: `amount` of `to` over `from`. Omarchy tints the user bubble with brand at 12.15 % this way. */
export function mix(from: string, to: string, amount: number): string {
	const a = toRgb(from);
	const b = toRgb(to);
	return toHex([0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * amount));
}

/** `color` at `alpha` (0..1) as an `rgba()` string — what a focus halo or a backdrop needs and a hex cannot say. */
export function alpha(color: string, amount: number): string {
	const [r, g, b] = toRgb(color);
	return `rgba(${r}, ${g}, ${b}, ${amount})`;
}

/** WCAG relative luminance, 0..1: how bright a colour actually reads, which is not how bright its channels are. */
export function luminance(value: string): number {
	const rgb = toRgb(value);
	const weights = [0.2126, 0.7152, 0.0722];
	let out = 0;
	for (let i = 0; i < 3; i += 1) {
		const channel = rgb[i] / 255;
		out += weights[i] * (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
	}
	return out;
}

/** WCAG contrast ratio between two colours, 1 (identical) to 21 (black on white). */
export function contrast(a: string, b: string): number {
	const one = luminance(a);
	const two = luminance(b);
	return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
}

type Hsv = { readonly hue: number; readonly saturation: number; readonly value: number };

function toHsv(value: string): Hsv {
	const [r, g, b] = toRgb(value).map((channel) => channel / 255);
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const span = max - min;
	let hue = 0;
	if (span > 0) {
		if (max === r) hue = 60 * (((g - b) / span) % 6);
		else if (max === g) hue = 60 * ((b - r) / span + 2);
		else hue = 60 * ((r - g) / span + 4);
	}
	if (hue < 0) hue += 360;
	return { hue, saturation: max === 0 ? 0 : span / max, value: max };
}

function fromHsv(hue: number, saturation: number, value: number): string {
	const chroma = value * saturation;
	const sector = hue / 60;
	const second = chroma * (1 - Math.abs((sector % 2) - 1));
	let rgb: number[];
	if (sector < 1) rgb = [chroma, second, 0];
	else if (sector < 2) rgb = [second, chroma, 0];
	else if (sector < 3) rgb = [0, chroma, second];
	else if (sector < 4) rgb = [0, second, chroma];
	else if (sector < 5) rgb = [second, 0, chroma];
	else rgb = [chroma, 0, second];
	const base = value - chroma;
	return toHex(rgb.map((channel) => channel + base));
}

function hueGap(one: string, two: string): number {
	const gap = Math.abs(toHsv(one).hue - toHsv(two).hue);
	return Math.min(gap, 360 - gap);
}

/**
 * An error colour a reader cannot mistake for the success colour.
 *
 * Pi Roam paints added against removed and success against failure with one pair (`text-positive` against
 * `text-negative`), and both come from the theme. A monochrome theme can hand over a "red" that is the same green as
 * its success — Hackerman's are `#50f872` and `#4fe88f`, thirteen degrees apart — and five of the 22 ports collapse
 * that way. Faithful to the theme, and useless to a reader.
 *
 * Where the pair cannot be told apart the error is turned red, the one hue no success colour in these palettes uses,
 * and its brightness solved back to the original error's. That solve is why this cannot be a hue rotation: green is
 * most of a colour's luminance and red is least, so a red at a green's HSL lightness is much darker on screen. A
 * colour that already reads apart is returned untouched, which is what 17 of the 22 ports are.
 */
export function distinctError(error: string, success: string): string {
	if (hueGap(error, success) >= DISTINCT_HUE) return error;
	if (contrast(error, success) >= DISTINCT_CONTRAST) return error;
	// A palette whose *success* is the red one gains nothing: turning the error red collapses the pair from the other side.
	if (toHsv(success).saturation >= CHROMATIC && hueGap(RED_HEX, success) < DISTINCT_HUE) return error;

	const saturation = Math.max(toHsv(error).saturation, RED_SATURATION);
	const target = Math.max(luminance(error), RED_FLOOR);
	let best = error;
	let closest = Number.POSITIVE_INFINITY;
	for (let step = 0; step <= RED_STEPS; step += 1) {
		const candidate = fromHsv(RED, saturation, step / RED_STEPS);
		const distance = Math.abs(luminance(candidate) - target);
		if (distance < closest) {
			best = candidate;
			closest = distance;
		}
	}
	return best;
}
