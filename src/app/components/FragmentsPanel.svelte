<script lang="ts">
  import { blockId, blockLabel, FRAGMENT_STYLES, getFragment, setFragment, slideFragments, findBlock, renumberFragments, parentSlide } from '../../core/deck';
  import { clearFragments, currentSlide, run, toggleFragment, ui } from '../state.svelte';
  import Icon from './Icon.svelte';

  const list = $derived.by(() => {
    ui.version;
    const s = currentSlide();
    return s ? slideFragments(s).map((b) => ({ id: blockId(b), label: blockLabel(b), ...getFragment(b)! })) : [];
  });

  function update(id: string, p: { style?: string; index?: number }) {
    run((d) => {
      const b = findBlock(d, id);
      const f = b && getFragment(b);
      if (!b || !f) return;
      setFragment(b, { style: p.style ?? f.style, index: p.index ?? f.index });
      if (p.index !== undefined) renumberFragments(parentSlide(b)!);
    });
  }
</script>

<h3>Fragments</h3>
<p class="muted">Cliquez un bloc sur la slide pour l'ajouter ou le retirer. Même numéro = apparition simultanée.</p>
<ol>
  {#each list as f (f.id)}
    <li>
      <input type="number" min="1" value={f.index} title="Étape" onchange={(e) => update(f.id, { index: parseInt((e.currentTarget as HTMLInputElement).value, 10) || 1 })} />
      <div class="main">
        <span class="label">{f.label}</span>
        <select value={f.style} onchange={(e) => update(f.id, { style: (e.currentTarget as HTMLSelectElement).value })}>
          {#each FRAGMENT_STYLES as s}<option value={s}>{s}</option>{/each}
        </select>
      </div>
      <button class="icon" title="Retirer" onclick={() => toggleFragment(f.id)}><Icon name="close" size={14} /></button>
    </li>
  {/each}
</ol>
{#if list.length}
  <button class="outline danger" onclick={clearFragments}>Effacer les fragments</button>
{/if}

<style>
  h3 {
    font-size: 13px;
    margin: 4px 0 8px;
  }
  p {
    font-size: 12px;
  }
  ol {
    list-style: none;
    padding: 0;
    margin: 0 0 12px;
  }
  li {
    display: flex;
    gap: 6px;
    align-items: center;
    padding: 6px 0;
    border-bottom: 1px solid var(--border);
  }
  li input {
    width: 48px;
  }
  .main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
