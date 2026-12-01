let context = null;
let master = null;
let enabled = false;

export function isAudioEnabled() { return enabled; }

export async function startSynth() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return false;
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.12;
    master.connect(context.destination);
  }
  await context.resume();
  enabled = true;
  return true;
}

export function stopSynth() {
  if (master && context) master.gain.setTargetAtTime(0, context.currentTime, 0.04);
  enabled = false;
}

export function playTone(frequency = 220, duration = 0.12, waveform = 'sine', volume = 0.18) {
  if (!enabled || !context || !master) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(Math.max(30, Math.min(1800, frequency)), context.currentTime);
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), context.currentTime + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
  oscillator.connect(gain); gain.connect(master);
  oscillator.start(); oscillator.stop(context.currentTime + duration + 0.02);
}

export function impactSound(intensity = 1) {
  playTone(125 + Math.min(1, intensity) * 270, 0.16, 'triangle', 0.24);
}

export function harmonicSound(n = 3, m = 4) {
  playTone(110 * Math.pow(2, (n + m) / 12), 0.28, 'sine', 0.12);
}
