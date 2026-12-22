// The name Omarchy prints for a theme slug.
//
// `omarchy theme list` runs its directory names through `sed -E 's/(^|-)([a-z])/\1\u\2/g; s/-/ /g'`, and that is how a
// reader recognises a theme — "Catppuccin Latte", not "catppuccin-latte". Both facets need it: the server names the
// themes it finds on the machine, the page names the ones it only ever saw go past on the desktop. It stands alone so
// the two cannot drift.

/** The name Omarchy would print for `slug`. */
export function prettyName(slug: string): string {
	return String(slug)
		.replace(/(^|-)([a-z])/g, (_match, lead: string, letter: string) => lead + letter.toUpperCase())
		.replace(/-/g, " ");
}
