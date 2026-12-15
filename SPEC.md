# Reveal Studio — Functional specification

Version 0.4 — November 18, 2026

## 1. Purpose

Build a graphical editor for reveal.js presentations, modeled on [Slides.com](https://slides.com). Users lay out slides with the mouse (blocks placed freely on a canvas), and the tool produces a standard reveal.js presentation that plays in a browser without the editor.

Slides.com is a SaaS product: accounts, teams, hosting, analytics, AI. This document keeps only manual editing through the graphical interface, plus what is needed to present and export. The tool runs locally, for a single user, and depends on no remote server (see §13 and §17).

The behaviors described here come from the official Slides.com documentation (links in §18). Where that documentation lacks detail (list of transitions, fragment styles), I use the native reveal.js values, which is what Slides.com exposes anyway.

## 2. Principles

1. **The canvas is the truth.** Each slide has a fixed size in pixels (960×700 by default, like Slides.com). Blocks are placed on it with absolute positioning. reveal.js then scales everything to the screen.
2. **The output is readable reveal.js.** The exported HTML must open, read and be edited by hand. No proprietary runtime.
3. **The HTML is the model.** There is no intermediate format: the editor loads `index.html`, edits its DOM and saves it back. A layer of typed accessors keeps the interface from touching attributes by hand (§12). This choice will later let an AI agent edit the file directly.
4. **Everything also works from the keyboard.** Shortcuts for every frequent action.
5. **Autosave and history.** Work is never lost.

## 3. Editor interface

The screen follows the Slides.com layout:

```
┌──┬────────────┬──────────────────────────────────────┬──┐
│S │  Tools /   │                                      │T │
│i │  block     │            CANVAS                    │o │
│d │  properties│          (current slide)           [+]│o │
│e │  panel     │                                      │l │
│b │            │                [+]                   │b │
│a │            │                                      │a │
│r │            │                                      │r │
└──┴────────────┴──────────────────────────────────────┴──┘
```

### 3.1 Left sidebar (presentation)

| Entry | Role |
|---|---|
| Save status | Check mark when everything is saved; warning when leaving with pending changes |
| Settings | Title, description, author, slide size, slide numbers, RTL, shuffle, global auto-slide |
| Style | Color theme, fonts, transitions, custom CSS (§8) |
| Import | Markdown, reveal.js HTML, PDF/PPTX as images (§10) |
| Export | HTML zip, PDF, raw reveal.js (§11) |
| Arrange | Opens the overview mode (§4.3) |
| History | Revisions (§12.7) |
| Preview | Hides the editing interface |
| Present | Starts the full-screen presentation (§9) |
| Editor settings | Grid, snapping, developer mode |

### 3.2 Tools / properties panel

- Nothing selected: list of block types to insert (§5).
- One block selected: its properties (position, size, style, type-specific options, animation, link, CSS class).
- Several blocks selected: shared properties, editable in bulk, plus alignment and distribution.

### 3.3 Canvas

- Shows the current slide to scale, with its background.
- `+` buttons on the right (new horizontal slide) and at the bottom (new vertical slide). Each opens the layout picker.
- Zoom from 50% to 600%, pan with space + drag or the scroll wheel.
- Double-click on a text block: edit the text in place.
- Rectangle selection by dragging on the background.
- Right-click context menu (copy, paste, duplicate, group, order, lock, delete).

### 3.4 Right toolbar (slide)

Slide settings (§4.2), background (§4.4), speaker notes, auto-animate (§7.3), fragments (§7.2), layers (§6.3), delete slide, keyboard help.

### 3.5 Device preview

Switches the preview between phone and tablet (portrait / landscape), square and 16:9, to check scaling without leaving the editor.

## 4. Slides

### 4.1 Structure

- reveal.js two-dimensional grid: horizontal columns, each with a stack of vertical slides.
- Add, duplicate, copy/paste (within a deck and across decks through the clipboard), delete.
- **Hidden slides**: visible in the editor (dimmed), absent from the presentation and the export (`data-visibility="hidden"`). Shortcut ⌥H (⌘H is taken by macOS).
- **Locked slides**: no block can be changed until the slide is unlocked.

### 4.2 Slide settings (⌥⇧S)

| Setting | Values | reveal.js output |
|---|---|---|
| Name | lowercase, digits, dashes (`overview`) | `id` of the `<section>`, target of internal links |
| Auto-slide duration | seconds, empty or 0 = off | `data-autoslide` (ms) |
| Clip content | yes/no (⌥⇧C) | `overflow: hidden` on the slide |
| Transition | overrides the global setting | `data-transition` |
| Background transition | overrides the global setting | `data-background-transition` |
| CSS classes | free text (developer mode) | `class` |

### 4.3 Arrange mode (Esc)

Overview of the whole grid as thumbnails:

- drag and drop to reorder, including turning a horizontal slide into a vertical one and back;
- multiple selection, then hide, delete, duplicate;
- copy/paste slides.

### 4.4 Slide background

Four types, mutually exclusive (either a gradient or a media):

- **Fill**: solid, linear gradient (angle) or radial gradient (center). Gradient editor: a strip with color + opacity handles, click to add a stop, Delete to remove one, a button to reverse.
- **Image**: JPG, PNG, GIF, SVG. Scaling: *cover*, *contain*, original size.
- **Video**: plays automatically when the slide is entered. Options: muted, loop.
- **Iframe**: a web page as background. Not interactive by default; the "interactive" option turns it on, at the cost of interaction with foreground blocks.

Background color priority, from lowest to highest: theme color, custom CSS, slide color, gradient. Rendering adds `has-light-background` or `has-dark-background` depending on luminance, like reveal.js.

### 4.5 Slide templates

- Save any slide as a template.
- The picker opened by the `+` buttons shows: blank slide, built-in layouts (title, title + text, two columns, image + caption…), user templates.
- A "Tools" section in the picker: "Insert Markdown" (§10.1).

### 4.6 Speaker notes

One text field per slide (simple rich text), exported as `<aside class="notes">`. A global "share notes" option makes them visible to viewers in the export.

## 5. Content blocks

Each element of a slide is a **block**: a positioned rectangle (x, y, width, height, rotation) with a type and options. Rendered as `<div class="sl-block" data-block-type="…">` with absolute positioning.

### 5.1 Properties shared by all blocks

- Position, size, rotation; move with the arrow keys (1 px, 10 px with ⇧).
- Opacity, border (width, style, color), corner radius, shadow, fill, padding.
- Link: external URL or internal slide (by name).
- Lock: a locked block no longer moves or resizes, and escapes rectangle selection and shortcuts. It stays reachable from the Layers panel.
- Name (used by the Layers panel and by auto-animate).
- CSS class (developer mode).
- Animation and fragment (§7).

### 5.2 Block types

| Block | Specific options | Phase |
|---|---|---|
| **Text** | Rich editor: H1–H3 headings, paragraph, bold, italic, underline, strikethrough, color, highlight, size, line height, spacing, alignment, bulleted and numbered lists, quote, link. "Title" / "Subtitle" / "Body" presets. Variables (§5.3) | MVP |
| **Image** | Upload, drag and drop, paste from the clipboard; crop; cover/contain mode; filter (grayscale, blur…) | MVP |
| **Shape** | Rectangle, rounded rectangle, circle, triangle, arrow, star, diamond, speech bubble… as SVG; fill, stroke, optional text inside | MVP |
| **Line / arrow** | Two draggable points; width, style (solid, dashed, dotted), color, ends (none, arrow, circle, square) | V1 |
| **Code** | Language, highlight.js theme, line numbers, line highlighting (`1,4,10` or `2,5-15`), reveal.js highlight steps (`1-2|3|4`) | MVP |
| **Math** | TeX input, live KaTeX rendering, size, color | V1 |
| **Table** | Rows and columns; optional header; padding, borders, alignment, colors; right-click: insert row/column, delete; pasting tabular data creates or fills a table | V1 |
| **Chart** | Types: column, bar, line, pie, doughnut, polar area, radar. Grid data editor (1st column = labels, next columns = series). CSV import/export, JSON copy. Legend (show, position), axes (show, start at zero), font size, palettes (auto from theme, contrast, mono dark/light, warm, cool, pastel, vibrant…). Rendered with Chart.js | V2 |
| **Video** | Uploaded file; autoplay, loop, muted, controls | V1 |
| **Iframe / embed** | URL; converts YouTube, Vimeo and Google Maps links to embed URLs | V1 |
| **SVG** | Import while keeping the vector; recolor when the SVG uses a single color | V1 |
| **Freehand drawing** | Pen tool, pressure-sensitive when available; produces an SVG path editable in color and width | V2 |

### 5.3 Variables

Tokens that can be inserted in a text block and are replaced at render time: presentation title, author, date, slide number, total number of slides.

### 5.4 Lightbox

Option on any block: clicking it during the presentation opens an image or a video large, in an overlay. Phase V2.

## 6. Layout

### 6.1 Selection and transformation

- Resize handles (8) and rotation handle. ⇧ keeps proportions, ⌥ resizes from the center.
- Multiple selection: ⇧ + click, rectangle selection, ⌘A.
- Align the selection (left, center, right, top, middle, bottom) and distribute horizontally / vertically. With a single block, alignment is relative to the slide.

### 6.2 Grid and guides

- Editor settings: **Grid** (show/hide) and **Snapping** (snap to the grid and to neighboring blocks).
- Smart guides while dragging: edges and centers of the other blocks and of the slide, with equal distances shown.

### 6.3 Layers and groups

- **Layers panel**: list of the slide's blocks in stacking order. Reorder by dragging, rename, lock, hide, select a block hidden under another.
- Order: bring to front, send to back, bring forward, send backward (shortcuts in §14).
- **Groups** (⌘G / ⌘⇧G): move, resize and animate together. Nested groups are allowed.

## 7. Animation

### 7.1 Slide transitions

- Global setting (Style panel) and per-slide override.
- reveal.js values: `none`, `fade`, `slide` (default), `convex`, `concave`, `zoom`.
- Speed: `default`, `fast`, `slow`.
- Separate background transition, same values.
- Transition preview when hovering the thumbnail.

### 7.2 Fragments (⌘P)

Fragment mode: clicking a block turns it into a fragment; clicking again removes it. A list in the panel reaches blocks that are hard to click.

- Each fragment has an order number. Same number = appear together. Reorder by dragging or with the arrows shown on hover.
- One style per fragment, using the reveal.js classes: `fade-in` (default), `fade-out`, `fade-up`, `fade-down`, `fade-left`, `fade-right`, `fade-in-then-out`, `fade-in-then-semi-out`, `semi-fade-out`, `grow`, `shrink`, `strike`, `highlight-red`, `highlight-green`, `highlight-blue`, `highlight-current-red`/`-green`/`-blue`.
- A "Clear fragments" button for the slide.
- Output: `fragment` class + style + `data-fragment-index`.

### 7.3 Auto-animate

- Enabled per slide. Typical flow: enable, duplicate the slide, move/resize/restyle blocks, preview.
- Matching between consecutive slides: text, table and code by content; image, video, iframe by source; other blocks by name. Duplicating a slide or copying a block keeps the name.
- Per-block settings: delay, duration, easing (list + free `cubic-bezier` value), name.
- Output: `data-auto-animate` on the section, `data-id` on blocks, `data-auto-animate-delay/duration/easing`.

### 7.4 Block animations

Entrance or emphasis animation on a block, triggered when the slide appears, on click (through a fragment) or on hover: fade, slide in from a side, zoom, bounce, rotate, pulse. Duration, delay, easing. Implemented in CSS (`@keyframes`) in the export. The Slides.com docs do not list the exact set; this one is my proposal. Phase V2.

## 8. Theme and style

### 8.1 Style panel

Live preview.

- **Colors**: presets (background + accent), in the spirit of the 18 Slides.com combinations (white-blue, sand-blue, black-mint, cobalt-orange…), plus free background, text, heading and accent colors.
- **Fonts**: heading / body presets (Montserrat / Open Sans, League Gothic / Lato, Josefin Sans / Lato, Merriweather Sans / Oxygen, Quicksand / Open Sans…), bundled with the tool, plus system fonts and imported font files (woff2, ttf). Nothing is loaded from a CDN, so the export works offline.
- **Transitions**: see §7.1.
- **Palette**: brand colors shown in every color picker.

### 8.2 Custom CSS

CSS code editor with live preview. The CSS is saved as is in `custom.css`, which `index.html` loads. No LESS: the file on disk must be the one the browser reads, with no build step.

### 8.3 Reusable themes

A theme bundles colors, fonts, palette, CSS, slide size and an HTML fragment shared by all slides (fixed logo, footer). It can be saved, reused in other decks and set as default. Changing a theme updates the decks that use it. Phase V2.

### 8.4 Developer mode

Turned on in the editor settings. It adds:

- a "class" field on every block and every slide;
- a per-slide HTML editor that edits the raw `<section>`. `<script>` and `<link>` are rejected. The edited HTML replaces the section in the DOM, then goes through normalization (§12.5). Content outside the format becomes a "raw HTML" block, which can be moved and resized but not edited graphically, and the editor says so.

## 9. Presenting

- **Full-screen presentation** with reveal.js, from the editor.
- **Speaker view** (S key): notes, next slide, elapsed time, clock. Uses the reveal.js `notes` plugin.
- **Overview** (Esc), **black screen** (B or `.`), standard reveal.js keyboard and touch navigation.
- **Kiosk mode**: advances automatically at a fixed interval, in a loop.
- **Scroll mode**: the whole presentation as one vertical page (reveal.js 5 `view: 'scroll'`).
- Global settings: navigation arrows, progress bar, slide numbers (format), loop, shuffle, default auto-slide, slide size.

Live streaming, phone remote control, shared cursor and annotations: see §13.

## 10. Import

### 10.1 Markdown (⌘⇧M)

- `---` separates horizontal slides; `--` (optional) vertical slides; `Note:` starts the speaker notes, like the reveal.js markdown plugin.
- Headings, bold, italic, links, quotes, lists, code blocks, images.
- Each imported slide becomes one or more text blocks placed by a default layout; code blocks become Code blocks.
- Insert after the current slide (horizontal or vertical), or from the Import panel: append at the end / replace. Undoable with ⌘Z.

### 10.2 reveal.js HTML

Open a hand-written reveal.js `index.html` in place. `<section>` elements become slides. Content outside blocks stays where it is, as flow content: wrapping it in a block would break the deck's own layout (theme padding, `section > …` selectors). The canvas renders it with the deck's own stylesheets, and double-clicking a top-level element edits its text in place.

Such a deck keeps its own configuration and theme: the editor reads the size from its `Reveal.initialize({...})` call, adds neither `#reveal-config` nor `#gui-theme`, and greys out the settings and style dialogs, which would have no effect. The first block added to it links `lib/gui-blocks.css` (block geometry only, no theme), and the server copies that single file into the deck folder.

### 10.3 PDF / PowerPoint as images

Each page becomes a slide, with the image as background or as a full-frame block. Page preview with the option to exclude some; append or replace. PDF rendering with pdf.js; PPTX through a prior conversion to PDF (headless LibreOffice) when available. Phase V2.

Slides.com imports PPTX as editable blocks; I leave this out of scope for now, as the cost is high for an approximate result.

## 11. Export

### 11.1 Self-contained HTML (zip)

- `index.html`, `custom.css`, a `lib/` folder (reveal.js, plugins, fonts, highlight.js, KaTeX, Chart.js when used), a `media/` folder.
- Opens offline. Speaker view included.
- Supported URL parameters: `controls`, `progress`, `loop`, `shuffle`, `autoSlide`.
- "Single file" variant: everything inlined as base64 in one HTML file. Handy for email.

### 11.2 PDF

- Through the reveal.js `?print-pdf` mode, with browser printing (MVP), then headless rendering (Playwright) on the server (V1).
- Options: slide numbers, speaker notes, one page per fragment step, margin.
- Iframes and animations do not survive in a PDF; the export dialog says so.

### 11.3 Raw reveal.js

The `<section>` HTML alone, to paste into an existing reveal.js project, with the matching `Reveal.initialize` configuration.

### 11.4 Secondary formats

- PPTX as images (one image per slide). Phase V2.
- CSV / JSON of a chart's data.

## 12. Data and persistence

### 12.1 The HTML is the model

There is no JSON model. The editor loads `index.html`, keeps it in memory as a DOM tree and edits it directly. Saving means serializing that tree. What an AI agent, a human or the editor writes to the file is therefore the same thing, and the editor never loses what it does not understand, since it never rebuilds the file from scratch.

An AI agent editing the HTML is **not an MVP feature**, but this design choice makes it possible without adding anything. The rest of this section describes the rules that guarantee it.

### 12.2 Deck folder

```
my-deck/
├── index.html        ← the deck, playable as is in a browser
├── custom.css        ← the user's custom CSS (§8.2)
├── media/            ← images, videos, fonts
├── lib/              ← reveal.js and plugins (local copy)
└── .reveal-studio/   ← editor-only: revisions, slide templates, preferences
```

Opening `index.html` starts the presentation without the editor. The zip export (§11.1) is little more than zipping this folder, without `.reveal-studio/`. Nothing essential lives in `.reveal-studio/`: if the folder disappears, you lose the history, not the deck.

### 12.3 Where each piece of information lives

| Information | Location in `index.html` |
|---|---|
| Title, author, description | `<title>`, `<meta name="author">`, `<meta name="description">` |
| reveal.js settings (size, transitions, controls, loop…) | `<script type="application/json" id="reveal-config">`, read by a small fixed script that calls `Reveal.initialize` |
| Theme (colors, fonts) | `<style id="gui-theme">` holding only CSS variables (`--gui-bg`, `--gui-accent`, `--gui-font-heading`…); chosen presets as `data-gui-*` on `<div class="reveal">` |
| Slide grid | Nested `<section>` elements, as in reveal.js: one section per column, child sections for vertical slides |
| Slide settings | Attributes of the `<section>`: `id`, `class`, `data-transition`, `data-autoslide`, `data-background-*`, `data-auto-animate`, `data-visibility` |
| Block | `<div class="sl-block" data-block-type="text" data-block-id="b_xyz" style="left:100px; top:80px; width:760px; height:120px">` followed by the type-specific content |
| Stacking order | Order of the blocks in the document |
| Group | A `data-block-type="group"` block containing its child blocks; nesting follows the DOM |
| Fragment | `fragment` class + style, `data-fragment-index` |
| What reveal.js does not know (lock, layer name, hidden in editor, locked slide) | `data-gui-*` attributes, ignored by reveal.js |
| Chart data | `<script type="application/json" class="gui-chart-data">` inside the block |
| Speaker notes | `<aside class="notes">` |

Media are referenced by relative path (`media/photo.jpg`), never as base64 in `index.html`.

### 12.4 Typed access layer

The DOM is the model, but the interface never reads or writes attributes by hand. A single module of typed accessors sits in between:

```ts
getFrame(block): { x, y, w, h, rotation }
setFrame(block, frame)
getFragment(block): { style, index } | null
setFragment(block, value)
getSlideSettings(section): SlideSettings
setBackground(section, background)
// …one get/set pair per concept in this spec
```

These functions are the only way into the DOM. They know the equivalent spellings (`left:100px` or `left: 100px`) and always write the canonical form. Adding an option to a block means adding a get/set pair and the matching control in the panel.

Every change goes through a **command** (`moveBlocks`, `setFragment`, `addSlide`…). A command records the HTML of the sections it touches before and after running, which gives undo/redo. A slide weighs a few kilobytes, so these snapshots cost almost nothing.

### 12.5 Normalization

A `normalize(document)` function runs on load and after every external change. It:

- generates missing slide and block ids;
- leaves direct content of a `<section>` that is not inside a `.sl-block` in place (§10.2), and removes the full-slide raw HTML blocks that earlier versions wrapped around it;
- puts block `style` properties in a fixed order;
- reports invalid HTML and missing media, without crashing and without rewriting the file.

It keeps everything else: unknown attributes, classes and comments stay in place. It is idempotent: `normalize(normalize(x))` = `normalize(x)`.

Opening a deck never writes it: the normalized file is saved only after the first real change.

### 12.6 Serialization

- Deterministic output: fixed indentation, one starting line per `<section>` and per block, fixed attribute order. The same DOM always produces the same file, so a small change produces a small diff (useful for git, and for an agent reviewing what it changed).
- Atomic write (temporary file, then rename): an external reader never sees a half-written file.

### 12.7 Saving, history and external changes

- Autosave a few seconds after each change.
- Unlimited undo / redo within the session (§12.4).
- Revisions: a copy of `index.html` and `custom.css` in `.reveal-studio/revisions/`, one per 5-minute window of activity, kept for 6 months. For each revision: preview, restore the whole deck or only the slide in view. Restoring does not delete newer revisions.
- The local server watches `index.html` and `custom.css`. When they change outside the editor, it notifies the interface, which reloads and normalizes the document. The external change becomes one undo step and one revision. If the editor has unsaved changes, it offers to reload or keep its version; no automatic merge at first.

### 12.8 Media library and templates

- Media library: a local library of imported files (images, videos, SVG, fonts), reusable from one deck to another.
- Slide templates: HTML files holding one `<section>`, in `.reveal-studio/templates/` (deck-specific) or in a user folder (shared across decks).

### 12.9 Tests that lock the format

- `serialize(parse(f))` = `f` for any already-normalized file.
- `normalize` is idempotent.
- A corpus of hand-edited HTML (block without id, unknown attribute, loose text in a section, style written differently) with the expected result after normalization.
- Each accessor: `get(set(x))` = `x`.

### 12.10 Later, for the agent

None of this is to be done now, and nothing in the design prevents it: a `FORMAT.md` describing the §12.3 format for an agent, a `reveal-studio validate` command that checks and normalizes an `index.html`, possibly a local MCP server exposing the §12.4 commands.

## 13. Out of scope (for now)

Rule: anything used for sharing or collaboration, and anything that needs a remote server, is left out. Specifically:

- accounts, teams, SSO, billing, custom domains;
- public publishing, likes, comments, forks, profile tags;
- private links with expiry, passwords, view analytics;
- real-time co-editing and per-slide comments;
- live streaming, mobile remote control, shared cursor and annotations;
- Dropbox sync;
- Unsplash / GIPHY image search, fonts loaded from Google Fonts or Adobe Fonts;
- built-in AI features (slide generation, rewriting, translation);
- HTML editing by an AI agent: outside the MVP, but allowed by the design (§12);
- PPTX import as editable blocks;
- REST API and MCP server.

Nothing specific is prepared for future co-editing.

## 14. Keyboard shortcuts

Editor (⌘ on macOS, Ctrl elsewhere):

| Shortcut | Action |
|---|---|
| `?` | List of shortcuts |
| ⌘Z / ⌘⇧Z | Undo / redo |
| ⌘C / ⌘V / ⌘X | Copy / paste / cut (blocks, or slides when nothing is selected) |
| ⌘D | Duplicate the block or the slide |
| ⌘A | Select all |
| Delete / ⌫ | Delete the selection |
| Arrows / ⇧+arrows | Move by 1 px / 10 px |
| ⌘G / ⌘⇧G | Group / ungroup |
| ⌘] / ⌘[ | Bring forward / send backward |
| ⌘⇧] / ⌘⇧[ | Bring to front / send to back |
| ⌘L | Lock / unlock |
| ⌥H | Hide / show the slide |
| ⌘P | Fragment mode |
| ⌥⇧S | Slide settings |
| ⌥⇧C | Clip the slide content |
| ⌘⇧M | Insert Markdown |
| ⌘+ / ⌘- / ⌘0 | Zoom in / out / fit |
| Esc | Deselect, then Arrange mode |
| ⌘S | Save now |

Shortcuts are inactive while typing text and while a dialog is open.

Presenting: native reveal.js shortcuts (arrows, space, N/P, Home/End, Esc, B, S, F).

## 15. Proposed architecture

Local tool: a small Node server on the user's machine, the interface in the browser.

- **Editing core**: TypeScript without a framework. It holds the deck DOM, the accessors, the commands and the undo stack (§12.4), and emits an event on every change.
- **Canvas**: the deck's `<section>` elements shown as is in a scaled container, with the reveal.js and theme CSS. Handles, guides and selection are drawn in a transparent layer on top. What you see while editing is therefore exactly the HTML that is presented.
- **Panels**: Svelte (or Preact), subscribed to the core's events. React fits poorly with a DOM changed outside its control; I rule it out.
- **Text editing**: TipTap (ProseMirror), mounted on the block during editing. It reads the block's HTML and writes it back when editing ends.
- **Normalization and serialization** (§12.5, §12.6): code shared between client and server. On the server, the DOM comes from linkedom, for the future `validate` command and for export.
- **Code**: highlight.js; **math**: KaTeX; **charts**: Chart.js; **CSS**: CodeMirror editor.
- **Storage**: one folder per deck on disk, in the §12.2 format. The local Node server (Fastify) reads and writes these folders, watches for external changes (chokidar), keeps revisions and runs the headless PDF export. It listens on `127.0.0.1` only.
- **Launch**: one command (`npx reveal-studio` or `npm start`) starts the server and opens the browser.
- **Zip export**: JSZip.

### MVP deviations from this architecture

- Text editing: `contenteditable` and `document.execCommand` instead of TipTap. Enough for headings, lists, bold, color and links; TipTap remains the option if more control is needed.
- Undo/redo: a snapshot of the whole document on each command, not only of the touched sections. Simple and correct for decks of a few hundred KB.

## 16. Phases

**MVP — edit and present**
- Grid of horizontal/vertical slides, Arrange mode, hidden slides.
- Text, image, shape and code blocks. Move, resize, align, snapping, layers, groups, lock.
- Solid and image backgrounds. Speaker notes.
- Theme: color and font presets, global and per-slide transitions, custom CSS.
- Fragments.
- Full-screen presentation + speaker view.
- Autosave, undo/redo.
- §12 format: typed accessors, commands, normalization, deterministic serialization, and their tests.
- HTML zip export and PDF through browser printing.
- Markdown import.

**V1 — parity on the essentials**
- Line/arrow, math, table, video, iframe and SVG blocks.
- Gradient, video and iframe backgrounds.
- Auto-animate. Internal links. Variables.
- Slide templates. Media library. Revisions.
- Headless PDF export with options.
- Developer mode. Device preview. Kiosk and scroll modes.
- Automatic reload when `index.html` changes outside the editor, with conflict handling.

**V2 — comfort**
- Charts, freehand drawing, lightbox, block animations.
- Reusable themes.
- reveal.js HTML import, PDF/PPTX import as images, PPTX export as images, single-file export.

## 17. Decisions

| Topic | Decision |
|---|---|
| Runtime | Local tool: Node server on the machine, interface in the browser |
| Slides.com compatibility | Not required, no decks to migrate |
| Data model | The HTML itself (DOM of `index.html`), with no intermediate JSON, behind a layer of typed accessors (§12) |
| Out-of-format HTML | Kept; loose content in a slide becomes a raw HTML block |
| AI agent editing the HTML | Not in the MVP; the design allows it without additions (§12.10) |
| Co-editing | No |
| Scope | Manual editing through the graphical interface, presenting and export. No sharing, no collaboration, no dependency on a remote server |

## 18. Sources

- [Slides — Features](https://slides.com/features)
- [Editor overview](https://slides.com/docs/editor-overview)
- [Keyboard shortcuts](https://slides.com/docs/keyboard-shortcuts)
- [Fragments](https://slides.com/docs/fragments), [Slide transitions](https://slides.com/docs/slide-transitions), [Auto-animate](https://slides.com/docs/auto-animate)
- [Slide settings](https://slides.com/docs/slide-settings), [Slide backgrounds](https://slides.com/docs/slide-backgrounds), [Presentation styles](https://slides.com/docs/presentation-styles)
- [Charts](https://slides.com/docs/charts), [Code blocks](https://slides.com/docs/code-blocks), [Tables](https://slides.com/docs/tables)
- [Grid & guide settings](https://slides.com/docs/grid-guide-settings), [Revision history](https://slides.com/docs/revision-history), [Presentation size](https://slides.com/docs/presentation-size-and-aspect-ratio)
- [Export to PDF](https://slides.com/docs/export-to-pdf), [Export to HTML](https://slides.com/docs/export-to-html)
- [Import from Markdown](https://slides.com/docs/import-from-markdown), [Import from PDF or PowerPoint](https://slides.com/docs/import-from-pdf-or-powerpoint)
- [Developer mode](https://slides.com/docs/developer-mode), [Theme editor](https://slides.com/docs/theme-editor)
- [reveal.js](https://revealjs.com) (transitions, fragments, auto-animate, speaker view, PDF export)
