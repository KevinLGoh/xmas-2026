# Christmas card

An animated Christmas card, built with plain HTML, CSS and SVG. There is no build step.

- `index.html` and `styles.css` are the website
- `assets/` holds the scripts for the robin, its breath, its eyelids, its sleep, its hints, the pine branches and the music, the snow layers, the paper texture, the favicon and the preview image for shared links
- `Snowy-owl.dc.html`, `canvas.json` and `_runtime/` are the original design export, which the website does not load

GitHub Pages serves the `gh-pages` branch, which holds only the website files. Edit the site on `main` and commit, then publish it with these commands. If you change `styles.css` or a script in `assets/`, raise the `?v=` number after its name in `index.html` so browsers do not pair the new page with an old file.

```bash
git switch gh-pages
git checkout main -- index.html styles.css .nojekyll assets
git commit -m "chore: publish website"
git push
git switch main
```

## Music

The music starts on the first interaction with the card and can be muted in the settings. It is "Silent Night" by Franz Xaver Gruber (1818), which is in the public domain. `assets/music.js` plays an arrangement written for this card, so the site uses no recording.

## Original design export

This project’s pages, files, and uploads as this browser tab had them at export.
Anything left out is listed below.

### Contents

- `Snowy-owl.dc.html`
- `canvas.json` — the canvas: its pages, where each artboard sits, its notes and shapes
- `assets/` — files uploaded to the design (images, fonts, media)
- `_runtime/` — what runs the pages in a browser; not part of the design

### Uploaded files

Images, fonts and media uploaded to the design are written once each under
`assets/` — 1 in this export — and the exported files refer to them there. A
reference a script puts together while the page runs (for example
`"/_blob/" + id`) is not rewritten and does not load from this folder.

A page in a subfolder may not show an upload that reaches it through a script, a data
file or an imported component, because those files link to `assets/` from a different folder.

### Viewing

To view a page, start a local web server in this folder (for example `python3 -I -m http.server`), then open an artboard’s `.dc.html` file through it. Opening the file directly may not work, because some browsers block its scripts.

### Left out of this export

The export never includes hidden files (files whose names start with a dot) or
files the editor keeps for its own use.
