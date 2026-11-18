<script lang="ts">
  import { getSlideSettings, setSlideSettings, TRANSITIONS, TRANSITION_SPEEDS, type SlideSettings } from '../../core/deck';
  import { currentSlide, run, ui, uploadFile } from '../state.svelte';
  import { checked, num, toHex, val } from './fields';

  const s = $derived.by(() => {
    ui.version;
    const sl = currentSlide();
    return sl ? getSlideSettings(sl) : null;
  });

  function set(p: Partial<SlideSettings>, key?: string) {
    const id = ui.slideId;
    run((d) => {
      const sl = d.querySelector(`section[data-slide-id="${id}"]`);
      if (sl) setSlideSettings(sl, p);
    }, key ? `${key}:${id}` : undefined);
  }

  let file: HTMLInputElement | undefined = $state();
  async function onImage(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (f) set({ backgroundImage: await uploadFile(f) });
  }
</script>

{#if s}
  <h3>Slide</h3>
  <div class="field">
    <label for="sn">Nom</label>
    <input id="sn" placeholder="pour les liens internes" value={s.name} onchange={(e) => set({ name: val(e) })} />
  </div>
  <div class="field">
    <label for="st">Transition</label>
    <select id="st" value={s.transition} onchange={(e) => set({ transition: val(e) })}>
      <option value="">Par défaut</option>
      {#each TRANSITIONS as t}<option value={t}>{t}</option>{/each}
    </select>
  </div>
  <div class="field">
    <label for="ss">Vitesse</label>
    <select id="ss" value={s.transitionSpeed} onchange={(e) => set({ transitionSpeed: val(e) })}>
      <option value="">Par défaut</option>
      {#each TRANSITION_SPEEDS as t}<option value={t}>{t}</option>{/each}
    </select>
  </div>
  <div class="field">
    <label for="sbt">Trans. fond</label>
    <select id="sbt" value={s.backgroundTransition} onchange={(e) => set({ backgroundTransition: val(e) })}>
      <option value="">Par défaut</option>
      {#each TRANSITIONS as t}<option value={t}>{t}</option>{/each}
    </select>
  </div>
  <div class="field">
    <label for="sa">Auto (s)</label>
    <input id="sa" type="number" min="0" step="0.5" placeholder="désactivé" value={s.autoSlide ?? ''} oninput={(e) => set({ autoSlide: num(e) || null }, 'autoslide')} />
  </div>
  <div class="field">
    <label for="sc">Rogner</label>
    <input id="sc" type="checkbox" checked={s.clip} onchange={(e) => set({ clip: checked(e) })} />
  </div>
  <div class="field">
    <label for="sh">Masquée</label>
    <input id="sh" type="checkbox" checked={s.hidden} onchange={(e) => set({ hidden: checked(e) })} />
  </div>
  <div class="field">
    <label for="sl">Verrouillée</label>
    <input id="sl" type="checkbox" checked={s.locked} onchange={(e) => set({ locked: checked(e) })} />
  </div>

  <h3>Fond</h3>
  <div class="field">
    <label for="bc">Couleur</label>
    <div class="row">
      <input id="bc" type="color" value={toHex(s.backgroundColor, '#ffffff')} oninput={(e) => set({ backgroundColor: val(e) }, 'bgcolor')} />
      {#if s.backgroundColor}<button class="outline" onclick={() => set({ backgroundColor: '' })}>Thème</button>{/if}
    </div>
  </div>
  <div class="field">
    <span class="lbl">Image</span>
    <div class="row">
      <button class="outline" onclick={() => file?.click()}>{s.backgroundImage ? 'Remplacer…' : 'Choisir…'}</button>
      {#if s.backgroundImage}<button class="outline danger" onclick={() => set({ backgroundImage: '' })}>Retirer</button>{/if}
    </div>
  </div>
  {#if s.backgroundImage}
    <div class="field">
      <label for="bs">Taille</label>
      <select id="bs" value={s.backgroundSize} onchange={(e) => set({ backgroundSize: val(e) })}>
        <option value="cover">Couvrir</option>
        <option value="contain">Contenir</option>
        <option value="original">Taille d'origine</option>
      </select>
    </div>
  {/if}
  <input bind:this={file} type="file" accept="image/*" hidden onchange={onImage} />
{/if}

<style>
  h3 {
    font-size: 13px;
    margin: 4px 0 8px;
  }
  h3:not(:first-child) {
    margin-top: 18px;
  }
  .lbl {
    font-size: 12px;
    color: var(--muted);
  }
</style>
