<script lang="ts">
  import { getConfig } from '../../core/deck';
  import { LAYOUTS } from '../../core/layouts';
  import { parseHtml } from '../../core/serialize';
  import { addSlide, editor, ui } from '../state.svelte';
  import Modal from './Modal.svelte';
  import Thumb from './Thumb.svelte';

  // Aperçus construits dans une copie du document, pour ne pas toucher au deck.
  const scratch = parseHtml(editor().html());
  const cfg = getConfig(scratch);
  const previews = LAYOUTS.map((l) => ({ id: l.id, label: l.label, el: l.build(scratch) }));

  function pick(id: string) {
    ui.dialog = null;
    addSlide(ui.layoutDir, id);
  }
</script>

<Modal title={ui.layoutDir === 'h' ? 'Nouvelle slide à droite' : 'Nouvelle slide en dessous'} width={640} onclose={() => (ui.dialog = null)}>
  <div class="grid">
    {#each previews as p (p.id)}
      <button class="layout" onclick={() => pick(p.id)}>
        <Thumb section={p.el} width={170} deckWidth={cfg.width} deckHeight={cfg.height} />
        <span>{p.label}</span>
      </button>
    {/each}
  </div>
</Modal>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
  }
  .layout {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: center;
    border: 1px solid var(--border);
    padding: 8px;
  }
  .layout :global(.thumb) {
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15);
  }
</style>
