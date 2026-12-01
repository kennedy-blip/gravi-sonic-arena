<script>
  import { onMount, createEventDispatcher } from 'svelte';
  import WebGL2Backdrop from './WebGL2Backdrop.svelte';
  import { createGravityState, stepGravity, lagrangePoints, trajectoryPreview, resetShip } from '$lib/engines/nbodyGravityEngine.js';
  import { createCymaticState, stepCymatic, chladni, setHarmonic } from '$lib/engines/cymaticChladniEngine.js';
  import { createFluidState, stepFluid, injectFluidJet } from '$lib/engines/navierStokesFluidEngine.js';
  import { createNeuroState, stepNeuro, catchSignal } from '$lib/engines/neuroDirectorEngine.js';
  import { generateWfcLevel, verifyReachability, encodeChallenge, createRecorder, recordInput } from '$lib/engines/deterministicReplayEngine.js';
  import { readGamepad, bindOrientation } from '$lib/engines/crossPlatformInputEngine.js';
  import { playTone, harmonicSound, impactSound, startSynth } from '$lib/engines/proceduralSynthEngine.js';
  import { startBrowserPitchInput } from '$lib/engines/pitchInputEngine.js';
  import { pulseHaptic } from '$lib/engines/nativeBridge.js';
  import { pitchToMode } from '$lib/engines/cymaticChladniEngine.js';
  import { vaultPut } from '$lib/db/indexedDbVault.js';

  export let mode = 'orbital';
  const dispatch = createEventDispatcher();
  let canvas;
  let metricA = 'SCORE';
  let metricB = 'TICK';
  let score = 0;
  let tick = 0;
  let fps = 0;
  let status = 'INPUT READY';
  let levelCode = '';
  let modeState;
  let input = { left: false, right: false, thrust: false, catchPulse: false, angle: -Math.PI / 2, tiltX: 0, tiltY: 0, pointerX: 0.5, pointerY: 0.5 };
  let lastPointer = null;
  let lastCatch = false;
  let lastScore = 0;
  let renderer = 'CANVAS 2D / FIXED TICK';
  let orientationCleanup;
  let pitchSession;
  let nativePitchListener;
  let micActive = false;
  let pitchModeActive = false;

  function initialise(width, height) {
    if (mode === 'orbital') modeState = createGravityState(width, height);
    if (mode === 'cymatic') modeState = createCymaticState(width, height);
    if (mode === 'fluid') modeState = createFluidState(width, height);
    if (mode === 'reflex') modeState = createNeuroState(width, height);
    if (mode === 'forge') {
      modeState = { width, height, tick: 0, score: 0, level: generateWfcLevel(3501), recorder: createRecorder(3501, 'GSA1-DEMO'), selectedCell: null };
      levelCode = encodeChallenge({ level: modeState.level, replay: modeState.recorder });
    }
  }

  function keyDown(event) {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (key === 'a' || key === 'arrowleft') input.left = true;
    if (key === 'd' || key === 'arrowright') input.right = true;
    if (key === 'w' || key === 'arrowup') input.thrust = true;
    if (key === ' ' || key === 'enter') input.catchPulse = true;
    if (key === 'r' && modeState && mode === 'orbital') resetShip(modeState);
    if (key === 'p' && mode === 'cymatic') pulseCymatic();
  }

  function keyUp(event) {
    const key = event.key.toLowerCase();
    if (key === 'a' || key === 'arrowleft') input.left = false;
    if (key === 'd' || key === 'arrowright') input.right = false;
    if (key === 'w' || key === 'arrowup') input.thrust = false;
    if (key === ' ' || key === 'enter') input.catchPulse = false;
  }

  function pointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    input.pointerX = x; input.pointerY = y;
    input.angle = Math.atan2(y - 0.5, x - 0.5);
    if (mode === 'cymatic' && modeState) {
      pitchModeActive = false;
      modeState.n = Math.max(1, Math.min(9, Math.round(1 + x * 8)));
      modeState.m = Math.max(1, Math.min(9, Math.round(1 + (1 - y) * 8)));
    }
    if (mode === 'fluid' && modeState && event.buttons) {
      if (lastPointer) injectFluidJet(modeState, x, y, (x - lastPointer.x) * 8, (y - lastPointer.y) * 8, 9);
    }
    if (mode === 'orbital' && modeState) modeState.ship.angle = input.angle;
    lastPointer = { x, y };
  }

  function pointerDown(event) {
    canvas.setPointerCapture?.(event.pointerId);
    pulseHaptic(20, 135).catch(() => {});
    if (mode === 'cymatic') { pulseCymatic(); }
    if (mode === 'fluid') {
      const rect = canvas.getBoundingClientRect();
      injectFluidJet(modeState, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height, 1.2, -0.5, 15);
      status = 'VORTEX JET INJECTED';
    }
    if (mode === 'reflex') executeCatch();
    if (mode === 'forge') toggleForgeCell(event);
    startSynth().catch(() => {});
  }

  function pointerUp() {}

  function applyPitch(hz) {
    if (!modeState || mode !== 'cymatic' || !Number.isFinite(hz) || hz < 85 || hz > 1046) return;
    const harmonic = pitchToMode(hz);
    setHarmonic(modeState, harmonic.n, harmonic.m);
    modeState.pitch = hz;
    pitchModeActive = true;
  }

  async function togglePitchInput() {
    if (micActive) {
      await pitchSession?.stop?.();
      await nativePitchListener?.remove?.();
      try { await globalThis.Capacitor?.Plugins?.GameSensorDeck?.stopPitchCapture?.(); } catch {}
      pitchSession = null; nativePitchListener = null; micActive = false; pitchModeActive = false; status = 'MICROPHONE STOPPED';
      return;
    }
    try {
      const nativeAudio = globalThis.Capacitor?.Plugins?.GameSensorDeck;
      if (nativeAudio?.startPitchCapture) {
        await nativeAudio.startPitchCapture();
        nativePitchListener = await nativeAudio.addListener('pitch', (event) => applyPitch(Number(event.frequencyHz)));
      } else {
        pitchSession = await startBrowserPitchInput((hz) => applyPitch(hz));
      }
      micActive = true; status = 'PITCH INPUT ACTIVE';
    } catch (error) {
      status = error?.name === 'NotAllowedError' ? 'MIC PERMISSION DENIED' : 'MIC UNAVAILABLE — USE HARMONIC PAD';
    }
  }

  function pulseCymatic() {
    if (!modeState) return;
    modeState.pulse = 0.32;
    modeState.score += 5;
    harmonicSound(modeState.n, modeState.m);
    status = 'PHASE INVERSION PULSE';
  }

  function executeCatch() {
    if (!modeState || mode !== 'reflex') return;
    const result = catchSignal(modeState, input.angle, performance.now() / 1000);
    status = result.perfect ? 'SIGNAL CAUGHT // +125' : 'CATCH WINDOW MISSED';
    if (result.perfect) { playTone(660, 0.14, 'sine', 0.16); pulseHaptic(24, 140).catch(() => {}); }
  }

  function toggleForgeCell(event) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / rect.width * modeState.level.size);
    const y = Math.floor((event.clientY - rect.top) / rect.height * modeState.level.size);
    if (x < 0 || y < 0 || x >= modeState.level.size || y >= modeState.level.size) return;
    const grid = modeState.level.grid;
    if ((x === 0 || x === modeState.level.size - 1) && y === Math.floor(modeState.level.size / 2)) return;
    grid[y][x] = grid[y][x] === 1 ? 0 : 1;
    modeState.level.solvable = verifyReachability(modeState.level);
    status = modeState.level.solvable ? 'PATH VERIFIED' : 'BLOCKED // GENERATE AGAIN';
    modeState.score = modeState.level.path.length * (modeState.level.solvable ? 1 : 0);
    levelCode = encodeChallenge({ level: modeState.level, replay: modeState.recorder });
  }

  function regenerateLevel() {
    modeState.level = generateWfcLevel((Date.now() ^ 0x35a1) >>> 0);
    modeState.level.solvable = verifyReachability(modeState.level);
    modeState.score = modeState.level.path.length;
    levelCode = encodeChallenge({ level: modeState.level, replay: modeState.recorder });
    status = 'SEEDED BLUEPRINT GENERATED';
  }

  function saveRun() {
    if (!modeState) return;
    const payload = { id: 'run-' + Date.now(), mode, score: modeState.score || 0, tick: modeState.tick, createdAt: Date.now(), seed: modeState.seed || modeState.level?.seed || 0 };
    vaultPut('campaign_progress', payload).then(() => status = 'RUN SAVED LOCALLY').catch(() => status = 'LOCAL SAVE UNAVAILABLE');
    dispatch('score', { score: payload.score });
  }

  function drawBackdrop(ctx, w, h, time) {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(91,167,202,0.075)'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 34) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 34) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let i = 0; i < 34; i++) {
      const x = (i * 173.7 + 23) % w, y = (i * 97.3 + 11) % h;
      ctx.fillStyle = 'rgba(178,226,245,' + (0.12 + ((i % 4) * 0.035)) + ')';
      ctx.fillRect(x, y, 1.2, 1.2);
    }
  }

  function drawGravity(ctx, w, h, time) {
    const s = modeState, center = { x: w / 2, y: h / 2 };
    const points = lagrangePoints(s.bodies[0], s.bodies[1]);
    const trail = trajectoryPreview(s, 72);
    ctx.beginPath(); trail.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = 'rgba(70,222,240,.4)'; ctx.lineWidth = 1.4; ctx.setLineDash([3, 5]); ctx.stroke(); ctx.setLineDash([]);
    points.forEach((p, i) => {
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(246,201,95,.8)'; ctx.stroke();
      ctx.fillStyle = '#f6c95f'; ctx.font = '8px monospace'; ctx.fillText('L' + (i + 1), p.x + 7, p.y - 7);
    });
    for (const body of s.bodies) {
      const halo = ctx.createRadialGradient(body.x, body.y, body.radius * 0.3, body.x, body.y, body.radius * 2.5);
      halo.addColorStop(0, body.color + '88'); halo.addColorStop(1, body.color + '00');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(body.x, body.y, body.radius * 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2); ctx.fillStyle = body.color; ctx.fill();
      ctx.beginPath(); ctx.arc(body.x, body.y, body.radius * 0.56, 0, Math.PI * 2); ctx.fillStyle = '#081323'; ctx.fill();
    }
    for (const beacon of s.beacons) {
      if (!beacon.active) continue;
      ctx.beginPath(); ctx.arc(beacon.x, beacon.y, beacon.radius + 10, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(246,201,95,.32)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(beacon.x, beacon.y, beacon.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#f6c95f'; ctx.shadowColor = '#f6c95f'; ctx.shadowBlur = 13; ctx.fill(); ctx.shadowBlur = 0;
    }
    const ship = s.ship;
    ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(ship.angle);
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-9, -7); ctx.lineTo(-6, 0); ctx.lineTo(-9, 7); ctx.closePath();
    ctx.fillStyle = '#d8fbff'; ctx.shadowColor = '#42e9f6'; ctx.shadowBlur = 16; ctx.fill();
    if (s.thrust > 0) { ctx.beginPath(); ctx.moveTo(-8, -3); ctx.lineTo(-18 - Math.random() * 8, 0); ctx.lineTo(-8, 3); ctx.fillStyle = '#ffb85d'; ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = '#9bb5ca'; ctx.font = '9px monospace'; ctx.fillText('BINARY SYSTEM / LAGRANGE FIELD', 18, h - 17);
  }

  function drawCymatic(ctx, w, h, time) {
    const s = modeState, scale = Math.min(w, h) * 0.72, ox = (w - scale) / 2, oy = (h - scale) / 2;
    const image = ctx.createImageData(64, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const value = Math.abs(chladni(x / 63, y / 63, s.n, s.m, s.phase));
      const ridge = Math.max(0, 1 - value * 7);
      const i = (x + y * 64) * 4;
      image.data[i] = 16 + ridge * 26; image.data[i + 1] = 65 + ridge * 160; image.data[i + 2] = 92 + ridge * 156; image.data[i + 3] = 255;
    }
    const temp = document.createElement('canvas'); temp.width = 64; temp.height = 64;
    temp.getContext('2d').putImageData(image, 0, 0);
    ctx.save(); ctx.globalAlpha = 0.55; ctx.drawImage(temp, ox, oy, scale, scale); ctx.restore();
    ctx.strokeStyle = 'rgba(91,235,244,.45)'; ctx.strokeRect(ox, oy, scale, scale);
    for (const p of s.particles) {
      ctx.beginPath(); ctx.arc(ox + p.x * scale, oy + p.y * scale, 1.4 + s.pulse * 2, 0, Math.PI * 2);
      ctx.fillStyle = 'hsl(' + p.hue + ' 90% 75%)'; ctx.fill();
    }
    ctx.fillStyle = '#8beef2'; ctx.font = '10px monospace'; ctx.fillText('MODE (' + s.n + ',' + s.m + ')  /  ' + Math.round(s.pitch) + ' HZ', 18, h - 17);
    ctx.fillStyle = '#f6c95f'; ctx.fillText('NODAL RESONANCE', w - 140, h - 17);
  }

  function drawFluid(ctx, w, h, time) {
    const s = modeState;
    ctx.save(); ctx.globalAlpha = 0.28;
    for (let y = 0; y < s.grid; y++) for (let x = 0; x < s.grid; x++) {
      const i = x + s.grid * y, d = s.density[i];
      if (d > 0.025) {
        ctx.fillStyle = 'rgba(42,203,235,' + Math.min(0.7, d) + ')';
        ctx.fillRect(x * w / s.grid, y * h / s.grid, w / s.grid + 1, h / s.grid + 1);
      }
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,98,169,.4)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(w * 0.32, 0); ctx.lineTo(w * 0.32, h * 0.38); ctx.moveTo(w * 0.32, h * 0.6); ctx.lineTo(w * 0.32, h); ctx.stroke();
    ctx.strokeStyle = 'rgba(246,201,95,.3)'; ctx.lineWidth = 1;
    for (let x = 0.12; x < 0.9; x += 0.15) { ctx.beginPath(); ctx.arc(w * x, h * 0.5, 16, 0, Math.PI * 2); ctx.stroke(); }
    for (const p of s.particles) {
      ctx.beginPath(); ctx.arc(p.x * w, p.y * h, 4.2, 0, Math.PI * 2); ctx.fillStyle = 'hsl(' + p.hue + ' 90% 65%)'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12; ctx.fill(); ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#8beaf1'; ctx.font = '10px monospace'; ctx.fillText('40 × 40 STABLE-FLUID GRID / VORTICITY FIELD', 18, h - 17);
  }

  function drawReflex(ctx, w, h, time) {
    const s = modeState, cx = w / 2, cy = h / 2;
    for (let r = 55; r < Math.min(w, h) * 0.48; r += 42) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(105,168,200,.15)'; ctx.stroke();
    }
    const shieldAngle = input.angle;
    ctx.beginPath(); ctx.arc(cx, cy, 52, shieldAngle - 0.46, shieldAngle + 0.46);
    ctx.strokeStyle = '#51e5f1'; ctx.lineWidth = 8; ctx.shadowColor = '#51e5f1'; ctx.shadowBlur = 18; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fillStyle = '#f8fbff'; ctx.fill();
    for (const p of s.signals) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.3, 0, Math.PI * 2); ctx.fillStyle = '#f6c95f'; ctx.shadowColor = '#f6c95f'; ctx.shadowBlur = 13; ctx.fill(); ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#f4c969'; ctx.font = '10px monospace'; ctx.fillText('LIGHT-SIGNAL CATCH WINDOW / 65 MS', 18, h - 17);
    ctx.fillStyle = '#8cebf3'; ctx.fillText('PHASE ' + s.phase + ' / DIRECTOR ' + Math.round(s.director * 100) + '%', w - 210, h - 17);
  }

  function drawForge(ctx, w, h, time) {
    const s = modeState, size = s.level.size, cell = Math.min(w / size, h / size), ox = (w - cell * size) / 2, oy = (h - cell * size) / 2;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const v = s.level.grid[y][x];
      ctx.fillStyle = v === 1 ? '#27384b' : v === 2 ? '#35e2e9' : v === 3 ? '#ff70ad' : '#101f32';
      ctx.fillRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2);
      if (v === 0) { ctx.strokeStyle = 'rgba(89,139,172,.17)'; ctx.strokeRect(ox + x * cell, oy + y * cell, cell, cell); }
    }
    ctx.fillStyle = '#dffaff'; ctx.font = '10px monospace'; ctx.fillText('SEEDED ARENA / CLICK CELLS TO TOGGLE BLOCKS', 18, h - 17);
    ctx.fillStyle = s.level.solvable ? '#4de3b0' : '#ff6d91'; ctx.fillText(s.level.solvable ? 'PATH VERIFIED' : 'NO VALID PATH', w - 120, h - 17);
  }

  function drawFrame(ctx, w, h, time) {
    drawBackdrop(ctx, w, h, time);
    if (mode === 'orbital') drawGravity(ctx, w, h, time);
    if (mode === 'cymatic') drawCymatic(ctx, w, h, time);
    if (mode === 'fluid') drawFluid(ctx, w, h, time);
    if (mode === 'reflex') drawReflex(ctx, w, h, time);
    if (mode === 'forge') drawForge(ctx, w, h, time);
  }

  onMount(() => {
    const ctx = canvas.getContext('2d', { alpha: true });
    const resize = () => {
      const rect = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!modeState) initialise(rect.width, rect.height);
      else { modeState.width = rect.width; modeState.height = rect.height; }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    const unbind = bindOrientation(input, (value) => {
      if (mode === 'fluid') status = 'GYRO GIMBAL ACTIVE';
    });
    let raf = 0, last = performance.now(), accumulator = 0, frames = 0, fpsClock = last;
    const fixed = 1 / 120;
    const frame = (now) => {
      const elapsed = Math.min(0.1, (now - last) / 1000);
      last = now; accumulator += elapsed;
      frames++;
      if (now - fpsClock > 1000) { fps = frames; frames = 0; fpsClock = now; }
      input = readGamepad(input);
      while (accumulator >= fixed) {
        if (mode === 'orbital') {
          stepGravity(modeState, input, fixed);
          if (input.thrust) modeState.ship.angle = input.angle;
          modeState.ship.x = ((modeState.ship.x % modeState.width) + modeState.width) % modeState.width;
          modeState.ship.y = ((modeState.ship.y % modeState.height) + modeState.height) % modeState.height;
        }
        if (mode === 'cymatic') stepCymatic(modeState, pitchModeActive ? {} : { x: input.pointerX, y: input.pointerY }, fixed);
        if (mode === 'fluid') stepFluid(modeState, { tiltX: input.tiltX, tiltY: input.tiltY }, fixed);
        if (mode === 'reflex') {
          stepNeuro(modeState, { angle: input.angle }, fixed);
          if (input.catchPulse && !lastCatch) executeCatch();
          lastCatch = input.catchPulse;
        }
        if (mode === 'forge') {
          modeState.tick++;
          recordInput(modeState.recorder, modeState.tick, { mask: input.thrust ? 1 : 0, angle: input.angle, pitch: 220 });
        }
        accumulator -= fixed; tick++;
      }
      const rect = canvas.getBoundingClientRect();
      drawFrame(ctx, rect.width, rect.height, now / 1000);
      const nextScore = Number(modeState.score || 0);
      if (nextScore !== lastScore) { score = nextScore; lastScore = nextScore; dispatch('score', { score }); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      unbind?.();
      orientationCleanup?.();
      pitchSession?.stop?.();
      nativePitchListener?.remove?.();
      globalThis.Capacitor?.Plugins?.GameSensorDeck?.stopPitchCapture?.().catch?.(() => {});
    };
  });

  $: metricA = mode === 'orbital' ? 'FUEL' : mode === 'cymatic' ? 'HARMONIC' : mode === 'fluid' ? 'VORTEX' : mode === 'reflex' ? 'ENERGY' : 'PATH';
  $: metricB = mode === 'orbital' ? Math.round(modeState?.fuel ?? 100) + '%' : mode === 'cymatic' ? (modeState?.n ?? 3) + ':' + (modeState?.m ?? 4) : mode === 'fluid' ? '40 × 40' : mode === 'reflex' ? Math.round(modeState?.energy ?? 100) + '%' : modeState?.level?.solvable ? 'VERIFIED' : 'CHECK';
</script>

<div class="game-hud">
  <div><span>SIMULATION // {mode.toUpperCase()}</span><strong>{score.toLocaleString()} <small>PTS</small></strong></div>
  <div style="text-align:right"><span>{metricA} / FPS {fps}</span><strong>{metricB}</strong></div>
</div>
<WebGL2Backdrop />
<canvas class="game-canvas" bind:this={canvas} aria-label={mode + ' physics simulation. Use WASD, arrow keys, space and pointer controls.'}></canvas>
<div class="game-controls">
  <span>{status}</span>
  {#if mode === 'forge'}<button class="game-action" on:click={regenerateLevel}>🎲 GENERATE WFC</button>{:else if mode === 'orbital'}<button class="game-action" on:click={() => resetShip(modeState)}>RESET SHIP / R</button>{:else if mode === 'cymatic'}<div style="display:flex;gap:6px"><button class="game-action" on:click={pulseCymatic}>HARMONIC PULSE / P</button><button class="game-action" on:click={togglePitchInput}>{micActive ? 'STOP MIC' : 'ENABLE MIC'}</button></div>{:else if mode === 'reflex'}<button class="game-action" on:click={executeCatch}>CATCH SIGNAL / SPACE</button>{:else}<button class="game-action" on:click={() => saveRun()}>SAVE RUN</button>{/if}
  <span>WASD MOVE · SPACE ACTION · POINTER AIM</span>
</div>
{#if mode === 'forge'}<div class="mode-readout"><strong>{modeState?.level?.solvable ? 'SOLVABLE' : 'BLOCKED'}</strong><button class="game-action" style="pointer-events:auto;margin-top:7px" on:click={() => { navigator.clipboard?.writeText(levelCode); status = 'CHALLENGE CODE COPIED'; }}>COPY CHALLENGE</button></div>{/if}
