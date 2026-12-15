<script lang="ts">
  import { getConfig, getMeta, getTitle, hasOwnConfig, setConfig, setMeta, setTitle, type RevealConfig } from '../../core/deck';
  import { doc, run, ui } from '../state.svelte';
  import { checked, num, val } from './fields';
  import Modal from './Modal.svelte';

  const cfg = $derived.by(() => (ui.version, getConfig(doc())));
  const title = $derived.by(() => (ui.version, getTitle(doc())));
  const author = $derived.by(() => (ui.version, getMeta(doc(), 'author')));
  const description = $derived.by(() => (ui.version, getMeta(doc(), 'description')));

  const SIZES = [
    { label: '960 × 700 (par défaut)', w: 960, h: 700 },
    { label: '1280 × 720 (16:9)', w: 1280, h: 720 },
    { label: '1920 × 1080 (16:9)', w: 1920, h: 1080 },
    { label: '1024 × 768 (4:3)', w: 1024, h: 768 },
    { label: '1080 × 1080 (carré)', w: 1080, h: 1080 },
    { label: '720 × 1280 (portrait)', w: 720, h: 1280 },
  ];
  // Deck écrit à la main : il appelle lui-même Reveal.initialize, ces réglages n'auraient aucun effet.
  const own = $derived.by(() => (ui.version, hasOwnConfig(doc())));
  const sizeKey = $derived(SIZES.findIndex((s) => s.w === cfg.width && s.h === cfg.height));

  const setCfg = (p: Partial<RevealConfig>, key?: string) => run((d) => setConfig(d, p), key);
</script>

<Modal title="Réglages de la présentation" onclose={() => (ui.dialog = null)}>
  <div class="field">
    <label for="t">Titre</label>
    <input id="t" value={title} oninput={(e) => run((d) => setTitle(d, val(e)), 'title')} />
  </div>
  <div class="field">
    <label for="a">Auteur</label>
    <input id="a" value={author} oninput={(e) => run((d) => setMeta(d, 'author', val(e)), 'author')} />
  </div>
  <div class="field">
    <label for="desc">Description</label>
    <input id="desc" value={description} oninput={(e) => run((d) => setMeta(d, 'description', val(e)), 'desc')} />
  </div>

  {#if own}
    <p class="muted note">
      Ce deck se configure lui-même (appel à <code>Reveal.initialize</code> dans son HTML) : taille, navigation et
      transitions se règlent dans ce fichier. Valeurs lues : {cfg.width} × {cfg.height}.
    </p>
  {/if}
  <fieldset class="cfg" disabled={own}>
  <div class="section-title">Taille des slides</div>
  <div class="field">
    <label for="sz">Format</label>
    <select
      id="sz"
      value={sizeKey}
      onchange={(e) => {
        const s = SIZES[Number(val(e))];
        if (s) setCfg({ width: s.w, height: s.h });
      }}
    >
      {#each SIZES as s, i}<option value={i}>{s.label}</option>{/each}
      <option value={-1}>Personnalisé</option>
    </select>
  </div>
  <div class="field">
    <span class="lbl">Pixels</span>
    <div class="row">
      <input type="number" min="100" value={cfg.width} onchange={(e) => num(e) >= 100 && setCfg({ width: num(e) })} />
      ×
      <input type="number" min="100" value={cfg.height} onchange={(e) => num(e) >= 100 && setCfg({ height: num(e) })} />
    </div>
  </div>
  <p class="muted note">Changer la taille ne déplace pas les blocs : vérifiez la mise en page ensuite.</p>

  <div class="section-title">Présentation</div>
  <label class="check"><input type="checkbox" checked={cfg.controls} onchange={(e) => setCfg({ controls: checked(e) })} /> Flèches de navigation</label>
  <label class="check"><input type="checkbox" checked={cfg.progress} onchange={(e) => setCfg({ progress: checked(e) })} /> Barre de progression</label>
  <label class="check"><input type="checkbox" checked={!!cfg.slideNumber} onchange={(e) => setCfg({ slideNumber: checked(e) })} /> Numéros de slide</label>
  <label class="check"><input type="checkbox" checked={cfg.loop} onchange={(e) => setCfg({ loop: checked(e) })} /> Boucler à la fin</label>
  <label class="check"><input type="checkbox" checked={cfg.shuffle} onchange={(e) => setCfg({ shuffle: checked(e) })} /> Ordre aléatoire</label>
  <label class="check"><input type="checkbox" checked={cfg.rtl} onchange={(e) => setCfg({ rtl: checked(e) })} /> De droite à gauche (RTL)</label>
  <div class="field">
    <label for="as">Auto-slide (s)</label>
    <input id="as" type="number" min="0" step="0.5" value={cfg.autoSlide ? cfg.autoSlide / 1000 : ''} placeholder="désactivé" oninput={(e) => setCfg({ autoSlide: Math.round((num(e) || 0) * 1000) }, 'autoslide')} />
  </div>
  </fieldset>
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
  .check {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--text);
    margin: 6px 0;
  }
  .lbl {
    font-size: 12px;
    color: var(--muted);
  }
  .row input {
    width: 90px;
  }
  .note {
    font-size: 12px;
    margin: 2px 0 0;
  }
</style>
