# Christmas card

An animated Christmas card made with HTML, CSS, SVG and JavaScript.

[View the Christmas card](https://kevinlgoh.github.io/xmas-2026/)

Open `index.html` in your browser to preview the card locally.

## Publishing

If you change `styles.css` or a script in `assets/`, increase its `?v=` number in `index.html` so browsers load the new version. Commit your changes on `main`, then publish to `gh-pages`.

```bash
git switch gh-pages
git restore --source=main --staged --worktree -- index.html styles.css .nojekyll assets
git commit -m "chore: publish website"
git push
git switch main
```

## Music

The card plays its own arrangement of ‘Silent Night’, a public-domain carol by Franz Xaver Gruber (1818). The music starts the first time you interact with the card. You can mute it in the settings.
