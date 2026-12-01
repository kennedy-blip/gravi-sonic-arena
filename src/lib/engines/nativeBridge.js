export function nativePlugins() {
  return globalThis.Capacitor?.Plugins || null;
}

export async function pulseHaptic(durationMs = 24, amplitude = 160) {
  const plugin = nativePlugins()?.TactileHapticEngine;
  if (plugin?.pulse) {
    try { return await plugin.pulse({ durationMs, amplitude }); } catch { /* fall through to browser haptics */ }
  }
  if (typeof navigator !== 'undefined' && navigator.vibrate) return navigator.vibrate(durationMs);
  return false;
}

export async function startNativeGyroscope() {
  const plugin = nativePlugins()?.GameSensorDeck;
  if (!plugin?.startGyroscope) return null;
  return plugin.startGyroscope();
}
