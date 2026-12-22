// The machine's own themes: what `omarchy theme list` would find, read the same way Omarchy reads it.
//
// Two roots, in the order Omarchy's own lister walks them: the reader's `~/.config/omarchy/themes`, then Omarchy's own
// directory for anything it ships beyond the 22 ports — a newer Omarchy with a 23rd stock theme gets a card without
// this package changing. A machine that is not Omarchy has neither directory, which is the whole platform gate: nothing
// here asks what OS it is running on, and a container or a Windows box simply reports none.
//
// Nothing is written, no theme file is executed, and a theme whose colours will not read is counted rather than listed.

import { readdir, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { InstalledTheme } from "./contract.ts";
import { prettyName } from "./slug.ts";

/** Where Omarchy keeps the themes its reader installed. */
const USER_THEMES = [".config", "omarchy", "themes"];

/** Where Omarchy's own package keeps its themes, when `OMARCHY_PATH` is unset. */
const SYSTEM_THEMES = "/usr/share/omarchy/themes";

/** The largest palette file read, matching the Theme Sync extension's own cap. */
const MAX_PALETTE_BYTES = 65_536;

/** How many installed themes one answer will carry. */
const MAX_INSTALLED = 200;

/** The eight ANSI names, in slot order. */
const ANSI = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"] as const;

/** What one pass over one root found. */
type Found = { readonly themes: InstalledTheme[]; readonly unreadable: number };

/**
 * The `key = value` lines of a theme file, with a section folded into its keys.
 *
 * `colors.toml` is a flat table of double-quoted colours; an `alacritty.toml` is sectioned and single-quoted. Both
 * shapes are all this reads, and only quoted strings at that: every value that matters is a colour, and a palette file
 * is not a program. Anything else — a bare number, a nested table, a line that is not a pair — is skipped rather than
 * guessed at.
 */
function pairs(text: string): Record<string, string> {
	const values: Record<string, string> = {};
	let section = "";
	for (const line of text.split("\n")) {
		const trimmed = line.trim();
		if (trimmed === "" || trimmed.charAt(0) === "#") continue;
		const header = /^\[([^\]]+)\]$/.exec(trimmed);
		if (header !== null) {
			section = header[1]?.trim() ?? "";
			continue;
		}
		const pair = /^([A-Za-z0-9_.-]+)\s*=\s*(.+)$/.exec(trimmed);
		if (pair === null) continue;
		const quoted = /^"([^"]*)"|^'([^']*)'/.exec(pair[2]?.trim() ?? "");
		if (quoted === null) continue;
		const value = quoted[1] ?? quoted[2] ?? "";
		values[section === "" ? (pair[1] as string) : `${section}.${pair[1]}`] = value.trim();
	}
	return values;
}

/**
 * The palette a legacy theme would be given.
 *
 * `omarchy-theme-set` generates a `colors.toml` from an `alacritty.toml` when a theme ships none, and this is that
 * generation read back: the ANSI sixteen with bright falling back to normal, then the accent and the selection, then
 * the two anchors everything else is stepped from. Nearly half the community themes are this shape, so leaving them out
 * would hide exactly the themes a reader installed for themselves.
 */
function fromAlacritty(text: string): Record<string, string> {
	const values = pairs(text);
	const colors: Record<string, string> = {};
	for (let i = 0; i < ANSI.length; i += 1) {
		const normal = values[`colors.normal.${ANSI[i]}`];
		const bright = values[`colors.bright.${ANSI[i]}`] ?? normal;
		if (normal !== undefined) colors[`color${i}`] = normal;
		if (bright !== undefined) colors[`color${i + 8}`] = bright;
	}
	const background = values["colors.primary.background"] ?? colors.color0;
	const foreground = values["colors.primary.foreground"] ?? colors.color7;
	if (background !== undefined) {
		colors.background = background;
		colors.color0 = background;
	}
	if (foreground !== undefined) {
		colors.foreground = foreground;
		colors.color7 = foreground;
	}
	if (colors.color4 !== undefined) colors.accent = colors.color4;
	const selection = values["colors.selection.background"] ?? foreground;
	if (selection !== undefined) colors.selection = selection;
	return colors;
}

/** One file's size, or 0 when it is not there — the ordinary answer for a theme that ships no `colors.toml`. */
async function fileSize(path: string): Promise<number> {
	try {
		return (await stat(path)).size;
	} catch {
		return 0;
	}
}

/** One palette file read, or `null` when it is absent, oversized or unreadable. */
async function readPalette(path: string, legacy: boolean): Promise<Record<string, string> | null> {
	const size = await fileSize(path);
	if (size === 0 || size > MAX_PALETTE_BYTES) return null;
	try {
		const text = await readFile(path, "utf8");
		return legacy ? fromAlacritty(text) : pairs(text);
	} catch {
		return null;
	}
}

/** One directory's direct children, or none when it is not there. */
async function listDirectory(
	path: string,
): Promise<readonly { name: string; isDirectory: boolean; isSymlink: boolean }[]> {
	try {
		const entries = await readdir(path, { withFileTypes: true });
		return entries
			.map((entry) => ({ name: entry.name, isDirectory: entry.isDirectory(), isSymlink: entry.isSymbolicLink() }))
			.sort((left, right) => left.name.localeCompare(right.name));
	} catch {
		return [];
	}
}

/**
 * The themes under one root.
 *
 * `skipPorted` leaves a ported slug to its own card: true for Omarchy's own directory, whose stock 22 *are* the 22
 * ports; false for the reader's, where a directory with a ported name is their own edited copy of one and earns a card
 * of its own — which is also how Omarchy resolves a theme name.
 */
async function installedIn(
	root: string,
	ported: ReadonlySet<string>,
	seen: Set<string>,
	skipPorted: boolean,
): Promise<Found> {
	const themes: InstalledTheme[] = [];
	let unreadable = 0;

	for (const child of (await listDirectory(root)).slice(0, MAX_INSTALLED)) {
		if (!child.isDirectory && !child.isSymlink) continue;
		const slug = child.name;
		if (slug === "" || slug.charAt(0) === ".") continue;
		// One card per name, the reader's own copy winning, because that is how Omarchy resolves a theme name too.
		if (seen.has(slug)) continue;
		seen.add(slug);
		if (skipPorted && ported.has(slug)) continue;

		const colors =
			(await readPalette(join(root, slug, "colors.toml"), false)) ??
			(await readPalette(join(root, slug, "alacritty.toml"), true));
		if (colors === null || Object.keys(colors).length === 0) {
			unreadable += 1;
			continue;
		}
		themes.push({ slug, name: prettyName(slug), colors });
	}

	return { themes, unreadable };
}

/**
 * Every theme installed on this machine, and how many could not be read.
 *
 * `ported` is the set of slugs this package already ships a hand-tuned port of, so a stock theme is not listed twice.
 */
export async function readInstalled(ported: ReadonlySet<string>): Promise<Found> {
	const seen = new Set<string>();
	const themes: InstalledTheme[] = [];
	let unreadable = 0;

	const roots: readonly { path: string; skipPorted: boolean }[] = [
		{ path: join(homedir(), ...USER_THEMES), skipPorted: false },
		{
			path: process.env.OMARCHY_PATH === undefined ? SYSTEM_THEMES : join(process.env.OMARCHY_PATH, "themes"),
			skipPorted: true,
		},
	];

	for (const root of roots) {
		const found = await installedIn(root.path, ported, seen, root.skipPorted);
		themes.push(...found.themes);
		unreadable += found.unreadable;
	}

	return { themes: themes.slice(0, MAX_INSTALLED), unreadable };
}
