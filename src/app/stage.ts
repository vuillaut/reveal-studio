// Rendu d'une slide dans un shadow DOM : le CSS du deck n'atteint pas l'interface, et inversement.

import hljs from 'highlight.js/lib/common';
import { isStudioDeck } from '../core/deck';
import guiCss from '../../deck-assets/gui.css?raw';
import guiBlocksCss from '../../deck-assets/gui-blocks.css?raw';
import monokaiCss from 'reveal.js/plugin/highlight/monokai.css?raw';

hljs.configure({ ignoreUnescapedHTML: true });

// Avant le CSS du deck : valeurs par défaut que le thème du deck peut remplacer.
const PRE_CSS = `
:host { display: block; position: relative; }
.gui-root { position: absolute; left: 0; top: 0; overflow: hidden; transform-origin: 0 0; background: #fff; }
`;

// Après le CSS du deck : ce qui permet d'afficher une slide seule, hors de reveal.js.
const POST_CSS = `
.gui-stage { position: absolute !important; inset: 0 !important; overflow: hidden; transform: none !important; }
.gui-stage.gui-studio { background-color: var(--gui-bg); }
.gui-stage .slide-bg { position: absolute; inset: 0; background-position: center; background-repeat: no-repeat; }
.gui-stage .slides { position: absolute !important; inset: 0 !important; width: auto !important; height: auto !important; margin: 0 !important; transform: none !important; pointer-events: auto !important; }
.gui-stage .slides > section { position: absolute !important; inset: 0 !important; transform: none !important; opacity: 1 !important; visibility: visible !important; pointer-events: auto !important; }
.gui-stage .fragment { opacity: 1 !important; visibility: inherit !important; transform: none !important; }
.gui-stage aside.notes { display: none !important; }
.gui-stage .sl-block { user-select: none; -webkit-user-select: none; }
.gui-stage [contenteditable] { outline: none; cursor: text; user-select: text; -webkit-user-select: text; }
.gui-stage [data-gui-flow-edit] { outline: 2px dashed #2a76dd !important; outline-offset: 4px; }
.gui-stage a { pointer-events: none; }
`;

const sheets = {
  pre: new CSSStyleSheet(),
  gui: new CSSStyleSheet(),
  blocks: new CSSStyleSheet(),
  code: new CSSStyleSheet(),
  theme: new CSSStyleSheet(),
  custom: new CSSStyleSheet(),
  post: new CSSStyleSheet(),
};
sheets.pre.replaceSync(PRE_CSS);
sheets.post.replaceSync(POST_CSS);
// Les @font-face ne fonctionnent pas dans un shadow DOM : les polices sont chargées par la page.
sheets.gui.replaceSync(guiCss.replace(/@font-face\s*{[^}]*}/g, ''));
sheets.code.replaceSync(monokaiCss);
sheets.blocks.replaceSync(guiBlocksCss);

/** Feuilles du deck (balises <link> et <style> de son <head>), adaptées au shadow DOM. */
let deckSheets: CSSStyleSheet[] = [];
/** Leurs @font-face, posées sur la page. */
let fontSheets: CSSStyleSheet[] = [];
/** Deck créé par reveal-studio (il charge lib/gui.css) : il reçoit le CSS des blocs et la coloration du code. */
let studioDeck = true;

let lastTheme = '';
let lastCustom = '';

export function setDeckCss(themeCss: string, customCss: string) {
  if (themeCss !== lastTheme) {
    sheets.theme.replaceSync(themeCss);
    lastTheme = themeCss;
  }
  if (customCss !== lastCustom) {
    try {
      sheets.custom.replaceSync(customCss);
    } catch {
      /* CSS invalide : on garde la version précédente */
    }
    lastCustom = customCss;
  }
}

// `:root`, `html` et `body` du deck désignent ici l'élément racine de la scène.
const ROOT_SELECTOR = /(^|[\s>+~,(])(?:html|body)(?=$|[\s.:#[>+~,)])|:root\b/g;

function rewriteSelectors(rules: CSSRuleList) {
  for (const rule of [...rules]) {
    if (rule instanceof CSSStyleRule) {
      const next = rule.selectorText.replace(ROOT_SELECTOR, (m, pre) => (m === ':root' ? '.gui-root' : `${pre}.gui-root`));
      if (next !== rule.selectorText) rule.selectorText = next;
    }
    if ('cssRules' in rule && (rule as CSSGroupingRule).cssRules) rewriteSelectors((rule as CSSGroupingRule).cssRules);
  }
}

/** Fichiers que l'éditeur fournit déjà (lib/ de reveal-studio, custom.css géré à part). */
function providedByEditor(href: string): boolean {
  return /^(\.\/)?(lib\/|custom\.css$)/.test(href);
}

/**
 * Charge le CSS du deck pour le rendu des slides. Les URL relatives se résolvent depuis l'emplacement
 * de chaque feuille. Une feuille introuvable est ignorée.
 */
export async function loadDeckStyles(doc: Document) {
  const sources: { text: string; base: string }[] = [];
  const base = document.baseURI;
  for (const el of doc.head.children) {
    if (el.localName === 'style' && el.id !== 'gui-theme') {
      sources.push({ text: el.textContent || '', base });
    } else if (el.localName === 'link' && /(^|\s)stylesheet(\s|$)/i.test(el.getAttribute('rel') || '')) {
      const href = el.getAttribute('href') || '';
      if (!href || providedByEditor(href)) continue;
      const url = new URL(href, base).href;
      sources.push({ text: '', base: url });
    }
  }
  const texts = await Promise.all(
    sources.map(async (src) => {
      if (src.text || src.base === base) return src.text;
      try {
        const res = await fetch(src.base);
        return res.ok ? await res.text() : '';
      } catch {
        return '';
      }
    }),
  );
  const out: CSSStyleSheet[] = [];
  const fonts: CSSStyleSheet[] = [];
  texts.forEach((text, i) => {
    if (!text.trim()) return;
    const baseURL = sources[i].base;
    const sheet = new CSSStyleSheet({ baseURL });
    try {
      sheet.replaceSync(text);
    } catch {
      return;
    }
    const faces: string[] = [];
    for (let k = sheet.cssRules.length - 1; k >= 0; k--) {
      const r = sheet.cssRules[k];
      if (r instanceof CSSFontFaceRule) {
        // Chrome résout les url() d'une feuille adoptée par la page depuis la page, pas depuis baseURL.
        faces.unshift(
          r.cssText.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (_m, _q, u) => `url("${new URL(u, baseURL).href}")`),
        );
        sheet.deleteRule(k);
      }
    }
    if (faces.length) {
      const f = new CSSStyleSheet({ baseURL });
      f.replaceSync(faces.join('\n'));
      fonts.push(f);
    }
    rewriteSelectors(sheet.cssRules);
    out.push(sheet);
  });
  clearDeckStyles();
  studioDeck = isStudioDeck(doc);
  deckSheets = out;
  fontSheets = fonts;
  if (fonts.length) document.adoptedStyleSheets = [...document.adoptedStyleSheets, ...fonts];
}

/** Retire le CSS du deck (à la fermeture). */
export function clearDeckStyles() {
  deckSheets = [];
  studioDeck = true;
  if (fontSheets.length) {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => !fontSheets.includes(s));
  }
  fontSheets = [];
}

const allSheets = () =>
  studioDeck
    ? [sheets.pre, sheets.gui, sheets.code, sheets.theme, ...deckSheets, sheets.custom, sheets.post]
    : [sheets.pre, ...deckSheets, sheets.blocks, sheets.custom, sheets.post];

export interface StageOptions {
  width: number;
  height: number;
  scale: number;
  highlight?: boolean;
}

/** Affiche une copie de `section` dans `host`. Renvoie la copie (pour les retours visuels pendant un glisser). */
export function renderSlide(host: HTMLElement, section: Element, o: StageOptions): HTMLElement {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.adoptedStyleSheets = allSheets();
  root.replaceChildren();
  // Même imbrication qu'une page reveal.js : racine (html/body/.reveal-viewport) > .reveal > .slides > section.
  const viewport = document.createElement('div');
  viewport.className = 'gui-root reveal-viewport';
  const state = section.getAttribute('data-state');
  if (state) viewport.classList.add(...state.split(/\s+/).filter(Boolean));
  viewport.style.width = `${o.width}px`;
  viewport.style.height = `${o.height}px`;
  viewport.style.transform = `scale(${o.scale})`;
  const stage = document.createElement('div');
  stage.className = studioDeck ? 'reveal gui-stage gui-studio' : 'reveal gui-stage';

  const bg = document.createElement('div');
  bg.className = 'slide-bg';
  const color = section.getAttribute('data-background-color');
  const image = section.getAttribute('data-background-image');
  const size = section.getAttribute('data-background-size') || 'cover';
  if (color) bg.style.backgroundColor = color;
  if (image) {
    bg.style.backgroundImage = `url("${image.replace(/"/g, '\\"')}")`;
    bg.style.backgroundSize = size === 'original' ? 'auto' : size;
  }

  const slides = document.createElement('div');
  slides.className = 'slides';
  const clone = document.importNode(section, true) as HTMLElement;
  clone.querySelectorAll('section').forEach((s) => s.remove());
  // reveal.js affiche la slide courante avec ces deux marques.
  clone.classList.add('present');
  clone.style.display = 'block';
  slides.appendChild(clone);
  stage.append(bg, slides);
  viewport.appendChild(stage);
  root.appendChild(viewport);
  host.style.width = `${o.width * o.scale}px`;
  host.style.height = `${o.height * o.scale}px`;

  if (o.highlight !== false) {
    clone.querySelectorAll('pre code').forEach((c) => {
      try {
        hljs.highlightElement(c as HTMLElement);
      } catch {
        /* langage inconnu */
      }
    });
  }
  return clone;
}

export function stageBlock(host: HTMLElement, id: string): HTMLElement | null {
  return host.shadowRoot?.querySelector(`.sl-block[data-block-id="${id}"]`) ?? null;
}
