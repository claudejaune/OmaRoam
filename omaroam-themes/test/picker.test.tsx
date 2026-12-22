// The picker on a real page: it has to list every theme there is, and choosing one has to reach the page.
//
// It gets a file of its own because a page stand-in is a one-shot: a second one in the same process comes up rendering
// nothing. What it cannot show is the machine's own themes — the catalogue route is not served here — so this is the
// ported set, which is the set that must be there whatever the machine happens to have.

import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { LIGHT_PALETTE } from "../contract.ts";
import { PORTS } from "../palettes.ts";
import themesWeb, { ThemeHold, ThemeSection } from "../web.tsx";

const pi = ids.workspace("pi");

/** Waiting for the page to settle here, not for a DOM mutation: this page draws its cards once and then is still. */
async function settled<T>(what: string, read: () => T): Promise<T> {
	for (let try_ = 0; try_ < 200; try_ += 1) {
		try {
			return read();
		} catch (error) {
			if (try_ === 199) throw error;
			await new Promise((resolve) => setTimeout(resolve, 20));
		}
	}
	throw new Error(`unreachable: ${what}`);
}

/** The document element's own inline custom properties: what the hold writes and nothing else touches. */
const worn = (name: string) => document.documentElement.style.getPropertyValue(name);

let page: PageStandIns;

const open = () =>
	pageStandIns(
		{
			tree: { workspace: pi, kind: ids.kind("pi.things.pi"), name: "Root", things: [] },
			builtIns: ["preferences"],
			facets: [{ name: "omaroam-themes", facet: themesWeb }],
		},
		context,
	);

/** The page draws its cards once; the document element starts bare. */
async function shown(node: ReactNode) {
	document.documentElement.removeAttribute("style");
	page = await open();
	page.render(node);
}

it("lists every ported theme as a card wearing its own colours", async () => {
	await shown(<ThemeSection piece={[]} onPiece={() => {}} />);

	const cards = await settled("the cards", () => {
		const found = document.querySelectorAll("[data-omaroam-theme]");
		assert.ok(found.length >= PORTS.length, `only ${found.length} cards`);
		return found;
	});
	const listed = [...cards].map((card) => card.getAttribute("data-omaroam-theme"));
	assert.ok(listed.includes("tokyo-night") && listed.includes("nord") && listed.includes("matte-black"));
	// The card wears its own palette, not the page's: that is the whole point of a swatch, and it is the swatch that
	// wears it — the card itself stays the page's so the grid reads as one surface.
	const tokyo = document.querySelector('[data-omaroam-theme="tokyo-night"]') as HTMLElement;
	assert.equal((tokyo.firstElementChild as HTMLElement).style.background, "rgb(26, 27, 38)");
});

it("choosing a card repaints the page and remembers the choice", async () => {
	// Start from Pi Roam's own colours, so the change the click makes is a change.
	await shown(
		<>
			<ThemeHold />
			<ThemeSection piece={[]} onPiece={() => {}} />
		</>,
	);
	page.behavior.setPreference(LIGHT_PALETTE, "pi");
	await settled("the cards", () => assert.ok(document.querySelector("[data-omaroam-theme]") !== null, "no cards"));
	assert.equal(worn("--semantic-color-background-canvas"), "");

	await userEvent.click(document.querySelector('[data-omaroam-theme="tokyo-night"]')!);

	// The repaint is the proof: the click wrote the preference and the hold ran with it.
	await settled("the repaint", () => assert.equal(worn("--semantic-color-background-canvas"), "#1a1b26"));
});
