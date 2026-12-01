<script>
  import { createEventDispatcher, onMount } from 'svelte';
  const dispatch = createEventDispatcher();
  let available = false;
  let checking = true;
  let message = 'Checking for a compiled Android package…';
  const assetPath = '/downloads/gravi-sonic-arena-v1.0.0.apk';
  const releaseUrl = 'https://github.com/kennedy-blip/gravi-sonic-arena/releases/latest';
  onMount(async () => {
    try {
      const response = await fetch(assetPath, { method: 'HEAD', cache: 'no-store' });
      available = response.ok && (response.headers.get('content-type') || '').includes('application/vnd.android.package-archive');
      message = available ? 'A compiled package is available on this deployment.' : 'No APK is bundled with this deployment yet. The GitHub Actions build must complete first.';
    } catch {
      message = 'Package status could not be checked. Use the GitHub release page to see published builds.';
    } finally { checking = false; }
  });
</script>

<div class="modal-backdrop" role="presentation" on:click={(event) => event.target === event.currentTarget && dispatch('close')}>
  <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="apk-title">
    <div class="modal-head">
      <div><div class="eyebrow"><span class="eyebrow-line"></span> ANDROID / CAPACITOR 7</div><h3 id="apk-title">ANDROID DEPLOYMENT</h3><p>Package metadata and verified build availability.</p></div>
      <button class="close-button" on:click={() => dispatch('close')}>✕</button>
    </div>
    <div class="data-grid">
      <div><small>APPLICATION ID</small><strong>com.gravisonic.arena</strong></div>
      <div><small>VERSION</small><strong>v1.0.0 · DAY 35</strong></div>
      <div><small>ANDROID TARGET</small><strong>API 35 / CI GENERATED</strong></div>
      <div><small>BUILD TYPE</small><strong>DEBUG APK · RELEASE TAG BUILDS</strong></div>
    </div>
    <p class="modal-copy">{checking ? 'Checking package…' : message}</p>
    {#if available}
      <a class="modal-action" href={assetPath} download>DOWNLOAD COMPILED APK ↓</a>
    {:else}
      <a class="modal-action" href={releaseUrl} target="_blank" rel="noreferrer">OPEN GITHUB RELEASES ↗</a>
    {/if}
    <p class="modal-copy">For security, this interface does not synthesize a placeholder ZIP and call it an APK. A valid Android package is produced by the repository’s Gradle CI workflow.</p>
  </section>
</div>
