export function createNeuroState(width = 800, height = 430, seed = 7) {
  return {
    width, height, tick: 0, phase: 1, score: 0, energy: 100, combo: 0,
    bestCombo: 0, catches: 0, misses: 0, lastCatch: 0, director: 0.48,
    signals: [], shieldAngle: 0, targetAngle: 0, seed
  };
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

export function emitSignalWave(state, count = 10) {
  const cx = state.width / 2, cy = state.height / 2;
  const points = fibonacciPattern(count, cx, cy, Math.min(state.width, state.height) * 0.48, state.tick);
  for (const p of points) {
    const dx = cx - p.x, dy = cy - p.y, len = Math.hypot(dx, dy) || 1;
    state.signals.push({
      x: p.x, y: p.y, vx: dx / len * (70 + state.phase * 6),
      vy: dy / len * (70 + state.phase * 6), age: 0, id: state.signals.length + state.tick
    });
  }
  return state;
}

export function catchSignal(state, facingAngle, timestampSeconds) {
  const cx = state.width / 2, cy = state.height / 2;
  const nearest = state.signals.reduce((best, signal) => {
    const dist = Math.hypot(signal.x - cx, signal.y - cy);
    return !best || dist < best.dist ? { signal, dist } : best;
  }, null);
  if (!nearest) {
    state.misses++;
    state.combo = 0;
    return { perfect: false, reason: 'no-signal', delta: Math.PI };
  }
  const target = Math.atan2(nearest.signal.y - cy, nearest.signal.x - cx);
  const delta = Math.atan2(Math.sin(target - facingAngle), Math.cos(target - facingAngle));
  const speed = Math.hypot(nearest.signal.vx, nearest.signal.vy);
  const timed = Math.abs(nearest.dist - 82) <= Math.max(2, speed * 0.0325);
  const aligned = Math.abs(delta) < 0.42;
  const perfect = timed && aligned;
  if (perfect) {
    state.signals = state.signals.filter((signal) => signal !== nearest.signal);
    state.score += 125 + state.combo * 15;
    state.combo++;
    state.catches++;
    state.lastCatch = timestampSeconds;
    state.energy = Math.min(100, state.energy + 2);
  } else {
    state.combo = 0;
    state.misses++;
    state.energy = Math.max(0, state.energy - 5);
  }
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.targetAngle = target;
  return { perfect, timed, aligned, delta, targetAngle: target };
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
  if (state.tick % Math.max(24, 90 - state.phase * 4) === 0) emitSignalWave(state, 7 + state.phase);
  const cx = state.width / 2, cy = state.height / 2;
  for (const signal of state.signals) {
    signal.x += signal.vx * dt;
    signal.y += signal.vy * dt;
    signal.age += dt;
    if (Math.hypot(signal.x - cx, signal.y - cy) < 26) {
      state.energy = Math.max(0, state.energy - 4);
      state.misses++;
      signal.age = 99;
      state.combo = 0;
    }
  }
  state.signals = state.signals.filter((signal) => signal.age < 99);
  state.director = Math.max(0.25, Math.min(0.95, 0.45 + state.combo * 0.012 + (100 - state.energy) * 0.001));
  if (state.tick % 1200 === 0) state.phase++;
  return state;
}
