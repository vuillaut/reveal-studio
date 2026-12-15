<script lang="ts">
  import { onDestroy } from 'svelte';
  import { blockType, findBlock } from '../../core/deck';
  import {
    closeDeck,
    copySelection,
    deleteSelection,
    duplicateSelection,
    editor,
    groupSelection,
    hasEditor,
    insertImage,
    navigate,
    nudge,
    openDeck,
    pasteClipboard,
    reorder,
    saveNow,
    selectAll,
    setFragmentMode,
    toggleLockSelection,
    toggleSlideClip,
    toggleSlideHidden,
    ui,
    ungroupSelection,
    doc,
  } from '../state.svelte';
  import Arrange from './Arrange.svelte';
  import Canvas from './Canvas.svelte';
  import ExportDialog from './ExportDialog.svelte';
  import FragmentsPanel from './FragmentsPanel.svelte';
  import LayersPanel from './LayersPanel.svelte';
  import LayoutDialog from './LayoutDialog.svelte';
  import MarkdownDialog from './MarkdownDialog.svelte';
  import NotesPanel from './NotesPanel.svelte';
  import RightBar from './RightBar.svelte';
  import SettingsDialog from './SettingsDialog.svelte';
  import ShortcutsDialog from './ShortcutsDialog.svelte';
  import Sidebar from './Sidebar.svelte';
  import SlidePanel from './SlidePanel.svelte';
  import StyleDialog from './StyleDialog.svelte';
  import ToolPanel from './ToolPanel.svelte';

  let { id }: { id: string } = $props();
  let ready = $state(false);
  let error = $state('');
  let canvas: ReturnType<typeof Canvas> | undefined = $state();

  // Les chemins relatifs du deck (media/…) se résolvent depuis son dossier.
  const base = document.createElement('base');
  base.href = `/decks/${encodeURIComponent(id)}/`;
  document.head.prepend(base);

  openDeck(id)
    .then(() => {
      ready = true;
      document.title = `${document.querySelector('title')?.textContent || 'Reveal Studio'}`;
    })
    .catch((e) => (error = (e as Error).message));

  onDestroy(() => {
    base.remove();
    closeDeck();
  });

  function inField(e: Event): boolean {
    const t = e.composedPath()[0] as HTMLElement | undefined;
    if (!t || !(t instanceof HTMLElement)) return false;
    return t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName);
  }

  function onKey(e: KeyboardEvent) {
    if (!ready) return;
    const meta = e.metaKey || e.ctrlKey;
    const k = e.key.toLowerCase();

    if (meta && k === 's') {
      e.preventDefault();
      saveNow();
      return;
    }
    if (ui.editingId) {
      if (e.key === 'Escape') {
        e.preventDefault();
        canvas?.commitEdit();
      }
      return;
    }
    if (ui.dialog) {
      if (e.key === 'Escape') ui.dialog = null;
      return;
    }
    if (inField(e)) return;

    const handled = () => e.preventDefault();

    if (meta && k === 'z') return handled(), e.shiftKey ? editor().redo() : editor().undo();
    if (meta && k === 'y') return handled(), editor().redo();
    if (meta && k === 'd') return handled(), duplicateSelection();
    if (meta && k === 'a') return handled(), selectAll();
    if (meta && k === 'g') return handled(), e.shiftKey ? ungroupSelection() : groupSelection();
    if (meta && k === 'l') return handled(), toggleLockSelection();
    if (meta && k === 'p') return handled(), setFragmentMode(!ui.fragmentMode);
    if (meta && e.shiftKey && k === 'm') return handled(), (ui.dialog = 'markdown');
    if (meta && (e.code === 'BracketRight' || e.code === 'BracketLeft')) {
      handled();
      const up = e.code === 'BracketRight';
      return reorder(e.shiftKey ? (up ? 'front' : 'back') : up ? 'forward' : 'backward');
    }
    if (meta && (k === '=' || k === '+')) return handled(), canvas?.zoomBy(1.25);
    if (meta && k === '-') return handled(), canvas?.zoomBy(1 / 1.25);
    if (meta && k === '0') return handled(), canvas?.zoomFit();
    if (e.altKey && e.code === 'KeyH') return handled(), toggleSlideHidden();
    if (e.altKey && e.shiftKey && e.code === 'KeyS') return handled(), (ui.panel = ui.panel === 'slide' ? null : 'slide');
    if (e.altKey && e.shiftKey && e.code === 'KeyC') return handled(), toggleSlideClip();
    if (meta) return;

    if (e.key === '?') return handled(), (ui.dialog = 'shortcuts');
    if (e.key === 'Delete' || e.key === 'Backspace') return handled(), deleteSelection();
    if (e.key === 'Enter' && ui.selection.length === 1) {
      const b = findBlock(doc(), ui.selection[0]);
      if (b && ['text', 'html'].includes(blockType(b))) return handled(), canvas?.startEdit(ui.selection[0]);
    }
    if (e.key === 'Escape') {
      handled();
      if (ui.fragmentMode) return setFragmentMode(false);
      if (ui.arrange) return (ui.arrange = false);
      if (ui.selection.length) return (ui.selection = []);
      return (ui.arrange = true);
    }
    const arrows: Record<string, [number, number, 'left' | 'right' | 'up' | 'down']> = {
      ArrowLeft: [-1, 0, 'left'],
      ArrowRight: [1, 0, 'right'],
      ArrowUp: [0, -1, 'up'],
      ArrowDown: [0, 1, 'down'],
    };
    const a = arrows[e.key];
    if (a) {
      handled();
      if (ui.selection.length && !ui.arrange) {
        const step = e.shiftKey ? 10 : 1;
        nudge(a[0] * step, a[1] * step);
      } else navigate(a[2]);
    }
  }

  function onCopy(e: ClipboardEvent) {
    if (!ready || ui.editingId || inField(e) || ui.dialog) return;
    const text = copySelection(false);
    e.clipboardData?.setData('text/plain', text);
    e.preventDefault();
  }

  function onCut(e: ClipboardEvent) {
    if (!ready || ui.editingId || inField(e) || ui.dialog) return;
    const text = copySelection(true);
    e.clipboardData?.setData('text/plain', text);
    e.preventDefault();
  }

  function onPaste(e: ClipboardEvent) {
    if (!ready || ui.editingId || inField(e) || ui.dialog) return;
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (files.length) {
      e.preventDefault();
      files.forEach((f) => insertImage(f));
      return;
    }
    if (pasteClipboard()) e.preventDefault();
  }

  function onBeforeUnload(e: BeforeUnloadEvent) {
    if (hasEditor() && ui.saveState !== 'saved') {
      saveNow();
      e.preventDefault();
    }
  }
</script>

<svelte:window onkeydown={onKey} oncopy={onCopy} oncut={onCut} onpaste={onPaste} onbeforeunload={onBeforeUnload} />

{#if error}
  <div class="center">
    <p>Impossible d'ouvrir « {id} » : {error}</p>
    <button class="outline" onclick={() => (location.hash = '#/')}>Retour à la liste</button>
  </div>
{:else if !ready}
  <div class="center muted">Chargement…</div>
{:else}
  <div class="editor">
    <Sidebar />
    <ToolPanel />
    <main>
      <Canvas bind:this={canvas} />
      {#if ui.arrange}<Arrange />{/if}
      {#if ui.warnings.length}
        <div class="warnings" role="status">
          <strong>À l'ouverture (rien n'est écrit avant votre première modification) :</strong>
          <ul>{#each [...new Set(ui.warnings)] as w}<li>{w}</li>{/each}</ul>
          <button class="outline" onclick={() => (ui.warnings = [])}>OK</button>
        </div>
      {/if}
      {#if ui.toast}<div class="toast" role="status">{ui.toast}</div>{/if}
    </main>
    {#if ui.panel}
      <aside class="panel">
        {#if ui.panel === 'slide'}<SlidePanel />
        {:else if ui.panel === 'notes'}<NotesPanel />
        {:else if ui.panel === 'layers'}<LayersPanel />
        {:else if ui.panel === 'fragments'}<FragmentsPanel />{/if}
      </aside>
    {/if}
    <RightBar />
  </div>

  {#if ui.dialog === 'settings'}<SettingsDialog />
  {:else if ui.dialog === 'style'}<StyleDialog />
  {:else if ui.dialog === 'markdown'}<MarkdownDialog />
  {:else if ui.dialog === 'export'}<ExportDialog />
  {:else if ui.dialog === 'shortcuts'}<ShortcutsDialog />
  {:else if ui.dialog === 'layout'}<LayoutDialog />{/if}
{/if}

<style>
  .editor {
    display: flex;
    height: 100%;
  }
  main {
    position: relative;
    flex: 1;
    min-width: 0;
    display: flex;
  }
  .panel {
    width: 280px;
    flex: none;
    background: var(--panel);
    border-left: 1px solid var(--border);
    padding: 10px 12px;
    overflow-y: auto;
  }
  .center {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 12px;
    align-items: center;
    justify-content: center;
  }
  .warnings {
    position: absolute;
    top: 10px;
    left: 10px;
    max-width: 420px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-left: 4px solid #f59e0b;
    border-radius: var(--radius);
    padding: 10px 12px;
    box-shadow: var(--shadow);
    z-index: 30;
  }
  .warnings ul {
    margin: 6px 0;
    padding-left: 18px;
  }
  .toast {
    position: absolute;
    bottom: 56px;
    left: 50%;
    transform: translateX(-50%);
    background: var(--text);
    color: var(--panel);
    padding: 8px 14px;
    border-radius: 20px;
    z-index: 40;
  }
</style>
