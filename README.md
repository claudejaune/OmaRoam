# OmaRoam: Omarchy 🤝 Pi Roam

Use Pi Roam and hate the plain light-dark themes? In love with the Omarchy spirit and aesthetics? We got you covered!

Two plugins:

1. **Themes**: all Omarchy light/dark themes, optional rectangular buttons. Follows your Omarchy desktop theme if used with the [Omarchy Theme Sync](https://github.com/omacom/omarchy-theme-sync) browser extension
2. **Pixel**: The cool pixel animations on [omarchy.org](https://omarchy.org/)

## Quick start

Both plugins live in this repository and install as one source:

```
pi-roam plugin install git:github.com/claudejaune/OmaRoam
```

The repository is private for now, so git on that machine has to be able to clone it (an SSH key or a
token). Or paste the same URL as **Add plugin** on the Plugins page.

From a checkout, point at the repository for both, or at one folder to pick and choose — if you don't
care about the pixel field, this is enough:

```
git clone git@github.com:claudejaune/OmaRoam.git
pi-roam plugin install ./OmaRoam
pi-roam plugin install ./OmaRoam/omaroam-themes
```

Then reload the page. **Settings → OmaThemes** and **Settings → OmaPixel** are there once it has.

## Variables

### Settings → OmaThemes

- Corners (squircle/square), Appearance (Light / Dark / Omarchy), themes (duh)
- Follows your Omarchy desktop theme if used with the [Omarchy Theme Sync](https://github.com/omacom/omarchy-theme-sync) browser extension

### Settings → OmaPixel

- Pixel field: _Off_, _Ambient_ (only the background animations), or _Interactive_ (cursor glow and press-to-stamp).
- Headline: _Loop_ forever or just play _Once_

## Credits

- [DHH](https://x.com/dhh) (duh) and his beautiful creation **Omarchy**: the themes, the hero field and the headline rotation are all ports of [omarchy.org](https://github.com/omacom/omarchy-site)'s own front end
- [Pi Roam](https://pi.dev): Craft anything, with anyone, anywhere

## License

MIT — see [LICENSE](LICENSE).
