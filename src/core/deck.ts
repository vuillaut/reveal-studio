// Couche d'accès typée au DOM du deck (SPEC §12.4).
// L'interface ne lit ni n'écrit jamais d'attribut directement : tout passe par ici.

import { getStyleProp, parseStyle, px, setStyleAttr, setStyleProp } from './style';
import { DEFAULT_THEME, parseThemeCss, themeCss, type ThemeVars } from './theme';

export type BlockType = 'text' | 'image' | 'shape' | 'code' | 'group' | 'html';
export type Grid = Element[][];

export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
}

export interface RevealConfig {
  width: number;
  height: number;
  margin: number;
  center: boolean;
  hash: boolean;
  controls: boolean;
  progress: boolean;
  slideNumber: boolean | string;
  loop: boolean;
  shuffle: boolean;
  rtl: boolean;
  autoSlide: number;
  transition: string;
  transitionSpeed: string;
  backgroundTransition: string;
  [key: string]: unknown;
}

export const DEFAULT_CONFIG: RevealConfig = {
  width: 960,
  height: 700,
  margin: 0.04,
  center: false,
  hash: true,
  controls: true,
  progress: true,
  slideNumber: false,
  loop: false,
  shuffle: false,
  rtl: false,
  autoSlide: 0,
  transition: 'slide',
  transitionSpeed: 'default',
  backgroundTransition: 'fade',
};

/** Valeurs par défaut de reveal.js, pour un deck qui se configure lui-même. */
export const REVEAL_DEFAULTS: RevealConfig = { ...DEFAULT_CONFIG, center: true, hash: false };

export const TRANSITIONS = ['none', 'fade', 'slide', 'convex', 'concave', 'zoom'];
export const TRANSITION_SPEEDS = ['default', 'fast', 'slow'];

export const FRAGMENT_STYLES = [
  'fade-in',
  'fade-out',
  'fade-up',
  'fade-down',
  'fade-left',
  'fade-right',
  'fade-in-then-out',
  'fade-in-then-semi-out',
  'semi-fade-out',
  'grow',
  'shrink',
  'strike',
  'highlight-red',
  'highlight-green',
  'highlight-blue',
  'highlight-current-red',
  'highlight-current-green',
  'highlight-current-blue',
];

// ---------------------------------------------------------------- identifiants

export function newId(prefix: 's' | 'b'): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < 8; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${id}`;
}

// ---------------------------------------------------------------- structure

export function revealRoot(doc: Document): Element | null {
  return doc.querySelector('div.reveal');
}

export function slidesRoot(doc: Document): Element | null {
  return doc.querySelector('div.reveal > div.slides');
}

function childSections(el: Element): Element[] {
  return [...el.children].filter((c) => c.localName === 'section');
}

export function isStack(section: Element): boolean {
  return childSections(section).length > 0;
}

/** Colonnes horizontales, chacune avec sa pile de slides verticales. */
export function getGrid(doc: Document): Grid {
  const root = slidesRoot(doc);
  if (!root) return [];
  return childSections(root).map((col) => (isStack(col) ? childSections(col) : [col]));
}

export function allSlides(doc: Document): Element[] {
  return getGrid(doc).flat();
}

/** Reconstruit la grille. Les sections de slide sont déplacées, pas recréées : leurs attributs sont conservés. */
export function setGrid(doc: Document, grid: Grid) {
  const root = slidesRoot(doc);
  if (!root) return;
  const oldStacks = new Map<Element, Element>();
  for (const col of childSections(root)) {
    if (isStack(col)) for (const s of childSections(col)) oldStacks.set(s, col);
  }
  const used = new Set<Element>();
  const cols: Element[] = [];
  for (const col of grid.filter((c) => c.length)) {
    if (col.length === 1) {
      cols.push(col[0]);
      continue;
    }
    let stack = oldStacks.get(col[0]);
    if (!stack || used.has(stack)) stack = doc.createElement('section');
    used.add(stack);
    for (const s of childSections(stack)) if (!col.includes(s)) s.remove();
    for (const s of col) stack.appendChild(s);
    cols.push(stack);
  }
  for (const c of childSections(root)) c.remove();
  for (const c of cols) root.appendChild(c);
}

export function slideId(section: Element): string {
  return section.getAttribute('data-slide-id') || '';
}

export function findSlide(doc: Document, id: string): Element | null {
  return allSlides(doc).find((s) => slideId(s) === id) || null;
}

export function slidePosition(doc: Document, id: string): { h: number; v: number } | null {
  const grid = getGrid(doc);
  for (let h = 0; h < grid.length; h++) {
    const v = grid[h].findIndex((s) => slideId(s) === id);
    if (v >= 0) return { h, v };
  }
  return null;
}

// ---------------------------------------------------------------- blocs

export function isBlock(el: Element | null | undefined): el is Element {
  return !!el && el.localName === 'div' && el.classList.contains('sl-block');
}

/** Blocs de premier niveau d'une slide (ou d'un groupe), dans l'ordre d'empilement (le dernier est au-dessus). */
export function getBlocks(parent: Element): Element[] {
  return [...parent.children].filter(isBlock);
}

export function findBlock(doc: Document, id: string): Element | null {
  return doc.querySelector(`.sl-block[data-block-id="${id.replace(/["\\]/g, '\\$&')}"]`);
}

export function blockId(block: Element): string {
  return block.getAttribute('data-block-id') || '';
}

export function blockType(block: Element): BlockType {
  return (block.getAttribute('data-block-type') as BlockType) || 'html';
}

export function blockContent(block: Element): Element | null {
  return [...block.children].find((c) => c.classList.contains('sl-block-content')) || null;
}

export function parentSlide(block: Element): Element | null {
  return block.closest('section');
}

export function parentGroup(block: Element): Element | null {
  const p = block.parentElement;
  return isBlock(p) && blockType(p) === 'group' ? p : null;
}

export function getFrame(block: Element): Frame {
  const st = parseStyle(block.getAttribute('style'));
  const tr = st.get('transform') || '';
  const m = /rotate\((-?[\d.]+)deg\)/.exec(tr);
  return {
    x: px(st.get('left')),
    y: px(st.get('top')),
    w: px(st.get('width'), 100),
    h: px(st.get('height'), 100),
    rotation: m ? parseFloat(m[1]) : 0,
  };
}

const r = (n: number) => Math.round(n * 10) / 10;

export function setFrame(block: Element, f: Partial<Frame>) {
  const cur = getFrame(block);
  const n = { ...cur, ...f };
  const st = parseStyle(block.getAttribute('style'));
  st.set('left', `${r(n.x)}px`);
  st.set('top', `${r(n.y)}px`);
  st.set('width', `${r(Math.max(1, n.w))}px`);
  st.set('height', `${r(Math.max(1, n.h))}px`);
  const rot = r(n.rotation) % 360;
  if (rot) st.set('transform', `rotate(${rot}deg)`);
  else st.delete('transform');
  setStyleAttr(block, st);
}

/** Cadre en coordonnées de la slide, en remontant les groupes. */
export function getAbsoluteFrame(block: Element): Frame {
  const f = getFrame(block);
  let g = parentGroup(block);
  while (g) {
    const gf = getFrame(g);
    f.x += gf.x;
    f.y += gf.y;
    g = parentGroup(g);
  }
  return f;
}

export function getBoolAttr(el: Element, name: string): boolean {
  return el.hasAttribute(name);
}

export function setBoolAttr(el: Element, name: string, on: boolean) {
  if (on) el.setAttribute(name, '');
  else el.removeAttribute(name);
}

export const isLocked = (el: Element) => getBoolAttr(el, 'data-gui-locked');
export const setLocked = (el: Element, v: boolean) => setBoolAttr(el, 'data-gui-locked', v);
export const isHiddenBlock = (el: Element) => getBoolAttr(el, 'data-gui-hidden');
export const setHiddenBlock = (el: Element, v: boolean) => setBoolAttr(el, 'data-gui-hidden', v);

export function getBlockName(block: Element): string {
  return block.getAttribute('data-gui-name') || '';
}

export function setBlockName(block: Element, name: string) {
  if (name.trim()) block.setAttribute('data-gui-name', name.trim());
  else block.removeAttribute('data-gui-name');
}

/** Libellé lisible pour le panneau Calques. */
export function blockLabel(block: Element): string {
  const name = getBlockName(block);
  if (name) return name;
  const t = blockType(block);
  const labels: Record<BlockType, string> = {
    text: 'Texte',
    image: 'Image',
    shape: 'Forme',
    code: 'Code',
    group: 'Groupe',
    html: 'HTML',
  };
  if (t === 'text' || t === 'html') {
    const txt = (blockContent(block)?.textContent || '').trim().replace(/\s+/g, ' ');
    if (txt) return `${labels[t]} · ${txt.slice(0, 28)}`;
  }
  return labels[t] || t;
}

// Style visuel : porté par .sl-block-content.
export function getContentStyle(block: Element, prop: string): string {
  const c = blockContent(block);
  return (c && getStyleProp(c, prop)) || '';
}

export function setContentStyle(block: Element, prop: string, value: string | null) {
  const c = blockContent(block);
  if (c) setStyleProp(c, prop, value);
}

// ---------------------------------------------------------------- types de blocs

export function getTextHtml(block: Element): string {
  return blockContent(block)?.innerHTML || '';
}

export function setTextHtml(block: Element, html: string) {
  const c = blockContent(block);
  if (c) c.innerHTML = html;
}

export function getImage(block: Element): { src: string; fit: string } {
  const img = blockContent(block)?.querySelector('img');
  return {
    src: img?.getAttribute('src') || '',
    fit: (img && getStyleProp(img, 'object-fit')) || 'contain',
  };
}

export function setImage(block: Element, v: { src?: string; fit?: string }) {
  const c = blockContent(block);
  if (!c) return;
  let img = c.querySelector('img');
  if (!img) {
    img = c.ownerDocument.createElement('img');
    img.setAttribute('alt', '');
    c.appendChild(img);
  }
  if (v.src !== undefined) img.setAttribute('src', v.src);
  if (v.fit !== undefined) setStyleProp(img, 'object-fit', v.fit === 'contain' ? null : v.fit);
}

export const SHAPES = ['rect', 'ellipse', 'triangle', 'diamond', 'arrow', 'star'] as const;
export type ShapeKind = (typeof SHAPES)[number];

function starPoints(): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? 50 : 20;
    pts.push(`${r(50 + rad * Math.cos(a))},${r(50 + rad * Math.sin(a))}`);
  }
  return pts.join(' ');
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function shapeElement(doc: Document, kind: ShapeKind): Element {
  const make = (tag: string, attrs: Record<string, string>) => {
    const el = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };
  switch (kind) {
    case 'ellipse':
      return make('ellipse', { cx: '50', cy: '50', rx: '50', ry: '50' });
    case 'triangle':
      return make('polygon', { points: '50,0 100,100 0,100' });
    case 'diamond':
      return make('polygon', { points: '50,0 100,50 50,100 0,50' });
    case 'arrow':
      return make('polygon', { points: '0,30 60,30 60,0 100,50 60,100 60,70 0,70' });
    case 'star':
      return make('polygon', { points: starPoints() });
    default:
      return make('rect', { x: '0', y: '0', width: '100', height: '100' });
  }
}

export interface ShapeProps {
  kind: ShapeKind;
  fill: string;
  stroke: string;
  strokeWidth: number;
}

function shapeChild(block: Element): Element | null {
  return blockContent(block)?.querySelector('svg > *') || null;
}

export function getShape(block: Element): ShapeProps {
  const el = shapeChild(block);
  return {
    kind: (block.getAttribute('data-shape') as ShapeKind) || 'rect',
    fill: el?.getAttribute('fill') || '#2a76dd',
    stroke: el?.getAttribute('stroke') || 'none',
    strokeWidth: parseFloat(el?.getAttribute('stroke-width') || '0') || 0,
  };
}

export function setShape(block: Element, p: Partial<ShapeProps>) {
  const doc = block.ownerDocument;
  const cur = getShape(block);
  const n = { ...cur, ...p };
  const c = blockContent(block);
  if (!c) return;
  let svg = c.querySelector('svg');
  if (!svg) {
    svg = doc.createElementNS(SVG_NS, 'svg');
    c.appendChild(svg);
  }
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  let el = shapeChild(block);
  if (!el || p.kind) {
    const fresh = shapeElement(doc, n.kind);
    if (el) el.replaceWith(fresh);
    else svg.appendChild(fresh);
    el = fresh;
  }
  block.setAttribute('data-shape', n.kind);
  el.setAttribute('fill', n.fill);
  if (n.stroke && n.stroke !== 'none' && n.strokeWidth > 0) {
    el.setAttribute('stroke', n.stroke);
    el.setAttribute('stroke-width', String(n.strokeWidth));
    el.setAttribute('vector-effect', 'non-scaling-stroke');
  } else {
    el.removeAttribute('stroke');
    el.removeAttribute('stroke-width');
    el.removeAttribute('vector-effect');
  }
}

export const CODE_LANGUAGES = [
  'plaintext', 'bash', 'c', 'cpp', 'csharp', 'css', 'diff', 'go', 'java', 'javascript', 'json',
  'kotlin', 'markdown', 'php', 'python', 'ruby', 'rust', 'sql', 'swift', 'typescript', 'xml', 'yaml',
];

export interface CodeProps {
  code: string;
  language: string;
  lineNumbers: boolean;
  highlight: string;
}

export function getCode(block: Element): CodeProps {
  const code = blockContent(block)?.querySelector('pre > code');
  const lang = [...(code?.classList || [])].find((c) => c.startsWith('language-'));
  const ln = code?.getAttribute('data-line-numbers');
  return {
    code: code?.textContent || '',
    language: lang ? lang.slice(9) : 'plaintext',
    lineNumbers: ln !== null && ln !== undefined,
    highlight: ln || '',
  };
}

export function setCode(block: Element, p: Partial<CodeProps>) {
  const doc = block.ownerDocument;
  const c = blockContent(block);
  if (!c) return;
  const n = { ...getCode(block), ...p };
  let pre = c.querySelector('pre');
  if (!pre) {
    pre = doc.createElement('pre');
    c.appendChild(pre);
  }
  let code = pre.querySelector('code');
  if (!code) {
    code = doc.createElement('code');
    pre.appendChild(code);
  }
  for (const cl of [...code.classList]) if (cl.startsWith('language-')) code.classList.remove(cl);
  code.classList.add(`language-${n.language}`);
  code.setAttribute('data-trim', '');
  if (n.highlight.trim()) code.setAttribute('data-line-numbers', n.highlight.trim());
  else if (n.lineNumbers) code.setAttribute('data-line-numbers', '');
  else code.removeAttribute('data-line-numbers');
  code.textContent = n.code;
}

// ---------------------------------------------------------------- fragments

export interface FragmentProps {
  style: string;
  index: number | null;
}

export function getFragment(block: Element): FragmentProps | null {
  if (!block.classList.contains('fragment')) return null;
  const style = FRAGMENT_STYLES.find((s) => block.classList.contains(s)) || 'fade-in';
  const idx = block.getAttribute('data-fragment-index');
  return { style, index: idx !== null ? parseInt(idx, 10) : null };
}

export function setFragment(block: Element, f: FragmentProps | null) {
  block.classList.remove('fragment', ...FRAGMENT_STYLES);
  block.removeAttribute('data-fragment-index');
  if (!f) return;
  block.classList.add('fragment');
  if (f.style && f.style !== 'fade-in') block.classList.add(f.style);
  if (f.index !== null && f.index !== undefined) block.setAttribute('data-fragment-index', String(f.index));
}

/** Fragments d'une slide (tous niveaux), triés par ordre d'apparition. */
export function slideFragments(section: Element): Element[] {
  const list = [...section.querySelectorAll('.sl-block.fragment')];
  return list
    .map((b, i) => ({ b, i, idx: getFragment(b)?.index ?? Infinity }))
    .sort((a, c) => a.idx - c.idx || a.i - c.i)
    .map((x) => x.b);
}

/** Renumérote 1..n en gardant les fragments simultanés ensemble. */
export function renumberFragments(section: Element) {
  const list = slideFragments(section);
  let n = 0;
  let prev: number | null | undefined;
  for (const b of list) {
    const f = getFragment(b)!;
    if (f.index === null || f.index !== prev) n++;
    prev = f.index;
    setFragment(b, { style: f.style, index: n });
  }
}

// ---------------------------------------------------------------- slides

export interface SlideSettings {
  name: string;
  transition: string;
  transitionSpeed: string;
  backgroundTransition: string;
  backgroundColor: string;
  backgroundImage: string;
  backgroundSize: string;
  autoSlide: number | null;
  hidden: boolean;
  locked: boolean;
  clip: boolean;
}

export function getSlideSettings(s: Element): SlideSettings {
  const auto = s.getAttribute('data-autoslide');
  return {
    name: s.getAttribute('id') || '',
    transition: s.getAttribute('data-transition') || '',
    transitionSpeed: s.getAttribute('data-transition-speed') || '',
    backgroundTransition: s.getAttribute('data-background-transition') || '',
    backgroundColor: s.getAttribute('data-background-color') || '',
    backgroundImage: s.getAttribute('data-background-image') || '',
    backgroundSize: s.getAttribute('data-background-size') || 'cover',
    autoSlide: auto ? Math.round(parseInt(auto, 10) / 100) / 10 : null,
    hidden: s.getAttribute('data-visibility') === 'hidden',
    locked: isLocked(s),
    clip: getBoolAttr(s, 'data-gui-clip'),
  };
}

function setAttrOrRemove(el: Element, name: string, v: string | null | undefined) {
  if (v === null || v === undefined || v === '') el.removeAttribute(name);
  else el.setAttribute(name, v);
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function setSlideSettings(s: Element, p: Partial<SlideSettings>) {
  if (p.name !== undefined) setAttrOrRemove(s, 'id', slugify(p.name));
  if (p.transition !== undefined) setAttrOrRemove(s, 'data-transition', p.transition);
  if (p.transitionSpeed !== undefined) setAttrOrRemove(s, 'data-transition-speed', p.transitionSpeed);
  if (p.backgroundTransition !== undefined) setAttrOrRemove(s, 'data-background-transition', p.backgroundTransition);
  if (p.backgroundColor !== undefined) setAttrOrRemove(s, 'data-background-color', p.backgroundColor);
  if (p.backgroundImage !== undefined) setAttrOrRemove(s, 'data-background-image', p.backgroundImage);
  if (p.backgroundSize !== undefined)
    setAttrOrRemove(s, 'data-background-size', p.backgroundSize === 'cover' ? '' : p.backgroundSize);
  if (p.autoSlide !== undefined)
    setAttrOrRemove(s, 'data-autoslide', p.autoSlide ? String(Math.round(p.autoSlide * 1000)) : '');
  if (p.hidden !== undefined) setAttrOrRemove(s, 'data-visibility', p.hidden ? 'hidden' : '');
  if (p.locked !== undefined) setLocked(s, p.locked);
  if (p.clip !== undefined) setBoolAttr(s, 'data-gui-clip', p.clip);
}

export function getNotes(s: Element): string {
  const aside = [...s.children].find((c) => c.localName === 'aside' && c.classList.contains('notes'));
  if (!aside) return '';
  const tmp = aside.cloneNode(true) as Element;
  tmp.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  return tmp.textContent || '';
}

export function setNotes(s: Element, text: string) {
  let aside = [...s.children].find((c) => c.localName === 'aside' && c.classList.contains('notes'));
  if (!text.trim()) {
    aside?.remove();
    return;
  }
  if (!aside) {
    aside = s.ownerDocument.createElement('aside');
    aside.className = 'notes';
    s.appendChild(aside);
  }
  aside.textContent = '';
  text.split('\n').forEach((line, i) => {
    if (i > 0) aside!.appendChild(s.ownerDocument.createElement('br'));
    if (line) aside!.appendChild(s.ownerDocument.createTextNode(line));
  });
}

// ---------------------------------------------------------------- présentation

export function getConfig(doc: Document): RevealConfig {
  if (hasOwnConfig(doc)) return { ...REVEAL_DEFAULTS, ...inlineConfig(doc) };
  let parsed: Partial<RevealConfig> = {};
  try {
    parsed = JSON.parse(doc.getElementById('reveal-config')!.textContent || '{}');
  } catch {
    /* JSON invalide : signalé par normalize */
  }
  return { ...DEFAULT_CONFIG, ...parsed };
}

/** Deck créé par reveal-studio : il charge lib/gui.css, qui donne leur sens aux blocs et au thème #gui-theme. */
export function isStudioDeck(doc: Document): boolean {
  return !!doc.head.querySelector('link[href="lib/gui.css"], link[href="./lib/gui.css"]');
}

export const BLOCKS_CSS_HREF = 'lib/gui-blocks.css';

/**
 * Un deck écrit à la main qui reçoit des blocs doit savoir les placer : on lui ajoute
 * lib/gui-blocks.css (géométrie seule, sans thème), après ses propres feuilles.
 */
export function ensureBlockStyles(doc: Document) {
  if (isStudioDeck(doc) || !doc.querySelector('.slides .sl-block')) return;
  if (doc.head.querySelector(`link[href="${BLOCKS_CSS_HREF}"], link[href="./${BLOCKS_CSS_HREF}"]`)) return;
  const link = doc.createElement('link');
  link.setAttribute('rel', 'stylesheet');
  link.setAttribute('href', BLOCKS_CSS_HREF);
  const links = doc.head.querySelectorAll('link[rel~="stylesheet"], style');
  const last = links[links.length - 1];
  if (last) last.after(link);
  else doc.head.appendChild(link);
}

/** Script qui appelle `Reveal.initialize` (hors fichiers externes). */
function initScript(doc: Document): Element | undefined {
  return [...doc.querySelectorAll('script:not([src])')].find((s) => /Reveal\.initialize\s*\(/.test(s.textContent || ''));
}

/**
 * Le deck se configure lui-même : les réglages de l'éditeur ne s'appliqueraient pas.
 * C'est le cas sans #reveal-config, et aussi quand un #reveal-config (ajouté par une version
 * précédente de l'éditeur) n'est lu par personne : ni lib/gui-runtime.js, ni le script du deck.
 */
export function hasOwnConfig(doc: Document): boolean {
  if (!doc.getElementById('reveal-config')) return true;
  if (doc.querySelector('script[src$="lib/gui-runtime.js"]')) return false;
  const init = initScript(doc);
  return !!init && !(init.textContent || '').includes('reveal-config');
}

/**
 * Réglages littéraux de l'objet passé à `Reveal.initialize({...})` dans un deck écrit à la main
 * (`width: 1280`, `center: false`, `transition: 'fade'`…). Seules les propriétés de premier niveau
 * de cet objet comptent ; les valeurs calculées et les objets imbriqués sont ignorés.
 */
export function inlineConfig(doc: Document): Partial<RevealConfig> {
  const out: Record<string, unknown> = {};
  const script = initScript(doc);
  if (script) {
    const text = script.textContent || '';
    const call = /Reveal\.initialize\s*\(\s*\{/.exec(text);
    if (!call) return out;
    const body = topLevelText(text, call.index + call[0].length);
    const re = /(?:^|,)\s*(?:([A-Za-z]+)|'([A-Za-z]+)'|"([A-Za-z]+)")\s*:\s*(-?\d+(?:\.\d+)?|true|false|'[^'\n]*'|"[^"\n]*")\s*(?=,|$)/g;
    for (const m of body.matchAll(re)) {
      const key = m[1] || m[2] || m[3];
      if (!(key in DEFAULT_CONFIG) || key in out) continue;
      const raw = m[4];
      const value = raw === 'true' ? true : raw === 'false' ? false : /^['"]/.test(raw) ? raw.slice(1, -1) : Number(raw);
      // Une valeur d'un autre type que celle attendue (width: '100%') est ignorée.
      const expected = typeof DEFAULT_CONFIG[key];
      if (typeof value === expected || (key === 'slideNumber' && typeof value === 'string')) out[key] = value;
    }
  }
  return out as Partial<RevealConfig>;
}

/**
 * Texte d'un littéral objet JS qui commence juste après `{` en `from`, réduit à son premier niveau :
 * commentaires retirés, contenu des accolades, crochets et parenthèses imbriqués remplacé par `_`.
 */
function topLevelText(src: string, from: number): string {
  let out = '';
  let depth = 0;
  for (let i = from; i < src.length; i++) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      const e = src.indexOf('*/', i + 2);
      i = e < 0 ? src.length : e + 1;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1;
      if (depth === 0) out += src.slice(i, j + 1);
      i = j;
      continue;
    }
    if (c === '{' || c === '[' || c === '(') {
      if (depth === 0) out += '_';
      depth++;
      continue;
    }
    if (c === '}' || c === ']' || c === ')') {
      if (depth === 0) break;
      depth--;
      continue;
    }
    if (depth === 0) out += c;
  }
  return out;
}

export function configJson(cfg: object): string {
  return `\n${JSON.stringify(cfg, null, 2)}\n`;
}

export function setConfig(doc: Document, patch: Partial<RevealConfig>) {
  let el = doc.getElementById('reveal-config');
  let cur: Record<string, unknown> = {};
  try {
    cur = JSON.parse(el?.textContent || '{}');
  } catch {
    cur = {};
  }
  const next = { ...DEFAULT_CONFIG, ...cur, ...patch };
  if (!el) {
    el = doc.createElement('script');
    el.setAttribute('type', 'application/json');
    el.id = 'reveal-config';
    doc.head.appendChild(el);
  }
  el.textContent = configJson(next);
}

export function getTitle(doc: Document): string {
  return doc.querySelector('head > title')?.textContent || '';
}

export function setTitle(doc: Document, title: string) {
  let t = doc.querySelector('head > title');
  if (!t) {
    t = doc.createElement('title');
    doc.head.appendChild(t);
  }
  t.textContent = title;
}

export function getMeta(doc: Document, name: string): string {
  return doc.querySelector(`head > meta[name="${name}"]`)?.getAttribute('content') || '';
}

export function setMeta(doc: Document, name: string, value: string) {
  let m = doc.querySelector(`head > meta[name="${name}"]`);
  if (!m) {
    m = doc.createElement('meta');
    m.setAttribute('name', name);
    doc.head.appendChild(m);
  }
  m.setAttribute('content', value);
}

export function getTheme(doc: Document): ThemeVars {
  const el = doc.getElementById('gui-theme');
  return el ? parseThemeCss(el.textContent || '') : { ...DEFAULT_THEME };
}

/** CSS du thème reveal-studio ; vide pour un deck qui a son propre thème. */
export function getThemeCssText(doc: Document): string {
  return doc.getElementById('gui-theme')?.textContent || '';
}

export function setTheme(doc: Document, patch: Partial<ThemeVars>, presets?: { colors?: string; fonts?: string }) {
  let el = doc.getElementById('gui-theme');
  if (!el) {
    el = doc.createElement('style');
    el.id = 'gui-theme';
    doc.head.appendChild(el);
  }
  el.textContent = themeCss({ ...getTheme(doc), ...patch });
  const root = revealRoot(doc);
  if (root && presets) {
    if (presets.colors !== undefined) setAttrOrRemove(root, 'data-gui-colors', presets.colors);
    if (presets.fonts !== undefined) setAttrOrRemove(root, 'data-gui-fonts', presets.fonts);
  }
}

export function getPresets(doc: Document): { colors: string; fonts: string } {
  const root = revealRoot(doc);
  return {
    colors: root?.getAttribute('data-gui-colors') || '',
    fonts: root?.getAttribute('data-gui-fonts') || '',
  };
}
