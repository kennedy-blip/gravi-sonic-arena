<script>
  function press(key) { window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); }
  function release(key) { window.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true })); }
</script>
<div class="touch-overlay" aria-label="Virtual touch controls">
  <button class="touch-stick" on:pointerdown={() => press('w')} on:pointerup={() => release('w')} on:pointerleave={() => release('w')} on:pointercancel={() => release('w')} aria-label="Thrust">▲</button>
  <div class="touch-buttons">
    <button on:pointerdown={() => press('a')} on:pointerup={() => release('a')} on:pointerleave={() => release('a')} aria-label="Rotate left">◀</button>
    <button on:pointerdown={() => press(' ')} on:pointerup={() => release(' ')} on:pointerleave={() => release(' ')} aria-label="Action and parry">PARRY</button>
    <button on:pointerdown={() => press('d')} on:pointerup={() => release('d')} on:pointerleave={() => release('d')} aria-label="Rotate right">▶</button>
  </div>
</div>
