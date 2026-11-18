<script lang="ts">
  import * as api from '../api';
  import { newDeckHtml } from '../../core/template';

  let decks = $state<api.DeckSummary[]>([]);
  let loading = $state(true);
  let error = $state('');
  let title = $state('');

  async function refresh() {
    try {
      decks = await api.listDecks();
      error = '';
    } catch (e) {
      error = (e as Error).message;
    } finally {
      loading = false;
    }
  }

  async function create(e: Event) {
    e.preventDefault();
    const t = title.trim() || 'Nouvelle présentation';
    try {
      const id = await api.createDeck(t, newDeckHtml(t));
      location.hash = `#/deck/${id}`;
    } catch (err) {
      error = (err as Error).message;
    }
  }

  const fmt = (ms: number) =>
    new Date(ms).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

  $effect(() => {
    refresh();
  });
</script>

<main>
  <header>
    <h1>Reveal Studio</h1>
    <p class="muted">Éditeur local de présentations reveal.js</p>
  </header>

  <form onsubmit={create}>
    <input bind:value={title} placeholder="Titre de la nouvelle présentation" aria-label="Titre" />
    <button class="primary" type="submit">Créer</button>
  </form>

  {#if error}<p class="error">{error}</p>{/if}

  {#if loading}
    <p class="muted">Chargement…</p>
  {:else if !decks.length}
    <p class="muted">Aucune présentation pour l'instant.</p>
  {:else}
    <ul>
      {#each decks as d (d.id)}
        <li>
          <button class="deck" onclick={() => (location.hash = `#/deck/${d.id}`)}>
            <span class="title">{d.title}</span>
            <span class="muted">{d.id} · modifiée le {fmt(d.updated)}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</main>

<style>
  main {
    max-width: 720px;
    margin: 0 auto;
    padding: 48px 16px;
    height: 100%;
    overflow: auto;
  }
  h1 {
    margin: 0;
    font-size: 26px;
  }
  header p {
    margin: 4px 0 24px;
  }
  form {
    display: flex;
    gap: 8px;
    margin-bottom: 24px;
  }
  form input {
    flex: 1;
    padding: 8px 10px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 8px;
  }
  .deck {
    width: 100%;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 2px;
    background: var(--panel);
    border: 1px solid var(--border);
    padding: 12px 14px;
  }
  .deck .title {
    font-size: 15px;
    font-weight: 600;
  }
  .error {
    color: var(--danger);
  }
</style>
