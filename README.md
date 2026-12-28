# Christmas card

An animated Christmas card, built with plain HTML, CSS and SVG. There is no build step.

- `index.html` and `styles.css` are the website
- `assets/` holds the scripts, the snow layers, the paper texture, the favicon and the preview image for shared links
- `Snowy-owl.dc.html`, `canvas.json` and `_runtime/` are the original design export, which the website does not load

GitHub Pages serves the `gh-pages` branch, which holds only the website files. Edit the site on `main` and commit, then publish it with these commands. If you change `styles.css` or a script in `assets/`, raise the `?v=` number after its name in `index.html` so browsers do not pair the new page with an old file.

```bash
git switch gh-pages
git checkout main -- index.html styles.css .nojekyll assets
git commit -m "chore: publish website"
git push
git switch main
```

## Scripts

The scripts share what they need through objects on `window`, so each one must load after those listed under Uses. `index.html` has them in a working order.

| Script | What it does | Uses |
| --- | --- | --- |
| `branches.js` | Bends the pine branches and drops their snow | |
| `robin.js` | Handles clicks and strokes, chirps, and moves the beak and feathers | |
| `rig.js` | Moves the robin's joints, and is shared by everything that poses its body | |
| `dance.js` | Picks and plays the dances | `rig.js` |
| `flight-paths.js` | Reads and rewrites SVG paths point by point | |
| `flight-art.js` | Draws the robin in flight | `rig.js`, `flight-paths.js` |
| `sleigh.js` | Draws Santa's sleigh and the collision | `rig.js` |
| `crash-sounds.js` | Plays the sounds of the collision | |
| `flight.js` | Lifts, flies, crashes and lands the robin | `rig.js`, `flight-art.js`, `sleigh.js`, `crash-sounds.js` |
| `breath.js` | Makes the robin breathe | `rig.js` |
| `eyelids.js` | Draws the eyelids | `rig.js` |
| `sleep.js` | Lets the robin doze off and wake | `rig.js`, `breath.js`, `eyelids.js` |
| `blink.js` | Makes the robin blink | `rig.js`, `eyelids.js` |
| `music.js` | Plays the carol. The dance and the flight look it up while they run, so its place does not matter | |
| `settings.js` | Runs the sound settings | |
| `hints.js` | Shows the hint beside the robin | `rig.js` |

Only one animation moves the robin's body at a time. It sets `robinRig.owner` when it starts and clears it when it ends.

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
