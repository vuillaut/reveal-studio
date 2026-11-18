<script lang="ts">
  import {
    blockId,
    blockLabel,
    getBlocks,
    isHiddenBlock,
    isLocked,
    setBlockName,
    setHiddenBlock,
    setLocked,
    findBlock,
  } from '../../core/deck';
  import { moveBlockToIndex } from '../../core/ops';
  import { currentSlide, run, ui } from '../state.svelte';
  import Icon from './Icon.svelte';

  const layers = $derived.by(() => {
    ui.version;
    const s = currentSlide();
    if (!s) return [];
    const blocks = getBlocks(s);
    return blocks
      .map((b, i) => ({ id: blockId(b), label: blockLabel(b), locked: isLocked(b), hidden: isHiddenBlock(b), index: i, kids: getBlocks(b).length }))
      .reverse();
  });

  let renaming = $state<string | null>(null);
  let dragId = $state<string | null>(null);

  function pick(e: MouseEvent, id: string) {
    if (e.shiftKey) ui.selection = ui.selection.includes(id) ? ui.selection.filter((x) => x !== id) : [...ui.selection, id];
    else ui.selection = [id];
  }

  function flag(id: string, fn: (b: Element) => void) {
    run((d) => {
      const b = findBlock(d, id);
      if (b) fn(b);
    });
  }

  function rename(id: string, name: string) {
    renaming = null;
    flag(id, (b) => setBlockName(b, name));
  }

  function drop(e: DragEvent, targetIndex: number) {
    e.preventDefault();
    const id = dragId;
    dragId = null;
    if (!id) return;
    run((d) => moveBlockToIndex(d, id, targetIndex));
  }
</script>

<h3>Calques</h3>
{#if !layers.length}
  <p class="muted">Aucun bloc sur cette slide.</p>
{/if}
<ul>
  {#each layers as l (l.id)}
    <li
      class:selected={ui.selection.includes(l.id)}
      draggable="true"
      ondragstart={() => (dragId = l.id)}
      ondragover={(e) => e.preventDefault()}
      ondrop={(e) => drop(e, l.index)}
    >
      {#if renaming === l.id}
        <!-- svelte-ignore a11y_autofocus -->
        <input
          autofocus
          value={l.label}
          onkeydown={(e) => {
            if (e.key === 'Enter') rename(l.id, (e.currentTarget as HTMLInputElement).value);
            if (e.key === 'Escape') renaming = null;
          }}
          onblur={(e) => rename(l.id, (e.currentTarget as HTMLInputElement).value)}
        />
      {:else}
        <button class="name" class:dim={l.hidden} onclick={(e) => pick(e, l.id)} ondblclick={() => (renaming = l.id)} title="Double-clic pour renommer">
          {l.label}{l.kids ? ` (${l.kids})` : ''}
        </button>
      {/if}
      <button class="icon" title={l.hidden ? 'Afficher' : 'Masquer'} onclick={() => flag(l.id, (b) => setHiddenBlock(b, !l.hidden))}>
        <Icon name={l.hidden ? 'eyeoff' : 'eye'} size={14} />
      </button>
      <button class="icon" title={l.locked ? 'Déverrouiller' : 'Verrouiller'} onclick={() => flag(l.id, (b) => setLocked(b, !l.locked))}>
        <Icon name={l.locked ? 'lock' : 'unlock'} size={14} />
      </button>
    </li>
  {/each}
</ul>
<p class="muted hint">Glissez pour changer l'ordre. En haut de la liste = au premier plan.</p>

<style>
  h3 {
    font-size: 13px;
    margin: 4px 0 8px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: 2px;
    border-radius: var(--radius);
  }
  li.selected {
    background: var(--accent-soft);
  }
  .name {
    flex: 1;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dim {
    opacity: 0.5;
  }
  li input {
    flex: 1;
  }
  .hint {
    font-size: 12px;
    margin-top: 12px;
  }
</style>
