// The omarchy.org hero's pixel field, ported: a lattice of square cells whose resting luminance comes from a drifting
// value-noise blob, dithered onto those cells with a classic 8×8 Bayer matrix, lit further by the pointer, and stamped
// by a press with the Omarchy mark growing out of the click point and dissolving back through the dither.
//
// Three pieces of the site's hero are deliberately absent. The wordmark reveal is `ttfx`, a WASM terminal engine the
// site loads from its own bundle; there is no Omarchy wordmark here to reveal, and a Pi Roam plugin ships no bundle.
// The music spectrum needs the audio graph, which lives in OmaMusic and is not ported. The wandering sprite is the
// site's own idle motion and stays on the site: this field answers the user, nothing else.
//
// What changed in the port is where it hangs. OmaSeek hunted the harness's hero with a MutationObserver and mounted a
// canvas into it; here `web.tsx` owns a wrapper element and hands it over, so this file never looks at the document
// except to read the palette off it and to listen for the pointer. The maths — the noise, the dither, the ramp, the
// mark — came across untouched, and is kept apart from the canvas so it can be tested without one.

import { dropProbe, hexOf, mix } from "./color.ts";

/** The site's lattice, derived rather than hard-coded: its grid is the wordmark slot split into the wordmark's 81 columns. */
export const GRID_CELLS = 81;
const SLOT_FRACTION = 0.88;
const SLOT_INSET = 48;
const SLOT_MAX = 896;
/** Floor for that derivation, in CSS px, so a narrow column still has a field. */
const CELL_MIN = 3;
/** Tileable value noise, and how many cells one blob covers. */
export const NOISE_SIZE = 128;
export const CELLS_PER_NOISE = 9;
/** Cursor reach, in cells. */
const CURSOR_CELLS = 12;
/** Frame throttle: the site repaints at most every 25 ms. */
const FRAME_MS = 25;
/**
 * Ambient clock rate: the drifting noise and the twinkle over it run at a quarter of the site's pace, which reads as
 * calm rather than busy. The interaction timing is untouched — a press still grows and a glow still follows the
 * pointer in real time, or the field would feel laggy instead of calm.
 */
const AMBIENT_RATE = 1 / 4;
/** Press charge: a full second and a change is a big stamp. */
const CHARGE_TIME = 1.1;
const CHARGE_FROM = 0.45;
const CHARGE_GROWTH = 1.6;
/**
 * The site's clear oval, per axis: nothing inside `RAMP_INNER`, full density past `RAMP_INNER + RAMP_SPAN`. A radius
 * of 1 is the half-extent of the canvas *on that axis*, so the shape scales with the column instead of saturating the
 * way a single half-width did.
 */
export const RAMP_INNER = 0.42;
export const RAMP_SPAN = 0.85;
/** The clear region is a shade taller than wide, as the hero's copy is. */
export const RAMP_Y_SCALE = 0.82;
/** The site's vertical gradient: the first band of the field fades up from `RAMP_FLOOR`. */
export const RAMP_FLOOR = 0.16;
const RAMP_TOP_PX = 24;
const RAMP_FADE_PX = 130;

/** Classic 8×8 ordered dither matrix, 0..63. */
export const BAYER: readonly number[] = [
	0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30,
	54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23,
	61, 29, 53, 21,
];

/**
 * The square-spiral Omarchy mark as a 15×15 bitmap, from the site's own `omarchy-logo.svg`. A press stamps this onto
 * the cell grid, growing from under one cell per logo pixel to a few, and dissolving through the dither.
 */
export const LOGO_SIZE = 15;
export const LOGO_ROWS: readonly string[] = [
	"111111111111111",
	"100000010000001",
	"101111110001101",
	"101000000000101",
	"101000000000101",
	"101000000000101",
	"101000000000101",
	"111000000000101",
	"101000000000101",
	"101000000000101",
	"101000000000101",
	"101000000000101",
	"101111111111101",
	"100000010000001",
	"111111110111111",
];

/** Whether the mark covers the logo-cell at (`col`, `row`), out of range being no. */
export function logoAt(col: number, row: number): boolean {
	if (col < 0 || row < 0 || col >= LOGO_SIZE || row >= LOGO_SIZE) return false;
	return LOGO_ROWS[row].charAt(col) === "1";
}

/** White noise into soft blobs: one LCG, two box passes, stretched back out to 0..1. */
export function buildNoise(seed: number, size = NOISE_SIZE): Float32Array {
	let state = seed >>> 0;
	const random = () => {
		state = (state * 1664525 + 1013904223) >>> 0;
		return state / 4294967296;
	};
	let field = new Float32Array(size * size);
	for (let i = 0; i < field.length; i += 1) field[i] = random();
	for (let pass = 0; pass < 2; pass += 1) {
		const next = new Float32Array(size * size);
		for (let y = 0; y < size; y += 1) {
			for (let x = 0; x < size; x += 1) {
				let sum = 0;
				for (let dy = -1; dy <= 1; dy += 1) {
					for (let dx = -1; dx <= 1; dx += 1) {
						sum += field[((y + dy + size) % size) * size + ((x + dx + size) % size)];
					}
				}
				next[y * size + x] = sum / 9;
			}
		}
		field = next;
	}
	let lo = Number.POSITIVE_INFINITY;
	let hi = Number.NEGATIVE_INFINITY;
	for (const value of field) {
		if (value < lo) lo = value;
		if (value > hi) hi = value;
	}
	const span = hi - lo || 1;
	for (let i = 0; i < field.length; i += 1) field[i] = (field[i] - lo) / span;
	return field;
}

/** A fixed 64×64 tile of per-cell threshold offsets, tiled over the grid. */
export function buildJitter(seed: number): Float32Array {
	let state = seed >>> 0;
	const tile = new Float32Array(64 * 64);
	for (let i = 0; i < tile.length; i += 1) {
		state = (state * 1664525 + 1013904223) >>> 0;
		tile[i] = state / 4294967296;
	}
	return tile;
}

/** Bilinear sample of the noise tile, wrapping. */
export function sampleNoise(field: Float32Array, x: number, y: number, size = NOISE_SIZE): number {
	const xi = Math.floor(x);
	const yi = Math.floor(y);
	const fx = x - xi;
	const fy = y - yi;
	const x0 = ((xi % size) + size) % size;
	const y0 = ((yi % size) + size) % size;
	const x1 = (x0 + 1) % size;
	const y1 = (y0 + 1) % size;
	const sx = fx * fx * (3 - 2 * fx);
	const sy = fy * fy * (3 - 2 * fy);
	const a = field[y0 * size + x0];
	const b = field[y0 * size + x1];
	const c = field[y1 * size + x0];
	const d = field[y1 * size + x1];
	return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

/**
 * The cell's threshold: mostly the ordered matrix, a little scattered by the jitter tile.
 *
 * Bayer alone would light the same low-index cells everywhere and read as a regular lattice; the jitter scatters the
 * resting field while the ordered structure still shows where the cursor or a stamp pushes luminance high.
 */
export function thresholdAt(bayer: readonly number[], jitter: Float32Array, row: number, col: number): number {
	return 0.78 * ((bayer[(row & 7) * 8 + (col & 7)] + 0.5) / 64) + 0.22 * jitter[(row & 63) * 64 + (col & 63)];
}

/** What one cell of the ramp is worth: 0 in the clear middle, 1 at full density. */
export function rampAt(nx: number, ny: number, fade: number): number {
	const rr = Math.sqrt(nx * nx + ny * ny * RAMP_Y_SCALE);
	const eased = Math.min(1, Math.max(0, (rr - RAMP_INNER) / RAMP_SPAN));
	return eased * eased * fade;
}

/** How far a held press has charged, 0..1. */
export function chargeOf(now: number, start: number): number {
	return Math.min((now - start) / 1000 / CHARGE_TIME, 1);
}

/** The field's five inks, stepped off whatever the page is wearing. */
export type FieldInks = {
	readonly dim: string;
	readonly mid: string;
	readonly lit: string;
	readonly hover: string;
	readonly crest: string;
};

/**
 * The field's inks, read off the page rather than from a theme.
 *
 * This is the whole seam to the themes plugin: the field asks the page for its ground, its ink and its brand fill, and
 * paints the ramp between them. With the themes plugin absent it gets Pi Roam's own palette and works unchanged; with
 * it present it follows every palette change, because a remount re-reads the same three properties.
 */
export function fieldInks(host: HTMLElement): FieldInks {
	const read = getComputedStyle(host);
	const named = (name: string, fallback: string) => hexOf(read.getPropertyValue(name), fallback);
	const brand = named("--semantic-color-background-fill-primary", "#9ece6a");
	const ink = named("--semantic-color-text-primary", "#a9b1d6");
	const bg = named("--semantic-color-background-canvas", "#1a1b26");
	// The site's field runs from a barely-there dim to a crest of near-ink white; the same ramp falls out of the
	// theme's brand and text colours.
	return {
		dim: mix(bg, brand, 0.34),
		mid: mix(bg, brand, 0.62),
		lit: brand,
		hover: mix(brand, ink, 0.35),
		crest: mix(brand, ink, 0.68),
	};
}

/** A press is never a control: buttons, links and the composer itself never stamp. */
function isControl(target: EventTarget | null): boolean {
	if (!(target instanceof Element)) return false;
	return target.closest('a,button,input,select,textarea,label,[role="button"],[contenteditable="true"]') !== null;
}

/** One stamp: a mark born at a point, growing from `from` to `to` cells over `life` seconds. */
type Ping = {
	readonly x: number;
	readonly y: number;
	readonly born: number;
	readonly from: number;
	readonly to: number;
	readonly life: number;
};

/**
 * One field on one host, for as long as that host is shown.
 *
 * @param host - the element the field paints behind; it must hold a stacking context for its own `z-index: -1` child.
 * @param live - whether the pointer may light and stamp (mode `interactive`).
 * @param onStale - called when the host leaves the document; the field releases itself rather than wait to be told.
 * @param className - the class the field's own stylesheet hangs the canvas's rules on.
 * @param focus - what the clear oval is centred on (the composer), when the host is bigger than what it protects.
 * @returns the disposer taking the canvas and every listener back out.
 */
export function mountField(
	host: HTMLElement,
	live: boolean,
	onStale: () => void,
	className: string,
	focus: HTMLElement | null = null,
): () => void {
	const canvas = document.createElement("canvas");
	canvas.className = className;
	canvas.setAttribute("aria-hidden", "true");
	host.append(canvas);
	const context = canvas.getContext("2d");
	if (context === null) {
		canvas.remove();
		return () => {};
	}
	// Named again after the check: a hoisted `function` below reads `g`, and TypeScript will not carry a narrowing into
	// a declaration it hoists above the check that made it.
	const g = context;

	const stale = () => !host.isConnected;
	const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
	const noise = buildNoise(0x9ece6a);
	const jitter = buildJitter(0x0a1f14);
	const palette = fieldInks(host);

	let dpr = 1;
	let width = 0;
	let height = 0;
	let cell = 8;
	let originX = 0;
	let cols = 0;
	let rows = 0;
	let ramp = new Float32Array(0);

	let pointer = { x: -1e7, y: -1e7 };
	let strength = 0;
	let targetStrength = 0;
	let pings: readonly Ping[] = [];
	let holding: { readonly x: number; readonly y: number; readonly start: number } | null = null;

	/** Cells per noise unit → the same blob size however big the column is. */
	function measure(): boolean {
		const box = host.getBoundingClientRect();
		if (box.width < 1 || box.height < 1) return false;
		dpr = Math.min(window.devicePixelRatio || 1, 2);
		const nextW = Math.round(box.width * dpr);
		const nextH = Math.round(box.height * dpr);
		// Assigning canvas.width wipes the buffer: only do it when it changed.
		if (nextW !== width || nextH !== height) {
			width = nextW;
			height = nextH;
			canvas.width = width;
			canvas.height = height;
		}

		// The site has no fixed cell either: one cell is the wordmark slot over its 81 columns, so the lattice
		// coarsens and tightens with the column.
		const slot = Math.min(SLOT_FRACTION * (box.width - SLOT_INSET), SLOT_MAX);
		cell = Math.max(CELL_MIN, Math.round(((slot > 0 ? slot : box.width) * dpr) / GRID_CELLS));
		cols = Math.max(1, Math.ceil(width / cell));
		rows = Math.max(1, Math.ceil(height / cell));

		// The clear oval sits on the composer, not on the middle of whatever the host happens to be: the site centres
		// it on the wordmark slot for the same reason — the copy is what the field must not run under.
		const seat = focus?.getBoundingClientRect();
		const cx = seat === undefined || seat.width < 1 ? width / 2 : (seat.left + seat.width / 2 - box.left) * dpr;
		const cy = seat === undefined || seat.height < 1 ? height / 2 : (seat.top + seat.height / 2 - box.top) * dpr;
		// The lattice is centred on that and starts at the canvas top. Nothing is clipped: the whole canvas is a field,
		// and the ramp alone decides where it is dark.
		originX = cx - (cols * cell) / 2;

		// Each axis normalised against its own half-extent: the eased oval, and — with nothing to centre on — the
		// gradient that keeps the top of the field at a sixth of its density.
		ramp = new Float32Array(cols * rows);
		const halfW = width / 2;
		const halfH = height / 2;
		for (let row = 0; row < rows; row += 1) {
			const y = (row + 0.5) * cell;
			const ny = (y - cy) / halfH;
			const fade =
				seat === undefined || seat.width < 1
					? Math.min(1, Math.max(RAMP_FLOOR, (y / dpr - RAMP_TOP_PX) / RAMP_FADE_PX))
					: 1;
			for (let col = 0; col < cols; col += 1) {
				const x = originX + (col + 0.5) * cell;
				ramp[row * cols + col] = rampAt((x - cx) / halfW, ny, fade);
			}
		}
		return true;
	}

	/** Release a stamp: the mark grows from under a cell to a few of them. */
	function launch(x: number, y: number, charge: number, now: number): void {
		const from = CHARGE_FROM + CHARGE_GROWTH * charge;
		pings = pings.slice(-3).concat({
			x,
			y,
			born: now,
			from,
			to: (from + 1 + 3.2 * charge) * (0.92 + Math.random() * 0.16),
			life: (0.65 + 0.55 * charge) * (0.92 + Math.random() * 0.16),
		});
	}

	function draw(time: number): void {
		// Only the ambient terms read this clock; stamps and the cursor glow keep their own real-time timing.
		const t = reduced ? 0 : (time / 1000) * AMBIENT_RATE;
		strength += (targetStrength - strength) * 0.3;
		g.clearRect(0, 0, width, height);

		const glows =
			live && strength > 0.01
				? [{ x: pointer.x, y: pointer.y, s: strength, reach: CURSOR_CELLS * cell * (0.45 + 0.55 * strength) }]
				: [];

		const stamps: { x: number; y: number; cellPx: number; amp: number }[] = [];
		if (live && pings.length > 0) {
			pings = pings.filter((ping) => (time - ping.born) / 1000 < ping.life);
			for (const ping of pings) {
				const age = (time - ping.born) / 1000 / ping.life;
				const grow = 1 - (1 - age) ** 3;
				stamps.push({
					x: ping.x,
					y: ping.y,
					cellPx: cell * (ping.from + (ping.to - ping.from) * grow),
					amp: (1 - age) ** 1.7,
				});
			}
		}
		if (live && holding !== null) {
			stamps.push({
				x: holding.x,
				y: holding.y,
				cellPx: cell * (CHARGE_FROM + CHARGE_GROWTH * chargeOf(time, holding.start)),
				amp: 0.9,
			});
		}

		/** The strongest stamp covering a device-px point, if any. */
		const stampAt = (px: number, py: number): number => {
			let amp = 0;
			for (const stamp of stamps) {
				const lx = Math.floor((px - stamp.x) / stamp.cellPx + LOGO_SIZE / 2);
				const ly = Math.floor((py - stamp.y) / stamp.cellPx + LOGO_SIZE / 2);
				if (logoAt(lx, ly) && stamp.amp > amp) amp = stamp.amp;
			}
			return amp;
		};

		for (let row = 0; row < rows; row += 1) {
			const yTop = row * cell;
			const y = Math.round(yTop);
			const cellH = Math.round(yTop + cell) - y;
			const cy = yTop + cell / 2;
			for (let col = 0; col < cols; col += 1) {
				const xLeft = originX + col * cell;
				const shade = ramp[row * cols + col];
				let lum = 0;
				if (shade > 0.002) {
					const u = col / CELLS_PER_NOISE;
					const v = row / CELLS_PER_NOISE;
					const base =
						0.6 * sampleNoise(noise, u + t * 0.14, v - t * 0.055) +
						0.4 * sampleNoise(noise, u * 0.55 - t * 0.08, v * 0.55 + t * 0.06);
					const twinkle = 0.5 + 0.5 * Math.sin(t * 1.1 + jitter[(row * 37 + col * 11) & 4095] * 6.283);
					lum = shade * (0.3 + 0.52 * base * base + 0.18 * twinkle) * 0.62;
				}

				const cxp = xLeft + cell / 2;
				let glowAmount = 0;
				for (const glow of glows) {
					const dx = cxp - glow.x;
					const dy = cy - glow.y;
					const dist = Math.sqrt(dx * dx + dy * dy);
					if (dist < glow.reach) {
						const falloff = 1 - dist / glow.reach;
						const amount = falloff * falloff * glow.s;
						if (amount > glowAmount) glowAmount = amount;
					}
				}
				lum += glowAmount * 0.6;

				let waveAmount = 0;
				if (stamps.length > 0) {
					waveAmount = stampAt(cxp, cy);
					lum += waveAmount * 1.15;
				}

				if (lum <= thresholdAt(BAYER, jitter, row, col)) continue;

				const heat = glowAmount > waveAmount ? glowAmount : waveAmount;
				g.fillStyle =
					heat > 0.75 ? palette.crest : heat > 0.34 ? palette.lit : heat > 0.1 ? palette.mid : palette.dim;
				const x = Math.round(xLeft);
				g.fillRect(x, y, Math.round(xLeft + cell) - x, cellH);
			}
		}
	}

	let frame = 0;
	let lastDraw = 0;
	function loop(now: number): void {
		// Checked before re-arming: a stale field stops its own loop and hands the teardown to whoever mounted it.
		if (stale()) {
			onStale();
			return;
		}
		frame = requestAnimationFrame(loop);
		if (now - lastDraw < FRAME_MS) return;
		lastDraw = now;
		draw(now);
	}

	/** Pointer position in canvas device px, plus whether it is on the host. */
	function locate(event: PointerEvent): { readonly inside: boolean; readonly x: number; readonly y: number } {
		const box = host.getBoundingClientRect();
		return {
			inside:
				event.clientX >= box.left &&
				event.clientX <= box.right &&
				event.clientY >= box.top &&
				event.clientY <= box.bottom,
			x: (event.clientX - box.left) * dpr,
			y: (event.clientY - box.top) * dpr,
		};
	}

	function onPointerMove(event: PointerEvent): void {
		if (!live || reduced) return;
		const at = locate(event);
		if (!holding) targetStrength = at.inside ? 1 : 0;
		if (!at.inside) return;
		pointer = { x: at.x, y: at.y };
	}

	function onPointerDown(event: PointerEvent): void {
		if (!live || reduced) return;
		const at = locate(event);
		if (!at.inside) return;
		pointer = { x: at.x, y: at.y };
		if (isControl(event.target)) return;
		targetStrength = 0;
		holding = { x: at.x, y: at.y, start: performance.now() };
	}

	function onPointerUp(event: PointerEvent): void {
		if (!live || holding === null) return;
		if (finePointer) targetStrength = locate(event).inside ? 1 : 0;
		const now = performance.now();
		launch(holding.x, holding.y, chargeOf(now, holding.start), now);
		holding = null;
	}

	// Losing the pointer, or a right-click over a held press, cancels the charge rather than firing it.
	const onCancel = () => {
		holding = null;
	};

	// A host with no box yet (mounted before layout) cannot be measured, but the loop still starts: it no-ops on a
	// zero-size canvas and picks the field up as soon as the column has one.
	measure();
	if (reduced) draw(0);
	else frame = requestAnimationFrame(loop);

	let resize: ResizeObserver | null = null;
	if (typeof ResizeObserver !== "undefined") {
		resize = new ResizeObserver(() => {
			// A resize can land in the same tick as the host going away; drawing then would paint one stale frame after
			// the hero was gone.
			if (stale()) {
				onStale();
				return;
			}
			if (!measure()) return;
			// Repaint in the same tick: waiting for the throttled frame would leave a just-cleared buffer on screen.
			draw(reduced ? 0 : lastDraw);
		});
		resize.observe(host);
	}

	window.addEventListener("pointermove", onPointerMove, { passive: true });
	window.addEventListener("pointerdown", onPointerDown, { passive: true });
	window.addEventListener("pointerup", onPointerUp, { passive: true });
	window.addEventListener("pointercancel", onCancel, { passive: true });
	window.addEventListener("contextmenu", onCancel, { passive: true });

	return () => {
		cancelAnimationFrame(frame);
		resize?.disconnect();
		window.removeEventListener("pointermove", onPointerMove);
		window.removeEventListener("pointerdown", onPointerDown);
		window.removeEventListener("pointerup", onPointerUp);
		window.removeEventListener("pointercancel", onCancel);
		window.removeEventListener("contextmenu", onCancel);
		canvas.remove();
		dropProbe();
	};
}
