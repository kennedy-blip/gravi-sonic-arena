export function createNeuroState(width = 800, height = 430, seed = 7) {
  return { width, height, tick: 0, phase: 1, score: 0, health: 100, combo: 0, bestCombo: 0, parries: 0, misses: 0, lastParry: 0, director: 0.48, projectiles: [], shieldAngle: 0, targetAngle: 0, seed };
}

export function fibonacciPattern(count, cx, cy, radius, tick = 0) {
  const points = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let k = 0; k < count; k++) {
    const angle = k * golden + tick * 0.004;
    const r = radius * Math.sqrt((k + 1) / count);
    points.push({ x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r, angle });
  }
  return points;
}

export function emitVolley(state, count = 12) {
  const cx = state.width / 2, cy = state.height / 2;
  const points = fibonacciPattern(count, cx, cy, Math.min(state.width, state.height) * 0.48, state.tick);
  for (const p of points) {
    const dx = cx - p.x, dy = cy - p.y, len = Math.hypot(dx, dy) || 1;
    state.projectiles.push({ x: p.x, y: p.y, vx: dx / len * (60 + state.phase * 7), vy: dy / len * (60 + state.phase * 7), angle: Math.atan2(dy, dx), age: 0, id: state.projectiles.length + state.tick });
  }
  return state;
}

export function parry(state, facingAngle, timestampSeconds) {
  const nearest = state.projectiles.reduce((best, p) => {
    const dist = Math.hypot(p.x - state.width / 2, p.y - state.height / 2);
    return !best || dist < best.dist ? { p, dist } : best;
  }, null);
  const target = nearest ? Math.atan2(nearest.p.y - state.height / 2, nearest.p.x - state.width / 2) : facingAngle;
  const delta = Math.atan2(Math.sin(target - facingAngle), Math.cos(target - facingAngle));
  const perfect = Math.abs(delta) < 0.42 && nearest && nearest.dist < 110;
  if (perfect) {
    state.projectiles = state.projectiles.filter((p) => p !== nearest.p);
    state.score += 125 + state.combo * 15;
    state.combo++;
    state.parries++;
    state.lastParry = timestampSeconds;
  } else {
    state.combo = 0;
    state.misses++;
    state.health = Math.max(0, state.health - 8);
  }
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  return { perfect: Boolean(perfect), delta, targetAngle: target };
}

export function fittsThroughput(distance, width, movementSeconds) {
  const id = Math.log2(Math.max(1, distance / Math.max(1, width) + 1));
  return { id, bitsPerSecond: id / Math.max(0.001, movementSeconds) };
}

export function hickLatency(choiceCount, a = 0.18, b = 0.12) {
  return a + b * Math.log2(Math.max(1, choiceCount) + 1);
}

export function stepNeuro(state, input = {}, dt = 1 / 120) {
  state.tick++;
  state.shieldAngle = input.angle ?? state.shieldAngle;
  if (state.tick % Math.max(24, 90 - state.phase * 4) === 0) emitVolley(state, 8 + state.phase);
  const cx = state.width / 2, cy = state.height / 2;
  for (const p of state.projectiles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.age += dt;
    if (Math.hypot(p.x - cx, p.y - cy) < 28 && p.age > 0.3) {
      state.health = Math.max(0, state.health - 4);
      p.age = 99;
    }
  }
  state.projectiles = state.projectiles.filter((p) => p.age < 99 && p.x > -30 && p.x < state.width + 30 && p.y > -30 && p.y < state.height + 30);
  state.director = Math.max(0.25, Math.min(0.95, 0.45 + state.combo * 0.012 + (100 - state.health) * 0.001));
  if (state.tick % 1200 === 0) state.phase++;
  return state;
}
