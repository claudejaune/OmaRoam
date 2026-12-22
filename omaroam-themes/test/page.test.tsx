// The themes page hold on the page stand-ins: what the person's choices put on `<html>`, and what taking them back off
// again looks like.
//
// This is the check the whole approach turns on. The palette is not a stylesheet — Pi Roam's content security policy
// refuses an inline `<style>` — it is custom properties written onto the document element, and the hold is what writes
// them, on every page, for as long as the page lives. If that works here it works in the browser; if it does not, no
// amount of picker makes up for it.
//
// The choices are set through the stand-in's own `setPreference` rather than seeded, because that is the path that
// matters: a preference changing under a page that is already open, which is what a second tab, or a phone, does.

import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { Theme as Appearance } from "@earendil-works/pi-roam/v1/web/chrome";
import { waitFor } from "@testing-library/dom";
import { CORNERS, DARK_PALETTE, LIGHT_PALETTE } from "../contract.ts";
import themesWeb from "../web.tsx";

const pi = ids.workspace("pi");

/** The document element's own inline custom properties: what the hold writes and nothing else touches. */
const worn = (name: string) => document.documentElement.style.getPropertyValue(name);

let page: PageStandIns;

/** A page of this plugin, with the preferences built-in to hold the choices. */
const open = () =>
	pageStandIns(
		{
			tree: { workspace: pi, kind: ids.kind("pi.things.pi"), name: "Root", things: [] },
			builtIns: ["preferences"],
			facets: [{ name: "omaroam-themes", facet: themesWeb }],
		},
		context,
	);

beforeEach(async () => {
	document.documentElement.removeAttribute("style");
	page = await open();
	page.render(<div data-testid="page" />);
	await page.screen.findByTestId("page");
});

afterEach(async () => {
	await page.close(context);
	document.documentElement.removeAttribute("style");
});

/** Wait for the page to be wearing `canvas`, which is the hold having run with the new choice. */
const wearing = (canvas: string) => waitFor(() => assert.equal(worn("--semantic-color-background-canvas"), canvas));

it("writes nothing until it is asked to, so an Omarchy-less Pi keeps Pi Roam's own look", async () => {
	// Both palette slots default to following the desktop, and there is no desktop: Pi Roam's own palette stands.
	assert.equal(worn("--semantic-color-background-canvas"), "");
});

it("paints the palette the person chose for the scheme in force", async () => {
	page.behavior.setPreference(Appearance, "dark");
	page.behavior.setPreference(DARK_PALETTE, "tokyo-night");
	await wearing("#1a1b26");
	assert.match(worn("--semantic-color-text-primary"), /^#[0-9a-f]{6}$/);
});

it("paints the light palette on a light page and leaves the dark slot alone", async () => {
	page.behavior.setPreference(Appearance, "light");
	page.behavior.setPreference(LIGHT_PALETTE, "catppuccin-latte");
	page.behavior.setPreference(DARK_PALETTE, "tokyo-night");
	await wearing("#eff1f5");
});

it("follows the scheme the moment it moves, without a reload", async () => {
	page.behavior.setPreference(Appearance, "dark");
	page.behavior.setPreference(DARK_PALETTE, "tokyo-night");
	await wearing("#1a1b26");
	page.behavior.setPreference(Appearance, "light");
	page.behavior.setPreference(LIGHT_PALETTE, "catppuccin-latte");
	await wearing("#eff1f5");
});

it("takes the palette back off when told to wear Pi Roam's own", async () => {
	page.behavior.setPreference(Appearance, "dark");
	page.behavior.setPreference(DARK_PALETTE, "tokyo-night");
	await wearing("#1a1b26");
	page.behavior.setPreference(DARK_PALETTE, "pi");
	await waitFor(() => assert.equal(worn("--semantic-color-background-canvas"), ""));
});

it("squares the corners when asked", async () => {
	page.behavior.setPreference(Appearance, "dark");
	page.behavior.setPreference(DARK_PALETTE, "tokyo-night");
	page.behavior.setPreference(CORNERS, "square");
	await wearing("#1a1b26");
	assert.equal(worn("--semantic-dimension-radius-default"), "0px");
});
