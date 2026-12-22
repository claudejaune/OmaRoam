// Two colours and a hex: all the colour work the pixel field needs.
//
// The field wants three colours from the page it is painted on — the page's ground, its ink, and whatever the theme
// uses as its brand — and a ramp between them. That is the whole of it, so this file is two functions rather than a
// palette model; the themes plugin owns what a palette *is*, and the field simply asks the page what it is wearing.

/** `a` stepped `amount` of the way toward `b`, both `#rrggbb`. */
export function mix(a: string, b: string, amount: number): string {
	const left = rgb(a);
	const right = rgb(b);
	const t = Math.min(1, Math.max(0, amount));
	const parts: string[] = [];
	for (let i = 0; i < 3; i += 1) {
		const step = Math.round(left[i] + (right[i] - left[i]) * t);
		parts.push(step.toString(16).padStart(2, "0"));
	}
	return `#${parts.join("")}`;
}

/** The three channels of a `#rrggbb`, or black for anything else. */
function rgb(hex: string): readonly [number, number, number] {
	const n = Number.parseInt(hex.slice(1), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const SHORT = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i;
const LONG = /^#[0-9a-f]{6}$/i;

/**
 * Any CSS colour as `#rrggbb`.
 *
 * A custom property reads back exactly what it was declared as, and Pi Roam's tokens are declared as `var()` chains
 * that resolve to a primitive — so the computed value is usually a hex already, and sometimes an `oklch()` or a name.
 * An off-screen probe lets the engine resolve whatever is left to an `rgb()` triple, which is the only form this file
 * can turn round.
 */
let probe: HTMLSpanElement | null = null;
export function hexOf(value: string | null | undefined, fallback: string): string {
	const raw = String(value ?? "").trim();
	if (raw === "") return fallback;
	if (LONG.test(raw)) return raw.toLowerCase();
	const short = SHORT.exec(raw);
	if (short !== null) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase();
	if (typeof document === "undefined") return fallback;
	if (probe === null) {
		probe = document.createElement("span");
		probe.style.cssText = "position:fixed;left:-9999px;top:0;width:0;height:0;visibility:hidden";
		document.body.appendChild(probe);
	}
	probe.style.color = "";
	probe.style.color = raw;
	const computed = getComputedStyle(probe).color;
	const found = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(computed);
	if (found === null) return fallback;
	let hex = "#";
	for (let i = 1; i <= 3; i += 1) hex += Number(found[i]).toString(16).padStart(2, "0");
	return hex.toLowerCase();
}

/** Take the probe out of the document; the field calls this when it is taken out. */
export function dropProbe(): void {
	if (probe === null) return;
	probe.remove();
	probe = null;
}
