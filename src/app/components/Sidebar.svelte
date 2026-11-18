<script lang="ts">
  import { editor, present, saveNow, ui } from '../state.svelte';
  import Icon from './Icon.svelte';

  const canUndo = $derived.by(() => (ui.version, editor().canUndo));
  const canRedo = $derived.by(() => (ui.version, editor().canRedo));
  const saveLabel = $derived(
    { saved: 'Enregistré', pending: 'Modifications en attente', saving: 'Enregistrement…', error: `Erreur d'enregistrement : ${ui.saveError}` }[
      ui.saveState
    ],
  );

  async function home() {
    await saveNow();
    location.hash = '#/';
  }
</script>

<nav class="sidebar" aria-label="Présentation">
  <button class="icon" title="Toutes les présentations" onclick={home}><Icon name="home" /></button>
  <span class="save {ui.saveState}" title={saveLabel} role="status" aria-label={saveLabel}>
    <Icon name={ui.saveState === 'error' ? 'alert' : ui.saveState === 'saved' ? 'check' : 'export'} size={16} />
  </span>
  <hr />
  <button class="icon" title="Annuler (⌘Z)" disabled={!canUndo} onclick={() => editor().undo()}><Icon name="undo" /></button>
  <button class="icon" title="Rétablir (⌘⇧Z)" disabled={!canRedo} onclick={() => editor().redo()}><Icon name="redo" /></button>
  <hr />
  <button class="icon" title="Réglages de la présentation" aria-pressed={ui.dialog === 'settings'} onclick={() => (ui.dialog = 'settings')}><Icon name="settings" /></button>
  <button class="icon" title="Style : couleurs, polices, transitions, CSS" aria-pressed={ui.dialog === 'style'} onclick={() => (ui.dialog = 'style')}><Icon name="brush" /></button>
  <button class="icon" title="Importer du Markdown (⌘⇧M)" aria-pressed={ui.dialog === 'markdown'} onclick={() => (ui.dialog = 'markdown')}><Icon name="import" /></button>
  <button class="icon" title="Exporter" aria-pressed={ui.dialog === 'export'} onclick={() => (ui.dialog = 'export')}><Icon name="export" /></button>
  <button class="icon" title="Organiser les slides (Échap)" aria-pressed={ui.arrange} onclick={() => (ui.arrange = !ui.arrange)}><Icon name="grid" /></button>
  <button class="icon present" title="Présenter" onclick={present}><Icon name="play" /></button>
  <div class="spacer"></div>
  <button class="icon" title="Afficher la grille" aria-pressed={ui.grid} onclick={() => (ui.grid = !ui.grid)}><Icon name="grid" size={16} /></button>
  <button class="icon" title="Magnétisme (Alt pendant le glisser pour l'ignorer)" aria-pressed={ui.snap} onclick={() => (ui.snap = !ui.snap)}><Icon name="magnet" size={16} /></button>
</nav>

<style>
  .sidebar {
    width: 52px;
    flex: none;
    background: var(--panel);
    border-right: 1px solid var(--border);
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
  .save {
    display: flex;
    padding: 4px;
    color: #2f9e44;
  }
  .save.pending,
  .save.saving {
    color: var(--muted);
  }
  .save.error {
    color: var(--danger);
  }
  .present {
    color: var(--accent);
  }
</style>
