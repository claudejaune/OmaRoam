// The themes on the server: the person's three choices, the head script that paints the last palette before the first
// frame, and one route listing the themes this machine has.
//
// The 22 ports need nothing here — they are data in `palettes.ts`, and the page reads them directly. What the page
// cannot do is read a directory, so the machine's own themes are the one question this half answers, and it answers it
// the way Omarchy's own lister would: two roots, in order, the reader's copy winning a name.

import { contribute, defineFacet } from "@earendil-works/pi-roam/v1";
import { Http, type HttpResponse, PageHeadScripts } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { HEAD_SCRIPT } from "./apply.ts";
import { CORNERS, DARK_PALETTE, type InstalledTheme, LIGHT_PALETTE, THEMES_PATH } from "./contract.ts";
import { readInstalled } from "./installed.ts";
import { PORTS } from "./palettes.ts";
import { themesPlugin } from "./plugin.ts";

export default defineFacet((host, self) => {
	self.contribute(Preferences, [LIGHT_PALETTE, DARK_PALETTE, CORNERS]);
	self.contribute(PageHeadScripts, { source: HEAD_SCRIPT, when: "always" });

	contribute(host, themesPlugin.id("routes"), (routes) => {
		routes.contribute(Http, {
			routes: {
				[`GET ${THEMES_PATH}`]: {
					handler: async (): Promise<HttpResponse> => {
						const ported = new Set(PORTS.map((port) => port.id));
						// The list beside the ports is what a reader added; a failure to walk a directory answers with
						// none rather than with nothing, so the picker still opens on the 22.
						const { themes, unreadable } = await readInstalled(ported).catch(() => ({
							themes: [] as InstalledTheme[],
							unreadable: 0,
						}));
						return { kind: "json", value: { installed: themes, unreadable } };
					},
				},
			},
		});
	});
});
