// Import Markdown (SPEC §10.1) : `---` sépare les slides horizontales, `--` les verticales, `Note:` les notes.

import { marked, type Token, type Tokens } from 'marked';
import { getConfig, setNotes } from './deck';
import { createCodeBlock, createTextBlock, newSlide } from './ops';

export function splitMarkdown(md: string): { body: string; notes: string }[][] {
  const text = md.replace(/\r\n/g, '\n');
  return text.split(/^---[ \t]*$/m).map((col) =>
    col.split(/^--[ \t]*$/m).map((slide) => {
      const m = /^Notes?:/im.exec(slide);
      return m
        ? { body: slide.slice(0, m.index).trim(), notes: slide.slice(m.index + m[0].length).trim() }
        : { body: slide.trim(), notes: '' };
    }),
  ).filter((col) => col.some((s) => s.body || s.notes));
}

/** Construit une slide à partir d'un morceau de Markdown, avec une mise en page simple de haut en bas. */
export function markdownToSlide(doc: Document, md: string, notes: string): Element {
  const { width: W, height: H } = getConfig(doc);
  const M = Math.round(W * 0.07);
  const s = newSlide(doc);
  const tokens = marked.lexer(md);
  let y = 50;
  let pending: Token[] = [];
  const parts: { kind: 'title' | 'text' | 'code'; html?: string; code?: string; lang?: string; lines: number }[] = [];
  const flushText = () => {
    const toks = pending.filter((t) => t.type !== 'space');
    if (toks.length) {
      const html = marked.parser(toks as Token[] & { links: Record<string, never> });
      const lines = toks.reduce((n, t) => n + Math.max(1, ((t as Tokens.Generic).raw || '').split('\n').filter(Boolean).length), 0);
      parts.push({ kind: 'text', html, lines });
    }
    pending = [];
  };
  let titleDone = false;
  for (const t of tokens) {
    if (!titleDone && t.type === 'heading' && !parts.length && !pending.some((p) => p.type !== 'space')) {
      const h = t as Tokens.Heading;
      parts.push({ kind: 'title', html: marked.parser([h] as Token[] & { links: Record<string, never> }), lines: 1 });
      titleDone = true;
    } else if (t.type === 'code') {
      flushText();
      const c = t as Tokens.Code;
      parts.push({ kind: 'code', code: c.text, lang: c.lang || 'plaintext', lines: c.text.split('\n').length });
    } else pending.push(t);
  }
  flushText();

  const onlyTitle = parts.length === 1 && parts[0].kind === 'title';
  for (const p of parts) {
    if (p.kind === 'title') {
      const h = 100;
      const top = onlyTitle ? H / 2 - h / 2 : y;
      s.appendChild(createTextBlock(doc, { x: M, y: top, w: W - 2 * M, h }, p.html!));
      y = top + h + 20;
    } else if (p.kind === 'text') {
      const h = Math.min(H - y - 30, Math.max(60, p.lines * 42));
      s.appendChild(createTextBlock(doc, { x: M, y, w: W - 2 * M, h }, p.html!));
      y += h + 20;
    } else {
      const h = Math.min(H - y - 30, Math.max(80, p.lines * 28 + 30));
      s.appendChild(createCodeBlock(doc, { x: M, y, w: W - 2 * M, h }, p.code!, p.lang!));
      y += h + 20;
    }
  }
  if (notes) setNotes(s, notes);
  return s;
}

export function markdownToGrid(doc: Document, md: string): Element[][] {
  return splitMarkdown(md).map((col) => col.map((sl) => markdownToSlide(doc, sl.body, sl.notes)));
}
