// The themes on the page: the hold that paints the person's choice, and the section that changes it.
//
// Two halves, and the split is the point. `ThemeHold` runs on every page for the page's life and writes nothing — it
// reads the person's three choices plus Pi Roam's own scheme, works out what should be worn, and puts it on `<html>`.
// `ThemeSection` is the picker, contributed to the person's own settings, and writes those choices and nothing else.
// Neither knows the other exists: the picker changes a preference and the hold repaints, which is why a second tab, or
// a phone, follows along with no wiring.
//
// What this does *not* do is OmaSeek's hardest problem. OmaSeek had one harness slot for both the scheme and the
// palette, so picking a palette overwrote the scheme, and everything it wrote down to keep the two apart — the
// localStorage note, the grace timer, the microtask repair after a settings write republished the mirror — was paying
// for that. Pi Roam has two stores, so there is nothing to repair: the Appearance row owns the scheme, this owns the
// palette, and the Appearance row stays truthful with an Omarchy palette in force because nothing here touches it.

import { SegmentedControl, Stack } from "@earendil-works/elanor-react";
import { type Context, defineFacet, SIGN_IN_STORAGE, Translations } from "@earendil-works/pi-roam/v1";
import { LayersIcon, pageHold, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { Theme as Appearance } from "@earendil-works/pi-roam/v1/web/chrome";
import {
	type PreferenceSectionProps,
	preferenceSection,
	usePreference,
} from "@earendil-works/pi-roam/v1/web/preferences";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { applyTokens, clearTokens, remember } from "./apply.ts";
import {
	CORNERS,
	DARK_PALETTE,
	FOLLOW_DESKTOP,
	LIGHT_PALETTE,
	THEMES_PATH,
	type ThemeCatalogue,
	type ThemeEntry,
} from "./contract.ts";
import { colors, installed, osScheme, reading, watch, watchOsScheme } from "./desktop.ts";
import { messages } from "./messages.ts";
import { AUTOMATIC, PORTS } from "./palettes.ts";
import { type Catalogue, type Choice, catalogueFor, type DesktopState, resolve } from "./resolve.ts";
import styles from "./themes.module.css";
import { SQUARE_CORNERS, tokensFor } from "./tokens.ts";

export default defineFacet((_host, self) => {
	pageHold(self, ThemeHold);
	preferenceSection(self, {
		name: "omapi-themes",
		title: messages.message("section"),
		icon: LayersIcon,
		component: ThemeSection,
	});
	self.contribute(Translations, messages.translations);
});

/** The picker's order, wherever the entries came from: the reader looks for a name, not for a port that shipped first. */
function sorted(entries: readonly ThemeEntry[]): ThemeEntry[] {
	return [...entries].sort((left, right) => left.name.localeCompare(right.name));
}

/** The machine's themes, read once per page; the 22 ports need no read, so the picker is never empty. */
function useCatalogue(): Catalogue {
	const [state, setState] = useState<Catalogue>(() => ({ entries: sorted(PORTS), unreadable: 0 }));
	useEffect(() => {
		let live = true;
		const load = async () => {
			try {
				const token = localStorage.getItem(SIGN_IN_STORAGE);
				const answer = await fetch(THEMES_PATH, {
					headers: token === null ? {} : { Authorization: `Bearer ${token}` },
				});
				if (!answer.ok) return;
				const body = (await answer.json()) as Partial<ThemeCatalogue>;
				if (live) setState(catalogueFor(body.installed ?? [], body.unreadable ?? 0));
			} catch {
				// No route, no machine themes: the ports are the whole picker, exactly as they were before this
				// existed. A machine that is not Omarchy has nothing to list and says so by listing nothing.
			}
		};
		void load();
		return () => {
			live = false;
		};
	}, []);
	return state;
}

/**
 * The desktop, kept live: what Theme Sync reports now, re-read on every change it reports and on every flip of the
 * browser's own scheme. A snapshot in state rather than a read at render, so it can be a dependency — the two
 * attributes the extension writes are not a value React would otherwise ever notice moving.
 */
function useDesktop(): DesktopState {
	const [state, setState] = useState(readingDesktop);
	useEffect(() => {
		const again = () => setState(readingDesktop());
		const offs = [watch(again), watchOsScheme(again)];
		return () => {
			for (const off of offs) off();
		};
	}, []);
	return state;
}

/** The desktop read once, in the shape `resolve` asks for. */
function readingDesktop(): DesktopState {
	const desktop = reading();
	return {
		desktopLive: desktop.live,
		desktopMode: desktop.mode,
		desktopTheme: desktop.theme,
		desktopColors: colors(),
		desktopInstalled: installed(),
		osScheme: osScheme(),
	};
}

/**
 * The page hold: what the person's choices paint, applied for as long as the page lives.
 */
export function ThemeHold() {
	const [appearance] = usePreference(Appearance);
	const [light] = usePreference(LIGHT_PALETTE);
	const [dark] = usePreference(DARK_PALETTE);
	const [corners] = usePreference(CORNERS);
	const catalogue = useCatalogue();
	const desktop = useDesktop();

	const resolution = useMemo(
		() => resolve({ appearance, light, dark, ...desktop, catalogue }),
		[appearance, light, dark, desktop, catalogue],
	);
	const entry = resolution.entry;
	const scheme = resolution.scheme;

	useLayoutEffect(() => {
		if (entry === null) {
			clearTokens();
			remember(null);
			return;
		}
		const tokens = { ...tokensFor(entry.palette, scheme), ...(corners === "square" ? SQUARE_CORNERS : {}) };
		applyTokens(tokens);
		remember(tokens);
	}, [entry, scheme, corners]);

	return null;
}

/** The picker: the scheme, the corner shape, and one card per theme, each wearing its own colours. Exported for its own test; the facet registers it. */
export function ThemeSection(_named: PreferenceSectionProps) {
	const { t } = useMessages(messages);
	const [appearance, setAppearance] = usePreference(Appearance);
	const [light, setLight] = usePreference(LIGHT_PALETTE);
	const [dark, setDark] = usePreference(DARK_PALETTE);
	const [corners, setCorners] = usePreference(CORNERS);
	const catalogue = useCatalogue();
	const desktop = useDesktop();
	const action = useAction();

	const choice: Choice = { appearance, light, dark, ...desktop, catalogue };
	const resolution = resolve(choice);
	const activeId = resolution.entry?.id ?? "";
	const followsDesktop = installed();
	const custom = catalogue.entries.filter((entry) => entry.custom === true).length;
	// The count line carries what the grid cannot say for itself: how many themes are the machine's own, how many
	// could not be read, whether the scheme wears the automatic pair rather than any card, and whether the desktop is
	// not being worn and why.
	const count = [
		`${catalogue.entries.length} ${t("themesWord")}`,
		custom === 0 ? "" : `${custom} ${t("installedWord")}`,
		catalogue.unreadable === 0 ? "" : `${catalogue.unreadable} ${t("unreadableWord")}`,
		choice[resolution.scheme] === FOLLOW_DESKTOP ? t("automatic") : "",
		resolution.note === "" ? "" : t(resolution.note),
	]
		.filter((part) => part !== "")
		.join(" · ");

	/** One write per press, through an action so a refusal lands on the page rather than in a rejected promise. */
	const write = (run: (ctx: Context) => Promise<void>) => {
		void action.overlap((ctx) => run(ctx));
	};

	const pick = (entry: ThemeEntry) => {
		// Pressing what is already worn is not a choice — and while the Omarchy chip is lit, the lit card *is* the
		// desktop's own theme, so a press on it must not quietly stop the following.
		if (entry.id === activeId && choice[resolution.scheme] !== FOLLOW_DESKTOP) return;
		// A palette chosen by hand is not one the desktop drives any more, so the scheme moves with it: leaving
		// Omarchy lit would claim the desktop still has a say in a palette it no longer touches.
		const set = entry.scheme === "light" ? setLight : setDark;
		write(async (ctx) => {
			if (appearance !== entry.scheme) await setAppearance(entry.scheme, ctx);
			await set(entry.id, ctx);
		});
	};

	const setScheme = (next: "light" | "dark" | "system") => {
		write(async (ctx) => {
			await setAppearance(next, ctx);
			// Light and Dark pin that scheme's automatic palette; Omarchy forgets both slots, which is how
			// following the desktop starts again.
			if (next === "system") {
				await setLight(FOLLOW_DESKTOP, ctx);
				await setDark(FOLLOW_DESKTOP, ctx);
				return;
			}
			await (next === "light" ? setLight : setDark)(AUTOMATIC[next], ctx);
		});
	};

	return (
		<Stack className={styles.section} gap="large">
			<div className={styles.row}>
				<span className={styles.legend}>{t("corners")}</span>
				<SegmentedControl.Root<"squircle" | "square">
					aria-label={t("corners")}
					density="compact"
					value={[corners]}
					onValueChange={([next]) => {
						if (next !== undefined) write((ctx) => setCorners(next, ctx));
					}}
				>
					{(["squircle", "square"] as const).map((shape) => (
						<SegmentedControl.Item key={shape} value={shape}>
							{t(shape)}
						</SegmentedControl.Item>
					))}
				</SegmentedControl.Root>
			</div>

			<div className={styles.row}>
				<span className={styles.legend}>{t("scheme")}</span>
				<SegmentedControl.Root<"light" | "dark" | "system">
					aria-label={t("scheme")}
					density="compact"
					value={[appearance]}
					onValueChange={([next]) => {
						if (next !== undefined) setScheme(next);
					}}
				>
					{(["light", "dark", "system"] as const).map((value) => (
						<SegmentedControl.Item
							key={value}
							title={value === "system" && followsDesktop ? t("followHint") : undefined}
							value={value}
						>
							{value === "system" && followsDesktop ? t("omarchy") : t(value)}
						</SegmentedControl.Item>
					))}
				</SegmentedControl.Root>
			</div>

			<div className={styles.row}>
				<span className={styles.legend}>{t("themes")}</span>
				<span className={styles.count}>{count}</span>
			</div>

			<div className={styles.grid}>
				{catalogue.entries.map((entry) => (
					<button
						aria-pressed={entry.id === activeId}
						className={styles.card}
						data-omapi-theme={entry.id}
						data-on={entry.id === activeId ? "1" : "0"}
						key={`${entry.id}:${entry.scheme}`}
						type="button"
						onClick={() => pick(entry)}
					>
						<Swatch entry={entry} />
						<span className={styles.names}>
							<span>{entry.name}</span>
							<span className={styles.tag}>
								{entry.id === activeId ? t("active") : entry.custom === true ? t("custom") : ""}
							</span>
						</span>
					</button>
				))}
			</div>
		</Stack>
	);
}

/** One theme's miniature: a rail, two lines, a bubble and a button, in the theme's own colours. */
function Swatch({ entry }: { readonly entry: ThemeEntry }) {
	const tokens = tokensFor(entry.palette, entry.scheme);
	const view = { background: tokens["--semantic-color-background-canvas"] };
	const rail = { background: tokens["--semantic-color-background-fill-secondary"] };
	const line = { background: tokens["--semantic-color-text-secondary"] };
	const bubble = { background: tokens["--semantic-color-background-fill-primary"] };
	const cta = { background: tokens["--semantic-color-background-fill-primary"] };
	return (
		<span className={`${styles.view} ${styles.cardbody}`} style={view}>
			<span className={styles.rail} style={rail}>
				<span className={styles.pip} style={line} />
				<span className={styles.pip} data-on="1" style={line} />
				<span className={styles.pip} style={line} />
			</span>
			<span className={styles.body}>
				<span className={styles.line} style={{ ...line, width: "80%" }} />
				<span className={styles.line} style={{ ...line, width: "56%" }} />
				<span className={styles.bubble} style={bubble} />
			</span>
			<span className={styles.cta} style={cta} />
		</span>
	);
}
