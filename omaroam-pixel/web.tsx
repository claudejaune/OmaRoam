// The pixel on the page: the field behind the start composer, the headline that types itself, and the two switches.
//
// Where OmaSeek hunted, this hangs. Its half in dsh watched `document.body` with a MutationObserver for a conversation
// root that happened to be in its `hero` phase, because the harness gave it no place to stand. Pi Roam gives the
// composer a place for exactly this: a composer part, under the field, that is mounted precisely as long as a composer
// is on the page. From there one `closest()` reaches the start composer's own block — the block carries
// `data-coding-start-composer`, a session's composer does not — and that block is the host: the canvas goes into it as
// a `z-index: -1` child and the typewriter takes the heading it already contains. No observer, no route guessing, and
// a session's composer, where the closest finds nothing, mounts nothing at all.
//
// The two switches are preferences, not `localStorage`: they follow the person to every machine rather than living in
// one browser, and the field and the typewriter are effects on them, so a change on a phone repaints this page.

import { SegmentedControl, Stack } from "@earendil-works/elanor-react";
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { ShapesIcon, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import {
	type PreferenceSectionProps,
	preferenceSection,
	usePreference,
} from "@earendil-works/pi-roam/v1/web/preferences";
import { type ComposerButtonProps, composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useRef, useState } from "react";
import { FIELD, type FieldMode, HEADLINE, type HeadlineMode } from "./contract.ts";
import { mountField } from "./field.ts";
import { messages, PHRASES, PREFIX } from "./messages.ts";
import styles from "./pixel.module.css";
import { pixelPlugin } from "./plugin.ts";
import { mountTyper } from "./typer.ts";

export default defineFacet((_host, self) => {
	composerPart(self, { slot: "below", part: pixelPlugin.id("field"), component: FieldPart });
	preferenceSection(self, {
		name: "omaroam-pixel",
		title: messages.message("section"),
		icon: ShapesIcon,
		component: PixelSection,
	});
	self.contribute(Translations, messages.translations);
});

/** Whether the reader asked for less motion, which stops the drift and the typing both. */
function reducedMotion(): boolean {
	return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The composer part the whole field hangs from.
 *
 * It draws nothing. It exists to be mounted where a composer is, and to reach up from there: to the start screen's own
 * block for the field to paint behind — the whole main area, as the site's field covers its whole hero rather than the
 * copy's column — and to the composer's block for the clear oval to sit on. A session's composer has neither above it,
 * and mounts nothing at all.
 */
function FieldPart(_props: ComposerButtonProps) {
	const [field] = usePreference(FIELD);
	const [headline] = usePreference(HEADLINE);
	const anchor = useRef<HTMLSpanElement>(null);
	/** The block the canvas paints behind, and the one the field keeps clear for. */
	const [host, setHost] = useState<HTMLElement | null>(null);
	const [seat, setSeat] = useState<HTMLElement | null>(null);

	// Looked for once and looked for again whenever this loses them: a field whose host left the document clears
	// itself, and a composer that comes back brings the search with it.
	useEffect(() => {
		if (host !== null) return;
		const composer = (anchor.current?.closest("[data-coding-start-composer]") ?? null) as HTMLElement | null;
		if (composer === null) return;
		setSeat(composer);
		setHost((composer.closest("[data-coding-start], [data-coding-project]") ?? composer) as HTMLElement);
	}, [host]);

	useEffect(() => {
		if (host === null || field === "off") return;
		host.classList.add(styles.host);
		const off = mountField(host, field === "interactive", () => setHost(null), styles.canvas, seat);
		return () => {
			off();
			host.classList.remove(styles.host);
		};
	}, [host, seat, field]);

	useEffect(() => {
		if (seat === null || headline === "off") return;
		const heading = seat.querySelector("h2");
		if (heading === null) return;
		return mountTyper(heading, PHRASES, headline === "once", reducedMotion(), PREFIX);
	}, [seat, headline]);

	return <span hidden ref={anchor} />;
}

/** The two switches, each a row of its own with the sentence that explains what it is for. */
function PixelSection(_named: PreferenceSectionProps) {
	const { t } = useMessages(messages);
	const [field, setField] = usePreference(FIELD);
	const [headline, setHeadline] = usePreference(HEADLINE);
	const action = useAction();

	return (
		<Stack className={styles.section} gap="large">
			<div className={styles.row}>
				<div className={styles.line}>
					<span className={styles.legend}>{t("field")}</span>
					<span className={styles.note}>{t("fieldHint")}</span>
				</div>
				<SegmentedControl.Root<FieldMode>
					aria-label={t("field")}
					density="compact"
					value={[field]}
					onValueChange={([next]) => {
						if (next !== undefined) void action.overlap((ctx) => setField(next, ctx));
					}}
				>
					{(["off", "ambient", "interactive"] as const).map((mode) => (
						<SegmentedControl.Item key={mode} value={mode}>
							{t(mode)}
						</SegmentedControl.Item>
					))}
				</SegmentedControl.Root>
			</div>

			<div className={styles.row}>
				<div className={styles.line}>
					<span className={styles.legend}>{t("headline")}</span>
					<span className={styles.note}>{t("headlineHint")}</span>
				</div>
				<SegmentedControl.Root<HeadlineMode>
					aria-label={t("headline")}
					density="compact"
					value={[headline]}
					onValueChange={([next]) => {
						if (next !== undefined) void action.overlap((ctx) => setHeadline(next, ctx));
					}}
				>
					{/* OmaSeek offers two: the headline always says something. `off` stays a value the preference
					    accepts, so a reader who turned it off before can still turn it back on by hand. */}
					{(["loop", "once"] as const).map((mode) => (
						<SegmentedControl.Item key={mode} value={mode}>
							{t(mode)}
						</SegmentedControl.Item>
					))}
				</SegmentedControl.Root>
			</div>
		</Stack>
	);
}
