// Lecture et écriture canoniques des attributs `style`.

export type StyleMap = Map<string, string>;

/** Découpe un attribut style en propriétés, sans couper dans les parenthèses (url(), rgb()…). */
export function parseStyle(s: string | null | undefined): StyleMap {
  const map: StyleMap = new Map();
  if (!s) return map;
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let cur = '';
  for (const ch of s) {
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ';' && depth === 0 && !quote) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);
  for (const p of parts) {
    const i = p.indexOf(':');
    if (i < 0) continue;
    const k = p.slice(0, i).trim().toLowerCase();
    const v = p.slice(i + 1).trim();
    if (k && v) map.set(k, v);
  }
  return map;
}

const FRAME_ORDER = ['left', 'top', 'width', 'height', 'transform'];

/** Écrit les propriétés dans un ordre fixe : position d'abord, le reste par ordre alphabétique. */
export function formatStyle(map: StyleMap): string {
  const keys = [...map.keys()].sort((a, b) => {
    const ia = FRAME_ORDER.indexOf(a);
    const ib = FRAME_ORDER.indexOf(b);
    if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    return a < b ? -1 : a > b ? 1 : 0;
  });
  return keys.map((k) => `${k}: ${map.get(k)}`).join('; ');
}

export function setStyleAttr(el: Element, map: StyleMap) {
  const s = formatStyle(map);
  if (s) el.setAttribute('style', s);
  else el.removeAttribute('style');
}

export function getStyleProp(el: Element, prop: string): string | undefined {
  return parseStyle(el.getAttribute('style')).get(prop);
}

export function setStyleProp(el: Element, prop: string, value: string | null | undefined) {
  const map = parseStyle(el.getAttribute('style'));
  if (value === null || value === undefined || value === '') map.delete(prop);
  else map.set(prop, value);
  setStyleAttr(el, map);
}

export function px(v: string | undefined, fallback = 0): number {
  if (!v) return fallback;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
}
