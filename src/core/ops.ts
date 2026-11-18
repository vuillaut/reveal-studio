// Opérations composées sur le deck. Chacune est appelée dans une commande de l'éditeur.

import {
  blockContent,
  blockId,
  blockType,
  findBlock,
  getAbsoluteFrame,
  getBlocks,
  getConfig,
  getFrame,
  getGrid,
  isBlock,
  newId,
  parentGroup,
  setCode,
  setFrame,
  setGrid,
  setImage,
  setShape,
  slideId,
  type BlockType,
  type Frame,
  type ShapeKind,
} from './deck';

// ---------------------------------------------------------------- création

export function createBlock(doc: Document, type: BlockType, frame: Omit<Frame, 'rotation'> & { rotation?: number }): Element {
  const block = doc.createElement('div');
  block.className = 'sl-block';
  block.setAttribute('data-block-type', type);
  block.setAttribute('data-block-id', newId('b'));
  setFrame(block, { rotation: 0, ...frame });
  if (type !== 'group') {
    const c = doc.createElement('div');
    c.className = 'sl-block-content';
    block.appendChild(c);
  }
  return block;
}

export function createTextBlock(doc: Document, frame: Omit<Frame, 'rotation'>, html: string): Element {
  const b = createBlock(doc, 'text', frame);
  blockContent(b)!.innerHTML = html;
  return b;
}

export function createImageBlock(doc: Document, frame: Omit<Frame, 'rotation'>, src: string): Element {
  const b = createBlock(doc, 'image', frame);
  setImage(b, { src });
  return b;
}

export function createShapeBlock(doc: Document, frame: Omit<Frame, 'rotation'>, kind: ShapeKind, fill: string): Element {
  const b = createBlock(doc, 'shape', frame);
  setShape(b, { kind, fill, stroke: 'none', strokeWidth: 0 });
  return b;
}

export function createCodeBlock(doc: Document, frame: Omit<Frame, 'rotation'>, code: string, language: string): Element {
  const b = createBlock(doc, 'code', frame);
  setCode(b, { code, language, lineNumbers: false, highlight: '' });
  return b;
}

/** Copie un bloc ou une slide avec de nouveaux identifiants. */
export function cloneWithNewIds<T extends Element>(el: T): T {
  const c = el.cloneNode(true) as T;
  const fix = (e: Element) => {
    if (e.hasAttribute('data-block-id')) e.setAttribute('data-block-id', newId('b'));
    if (e.hasAttribute('data-slide-id')) e.setAttribute('data-slide-id', newId('s'));
  };
  fix(c);
  c.querySelectorAll('[data-block-id],[data-slide-id]').forEach(fix);
  // Le nom de slide (id) doit rester unique.
  if (c.localName === 'section') c.removeAttribute('id');
  return c;
}

export function newSlide(doc: Document): Element {
  const s = doc.createElement('section');
  s.setAttribute('data-slide-id', newId('s'));
  return s;
}

// ---------------------------------------------------------------- slides

/** Insère une slide après `refId`, à droite (nouvelle colonne) ou en dessous (même pile). */
export function insertSlide(doc: Document, refId: string | null, section: Element, dir: 'h' | 'v') {
  const grid = getGrid(doc);
  let h = grid.length - 1;
  let v = grid[h]?.length - 1;
  if (refId) {
    for (let i = 0; i < grid.length; i++) {
      const j = grid[i].findIndex((s) => slideId(s) === refId);
      if (j >= 0) {
        h = i;
        v = j;
      }
    }
  }
  if (h < 0) grid.push([section]);
  else if (dir === 'h') grid.splice(h + 1, 0, [section]);
  else grid[h].splice(v + 1, 0, section);
  setGrid(doc, grid);
}

export function removeSlide(doc: Document, id: string): string | null {
  const grid = getGrid(doc);
  const flat = grid.flat();
  if (flat.length <= 1) return slideId(flat[0]);
  const idx = flat.findIndex((s) => slideId(s) === id);
  for (const col of grid) {
    const j = col.findIndex((s) => slideId(s) === id);
    if (j >= 0) col.splice(j, 1);
  }
  setGrid(doc, grid);
  const next = flat[idx + 1] || flat[idx - 1];
  return next ? slideId(next) : null;
}

export function duplicateSlide(doc: Document, id: string): string | null {
  const s = getGrid(doc).flat().find((x) => slideId(x) === id);
  if (!s) return null;
  const c = cloneWithNewIds(s);
  insertSlide(doc, id, c, isInStack(doc, id) ? 'v' : 'h');
  return slideId(c);
}

function isInStack(doc: Document, id: string): boolean {
  return getGrid(doc).some((col) => col.length > 1 && col.some((s) => slideId(s) === id));
}

/**
 * Déplace une slide. `target` : colonne `h`, position `v` dans la colonne,
 * ou `newColumn: true` pour créer une colonne à l'indice `h`.
 */
export function moveSlide(doc: Document, id: string, target: { h: number; v: number; newColumn: boolean }) {
  const grid = getGrid(doc);
  let moving: Element | null = null;
  let fromH = -1;
  let fromV = -1;
  grid.forEach((col, i) =>
    col.forEach((s, j) => {
      if (slideId(s) === id) {
        moving = s;
        fromH = i;
        fromV = j;
      }
    }),
  );
  if (!moving) return;
  grid[fromH].splice(fromV, 1);
  let { h, v } = target;
  const emptied = grid[fromH].length === 0;
  if (emptied) {
    grid.splice(fromH, 1);
    if (h > fromH) h--;
  } else if (!target.newColumn && h === fromH && v > fromV) v--;
  if (target.newColumn) grid.splice(Math.max(0, Math.min(h, grid.length)), 0, [moving]);
  else {
    const col = grid[Math.max(0, Math.min(h, grid.length - 1))];
    col.splice(Math.max(0, Math.min(v, col.length)), 0, moving);
  }
  setGrid(doc, grid);
}

// ---------------------------------------------------------------- blocs

export function blocksByIds(doc: Document, ids: string[]): Element[] {
  return ids.map((id) => findBlock(doc, id)).filter((b): b is Element => !!b);
}

export function deleteBlocks(doc: Document, ids: string[]) {
  for (const b of blocksByIds(doc, ids)) b.remove();
}

export function duplicateBlocks(doc: Document, ids: string[], offset = 20): string[] {
  const out: string[] = [];
  for (const b of blocksByIds(doc, ids)) {
    const c = cloneWithNewIds(b);
    const f = getFrame(c);
    setFrame(c, { x: f.x + offset, y: f.y + offset });
    b.parentElement!.appendChild(c);
    out.push(blockId(c));
  }
  return out;
}

/** Ordre d'empilement. */
export function reorderBlocks(doc: Document, ids: string[], how: 'front' | 'back' | 'forward' | 'backward') {
  const blocks = blocksByIds(doc, ids);
  const ordered = how === 'front' || how === 'backward' ? blocks : [...blocks].reverse();
  for (const b of ordered) {
    const parent = b.parentElement!;
    const sibs = getBlocks(parent);
    const i = sibs.indexOf(b);
    if (how === 'front') parent.insertBefore(b, lastNonBlockAnchor(parent));
    else if (how === 'back') parent.insertBefore(b, sibs[0] || null);
    else if (how === 'forward' && i < sibs.length - 1) parent.insertBefore(b, sibs[i + 1].nextSibling);
    else if (how === 'backward' && i > 0) parent.insertBefore(b, sibs[i - 1]);
  }
}

/** Point d'insertion « au-dessus de tout » : avant les notes, après le dernier bloc. */
function lastNonBlockAnchor(parent: Element): Node | null {
  const blocks = getBlocks(parent);
  const last = blocks[blocks.length - 1];
  return last ? last.nextSibling : null;
}

/** Déplace un bloc à une position donnée dans la pile (0 = tout en bas). */
export function moveBlockToIndex(doc: Document, id: string, index: number) {
  const b = findBlock(doc, id);
  if (!b) return;
  const parent = b.parentElement!;
  const sibs = getBlocks(parent).filter((x) => x !== b);
  const ref = sibs[index];
  if (ref) parent.insertBefore(b, ref);
  else parent.insertBefore(b, sibs.length ? sibs[sibs.length - 1].nextSibling : parent.firstChild);
}

export function unionFrame(frames: Frame[]): Frame {
  const x = Math.min(...frames.map((f) => f.x));
  const y = Math.min(...frames.map((f) => f.y));
  const x2 = Math.max(...frames.map((f) => f.x + f.w));
  const y2 = Math.max(...frames.map((f) => f.y + f.h));
  return { x, y, w: x2 - x, h: y2 - y, rotation: 0 };
}

/** Groupe des blocs frères. Les blocs de parents différents sont ignorés. */
export function groupBlocks(doc: Document, ids: string[]): string | null {
  const blocks = blocksByIds(doc, ids);
  if (blocks.length < 2) return null;
  const parent = blocks[0].parentElement!;
  const sibs = getBlocks(parent).filter((b) => blocks.includes(b));
  if (sibs.length < 2) return null;
  const u = unionFrame(sibs.map(getFrame));
  const g = createBlock(doc, 'group', u);
  parent.insertBefore(g, sibs[sibs.length - 1].nextSibling);
  for (const b of sibs) {
    const f = getFrame(b);
    setFrame(b, { x: f.x - u.x, y: f.y - u.y });
    g.appendChild(b);
  }
  return blockId(g);
}

export function ungroup(doc: Document, id: string): string[] {
  const g = findBlock(doc, id);
  if (!g || blockType(g) !== 'group') return [];
  const gf = getFrame(g);
  const kids = getBlocks(g);
  for (const b of kids) {
    const f = getFrame(b);
    setFrame(b, { x: f.x + gf.x, y: f.y + gf.y });
    g.parentElement!.insertBefore(b, g);
  }
  // Un fragment posé sur le groupe passe à ses enfants.
  g.remove();
  return kids.map(blockId);
}

/** Redimensionne un groupe en mettant ses enfants à l'échelle. */
export function resizeGroup(group: Element, next: Frame) {
  const cur = getFrame(group);
  const sx = next.w / cur.w;
  const sy = next.h / cur.h;
  const scale = (b: Element) => {
    const f = getFrame(b);
    setFrame(b, { x: f.x * sx, y: f.y * sy, w: f.w * sx, h: f.h * sy });
    if (blockType(b) === 'group') getBlocks(b).forEach(scale);
  };
  getBlocks(group).forEach(scale);
  setFrame(group, next);
}

export type AlignMode = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom';

/** Aligne les blocs entre eux, ou sur la slide s'il n'y en a qu'un. */
export function alignBlocks(doc: Document, ids: string[], mode: AlignMode) {
  const blocks = blocksByIds(doc, ids);
  if (!blocks.length) return;
  const cfg = getConfig(doc);
  const ref =
    blocks.length === 1
      ? parentGroup(blocks[0])
        ? { x: 0, y: 0, w: getFrame(parentGroup(blocks[0])!).w, h: getFrame(parentGroup(blocks[0])!).h, rotation: 0 }
        : { x: 0, y: 0, w: cfg.width, h: cfg.height, rotation: 0 }
      : unionFrame(blocks.map(getFrame));
  for (const b of blocks) {
    const f = getFrame(b);
    const n: Partial<Frame> = {};
    if (mode === 'left') n.x = ref.x;
    if (mode === 'hcenter') n.x = ref.x + (ref.w - f.w) / 2;
    if (mode === 'right') n.x = ref.x + ref.w - f.w;
    if (mode === 'top') n.y = ref.y;
    if (mode === 'vcenter') n.y = ref.y + (ref.h - f.h) / 2;
    if (mode === 'bottom') n.y = ref.y + ref.h - f.h;
    setFrame(b, n);
  }
}

/** Répartit l'espace libre de façon égale entre les blocs. */
export function distributeBlocks(doc: Document, ids: string[], axis: 'h' | 'v') {
  const blocks = blocksByIds(doc, ids);
  if (blocks.length < 3) return;
  const items = blocks.map((b) => ({ b, f: getFrame(b) }));
  const pos = axis === 'h' ? 'x' : 'y';
  const size = axis === 'h' ? 'w' : 'h';
  items.sort((a, c) => a.f[pos] - c.f[pos]);
  const start = items[0].f[pos];
  const end = Math.max(...items.map((i) => i.f[pos] + i.f[size]));
  const total = items.reduce((s, i) => s + i.f[size], 0);
  const gap = (end - start - total) / (items.length - 1);
  let cur = start;
  for (const i of items) {
    setFrame(i.b, { [pos]: cur });
    cur += i.f[size] + gap;
  }
}

/** Ids des blocs de premier niveau d'une slide dont le cadre croise le rectangle. */
export function blocksInRect(section: Element, rect: { x: number; y: number; w: number; h: number }): string[] {
  return getBlocks(section)
    .filter((b) => !b.hasAttribute('data-gui-locked') && !b.hasAttribute('data-gui-hidden'))
    .filter((b) => {
      const f = getAbsoluteFrame(b);
      return f.x < rect.x + rect.w && f.x + f.w > rect.x && f.y < rect.y + rect.h && f.y + f.h > rect.y;
    })
    .map(blockId);
}

/** Bloc de premier niveau qui contient `el` (ou null). */
export function topLevelBlock(el: Element | null): Element | null {
  let cur: Element | null = el;
  let found: Element | null = null;
  while (cur && cur.localName !== 'section') {
    if (isBlock(cur)) found = cur;
    cur = cur.parentElement;
  }
  return found;
}
