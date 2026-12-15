// Détenteur du DOM du deck : commandes, annuler/rétablir, notification des changements (SPEC §12.4).

import { ensureBlockStyles } from './deck';
import { normalize, type NormalizeReport } from './normalize';
import { parseHtml, serialize } from './serialize';

type Listener = () => void;

export class Editor {
  doc: Document;
  private past: string[] = [];
  private future: string[] = [];
  private listeners = new Set<Listener>();
  private lastMergeKey: string | null = null;
  private lastMergeAt = 0;
  /** Dernier HTML enregistré sur disque. */
  savedHtml: string;
  report: NormalizeReport;

  constructor(html: string) {
    this.doc = parseHtml(html);
    this.report = normalize(this.doc);
    // Le document normalisé sert de référence : ouvrir puis présenter ou exporter n'écrit rien.
    // Le fichier n'est réécrit (normalisé) qu'à la première vraie modification.
    this.savedHtml = this.html();
  }

  html(): string {
    return serialize(this.doc);
  }

  get dirty(): boolean {
    return this.html() !== this.savedHtml;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  /**
   * Exécute une modification. L'état avant est gardé pour l'annulation.
   * `mergeKey` regroupe les modifications rapprochées (saisie dans un champ) en une seule étape.
   */
  exec(fn: (doc: Document) => void, mergeKey?: string): boolean {
    const before = this.html();
    fn(this.doc);
    if (this.html() === before) return false;
    // Dans la même étape d'annulation que la modification qui l'a rendu nécessaire.
    ensureBlockStyles(this.doc);
    const now = Date.now();
    const merge = mergeKey && mergeKey === this.lastMergeKey && now - this.lastMergeAt < 1500;
    if (!merge) this.past.push(before);
    if (this.past.length > 300) this.past.shift();
    this.future = [];
    this.lastMergeKey = mergeKey || null;
    this.lastMergeAt = now;
    this.emit();
    return true;
  }

  get canUndo() {
    return this.past.length > 0;
  }

  get canRedo() {
    return this.future.length > 0;
  }

  undo() {
    const prev = this.past.pop();
    if (prev === undefined) return;
    this.future.push(this.html());
    this.doc = parseHtml(prev);
    this.lastMergeKey = null;
    this.emit();
  }

  redo() {
    const next = this.future.pop();
    if (next === undefined) return;
    this.past.push(this.html());
    this.doc = parseHtml(next);
    this.lastMergeKey = null;
    this.emit();
  }

  /** Remplace le document par un HTML venu de l'extérieur. Le changement reste annulable. */
  replaceHtml(html: string) {
    this.past.push(this.html());
    this.future = [];
    this.doc = parseHtml(html);
    this.report = normalize(this.doc);
    this.emit();
  }

  markSaved(html: string) {
    this.savedHtml = html;
  }
}
