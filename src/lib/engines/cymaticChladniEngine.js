export function chladni(x, y, n = 3, m = 4, phase = 0) {
  const px = x * Math.PI * 2, py = y * Math.PI * 2;
  return Math.cos(n * px) * Math.cos(m * py + phase) - Math.cos(m * px) * Math.cos(n * py - phase) * 0.72;
}

export function chladniGradient(x, y, n, m, phase = 0) {
  const e = 0.002;
  return {
    x: (chladni(x + e, y, n, m, phase) - chladni(x - e, y, n, m, phase)) / (2 * e),
    y: (chladni(x, y + e, n, m, phase) - chladni(x, y - e, n, m, phase)) / (2 * e)
  };
}

export function acousticPotential(x, y, n, m, phase = 0) {
  const z = chladni(x, y, n, m, phase);
  const grad = chladniGradient(x, y, n, m, phase);
  return 0.55 * z * z - 0.012 * (grad.x * grad.x + grad.y * grad.y);
}

export function createCymaticState(width = 800, height = 430, count = 90, seed = 31) {
  let value = seed >>> 0;
  const rand = () => ((value = (value * 1664525 + 1013904223) >>> 0) / 4294967296);
  return {
    width, height, tick: 0, n: 3, m: 4, phase: 0, pitch: 220, pulse: 0, score: 0,
    particles: Array.from({ length: count }, (_, id) => ({ id, x: rand(), y: rand(), vx: (rand() - 0.5) * 0.12, vy: (rand() - 0.5) * 0.12, hue: 175 + rand() * 90 }))
  };
}

export function setHarmonic(state, n, m) {
  state.n = Math.max(1, Math.min(9, Math.round(n)));
  state.m = Math.max(1, Math.min(9, Math.round(m)));
  state.pitch = 110 * Math.pow(2, (state.n + state.m) / 12);
  return state;
}

export function stepCymatic(state, input = {}, dt = 1 / 120) {
  if (input.x != null) state.n = Math.max(1, Math.min(9, Math.round(1 + input.x * 8)));
  if (input.y != null) state.m = Math.max(1, Math.min(9, Math.round(1 + input.y * 8)));
  if (input.pulse) state.pulse = 0.32;
  state.phase += dt * (2.3 + state.pitch / 420);
  state.pulse = Math.max(0, state.pulse - dt);
  for (const p of state.particles) {
    const g = chladniGradient(p.x, p.y, state.n, state.m, state.phase);
    const scale = 0.00022 * (1 + state.pulse * 5);
    p.vx += -g.x * scale * dt * 60;
    p.vy += -g.y * scale * dt * 60;
    p.vx *= 0.992; p.vy *= 0.992;
    p.x += p.vx * dt * 60; p.y += p.vy * dt * 60;
    if (p.x < 0.02 || p.x > 0.98) p.vx *= -0.8;
    if (p.y < 0.02 || p.y > 0.98) p.vy *= -0.8;
    p.x = Math.max(0.02, Math.min(0.98, p.x));
    p.y = Math.max(0.02, Math.min(0.98, p.y));
  }
  if (input.pulse) state.score += Math.round(state.particles.length / 3);
  state.tick++;
  return state;
}

export function pitchToMode(hz) {
  const frequency = Math.max(85, Math.min(1046, Number(hz) || 220));
  const midi = Math.round(69 + 12 * Math.log2(frequency / 440));
  return { midi, n: Math.max(1, midi % 8 + 1), m: Math.max(1, Math.floor(midi / 4) % 8 + 1), cents: Math.round((frequency - 440 * Math.pow(2, (midi - 69) / 12)) * 100) };
}
