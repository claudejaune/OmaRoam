// Which palette a page wears: the scheme in force, the theme it wears, and the notes the picker owes the reader.
//
// This is the whole of the plugin's judgement, and all of it is pure, so none of it needs a page, a desktop, or even
// Omarchy to check.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Palette, Scheme } from "../contract.ts";
import { AUTOMATIC, PORTS } from "../palettes.ts";
import { type Choice, catalogueFor, resolve, schemeInForce } from "../resolve.ts";

/** A desktop nowhere in sight: no extension, no report, and a browser that likes the light. */
const NO_DESKTOP = {
	desktopLive: false,
	desktopMode: null,
	desktopTheme: "",
	desktopColors: null,
	desktopInstalled: false,
	osScheme: "light" as Scheme,
};

const choice = (over: Partial<Choice> = {}): Choice =>
	({
		appearance: "dark",
		light: "desktop",
		dark: "desktop",
		catalogue: { entries: [...PORTS], unreadable: 0 },
		...NO_DESKTOP,
		...over,
	}) as Choice;

/** A `colors.toml` in Omarchy's own keys, for the two schemes. */
const DARK = { mode: "dark", accent: "#d79921", background: "#282828", foreground: "#ebdbb2" };
const LIGHT = { mode: "light", accent: "#d79921", background: "#eff1f5", foreground: "#4c4f69" };

/** Theme Sync alive and wearing Gruvbox, which is one of the ports. */
const desktop = (over: Partial<Choice> = {}): Partial<Choice> => ({
	desktopLive: true,
	desktopMode: "dark",
	desktopTheme: "gruvbox",
	desktopColors: DARK,
	desktopInstalled: true,
	...over,
});

/** One of the 22, by slug: what a test compares a resolution against. */
const port = (id: string): (typeof PORTS)[number] => {
	const found = PORTS.find((entry) => entry.id === id);
	if (found === undefined) throw new Error(`no port ${id}`);
	return found;
};

describe("the scheme in force", () => {
	it("is the one the person chose, desktop or no desktop", () => {
		assert.equal(schemeInForce(choice({ appearance: "light", ...desktop() })), "light");
		assert.equal(schemeInForce(choice({ appearance: "dark" })), "dark");
	});

	it("is the browser's under System with no desktop", () => {
		assert.equal(schemeInForce(choice({ appearance: "system", osScheme: "light" })), "light");
		assert.equal(schemeInForce(choice({ appearance: "system", osScheme: "dark" })), "dark");
	});

	it("is the desktop's under System, read off its colours", () => {
		assert.equal(schemeInForce(choice({ appearance: "system", ...desktop() })), "dark");
		assert.equal(schemeInForce(choice({ appearance: "system", ...desktop({ desktopColors: LIGHT }) })), "light");
	});

	it("is the desktop's mode when its colours name nothing", () => {
		// A theme generated from an `alacritty.toml` states no mode and no background Omarchy will read.
		assert.equal(
			schemeInForce(choice({ appearance: "system", ...desktop({ desktopColors: {}, desktopMode: "light" }) })),
			"light",
		);
	});

	it("is dark as the last word, which is Omarchy's last word too", () => {
		assert.equal(
			schemeInForce(
				choice({ appearance: "system", osScheme: "light", ...desktop({ desktopColors: null, desktopMode: null }) }),
			),
			"dark",
		);
	});
});

describe("Pi Roam's own palette", () => {
	it("is worn by wearing nothing", () => {
		const answer = resolve(choice({ appearance: "light", light: "pi" }));
		assert.equal(answer.entry, null);
		assert.equal(answer.palette, null);
		assert.equal(answer.note, "");
	});

	it("wins only the scheme it was chosen for", () => {
		// The dark slot steps aside, the light slot names a theme: a light page reads the light slot.
		const answer = resolve(choice({ appearance: "light", light: "catppuccin-latte", dark: "pi" }));
		assert.equal(answer.entry?.id, "catppuccin-latte");
	});

	it("is what an Omarchy-less page wears by default", () => {
		// Both slots default to `desktop`, and there is no desktop: the page is Pi Roam's own, not a forced Catppuccin.
		const answer = resolve(choice({ appearance: "dark", ...NO_DESKTOP }));
		assert.equal(answer.entry, null);
	});
});

describe("a theme picked by hand", () => {
	it("is worn as it stands", () => {
		const answer = resolve(choice({ appearance: "dark", dark: "tokyo-night" }));
		assert.equal(answer.entry?.id, "tokyo-night");
		assert.deepEqual(answer.entry?.palette, port("tokyo-night").palette);
	});

	it("is worn even when it belongs to the other scheme, which is the person's business", () => {
		// Picking Tokyo Night on a light page is a request for a dark palette on a light page; the scheme in force
		// does not move, and neither does the palette. OmaSeek remapped these, and got a theme nobody had picked.
		const answer = resolve(choice({ appearance: "light", light: "tokyo-night" }));
		assert.equal(answer.scheme, "light");
		assert.equal(answer.entry?.id, "tokyo-night");
	});

	it("falls back to the automatic pair when the theme is gone", () => {
		// An uninstalled theme, or a card from a desktop that stopped reporting.
		const answer = resolve(choice({ appearance: "dark", dark: "a-theme-nobody-has" }));
		assert.equal(answer.entry?.id, AUTOMATIC.dark);
	});
});

describe("following the desktop", () => {
	it("wears the desktop's own theme", () => {
		const answer = resolve(choice({ appearance: "system", ...desktop() }));
		assert.equal(answer.entry?.id, "gruvbox");
		assert.equal(answer.note, "");
	});

	it("is not only a System thing: a chosen scheme follows too", () => {
		const latte = resolve(
			choice({
				appearance: "light",
				light: "desktop",
				...desktop({ desktopTheme: "catppuccin-latte", desktopMode: "light", desktopColors: LIGHT }),
			}),
		);
		assert.equal(latte.scheme, "light");
		assert.equal(latte.entry?.id, "catppuccin-latte");
	});

	it("takes an overlaid copy's colours over the port's", () => {
		// The reader edited `~/.config/omarchy/themes/gruvbox`, so the slug still names a port whose page colour the
		// reader has moved. The desktop's own colour wins; the port would paint over the reader's work.
		const overlaid = { ...DARK, background: "#1d2021" };
		const answer = resolve(choice({ appearance: "system", ...desktop({ desktopColors: overlaid }) }));
		assert.equal(answer.entry?.id, "local:gruvbox");
		assert.equal(answer.entry?.palette.bg, "#1d2021");
	});

	it("takes a machine theme listed beside the port", () => {
		const catalogue = catalogueFor(
			[{ slug: "gruvbox", name: "Gruvbox (mine)", colors: { ...DARK, background: "#1d2021" } }],
			0,
		);
		const answer = resolve(
			choice({ appearance: "system", catalogue, ...desktop({ desktopColors: { ...DARK, background: "#1d2021" } }) }),
		);
		assert.equal(answer.entry?.id, "local:gruvbox");
		assert.equal(answer.entry?.name, "Gruvbox (mine)");
	});

	it("names a theme nobody has heard of, and paints it anyway", () => {
		// A desktop on another machine than the Pi: the extension is the only thing that has seen it.
		const answer = resolve(choice({ appearance: "system", ...desktop({ desktopTheme: "my_own_theme" }) }));
		assert.equal(answer.entry?.id, "local:my_own_theme");
		assert.equal(answer.entry?.custom, true);
	});

	it("says so when the extension is on the page but its host never answered", () => {
		const answer = resolve(choice({ appearance: "system", desktopInstalled: true, desktopLive: false }));
		assert.equal(answer.note, "noteNoReport");
	});

	it("says so when the desktop named a theme with no colours to read", () => {
		const answer = resolve(
			choice({ appearance: "system", ...desktop({ desktopTheme: "hollow", desktopColors: null }) }),
		);
		assert.equal(answer.note, "noteNoColors");
	});

	it("says nothing when there is no extension to blame", () => {
		const answer = resolve(choice({ appearance: "system", desktopInstalled: false, desktopLive: false }));
		assert.equal(answer.note, "");
	});

	it("is silent while it is working", () => {
		assert.equal(resolve(choice({ appearance: "system", ...desktop() })).note, "");
	});
});

describe("the catalogue", () => {
	it("is the ports alone with nothing installed", () => {
		const catalogue = catalogueFor([], 0);
		assert.equal(catalogue.entries.length, PORTS.length);
		assert.equal(catalogue.unreadable, 0);
	});

	it("puts a machine theme in its own namespace, beside the port of the same slug rather than over it", () => {
		const catalogue = catalogueFor([{ slug: "nord", name: "Nord (mine)", colors: DARK }], 0);
		const nord = catalogue.entries.filter((entry) => entry.id === "nord" || entry.id === "local:nord");
		assert.deepEqual(nord.map((entry) => entry.id).sort(), ["local:nord", "nord"]);
		assert.equal(catalogue.entries.find((entry) => entry.id === "local:nord")?.name, "Nord (mine)");
	});

	it("counts a machine theme it cannot read and leaves it out of the grid", () => {
		const catalogue = catalogueFor([{ slug: "broken", name: "Broken", colors: {} }], 0);
		assert.equal(
			catalogue.entries.some((entry) => entry.id === "local:broken"),
			false,
		);
		assert.equal(catalogue.unreadable, 1);
	});

	it("adds what the server could not read at all to the same count", () => {
		assert.equal(catalogueFor([], 2).unreadable, 2);
	});
});

describe("every port", () => {
	it("has the fifteen colours a palette is made of, each a full hex", () => {
		const keys: (keyof Palette)[] = [
			"bg",
			"bgDeep",
			"surface",
			"surface2",
			"fieldBg",
			"borderSubtle",
			"borderStrong",
			"text",
			"textSecondary",
			"textMuted",
			"brand",
			"brandInk",
			"error",
			"success",
			"warn",
		];
		for (const entry of PORTS) {
			for (const key of keys) {
				assert.match(entry.palette[key], /^#[0-9a-f]{6}$/, `${entry.id} ${key}`);
			}
		}
	});

	it("is listed once, under a name nobody else has, because the picker and the fallback both look up by name", () => {
		const ids = PORTS.map((entry) => entry.id);
		assert.equal(new Set(ids).size, ids.length);
		const names = PORTS.map((entry) => entry.name);
		assert.equal(new Set(names).size, names.length);
	});

	it("declares the scheme its own colours say it has", () => {
		// A port that lies about its scheme would light the wrong card and sort into the wrong half of the grid.
		for (const entry of PORTS) {
			const sum = hexSum(entry.palette.bg);
			assert.equal(
				entry.scheme,
				sum > 382 ? "light" : "dark",
				`${entry.id} is ${entry.scheme} on ${entry.palette.bg}`,
			);
		}
	});
});

/** Omarchy's own light/dark test: the three channels summed, above 382 is a light background. */
function hexSum(hex: string): number {
	const n = Number.parseInt(hex.slice(1), 16);
	return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255);
}
