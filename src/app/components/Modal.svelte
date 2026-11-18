<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  let { title, onclose, width = 520, children }: { title: string; onclose: () => void; width?: number; children: Snippet } =
    $props();
</script>

<div class="backdrop" role="presentation" onpointerdown={(e) => e.target === e.currentTarget && onclose()}>
  <div class="modal" role="dialog" aria-modal="true" aria-label={title} style:width="{width}px">
    <header>
      <h2>{title}</h2>
      <button class="icon" onclick={onclose} aria-label="Fermer"><Icon name="close" /></button>
    </header>
    <div class="body">{@render children()}</div>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.35);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 100;
    padding: 16px;
  }
  .modal {
    background: var(--panel);
    border-radius: 10px;
    box-shadow: var(--shadow);
    max-width: 100%;
    max-height: 100%;
    display: flex;
    flex-direction: column;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px 8px 18px;
  }
  h2 {
    margin: 0;
    font-size: 15px;
  }
  .body {
    padding: 4px 18px 18px;
    overflow: auto;
  }
</style>
