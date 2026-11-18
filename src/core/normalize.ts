// Normalisation (SPEC §12.5). Idempotente, conserve tout ce qu'elle ne connaît pas.

import {
  allSlides,
  blockType,
  configJson,
  DEFAULT_CONFIG,
  getConfig,
  isBlock,
  newId,
  revealRoot,
  slidesRoot,
} from './deck';
import { parseStyle, setStyleAttr } from './style';
import { DEFAULT_THEME, themeCss } from './theme';

export interface NormalizeReport {
  warnings: string[];
}

const KNOWN_TYPES = new Set(['text', 'image', 'shape', 'code', 'group', 'html']);

function ensureStructure(doc: Document, report: NormalizeReport) {
  if (!doc.head.querySelector('meta[charset]')) {
    const m = doc.createElement('meta');
    m.setAttribute('charset', 'utf-8');
    doc.head.prepend(m);
  }
  let reveal = revealRoot(doc);
  if (!reveal) {
    reveal = doc.createElement('div');
    reveal.className = 'reveal';
    doc.body.prepend(reveal);
    report.warnings.push('Élément <div class="reveal"> absent : ajouté.');
  }
  if (!slidesRoot(doc)) {
    const slides = doc.createElement('div');
    slides.className = 'slides';
    reveal.appendChild(slides);
    report.warnings.push('Élément <div class="slides"> absent : ajouté.');
  }
  const cfg = doc.getElementById('reveal-config');
  if (!cfg) {
    const el = doc.createElement('script');
    el.setAttribute('type', 'application/json');
    el.id = 'reveal-config';
    el.textContent = configJson(DEFAULT_CONFIG);
    doc.head.appendChild(el);
  } else {
    try {
      const parsed = JSON.parse(cfg.textContent || '{}');
      cfg.textContent = configJson(parsed);
    } catch {
      report.warnings.push('La configuration reveal.js (#reveal-config) n’est pas du JSON valide.');
    }
  }
  if (!doc.getElementById('gui-theme')) {
    const st = doc.createElement('style');
    st.id = 'gui-theme';
    st.textContent = themeCss(DEFAULT_THEME);
    doc.head.appendChild(st);
  }
  if (!allSlides(doc).length) {
    const s = doc.createElement('section');
    slidesRoot(doc)!.appendChild(s);
  }
}

function makeHtmlBlock(doc: Document, nodes: Node[], width: number, height: number): Element {
  const block = doc.createElement('div');
  block.className = 'sl-block';
  block.setAttribute('data-block-type', 'html');
  block.setAttribute('data-block-id', newId('b'));
  block.setAttribute('style', `left: 0px; top: 0px; width: ${width}px; height: ${height}px`);
  const content = doc.createElement('div');
  content.className = 'sl-block-content';
  for (const n of nodes) content.appendChild(n);
  block.appendChild(content);
  return block;
}

/** Range le contenu libre d'un conteneur (slide ou groupe) dans des blocs HTML brut. */
function wrapLooseContent(container: Element, width: number, height: number, report: NormalizeReport) {
  const doc = container.ownerDocument;
  let run: Node[] = [];
  const flush = (before: Node | null) => {
    if (!run.some((n) => n.nodeType === 1 || (n.nodeValue || '').trim())) {
      run = [];
      return;
    }
    const b = makeHtmlBlock(doc, run, width, height);
    container.insertBefore(b, before);
    report.warnings.push('Contenu hors bloc rangé dans un bloc HTML.');
    run = [];
  };
  for (const node of [...container.childNodes]) {
    const isLoose =
      node.nodeType === 3
        ? true
        : node.nodeType === 1 &&
          !isBlock(node as Element) &&
          !((node as Element).localName === 'aside' && (node as Element).classList.contains('notes')) &&
          (node as Element).localName !== 'section';
    if (isLoose) run.push(node);
    else flush(node);
  }
  flush(null);
}

function normalizeBlock(block: Element, seen: Set<string>, report: NormalizeReport) {
  const doc = block.ownerDocument;
  let id = block.getAttribute('data-block-id');
  if (!id || seen.has(id)) {
    id = newId('b');
    block.setAttribute('data-block-id', id);
  }
  seen.add(id);
  const type = block.getAttribute('data-block-type');
  if (!type || !KNOWN_TYPES.has(type)) block.setAttribute('data-block-type', 'html');

  const st = parseStyle(block.getAttribute('style'));
  if (!st.has('left')) st.set('left', '0px');
  if (!st.has('top')) st.set('top', '0px');
  if (!st.has('width')) st.set('width', '400px');
  if (!st.has('height')) st.set('height', '200px');
  setStyleAttr(block, st);

  if (blockType(block) === 'group') {
    const f = { w: parseFloat(st.get('width')!) || 400, h: parseFloat(st.get('height')!) || 200 };
    wrapLooseContent(block, f.w, f.h, report);
    for (const child of [...block.children]) if (isBlock(child)) normalizeBlock(child, seen, report);
    return;
  }
  const kids = [...block.children];
  const content = kids.find((c) => c.classList.contains('sl-block-content'));
  if (!content) {
    const c = doc.createElement('div');
    c.className = 'sl-block-content';
    for (const n of [...block.childNodes]) c.appendChild(n);
    block.appendChild(c);
  } else {
    // Tout ce qui traîne à côté du contenu y est rangé.
    for (const n of [...block.childNodes]) {
      if (n === content) continue;
      if (n.nodeType === 3 && !(n.nodeValue || '').trim()) continue;
      content.appendChild(n);
    }
  }
  const c = [...block.children].find((x) => x.classList.contains('sl-block-content'))!;
  const cs = c.getAttribute('style');
  if (cs !== null) setStyleAttr(c, parseStyle(cs));
}

export function normalize(doc: Document): NormalizeReport {
  const report: NormalizeReport = { warnings: [] };
  ensureStructure(doc, report);
  const cfg = getConfig(doc);
  const slideIds = new Set<string>();
  const blockIds = new Set<string>();
  for (const s of allSlides(doc)) {
    let id = s.getAttribute('data-slide-id');
    if (!id || slideIds.has(id)) {
      id = newId('s');
      s.setAttribute('data-slide-id', id);
    }
    slideIds.add(id);
    wrapLooseContent(s, cfg.width, cfg.height, report);
    for (const child of [...s.children]) if (isBlock(child)) normalizeBlock(child, blockIds, report);
  }
  return report;
}
