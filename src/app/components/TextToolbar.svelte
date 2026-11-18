<script lang="ts">
  import Icon from './Icon.svelte';

  let color = $state('#000000');
  let linkUrl = $state('');
  let showLink = $state(false);
  let saved: Range | null = null;

  const keep = (e: Event) => e.preventDefault();

  function saveRange() {
    const sel = window.getSelection();
    saved = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
  }

  function restoreRange() {
    if (!saved) return;
    const node = saved.startContainer;
    const editable = (node.nodeType === 1 ? (node as Element) : node.parentElement)?.closest('[contenteditable]') as HTMLElement | null;
    editable?.focus();
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(saved);
  }

  function cmd(name: string, value?: string) {
    document.execCommand(name, false, value);
  }

  function applyColor(e: Event) {
    color = (e.currentTarget as HTMLInputElement).value;
    restoreRange();
    cmd('foreColor', color);
  }

  function applyLink(e: Event) {
    e.preventDefault();
    restoreRange();
    if (linkUrl.trim()) cmd('createLink', linkUrl.trim());
    else cmd('unlink');
    showLink = false;
    linkUrl = '';
  }
</script>

<div class="text-toolbar">
  <div class="section-title">Texte</div>
  <div class="row wrap">
    <button class="outline" onmousedown={keep} onclick={() => cmd('formatBlock', 'H1')}>T1</button>
    <button class="outline" onmousedown={keep} onclick={() => cmd('formatBlock', 'H2')}>T2</button>
    <button class="outline" onmousedown={keep} onclick={() => cmd('formatBlock', 'H3')}>T3</button>
    <button class="outline" onmousedown={keep} onclick={() => cmd('formatBlock', 'P')}>¶</button>
    <button class="icon outline" title="Citation" onmousedown={keep} onclick={() => cmd('formatBlock', 'BLOCKQUOTE')}><Icon name="quote" size={16} /></button>
  </div>
  <div class="row wrap">
    <button class="icon" title="Gras (⌘B)" onmousedown={keep} onclick={() => cmd('bold')}><Icon name="bold" size={16} /></button>
    <button class="icon" title="Italique (⌘I)" onmousedown={keep} onclick={() => cmd('italic')}><Icon name="italic" size={16} /></button>
    <button class="icon" title="Souligné (⌘U)" onmousedown={keep} onclick={() => cmd('underline')}><Icon name="underline" size={16} /></button>
    <button class="icon" title="Barré" onmousedown={keep} onclick={() => cmd('strikeThrough')}><Icon name="strike" size={16} /></button>
    <button class="icon" title="Liste à puces" onmousedown={keep} onclick={() => cmd('insertUnorderedList')}><Icon name="listUl" size={16} /></button>
    <button class="icon" title="Liste numérotée" onmousedown={keep} onclick={() => cmd('insertOrderedList')}><Icon name="listOl" size={16} /></button>
  </div>
  <div class="row wrap">
    <button class="icon" title="Aligner à gauche" onmousedown={keep} onclick={() => cmd('justifyLeft')}><Icon name="tAlignLeft" size={16} /></button>
    <button class="icon" title="Centrer" onmousedown={keep} onclick={() => cmd('justifyCenter')}><Icon name="tAlignCenter" size={16} /></button>
    <button class="icon" title="Aligner à droite" onmousedown={keep} onclick={() => cmd('justifyRight')}><Icon name="tAlignRight" size={16} /></button>
    <input
      type="color"
      title="Couleur du texte sélectionné"
      value={color}
      onpointerdown={saveRange}
      onchange={applyColor}
    />
    <button class="icon" title="Lien" onmousedown={(e) => { keep(e); saveRange(); }} onclick={() => (showLink = !showLink)}><Icon name="link" size={16} /></button>
    <button class="outline" title="Effacer la mise en forme" onmousedown={keep} onclick={() => cmd('removeFormat')}>Aa×</button>
  </div>
  {#if showLink}
    <form class="row" onsubmit={applyLink}>
      <input bind:value={linkUrl} placeholder="https://… ou #/2 (vide = retirer)" />
      <button class="outline" type="submit">OK</button>
    </form>
  {/if}
  <p class="muted hint">Échap ou clic hors du texte pour terminer.</p>
</div>

<style>
  .wrap {
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: 6px;
  }
  form input {
    flex: 1;
  }
  .hint {
    font-size: 12px;
  }
</style>
