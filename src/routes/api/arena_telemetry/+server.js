import { json } from '@sveltejs/kit';

const MODES = new Set(['orbital', 'cymatic', 'fluid', 'reflex', 'forge']);

export async function GET() {
  return json({ service: 'gravi-sonic-arena-telemetry', status: 'ready', version: 1, modes: [...MODES] });
}

export async function POST({ request }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const mode = String(body?.mode || '');
  const score = Number(body?.score);
  const tick = Number(body?.tick);
  if (!MODES.has(mode)) return json({ error: 'Unknown arena mode.' }, { status: 422 });
  if (!Number.isFinite(score) || score < 0 || score > 1_000_000_000) return json({ error: 'Score is outside the accepted range.' }, { status: 422 });
  if (!Number.isInteger(tick) || tick < 0 || tick > 100_000_000) return json({ error: 'Tick counter is invalid.' }, { status: 422 });

  const receipt = {
    accepted: true,
    mode,
    score: Math.floor(score),
    tick,
    receivedAt: new Date().toISOString(),
    verification: 'shape-validated'
  };
  return json(receipt, { status: 202 });
}
