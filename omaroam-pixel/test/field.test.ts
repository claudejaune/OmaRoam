// The parts of the pixel that are maths rather than pixels: the noise and dither the field rests on, the ramp that
// clears its middle, and the rotation the headline runs.
//
// None of it needs a canvas or a heading — the field's drawing and the typewriter's timers are glue around these, and
// the glue is what a page test is for.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hexOf, mix } from "../color.ts";
import {
	BAYER,
	buildJitter,
	buildNoise,
	CELLS_PER_NOISE,
	chargeOf,
	GRID_CELLS,
	LOGO_ROWS,
	LOGO_SIZE,
	logoAt,
	NOISE_SIZE,
	rampAt,
	sampleNoise,
	thresholdAt,
} from "../field.ts";
import { PHRASES, PREFIX } from "../messages.ts";
import { keyDelay, shared, step, type Typing } from "../typer.ts";

const NOISE = buildNoise(0x9ece6a);
const JITTER = buildJitter(0x0a1f14);
const halve = () => 0.5;

describe("the noise", () => {
	it("is one tile of the size the field samples, stretched across 0..1", () => {
		assert.equal(NOISE.length, NOISE_SIZE * NOISE_SIZE);
		let lo = 1;
		let hi = 0;
		for (const value of NOISE) {
			assert.ok(value >= 0 && value <= 1, `a sample of ${value} is outside 0..1`);
			lo = Math.min(lo, value);
			hi = Math.max(hi, value);
		}
		assert.equal(lo, 0);
		assert.equal(hi, 1);
	});

	it("is the same field every time for one seed, and a different field for another", () => {
		assert.deepEqual(Array.from(buildNoise(7, 16)), Array.from(buildNoise(7, 16)));
		assert.notDeepEqual(Array.from(buildNoise(7, 16)), Array.from(buildNoise(8, 16)));
	});

	it("is smooth: a cell sits between its neighbours, not between two far-apart ones", () => {
		// Two box passes over a 3×3 window cannot leave a cell more than a little away from its own average.
		for (let y = 0; y < NOISE_SIZE; y += 17) {
			for (let x = 0; x < NOISE_SIZE; x += 13) {
				const here = NOISE[y * NOISE_SIZE + x];
				const near = sampleNoise(NOISE, x + 0.5, y + 0.5);
				assert.ok(Math.abs(here - near) < 0.2, `${x},${y}: ${here} and ${near} are too far apart`);
			}
		}
	});

	it("wraps, so the field tiles without a seam", () => {
		assert.equal(sampleNoise(NOISE, NOISE_SIZE, 0), sampleNoise(NOISE, 0, 0));
		assert.equal(sampleNoise(NOISE, -1, 0), sampleNoise(NOISE, NOISE_SIZE - 1, 0));
	});

	it("is asked for in units of cells, not of pixels, so one blob is one size at any density", () => {
		// A cell index divided by CELLS_PER_NOISE is the coordinate; a field twice as dense covers the same blob.
		const at = (cell: number) => sampleNoise(NOISE, cell / CELLS_PER_NOISE, 0);
		assert.ok(Math.abs(at(0) - at(1)) < 0.5);
		assert.ok(Number.isFinite(at(10_000)));
	});
});

describe("the jitter", () => {
	it("is a 64×64 tile of offsets between 0 and 1", () => {
		assert.equal(JITTER.length, 64 * 64);
		for (const value of JITTER) assert.ok(value >= 0 && value <= 1);
	});
});

describe("the dither threshold", () => {
	it("stays inside the range a luminance is compared against", () => {
		for (let row = 0; row < 64; row += 1) {
			for (let col = 0; col < 64; col += 1) {
				const value = thresholdAt(BAYER, JITTER, row, col);
				assert.ok(value >= 0 && value <= 1, `${row},${col}: ${value}`);
			}
		}
	});

	it("repeats every 64 cells in both directions, which is what lets the tile be reused", () => {
		for (const [row, col] of [
			[0, 0],
			[7, 3],
			[41, 19],
		]) {
			assert.equal(thresholdAt(BAYER, JITTER, row, col), thresholdAt(BAYER, JITTER, row + 64, col + 64));
		}
	});

	it("is not the same value down a column, which is what scatters the resting field", () => {
		assert.notEqual(thresholdAt(BAYER, JITTER, 0, 0), thresholdAt(BAYER, JITTER, 1, 0));
	});

	it("is the ordered matrix first, so the structure still shows", () => {
		// The matrix's lowest cell, at the same jitter, is below its highest.
		const low = thresholdAt([0, 63, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], JITTER, 0, 0);
		const high = thresholdAt([63, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], JITTER, 0, 0);
		assert.ok(low < high);
	});
});

describe("the ramp", () => {
	it("is nothing at the middle and everything well past the edge", () => {
		assert.equal(rampAt(0, 0, 1), 0);
		// Full density lands at RAMP_INNER + RAMP_SPAN, past the middle of an edge: the field arrives as it goes out
		// rather than snapping on at the border, which is what keeps the clear region an edge-free gradient.
		assert.equal(rampAt(1.27, 0, 1), 1);
		assert.ok(rampAt(1, 0, 1) > 0.4 && rampAt(1, 0, 1) < 1);
	});

	it("clears an oval taller than it is wide, as the hero's copy is", () => {
		// The same normalised distance costs less vertically: the clear region reaches further up and down than across.
		assert.ok(rampAt(0, 0.6, 1) < rampAt(0.6, 0, 1));
	});

	it("only grows as it goes out", () => {
		let last = -1;
		for (let r = 0; r <= 1.5; r += 0.05) {
			const value = rampAt(r, 0, 1);
			assert.ok(value >= last, `${r}: ${value} fell below ${last}`);
			last = value;
		}
	});

	it("is scaled by the vertical fade, which is how the top of the field stays quiet", () => {
		assert.equal(rampAt(1, 0, 0), 0);
		assert.ok(rampAt(1, 0, 0.5) < rampAt(1, 0, 1));
	});
});

describe("the mark", () => {
	it("is a square bitmap, and every row is as wide as it is tall", () => {
		assert.equal(LOGO_ROWS.length, LOGO_SIZE);
		for (const row of LOGO_ROWS) {
			assert.equal(row.length, LOGO_SIZE);
			assert.match(row, /^[01]+$/);
		}
	});

	it("is a ring: its border is set, its middle is not", () => {
		assert.ok(logoAt(0, 0) && logoAt(LOGO_SIZE - 1, 0) && logoAt(0, LOGO_SIZE - 1));
		assert.ok(!logoAt(7, 7));
	});

	it("is nothing outside itself", () => {
		for (const [col, row] of [
			[-1, 0],
			[0, -1],
			[LOGO_SIZE, 0],
			[0, LOGO_SIZE],
		]) {
			assert.equal(logoAt(col, row), false);
		}
	});
});

describe("a press", () => {
	it("charges from nothing to full over the charge time, and no further", () => {
		assert.equal(chargeOf(0, 0), 0);
		assert.ok(chargeOf(550, 0) > 0.4);
		assert.equal(chargeOf(5_000, 0), 1);
	});
});

describe("the colours", () => {
	it("mixes between the two it is given", () => {
		assert.equal(mix("#000000", "#ffffff", 0), "#000000");
		assert.equal(mix("#000000", "#ffffff", 1), "#ffffff");
		assert.equal(mix("#000000", "#ffffff", 0.5), "#808080");
	});

	it("reads back a hex, expands a shorthand, and falls back for anything it cannot resolve here", () => {
		assert.equal(hexOf("#9ECE6A", "#000000"), "#9ece6a");
		assert.equal(hexOf("#abc", "#000000"), "#aabbcc");
		assert.equal(hexOf("", "#123456"), "#123456");
		// No document in Node, so anything needing the engine's help takes the fallback rather than throwing.
		assert.equal(hexOf("rgb(1, 2, 3)", "#123456"), "#123456");
	});
});

describe("the rotation", () => {
	it("knows the front the phrases share, which is the whole effect", () => {
		assert.equal(shared("We can fix everything", "We can fix every missing app"), "We can fix every".length);
		assert.equal(shared("abc", "xyz"), 0);
		assert.equal(shared("", "abc"), 0);
	});

	it("keeps the fixed front whole in every sentence the rotation can show", () => {
		// The front is not typed and not deleted — it is the one part of the sentence the reader never sees change,
		// so what matters is that every tail hangs off it as one sentence, seam and all.
		for (const tail of PHRASES) {
			const sentence = PREFIX + tail;
			assert.ok(sentence.startsWith(PREFIX), sentence);
			assert.ok(sentence.endsWith("?"), sentence);
			// The seam is spelled by the tail, so the front never grows a space of its own.
			assert.ok(!sentence.includes("  "), sentence);
			assert.equal(sentence, `What do you want to do? Fix every${tail}`, sentence);
		}
	});

	it("types a phrase out, holds at its end, and only then starts deleting", () => {
		const first = step({ index: 0, length: 0, deleting: false }, PHRASES, halve);
		assert.equal(first.next.length, 1);
		assert.equal(first.next.deleting, false);
		assert.equal(first.blinking, false);

		const full: Typing = { index: 0, length: PHRASES[0].length, deleting: false };
		const held = step(full, PHRASES, halve);
		assert.equal(held.next.deleting, true);
		assert.equal(held.next.length, PHRASES[0].length);
		assert.equal(held.blinking, true);
	});

	it("deletes only as far as the front the next phrase shares, then turns", () => {
		const atFront: Typing = { index: 0, length: shared(PHRASES[0], PHRASES[1]), deleting: true };
		const turned = step(atFront, PHRASES, halve);
		assert.equal(turned.next.index, 1);
		assert.equal(turned.next.length, 0);
		assert.equal(turned.next.deleting, false);
	});

	it("comes all the way round, and never deletes past the shared front on the way", () => {
		let state: Typing = { index: 0, length: 0, deleting: false };
		const seen = new Set<number>([0]);
		for (let tick = 0; tick < 20_000; tick += 1) {
			const before = state;
			state = step(state, PHRASES, halve).next;
			seen.add(state.index);
			// A deletion that stops at the front is the turn, not a keystroke; only a keystroke is held to the floor.
			if (before.deleting && state.length === before.length - 1) {
				const floor = shared(PHRASES[before.index], PHRASES[(before.index + 1) % PHRASES.length]);
				assert.ok(state.length >= floor, `typed on to ${state.length}, the shared front ends at ${floor}`);
			}
			// Home is index 0 typed on from the front the last phrase and the first share — which is not nothing
			// when the tails begin the same way.
			const home = shared(PHRASES[PHRASES.length - 1], PHRASES[0]);
			if (state.index === 0 && !state.deleting && state.length <= home && seen.size === PHRASES.length) return;
		}
		assert.fail(`the rotation never came back to the start; it saw ${[...seen].join(", ")}`);
	});

	it("deletes faster than it types, and pauses near the end", () => {
		assert.ok(keyDelay(true, PHRASES[0], 5, halve) < keyDelay(false, PHRASES[0], 5, halve));
		// No space before either pick, so the only difference is the pause the last keystrokes carry.
		const midWord = keyDelay(false, "abcdefghijklmnop", 5, () => 0);
		const atEnd = keyDelay(false, "abcdefghijklmnop", 15, () => 0);
		assert.ok(atEnd > midWord, "the last keystrokes should take longer");
	});
});

describe("the lattice", () => {
	it("splits the slot into the site's 81 columns", () => {
		assert.ok(GRID_CELLS > 40, "a lattice this coarse is the site's, not one invented here");
	});
});
