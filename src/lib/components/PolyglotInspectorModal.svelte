<script>
  import { createEventDispatcher } from 'svelte';
  const dispatch = createEventDispatcher();
  const modules = [
    ['Yoshida orbital engine', 'ACTIVE'],
    ['Chladni acoustic field', 'ACTIVE'],
    ['Stable-fluid grid solver', 'ACTIVE'],
    ['Neuro-reflex director', 'ACTIVE'],
    ['Seeded WFC + replay recorder', 'ACTIVE'],
    ['IndexedDB offline vault', 'ACTIVE'],
    ['WebGL2 shader source', 'GPU ENHANCEMENT'],
    ['Native sensor / haptic plugins', 'ANDROID BUILD'],
    ['Python verification reference', 'SERVER / REFERENCE']
  ];
</script>

<div class="modal-backdrop" role="presentation" on:click={(event) => event.target === event.currentTarget && dispatch('close')}>
  <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="inspector-title">
    <div class="modal-head">
      <div><div class="eyebrow"><span class="eyebrow-line"></span> ENGINE ARCHITECT / INSPECTOR</div><h3 id="inspector-title">RUNTIME INVENTORY</h3><p>JavaScript-first source map and capability status.</p></div>
      <button class="close-button" on:click={() => dispatch('close')}>✕</button>
    </div>
    <ul class="inspector-list">
      {#each modules as item}<li><span>{item[0]}</span><b>{item[1]}</b></li>{/each}
    </ul>
    <p class="modal-copy">The interactive arena renderer currently uses a Canvas 2D gameplay layer with fixed 120 Hz simulation updates. The GLSL files are included as GPU shader source assets; this build does not claim the entire scene is rendered in WebGL2. Hardware sensor and haptic integration requires a native Android build and device permission grants.</p>
  </section>
</div>
