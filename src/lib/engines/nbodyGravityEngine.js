const G = 0.9;
const softening = 18;

export const YOSHIDA = Object.freeze({
  w1: 1 / (2 - Math.cbrt(2)),
  w0: -Math.cbrt(2) / (2 - Math.cbrt(2))
});

export function createGravityState(width = 800, height = 430, seed = 1) {
  const cx = width / 2, cy = height / 2;
  return {
    width, height, tick: 0, score: 0, fuel: 100, thrust: 0,
    ship: { x: cx + 150, y: cy - 4, vx: 0, vy: 1.1, angle: Math.PI / 2, mass: 1, cooldown: 0 },
    bodies: [
      { x: cx - 65, y: cy, vx: 0, vy: -0.18, mass: 6200, radius: 25, color: '#ffc96b', spin: 0.08 },
      { x: cx + 65, y: cy, vx: 0, vy: 0.18, mass: 6200, radius: 25, color: '#47d8ef', spin: -0.06 }
    ],
    beacons: Array.from({ length: 8 }, (_, index) => ({ x: cx + Math.cos(index * Math.PI / 4) * 210, y: cy + Math.sin(index * Math.PI / 4) * 150, radius: 6, active: true, cooldown: 0, index })), particles: [], seed
  };
}

function acceleration(body, bodies) {
  let ax = 0, ay = 0;
  for (const source of bodies) {
    if (source === body) continue;
    const dx = source.x - body.x, dy = source.y - body.y;
    const r2 = dx * dx + dy * dy + softening;
    const invR = 1 / Math.sqrt(r2);
    const invR3 = invR / r2;
    const speed2 = body.vx * body.vx + body.vy * body.vy;
    const angular = body.x * body.vy - body.y * body.vx;
    const weakRelativity = 1 + Math.min(0.16, 0.000015 * speed2 / Math.max(1, r2));
    ax += G * source.mass * dx * invR3 * weakRelativity;
    ay += G * source.mass * dy * invR3 * weakRelativity;
    const frameDrag = (source.spin ?? 0) * 0.00008 * angular * invR3;
    ax += -dy * frameDrag;
    ay += dx * frameDrag;
  }
  return { x: ax, y: ay };
}

function leapfrog(state, dt) {
  const all = [...state.bodies, state.ship];
  for (const body of all) {
    const a = acceleration(body, all);
    body.x += body.vx * dt * 0.5;
    body.y += body.vy * dt * 0.5;
  }
  for (const body of all) {
    const a = acceleration(body, all);
    body.vx += a.x * dt;
    body.vy += a.y * dt;
  }
  for (const body of all) {
    body.x += body.vx * dt * 0.5;
    body.y += body.vy * dt * 0.5;
  }
}

export function stepGravity(state, input = {}, dt = 1 / 120) {
  const ship = state.ship;
  if (input.left) ship.angle -= 2.7 * dt;
  if (input.right) ship.angle += 2.7 * dt;
  if (input.thrust && state.fuel > 0) {
    const power = 95;
    ship.vx += Math.cos(ship.angle) * power * dt / 120;
    ship.vy += Math.sin(ship.angle) * power * dt / 120;
    state.fuel = Math.max(0, state.fuel - 7 * dt);
    state.thrust = 1;
  } else state.thrust = Math.max(0, state.thrust - dt * 4);

  const w1 = YOSHIDA.w1, w0 = YOSHIDA.w0;
  leapfrog(state, w1 * dt);
  leapfrog(state, w0 * dt);
  leapfrog(state, w1 * dt);
  state.tick++;

  for (const beacon of state.beacons) {
    if (beacon.active && Math.hypot(ship.x - beacon.x, ship.y - beacon.y) < 20) {
      beacon.active = false;
      beacon.cooldown = 3.5;
      state.score += 100;
    } else if (!beacon.active) {
      beacon.cooldown -= dt;
      if (beacon.cooldown <= 0) {
        const angle = state.tick * 0.017 + beacon.index * Math.PI / 4;
        beacon.x = state.width / 2 + Math.cos(angle) * (150 + beacon.index * 3);
        beacon.y = state.height / 2 + Math.sin(angle) * Math.min(150, state.height * 0.34);
        beacon.active = true;
      }
    }
  }
  return state;
}

export function lagrangePoints(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d, uy = dy / d;
  const total = a.mass + b.mass;
  const mu = b.mass / total;
  const l4 = { x: (a.x + b.x) / 2 - uy * d * 0.866, y: (a.y + b.y) / 2 + ux * d * 0.866 };
  const l5 = { x: (a.x + b.x) / 2 + uy * d * 0.866, y: (a.y + b.y) / 2 - ux * d * 0.866 };
  const l1 = { x: a.x + dx * (0.5 - 0.18 * (mu - 0.5)), y: a.y + dy * (0.5 - 0.18 * (mu - 0.5)) };
  const l2 = { x: b.x + ux * d * 0.12, y: b.y + uy * d * 0.12 };
  const l3 = { x: a.x - ux * d * 0.12, y: a.y - uy * d * 0.12 };
  return [l1, l2, l3, l4, l5];
}

export function orbitalEnergy(body, primary) {
  const r = Math.max(1, Math.hypot(body.x - primary.x, body.y - primary.y));
  return (body.vx * body.vx + body.vy * body.vy) / 2 - G * primary.mass / r;
}

export function trajectoryPreview(state, steps = 100, dt = 1 / 120) {
  const ship = { ...state.ship };
  const bodies = state.bodies.map((body) => ({ ...body }));
  const points = [];
  for (let i = 0; i < steps; i++) {
    const all = [...bodies, ship];
    const a = acceleration(ship, all);
    ship.vx += a.x * dt;
    ship.vy += a.y * dt;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (i % 5 === 0) points.push({ x: ship.x, y: ship.y });
  }
  return points;
}

export function resetShip(state) {
  state.ship = { x: state.width / 2 + 150, y: state.height / 2, vx: 0, vy: 1.1, angle: Math.PI / 2, mass: 1, cooldown: 0 };
  state.fuel = 100;
  return state;
}
