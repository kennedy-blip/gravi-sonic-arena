<script context="module">
  export const prerender = true;
</script>

<script>
  import OrbitalSlingshotArena from '$lib/components/OrbitalSlingshotArena.svelte';
  import CymaticResonanceArena from '$lib/components/CymaticResonanceArena.svelte';
  import NavierPlasmaLabyrinth from '$lib/components/NavierPlasmaLabyrinth.svelte';
  import NeuroReflexColosseum from '$lib/components/NeuroReflexColosseum.svelte';
  import ForgeArchitectReplay from '$lib/components/ForgeArchitectReplay.svelte';
  import VirtualGamepadOverlay from '$lib/components/VirtualGamepadOverlay.svelte';
  import ApkDownloadModal from '$lib/components/ApkDownloadModal.svelte';
  import PolyglotInspectorModal from '$lib/components/PolyglotInspectorModal.svelte';
  import { onMount } from 'svelte';
  import { startSynth, stopSynth } from '$lib/engines/proceduralSynthEngine.js';

  const modes = [
    { id: 'orbital', title: 'Orbital Navigator', subtitle: 'N-body gravity · energy beacon collection', tag: '01', icon: '◉' },
    { id: 'cymatic', title: 'Cymatic Resonance', subtitle: 'Standing waves · harmonic control', tag: '02', icon: '∿' },
    { id: 'fluid', title: 'Plasma Labyrinth', subtitle: 'Stable fluids · gyro gimbal', tag: '03', icon: '⌁' },
    { id: 'reflex', title: 'Neuro-Reflex Signal Arena', subtitle: '65 ms signal catches · adaptive focus director', tag: '04', icon: '✳' },
    { id: 'forge', title: 'Forge & Replay Vault', subtitle: 'WFC levels · deterministic ghosts', tag: '05', icon: '⌘' }
  ];

  let selected = 'orbital';
  let touchEnabled = false;
  let phonePreview = false;
  let apkOpen = false;
  let inspectorOpen = false;
  let audioEnabled = false;
  let theme = 'singularity';
  let online = true;
  let savedScore = 0;
  let sessionCount = 0;
  let notice = '';

  $: activeMode = modes.find((mode) => mode.id === selected) || modes[0];

  onMount(() => {
    online = navigator.onLine;
    const updateOnline = () => online = navigator.onLine;
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    const value = Number(localStorage.getItem('gsa-best-score') || 0);
    savedScore = Number.isFinite(value) ? value : 0;
    sessionCount = Number(localStorage.getItem('gsa-sessions') || 0) + 1;
    localStorage.setItem('gsa-sessions', String(sessionCount));
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  });

  function setTheme(next) {
    theme = next;
    document.documentElement.dataset.theme = next;
    localStorage.setItem('gsa-theme', next);
  }

  function setMode(id) {
    selected = id;
    notice = '';
  }

  function onScore(event) {
    const score = Number(event.detail?.score || 0);
    if (score > savedScore) {
      savedScore = score;
      localStorage.setItem('gsa-best-score', String(score));
    }
  }
</script>

<svelte:head>
  <meta name="description" content="Five interconnected physics-driven game modes. Built for mouse, keyboard, gamepad and touch." />
</svelte:head>

<div class="app-shell">
  <div class="ambient ambient-a"></div><div class="ambient ambient-b"></div>
  <header class="topbar">
    <a class="brand" href="/" aria-label="Gravi-Sonic Arena home">
      <span class="brand-mark"><span></span><span></span><span></span></span>
      <span><strong>GRAVI-SONIC</strong><small>ARENA / DAY 35</small></span>
    </a>
    <div class="system-status">
      <span class:offline={!online} class="status-pill"><i></i>{online ? 'LOCAL SYSTEM READY' : 'OFFLINE MODE'}</span>
      <span class="status-pill muted"><i></i>120 HZ SIM CLOCK</span>
      <span class="status-pill muted desktop-only"><i></i>WEBGL / CANVAS</span>
    </div>
    <div class="top-actions">
      <button class="icon-button" title="Switch theme" aria-label="Switch theme" on:click={() => setTheme(theme === 'singularity' ? 'daylight' : theme === 'daylight' ? 'crt' : theme === 'crt' ? 'eco' : 'singularity')}>◐</button>
      <button class="outline-button" on:click={() => apkOpen = true}>↓ <span>ANDROID APK</span></button>
      <button class="admin-button" on:click={() => inspectorOpen = true}>ENGINE <span>↗</span></button>
    </div>
  </header>

  <main>
    <section class="hero">
      <div class="hero-copy">
        <div class="eyebrow"><span class="eyebrow-line"></span> PHYSICS-DRIVEN ARCADE SYSTEM <span class="eyebrow-dot"></span> BUILD 3501</div>
        <h1>MASTER THE<br /><em>FIELD.</em></h1>
        <p class="hero-description">Five experimental arenas. One deterministic physics core. Bend gravity, sculpt sound, steer plasma and turn precision into power.</p>
        <div class="hero-actions">
          <button class="primary-button" on:click={() => document.getElementById('arena')?.scrollIntoView({ behavior: 'smooth' })}>ENTER THE ARENA <span>↗</span></button>
          <button class="text-button" on:click={() => { audioEnabled = !audioEnabled; if (audioEnabled) startSynth().then((ok) => notice = ok ? 'Procedural audio enabled.' : 'Audio unavailable on this browser.'); else { stopSynth(); notice = 'Audio muted.'; } }}>♫ {audioEnabled ? 'AUDIO ON' : 'ENABLE AUDIO'}</button>
        </div>
      </div>
      <div class="hero-orbit" aria-hidden="true">
        <div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="orbit orbit-three"></div>
        <div class="planet planet-core"></div><div class="planet planet-small"></div><div class="planet planet-pink"></div>
        <div class="orbit-label label-a">G / 6.67e−11</div><div class="orbit-label label-b">RESONANCE // 03</div><div class="orbit-cross">+</div>
      </div>
      <div class="hero-footer"><span>EST. 2026 / EXPERIMENTAL ARCADE</span><span>MERU • EARTH / 00° 03′ N</span></div>
    </section>

    <section class="stat-strip" aria-label="Session statistics">
      <div><small>PERSONAL BEST</small><strong>{savedScore.toLocaleString()}</strong><span>LOCAL RECORD</span></div>
      <div><small>SESSION INDEX</small><strong>{String(sessionCount).padStart(2, '0')}</strong><span>THIS DEVICE</span></div>
      <div><small>SIMULATION RATE</small><strong>120<span class="unit">HZ</span></strong><span>FIXED TIMESTEP</span></div>
      <div><small>ENGINE STATUS</small><strong class="live-value">NOMINAL</strong><span>7 JS MODULES</span></div>
    </section>

    <section class="arena-section" id="arena">
      <div class="section-heading">
        <div><div class="eyebrow"><span class="eyebrow-line"></span> SELECT YOUR EXPERIMENT</div><h2>THE <em>ARENAS</em></h2></div>
        <div class="heading-meta"><span>01 — 05</span><span class="heading-rule"></span><span>LIVE SIMULATION</span></div>
      </div>
      <div class="arena-layout">
        <nav class="mode-list" aria-label="Game modes">
          {#each modes as mode}
            <button class:active={selected === mode.id} class="mode-card" on:click={() => setMode(mode.id)}>
              <span class="mode-number">{mode.tag}</span><span class="mode-icon">{mode.icon}</span>
              <span class="mode-info"><strong>{mode.title}</strong><small>{mode.subtitle}</small></span>
              <span class="mode-arrow">↗</span>
            </button>
          {/each}
          <div class="mode-footer"><span class="pulse-dot"></span> ALL SYSTEMS PLAYABLE <small>OFFLINE READY</small></div>
        </nav>

        <div class="arena-panel">
          <div class="arena-panel-head">
            <div><span class="live-indicator"><i></i> LIVE SESSION</span><h3>{activeMode.title}</h3><p>{activeMode.subtitle}</p></div>
            <div class="panel-tools">
              <button class:chosen={phonePreview} class="tiny-toggle" on:click={() => phonePreview = !phonePreview}>{phonePreview ? 'DESKTOP' : 'PHONE PREVIEW'}</button>
              <button class:chosen={touchEnabled} class="tiny-toggle" on:click={() => touchEnabled = !touchEnabled}>⌖ TOUCH HUD</button>
            </div>
          </div>
          <div class:phone-frame={phonePreview} class="viewport-wrap">
            {#if selected === 'orbital'}<OrbitalSlingshotArena on:score={onScore} />{/if}
            {#if selected === 'cymatic'}<CymaticResonanceArena on:score={onScore} />{/if}
            {#if selected === 'fluid'}<NavierPlasmaLabyrinth on:score={onScore} />{/if}
            {#if selected === 'reflex'}<NeuroReflexColosseum on:score={onScore} />{/if}
            {#if selected === 'forge'}<ForgeArchitectReplay on:score={onScore} />{/if}
            {#if touchEnabled}<VirtualGamepadOverlay />{/if}
            {#if phonePreview}<div class="phone-frame-label">390 × 844 / DEVICE PREVIEW</div>{/if}
          </div>
          <div class="arena-panel-foot"><span><i class="mini-led"></i> SIMULATION RUNNING</span><span>FIXED DT 8.333 MS</span><span>INPUT: POINTER / WASD / GAMEPAD</span></div>
        </div>
      </div>
    </section>

    <section class="systems-section">
      <div class="section-heading compact"><div><div class="eyebrow"><span class="eyebrow-line"></span> SYSTEMS ARCHITECTURE</div><h2>BUILT ON <em>REAL MATH.</em></h2></div><span class="heading-meta">ENGINE STACK / 07</span></div>
      <div class="systems-grid">
        <article><span class="system-index">01 / GRAVITY</span><div class="system-glyph">◉</div><h3>YOSHIDA INTEGRATOR</h3><p>Symplectic orbital stepping, n-body attraction, relativistic-style perturbation and Lagrange zone visualization.</p><span class="system-tag">ORBITAL DYNAMICS</span></article>
        <article><span class="system-index">02 / ACOUSTICS</span><div class="system-glyph">∿</div><h3>CHLADNI MODES</h3><p>Standing-wave eigenmodes and a potential-gradient field herd particles toward nodal structures.</p><span class="system-tag">RESONANCE FIELD</span></article>
        <article><span class="system-index">03 / FLUIDS</span><div class="system-glyph">⌁</div><h3>STABLE FLUIDS</h3><p>Grid-based velocity advection, pressure projection and vorticity-informed plasma motion.</p><span class="system-tag">NAVIER–STOKES</span></article>
        <article><span class="system-index">04 / REACTION</span><div class="system-glyph">✳</div><h3>ADAPTIVE DIRECTOR</h3><p>Deterministic projectile patterns, timing windows and performance-aware difficulty adjustment.</p><span class="system-tag">NEURO-REFLEX</span></article>
        <article><span class="system-index">05 / CREATION</span><div class="system-glyph">⌘</div><h3>WFC + GHOST VAULT</h3><p>Seeded level generation, path verification, fixed-tick input capture and shareable challenge codes.</p><span class="system-tag">DETERMINISTIC TOOLS</span></article>
      </div>
    </section>

    <section class="bottom-band">
      <div><div class="eyebrow"><span class="eyebrow-line"></span> YOUR DEVICE. YOUR RULES.</div><h2>PLAY ON YOUR<br /><em>OWN FREQUENCY.</em></h2></div>
      <div class="bottom-details"><p>Designed for keyboard, pointer, gamepad and mobile touch. Microphone and motion controls are optional; every mode has a silent on-screen fallback.</p><div class="capabilities"><span>⌨ KEYBOARD</span><span>◉ GAMEPAD</span><span>☝ MULTI-TOUCH</span><span>∿ AUDIO OPTIONAL</span></div></div>
    </section>
  </main>

  <footer class="footer"><span>GRAVI-SONIC ARENA © 2026</span><span>BUILT FOR CURIOSITY. POWERED BY PHYSICS.</span><span>V1.0.0 / DAY 35</span></footer>
</div>

{#if apkOpen}<ApkDownloadModal on:close={() => apkOpen = false} />{/if}
{#if inspectorOpen}<PolyglotInspectorModal on:close={() => inspectorOpen = false} />{/if}
