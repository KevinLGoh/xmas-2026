# Christmas card

An animated Christmas card, built with plain HTML, CSS and SVG. There is no build step.

- `index.html` and `styles.css` are the website
- `assets/` holds the scripts for the robin, its breath, its eyelids, its sleep, its hints, the pine branches and the music, the snow layers, the paper texture, the favicon and the preview image for shared links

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
