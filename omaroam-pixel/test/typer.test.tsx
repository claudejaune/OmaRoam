// The typewriter on a real heading: what it owns while it runs, and what it gives back when it stops.
//
// The rotation's rules are checked in `field.test.ts` without a DOM. What needs a document is the glue around them: the
// heading's own text, the block held at its tallest phrase so no phrase can shove the page around, and the caret
// attribute the stylesheet blinks. All of it has to be undone on teardown — the heading belongs to Pi Roam, and a
// plugin that leaves its words changed has broken the start screen for whoever turns the plugin off.

import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { waitFor } from "@testing-library/dom";
import { PHRASES, PREFIX } from "../messages.ts";
import { mountTyper } from "../typer.ts";

/** A start screen's head, as the coding plugin draws it: a block, a heading whose text the product owns. */
function head(): { readonly block: HTMLElement; readonly heading: HTMLElement } {
	const block = document.createElement("div");
	const heading = document.createElement("h2");
	heading.textContent = "What do you want to do?";
	block.append(heading);
	document.body.append(block);
	return { block, heading };
}

const cleanup: (() => void)[] = [];
beforeEach(() => {
	document.body.innerHTML = "";
});
afterEach(() => {
	for (const off of cleanup.splice(0).reverse()) off();
	document.body.innerHTML = "";
});

it("leaves the heading alone until it is asked, and gives its own words back", () => {
	const { block, heading } = head();
	const off = mountTyper(heading, PHRASES, false, true, PREFIX);
	cleanup.push(off);

	// Reduced motion: one phrase, shown at once, no timers to wait on.
	assert.ok(
		(PHRASES as readonly string[]).some((p) => heading.textContent === PREFIX + p),
		heading.textContent,
	);
	assert.equal(heading.hasAttribute("data-omap-typing"), false);
	assert.notEqual(heading.textContent, "What do you want to do?");

	off();
	assert.equal(heading.textContent, "What do you want to do?");
	assert.equal(block.style.minHeight, "");
});

it("holds the block at its tallest phrase and puts its own height back", () => {
	const { block, heading } = head();
	// The reservation is what stops a longer phrase from shoving the composer down, so it belongs to the animating
	// modes: with reduced motion there is one phrase and nothing to hold the room for.
	const off = mountTyper(heading, PHRASES, false, false, PREFIX);
	cleanup.push(off);
	assert.match(block.style.minHeight, /^\d+px$/);
	off();
	assert.equal(block.style.minHeight, "");
});

it("types, and is caught mid-word with the caret solid", async () => {
	const { heading } = head();
	const off = mountTyper(heading, PHRASES, false, false, PREFIX);
	cleanup.push(off);

	await waitFor(() => assert.ok((heading.textContent ?? "").length > 0, "nothing typed"));
	// The fixed front is always there, and what follows it is the front of one of the tails.
	const typed = (heading.textContent ?? "").slice(PREFIX.length);
	assert.ok((heading.textContent ?? "").startsWith(PREFIX), "the fixed front is gone");
	assert.ok(
		PHRASES.some((phrase) => phrase.startsWith(typed)),
		`"${typed}" is not the front of any tail`,
	);
	// Solid while typing: the attribute is there, and it says "not blinking".
	assert.equal(heading.getAttribute("data-omap-typing"), "1");
});

it("types one phrase in the one-shot mode and stops there", async () => {
	const { heading } = head();
	const off = mountTyper(heading, PHRASES, true, false, PREFIX);
	cleanup.push(off);

	const longest = Math.max(...PHRASES.map((phrase) => phrase.length));
	await waitFor(() => assert.ok((PHRASES as readonly string[]).some((p) => heading.textContent === PREFIX + p)), {
		timeout: longest * 200 + 2000,
	});
	assert.equal(heading.getAttribute("data-omap-typing"), "0");
	const done = heading.textContent;
	// Still, a moment later: the one-shot mode does not delete and turn.
	await new Promise((resolve) => setTimeout(resolve, 300));
	assert.equal(heading.textContent, done);
});

it("restores the heading when the mode changes under it", async () => {
	const { heading } = head();
	const off = mountTyper(heading, PHRASES, false, false, PREFIX);
	await waitFor(() => assert.ok((heading.textContent ?? "").length > 0));
	off();
	assert.equal(heading.textContent, "What do you want to do?");
	assert.equal(heading.hasAttribute("data-omap-typing"), false);
});
