<script lang="ts">
  import { getConfig, getPresets, getTheme, hasOwnConfig, isStudioDeck, setConfig, setTheme, TRANSITIONS, TRANSITION_SPEEDS } from '../../core/deck';
  import { COLOR_PRESETS, FONT_PRESETS, type ThemeVars } from '../../core/theme';
  import { doc, run, saveCustomCss, toast, ui } from '../state.svelte';
  import { toHex, val } from './fields';
  import Modal from './Modal.svelte';

  // Un deck écrit à la main ne charge ni gui.css, ni #reveal-config, ni custom.css : rien ici ne l'atteindrait.
  const studio = $derived.by(() => (ui.version, isStudioDeck(doc())));
  const theme = $derived.by(() => (ui.version, getTheme(doc())));
  const presets = $derived.by(() => (ui.version, getPresets(doc())));
  const cfg = $derived.by(() => (ui.version, getConfig(doc())));
  // Deck qui se configure lui-même (Reveal.initialize) : ses transitions se règlent dans son script.
  const ownConfig = $derived.by(() => (ui.version, hasOwnConfig(doc())));

  let tab = $state<'theme' | 'transitions' | 'css'>('theme');
  let css = $state(ui.customCss);

  function color(k: keyof ThemeVars, v: string) {
    run((d) => setTheme(d, { [k]: v }, { colors: '' }), `theme-${k}`);
  }

  async function applyCss() {
    try {
      await saveCustomCss(css);
      toast('CSS enregistré');
    } catch (e) {
      toast(`Erreur : ${(e as Error).message}`);
    }
  }
</script>

<Modal title="Style" width={620} onclose={() => (ui.dialog = null)}>
  {#if !studio}
    <p class="muted">
      Ce deck a son propre thème (les feuilles de style de son <code>&lt;head&gt;</code>) : couleurs, polices,
      transitions et CSS se modifient dans ces fichiers. L'éditeur les affiche tels quels.
    </p>
  {:else}
  <div class="tabs" role="tablist">
    <button role="tab" aria-selected={tab === 'theme'} class:active={tab === 'theme'} onclick={() => (tab = 'theme')}>Couleurs et polices</button>
    <button role="tab" aria-selected={tab === 'transitions'} class:active={tab === 'transitions'} onclick={() => (tab = 'transitions')}>Transitions</button>
    <button role="tab" aria-selected={tab === 'css'} class:active={tab === 'css'} onclick={() => (tab = 'css')}>CSS personnalisé</button>
  </div>

  {#if tab === 'theme'}
    <div class="section-title">Couleurs</div>
    <div class="swatches">
      {#each COLOR_PRESETS as p}
        <button
          class="swatch"
          class:active={presets.colors === p.id}
          title={p.label}
          style:background={p.bg}
          style:color={p.heading}
          onclick={() => run((d) => setTheme(d, { bg: p.bg, text: p.text, heading: p.heading, accent: p.accent }, { colors: p.id }))}
        >
          Aa<span style:background={p.accent}></span>
        </button>
      {/each}
    </div>
    <div class="custom">
      {#each [['bg', 'Fond'], ['text', 'Texte'], ['heading', 'Titres'], ['accent', 'Accent']] as [k, label]}
        <label>
          <input type="color" value={toHex(theme[k as keyof ThemeVars])} oninput={(e) => color(k as keyof ThemeVars, val(e))} />
          {label}
        </label>
      {/each}
    </div>

    <div class="section-title">Polices (titres / texte)</div>
    <div class="fonts">
      {#each FONT_PRESETS as f}
        <button
          class="font outline"
          class:active={presets.fonts === f.id}
          onclick={() => run((d) => setTheme(d, { 'font-heading': f.heading, 'font-body': f.body }, { fonts: f.id }))}
        >
          <span style:font-family={f.heading} class="h">Titre</span>
          <span style:font-family={f.body}>{f.label}</span>
        </button>
      {/each}
    </div>
  {:else if tab === 'transitions'}
    {#if ownConfig}
      <p class="muted">Ce deck se configure lui-même (appel <code>Reveal.initialize</code>) : ses transitions se règlent dans ce script.</p>
    {/if}
    <fieldset class="cfg" disabled={ownConfig}>
    <div class="field">
      <label for="tr">Transition</label>
      <select id="tr" value={cfg.transition} onchange={(e) => run((d) => setConfig(d, { transition: val(e) }))}>
        {#each TRANSITIONS as t}<option value={t}>{t}</option>{/each}
      </select>
    </div>
    <div class="field">
      <label for="sp">Vitesse</label>
      <select id="sp" value={cfg.transitionSpeed} onchange={(e) => run((d) => setConfig(d, { transitionSpeed: val(e) }))}>
        {#each TRANSITION_SPEEDS as t}<option value={t}>{t}</option>{/each}
      </select>
    </div>
    <div class="field">
      <label for="bt">Fond</label>
      <select id="bt" value={cfg.backgroundTransition} onchange={(e) => run((d) => setConfig(d, { backgroundTransition: val(e) }))}>
        {#each TRANSITIONS as t}<option value={t}>{t}</option>{/each}
      </select>
    </div>
    </fieldset>
    <p class="muted">Chaque slide peut remplacer ces valeurs dans ses réglages (barre de droite).</p>
  {:else}
    <p class="muted">Enregistré dans <code>custom.css</code>, chargé après le thème. Les blocs ont la classe <code>.sl-block</code>, leur contenu <code>.sl-block-content</code>.</p>
    <textarea class="css" spellcheck="false" bind:value={css}></textarea>
    <div class="row end">
      <button class="primary" disabled={css === ui.customCss} onclick={applyCss}>Appliquer</button>
    </div>
  {/if}
  {/if}
</Modal>

<style>
  .cfg {
    border: 0;
    padding: 0;
    margin: 0;
    min-width: 0;
  }
  .cfg:disabled {
    opacity: 0.5;
  }
  .tabs {
    display: flex;
    gap: 4px;
    border-bottom: 1px solid var(--border);
    margin-bottom: 8px;
  }
  .tabs button {
    border-radius: var(--radius) var(--radius) 0 0;
  }
  .swatches {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
    gap: 8px;
  }
  .swatch {
    position: relative;
    height: 48px;
    border: 1px solid var(--border);
    font: 700 16px/1 Montserrat, sans-serif;
    overflow: hidden;
  }
  .swatch span {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 6px;
  }
  .swatch.active {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  .custom {
    display: flex;
    gap: 16px;
    margin-top: 10px;
    flex-wrap: wrap;
  }
  .custom label {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .fonts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .font {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    padding: 8px 10px;
  }
  .font .h {
    font-size: 20px;
    font-weight: 700;
  }
  .css {
    width: 100%;
    height: 280px;
    font: 12px/1.45 ui-monospace, Menlo, monospace;
  }
  .end {
    justify-content: flex-end;
    margin-top: 8px;
  }
</style>
