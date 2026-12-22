// Putting a palette on the page, and remembering it for the next page's first paint.
//
// Pi Roam's page paints itself from `--semantic-color-*`, and its CSP is `style-src 'self'`: an inline `<style>` is
// refused, so a theme cannot arrive as a stylesheet the way OmaSeek's did. The CSSOM can, and does — the page's own
// editor sets custom properties the same way for exactly this reason ("CSSOM, not a style attribute: the CSP allows
// the one, not the other"). Writing them on `<html>` also beats every rule in `tokens.css`, which is what a theme wants.
//
// The remembered copy is the other half. A page starts before its connection answers, so the person's preferences are
// not there for the first frame; without a mirror the first paint would be Pi Roam's own palette and the Omarchy one
// would arrive a moment later — the flash of the wrong theme OmaSeek fought with a grace timer. Pi Roam's own idiom for
// this is the chrome's remembered theme plus a head script, so that is what this is: the last palette this browser saw,
// kept in `localStorage`, written onto `<html>` before the first paint, and replaced by the real preference as soon as
// it answers.

import { themesPlugin } from "./plugin.ts";
import type { TokenMap } from "./tokens.ts";

/** Where the last palette is kept; `localStorage` is the origin's, every plugin's, so the key is this plugin's own. */
export const REMEMBERED = themesPlugin.id("remembered");

/** The property prefixes this package owns outright: nothing else writes these inline on `<html>`. */
const OWNED = ["--semantic-color-", "--semantic-dimension-radius-"];

/** The inline custom properties this page has set, whatever generation set them. */
function inlineNames(): string[] {
	const style = document.documentElement.style;
	const names: string[] = [];
	for (let i = 0; i < style.length; i += 1) {
		const name = style.item(i);
		if (name !== null && name !== undefined && OWNED.some((prefix) => name.startsWith(prefix))) names.push(name);
	}
	return names;
}

/** Take back everything this package has put on `<html>`: Pi Roam's own palette, untouched, underneath. */
export function clearTokens(): void {
	const style = document.documentElement.style;
	for (const name of inlineNames()) style.removeProperty(name);
}

/** Put `tokens` in force, replacing whatever this package had put there. */
export function applyTokens(tokens: TokenMap): void {
	clearTokens();
	const style = document.documentElement.style;
	for (const [name, value] of Object.entries(tokens)) style.setProperty(name, value);
}

/**
 * Keep `tokens` for the next page's start, or forget them when `null` — the reader is on Pi Roam's own palette, and a
 * stale mirror would paint an Omarchy one over the first frame.
 */
export function remember(tokens: TokenMap | null): void {
	try {
		if (tokens === null) localStorage.removeItem(REMEMBERED);
		else localStorage.setItem(REMEMBERED, JSON.stringify(tokens));
	} catch {
		// Storage full or refused: the next start draws Pi Roam's palette until the preference answers. Not an error.
	}
}

/**
 * The head script: the palette this browser last saw, on `<html>` before the first paint.
 *
 * A plain script in the page's head (`PageHeadScripts`, every page), run before the plugins' code. It reads only what
 * `remember` wrote — no connection, no preference, no assumption that this plugin's own modules have loaded.
 */
export const HEAD_SCRIPT = `(() => {
	let raw;
	try {
		raw = localStorage.getItem(${JSON.stringify(REMEMBERED)});
	} catch {
		return;
	}
	if (typeof raw !== "string" || raw === "") return;
	let tokens;
	try {
		tokens = JSON.parse(raw);
	} catch {
		return;
	}
	if (tokens === null || typeof tokens !== "object") return;
	const style = document.documentElement.style;
	for (const name in tokens) {
		const value = tokens[name];
		if (typeof value === "string" && name.startsWith("--")) style.setProperty(name, value);
	}
})();`;
