# Reveal Studio

A local graphical editor for [reveal.js](https://revealjs.com) presentations. Lay out slides with the mouse, and get a plain reveal.js deck that plays in any browser without the editor.

Independent project, not affiliated with reveal.js or Slides.com. Full specification: [SPEC.md](SPEC.md).

## Features

- Horizontal and vertical slides, Arrange mode with drag and drop, hidden, locked and clipped slides, layout picker for new slides.
- Text, title, image, shape (6 kinds) and syntax-highlighted code blocks.
- Move, resize, align, distribute, group, lock and reorder blocks, with smart guides and an optional grid.
- Properties, layers, speaker notes, slide background (color or image) and fragment panels.
- 15 color presets, 8 font pairs bundled locally (nothing loaded from a CDN), transitions, custom CSS.
- Present with speaker view, zip export, PDF through browser printing, Markdown import.
- Autosave with atomic writes, undo/redo, keyboard shortcuts (press `?` in the editor).

## Getting started

Requires Node.js 20 or later.

```sh
npm install
npm start            # builds the UI, serves it on http://127.0.0.1:4173 and opens the browser
npm start -- ~/my-decks --port 5000 --no-open
npm run dev          # development: http://localhost:5173 with hot reload
npm test             # format tests (normalization, serialization, accessors, operations)
npm run check        # type checking
```

Decks are stored in `./decks/` by default (or in the folder passed as argument, or `$REVEAL_STUDIO_DECKS`), one folder per deck:

```
decks/my-deck/
├── index.html    ← the presentation itself, playable as is in a browser
├── custom.css    ← custom CSS
├── media/        ← imported images
└── lib/          ← reveal.js, fonts, gui.css (rewritten each time the deck is opened)
```

## How it works

`index.html` is the only data model. The editor loads it, edits its DOM through a layer of typed accessors, and writes it back with a deterministic serializer: the same deck always produces the same file, so diffs stay small and the file stays readable. Anything the editor does not understand (unknown attributes, comments, hand-written HTML) is kept. This also means a human or an AI agent can edit the HTML directly. See [SPEC.md §12](SPEC.md#12-data-and-persistence).

## Code layout

- `src/core/`: the format, with no UI. Typed accessors (`deck.ts`), normalization, deterministic serialization, operations (slides, groups, alignment), Markdown import, undo stack (`editor.ts`). Covered by `tests/core.test.ts`.
- `src/app/`: the Svelte interface. `state.svelte.ts` holds UI state and actions; `stage.ts` renders a slide in a shadow DOM so the deck's CSS and the editor's CSS stay apart.
- `server/`: local Fastify server (bound to 127.0.0.1): atomic reads/writes of decks, media upload, zip export.
- `deck-assets/`: `gui.css` and `gui-runtime.js`, copied into every deck.

## Status

MVP. Known limits:

- PDF export goes through the browser's print dialog; server-side headless PDF is planned.
- Hand-written decks (their own theme and `Reveal.initialize` call) open as they are: the canvas uses their stylesheets, but not their scripts, so effects drawn by JavaScript (rough.js annotations, figure numbering, footers) don't show in the editor. Their settings and style are edited in their own files.
- The editor does not yet notice when `index.html` is changed outside of it while open; reload the page.
- Undo history is lost on page reload.
- Rotation is set with a numeric field, there is no rotation handle.
- The interface is in French for now.

## License

Not yet chosen.
