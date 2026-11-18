// HTML d'un nouveau deck.

import { configJson, DEFAULT_CONFIG, setTitle } from './deck';
import { LAYOUTS } from './layouts';
import { normalize } from './normalize';
import { parseHtml, serialize } from './serialize';
import { DEFAULT_THEME, themeCss } from './theme';

const SKELETON = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="reveal-studio">
<title></title>
<meta name="author" content="">
<link rel="stylesheet" href="lib/reveal/reveal.css">
<link rel="stylesheet" href="lib/reveal/plugin/highlight/monokai.css">
<link rel="stylesheet" href="lib/gui.css">
<style id="gui-theme">${themeCss(DEFAULT_THEME)}</style>
<link rel="stylesheet" href="custom.css">
<script type="application/json" id="reveal-config">${configJson(DEFAULT_CONFIG)}</script>
</head>
<body>
<div class="reveal" data-gui-colors="white-blue" data-gui-fonts="montserrat">
<div class="slides"></div>
</div>
<script src="lib/reveal/reveal.js"></script>
<script src="lib/reveal/plugin/notes/notes.js"></script>
<script src="lib/reveal/plugin/highlight/highlight.js"></script>
<script src="lib/gui-runtime.js"></script>
</body>
</html>`;

export function newDeckHtml(title: string): string {
  const doc = parseHtml(SKELETON);
  setTitle(doc, title);
  const slide = LAYOUTS.find((l) => l.id === 'title')!.build(doc);
  const h1 = slide.querySelector('h1');
  if (h1) h1.textContent = title;
  doc.querySelector('.slides')!.appendChild(slide);
  normalize(doc);
  return serialize(doc);
}
