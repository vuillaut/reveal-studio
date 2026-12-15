// Normalisation (SPEC §12.5). Idempotente, conserve tout ce qu'elle ne connaît pas.

import {
  allSlides,
  blockType,
  configJson,
  BLOCKS_CSS_HREF,
  getConfig,
  isBlock,
  isStudioDeck,
  newId,
  revealRoot,
  slidesRoot,
} from './deck';
import { parseStyle, setStyleAttr } from './style';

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
  // Un deck écrit à la main garde sa propre configuration (Reveal.initialize) et son thème :
  // on n'ajoute ni #reveal-config ni #gui-theme, que ce deck ne lirait pas.
  const cfg = doc.getElementById('reveal-config');
  if (cfg) {
    try {
      const parsed = JSON.parse(cfg.textContent || '{}');
      cfg.textContent = configJson(parsed);
    } catch {
      report.warnings.push('La configuration reveal.js (#reveal-config) n’est pas du JSON valide.');
    }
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

/**
 * Les versions précédentes rangeaient le contenu libre d'une slide dans un bloc HTML brut
 * couvrant toute la slide. Ce bloc casse la mise en page des decks écrits à la main
 * (marges du thème ignorées, sélecteurs `section > …` qui ne correspondent plus) :
 * on le retire et on remet son contenu dans la section.
 */
function unwrapAutoBlocks(section: Element, width: number, height: number, report: NormalizeReport) {
  for (const block of [...section.children]) {
    if (!isBlock(block) || block.getAttribute('data-block-type') !== 'html') continue;
    const names = [...block.attributes].map((a) => a.name).sort().join(' ');
    if (names !== 'class data-block-id data-block-type style' || block.className !== 'sl-block') continue;
    const st = parseStyle(block.getAttribute('style'));
    const frame = [...st.entries()].map(([k, v]) => `${k}:${v}`).join(';');
    if (frame !== `left:0px;top:0px;width:${width}px;height:${height}px`) continue;
    // Le bloc ne contient que l'enveloppe telle que l'éditeur l'écrivait, sans rien à côté.
    const others = [...block.childNodes].filter((n) => !(n.nodeType === 3 && !(n.nodeValue || '').trim()));
    const content = others[0];
    if (others.length !== 1 || !(content instanceof Element)) continue;
    if (content.localName !== 'div' || content.attributes.length !== 1 || content.className !== 'sl-block-content') continue;
    block.replaceWith(...content.childNodes);
    report.warnings.push('Bloc HTML ajouté par une version précédente de l’éditeur retiré : la slide retrouve sa mise en page.');
  }
}

export function normalize(doc: Document): NormalizeReport {
  const report: NormalizeReport = { warnings: [] };
  ensureStructure(doc, report);
  const cfg = getConfig(doc);
  // Les enveloppes n'existent que dans les decks écrits à la main ouverts par une version précédente.
  // Un deck reveal-studio, ou un deck qui charge déjà gui-blocks.css, n'en a pas : un bloc pleine slide
  // y a été placé par l'utilisateur et reste un bloc.
  const legacy = !isStudioDeck(doc) && !doc.head.querySelector(`link[href$="${BLOCKS_CSS_HREF}"]`);
  const slideIds = new Set<string>();
  const blockIds = new Set<string>();
  for (const s of allSlides(doc)) {
    let id = s.getAttribute('data-slide-id');
    if (!id || slideIds.has(id)) {
      id = newId('s');
      s.setAttribute('data-slide-id', id);
    }
    slideIds.add(id);
    for (const child of [...s.children]) if (isBlock(child)) normalizeBlock(child, blockIds, report);
    // Après la réparation des blocs : un bloc réparé qui a la forme de l'enveloppe est retiré dès ce
    // passage, et non au suivant (normalize reste idempotente).
    if (legacy) unwrapAutoBlocks(s, cfg.width, cfg.height, report);
  }
  report.warnings = [...new Set(report.warnings)];
  return report;
}
