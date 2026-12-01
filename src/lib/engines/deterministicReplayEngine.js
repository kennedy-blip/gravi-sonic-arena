export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function createRecorder(seed = 1, levelHash = 'GSA1') {
  return { seed: seed >>> 0, levelHash, ticks: [], last: { mask: 0, angle: 0, pitch: 220 }, startedAt: 0 };
}

export function recordInput(recorder, tick, input = {}) {
  const next = { mask: input.mask || 0, angle: Math.round((input.angle || 0) * 65536), pitch: Math.round((input.pitch || 220) * 256) };
  if (next.mask !== recorder.last.mask || next.angle !== recorder.last.angle || next.pitch !== recorder.last.pitch) {
    const delta = recorder.ticks.length ? tick - recorder.ticks[recorder.ticks.length - 1][0] : tick;
    recorder.ticks.push([delta, next.mask, next.angle, next.pitch]);
    recorder.last = next;
  }
  return recorder;
}

export function encodeChallenge(data) {
  const json = JSON.stringify(data);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return 'GSA1-' + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeChallenge(code) {
  const clean = String(code || '').replace(/^GSA1-/, '').replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(clean);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

const DIRECTIONS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export function generateWfcLevel(seed = 3501, size = 16) {
  const rand = mulberry32(seed);
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  const sx = 0, sy = Math.floor(size / 2), tx = size - 1, ty = sy;
  let x = sx, y = sy;
  const visited = new Set([x + ',' + y]);
  const path = [[x, y]];
  for (let guard = 0; guard < size * size * 8 && (x !== tx || y !== ty); guard++) {
    const candidates = DIRECTIONS.map((d) => ({ x: x + d[0], y: y + d[1] }))
      .filter((p) => p.x >= 0 && p.y >= 0 && p.x < size && p.y < size && !visited.has(p.x + ',' + p.y));
    candidates.sort((a, b) => Math.abs(a.x - tx) + Math.abs(a.y - ty) - (Math.abs(b.x - tx) + Math.abs(b.y - ty)));
    if (!candidates.length) break;
    const bestDistance = Math.abs(candidates[0].x - tx) + Math.abs(candidates[0].y - ty);
    const shortlist = candidates.filter((p) => Math.abs(p.x - tx) + Math.abs(p.y - ty) <= bestDistance + 1);
    const next = shortlist[Math.floor(rand() * shortlist.length)];
    x = next.x; y = next.y; visited.add(x + ',' + y); path.push([x, y]);
  }
  for (let gy = 0; gy < size; gy++) for (let gx = 0; gx < size; gx++) grid[gy][gx] = rand() > 0.66 ? 1 : 0;
  for (const [px, py] of path) grid[py][px] = 0;
  grid[sy][sx] = 2; grid[ty][tx] = 3;
  return { seed, size, grid, path, solvable: path[path.length - 1][0] === tx && path[path.length - 1][1] === ty };
}

export function verifyReachability(level) {
  const size = level.size, start = [0, Math.floor(size / 2)], target = [size - 1, Math.floor(size / 2)];
  const queue = [start], seen = new Set([start.join(',')]);
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === target[0] && y === target[1]) return true;
    for (const [dx, dy] of DIRECTIONS) {
      const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
      if (nx >= 0 && ny >= 0 && nx < size && ny < size && level.grid[ny][nx] !== 1 && !seen.has(key)) {
        seen.add(key); queue.push([nx, ny]);
      }
    }
  }
  return false;
}

export function replayAt(recorder, tick) {
  let absolute = 0, state = { mask: 0, angle: 0, pitch: 220 };
  for (const row of recorder.ticks) {
    absolute += row[0];
    if (absolute > tick) break;
    state = { mask: row[1], angle: row[2] / 65536, pitch: row[3] / 256 };
  }
  return state;
}
