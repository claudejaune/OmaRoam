// The pixel on the server: the person's two switches, and nothing else.
//
// OmaSeek's pixel half asked its Node half for nothing at all, and the same holds here — the field reads its colours off
// the page it is painted on, so it follows whatever palette the themes plugin put there without a conversation between
// the two. There is no route, no kind, no background work: this file exists so the preferences have a home to be
// registered in.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { FIELD, HEADLINE } from "./contract.ts";

export default defineFacet((_host, self) => {
	self.contribute(Preferences, [FIELD, HEADLINE]);
});
