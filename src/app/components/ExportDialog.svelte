<script lang="ts">
  import { exportPdf, present, saveNow, ui } from '../state.svelte';
  import Modal from './Modal.svelte';

  let slideNumbers = $state(false);
  let notes = $state(false);
  let fragments = $state(false);

  async function zip() {
    await saveNow();
    location.href = `/api/decks/${ui.deckId}/export.zip`;
  }
</script>

<Modal title="Exporter" onclose={() => (ui.dialog = null)}>
  <section>
    <h3>HTML (zip)</h3>
    <p class="muted">Le dossier complet de la présentation : <code>index.html</code>, reveal.js, polices et médias. S'ouvre hors ligne dans un navigateur.</p>
    <button class="primary" onclick={zip}>Télécharger le zip</button>
  </section>

  <section>
    <h3>PDF</h3>
    <p class="muted">Ouvre la présentation en mode impression. Choisissez « Enregistrer au format PDF » dans la fenêtre d'impression, marges « Aucune ».</p>
    <label><input type="checkbox" bind:checked={slideNumbers} /> Numéros de slide</label>
    <label><input type="checkbox" bind:checked={notes} /> Notes de l'orateur</label>
    <label><input type="checkbox" bind:checked={fragments} /> Une page par étape de fragment</label>
    <button class="outline" onclick={() => exportPdf({ slideNumbers, notes, fragments })}>Ouvrir l'impression</button>
    <p class="muted small">Les iframes et les animations n'apparaissent pas dans un PDF.</p>
  </section>

  <section>
    <h3>Présentation</h3>
    <p class="muted">Le fichier enregistré est déjà une présentation reveal.js : <code>decks/{ui.deckId}/index.html</code>.</p>
    <button class="outline" onclick={present}>Ouvrir dans un nouvel onglet</button>
  </section>
</Modal>

<style>
  section {
    padding: 8px 0 14px;
    border-bottom: 1px solid var(--border);
  }
  section:last-child {
    border-bottom: 0;
  }
  h3 {
    margin: 4px 0;
    font-size: 14px;
  }
  label {
    display: flex;
    gap: 6px;
    align-items: center;
    color: var(--text);
    margin: 4px 0;
  }
  .small {
    font-size: 12px;
    margin-bottom: 0;
  }
</style>
