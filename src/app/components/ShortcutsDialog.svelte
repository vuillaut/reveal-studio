<script lang="ts">
  import { ui } from '../state.svelte';
  import Modal from './Modal.svelte';

  const mac = /Mac/.test(navigator.platform);
  const m = mac ? '⌘' : 'Ctrl+';
  const a = mac ? '⌥' : 'Alt+';
  const rows: [string, string][] = [
    [`${m}Z / ${m}⇧Z`, 'Annuler / rétablir'],
    [`${m}C / ${m}X / ${m}V`, 'Copier / couper / coller (blocs, ou la slide si rien n’est sélectionné)'],
    [`${m}D`, 'Dupliquer le bloc ou la slide'],
    [`${m}A`, 'Tout sélectionner'],
    ['Suppr / ⌫', 'Supprimer la sélection'],
    ['Flèches / ⇧+flèches', 'Déplacer de 1 px / 10 px (sans sélection : changer de slide)'],
    ['Entrée', 'Éditer le texte sélectionné'],
    [`${m}G / ${m}⇧G`, 'Grouper / dégrouper'],
    [`${m}] / ${m}[`, 'Avancer / reculer d’un plan'],
    [`${m}⇧] / ${m}⇧[`, 'Premier plan / arrière-plan'],
    [`${m}L`, 'Verrouiller / déverrouiller'],
    [`${a}H`, 'Masquer / afficher la slide'],
    [`${m}P`, 'Mode fragments'],
    [`${a}⇧S`, 'Réglages de la slide'],
    [`${a}⇧C`, 'Rogner le contenu de la slide'],
    [`${m}⇧M`, 'Importer du Markdown'],
    [`${m}+ / ${m}- / ${m}0`, 'Zoom avant / arrière / ajuster'],
    ['Échap', 'Terminer l’édition, désélectionner, puis mode Organiser'],
    [`${m}S`, 'Enregistrer maintenant'],
    ['?', 'Cette aide'],
  ];
</script>

<Modal title="Raccourcis clavier" width={560} onclose={() => (ui.dialog = null)}>
  <table>
    <tbody>
      {#each rows as [k, d]}
        <tr><td><kbd>{k}</kbd></td><td>{d}</td></tr>
      {/each}
    </tbody>
  </table>
  <p class="muted">En présentation : flèches, espace, Échap (vue d'ensemble), S (vue orateur), B (écran noir), F (plein écran).</p>
</Modal>

<style>
  table {
    border-collapse: collapse;
    width: 100%;
  }
  td {
    padding: 5px 4px;
    border-bottom: 1px solid var(--border);
    vertical-align: top;
  }
  td:first-child {
    white-space: nowrap;
    width: 1%;
    padding-right: 14px;
  }
</style>
