// What a palette becomes on Pi Roam: the fifteen Omarchy slots expanded onto Elanor's semantic colour tokens.
//
// Pi Roam has no theme-registration API and needs none. Its colours are CSS custom properties — `--semantic-color-*`,
// from `@earendil-works/design-tokens` — and the page paints itself entirely from them, so a theme is a map of those
// properties and nothing more. `apply.ts` puts the map on `<html>` through the CSSOM, which is what the page's own
// editor does for the same reason: the page's CSP (`style-src 'self'`) refuses an inline `<style>` and allows this.
//
// Fifteen source colours expand to a hundred and some tokens; every extra is a blend of the fifteen, so a theme never
// has to name a hover state or a disabled tint and the whole set stays in character. The ratios are Omarchy's own,
// fitted against its 22 themes (see `desktop-palette.ts`), not invented here.
//
// Two things Pi Roam has that Omarchy has no name for, and one it has that Omarchy does not:
//
// - **Hover and active steps.** Omarchy hand-authors a handful; Elanor asks for a `-hover` and an `-active` beside
//   nearly every fill. They are stepped off the fill itself, toward the theme's own text, so they stay visible on a
//   theme whose layers all share one colour.
// - **Six sender colours and a code palette.** Omarchy has four accents. The extra two are mixes of the four, and the
//   code palette is read off the same accents, so a theme that never mentions code still colours it.
// - **Radii.** Omarchy hard-codes its corners and OmaSeek could only square the controls it owned. Pi Roam routes them
//   through tokens, so the square/squircle switch here is the whole page, not the parts of it this package drew.

import { alpha, contrast, distinctError, mix } from "./color.ts";
import type { Palette, Scheme } from "./contract.ts";

/** What a token map is: a CSS custom property name to the value it should take. */
export type TokenMap = Readonly<Record<string, string>>;

/** The near-black Omarchy inks a brand fill with, and the black a backdrop dims toward. */
const BLACK = "#000000";

/** How far a hover step lifts a fill toward the theme's text, and how far an active step lifts it. */
const HOVER_STEP = 0.08;
const ACTIVE_STEP = 0.16;

/** How far a tinted state fill sits over the page, and its own two steps. */
const TINT = 0.16;
const TINT_HOVER = 0.24;
const TINT_ACTIVE = 0.32;

/** The contrast a colour needs against its background to be worth reading as itself. */
const LEGIBLE = 3.2;

/** A fill's own hover and active, stepped toward the text so they show on any palette. */
function steps(fill: string, text: string): readonly (readonly [string, string])[] {
	return [
		["hover", mix(fill, text, HOVER_STEP)],
		["active", mix(fill, text, ACTIVE_STEP)],
	];
}

/** `color` pulled toward `text` until it reads against `bg`, changing only what has to change. */
function legible(color: string, bg: string, text: string): string {
	let out = color;
	for (let i = 0; i < 8 && contrast(out, bg) < LEGIBLE; i += 1) out = mix(out, text, 0.2);
	return out;
}

/**
 * A state colour's three fill steps over the page: the tint, its hover, its active.
 *
 * Elanor asks for these per state (`background-fill-secondary-positive` and friends) for the buttons and notices that
 * carry a state without being the loud one. Omarchy has no such layer; a tint of the page toward the state colour is
 * what keeps the relationship — quiet version of the state, loud version is the fill.
 */
function tinted(bg: string, state: string): TokenMap {
	return {
		"": mix(bg, state, TINT),
		hover: mix(bg, state, TINT_HOVER),
		active: mix(bg, state, TINT_ACTIVE),
	};
}

/** A sequential ramp off the brand, for the ten data-visualisation steps Elanor offers and Omarchy has no notion of. */
function dataViz(bg: string, brand: string): TokenMap {
	const out: Record<string, string> = {};
	for (let step = 1; step <= 10; step += 1)
		out[`--semantic-color-background-fill-data-viz-${step * 100}`] = mix(bg, brand, step / 10);
	return out;
}

/**
 * The token map one palette paints Pi Roam with.
 *
 * `scheme` decides only the direction of the two washes a theme cannot state (the backdrop that dims the page behind a
 * dialog, and the shade a hover leaves on a surface); everything else follows from the fifteen colours alone.
 */
export function tokensFor(p: Palette, scheme: Scheme): TokenMap {
	// The one place the error/success pair is checked, so a community theme read off a `colors.toml` gets the same guard
	// as the 22 hand-tuned ports.
	const error = distinctError(p.error, p.success);
	const states: Readonly<Record<string, string>> = {
		information: p.brand,
		positive: p.success,
		negative: error,
		warning: p.warn,
	};

	const tokens: Record<string, string> = {
		// The page and its raised layer.
		"--semantic-color-background-canvas": p.bg,
		"--semantic-color-background-surface": p.surface2,
		// Omarchy's rail is a deeper fill than the page it stands beside, and Pi Roam's rail takes the page's own
		// colour, so there is no semantic token to bend here: this one is ours, and `themes.module.css` is what
		// spends it, on the one element that should carry it.
		"--omarchy-rail": p.bgDeep,
		"--semantic-color-background-skeleton": mix(p.bg, p.text, 0.1),
		"--semantic-color-background-activity": alpha(p.text, 0.08),
		"--semantic-color-background-scrim": alpha(BLACK, 0.5),
		"--semantic-color-background-scrim-hover": alpha(BLACK, 0.62),
		"--semantic-color-background-backdrop": alpha(BLACK, scheme === "light" ? 0.2 : 0.5),

		// The brand and its fills.
		"--semantic-color-background-fill-primary": p.brand,
		"--semantic-color-background-fill-primary-hover": mix(p.brand, p.text, 0.14),
		"--semantic-color-background-fill-primary-active": mix(p.brand, p.text, 0.22),
		"--semantic-color-background-fill-selected": mix(p.bg, p.brand, 0.28),
		"--semantic-color-background-fill-selected-hover": mix(p.bg, p.brand, 0.36),
		"--semantic-color-background-fill-selected-active": mix(p.bg, p.brand, 0.44),
		"--semantic-color-background-fill-inverse": p.text,
		"--semantic-color-background-fill-inverse-hover": mix(p.text, p.bg, 0.12),
		"--semantic-color-background-fill-inverse-active": mix(p.text, p.bg, 0.22),
		"--semantic-color-background-fill-primary-neutral": p.surface2,
		"--semantic-color-background-fill-primary-neutral-hover": mix(p.surface2, p.text, HOVER_STEP),
		"--semantic-color-background-fill-primary-neutral-active": mix(p.surface2, p.text, ACTIVE_STEP),

		// Text, and the inks that sit on fills.
		"--semantic-color-text-primary": p.text,
		"--semantic-color-text-secondary": p.textSecondary,
		"--semantic-color-text-link": legible(p.brand, p.bg, p.text),
		"--semantic-color-text-code": p.textSecondary,
		"--semantic-color-text-on-primary-fill": p.brandInk,
		"--semantic-color-text-on-inverse-fill": p.bg,
		"--semantic-color-icon-primary": p.text,
		"--semantic-color-icon-secondary": p.textSecondary,
		"--semantic-color-icon-link": legible(p.brand, p.bg, p.text),
		"--semantic-color-icon-on-primary-fill": p.brandInk,
		"--semantic-color-icon-on-inverse-fill": p.bg,

		// Borders. `border-edge` is the shell's own outline — a wash, not a line, because a hard outline around every
		// panel is the one thing that made OmaSeek's ports look pasted onto the shell rather than painted as it.
		"--semantic-color-border-primary": p.borderStrong,
		"--semantic-color-border-secondary": p.borderSubtle,
		"--semantic-color-border-edge": alpha(p.text, 0.14),

		// Focus.
		"--semantic-color-focus-ring": p.brand,
		"--semantic-color-focus-halo": alpha(p.brand, 0.4),
	};

	// The four states, each across every layer Elanor offers for one: a text colour, an icon, a border, a loud fill,
	// a quiet fill, and the ink that sits on each.
	for (const [name, state] of Object.entries(states)) {
		const quiet = tinted(p.bg, state);
		const ink = legible(state, p.bg, p.text);
		tokens[`--semantic-color-text-${name}`] = ink;
		tokens[`--semantic-color-icon-${name}`] = ink;
		tokens[`--semantic-color-border-${name}`] = state;
		tokens[`--semantic-color-focus-ring-${name}`] = state;
		tokens[`--semantic-color-background-fill-primary-${name}`] = state;
		tokens[`--semantic-color-background-fill-primary-${name}-hover`] = mix(state, p.text, 0.14);
		tokens[`--semantic-color-background-fill-primary-${name}-active`] = mix(state, p.text, 0.22);
		tokens[`--semantic-color-text-on-secondary-fill-${name}`] = ink;
		tokens[`--semantic-color-icon-on-secondary-fill-${name}`] = ink;
		for (const [suffix, value] of Object.entries(quiet)) {
			const key = suffix === "" ? "" : `-${suffix}`;
			tokens[`--semantic-color-background-fill-secondary-${name}${key}`] = value;
			tokens[`--semantic-color-background-fill-ghost-${name}${key}`] = alpha(
				state,
				suffix === "" ? 0.1 : suffix === "hover" ? 0.16 : 0.24,
			);
		}
	}
	// The plain (neutral) versions of the same layers.
	tokens["--semantic-color-text-on-secondary-fill"] = p.text;
	tokens["--semantic-color-icon-on-secondary-fill"] = p.text;
	// The quiet fill. Elanor paints the reader's own message bubble and every code block with this one token, and
	// Omarchy tints it toward the brand instead of greying it — OmaSeek's own mix, measured off what it draws. Code
	// wants the flat surface under it rather than the tint, so `--omarchy-code` is what spends that one.
	const bubble = mix(p.bg, p.brand, 0.1215);
	tokens["--semantic-color-background-fill-secondary"] = bubble;
	tokens["--omarchy-code"] = p.surface2;
	// The field. Omarchy's input field is the deepest colour the palette has — deeper than the page, so a box to type
	// in reads as a hole rather than a plate — and it lights up under the pointer instead of staying flat. It rests on
	// the quiet fill and lifts to it, so the lift is the tint the field used to wear all the time.
	tokens["--omarchy-field"] = p.fieldBg;
	tokens["--omarchy-field-hover"] = bubble;
	tokens["--omarchy-field-active"] = mix(bubble, p.text, ACTIVE_STEP);
	for (const [suffix, value] of steps(bubble, p.text)) {
		tokens[`--semantic-color-background-fill-secondary-${suffix}`] = value;
	}
	for (const [suffix, value] of [
		["", alpha(p.text, 0)],
		["hover", alpha(p.text, 0.08)],
		["active", alpha(p.text, 0.14)],
	] as const) {
		tokens[`--semantic-color-background-fill-ghost${suffix === "" ? "" : `-${suffix}`}`] = value;
	}

	// The controls: a switch, a checkbox, a slider. All stepped off the page and the brand, none of which a theme names.
	tokens["--semantic-color-background-switch"] = p.borderStrong;
	tokens["--semantic-color-background-switch-hover"] = mix(p.borderStrong, p.text, HOVER_STEP);
	tokens["--semantic-color-background-switch-active"] = mix(p.borderStrong, p.text, ACTIVE_STEP);
	tokens["--semantic-color-background-switch-selected"] = p.brand;
	tokens["--semantic-color-background-switch-selected-hover"] = mix(p.brand, p.text, 0.14);
	tokens["--semantic-color-background-switch-selected-active"] = mix(p.brand, p.text, 0.22);
	tokens["--semantic-color-background-switch-knob"] = p.bg;
	for (const kind of ["checkbox", "radio"] as const) {
		tokens[`--semantic-color-background-${kind}`] = p.fieldBg;
		tokens[`--semantic-color-background-${kind}-hover`] = mix(p.fieldBg, p.text, HOVER_STEP);
		tokens[`--semantic-color-background-${kind}-active`] = mix(p.fieldBg, p.text, ACTIVE_STEP);
		tokens[`--semantic-color-background-${kind}-selected`] = p.brand;
		tokens[`--semantic-color-background-${kind}-selected-hover`] = mix(p.brand, p.text, 0.14);
		tokens[`--semantic-color-background-${kind}-selected-active`] = mix(p.brand, p.text, 0.22);
		tokens[`--semantic-color-${kind}-indicator`] = p.brandInk;
	}
	tokens["--semantic-color-background-slider-progress"] = p.brand;
	tokens["--semantic-color-background-slider-progress-hover"] = mix(p.brand, p.text, 0.14);
	tokens["--semantic-color-background-slider-progress-active"] = mix(p.brand, p.text, 0.22);
	tokens["--semantic-color-background-slider-track"] = p.borderSubtle;
	tokens["--semantic-color-background-slider-track-hover"] = mix(p.borderSubtle, p.text, HOVER_STEP);
	tokens["--semantic-color-background-slider-track-active"] = mix(p.borderSubtle, p.text, ACTIVE_STEP);
	tokens["--semantic-color-background-slider-track-endstop"] = p.borderStrong;

	// The six sender colours: the theme's four accents, then two mixes, each pulled up until it reads on the page.
	const senders = [p.brand, p.success, error, p.warn, mix(p.brand, p.success, 0.5), mix(error, p.warn, 0.5)];
	for (let i = 0; i < senders.length; i += 1) {
		tokens[`--semantic-color-text-message-sender-${i + 1}`] = legible(senders[i] as string, p.bg, p.text);
	}

	// Code, read off the same accents. Pi Roam highlights with Shiki in Elanor's own code theme; these are the tokens a
	// theme can reach, so a port at least colours code in its own character rather than in the shipped one.
	tokens["--semantic-color-text-code-comment"] = p.textMuted;
	tokens["--semantic-color-text-code-keyword"] = legible(p.brand, p.bg, p.text);
	tokens["--semantic-color-text-code-string"] = legible(p.success, p.bg, p.text);
	tokens["--semantic-color-text-code-number"] = legible(p.warn, p.bg, p.text);
	tokens["--semantic-color-text-code-function"] = legible(mix(p.brand, p.success, 0.5), p.bg, p.text);
	tokens["--semantic-color-text-code-type"] = legible(p.warn, p.bg, p.text);
	tokens["--semantic-color-text-code-variable"] = legible(error, p.bg, p.text);
	tokens["--semantic-color-text-code-punctuation"] = p.textSecondary;

	Object.assign(tokens, dataViz(p.bg, p.brand));
	return tokens;
}

/**
 * The corner-shape tokens: Omarchy's square, or Pi Roam's own radii.
 *
 * Omarchy's squircle is a superellipse, which no radius reaches; Pi Roam's shipped radii are its squircle-equivalent,
 * so `squircle` means "set nothing" and the page keeps what it ships with. `square` zeroes every radius token, which —
 * unlike OmaSeek's `!important` sheet over a harness with no radius token at all — is the whole page, including the
 * controls this package did not draw.
 */
export const SQUARE_CORNERS: TokenMap = {
	"--semantic-dimension-radius-default": "0px",
	"--semantic-dimension-radius-small": "0px",
	"--semantic-dimension-radius-medium": "0px",
	"--semantic-dimension-radius-large": "0px",
	"--semantic-dimension-radius-full": "0px",
};
