<script lang="ts">
  import { renderSlide } from '../stage';

  let {
    section,
    width = 160,
    deckWidth,
    deckHeight,
    version = 0,
  }: { section: Element; width?: number; deckWidth: number; deckHeight: number; version?: number } = $props();

  let host: HTMLDivElement;
  $effect(() => {
    version;
    renderSlide(host, section, { width: deckWidth, height: deckHeight, scale: width / deckWidth, highlight: false });
  });
</script>

<div class="thumb" bind:this={host}></div>

<style>
  .thumb {
    pointer-events: none;
    overflow: hidden;
    border-radius: 3px;
  }
</style>
