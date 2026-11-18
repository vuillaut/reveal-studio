<script lang="ts">
  import {
    blockType,
    CODE_LANGUAGES,
    FRAGMENT_STYLES,
    getBlockName,
    getCode,
    getContentStyle,
    getFragment,
    getFrame,
    getImage,
    getShape,
    isLocked,
    setBlockName,
    setCode,
    setContentStyle,
    setFragment,
    setFrame,
    setImage,
    setShape,
    SHAPES,
    parentSlide,
    renumberFragments,
    slideFragments,
    type ShapeKind,
  } from '../../core/deck';
  import { blocksByIds, resizeGroup } from '../../core/ops';
  import {
    align,
    deleteSelection,
    distribute,
    doc,
    duplicateSelection,
    groupSelection,
    reorder,
    run,
    toggleLockSelection,
    ui,
    ungroupSelection,
    uploadFile,
  } from '../state.svelte';
  import { checked, num, toHex, val } from './fields';
  import Icon from './Icon.svelte';

  const TYPE_LABEL: Record<string, string> = {
    text: 'Texte',
    image: 'Image',
    shape: 'Forme',
    code: 'Code',
    group: 'Groupe',
    html: 'HTML',
  };

  const info = $derived.by(() => {
    ui.version;
    const blocks = blocksByIds(doc(), ui.selection);
    const first = blocks[0];
    const types = [...new Set(blocks.map(blockType))];
    return {
      count: blocks.length,
      type: types.length === 1 ? types[0] : null,
      frame: first ? getFrame(first) : null,
      locked: blocks.length > 0 && blocks.every(isLocked),
      name: first ? getBlockName(first) : '',
      fragment: first ? getFragment(first) : null,
      style: (p: string) => (first ? getContentStyle(first, p) : ''),
      image: first && blockType(first) === 'image' ? getImage(first) : null,
      shape: first && blockType(first) === 'shape' ? getShape(first) : null,
      code: first && blockType(first) === 'code' ? getCode(first) : null,
    };
  });

  const ids = () => ui.selection;
  function each(key: string, fn: (b: Element) => void) {
    const list = ids();
    run((d) => blocksByIds(d, list).forEach(fn), `${key}:${list.join(',')}`);
  }

  function frame(k: 'x' | 'y' | 'w' | 'h' | 'rotation', e: Event) {
    const v = num(e);
    if (!Number.isFinite(v)) return;
    each(`frame-${k}`, (b) => {
      if (blockType(b) === 'group' && (k === 'w' || k === 'h')) resizeGroup(b, { ...getFrame(b), [k]: v });
      else setFrame(b, { [k]: v });
    });
  }

  function style(prop: string, value: string | null) {
    each(`style-${prop}`, (b) => setContentStyle(b, prop, value));
  }

  function fragmentOn(on: boolean) {
    run((d) => {
      const blocks = blocksByIds(d, ids());
      for (const b of blocks) {
        if (!on) setFragment(b, null);
        else if (!getFragment(b)) {
          const s = parentSlide(b)!;
          const max = slideFragments(s).reduce((m, x) => Math.max(m, getFragment(x)?.index ?? 0), 0);
          setFragment(b, { style: 'fade-in', index: max + 1 });
        }
      }
      const s = blocks[0] && parentSlide(blocks[0]);
      if (s) renumberFragments(s);
    });
  }

  async function replaceImage(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    const src = await uploadFile(f);
    each('image-src', (b) => setImage(b, { src }));
  }

  const isText = $derived(info.type === 'text' || info.type === 'html');
  const hasContent = $derived(info.type !== 'group' && info.type !== null);
  const SHAPE_LABELS: Record<ShapeKind, string> = {
    rect: 'Rectangle',
    ellipse: 'Ellipse',
    triangle: 'Triangle',
    diamond: 'Losange',
    arrow: 'Flèche',
    star: 'Étoile',
  };
  let imageInput: HTMLInputElement | undefined = $state();
</script>

<div class="head">
  <strong>{info.count > 1 ? `${info.count} blocs` : TYPE_LABEL[info.type || 'html']}</strong>
  <div class="row">
    <button class="icon" title="Dupliquer (⌘D)" onclick={duplicateSelection}><Icon name="copy" size={16} /></button>
    <button class="icon" title={info.locked ? 'Déverrouiller (⌘L)' : 'Verrouiller (⌘L)'} aria-pressed={info.locked} onclick={toggleLockSelection}>
      <Icon name={info.locked ? 'lock' : 'unlock'} size={16} />
    </button>
    <button class="icon danger" title="Supprimer (Suppr)" onclick={deleteSelection}><Icon name="trash" size={16} /></button>
  </div>
</div>

{#if info.count === 1 && info.frame}
  <div class="section-title">Position</div>
  <div class="xy">
    <label>X <input type="number" value={info.frame.x} oninput={(e) => frame('x', e)} /></label>
    <label>Y <input type="number" value={info.frame.y} oninput={(e) => frame('y', e)} /></label>
    <label>L <input type="number" min="1" value={info.frame.w} oninput={(e) => frame('w', e)} /></label>
    <label>H <input type="number" min="1" value={info.frame.h} oninput={(e) => frame('h', e)} /></label>
    <label>↻ <input type="number" value={info.frame.rotation} oninput={(e) => frame('rotation', e)} /></label>
  </div>
{/if}

<div class="section-title">Disposition</div>
<div class="row tight">
  <button class="icon" title="Aligner à gauche" onclick={() => align('left')}><Icon name="alignLeft" size={16} /></button>
  <button class="icon" title="Centrer horizontalement" onclick={() => align('hcenter')}><Icon name="alignHCenter" size={16} /></button>
  <button class="icon" title="Aligner à droite" onclick={() => align('right')}><Icon name="alignRight" size={16} /></button>
  <button class="icon" title="Aligner en haut" onclick={() => align('top')}><Icon name="alignTop" size={16} /></button>
  <button class="icon" title="Centrer verticalement" onclick={() => align('vcenter')}><Icon name="alignVCenter" size={16} /></button>
  <button class="icon" title="Aligner en bas" onclick={() => align('bottom')}><Icon name="alignBottom" size={16} /></button>
</div>
<div class="row tight">
  <button class="icon" title="Premier plan (⌘⇧])" onclick={() => reorder('front')}><Icon name="front" size={16} /></button>
  <button class="icon" title="Avancer (⌘])" onclick={() => reorder('forward')}><Icon name="up" size={16} /></button>
  <button class="icon" title="Reculer (⌘[)" onclick={() => reorder('backward')}><Icon name="down" size={16} /></button>
  <button class="icon" title="Arrière-plan (⌘⇧[)" onclick={() => reorder('back')}><Icon name="back" size={16} /></button>
  {#if info.count >= 3}
    <button class="icon" title="Répartir horizontalement" onclick={() => distribute('h')}><Icon name="distH" size={16} /></button>
    <button class="icon" title="Répartir verticalement" onclick={() => distribute('v')}><Icon name="distV" size={16} /></button>
  {/if}
</div>
<div class="row tight">
  {#if info.count > 1}
    <button class="outline" onclick={groupSelection}><Icon name="group" size={14} /> Grouper</button>
  {/if}
  {#if info.type === 'group'}
    <button class="outline" onclick={ungroupSelection}><Icon name="ungroup" size={14} /> Dégrouper</button>
  {/if}
</div>

{#if isText}
  <div class="section-title">Texte</div>
  <div class="field">
    <label for="fs">Taille (px)</label>
    <input id="fs" type="number" min="6" placeholder="28" value={parseFloat(info.style('font-size')) || ''} oninput={(e) => style('font-size', val(e) ? `${val(e)}px` : null)} />
  </div>
  <div class="field">
    <label for="lh">Interligne</label>
    <input id="lh" type="number" step="0.05" min="0.5" placeholder="1.35" value={info.style('line-height')} oninput={(e) => style('line-height', val(e) || null)} />
  </div>
  <div class="field">
    <label for="tc">Couleur</label>
    <div class="row">
      <input id="tc" type="color" value={toHex(info.style('color'), '#333333')} oninput={(e) => style('color', val(e))} />
      {#if info.style('color')}<button class="outline" onclick={() => style('color', null)}>Thème</button>{/if}
    </div>
  </div>
  <div class="field">
    <span class="lbl">Alignement</span>
    <div class="row tight">
      {#each [['left', 'tAlignLeft'], ['center', 'tAlignCenter'], ['right', 'tAlignRight']] as [a, icon]}
        <button class="icon" aria-pressed={info.style('text-align') === a} onclick={() => style('text-align', info.style('text-align') === a ? null : a)}>
          <Icon name={icon} size={16} />
        </button>
      {/each}
    </div>
  </div>
{/if}

{#if info.image}
  <div class="section-title">Image</div>
  <div class="field">
    <label for="fit">Ajustement</label>
    <select id="fit" value={info.image.fit} onchange={(e) => each('fit', (b) => setImage(b, { fit: val(e) }))}>
      <option value="contain">Contenir</option>
      <option value="cover">Couvrir</option>
      <option value="fill">Étirer</option>
    </select>
  </div>
  <button class="outline" onclick={() => imageInput?.click()}>Remplacer l'image…</button>
  <input bind:this={imageInput} type="file" accept="image/*" hidden onchange={replaceImage} />
{/if}

{#if info.shape}
  <div class="section-title">Forme</div>
  <div class="field">
    <label for="sk">Forme</label>
    <select id="sk" value={info.shape.kind} onchange={(e) => each('shape-kind', (b) => setShape(b, { kind: val(e) as ShapeKind }))}>
      {#each SHAPES as s}<option value={s}>{SHAPE_LABELS[s]}</option>{/each}
    </select>
  </div>
  <div class="field">
    <label for="sf">Remplissage</label>
    <input id="sf" type="color" value={toHex(info.shape.fill)} oninput={(e) => each('shape-fill', (b) => setShape(b, { fill: val(e) }))} />
  </div>
  <div class="field">
    <label for="ss">Contour</label>
    <div class="row">
      <input id="ss" type="color" value={toHex(info.shape.stroke)} oninput={(e) => each('shape-stroke', (b) => setShape(b, { stroke: val(e), strokeWidth: getShape(b).strokeWidth || 2 }))} />
      <input type="number" min="0" max="40" title="Épaisseur" value={info.shape.strokeWidth} oninput={(e) => each('shape-sw', (b) => setShape(b, { strokeWidth: num(e) || 0, stroke: getShape(b).stroke === 'none' ? '#000000' : getShape(b).stroke }))} />
    </div>
  </div>
{/if}

{#if info.code}
  <div class="section-title">Code</div>
  <div class="field">
    <label for="lang">Langage</label>
    <select id="lang" value={info.code.language} onchange={(e) => each('code-lang', (b) => setCode(b, { language: val(e) }))}>
      {#if !CODE_LANGUAGES.includes(info.code.language)}<option value={info.code.language}>{info.code.language}</option>{/if}
      {#each CODE_LANGUAGES as l}<option value={l}>{l}</option>{/each}
    </select>
  </div>
  <div class="field">
    <label for="cfs">Taille (px)</label>
    <input id="cfs" type="number" min="6" placeholder="20" value={parseFloat(info.style('font-size')) || ''} oninput={(e) => style('font-size', val(e) ? `${val(e)}px` : null)} />
  </div>
  <div class="field">
    <label for="ln">Numéros</label>
    <input id="ln" type="checkbox" checked={info.code.lineNumbers} onchange={(e) => each('code-ln', (b) => setCode(b, { lineNumbers: checked(e), highlight: checked(e) ? getCode(b).highlight : '' }))} />
  </div>
  <div class="field">
    <label for="hl">Surligner</label>
    <input id="hl" placeholder="ex. 1,3-5 ou 1|2-3" value={info.code.highlight} oninput={(e) => each('code-hl', (b) => setCode(b, { highlight: val(e) }))} />
  </div>
  <textarea
    class="code"
    spellcheck="false"
    rows="10"
    value={info.code.code}
    oninput={(e) => each('code-text', (b) => setCode(b, { code: (e.currentTarget as HTMLTextAreaElement).value }))}
    onkeydown={(e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const t = e.currentTarget as HTMLTextAreaElement;
        t.setRangeText('  ', t.selectionStart, t.selectionEnd, 'end');
        t.dispatchEvent(new Event('input'));
      }
    }}
  ></textarea>
{/if}

{#if hasContent}
  <div class="section-title">Style</div>
  <div class="field">
    <label for="bg">Fond</label>
    <div class="row">
      <input id="bg" type="color" value={toHex(info.style('background-color'), '#ffffff')} oninput={(e) => style('background-color', val(e))} />
      {#if info.style('background-color')}<button class="outline" onclick={() => style('background-color', null)}>Aucun</button>{/if}
    </div>
  </div>
  <div class="field">
    <label for="op">Opacité</label>
    <input id="op" type="range" min="0" max="100" value={Math.round((parseFloat(info.style('opacity')) || 1) * 100)} oninput={(e) => style('opacity', num(e) >= 100 ? null : String(num(e) / 100))} />
  </div>
  <div class="field">
    <label for="bw">Bordure</label>
    <div class="row">
      <input id="bw" type="number" min="0" max="50" value={parseFloat(info.style('border-width')) || 0} oninput={(e) => {
        const w = num(e) || 0;
        each('border', (b) => {
          setContentStyle(b, 'border-width', w ? `${w}px` : null);
          setContentStyle(b, 'border-style', w ? getContentStyle(b, 'border-style') || 'solid' : null);
          setContentStyle(b, 'border-color', w ? getContentStyle(b, 'border-color') || '#000000' : null);
        });
      }} />
      <input type="color" title="Couleur de bordure" value={toHex(info.style('border-color'))} oninput={(e) => style('border-color', val(e))} />
      <select title="Style de bordure" value={info.style('border-style') || 'solid'} onchange={(e) => style('border-style', val(e))}>
        <option value="solid">Plein</option>
        <option value="dashed">Tirets</option>
        <option value="dotted">Points</option>
      </select>
    </div>
  </div>
  <div class="field">
    <label for="br">Arrondi</label>
    <input id="br" type="number" min="0" value={parseFloat(info.style('border-radius')) || 0} oninput={(e) => style('border-radius', num(e) ? `${num(e)}px` : null)} />
  </div>
  <div class="field">
    <label for="pd">Marge int.</label>
    <input id="pd" type="number" min="0" value={parseFloat(info.style('padding')) || 0} oninput={(e) => style('padding', num(e) ? `${num(e)}px` : null)} />
  </div>
{/if}

<div class="section-title">Animation</div>
<div class="field">
  <label for="fr">Fragment</label>
  <input id="fr" type="checkbox" checked={!!info.fragment} onchange={(e) => fragmentOn(checked(e))} />
</div>
{#if info.fragment}
  <div class="field">
    <label for="frs">Effet</label>
    <select id="frs" value={info.fragment.style} onchange={(e) => each('frag-style', (b) => setFragment(b, { style: val(e), index: getFragment(b)?.index ?? null }))}>
      {#each FRAGMENT_STYLES as s}<option value={s}>{s}</option>{/each}
    </select>
  </div>
  {#if info.count === 1}
    <div class="field">
      <label for="fri">Étape</label>
      <input id="fri" type="number" min="1" value={info.fragment.index ?? ''} oninput={(e) => each('frag-idx', (b) => setFragment(b, { style: getFragment(b)!.style, index: num(e) || null }))} />
    </div>
  {/if}
{/if}

{#if info.count === 1}
  <div class="section-title">Calque</div>
  <div class="field">
    <label for="nm">Nom</label>
    <input id="nm" placeholder="(automatique)" value={info.name} oninput={(e) => each('name', (b) => setBlockName(b, val(e)))} />
  </div>
{/if}

<style>
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 4px;
  }
  .xy {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .xy label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
  }
  .tight {
    gap: 2px;
    flex-wrap: wrap;
    margin-bottom: 4px;
  }
  .lbl {
    font-size: 12px;
    color: var(--muted);
  }
  textarea.code {
    width: 100%;
    font: 12px/1.45 ui-monospace, Menlo, monospace;
    resize: vertical;
    margin-top: 6px;
    white-space: pre;
  }
  .field .row input[type='number'] {
    width: 52px;
  }
  .field .row select {
    min-width: 0;
    flex: 1;
  }
  .field .row {
    min-width: 0;
  }
</style>
