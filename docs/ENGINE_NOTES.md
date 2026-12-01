# Engine notes and current implementation boundaries

## Five playable modes
- **Orbital Slingshot** uses a fourth-order Yoshida composition of leapfrog substeps, a softened n-body force field, a small post-Newtonian-style correction, Lagrange-zone markers, a predictive trail, and collectible orbital energy beacons.
- **Cymatic Resonance** evaluates Chladni-like standing-wave fields, finite-difference gradients, particle steering, harmonic mode selection, and phase pulses.
- **Plasma Labyrinth** uses a compact 40 × 40 stable-fluid-inspired grid with semi-Lagrangian advection, diffusion, pressure projection and injected jets.
- **Neuro-Reflex** uses seeded Fibonacci light-signal waves, a directional 65 ms signal-catching test, Fitts/Hick helper metrics and a difficulty director scalar.
- **Forge & Replay** uses seeded level construction, reachability validation, fixed-tick input recording and Base64URL challenge serialization.

## Honest fidelity notes
This project is a non-combat, playable physics-inspired arcade implementation, not a scientific-grade relativistic simulator. The orbital correction is illustrative, Lagrange positions are tactical approximations, the fluid solver is reduced resolution, and the cymatic/acoustic force model is a game abstraction. The 120 Hz fixed-step update is independent of render rate, but browser/device scheduling does not guarantee that a device will sustain 120 rendered frames per second. The current gameplay layer is Canvas 2D. GLSL shader sources are supplied as GPU enhancement assets and are not used to claim a full WebGL2 scene renderer.

Microphone pitch capture, native sensor events, and device haptics require user permission and native Android integration. The web build always includes silent pointer and keyboard alternatives. No microphone data or biometrics are transmitted by default.

## Development
- Node.js 20.11+ and npm. Run: npm install, npm run dev, npm run build.
- Android: run npm run android:add, then npm run android:sync; open the generated android project in Android Studio or run its Gradle task.
- The SvelteKit Vercel adapter serves the app. The SvelteKit endpoint at /api/arena_telemetry validates a bounded telemetry payload; it does not create a public leaderboard or verify player identity.
- The Android GitHub Actions workflow builds a debug APK artifact on main. Pushing a v* tag additionally publishes the APK as a GitHub Release asset.
