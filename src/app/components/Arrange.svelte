<script lang="ts">
  import { getConfig, getGrid, getSlideSettings, slideId } from '../../core/deck';
  import { moveSlide } from '../../core/ops';
  import {
    deleteSlideById,
    doc,
    duplicateSlideById,
    gotoSlide,
    run,
    toggleSlideHidden,
    ui,
  } from '../state.svelte';
  import Icon from './Icon.svelte';
  import Thumb from './Thumb.svelte';

  const cfg = $derived.by(() => (ui.version, getConfig(doc())));
  const grid = $derived.by(() => {
    ui.version;
    return getGrid(doc()).map((col) => col.map((s) => ({ el: s, id: slideId(s), hidden: getSlideSettings(s).hidden })));
  });

  let dragId = $state<string | null>(null);
  let target = $state<null | { h: number; v: number; newColumn: boolean }>(null);

  function overSlide(e: DragEvent, h: number, v: number) {
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const after = e.clientY > r.top + r.height / 2;
    target = { h, v: after ? v + 1 : v, newColumn: false };
  }

  function overGap(e: DragEvent, h: number) {
    e.preventDefault();
    target = { h, v: 0, newColumn: true };
  }

  function drop(e: DragEvent) {
    e.preventDefault();
    const id = dragId;
    const t = target;
    dragId = null;
    target = null;
    if (id && t) run((d) => moveSlide(d, id, t));
  }

  const W = 180;
</script>

<div class="arrange" role="region" aria-label="Organiser les slides" ondragend={() => ((dragId = null), (target = null))}>
  <header>
    <strong>Organiser</strong>
    <span class="muted">Glissez les slides pour les réordonner. Entre deux colonnes : nouvelle colonne. Double-clic : ouvrir.</span>
    <button class="outline" onclick={() => (ui.arrange = false)}>Terminé</button>
  </header>
  <div class="cols">
    {#each grid as col, h}
      <div
        class="gap"
        class:hot={target?.newColumn && target.h === h}
        role="presentation"
        ondragover={(e) => overGap(e, h)}
        ondrop={drop}
      ></div>
      <div class="col">
        {#each col as s, v (s.id)}
          <div
            class="slot"
            class:before={!target?.newColumn && target?.h === h && target?.v === v}
            class:after={!target?.newColumn && target?.h === h && target?.v === v + 1 && v === col.length - 1}
            role="presentation"
            ondragover={(e) => overSlide(e, h, v)}
            ondrop={drop}
          >
            <div
              class="card"
              class:current={s.id === ui.slideId}
              class:hidden={s.hidden}
              class:dragging={dragId === s.id}
              draggable="true"
              role="button"
              tabindex="0"
              ondragstart={() => (dragId = s.id)}
              onclick={() => gotoSlide(s.id)}
              ondblclick={() => {
                gotoSlide(s.id);
                ui.arrange = false;
              }}
              onkeydown={(e) => e.key === 'Enter' && (gotoSlide(s.id), (ui.arrange = false))}
            >
              <Thumb section={s.el} width={W} deckWidth={cfg.width} deckHeight={cfg.height} version={ui.version} />
              <span class="num">{h + 1}{col.length > 1 ? `.${v + 1}` : ''}</span>
              <div class="actions">
                <button class="icon" title={s.hidden ? 'Afficher' : 'Masquer'} onclick={(e) => (e.stopPropagation(), toggleSlideHidden(s.id))}>
                  <Icon name={s.hidden ? 'eyeoff' : 'eye'} size={14} />
                </button>
                <button class="icon" title="Dupliquer" onclick={(e) => (e.stopPropagation(), duplicateSlideById(s.id))}><Icon name="copy" size={14} /></button>
                <button class="icon danger" title="Supprimer" onclick={(e) => (e.stopPropagation(), deleteSlideById(s.id))}><Icon name="trash" size={14} /></button>
              </div>
            </div>
          </div>
        {/each}
      </div>
    {/each}
    <div
      class="gap last"
      class:hot={target?.newColumn && target.h === grid.length}
      role="presentation"
      ondragover={(e) => overGap(e, grid.length)}
      ondrop={drop}
    ></div>
  </div>
</div>

<style>
  .arrange {
    position: absolute;
    inset: 0;
    background: var(--bg);
    z-index: 20;
    display: flex;
    flex-direction: column;
  }
  header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 16px;
    border-bottom: 1px solid var(--border);
    background: var(--panel);
  }
  header .muted {
    flex: 1;
  }
  .cols {
    flex: 1;
    overflow: auto;
    display: flex;
    align-items: flex-start;
    padding: 16px;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 10px;
    flex: none;
  }
  .gap {
    width: 16px;
    align-self: stretch;
    flex: none;
    border-radius: 4px;
  }
  .gap.last {
    width: 60px;
  }
  .gap.hot {
    background: linear-gradient(to right, transparent 6px, var(--accent) 6px, var(--accent) 10px, transparent 10px);
  }
  .slot {
    border-top: 3px solid transparent;
    border-bottom: 3px solid transparent;
  }
  .slot.before {
    border-top-color: var(--accent);
  }
  .slot.after {
    border-bottom-color: var(--accent);
  }
  .card {
    position: relative;
    border: 2px solid transparent;
    border-radius: 5px;
    background: var(--panel);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15);
    cursor: grab;
  }
  .card.current {
    border-color: var(--accent);
  }
  .card.hidden {
    opacity: 0.45;
  }
  .card.dragging {
    opacity: 0.3;
  }
  .num {
    position: absolute;
    left: 4px;
    bottom: 4px;
    font-size: 11px;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    border-radius: 3px;
    padding: 0 4px;
  }
  .actions {
    position: absolute;
    right: 2px;
    top: 2px;
    display: none;
    background: var(--panel);
    border-radius: 4px;
  }
  .card:hover .actions {
    display: flex;
  }
</style>
