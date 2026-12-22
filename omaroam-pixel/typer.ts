// The headline that types itself: omarchy.org's `TypewriterTail`, ported to a Pi Roam heading.
//
// The site renders a static "We can fix every" and types only the tail, so deleting can stop at zero. Here every
// phrase is complete, and `shared` stops the deletion at the front the current phrase and the next share — which, for
// the four hero phrases, is exactly "We can fix every". The reader never sees the front change, which is the whole
// trick: the headline looks like it is thinking of a new ending, not being retyped.
//
// The rhythm is the site's, measured off it: ≈58 ms a keystroke plus up to 60 ms of jitter, a longer pause after a
// word, a catch now and then, and a long hold at the end before the deletion starts. The caret is CSS (`pixel.module.css`)
// driven off the `data-omap-typing` attribute set here — solid while typing, blinking only at a phrase's end — because
// a CSP that refuses an inline `<style>` still takes a stylesheet the plugin ships.

/** Base milliseconds per keystroke, plus up to this much again at random. */
const KEY_MS = 58;
const KEY_JITTER = 60;
const WORD_PAUSE = 95;
const ENDING_PAUSE = 70;
/** How often a keystroke catches, and for how long. */
const HESITATE_ODDS = 0.07;
const HESITATE_MS = 140;
const DELETE_MS = 27;
const HOLD_MS = 2100;
const TURN_MS = 420;

/** How much of the front of these two the reader would not see change. */
export function shared(a: string, b: string): number {
	let i = 0;
	while (i < a.length && i < b.length && a.charAt(i) === b.charAt(i)) i += 1;
	return i;
}

/** How long the next keystroke waits: quicker when deleting, longer after a word and near the end. */
export function keyDelay(deleting: boolean, phrase: string, length: number, random: () => number): number {
	if (deleting) return DELETE_MS;
	let ms = KEY_MS + random() * KEY_JITTER;
	if (phrase.charAt(length - 1) === " ") ms += WORD_PAUSE;
	if (length >= phrase.length - 2) ms += ENDING_PAUSE;
	if (random() < HESITATE_ODDS) ms += HESITATE_MS;
	return ms;
}

/** Where the rotation is between two keystrokes, and what it is waiting for. */
export type Typing = {
	readonly index: number;
	readonly length: number;
	readonly deleting: boolean;
};

/**
 * The next step of the rotation, pure: the state after one keystroke, and how long to wait for the one after that.
 *
 * At the end of a phrase the rotation holds, then deletes back to the front the phrases share, then turns to the next
 * and types on. `blinking` is whether the caret should blink: only at the ends, never mid-word, as on the site.
 */
export function step(
	state: Typing,
	phrases: readonly string[],
	random: () => number,
): { readonly next: Typing; readonly wait: number; readonly blinking: boolean } {
	const phrase = phrases[state.index];
	const onward = (state.index + 1) % phrases.length;

	if (!state.deleting && state.length === phrase.length) {
		return { next: { ...state, deleting: true }, wait: HOLD_MS, blinking: true };
	}
	if (state.deleting && state.length === shared(phrase, phrases[onward])) {
		// The turn starts the next phrase at the front they share, not at nothing: deleting stopped there on
		// purpose, and starting below it would flicker away the characters the reader just watched stay.
		return {
			next: { index: onward, length: shared(phrase, phrases[onward]), deleting: false },
			wait: TURN_MS,
			blinking: false,
		};
	}
	const length = state.length + (state.deleting ? -1 : 1);
	const next = { index: state.index, length, deleting: state.deleting };
	return { next, wait: keyDelay(state.deleting, phrase, length, random), blinking: false };
}

/**
 * Run the rotation on one element.
 *
 * @param el - the heading itself; its text is owned while the rotation runs and put back by the disposer.
 * @param phrases - whole phrases, typed in rotation from a random one.
 * @param once - type one phrase, chosen at random, and stop.
 * @param reduced - show one phrase instead of animating it.
 * @returns the disposer, putting the product's own text back.
 */
/**
 * @param prefix - what stands before the typed tail and is never typed or deleted, so the heading keeps its own
 * words while the tail turns. Empty is omarchy.org's shape: the whole phrase is typed.
 */
export function mountTyper(
	el: HTMLElement,
	phrases: readonly string[],
	once: boolean,
	reduced: boolean,
	prefix = "",
): () => void {
	const block = el.parentElement;
	const own = el.textContent ?? "";
	const previous = block === null ? "" : block.style.minHeight;
	const phrase = phrases[Math.floor(Math.random() * phrases.length)];

	const restore = () => {
		el.textContent = own;
		if (block !== null) block.style.minHeight = previous;
		el.removeAttribute("data-omap-typing");
	};

	// Nothing to rotate through, or motion asked not to be: one phrase, still.
	if (phrases.length < 2 || reduced) {
		el.textContent = prefix + phrase;
		return restore;
	}

	/** Holds the block at its tallest phrase, so no phrase can resize it. */
	const reserve = () => {
		if (block === null) return;
		const before = el.textContent;
		block.style.minHeight = "";
		let tallest = 0;
		for (const candidate of phrases) {
			el.textContent = prefix + candidate;
			const height = block.getBoundingClientRect().height;
			if (height > tallest) tallest = height;
		}
		el.textContent = before;
		block.style.minHeight = `${Math.ceil(tallest)}px`;
	};

	let state: Typing = { index: Math.floor(Math.random() * phrases.length), length: 0, deleting: false };
	let timer = 0;
	let stopped = false;

	const tick = () => {
		if (stopped) return;
		el.textContent = prefix + phrases[state.index].slice(0, state.length);

		// The one-shot sheet: type to the end of this phrase and stop there, caret blinking.
		if (once) {
			if (state.length < phrases[state.index].length) {
				state = { ...state, length: state.length + 1 };
				el.setAttribute("data-omap-typing", "1");
				timer = window.setTimeout(tick, keyDelay(false, phrases[state.index], state.length, Math.random));
				return;
			}
			el.setAttribute("data-omap-typing", "0");
			return;
		}

		const turn = step(state, phrases, Math.random);
		state = turn.next;
		el.setAttribute("data-omap-typing", turn.blinking ? "0" : "1");
		timer = window.setTimeout(tick, turn.wait);
	};

	// Measure against the real webfont, or the reservation is a fallback's. The font load can settle after the typer
	// was stopped — a mode switch, a remount — and re-reserving then would rewrite the block from under the next mount.
	reserve();
	if (typeof document !== "undefined" && document.fonts !== undefined) {
		void document.fonts.ready.then(() => {
			if (!stopped) reserve();
		});
	}
	tick();

	return () => {
		stopped = true;
		window.clearTimeout(timer);
		restore();
	};
}
