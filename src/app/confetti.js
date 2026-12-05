/**
 * A burst of confetti over the whole screen, for a win in the Android app (table.js and tv.js load it
 * only then). One canvas, about two hundred paper bits, three seconds, then it removes itself.
 */
const COLORS = ['#ffd27a', '#ff7a3d', '#ff2d6f', '#7a3cff', '#2ed9a0', '#4aa8ff', '#ffffff'];

export function confetti({ pieces = 200, ms = 3200 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.className = 'confetti';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50;pointer-events:none';
  document.body.append(c);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  // two cannons, bottom left and bottom right, firing up and in
  const bits = Array.from({ length: pieces }, (_, i) => {
    const left = i % 2 === 0;
    const a = (left ? -1.05 : -2.09) + (Math.random() - 0.5) * 0.7;
    const v = 11 + Math.random() * 9;
    return { x: left ? -10 : innerWidth + 10, y: innerHeight * 0.85, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 6 + Math.random() * 6, h: 4 + Math.random() * 6,
      r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, color: COLORS[i % COLORS.length], flip: Math.random() * 6.28 };
  });
  const start = performance.now();
  const frame = (now) => {
    const t = now - start;
    g.clearRect(0, 0, innerWidth, innerHeight);
    const fade = Math.max(0, Math.min(1, (ms - t) / 600));
    for (const b of bits) {
      b.vy += 0.32; b.vx *= 0.985; b.vy *= 0.985;
      b.x += b.vx; b.y += b.vy; b.r += b.vr; b.flip += 0.18;
      g.save();
      g.globalAlpha = fade;
      g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(b.flip));
      g.fillStyle = b.color; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      g.restore();
    }
    if (t < ms) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}
