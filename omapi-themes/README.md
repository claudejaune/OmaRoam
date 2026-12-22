# Omarchy Themes

Omarchy's themes for Pi Roam: the 22 home-page palettes ported to Elanor's semantic tokens, plus any theme installed on the machine, a scheme-aware picker, and following the desktop's own theme through the Omarchy Theme Sync extension.

Ported from OmaSeek's `omaseek-themes` for the DeepSeek Harness. The port lives in the mapping and the palettes; the machinery around them is Pi Roam's own, and where the two differ the reason is in the file that changed.

## What it does

- A palette per scheme, chosen in **Settings → Omarchy themes**: the 22 ports, anything in `~/.config/omarchy/themes` or `/usr/share/omarchy/themes`, `Pi Roam's own`, or `Omarchy` (whatever the desktop is wearing).
- The scheme stays Pi Roam's (`pi.chrome.theme`). This plugin never overrides it — it answers which palette that scheme wears, which is the one question OmaSeek had to fight its harness over.
- Corner shape: Omarchy's squircle or its square.
- The palette is on `<html>` before the first frame, so a reload never shows the wrong colours.

## How

Pi Roam has no theme registry and its page's CSP refuses an inline `<style>`. A palette is therefore a set of `--semantic-color-*` and `--semantic-dimension-*` custom properties written onto the document element — which is what the design tokens are made of anyway — and a small head script replays the last set before the first paint.

| File | What it holds |
| --- | --- |
| `palettes.ts` | the 22 ports: fifteen source colours each, read from Omarchy's own `colors.toml` files |
| `color.ts` | the colour maths: hex, mix, luminance, contrast, and the fix for a red that reads as green |
| `desktop-palette.ts` | a `colors.toml` in, a palette out — the same reading for a machine theme and for the live desktop |
| `tokens.ts` | the fifteen source colours as Pi Roam's semantic tokens |
| `resolve.ts` | the scheme in force, the theme it wears, and what the picker has to explain |
| `apply.ts` | writing the tokens, and the head script that beats the first frame to it |
| `desktop.ts` | the Omarchy Theme Sync extension, as far as it reaches |
| `installed.ts` | the machine's themes, which a page cannot list for itself |
| `web.tsx` | the page hold that paints, and the picker that chooses |

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check          # tsc, Biome, and pi-roam plugin check (needs Node 26.15.1 or newer)
npm test               # the palettes, the colour maths, the token map, the resolution rules
npm run test:page      # the hold on a real page: what lands on <html>, and what comes back off
```
