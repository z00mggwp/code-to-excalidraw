# Code to Excalidraw

Paste code, press **Copy for Excalidraw**, then paste into [Excalidraw](https://excalidraw.com). You get a syntax-highlighted block that belongs to the drawing: real text and shapes, not a screenshot. The same page can colour or highlight single words in ordinary text.

**[Open the tool](https://z00mggwp.github.io/code-to-excalidraw/)**

![A Python function on the page, highlighted in the hand-drawn code font](docs/screenshot.png)

Excalidraw gives a text element one colour and has no code block. People have asked for both for years: [code blocks](https://github.com/excalidraw/excalidraw/issues/10036), [colours for parts of a text](https://github.com/excalidraw/excalidraw/issues/1126) and [highlighted words](https://github.com/excalidraw/excalidraw/issues/5138).

## Code

- JavaScript and TypeScript, Python, Go, Rust, Java and C-family, SQL, shell, YAML and JSON. The language is guessed, and you can pick it.
- Light or dark, line numbers, a title, window dots, and marked lines such as `2, 4-6`.
- Tabs and indentation keep their columns.

## Words with colours

Select words and pick a marker or a text colour. Or type it yourself:

```
Cache ==invalidation== is one of the {red:two hard things}.
```

`==text==` is a yellow marker, `==green:text==` another colour, `{red:text}` coloured text.

## Good to know

- Each coloured piece is its own text element, all in one group. That is how several colours are possible, and it also means you cannot retype a line as a whole inside Excalidraw. Change it on the page and paste again.
- The highlighter is small and made for snippets. It can get unusual syntax wrong.
- The limit is 300 lines or 20,000 characters.

Everything runs in your browser. Nothing you paste is sent anywhere. For tables there is a sibling, [Table to Excalidraw](https://github.com/z00mggwp/table-to-excalidraw).

## Run it locally

Clone the repository and open `index.html`. There is no build step and nothing to install. Tests run with `node --test` (Node 22 or newer).

## Licence

MIT, see [LICENSE](LICENSE). The fonts in `fonts/` have their own licences, listed in [fonts/README.md](fonts/README.md). This project is not affiliated with Excalidraw.
