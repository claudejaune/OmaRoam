// What a palette becomes on Pi Roam: the token map, and the invariants every one of the 22 has to hold.
//
// The mapping is a judgement about 64 tokens; these checks are the parts of it that would be a silent, ugly bug if they
// slipped — text nobody can read, a page painted in the wrong direction, a corner that is square in one place and
// round in another.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrast, luminance } from "../color.ts";
import { PORTS } from "../palettes.ts";
import { SQUARE_CORNERS, tokensFor } from "../tokens.ts";

/** The pairs that must always read: body text on the page, its dimmer steps, and the ink on each fill. */
const READABLE: readonly [string, string, number][] = [
	["--semantic-color-text-primary", "--semantic-color-background-canvas", 4.5],
	["--semantic-color-text-secondary", "--semantic-color-background-canvas", 3.5],
	["--semantic-color-text-primary", "--semantic-color-background-surface", 4.5],
	["--semantic-color-text-on-primary-fill", "--semantic-color-background-fill-primary", 3],
	["--semantic-color-text-on-inverse-fill", "--semantic-color-background-fill-inverse", 3],
	["--semantic-color-icon-primary", "--semantic-color-background-canvas", 3],
];

describe("the token map", () => {
	it("paints every token with something a browser will take", () => {
		for (const entry of PORTS) {
			for (const [token, value] of Object.entries(tokensFor(entry.palette, entry.scheme))) {
				assert.match(
					value,
					/^(#[0-9a-f]{6}|#[0-9a-f]{8}|rgba?\([0-9., ]+\)|\d+(\.\d+)?rem|\d+px)$/,
					`${entry.id} ${token}=${value}`,
				);
			}
		}
	});

	it("keeps the text readable on every port", () => {
		for (const entry of PORTS) {
			const tokens = tokensFor(entry.palette, entry.scheme);
			for (const [ink, ground, least] of READABLE) {
				const ratio = contrast(tokens[ink], tokens[ground]);
				assert.ok(ratio >= least, `${entry.id}: ${ink} on ${ground} is ${ratio.toFixed(2)}:1, needs ${least}:1`);
			}
		}
	});

	it("paints the page in the direction the scheme says", () => {
		for (const entry of PORTS) {
			const tokens = tokensFor(entry.palette, entry.scheme);
			const page = luminance(tokens["--semantic-color-background-canvas"]);
			const light = entry.scheme === "light";
			assert.ok(
				light ? page > 0.5 : page < 0.5,
				`${entry.id}: a ${entry.scheme} page at luminance ${page.toFixed(2)}`,
			);
		}
	});

	it("names every token it is asked to fill, and none twice", () => {
		const tokens = tokensFor(PORTS[0].palette, "dark");
		const keys = Object.keys(tokens);
		assert.equal(new Set(keys).size, keys.length);
		assert.ok(keys.length > 50, `${keys.length} tokens is fewer than the mapping covers`);
	});
});

describe("square corners", () => {
	it("zeroes every radius and changes nothing else", () => {
		const round = tokensFor(PORTS[0].palette, "dark");
		const square = { ...round, ...SQUARE_CORNERS };
		for (const [token, value] of Object.entries(SQUARE_CORNERS)) {
			assert.equal(value, "0px", `${token} should go to zero, not ${value}`);
			assert.ok(token.startsWith("--semantic-dimension-radius-"), `${token} is not a radius`);
			assert.equal(square[token], "0px");
		}
	});

	it("covers the radii the map itself writes", () => {
		const round = tokensFor(PORTS[0].palette, "dark");
		const radii = Object.keys(round).filter((token) => token.startsWith("--semantic-dimension-radius-"));
		for (const token of radii) {
			assert.ok(token in SQUARE_CORNERS, `${token} is painted round and never squared`);
		}
	});
});
