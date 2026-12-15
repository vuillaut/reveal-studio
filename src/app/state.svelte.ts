// État de l'interface et actions. Le deck lui-même vit dans l'Editor (DOM), pas ici.

import * as api from './api';
import { Editor } from '../core/editor';
import {
  allSlides,
  blockId,
  blockType,
  findBlock,
  findSlide,
  getBlocks,
  getConfig,
  getFragment,
  getFrame,
  getGrid,
  getSlideSettings,
  getThemeCssText,
  isLocked,
  parentSlide,
  renumberFragments,
  setFragment,
  setFrame,
  setLocked,
  setSlideSettings,
  slideFragments,
  slideId,
  slidePosition,
  type BlockType,
} from '../core/deck';
import { LAYOUTS } from '../core/layouts';
import {
  alignBlocks,
  blocksByIds,
  cloneWithNewIds,
  createCodeBlock,
  createImageBlock,
  createShapeBlock,
  createTextBlock,
  deleteBlocks,
  distributeBlocks,
  duplicateBlocks,
  duplicateSlide,
  groupBlocks,
  insertSlide,
  removeSlide,
  reorderBlocks,
  ungroup,
  type AlignMode,
} from '../core/ops';
import type { ShapeKind } from '../core/deck';
import { serializeElement } from '../core/serialize';
import { applyDeckStyles, clearDeckStyles, loadDeckStyles, setDeckCenter, setDeckCss } from './stage';

export type Panel = null | 'slide' | 'notes' | 'layers' | 'fragments';
export type Dialog = null | 'settings' | 'style' | 'markdown' | 'export' | 'shortcuts' | 'layout';
export type SaveState = 'saved' | 'pending' | 'saving' | 'error';

export const ui = $state({
  version: 0,
  deckId: '',
  slideId: '',
  selection: [] as string[],
  editingId: null as string | null,
  fragmentMode: false,
  panel: null as Panel,
  dialog: null as Dialog,
  layoutDir: 'h' as 'h' | 'v',
  arrange: false,
  grid: false,
  snap: true,
  zoom: 0,
  saveState: 'saved' as SaveState,
  saveError: '',
  customCss: '',
  warnings: [] as string[],
  toast: '',
});

let _editor: Editor | null = null;
let unsub: (() => void) | null = null;

export function editor(): Editor {
  if (!_editor) throw new Error('Aucun deck ouvert');
  return _editor;
}

export function hasEditor() {
  return !!_editor;
}

export function doc(): Document {
  return editor().doc;
}

function refreshCss() {
  if (!_editor) return;
  setDeckCss(getThemeCssText(_editor.doc), ui.customCss);
  setDeckCenter(getConfig(_editor.doc).center);
}

/** Après une modification ou une annulation : sélection et slide courante restent valides. */
function reconcile() {
  const d = doc();
  if (!findSlide(d, ui.slideId)) ui.slideId = slideId(allSlides(d)[0]);
  const s = currentSlide();
  ui.selection = ui.selection.filter((id) => {
    const b = findBlock(d, id);
    return b && parentSlide(b) === s;
  });
  if (ui.editingId && !ui.editingId.startsWith('flow:') && !findBlock(d, ui.editingId)) ui.editingId = null;
}

/** Numéro de l'ouverture en cours : une ouverture dépassée par une autre s'arrête sans rien toucher. */
let openGen = 0;

export async function openDeck(id: string) {
  closeDeck();
  const gen = ++openGen;
  const data = await api.loadDeck(id);
  if (gen !== openGen) return;
  const editor = new Editor(data.html);
  const styles = await loadDeckStyles(editor.doc);
  if (gen !== openGen) return;
  _editor = editor;
  ui.deckId = id;
  ui.customCss = data.customCss;
  ui.slideId = slideId(allSlides(_editor.doc)[0]);
  ui.selection = [];
  ui.editingId = null;
  ui.arrange = false;
  ui.fragmentMode = false;
  ui.panel = null;
  ui.dialog = null;
  ui.warnings = _editor.report.warnings;
  ui.saveState = 'saved';
  applyDeckStyles(styles);
  refreshCss();
  unsub = _editor.subscribe(() => {
    reconcile();
    refreshCss();
    ui.version++;
    scheduleSave();
  });
  // Ouvrir un deck ne l'écrit pas : le fichier n'est réécrit qu'après une vraie modification.
  ui.version++;
}

export function closeDeck() {
  openGen++;
  unsub?.();
  unsub = null;
  _editor = null;
  ui.deckId = '';
  clearDeckStyles();
}

// ---------------------------------------------------------------- sauvegarde

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let saving: Promise<void> | null = null;

export function scheduleSave(delay = 800) {
  ui.saveState = 'pending';
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void saveNow(), delay);
}

/** Termine l'édition de texte en cours (fourni par le canevas) : le texte tapé entre dans le modèle. */
let commitActiveEdit: (() => void) | null = null;

export function setEditCommitter(fn: (() => void) | null) {
  commitActiveEdit = fn;
}

export async function saveNow(): Promise<void> {
  if (ui.editingId) commitActiveEdit?.();
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  if (!_editor) return;
  if (saving) await saving;
  const ed = _editor;
  const id = ui.deckId;
  const html = ed.html();
  if (html === ed.savedHtml) {
    ui.saveState = 'saved';
    return;
  }
  ui.saveState = 'saving';
  saving = api
    .saveHtml(id, html)
    .then(() => {
      ed.markSaved(html);
      ui.saveState = ed.html() === html ? 'saved' : 'pending';
      ui.saveError = '';
      if (ui.saveState === 'pending') scheduleSave();
    })
    .catch((e: Error) => {
      ui.saveState = 'error';
      ui.saveError = e.message;
    })
    .finally(() => {
      saving = null;
    });
  await saving;
}

export async function saveCustomCss(css: string) {
  ui.customCss = css;
  refreshCss();
  ui.version++;
  await api.saveCss(ui.deckId, css);
}

// ---------------------------------------------------------------- utilitaires

export function run(fn: (d: Document) => void, mergeKey?: string) {
  return editor().exec(fn, mergeKey);
}

export function currentSlide(): Element | null {
  return _editor ? findSlide(_editor.doc, ui.slideId) : null;
}

export function toast(msg: string) {
  ui.toast = msg;
  setTimeout(() => {
    if (ui.toast === msg) ui.toast = '';
  }, 2500);
}

export function slideLocked(): boolean {
  const s = currentSlide();
  return !!s && isLocked(s);
}

// ---------------------------------------------------------------- slides

export function gotoSlide(id: string) {
  if (ui.editingId) ui.editingId = null;
  ui.slideId = id;
  ui.selection = [];
}

export function navigate(dir: 'left' | 'right' | 'up' | 'down') {
  const grid = getGrid(doc());
  const pos = slidePosition(doc(), ui.slideId);
  if (!pos) return;
  let { h, v } = pos;
  if (dir === 'left') (h = Math.max(0, h - 1)), (v = 0);
  if (dir === 'right') (h = Math.min(grid.length - 1, h + 1)), (v = 0);
  if (dir === 'up') v = Math.max(0, v - 1);
  if (dir === 'down') v = Math.min(grid[h].length - 1, v + 1);
  gotoSlide(slideId(grid[h][v]));
}

export function openLayoutPicker(dir: 'h' | 'v') {
  ui.layoutDir = dir;
  ui.dialog = 'layout';
}

export function addSlide(dir: 'h' | 'v', layoutId = 'blank') {
  const layout = LAYOUTS.find((l) => l.id === layoutId) || LAYOUTS[0];
  let newId = '';
  run((d) => {
    const s = layout.build(d);
    newId = slideId(s);
    insertSlide(d, ui.slideId, s, dir);
  });
  gotoSlide(newId);
}

export function deleteCurrentSlide() {
  let next: string | null = null;
  run((d) => {
    next = removeSlide(d, ui.slideId);
  });
  if (next) gotoSlide(next);
}

export function deleteSlideById(id: string) {
  let next: string | null = null;
  run((d) => {
    next = removeSlide(d, id);
  });
  if (id === ui.slideId && next) gotoSlide(next);
}

export function duplicateSlideById(id: string) {
  let n: string | null = null;
  run((d) => {
    n = duplicateSlide(d, id);
  });
  if (n) gotoSlide(n);
}

export function toggleSlideHidden(id = ui.slideId) {
  run((d) => {
    const s = findSlide(d, id);
    if (s) setSlideSettings(s, { hidden: !getSlideSettings(s).hidden });
  });
}

export function toggleSlideClip() {
  run((d) => {
    const s = findSlide(d, ui.slideId);
    if (s) setSlideSettings(s, { clip: !getSlideSettings(s).clip });
  });
}

// ---------------------------------------------------------------- blocs

export function select(ids: string[]) {
  ui.selection = ids;
}

export function selectAll() {
  const s = currentSlide();
  if (s) ui.selection = getBlocks(s).filter((b) => !isLocked(b)).map(blockId);
}

function placeCentered(w: number, h: number) {
  const { width, height } = getConfig(doc());
  return { x: Math.round((width - w) / 2), y: Math.round((height - h) / 2), w, h };
}

export function insertBlock(type: BlockType | 'title', opts: { shape?: ShapeKind } = {}) {
  if (slideLocked()) return toast('Cette slide est verrouillée.');
  let id = '';
  run((d) => {
    const s = findSlide(d, ui.slideId);
    if (!s) return;
    let b: Element;
    if (type === 'title') b = createTextBlock(d, placeCentered(700, 110), '<h1>Titre</h1>');
    else if (type === 'text') b = createTextBlock(d, placeCentered(500, 60), '<p>Texte</p>');
    else if (type === 'shape') b = createShapeBlock(d, placeCentered(200, 200), opts.shape || 'rect', '#2a76dd');
    else if (type === 'code')
      b = createCodeBlock(d, placeCentered(640, 240), 'function bonjour(nom) {\n  return `Bonjour ${nom}`;\n}', 'javascript');
    else return;
    insertAtTop(s, b);
    id = blockId(b);
  });
  if (id) ui.selection = [id];
  return id;
}

function insertAtTop(section: Element, b: Element) {
  const blocks = getBlocks(section);
  const last = blocks[blocks.length - 1];
  section.insertBefore(b, last ? last.nextSibling : section.firstChild);
}

function imageSize(file: File): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ w: img.naturalWidth || 400, h: img.naturalHeight || 300 });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => resolve({ w: 400, h: 300 });
    img.src = url;
  });
}

export async function uploadFile(file: File): Promise<string> {
  return api.uploadMedia(ui.deckId, file);
}

/** Importe une image et l'ajoute à la slide, centrée sur `at` si fourni. */
export async function insertImage(file: File, at?: { x: number; y: number }) {
  if (slideLocked()) return toast('Cette slide est verrouillée.');
  try {
    const [src, size] = await Promise.all([uploadFile(file), imageSize(file)]);
    const { width, height } = getConfig(doc());
    const k = Math.min(1, (width * 0.6) / size.w, (height * 0.6) / size.h);
    const w = Math.round(size.w * k);
    const h = Math.round(size.h * k);
    const x = at ? at.x - w / 2 : (width - w) / 2;
    const y = at ? at.y - h / 2 : (height - h) / 2;
    let id = '';
    run((d) => {
      const s = findSlide(d, ui.slideId);
      if (!s) return;
      const b = createImageBlock(d, { x: Math.round(x), y: Math.round(y), w, h }, src);
      insertAtTop(s, b);
      id = blockId(b);
    });
    if (id) ui.selection = [id];
  } catch (e) {
    toast(`Import impossible : ${(e as Error).message}`);
  }
}

export function deleteSelection() {
  const ids = ui.selection;
  if (!ids.length) return;
  run((d) => deleteBlocks(d, ids));
  ui.selection = [];
}

export function duplicateSelection() {
  if (!ui.selection.length) return duplicateSlideById(ui.slideId);
  let ids: string[] = [];
  run((d) => {
    ids = duplicateBlocks(d, ui.selection);
  });
  ui.selection = ids;
}

export function nudge(dx: number, dy: number) {
  const ids = ui.selection;
  run((d) => {
    for (const b of blocksByIds(d, ids)) {
      if (isLocked(b)) continue;
      const f = getFrame(b);
      setFrame(b, { x: f.x + dx, y: f.y + dy });
    }
  }, 'nudge');
}

export function align(mode: AlignMode) {
  const ids = ui.selection;
  run((d) => alignBlocks(d, ids, mode));
}

export function distribute(axis: 'h' | 'v') {
  const ids = ui.selection;
  run((d) => distributeBlocks(d, ids, axis));
}

export function reorder(how: 'front' | 'back' | 'forward' | 'backward') {
  const ids = ui.selection;
  run((d) => reorderBlocks(d, ids, how));
}

export function groupSelection() {
  let g: string | null = null;
  const ids = ui.selection;
  run((d) => {
    g = groupBlocks(d, ids);
  });
  if (g) ui.selection = [g];
}

export function ungroupSelection() {
  const ids = ui.selection;
  let out: string[] = [];
  run((d) => {
    for (const id of ids) out.push(...ungroup(d, id));
  });
  if (out.length) ui.selection = out;
}

export function toggleLockSelection() {
  const ids = ui.selection;
  run((d) => {
    const blocks = blocksByIds(d, ids);
    const lock = !blocks.every(isLocked);
    blocks.forEach((b) => setLocked(b, lock));
  });
}

export function selectionTypes(): BlockType[] {
  return blocksByIds(doc(), ui.selection).map(blockType);
}

// ---------------------------------------------------------------- fragments

export function toggleFragment(id: string) {
  run((d) => {
    const b = findBlock(d, id);
    const s = b && parentSlide(b);
    if (!b || !s) return;
    if (getFragment(b)) setFragment(b, null);
    else {
      const max = slideFragments(s).reduce((m, x) => Math.max(m, getFragment(x)?.index ?? 0), 0);
      setFragment(b, { style: 'fade-in', index: max + 1 });
    }
    renumberFragments(s);
  });
}

export function setFragmentMode(on: boolean) {
  ui.fragmentMode = on;
  if (on) {
    ui.selection = [];
    ui.panel = 'fragments';
  } else if (ui.panel === 'fragments') ui.panel = null;
}

export function clearFragments() {
  run((d) => {
    const s = findSlide(d, ui.slideId);
    s?.querySelectorAll('.sl-block.fragment').forEach((b) => setFragment(b, null));
  });
}

// ---------------------------------------------------------------- presse-papier

let clipboard: { kind: 'blocks' | 'slide'; html: string[] } | null = null;

export function copySelection(cut = false): string {
  const d = doc();
  if (ui.selection.length) {
    const blocks = blocksByIds(d, ui.selection);
    clipboard = { kind: 'blocks', html: blocks.map((b) => serializeElement(b)) };
    if (cut) deleteSelection();
    return blocks.map((b) => (b.textContent || '').trim()).join('\n');
  }
  const s = currentSlide();
  if (s) {
    clipboard = { kind: 'slide', html: [serializeElement(s)] };
    if (cut) deleteCurrentSlide();
  }
  return '';
}

export function hasClipboard() {
  return !!clipboard;
}

export function pasteClipboard() {
  if (!clipboard) return false;
  const clip = clipboard;
  const tpl = (html: string) => {
    const t = document.createElement('template');
    t.innerHTML = html;
    return t.content.firstElementChild;
  };
  if (clip.kind === 'blocks') {
    if (slideLocked()) {
      toast('Cette slide est verrouillée.');
      return true;
    }
    let ids: string[] = [];
    run((d) => {
      const s = findSlide(d, ui.slideId);
      if (!s) return;
      for (const html of clip.html) {
        const el = tpl(html);
        if (!el) continue;
        const b = cloneWithNewIds(d.importNode(el, true) as Element);
        const f = getFrame(b);
        setFrame(b, { x: f.x + 20, y: f.y + 20 });
        insertAtTop(s, b);
        ids.push(blockId(b));
      }
    });
    ui.selection = ids;
    // Les collages suivants se décalent encore.
    clipboard = { kind: 'blocks', html: ids.map((id) => serializeElement(findBlock(doc(), id)!)) };
  } else {
    const t = document.createElement('template');
    t.innerHTML = clip.html[0];
    const el = t.content.querySelector('section');
    if (!el) return false;
    let id = '';
    run((d) => {
      const s = cloneWithNewIds(d.importNode(el, true) as Element);
      id = slideId(s);
      insertSlide(d, ui.slideId, s, 'h');
    });
    if (id) gotoSlide(id);
  }
  return true;
}

// ---------------------------------------------------------------- présenter

export async function present() {
  await saveNow();
  const pos = slidePosition(doc(), ui.slideId) || { h: 0, v: 0 };
  window.open(`/decks/${ui.deckId}/index.html#/${pos.h}/${pos.v}`, '_blank');
}

export async function exportPdf(o: { slideNumbers: boolean; notes: boolean; fragments: boolean }) {
  await saveNow();
  const q = new URLSearchParams();
  q.set('print-pdf', '');
  q.set('autoprint', '');
  q.set('slideNumber', String(o.slideNumbers));
  q.set('showNotes', o.notes ? 'separate-page' : 'false');
  q.set('pdfSeparateFragments', String(o.fragments));
  window.open(`/decks/${ui.deckId}/index.html?${q.toString().replace(/=&/g, '&')}`, '_blank');
}
