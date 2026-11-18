<script lang="ts">
  import Home from './Home.svelte';
  import EditorPage from './EditorPage.svelte';

  let hash = $state(location.hash);
  $effect(() => {
    const on = () => (hash = location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  });
  const deckId = $derived(/^#\/deck\/([^/?]+)/.exec(hash)?.[1] ?? null);
</script>

{#if deckId}
  {#key deckId}
    <EditorPage id={decodeURIComponent(deckId)} />
  {/key}
{:else}
  <Home />
{/if}
