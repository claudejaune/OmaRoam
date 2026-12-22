// The Omarchy Theme Sync seam — the one file here that knows the extension exists.
//
// Omarchy Theme Sync (github.com/omacom/omarchy-theme-sync) shares the desktop palette with every page it runs on, and
// its content script calls the DOM that contract: `--omarchy-*` custom properties on `<html>`, plus
// `data-omarchy-theme` and `data-omarchy-mode`, written from `document_start` in every frame, and an
// `omarchythemechange` event after each palette. A page script therefore reads the desktop with no permission of its
// own, which is what this does. `window.omarchy` is asked only whether the extension is installed at all, so a palette
// that has not landed yet is known to be worth waiting a moment for rather than a reason to guess.
//
// Everything here is optional and total. Without the extension — or with it installed and its native host down, which
// reads the same from here — every reading is "not live" and every subscription is a no-op, leaving the caller on the
// behaviour it had before this file existed. Nothing in Pi Roam is asked of the desktop, and nothing here is asked of
// Windows or macOS: no extension, no branch taken.
//
// Ported from OmaSeek unchanged: it never touched the harness, only the DOM.

/** The attribute carrying the desktop theme's slug. */
const THEME_ATTRIBUTE = "data-omarchy-theme";

/** The attribute carrying `light` or `dark`. */
const MODE_ATTRIBUTE = "data-omarchy-mode";

/** The event the extension's content script dispatches after every palette. */
const CHANGE_EVENT = "omarchythemechange";

/** The media query the page falls back to when nothing else speaks. */
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** What the desktop reports: whether it has said anything, its mode, and its theme's slug (`""`: unnamed). */
export type Desktop = { readonly live: boolean; readonly mode: "light" | "dark" | null; readonly theme: string };

/** `<html>`, or `null` in a document that has none. */
function root(): HTMLElement | null {
	return typeof document === "undefined" ? null : document.documentElement;
}

/** The desktop as the extension reports it right now. */
export function reading(): Desktop {
	const element = root();
	if (element === null) return { live: false, mode: null, theme: "" };
	const mode = element.dataset.omarchyMode;
	const theme = element.dataset.omarchyTheme;
	const known = mode === "light" || mode === "dark" ? mode : null;
	return { live: known !== null, mode: known, theme: typeof theme === "string" ? theme : "" };
}

/**
 * Whether the extension is running on this page at all.
 *
 * Its page API is defined at `document_start`, before any page script, and does not depend on the native host
 * answering — which is what makes it the right signal for "a palette may still be coming".
 */
export function installed(): boolean {
	return typeof window !== "undefined" && (window as { omarchy?: unknown }).omarchy !== undefined;
}

/**
 * The desktop's own `colors.toml`, as the extension reports it right now, or `null` when there is none to be had.
 *
 * The 22 home-page themes have hand-tuned ports and never need this; a community theme has no port, and its own colours
 * are the only faithful answer. Keys are `colors.toml`'s own, underscores intact (`bright_green`). An extension that
 * is absent, one whose host is down, and an API that throws are all the same `null`.
 */
export function colors(): Readonly<Record<string, string>> | null {
	if (!installed()) return null;
	const api = (window as { omarchy?: { colors?: () => unknown } }).omarchy;
	if (typeof api?.colors !== "function") return null;
	try {
		const palette = api.colors();
		return palette !== null && typeof palette === "object" ? (palette as Readonly<Record<string, string>>) : null;
	} catch {
		return null;
	}
}

/**
 * Watch the desktop for as long as the caller lives. The change event is the extension's own notification; the observer
 * is the belt for anything writing the two attributes without it. Neither replays what it missed, which is why every
 * caller reads `reading()` once for itself before subscribing.
 */
export function watch(onChange: () => void): () => void {
	const offs: (() => void)[] = [];

	if (typeof document !== "undefined") {
		document.addEventListener(CHANGE_EVENT, onChange);
		offs.push(() => document.removeEventListener(CHANGE_EVENT, onChange));
	}

	const element = root();
	if (element !== null && typeof MutationObserver === "function") {
		const observer = new MutationObserver(onChange);
		observer.observe(element, { attributes: true, attributeFilter: [MODE_ATTRIBUTE, THEME_ATTRIBUTE] });
		offs.push(() => observer.disconnect());
	}

	return () => {
		for (const off of offs) off();
	};
}

/** The browser's own light/dark: what is in force when the desktop says nothing. */
export function osScheme(): "light" | "dark" {
	if (typeof matchMedia !== "function") return "light";
	try {
		return matchMedia(DARK_QUERY).matches ? "dark" : "light";
	} catch {
		return "light";
	}
}

/**
 * Watch the browser's colour scheme, so following the OS still works live once this package has pinned a palette —
 * Pi Roam follows `data-color-scheme`, and the chrome only sets that from the device while the preference reads
 * `system`, which it stops doing the moment the reader picks Light or Dark.
 */
export function watchOsScheme(onChange: () => void): () => void {
	if (typeof matchMedia !== "function") return () => {};
	let query: MediaQueryList;
	try {
		query = matchMedia(DARK_QUERY);
	} catch {
		return () => {};
	}
	if (typeof query.addEventListener === "function") {
		query.addEventListener("change", onChange);
		return () => query.removeEventListener("change", onChange);
	}
	if (typeof query.addListener === "function") {
		query.addListener(onChange);
		return () => query.removeListener(onChange);
	}
	return () => {};
}
