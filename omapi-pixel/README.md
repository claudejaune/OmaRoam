# Omarchy Pixel

The omarchy.org hero, on Pi Roam's start screen: a dithered pixel field behind the start composer, lit by the cursor and stamped by a press, with the site's headline rotation.

Ported from OmaSeek's `omaseek-pixel` for the DeepSeek Harness. The field's maths came across untouched; where it hangs, and how the switches are kept, are Pi Roam's own.

## What it does

- **Pixel field** — off, ambient, or interactive. The lattice drifts behind the composer; interactive adds the glow under the cursor and the Omarchy mark a press stamps out of the click point.
- **Headline** — off, loop, or once. `loop` is the site's rotation: type a phrase, hold, delete back to the front the phrases share, type on to the next. `once` types one phrase, chosen at random, and stops. `off` leaves Pi Roam's own question alone — OmaSeek had no such choice, because its harness's headline was decoration and this one asks something.
- Both follow the palette the themes plugin put on the page, with no conversation between the two.
- Reduced motion is honoured: one phrase, one still frame.

## How

The field is a canvas hung behind the start composer's own block, reached from a composer part — Pi Roam gives the composer a place for exactly this, so there is no observer hunting the route. The static styles, including the caret's blink, are a CSS module; Pi Roam's content security policy refuses an inline `<style>`, which is what OmaSeek's one-shot hero sheet had to be.

| File | What it holds |
| --- | --- |
| `field.ts` | the lattice: value noise, the Bayer dither, the clear ramp, the mark, and the canvas engine |
| `typer.ts` | the rotation: the shared front, the rhythm, and what it gives back on teardown |
| `color.ts` | the three colours it reads off the page, and the ramp between them |
| `web.tsx` | the composer part the field hangs from, and the two switches |

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check          # tsc, Biome, and pi-roam plugin check (needs Node 26.15.1 or newer)
npm test               # the noise, the dither, the ramp, the mark, the rotation's rules
npm run test:page      # the typewriter on a real heading, and what it gives back
```
