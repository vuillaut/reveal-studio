<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import {
    blockType,
    findBlock,
    findSlide,
    getBlocks,
    getConfig,
    getFragment,
    getFrame,
    isLocked,
    setFrame,
    setTextHtml,
    blockId,
    type Frame,
  } from '../../core/deck';
  import { blocksInRect, resizeGroup, unionFrame } from '../../core/ops';
  import { renderSlide, stageBlock } from '../stage';
  import { snapBox, toGrid } from '../snap';
  import {
    doc,
    insertImage,
    openLayoutPicker,
    run,
    setEditCommitter,
    setFragmentMode,
    toggleFragment,
    ui,
  } from '../state.svelte';
  import Icon from './Icon.svelte';
  import Navigator from './Navigator.svelte';

  let wrap: HTMLDivElement;
  let host: HTMLDivElement;
  let wrapW = $state(0);
  let wrapH = $state(0);

  const cfg = $derived.by(() => {
    ui.version;
    return getConfig(doc());
  });
  const W = $derived(cfg.width);
  const H = $derived(cfg.height);
  const fit = $derived(Math.max(0.05, Math.min((wrapW - 150) / W, (wrapH - 130) / H)));
  const scale = $derived(ui.zoom > 0 ? ui.zoom : fit);

  const slide = $derived.by(() => {
    ui.version;
    return findSlide(doc(), ui.slideId);
  });
  const slideIsLocked = $derived.by(() => {
    ui.version;
    return !!slide && isLocked(slide);
  });

  // Cadres provisoires pendant un glisser, en coordonnées de slide.
  let temp = $state<Record<string, Frame>>({});
  let guides = $state<{ vx: number[]; hy: number[] }>({ vx: [], hy: [] });
  let marquee = $state<null | { x: number; y: number; w: number; h: number }>(null);

  $effect(() => {
    ui.version;
    ui.slideId;
    ui.customCss;
    const s = slide;
    const sc = scale;
    if (ui.editingId || !s || !host) return;
    renderSlide(host, s, { width: W, height: H, scale: sc });
  });

  const boxes = $derived.by(() => {
    ui.version;
    return ui.selection
      .map((id) => {
        const b = findBlock(doc(), id);
        if (!b) return null;
        return { id, f: temp[id] ?? getFrame(b), locked: isLocked(b), group: blockType(b) === 'group' };
      })
      .filter((x): x is { id: string; f: Frame; locked: boolean; group: boolean } => !!x);
  });

  const fragments = $derived.by(() => {
    ui.version;
    if (!slide) return [];
    return getBlocks(slide)
      .map((b) => ({ id: blockId(b), frag: getFragment(b), f: temp[blockId(b)] ?? getFrame(b) }))
      .filter((x) => x.frag);
  });

  function toSlide(e: { clientX: number; clientY: number }) {
    const r = host.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }

  function blockFromEvent(e: Event): Element | null {
    for (const el of e.composedPath()) {
      if (!(el instanceof Element)) continue;
      if (el.classList.contains('sl-block') && el.parentElement?.localName === 'section') return el;
    }
    return null;
  }

  /**
   * Élément de premier niveau d'une slide écrite à la main (hors bloc), sous le pointeur.
   * Repéré par sa position parmi les enfants de la section, identique dans la copie affichée et dans le modèle.
   */
  function flowFromEvent(e: Event): { el: HTMLElement; index: number } | null {
    for (const el of e.composedPath()) {
      if (!(el instanceof HTMLElement)) continue;
      const parent = el.parentElement;
      if (!parent || parent.localName !== 'section' || !parent.parentElement?.classList.contains('slides')) continue;
      if (el.classList.contains('sl-block') || (el.localName === 'aside' && el.classList.contains('notes'))) return null;
      return { el, index: [...parent.children].indexOf(el) };
    }
    return null;
  }

  const FLOW = 'flow:';

  function flowElement(id: string): HTMLElement | null {
    const index = Number(id.slice(FLOW.length));
    const section = host.shadowRoot?.querySelector('.slides > section');
    return (section?.children[index] as HTMLElement | undefined) ?? null;
  }

  async function startFlowEdit(index: number) {
    if (slideIsLocked) return;
    commitEdit();
    ui.selection = [];
    ui.editingId = `${FLOW}${index}`;
    await tick();
    const el = flowElement(ui.editingId);
    const model = findSlide(doc(), ui.slideId)?.children[index];
    if (!el || !model) return;
    // La copie affichée porte la coloration du code : on édite le HTML du modèle, pas cette copie.
    el.innerHTML = model.innerHTML;
    el.setAttribute('contenteditable', 'true');
    el.setAttribute('data-gui-flow-edit', '');
    el.focus();
  }

  function commitFlowEdit(id: string) {
    const el = flowElement(id);
    ui.editingId = null;
    if (!el) return;
    el.removeAttribute('contenteditable');
    el.removeAttribute('data-gui-flow-edit');
    const html = el.innerHTML;
    const index = Number(id.slice(FLOW.length));
    run((d) => {
      const target = findSlide(d, ui.slideId)?.children[index];
      if (target && target.innerHTML !== html) target.innerHTML = html;
    });
  }

  function applyTemp(id: string, f: Frame) {
    const el = stageBlock(host, id);
    if (!el) return;
    el.style.left = `${f.x}px`;
    el.style.top = `${f.y}px`;
    el.style.width = `${f.w}px`;
    el.style.height = `${f.h}px`;
  }

  // ------------------------------------------------------------ édition de texte

  export async function startEdit(id: string) {
    const b = findBlock(doc(), id);
    if (!b || isLocked(b) || slideIsLocked) return;
    const t = blockType(b);
    if (t !== 'text' && t !== 'html') return;
    ui.selection = [id];
    ui.editingId = id;
    await tick();
    const el = stageBlock(host, id)?.querySelector('.sl-block-content') as HTMLElement | null;
    if (!el) return;
    el.setAttribute('contenteditable', 'true');
    el.focus();
    const sel = window.getSelection();
    sel?.selectAllChildren(el);
  }

  export function commitEdit() {
    const id = ui.editingId;
    if (!id) return;
    if (id.startsWith(FLOW)) return commitFlowEdit(id);
    const blockEl = stageBlock(host, id);
    const el = blockEl?.querySelector('.sl-block-content') as HTMLElement | null;
    if (!el) {
      ui.editingId = null;
      return;
    }
    el.removeAttribute('contenteditable');
    const html = el.innerHTML;
    const needed = el.scrollHeight;
    ui.editingId = null;
    run((d) => {
      const b = findBlock(d, id);
      if (!b) return;
      setTextHtml(b, html);
      const f = getFrame(b);
      if (needed > f.h + 1) setFrame(b, { h: Math.ceil(needed) });
    });
  }

  // ------------------------------------------------------------ souris

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0 || !slide) return;
    const t = e.target as Element;
    if (t.closest('.canvas-ui')) return;
    const blockEl = blockFromEvent(e);
    const id = blockEl?.getAttribute('data-block-id') || null;

    if (ui.editingId) {
      if (id === ui.editingId) return; // clic dans le texte en cours d'édition
      if (ui.editingId.startsWith(FLOW)) {
        const el = flowElement(ui.editingId);
        if (el && e.composedPath().includes(el)) return;
      }
      commitEdit();
    }
    const model = id ? findBlock(doc(), id) : null;

    if (ui.fragmentMode) {
      if (model && id) toggleFragment(id);
      return;
    }
    if (!model || !id || isLocked(model) || slideIsLocked) {
      startMarquee(e);
      return;
    }
    e.preventDefault();
    if (e.shiftKey) {
      if (ui.selection.includes(id)) {
        ui.selection = ui.selection.filter((x) => x !== id);
        return;
      }
      ui.selection = [...ui.selection, id];
    } else if (!ui.selection.includes(id)) ui.selection = [id];
    startMove(e);
  }

  function track(onMove: (e: PointerEvent) => void, onUp: (e: PointerEvent) => void) {
    const move = (e: PointerEvent) => onMove(e);
    const up = (e: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      onUp(e);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function startMove(e: PointerEvent) {
    const start = toSlide(e);
    const d = doc();
    const ids = ui.selection.filter((id) => {
      const b = findBlock(d, id);
      return b && !isLocked(b);
    });
    if (!ids.length) return;
    const starts = Object.fromEntries(ids.map((id) => [id, getFrame(findBlock(d, id)!)]));
    const union = unionFrame(Object.values(starts));
    const others = getBlocks(slide!)
      .filter((b) => !ids.includes(blockId(b)) && !b.hasAttribute('data-gui-hidden'))
      .map(getFrame);
    let moved = false;
    track(
      (ev) => {
        const p = toSlide(ev);
        let dx = p.x - start.x;
        let dy = p.y - start.y;
        if (!moved && Math.hypot(dx, dy) * scale < 3) return;
        moved = true;
        let g = { vx: [] as number[], hy: [] as number[] };
        if (ui.snap && !ev.altKey) {
          const box = { ...union, x: union.x + dx, y: union.y + dy };
          const s = snapBox(box, others, W, H, 6 / scale);
          dx += s.dx;
          dy += s.dy;
          g = { vx: s.vx, hy: s.hy };
          if (ui.grid) {
            if (!s.vx.length) dx = toGrid(union.x + dx) - union.x;
            if (!s.hy.length) dy = toGrid(union.y + dy) - union.y;
          }
        }
        dx = Math.round(dx);
        dy = Math.round(dy);
        guides = g;
        const next: Record<string, Frame> = {};
        for (const id of ids) {
          next[id] = { ...starts[id], x: starts[id].x + dx, y: starts[id].y + dy };
          applyTemp(id, next[id]);
        }
        temp = next;
      },
      () => {
        guides = { vx: [], hy: [] };
        if (moved) {
          const final = temp;
          run((doc) => {
            for (const [id, f] of Object.entries(final)) {
              const b = findBlock(doc, id);
              if (b) setFrame(b, f);
            }
          });
        }
        temp = {};
      },
    );
  }

  function startResize(e: PointerEvent, dir: string) {
    e.preventDefault();
    e.stopPropagation();
    const id = ui.selection[0];
    const b = findBlock(doc(), id);
    if (!b) return;
    const f0 = getFrame(b);
    const start = toSlide(e);
    const isGroup = blockType(b) === 'group';
    const ratioDefault = blockType(b) === 'image' || isGroup;
    track(
      (ev) => {
        const p = toSlide(ev);
        const dx = p.x - start.x;
        const dy = p.y - start.y;
        let { x, y, w, h } = f0;
        if (dir.includes('e')) w = f0.w + dx;
        if (dir.includes('w')) w = f0.w - dx;
        if (dir.includes('s')) h = f0.h + dy;
        if (dir.includes('n')) h = f0.h - dy;
        const corner = dir.length === 2;
        if (corner && ratioDefault !== ev.shiftKey) {
          const k = Math.max(w / f0.w, h / f0.h);
          w = f0.w * k;
          h = f0.h * k;
        }
        if (ui.grid && ui.snap) {
          if (dir.includes('e')) w = toGrid(x + w) - x;
          if (dir.includes('s')) h = toGrid(y + h) - y;
        }
        w = Math.max(10, Math.round(w));
        h = Math.max(10, Math.round(h));
        if (dir.includes('w')) x = f0.x + f0.w - w;
        if (dir.includes('n')) y = f0.y + f0.h - h;
        const f = { ...f0, x, y, w, h };
        temp = { [id]: f };
        applyTemp(id, f);
      },
      () => {
        const f = temp[id];
        temp = {};
        if (!f) return;
        run((d) => {
          const blk = findBlock(d, id);
          if (!blk) return;
          if (blockType(blk) === 'group') resizeGroup(blk, f);
          else setFrame(blk, f);
        });
      },
    );
  }

  function startMarquee(e: PointerEvent) {
    const start = toSlide(e);
    const add = e.shiftKey;
    const before = ui.selection;
    if (!add) ui.selection = [];
    track(
      (ev) => {
        const p = toSlide(ev);
        marquee = {
          x: Math.min(p.x, start.x),
          y: Math.min(p.y, start.y),
          w: Math.abs(p.x - start.x),
          h: Math.abs(p.y - start.y),
        };
        if (slide) {
          const ids = blocksInRect(slide, marquee);
          ui.selection = add ? [...new Set([...before, ...ids])] : ids;
        }
      },
      () => {
        marquee = null;
      },
    );
  }

  function onDblClick(e: MouseEvent) {
    if (ui.fragmentMode) return;
    const el = blockFromEvent(e);
    const id = el?.getAttribute('data-block-id');
    if (id) {
      if (id !== ui.editingId) startEdit(id);
      return;
    }
    const flow = flowFromEvent(e);
    if (flow && ui.editingId !== `${FLOW}${flow.index}`) startFlowEdit(flow.index);
  }

  // Sauvegarder (⌘S, Présenter, Exporter, Accueil) termine d'abord l'édition de texte en cours.
  onMount(() => {
    setEditCommitter(commitEdit);
    wrap.addEventListener('click', onClick);
  });
  onDestroy(() => setEditCommitter(null));

  function onInput() {
    // Texte tapé mais pas encore dans le modèle : non enregistré (avertissement en quittant la page).
    if (ui.editingId) ui.saveState = 'pending';
  }

  function onClick(e: MouseEvent) {
    // Les liens de la slide ne s'ouvrent pas dans l'éditeur.
    if (e.composedPath().some((el) => el instanceof HTMLAnchorElement)) e.preventDefault();
  }

  function onDrop(e: DragEvent) {
    const files = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    e.preventDefault();
    const at = toSlide(e);
    files.forEach((f, i) => insertImage(f, { x: at.x + i * 20, y: at.y + i * 20 }));
  }

  function onFocusOut(e: FocusEvent) {
    // Sortie du texte vers un autre élément de la page (pas vers la barre de mise en forme).
    const to = e.relatedTarget as Element | null;
    if (!ui.editingId) return;
    if (to && (host.contains(to) || to.closest('.text-toolbar'))) return;
    if (to) commitEdit();
  }

  const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

  export function zoomFit() {
    ui.zoom = 0;
  }
  export function zoomBy(k: number) {
    ui.zoom = Math.min(6, Math.max(0.5 * fit, (ui.zoom || fit) * k));
  }

</script>

<div
  class="wrap"
  class:zoomed={ui.zoom > 0}
  class:fragment-mode={ui.fragmentMode}
  bind:this={wrap}
  bind:clientWidth={wrapW}
  bind:clientHeight={wrapH}
  onpointerdown={onPointerDown}
  ondblclick={onDblClick}
  oninput={onInput}
  ondragover={(e) => e.preventDefault()}
  ondrop={onDrop}
  onfocusout={onFocusOut}
  role="application"
  aria-label="Canevas de la slide"
>
  <div class="center" style:padding="{ui.zoom > 0 ? 60 : 0}px">
    <div class="stage-box" style:width="{W * scale}px" style:height="{H * scale}px">
      <div class="host" bind:this={host}></div>

      {#if ui.grid}
        <div class="grid-overlay" style:background-size="{20 * scale}px {20 * scale}px"></div>
      {/if}

      <div class="overlay">
        {#each guides.vx as x}
          <div class="guide v" style:left="{x * scale}px"></div>
        {/each}
        {#each guides.hy as y}
          <div class="guide h" style:top="{y * scale}px"></div>
        {/each}

        {#if ui.fragmentMode}
          {#each fragments as fr (fr.id)}
            <div
              class="frag-box"
              style:left="{fr.f.x * scale}px"
              style:top="{fr.f.y * scale}px"
              style:width="{fr.f.w * scale}px"
              style:height="{fr.f.h * scale}px"
            >
              <span class="badge">{fr.frag?.index ?? '•'}</span>
            </div>
          {/each}
        {/if}

        {#each boxes as box (box.id)}
          <div
            class="sel"
            class:locked={box.locked}
            class:editing={ui.editingId === box.id}
            style:left="{box.f.x * scale}px"
            style:top="{box.f.y * scale}px"
            style:width="{box.f.w * scale}px"
            style:height="{box.f.h * scale}px"
            style:transform={box.f.rotation ? `rotate(${box.f.rotation}deg)` : undefined}
          >
            {#if boxes.length === 1 && !box.locked && !slideIsLocked && !ui.editingId && !ui.fragmentMode}
              {#each HANDLES as h}
                <div
                  class="handle canvas-ui {h}"
                  role="presentation"
                  onpointerdown={(e) => startResize(e, h)}
                ></div>
              {/each}
            {/if}
            {#if box.locked}<span class="lock-badge"><Icon name="lock" size={12} /></span>{/if}
          </div>
        {/each}

        {#if marquee}
          <div
            class="marquee"
            style:left="{marquee.x * scale}px"
            style:top="{marquee.y * scale}px"
            style:width="{marquee.w * scale}px"
            style:height="{marquee.h * scale}px"
          ></div>
        {/if}
      </div>

      <button
        class="plus right canvas-ui"
        title="Nouvelle slide à droite"
        onclick={() => openLayoutPicker('h')}
      ><Icon name="plus" /></button>
      <button
        class="plus bottom canvas-ui"
        title="Nouvelle slide en dessous"
        onclick={() => openLayoutPicker('v')}
      ><Icon name="plus" /></button>
    </div>
  </div>

  {#if ui.fragmentMode}
    <div class="mode-banner canvas-ui">
      Mode fragments : cliquez un bloc pour le faire apparaître par étape.
      <button class="outline" onclick={() => setFragmentMode(false)}>Terminer</button>
    </div>
  {/if}
  {#if slideIsLocked}
    <div class="mode-banner canvas-ui">Slide verrouillée</div>
  {/if}

  <div class="zoom canvas-ui">
    <button class="icon" title="Zoom arrière (⌘-)" onclick={() => zoomBy(1 / 1.25)}><Icon name="zoomOut" size={16} /></button>
    <button class="pct" title="Ajuster (⌘0)" onclick={zoomFit}>{Math.round(scale * 100)} %</button>
    <button class="icon" title="Zoom avant (⌘+)" onclick={() => zoomBy(1.25)}><Icon name="zoomIn" size={16} /></button>
  </div>

  <div class="nav canvas-ui"><Navigator /></div>
</div>

<style>
  .wrap {
    position: relative;
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    user-select: none;
  }
  .wrap.zoomed {
    overflow: auto;
  }
  .center {
    min-width: 100%;
    min-height: 100%;
    width: max-content;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
  }
  .stage-box {
    position: relative;
    box-shadow: 0 2px 14px rgba(0, 0, 0, 0.18);
    flex: none;
  }
  .host {
    position: absolute;
    inset: 0;
  }
  .fragment-mode .host {
    cursor: pointer;
  }
  .grid-overlay {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background-image: linear-gradient(to right, rgba(42, 118, 221, 0.18) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(42, 118, 221, 0.18) 1px, transparent 1px);
  }
  .overlay {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .sel {
    position: absolute;
    outline: 1.5px solid var(--sel);
    transform-origin: center;
  }
  .sel.locked {
    outline-style: dashed;
    outline-color: var(--muted);
  }
  .sel.editing {
    outline-style: dotted;
  }
  .handle {
    position: absolute;
    width: 10px;
    height: 10px;
    background: #fff;
    border: 1.5px solid var(--sel);
    border-radius: 2px;
    pointer-events: auto;
    margin: -5px 0 0 -5px;
  }
  .handle.nw { left: 0; top: 0; cursor: nwse-resize; }
  .handle.n { left: 50%; top: 0; cursor: ns-resize; }
  .handle.ne { left: 100%; top: 0; cursor: nesw-resize; }
  .handle.e { left: 100%; top: 50%; cursor: ew-resize; }
  .handle.se { left: 100%; top: 100%; cursor: nwse-resize; }
  .handle.s { left: 50%; top: 100%; cursor: ns-resize; }
  .handle.sw { left: 0; top: 100%; cursor: nesw-resize; }
  .handle.w { left: 0; top: 50%; cursor: ew-resize; }
  .lock-badge {
    position: absolute;
    right: -8px;
    top: -8px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 50%;
    width: 18px;
    height: 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--muted);
  }
  .guide {
    position: absolute;
    background: var(--guide);
  }
  .guide.v {
    top: 0;
    bottom: 0;
    width: 1px;
  }
  .guide.h {
    left: 0;
    right: 0;
    height: 1px;
  }
  .marquee {
    position: absolute;
    border: 1px solid var(--sel);
    background: rgba(42, 118, 221, 0.1);
  }
  .frag-box {
    position: absolute;
    outline: 1.5px dashed #f59e0b;
  }
  .badge {
    position: absolute;
    left: -10px;
    top: -10px;
    min-width: 20px;
    height: 20px;
    border-radius: 10px;
    background: #f59e0b;
    color: #111;
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 5px;
  }
  .plus {
    position: absolute;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 50%;
    width: 30px;
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    color: var(--muted);
    opacity: 0.75;
  }
  .plus:hover {
    opacity: 1;
    color: var(--accent);
  }
  .plus.right {
    right: -46px;
    top: 50%;
    margin-top: -15px;
  }
  .plus.bottom {
    bottom: -46px;
    left: 50%;
    margin-left: -15px;
  }
  .mode-banner {
    position: absolute;
    top: 10px;
    left: 50%;
    transform: translateX(-50%);
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 4px 6px 4px 14px;
    display: flex;
    gap: 10px;
    align-items: center;
    box-shadow: var(--shadow);
    white-space: nowrap;
  }
  .zoom {
    position: absolute;
    left: 10px;
    bottom: 10px;
    display: flex;
    align-items: center;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: var(--radius);
  }
  .pct {
    min-width: 54px;
    font-variant-numeric: tabular-nums;
  }
  .nav {
    position: absolute;
    right: 10px;
    bottom: 10px;
  }
</style>
