<script lang="ts">
  import { getGrid, getSlideSettings, slideId } from '../../core/deck';
  import { doc, gotoSlide, ui } from '../state.svelte';

  const grid = $derived.by(() => {
    ui.version;
    return getGrid(doc()).map((col) => col.map((s) => ({ id: slideId(s), hidden: getSlideSettings(s).hidden })));
  });
</script>

<div class="navigator" aria-label="Navigation entre les slides">
  {#each grid as col, h}
    <div class="col">
      {#each col as s, v (s.id)}
        <button
          class="cell"
          class:current={s.id === ui.slideId}
          class:hidden={s.hidden}
          title="Slide {h + 1}{col.length > 1 ? `.${v + 1}` : ''}"
          aria-label="Slide {h + 1}{col.length > 1 ? `.${v + 1}` : ''}"
          onclick={() => gotoSlide(s.id)}
        ></button>
      {/each}
    </div>
  {/each}
</div>

<style>
  .navigator {
    display: flex;
    gap: 3px;
    padding: 6px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    max-width: 50vw;
    overflow-x: auto;
    align-items: flex-start;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .cell {
    width: 14px;
    height: 10px;
    padding: 0;
    border-radius: 2px;
    background: var(--border);
  }
  .cell:hover {
    background: var(--muted);
  }
  .cell.hidden {
    opacity: 0.4;
  }
  .cell.current {
    background: var(--accent);
  }
</style>
