<script lang="ts">
  import { getNotes, setNotes } from '../../core/deck';
  import { currentSlide, run, ui } from '../state.svelte';

  const notes = $derived.by(() => {
    ui.version;
    const s = currentSlide();
    return s ? getNotes(s) : '';
  });

  function onInput(e: Event) {
    const v = (e.currentTarget as HTMLTextAreaElement).value;
    const id = ui.slideId;
    run((d) => {
      const s = d.querySelector(`section[data-slide-id="${id}"]`);
      if (s) setNotes(s, v);
    }, `notes:${id}`);
  }
</script>

<h3>Notes de l'orateur</h3>
<textarea placeholder="Visibles dans la vue orateur (touche S en présentation)" value={notes} oninput={onInput}></textarea>

<style>
  h3 {
    font-size: 13px;
    margin: 4px 0 8px;
  }
  textarea {
    width: 100%;
    height: calc(100% - 40px);
    min-height: 200px;
    resize: none;
  }
</style>
