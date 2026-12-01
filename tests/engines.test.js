import test from 'node:test';
import assert from 'node:assert/strict';
import { createGravityState, stepGravity, lagrangePoints } from '../src/lib/engines/nbodyGravityEngine.js';
import { createCymaticState, stepCymatic, chladni } from '../src/lib/engines/cymaticChladniEngine.js';
import { createFluidState, stepFluid, injectFluidJet } from '../src/lib/engines/navierStokesFluidEngine.js';
import { createNeuroState, stepNeuro, fittsThroughput, hickLatency } from '../src/lib/engines/neuroDirectorEngine.js';
import { generateWfcLevel, verifyReachability, encodeChallenge, decodeChallenge, createRecorder, recordInput } from '../src/lib/engines/deterministicReplayEngine.js';

test('gravity simulation advances finite state and exposes five tactical points', () => {
  const state = createGravityState(800, 420);
  for (let i = 0; i < 120; i++) stepGravity(state, { thrust: i < 20, fire: i === 1 }, 1 / 120);
  assert.equal(lagrangePoints(state.bodies[0], state.bodies[1]).length, 5);
  assert.ok(Number.isFinite(state.ship.x) && Number.isFinite(state.ship.vy));
  assert.ok(state.tick === 120);
});

test('cymatic field and particle state remain finite', () => {
  assert.ok(Number.isFinite(chladni(0.34, 0.73, 3, 4)));
  const state = createCymaticState(800, 420);
  for (let i = 0; i < 20; i++) stepCymatic(state, { x: 0.4, y: 0.6 }, 1 / 120);
  assert.ok(state.particles.every((p) => Number.isFinite(p.x) && p.x >= 0 && p.x <= 1));
});

test('fluid grid accepts a jet and remains finite', () => {
  const state = createFluidState(800, 420);
  injectFluidJet(state, 0.5, 0.5, 0.8, -0.3);
  for (let i = 0; i < 6; i++) stepFluid(state, { tiltX: 0.1 }, 1 / 120);
  assert.ok(state.u.every(Number.isFinite));
  assert.ok(state.density.some((value) => value > 0));
});

test('reflex metrics return bounded positive values', () => {
  const state = createNeuroState(800, 420);
  for (let i = 0; i < 240; i++) stepNeuro(state, {}, 1 / 120);
  assert.ok(state.projectiles.length > 0);
  assert.ok(fittsThroughput(120, 20, 0.3).bitsPerSecond > 0);
  assert.ok(hickLatency(4) > 0);
});

test('seeded level generator creates a reachable route and share codes round-trip', () => {
  const level = generateWfcLevel(1234, 16);
  assert.equal(level.solvable, true);
  assert.equal(verifyReachability(level), true);
  const recorder = createRecorder(1234, 'test');
  recordInput(recorder, 1, { mask: 1, angle: 0.3, pitch: 330 });
  const decoded = decodeChallenge(encodeChallenge({ level, recorder }));
  assert.equal(decoded.level.seed, 1234);
  assert.equal(decoded.recorder.ticks.length, 1);
});
