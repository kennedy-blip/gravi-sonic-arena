export function detectPitchYin(buffer, sampleRate, threshold = 0.16) {
  const length = buffer.length;
  const minTau = Math.max(2, Math.floor(sampleRate / 1046));
  const maxTau = Math.min(Math.floor(sampleRate / 85), Math.floor(length / 2));
  if (maxTau <= minTau) return { frequency: 0, clarity: 0 };
  const difference = new Float32Array(maxTau + 1);
  for (let tau = minTau; tau <= maxTau; tau++) {
    let sum = 0;
    const limit = length - maxTau;
    for (let i = 0; i < limit; i++) {
      const delta = buffer[i] - buffer[i + tau];
      sum += delta * delta;
    }
    difference[tau] = sum;
  }
  let running = 0;
  const normalized = new Float32Array(maxTau + 1);
  for (let tau = minTau; tau <= maxTau; tau++) {
    running += difference[tau];
    normalized[tau] = running > 0 ? difference[tau] * (tau - minTau + 1) / running : 1;
  }
  let selected = -1;
  for (let tau = minTau + 1; tau <= maxTau; tau++) {
    if (normalized[tau] < threshold) {
      while (tau + 1 <= maxTau && normalized[tau + 1] < normalized[tau]) tau++;
      selected = tau;
      break;
    }
  }
  if (selected < 0) {
    let best = 1;
    for (let tau = minTau; tau <= maxTau; tau++) if (normalized[tau] < best) { best = normalized[tau]; selected = tau; }
    if (best > 0.38) return { frequency: 0, clarity: 0 };
  }
  const left = Math.max(minTau, selected - 1), right = Math.min(maxTau, selected + 1);
  const a = normalized[left], b = normalized[selected], c = normalized[right];
  const denominator = a - 2 * b + c;
  const refinedTau = denominator !== 0 ? selected + 0.5 * (a - c) / denominator : selected;
  const frequency = sampleRate / refinedTau;
  return { frequency: frequency >= 85 && frequency <= 1046 ? frequency : 0, clarity: Math.max(0, Math.min(1, 1 - b)) };
}

export async function startBrowserPitchInput(onPitch) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone capture is not available in this browser.');
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, sampleRate: 48000, echoCancellation: false, noiseSuppression: false, autoGainControl: false }
  });
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) {
    stream.getTracks().forEach((track) => track.stop());
    throw new Error('Web Audio API is unavailable.');
  }
  const context = new AudioContext({ sampleRate: 48000 });
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 4096;
  analyser.smoothingTimeConstant = 0;
  source.connect(analyser);
  const buffer = new Float32Array(analyser.fftSize);
  let active = true, raf = 0, frames = 0;
  const sample = () => {
    if (!active) return;
    frames++;
    if (frames % 3 === 0) {
      analyser.getFloatTimeDomainData(buffer);
      const result = detectPitchYin(buffer, context.sampleRate);
      if (result.frequency) onPitch(result.frequency, result.clarity);
    }
    raf = requestAnimationFrame(sample);
  };
  await context.resume();
  raf = requestAnimationFrame(sample);
  return {
    stop: async () => {
      active = false;
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((track) => track.stop());
      await context.close();
    }
  };
}
