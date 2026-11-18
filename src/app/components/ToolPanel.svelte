<script lang="ts">
  import { ui } from '../state.svelte';
  import BlockProps from './BlockProps.svelte';
  import InsertPanel from './InsertPanel.svelte';
  import TextToolbar from './TextToolbar.svelte';
</script>

<aside class="tools">
  {#if ui.editingId}
    <TextToolbar />
  {/if}
  {#if ui.selection.length}
    <BlockProps />
  {:else}
    <InsertPanel />
  {/if}
</aside>

<style>
  .tools {
    width: 260px;
    flex: none;
    background: var(--panel);
    border-right: 1px solid var(--border);
    padding: 4px 12px 24px;
    overflow-y: auto;
  }
</style>
