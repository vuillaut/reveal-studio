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
// `html body …` devient `.gui-root .gui-root …` : les deux ne font qu'un élément ici.
const ROOT_CHAIN = /\.gui-root([^\s>+~,()]*)(?:\s*>\s*|\s+)\.gui-root/g;

export function rootSelector(selector: string): string {
  let next = selector.replace(ROOT_SELECTOR, (m, pre) => (m === ':root' ? '.gui-root' : `${pre}.gui-root`));
  for (let prev = ''; prev !== next; ) {
    prev = next;
    next = next.replace(ROOT_CHAIN, '.gui-root$1');
  }
  return next;
}

function rewriteSelectors(rules: CSSRuleList) {
  for (const rule of [...rules]) {
    if (rule instanceof CSSStyleRule) {
      const next = rootSelector(rule.selectorText);
      if (next !== rule.selectorText) rule.selectorText = next;
    }
    if ('cssRules' in rule && (rule as CSSGroupingRule).cssRules) rewriteSelectors((rule as CSSGroupingRule).cssRules);
  }
}

/**
 * Feuilles que l'éditeur fournit déjà : tout lib/ et custom.css (géré à part) pour un deck reveal-studio,
 * lib/gui-blocks.css sinon. Un deck écrit à la main qui lie custom.css le charge comme ses autres feuilles.
 */
function providedByEditor(href: string, studio: boolean): boolean {
  return studio ? /^(\.\/)?(lib\/|custom\.css$)/.test(href) : /^(\.\/)?lib\/gui-blocks\.css$/.test(href);
}

async function fetchText(url: string): Promise<string> {
  try {
    const res = await fetch(url);
    return res.ok ? await res.text() : '';
  } catch {
    return '';
  }
}

const URL_FN = /url\(\s*(["']?)([^"')]+)\1\s*\)/g;
const IMPORT = /@import\s+(?:url\(\s*(["']?)([^"')]+)\1\s*\)|(["'])([^"']+)\3)\s*([^;]*);/g;

/**
 * CSS rendu autonome : url() rendues absolues depuis `base`, @import remplacés par le contenu
 * des feuilles importées (replaceSync ignore les @import). `chain` évite les boucles.
 */
async function inlineCss(text: string, base: string, chain: Set<string> = new Set()): Promise<string> {
  const abs = (u: string) => {
    try {
      return /^(data:|#)/.test(u) ? u : new URL(u, base).href;
    } catch {
      return u;
    }
  };
  text = text.replace(/@charset\s+[^;]+;/gi, '');
  const imports = [...text.matchAll(IMPORT)];
  const parts = await Promise.all(
    imports.map(async (m) => {
      const url = abs(m[2] || m[4]);
      if (chain.has(url)) return '';
      const inner = await inlineCss(await fetchText(url), url, new Set([...chain, url]));
      const media = m[5].trim();
      // layer() et supports() ne sont pas repris : la feuille est importée sans condition.
      return media && !/^(layer|supports)\b/.test(media) ? `@media ${media} {\n${inner}\n}` : inner;
    }),
  );
  let i = 0;
  text = text.replace(IMPORT, () => parts[i++]);
  // Les url() des feuilles importées sont déjà absolues : les rendre absolues une deuxième fois ne les change pas.
  return text.replace(URL_FN, (_m, _q, u) => `url("${abs(u.trim())}")`);
}

/** Classes et id des conteneurs du deck (`<html>`, `<body>`, `.reveal`), que ses sélecteurs peuvent viser. */
interface Context {
  rootClasses: string[];
  rootId: string;
  revealClasses: string[];
  revealId: string;
}

export interface DeckStyles {
  studio: boolean;
  sheets: CSSStyleSheet[];
  fonts: CSSStyleSheet[];
  context: Context;
}

const classes = (el: Element | null) => [...(el?.classList ?? [])];

/**
 * Charge le CSS du deck pour le rendu des slides, sans l'appliquer (voir applyDeckStyles).
 * Les URL relatives se résolvent depuis l'emplacement de chaque feuille. Une feuille introuvable est ignorée.
 */
export async function loadDeckStyles(doc: Document): Promise<DeckStyles> {
  const studio = isStudioDeck(doc);
  const sources: { text: string | null; base: string; media: string }[] = [];
  const base = document.baseURI;
  for (const el of doc.head.children) {
    const media = el.getAttribute('media') || '';
    if (el.localName === 'style' && el.id !== 'gui-theme') {
      sources.push({ text: el.textContent || '', base, media });
    } else if (el.localName === 'link' && /(^|\s)stylesheet(\s|$)/i.test(el.getAttribute('rel') || '')) {
      const href = el.getAttribute('href') || '';
      if (!href || providedByEditor(href, studio)) continue;
      sources.push({ text: null, base: new URL(href, base).href, media });
    }
  }
  const texts = await Promise.all(
    sources.map(async (src) => inlineCss(src.text ?? (await fetchText(src.base)), src.base, new Set([src.base]))),
  );
  const out: CSSStyleSheet[] = [];
  const fonts: CSSStyleSheet[] = [];
  texts.forEach((text, i) => {
    if (!text.trim()) return;
    const { base: baseURL, media } = sources[i];
    const sheet = new CSSStyleSheet({ baseURL, media });
    try {
      sheet.replaceSync(text);
    } catch {
      return;
    }
    // Les @font-face ne fonctionnent pas dans un shadow DOM : elles vont sur la page (url() déjà absolues).
    const faces: string[] = [];
    for (let k = sheet.cssRules.length - 1; k >= 0; k--) {
      const r = sheet.cssRules[k];
      if (r instanceof CSSFontFaceRule) {
        faces.unshift(r.cssText);
        sheet.deleteRule(k);
      }
    }
    if (faces.length) {
      const f = new CSSStyleSheet({ baseURL, media });
      f.replaceSync(faces.join('\n'));
      fonts.push(f);
    }
    rewriteSelectors(sheet.cssRules);
    out.push(sheet);
  });
  const reveal = doc.querySelector('.reveal');
  return {
    studio,
    sheets: out,
    fonts,
    context: {
      rootClasses: [...classes(doc.documentElement), ...classes(doc.body)],
      rootId: doc.body?.id || doc.documentElement.id || '',
      revealClasses: classes(reveal).filter((c) => c !== 'reveal'),
      revealId: reveal?.id || '',
    },
  };
}

const EMPTY_CONTEXT: Context = { rootClasses: [], rootId: '', revealClasses: [], revealId: '' };
let context = EMPTY_CONTEXT;

/** Applique le CSS chargé par loadDeckStyles. */
export function applyDeckStyles(styles: DeckStyles) {
  clearDeckStyles();
  studioDeck = styles.studio;
  deckSheets = styles.sheets;
  fontSheets = styles.fonts;
  context = styles.context;
  if (fontSheets.length) document.adoptedStyleSheets = [...document.adoptedStyleSheets, ...fontSheets];
}

/** Retire le CSS du deck (à la fermeture). */
export function clearDeckStyles() {
  deckSheets = [];
  studioDeck = true;
  context = EMPTY_CONTEXT;
  if (fontSheets.length) {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => !fontSheets.includes(s));
  }
  fontSheets = [];
}

const allSheets = () =>
  studioDeck
    ? [sheets.pre, sheets.gui, sheets.code, sheets.theme, ...deckSheets, sheets.custom, sheets.post]
    : [sheets.pre, ...deckSheets, sheets.blocks, sheets.post];

export interface StageOptions {
  width: number;
  height: number;
  scale: number;
  highlight?: boolean;
}

/** Option `center` du deck ouvert (centrage vertical des slides par reveal.js). */
let deckCenter = false;

export function setDeckCenter(center: boolean) {
  deckCenter = center;
}

/** Affiche une copie de `section` dans `host`. Renvoie la copie (pour les retours visuels pendant un glisser). */
export function renderSlide(host: HTMLElement, section: Element, o: StageOptions): HTMLElement {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.adoptedStyleSheets = allSheets();
  root.replaceChildren();
  // Même imbrication qu'une page reveal.js : racine (html/body/.reveal-viewport) > .reveal > .slides > section.
  const viewport = document.createElement('div');
  viewport.className = 'gui-root reveal-viewport';
  viewport.classList.add(...context.rootClasses);
  if (context.rootId) viewport.id = context.rootId;
  const state = section.getAttribute('data-state');
  if (state) viewport.classList.add(...state.split(/\s+/).filter(Boolean));
  viewport.style.width = `${o.width}px`;
  viewport.style.height = `${o.height}px`;
  viewport.style.transform = `scale(${o.scale})`;
  const stage = document.createElement('div');
  stage.className = studioDeck ? 'reveal gui-stage gui-studio' : 'reveal gui-stage';
  stage.classList.add(...context.revealClasses);
  if (context.revealId) stage.id = context.revealId;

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

  // reveal.js centre la slide verticalement : top = (hauteur − hauteur du contenu) / 2.
  // Pas pour une slide à blocs : leurs positions sont comptées depuis le haut de la slide dans l'éditeur.
  if ((deckCenter || clone.classList.contains('center')) && !clone.querySelector(':scope > .sl-block') && host.isConnected) {
    for (const k of ['bottom', 'height']) clone.style.setProperty(k, 'auto', 'important');
    clone.style.setProperty('top', `${Math.max((o.height - clone.scrollHeight) / 2, 0)}px`, 'important');
  }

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
