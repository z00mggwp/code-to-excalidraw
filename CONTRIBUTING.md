# Contributing

For a highlighting bug, the shortest snippet that shows it is all that is needed.

Plain scripts with no dependencies:

- `src/highlight.js` splits code into coloured pieces.
- `src/marks.js` reads `==marker==` and `{colour:text}`.
- `src/scene.js` turns both into Excalidraw elements.
- `src/app.js` is the page.

Run `node --test` before opening a pull request. If you change how elements are built, also paste a drawing into excalidraw.com and look at it.
