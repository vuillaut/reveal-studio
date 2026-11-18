<script lang="ts">
  import { SHAPES, type ShapeKind } from '../../core/deck';
  import { insertBlock, insertImage } from '../state.svelte';
  import Icon from './Icon.svelte';

  let file: HTMLInputElement | undefined = $state();
  let showShapes = $state(false);
  const SHAPE_LABELS: Record<ShapeKind, string> = {
    rect: 'Rectangle',
    ellipse: 'Ellipse',
    triangle: 'Triangle',
    diamond: 'Losange',
    arrow: 'Flèche',
    star: 'Étoile',
  };

  function onFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    for (const f of input.files || []) insertImage(f);
    input.value = '';
  }
</script>

<div class="section-title">Insérer</div>
<div class="grid">
  <button onclick={() => insertBlock('title')}><Icon name="title" /><span>Titre</span></button>
  <button onclick={() => insertBlock('text')}><Icon name="text" /><span>Texte</span></button>
  <button onclick={() => file?.click()}><Icon name="image" /><span>Image</span></button>
  <button aria-pressed={showShapes} onclick={() => (showShapes = !showShapes)}><Icon name="shape" /><span>Forme</span></button>
  <button onclick={() => insertBlock('code')}><Icon name="code" /><span>Code</span></button>
</div>
{#if showShapes}
  <div class="shapes">
    {#each SHAPES as s}
      <button class="outline" onclick={() => insertBlock('shape', { shape: s })}>{SHAPE_LABELS[s]}</button>
    {/each}
  </div>
{/if}
<input bind:this={file} type="file" accept="image/*" multiple hidden onchange={onFile} />

<p class="muted hint">
  Glissez une image sur la slide pour l'importer. Double-cliquez un texte pour l'éditer.
</p>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 6px;
  }
  .grid button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 12px 4px;
    border: 1px solid var(--border);
    background: var(--panel);
  }
  .shapes {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 8px;
  }
  .hint {
    margin-top: 16px;
    font-size: 12px;
  }
</style>
