import { describe, expect, it } from 'vitest';
import {
  allSlides,
  DEFAULT_CONFIG,
  findBlock,
  getBlocks,
  getCode,
  getConfig,
  getFragment,
  getFrame,
  getGrid,
  getNotes,
  getShape,
  getSlideSettings,
  getTheme,
  hasOwnConfig,
  setCode,
  setConfig,
  setFragment,
  setFrame,
  setNotes,
  setShape,
  setSlideSettings,
  setTheme,
  slideId,
} from '../src/core/deck';
import { Editor } from '../src/core/editor';
import { markdownToGrid, splitMarkdown } from '../src/core/markdown';
import { normalize } from '../src/core/normalize';
import {
  alignBlocks,
  createShapeBlock,
  createTextBlock,
  groupBlocks,
  insertSlide,
  moveSlide,
  newSlide,
  removeSlide,
  ungroup,
} from '../src/core/ops';
import { parseHtml, serialize } from '../src/core/serialize';
import { newDeckHtml } from '../src/core/template';

function fresh() {
  const doc = parseHtml(newDeckHtml('Test'));
  normalize(doc);
  return doc;
}

const roundtrip = (doc: Document) => serialize(parseHtml(serialize(doc)));

describe('serialize', () => {
  it('n’ajoute pas d’espace entre des contenus qui se touchent', () => {
    const doc = parseHtml(
      '<div class="reveal"><div class="slides"><section><h2>T</h2><p>p</p><span>A</span><span>B</span></section>' +
        '<section>A<em>B</em></section><section><h2>T</h2>\n<p>p</p></section></div></div>',
    );
    const out = serialize(doc);
    expect(out).toContain('<section><h2>T</h2><p>p</p><span>A</span><span>B</span></section>');
    expect(out).toContain('<section>A<em>B</em></section>');
    // Des blocs séparés par un retour à la ligne restent sur des lignes séparées.
    expect(out).toContain('    <section>\n      <h2>T</h2>\n      <p>p</p>\n    </section>');
    expect(out).toMatch(/<div class="reveal">\n/);
    expect(serialize(parseHtml(out))).toBe(out);
  });

  it('est stable : serialize(parse(f)) = f', () => {
    const html = newDeckHtml('Démo');
    expect(serialize(parseHtml(html))).toBe(html);
  });

  it('range les attributs dans un ordre fixe', () => {
    const doc = parseHtml('<div class="reveal"><div class="slides"><section data-b="1" id="x" class="c" data-a="2"></section></div></div>');
    expect(serialize(doc)).toContain('<section id="x" class="c" data-a="2" data-b="1">');
  });

  it('conserve commentaires, attributs inconnus et texte riche', () => {
    const doc = fresh();
    const s = allSlides(doc)[0];
    s.setAttribute('data-agent', 'ajouté par un agent');
    s.insertBefore(doc.createComment(' note '), s.firstChild);
    const b = createTextBlock(doc, { x: 1, y: 2, w: 3, h: 4 }, '<p>a &lt; b &amp; <em>c</em>&nbsp;d</p>');
    s.appendChild(b);
    const out = roundtrip(doc);
    expect(out).toContain('data-agent="ajouté par un agent"');
    expect(out).toContain('<!-- note -->');
    expect(out).toContain('<p>a &lt; b &amp; <em>c</em>&nbsp;d</p>');
    expect(roundtrip(parseHtml(out))).toBe(out);
  });
});

describe('normalize', () => {
  it('est idempotent', () => {
    const doc = parseHtml(
      '<div class="reveal"><div class="slides"><section><h1>Libre</h1>texte<div class="sl-block"><p>x</p></div></section><section><section></section></section></div></div>',
    );
    normalize(doc);
    const once = serialize(doc);
    normalize(doc);
    expect(serialize(doc)).toBe(once);
  });

  it('laisse le contenu libre en place et complète les blocs', () => {
    const doc = parseHtml('<div class="reveal"><div class="slides"><section><h1>Libre</h1><div class="sl-block" data-block-type="text"><p>x</p></div></section></div></div>');
    normalize(doc);
    const s = allSlides(doc)[0];
    expect(s.firstElementChild?.localName).toBe('h1');
    const blocks = getBlocks(s);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].querySelector('.sl-block-content > p')).not.toBeNull();
    expect(slideId(s)).toMatch(/^s-/);
    expect(blocks.every((b) => b.getAttribute('data-block-id'))).toBe(true);
  });

  it('retire le bloc HTML pleine slide ajouté par les versions précédentes', () => {
    const doc = parseHtml(
      '<head><script type="application/json" id="reveal-config">{"width":1280,"height":720}</script></head>' +
        '<div class="reveal"><div class="slides"><section>' +
        '<div class="sl-block" data-block-id="b-1" data-block-type="html" style="left: 0px; top: 0px; width: 1280px; height: 720px"><div class="sl-block-content"><h2>T</h2><div class="cols">c</div></div></div>' +
        '<aside class="notes">n</aside></section><section>' +
        '<div class="sl-block" data-block-id="b-2" data-block-type="html" style="left: 10px; top: 0px; width: 1280px; height: 720px"><div class="sl-block-content"><p>gardé</p></div></div>' +
        '</section></div></div>',
    );
    const rep = normalize(doc);
    const [s1, s2] = allSlides(doc);
    expect([...s1.children].map((c) => c.localName)).toEqual(['h2', 'div', 'aside']);
    expect(getBlocks(s1)).toHaveLength(0);
    expect(getBlocks(s2)).toHaveLength(1);
    expect(rep.warnings.length).toBe(1);
  });

  it('garde un bloc pleine slide qui n’a pas exactement la forme de l’enveloppe', () => {
    const block = (inner: string) =>
      `<div class="sl-block" data-block-id="b-1" data-block-type="html" style="left: 0px; top: 0px; width: 960px; height: 700px">${inner}</div>`;
    for (const inner of [
      '<div class="sl-block-content custom"><p>a</p></div>',
      '<section class="sl-block-content"><p>a</p></section>',
    ]) {
      const doc = parseHtml(`<div class="reveal"><div class="slides"><section>${block(inner)}</section></div></div>`);
      normalize(doc);
      expect(getBlocks(allSlides(doc)[0])).toHaveLength(1);
    }
  });

  it('garde le texte et les commentaires posés à côté du contenu de l’enveloppe', () => {
    const doc = parseHtml(
      '<div class="reveal"><div class="slides"><section>' +
        '<div class="sl-block" data-block-id="b-1" data-block-type="html" style="left: 0px; top: 0px; width: 960px; height: 700px"><div class="sl-block-content"><p>a</p></div><!-- note -->dehors</div>' +
        '</section></div></div>',
    );
    normalize(doc);
    const s = allSlides(doc)[0];
    expect(getBlocks(s)).toHaveLength(0);
    expect(s.innerHTML).toBe('<p>a</p><!-- note -->dehors');
  });

  it('reste idempotent quand un bloc réparé a la forme de l’enveloppe', () => {
    const doc = parseHtml(
      '<div class="reveal"><div class="slides"><section>' +
        '<div class="sl-block" data-block-type="html" style="left: 0px; top: 0px; width: 960px; height: 700px"><p>a</p></div>' +
        '</section></div></div>',
    );
    normalize(doc);
    const once = serialize(doc);
    normalize(doc);
    expect(serialize(doc)).toBe(once);
  });

  it('génère de nouveaux ids pour les doublons', () => {
    const doc = parseHtml(
      '<div class="reveal"><div class="slides"><section data-slide-id="s-1"></section><section data-slide-id="s-1"></section></div></div>',
    );
    normalize(doc);
    const ids = allSlides(doc).map(slideId);
    expect(new Set(ids).size).toBe(2);
  });

  it('n’ajoute ni config ni thème à un deck écrit à la main', () => {
    const doc = parseHtml(
      '<div class="reveal"><div class="slides"><section><p>a</p></section></div></div>' +
        "<script>Reveal.initialize({\n  width: 1280, height: 720, margin: 0.04,\n  center: false, transition: 'fade',\n  slideNumber: s => 1,\n});</script>",
    );
    normalize(doc);
    expect(doc.getElementById('reveal-config')).toBeNull();
    expect(doc.getElementById('gui-theme')).toBeNull();
    const cfg = getConfig(doc);
    expect([cfg.width, cfg.height, cfg.margin, cfg.center, cfg.transition]).toEqual([1280, 720, 0.04, false, 'fade']);
    expect(cfg.slideNumber).toBe(false);
  });

  it('ne lit que le premier niveau de l’objet passé à Reveal.initialize', () => {
    const doc = parseHtml(
      '<div class="reveal"><div class="slides"><section></section></div></div>' +
        "<script>const other = { width: 400 };\n" +
        "Reveal.initialize({\n  // width: 10,\n  plugins: [{ height: 1 }],\n  keyboard: { transition: 'zoom' },\n  'height': 720, width: 1280, /* margin: 0.5, */\n  label: 'a, b: {c}',\n});</script>",
    );
    const cfg = getConfig(doc);
    expect([cfg.width, cfg.height, cfg.transition, cfg.margin]).toEqual([1280, 720, DEFAULT_CONFIG.transition, 0.04]);
  });

  it('ignore les tailles en pourcentage et prend les valeurs par défaut de reveal.js', () => {
    const doc = parseHtml(
      '<div class="reveal"><div class="slides"><section></section></div></div>' +
        "<script>Reveal.initialize({ width: '100%', height: '100%' });</script>",
    );
    const cfg = getConfig(doc);
    expect([cfg.width, cfg.height, cfg.center]).toEqual([960, 700, true]);
  });

  it('ignore un #reveal-config que le deck ne lit pas', () => {
    const head = '<head><script type="application/json" id="reveal-config">{"width":960,"height":700}</script></head>';
    const body = '<div class="reveal"><div class="slides"><section></section></div></div>';
    const orphan = parseHtml(head + body + '<script>Reveal.initialize({ width: 1280, height: 720 });</script>');
    expect(hasOwnConfig(orphan)).toBe(true);
    expect(getConfig(orphan).width).toBe(1280);
    const reads = parseHtml(
      head + body + "<script>Reveal.initialize(JSON.parse(document.getElementById('reveal-config').textContent));</script>",
    );
    expect(hasOwnConfig(reads)).toBe(false);
    expect(hasOwnConfig(parseHtml(newDeckHtml('x')))).toBe(false);
  });

  it('garde les blocs pleine slide d’un deck reveal-studio', () => {
    const doc = parseHtml(newDeckHtml('x'));
    const { width, height } = getConfig(doc);
    allSlides(doc)[0].innerHTML =
      `<div class="sl-block" data-block-id="b-1" data-block-type="html" style="left: 0px; top: 0px; width: ${width}px; height: ${height}px"><div class="sl-block-content"><p>a</p></div></div>`;
    normalize(doc);
    expect(getBlocks(allSlides(doc)[0])).toHaveLength(1);
  });

  it('crée une slide si le deck n’en a pas', () => {
    const doc = parseHtml('<p>rien</p>');
    normalize(doc);
    expect(getConfig(doc).width).toBe(960);
    expect(allSlides(doc)).toHaveLength(1);
  });
});

describe('accesseurs', () => {
  it('get(set(x)) = x pour le cadre', () => {
    const doc = fresh();
    const b = createTextBlock(doc, { x: 0, y: 0, w: 10, h: 10 }, '');
    const f = { x: 12.5, y: 30, w: 200, h: 80, rotation: 15 };
    setFrame(b, f);
    expect(getFrame(b)).toEqual(f);
    expect(b.getAttribute('style')).toBe('left: 12.5px; top: 30px; width: 200px; height: 80px; transform: rotate(15deg)');
  });

  it('lit un style écrit autrement', () => {
    const doc = parseHtml('<div class="sl-block" style="width:50px;LEFT : 10px ;top:5px;height:20px"></div>');
    const b = doc.querySelector('.sl-block')!;
    expect(getFrame(b)).toEqual({ x: 10, y: 5, w: 50, h: 20, rotation: 0 });
  });

  it('fragments', () => {
    const doc = fresh();
    const b = createTextBlock(doc, { x: 0, y: 0, w: 10, h: 10 }, '');
    setFragment(b, { style: 'fade-up', index: 2 });
    expect(getFragment(b)).toEqual({ style: 'fade-up', index: 2 });
    setFragment(b, null);
    expect(getFragment(b)).toBeNull();
    expect(b.className).toBe('sl-block');
  });

  it('notes', () => {
    const doc = fresh();
    const s = allSlides(doc)[0];
    setNotes(s, 'ligne 1\nligne <2>');
    expect(getNotes(s)).toBe('ligne 1\nligne <2>');
    setNotes(s, '');
    expect(s.querySelector('aside')).toBeNull();
  });

  it('réglages de slide', () => {
    const doc = fresh();
    const s = allSlides(doc)[0];
    setSlideSettings(s, { name: 'Vue d’ensemble', transition: 'zoom', autoSlide: 2.5, hidden: true, backgroundColor: '#123456' });
    const g = getSlideSettings(s);
    expect(g.name).toBe('vue-d-ensemble');
    expect(g.transition).toBe('zoom');
    expect(g.autoSlide).toBe(2.5);
    expect(g.hidden).toBe(true);
    expect(s.getAttribute('data-autoslide')).toBe('2500');
  });

  it('forme et code', () => {
    const doc = fresh();
    const sh = createShapeBlock(doc, { x: 0, y: 0, w: 10, h: 10 }, 'star', '#ff0000');
    setShape(sh, { stroke: '#000000', strokeWidth: 3 });
    expect(getShape(sh)).toEqual({ kind: 'star', fill: '#ff0000', stroke: '#000000', strokeWidth: 3 });
    setShape(sh, { kind: 'ellipse' });
    expect(getShape(sh).kind).toBe('ellipse');
    expect(getShape(sh).fill).toBe('#ff0000');

    const cb = createTextBlock(doc, { x: 0, y: 0, w: 10, h: 10 }, '');
    setCode(cb, { code: 'if (a < b) {}', language: 'javascript', lineNumbers: false, highlight: '1' });
    expect(getCode(cb)).toEqual({ code: 'if (a < b) {}', language: 'javascript', lineNumbers: true, highlight: '1' });
  });

  it('config et thème', () => {
    const doc = fresh();
    setConfig(doc, { transition: 'fade', width: 1280, height: 720 });
    expect(getConfig(doc)).toMatchObject({ transition: 'fade', width: 1280, height: 720, controls: true });
    setTheme(doc, { accent: '#ff0000' });
    expect(getTheme(doc).accent).toBe('#ff0000');
    expect(getTheme(doc).bg).toBe('#ffffff');
  });
});

describe('opérations', () => {
  it('insère, déplace et supprime des slides dans la grille', () => {
    const doc = fresh();
    const first = slideId(allSlides(doc)[0]);
    const a = newSlide(doc);
    const b = newSlide(doc);
    insertSlide(doc, first, a, 'h');
    insertSlide(doc, slideId(a), b, 'v');
    expect(getGrid(doc).map((c) => c.length)).toEqual([1, 2]);
    // la pile garde ses attributs
    const stack = b.parentElement!;
    stack.setAttribute('data-x', '1');
    moveSlide(doc, first, { h: 1, v: 2, newColumn: false });
    expect(getGrid(doc).map((c) => c.map(slideId))).toEqual([[slideId(a), slideId(b), first]]);
    expect(serialize(doc)).toContain('data-x="1"');
    removeSlide(doc, slideId(a));
    removeSlide(doc, slideId(b));
    expect(getGrid(doc).map((c) => c.length)).toEqual([1]);
    // jamais de deck vide
    removeSlide(doc, first);
    expect(allSlides(doc)).toHaveLength(1);
  });

  it('groupe et dégroupe en conservant les positions absolues', () => {
    const doc = fresh();
    const s = allSlides(doc)[0];
    s.textContent = '';
    const a = createTextBlock(doc, { x: 100, y: 100, w: 50, h: 50 }, 'a');
    const b = createTextBlock(doc, { x: 300, y: 200, w: 50, h: 50 }, 'b');
    s.append(a, b);
    const ida = a.getAttribute('data-block-id')!;
    const gid = groupBlocks(doc, [ida, b.getAttribute('data-block-id')!])!;
    expect(getFrame(findBlock(doc, gid)!)).toMatchObject({ x: 100, y: 100, w: 250, h: 150 });
    expect(getFrame(a)).toMatchObject({ x: 0, y: 0 });
    expect(roundtrip(doc)).toBe(serialize(doc));
    ungroup(doc, gid);
    expect(getFrame(a)).toMatchObject({ x: 100, y: 100 });
    expect(getFrame(b)).toMatchObject({ x: 300, y: 200 });
  });

  it('aligne un bloc seul sur la slide', () => {
    const doc = fresh();
    const s = allSlides(doc)[0];
    const a = createTextBlock(doc, { x: 10, y: 10, w: 100, h: 100 }, 'a');
    s.append(a);
    alignBlocks(doc, [a.getAttribute('data-block-id')!], 'hcenter');
    expect(getFrame(a).x).toBe(430);
  });
});

describe('markdown', () => {
  it('découpe slides horizontales, verticales et notes', () => {
    const parts = splitMarkdown('# A\n\n---\n## B\n--\n## C\nNote: dire bonjour');
    expect(parts.map((c) => c.length)).toEqual([1, 2]);
    expect(parts[1][1].notes).toBe('dire bonjour');
  });

  it('crée titre, texte et code', () => {
    const doc = fresh();
    const grid = markdownToGrid(doc, '## Titre\n\n- un\n- deux\n\n```js\nlet a = 1;\n```');
    const blocks = getBlocks(grid[0][0]);
    expect(blocks.map((b) => b.getAttribute('data-block-type'))).toEqual(['text', 'text', 'code']);
    expect(getCode(blocks[2]).language).toBe('js');
  });
});

describe('Editor', () => {
  it('lie gui-blocks.css au premier bloc ajouté dans un deck écrit à la main, et l’annule avec lui', () => {
    const ed = new Editor(
      '<!doctype html><html><head><link rel="stylesheet" href="theme/a.css"><style>p{}</style><title>t</title></head>' +
        '<body><div class="reveal"><div class="slides"><section><h2>T</h2></section></div></div></body></html>',
    );
    const before = ed.html();
    ed.exec((doc) => allSlides(doc)[0].appendChild(createTextBlock(doc, { x: 0, y: 0, w: 10, h: 10 }, '<p>a</p>')));
    const links = [...ed.doc.head.querySelectorAll('link, style')].map((l) => l.getAttribute('href') ?? 'style');
    expect(links).toEqual(['theme/a.css', 'style', 'lib/gui-blocks.css']);
    ed.undo();
    expect(ed.html()).toBe(before);
    // Un deck reveal-studio a déjà gui.css.
    const studio = new Editor(newDeckHtml('x'));
    studio.exec((doc) => allSlides(doc)[0].appendChild(createTextBlock(doc, { x: 0, y: 0, w: 10, h: 10 }, '<p>a</p>')));
    expect(studio.doc.head.querySelector('link[href="lib/gui-blocks.css"]')).toBeNull();
  });

  it('ne crée pas d’étape quand la modification ne change rien, même sans gui-blocks.css', () => {
    const ed = new Editor(
      '<!doctype html><html><head><title>t</title></head><body><div class="reveal"><div class="slides"><section>' +
        '<div class="sl-block" data-block-id="b-1" data-block-type="text" style="left: 0px; top: 0px; width: 10px; height: 10px"><div class="sl-block-content">a</div></div>' +
        '</section></div></div></body></html>',
    );
    const before = ed.html();
    expect(ed.exec(() => {})).toBe(false);
    expect(ed.html()).toBe(before);
    expect(ed.canUndo).toBe(false);
  });

  it('n’est pas à enregistrer juste après l’ouverture, même si la normalisation a changé le fichier', () => {
    const html = '<div class="reveal"><div class="slides"><section><p>a</p></section></div></div>';
    const ed = new Editor(html);
    expect(ed.html()).not.toBe(html);
    expect(ed.dirty).toBe(false);
  });

  it('annule et rétablit', () => {
    const ed = new Editor(newDeckHtml('x'));
    const before = ed.html();
    ed.exec((doc) => setConfig(doc, { loop: true }));
    expect(getConfig(ed.doc).loop).toBe(true);
    ed.undo();
    expect(ed.html()).toBe(before);
    ed.redo();
    expect(getConfig(ed.doc).loop).toBe(true);
  });

  it('regroupe les saisies rapprochées', () => {
    const ed = new Editor(newDeckHtml('x'));
    const before = ed.html();
    ed.exec((doc) => setConfig(doc, { autoSlide: 1 }), 'k');
    ed.exec((doc) => setConfig(doc, { autoSlide: 2 }), 'k');
    ed.undo();
    expect(ed.html()).toBe(before);
  });
});
