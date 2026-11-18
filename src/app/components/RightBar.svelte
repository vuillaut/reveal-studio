<script lang="ts">
  import { getSlideSettings } from '../../core/deck';
  import {
    currentSlide,
    deleteCurrentSlide,
    duplicateSlideById,
    setFragmentMode,
    toggleSlideHidden,
    ui,
    type Panel,
  } from '../state.svelte';
  import Icon from './Icon.svelte';

  const hidden = $derived.by(() => {
    ui.version;
    const s = currentSlide();
    return !!s && getSlideSettings(s).hidden;
  });

  function toggle(p: Panel) {
    if (ui.fragmentMode && p !== 'fragments') setFragmentMode(false);
    ui.panel = ui.panel === p ? null : p;
  }
</script>

<nav class="rightbar" aria-label="Slide">
  <button class="icon" title="Réglages et fond de la slide (⌥⇧S)" aria-pressed={ui.panel === 'slide'} onclick={() => toggle('slide')}><Icon name="slide" /></button>
  <button class="icon" title="Notes de l'orateur" aria-pressed={ui.panel === 'notes'} onclick={() => toggle('notes')}><Icon name="notes" /></button>
  <button class="icon" title="Fragments (⌘P)" aria-pressed={ui.fragmentMode} onclick={() => setFragmentMode(!ui.fragmentMode)}><Icon name="steps" /></button>
  <button class="icon" title="Calques" aria-pressed={ui.panel === 'layers'} onclick={() => toggle('layers')}><Icon name="layers" /></button>
  <hr />
  <button class="icon" title={hidden ? 'Afficher la slide (⌥H)' : 'Masquer la slide en présentation (⌥H)'} aria-pressed={hidden} onclick={() => toggleSlideHidden()}>
    <Icon name={hidden ? 'eyeoff' : 'eye'} />
  </button>
  <button class="icon" title="Dupliquer la slide" onclick={() => duplicateSlideById(ui.slideId)}><Icon name="copy" /></button>
  <button class="icon danger" title="Supprimer la slide" onclick={deleteCurrentSlide}><Icon name="trash" /></button>
  <div class="spacer"></div>
  <button class="icon" title="Raccourcis clavier (?)" onclick={() => (ui.dialog = 'shortcuts')}><Icon name="help" /></button>
</nav>

<style>
  .rightbar {
    width: 48px;
    flex: none;
    background: var(--panel);
    border-left: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 8px 0;
  }
  hr {
    width: 24px;
    border: 0;
    border-top: 1px solid var(--border);
    margin: 4px 0;
  }
  .spacer {
    flex: 1;
  }
</style>
