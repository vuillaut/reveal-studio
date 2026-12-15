// Sérialisation déterministe du deck (SPEC §12.6).
// Même DOM → même texte. Une ligne de départ par élément structurel, attributs dans un ordre fixe.

const VOID = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr',
]);
const RAW = new Set(['script', 'style']);
const INDENT = '  ';
/** Éléments de type bloc, ou non affichés : un retour à la ligne à côté d'eux ne change pas le rendu. */
const SEPARATE = new Set([
  'address', 'article', 'aside', 'blockquote', 'details', 'dialog', 'dd', 'div', 'dl', 'dt', 'fieldset',
  'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'li',
  'main', 'nav', 'ol', 'p', 'pre', 'section', 'table', 'ul', 'script', 'style', 'template', 'noscript', 'link', 'meta',
]);

function isStructural(el: Element): boolean {
  const t = el.localName;
  if (t === 'html' || t === 'head' || t === 'body' || t === 'section') return true;
  if (t === 'div') {
    const c = el.classList;
    if (c.contains('reveal') || c.contains('slides')) return true;
    if (c.contains('sl-block') && el.getAttribute('data-block-type') === 'group') return true;
  }
  return false;
}

function attrRank(name: string): number {
  if (name === 'id') return 0;
  if (name === 'class') return 1;
  if (name === 'style') return 3;
  return 2;
}

function escAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/ /g, '&nbsp;');
}

function escText(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;');
}

const BOOLEAN = new Set([
  'hidden', 'controls', 'autoplay', 'loop', 'muted', 'playsinline', 'disabled', 'checked', 'selected',
  'readonly', 'required', 'multiple', 'open', 'defer', 'async', 'allowfullscreen', 'contenteditable',
]);

/** Attribut vide écrit sans valeur : seulement pour les booléens et les data-*. */
function bareOk(name: string): boolean {
  return name.startsWith('data-') || BOOLEAN.has(name);
}

function openTag(el: Element): string {
  const attrs = [...el.attributes]
    .map((a) => [a.name, a.value] as const)
    .sort((a, b) => attrRank(a[0]) - attrRank(b[0]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const s = attrs.map(([n, v]) => (v === '' && bareOk(n) ? ` ${n}` : ` ${n}="${escAttr(v)}"`)).join('');
  return `<${el.localName}${s}>`;
}

function inline(node: Node): string {
  switch (node.nodeType) {
    case 3: {
      const p = node.parentNode as Element | null;
      if (p && RAW.has(p.localName)) return node.nodeValue || '';
      return escText(node.nodeValue || '');
    }
    case 8:
      return `<!--${node.nodeValue}-->`;
    case 1: {
      const el = node as Element;
      const open = openTag(el);
      if (VOID.has(el.localName) && el.namespaceURI === 'http://www.w3.org/1999/xhtml') return open;
      const kids = el.localName === 'template' ? (el as HTMLTemplateElement).content.childNodes : el.childNodes;
      let inner = '';
      kids.forEach((k) => (inner += inline(k)));
      return `${open}${inner}</${el.localName}>`;
    }
    default:
      return '';
  }
}

/**
 * Deux enfants se touchent sans espace entre eux (`<span>A</span><span>B</span>`, `A<em>B</em>`) :
 * les mettre sur des lignes séparées ajouterait un espace visible.
 */
function touches(el: Element): boolean {
  // \u0001 : élément de type bloc (ou non affiché), un espace à côté ne se voit pas. \u0000 : le reste.
  const seq = [...el.childNodes]
    .map((n) => (n.nodeType === 3 ? n.nodeValue || '' : n.nodeType === 1 && SEPARATE.has((n as Element).localName) ? '\u0001' : '\u0000'))
    .join('');
  return /\u0000(?=[^\s\u0001])|[^\s\u0001](?=\u0000)/.test(seq);
}

function block(el: Element, depth: number, out: string[]) {
  const pad = INDENT.repeat(depth);
  if (touches(el)) {
    // Contenu écrit tel quel, sur une ligne, pour ne pas changer le rendu.
    out.push(pad + inline(el));
    return;
  }
  out.push(pad + openTag(el));
  el.childNodes.forEach((child) => {
    if (child.nodeType === 3) {
      const t = (child.nodeValue || '').trim();
      if (t) out.push(pad + INDENT + escText(t));
    } else if (child.nodeType === 8) {
      out.push(pad + INDENT + `<!--${child.nodeValue}-->`);
    } else if (child.nodeType === 1) {
      const c = child as Element;
      if (isStructural(c)) block(c, depth + 1, out);
      else out.push(pad + INDENT + inline(c));
    }
  });
  out.push(`${pad}</${el.localName}>`);
}

export function serialize(doc: Document): string {
  const out: string[] = ['<!doctype html>'];
  doc.childNodes.forEach((n) => {
    if (n.nodeType === 8) out.push(`<!--${n.nodeValue}-->`);
  });
  const html = doc.documentElement;
  // html, head et body sans indentation supplémentaire pour garder les lignes courtes.
  out.push(openTag(html));
  for (const part of [doc.head, doc.body]) {
    if (!part) continue;
    out.push(openTag(part));
    part.childNodes.forEach((child) => {
      if (child.nodeType === 3) {
        const t = (child.nodeValue || '').trim();
        if (t) out.push(escText(t));
      } else if (child.nodeType === 8) {
        out.push(`<!--${child.nodeValue}-->`);
      } else if (child.nodeType === 1) {
        const c = child as Element;
        if (isStructural(c)) block(c, 0, out);
        else out.push(inline(c));
      }
    });
    out.push(`</${part.localName}>`);
  }
  out.push('</html>');
  return out.join('\n') + '\n';
}

/** Sérialise un élément seul (pour le presse-papier et les modèles de slides). */
export function serializeElement(el: Element): string {
  if (!isStructural(el)) return inline(el);
  const out: string[] = [];
  block(el, 0, out);
  return out.join('\n');
}

export function parseHtml(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}
