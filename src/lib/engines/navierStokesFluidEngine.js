const N = 40;
const SIZE = N * N;
const ix = (x, y) => x + N * y;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createFluidState(width = 800, height = 430) {
  return {
    width, height, grid: N, tick: 0, score: 0,
    u: new Float32Array(SIZE), v: new Float32Array(SIZE),
    u0: new Float32Array(SIZE), v0: new Float32Array(SIZE),
    density: new Float32Array(SIZE), pressure: new Float32Array(SIZE), divergence: new Float32Array(SIZE),
    particles: Array.from({ length: 56 }, (_, i) => ({ x: 0.12 + (i % 8) * 0.026, y: 0.25 + Math.floor(i / 8) * 0.085, vx: 0, vy: 0, hue: 180 + i * 2 }))
  };
}

function diffuse(source, dest, amount, iterations = 6) {
  const a = amount * N * N;
  for (let k = 0; k < iterations; k++) {
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = ix(x, y);
      dest[i] = (source[i] + a * (dest[ix(x - 1, y)] + dest[ix(x + 1, y)] + dest[ix(x, y - 1)] + dest[ix(x, y + 1)])) / (1 + 4 * a);
    }
  }
}

function advect(source, dest, u, v, dt) {
  const scale = dt * (N - 2);
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = ix(x, y);
    const bx = clamp(x - scale * u[i], 0.5, N - 1.5);
    const by = clamp(y - scale * v[i], 0.5, N - 1.5);
    const x0 = Math.floor(bx), y0 = Math.floor(by), x1 = x0 + 1, y1 = y0 + 1;
    const sx = bx - x0, sy = by - y0;
    dest[i] = (1 - sx) * ((1 - sy) * source[ix(x0, y0)] + sy * source[ix(x0, y1)]) + sx * ((1 - sy) * source[ix(x1, y0)] + sy * source[ix(x1, y1)]);
  }
}

function project(u, v, pressure, divergence) {
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = ix(x, y);
    divergence[i] = -0.5 * (u[ix(x + 1, y)] - u[ix(x - 1, y)] + v[ix(x, y + 1)] - v[ix(x, y - 1)]) / N;
    pressure[i] = 0;
  }
  for (let k = 0; k < 12; k++) {
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = ix(x, y);
      pressure[i] = (divergence[i] + pressure[ix(x - 1, y)] + pressure[ix(x + 1, y)] + pressure[ix(x, y - 1)] + pressure[ix(x, y + 1)]) / 4;
    }
  }
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = ix(x, y);
    u[i] -= 0.5 * N * (pressure[ix(x + 1, y)] - pressure[ix(x - 1, y)]);
    v[i] -= 0.5 * N * (pressure[ix(x, y + 1)] - pressure[ix(x, y - 1)]);
  }
}

export function injectFluidJet(state, x, y, dx, dy, strength = 8) {
  const gx = Math.round(clamp(x, 0, 1) * (N - 2)) + 1;
  const gy = Math.round(clamp(y, 0, 1) * (N - 2)) + 1;
  for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
    const i = ix(clamp(gx + ox, 1, N - 2), clamp(gy + oy, 1, N - 2));
    const falloff = Math.exp(-(ox * ox + oy * oy) / 4);
    state.u[i] += dx * strength * falloff;
    state.v[i] += dy * strength * falloff;
    state.density[i] = Math.min(1, state.density[i] + 0.4 * falloff);
  }
}

export function stepFluid(state, input = {}, dt = 1 / 120) {
  if (input.tiltX || input.tiltY) {
    for (let y = 2; y < N - 2; y += 3) for (let x = 2; x < N - 2; x += 3) {
      const i = ix(x, y);
      state.u[i] += clamp(input.tiltX ?? 0, -1, 1) * 0.04;
      state.v[i] += clamp(input.tiltY ?? 0, -1, 1) * 0.04;
    }
  }
  diffuse(state.u, state.u0, 0.000035);
  diffuse(state.v, state.v0, 0.000035);
  [state.u, state.u0] = [state.u0, state.u];
  [state.v, state.v0] = [state.v0, state.v];
  project(state.u, state.v, state.pressure, state.divergence);
  advect(state.u, state.u0, state.u, state.v, dt);
  advect(state.v, state.v0, state.u, state.v, dt);
  [state.u, state.u0] = [state.u0, state.u];
  [state.v, state.v0] = [state.v0, state.v];
  advect(state.density, state.u0, state.u, state.v, dt);
  state.density.set(state.u0);
  for (let i = 0; i < SIZE; i++) {
    state.density[i] *= 0.994;
    state.u[i] *= 0.999;
    state.v[i] *= 0.999;
  }
  for (const p of state.particles) {
    const gx = clamp(Math.round(p.x * (N - 1)), 1, N - 2);
    const gy = clamp(Math.round(p.y * (N - 1)), 1, N - 2);
    const i = ix(gx, gy);
    p.vx = p.vx * 0.92 + state.u[i] * 0.0008;
    p.vy = p.vy * 0.92 + state.v[i] * 0.0008;
    p.x = clamp(p.x + p.vx * dt * 60, 0.04, 0.96);
    p.y = clamp(p.y + p.vy * dt * 60, 0.04, 0.96);
  }
  state.tick++;
  return state;
}

export function sampleFluid(state, nx, ny) {
  const i = ix(clamp(Math.round(nx * (N - 1)), 0, N - 1), clamp(Math.round(ny * (N - 1)), 0, N - 1));
  return { u: state.u[i], v: state.v[i], density: state.density[i] };
}
