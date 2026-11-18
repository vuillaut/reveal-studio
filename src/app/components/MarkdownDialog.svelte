<script lang="ts">
  import { getGrid, setGrid, slideId } from '../../core/deck';
  import { markdownToGrid } from '../../core/markdown';
  import { insertSlide } from '../../core/ops';
  import { gotoSlide, run, toast, ui } from '../state.svelte';
  import Modal from './Modal.svelte';

  let md = $state('# Titre\n\nSous-titre\n\n---\n\n## Une slide\n\n- un point\n- un autre point\n\nNote: ceci va dans les notes de l\'orateur\n\n--\n\n## Slide verticale\n\n```python\nprint("bonjour")\n```\n');
  let mode = $state<'after' | 'end' | 'replace'>('after');

  function importMd() {
    let first = '';
    run((d) => {
      const grid = markdownToGrid(d, md);
      if (!grid.length) return;
      first = slideId(grid[0][0]);
      if (mode === 'replace') setGrid(d, grid);
      else if (mode === 'end') setGrid(d, [...getGrid(d), ...grid]);
      else {
        let ref = ui.slideId;
        for (const col of grid) {
          insertSlide(d, ref, col[0], 'h');
          ref = slideId(col[0]);
          for (const s of col.slice(1)) {
            insertSlide(d, ref, s, 'v');
            ref = slideId(s);
          }
          ref = slideId(col[0]);
        }
      }
    });
    if (first) {
      gotoSlide(first);
      ui.dialog = null;
    } else toast('Rien à importer.');
  }
</script>

<Modal title="Importer du Markdown" width={640} onclose={() => (ui.dialog = null)}>
  <p class="muted">
    <code>---</code> sépare les slides, <code>--</code> crée une slide verticale, <code>Note:</code> commence les notes de l'orateur.
  </p>
  <textarea spellcheck="false" bind:value={md}></textarea>
  <div class="row opts">
    <label><input type="radio" bind:group={mode} value="after" /> Après la slide courante</label>
    <label><input type="radio" bind:group={mode} value="end" /> À la fin</label>
    <label><input type="radio" bind:group={mode} value="replace" /> Remplacer tout</label>
  </div>
  <div class="row end">
    <span class="muted">Annulable avec ⌘Z.</span>
    <button class="primary" onclick={importMd}>Importer</button>
  </div>
</Modal>

<style>
  textarea {
    width: 100%;
    height: 300px;
    font: 12px/1.45 ui-monospace, Menlo, monospace;
  }
  .opts {
    gap: 16px;
    margin: 10px 0;
    flex-wrap: wrap;
  }
  .opts label {
    color: var(--text);
    display: flex;
    gap: 4px;
    align-items: center;
  }
  .end {
    justify-content: flex-end;
    gap: 12px;
  }
</style>
