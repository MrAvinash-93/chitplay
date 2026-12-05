/**
 * Pin Spin: a round corkboard spins on the classroom wall; tap to push a pin into it. Every pin has to
 * land between the ones already there; touch one and the run is over. Use up a level's pins to fill
 * the board and go up a level: faster spins, changes of direction, pins already in the way. Every
 * fifth level is a big board that spins in fits and starts. Gold star stickers on the board are worth
 * a bonus. Endless: how far can you get?
 *
 * Angles are measured in the board's own frame. A pin always arrives at the bottom of the screen.
 */
import { H, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

const TAU = Math.PI * 2;
export const FLY = 7;          // ticks a pin is in the air
export const GAP = 0.2;        // how close two pins can be, in radians
export const LEVEL_TICKS = 60 * 20;   // twenty seconds a level: nobody can stall a table for ever
const r3 = (v) => Math.round(v * 1000) / 1000;
const norm = (a) => ((a % TAU) + TAU) % TAU;
const diff = (a, b) => { let d = norm(a - b); if (d > Math.PI) d -= TAU; return d; };
// the app's skill bonus: a pin well clear of every other (in the middle of a gap) is Perfect, worth
// 1 more for each Perfect in a row; one that only just misses another gets a 'Phew!'
const APP = typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();
export const PERFECT = 0.5;
export const pinsFor = (level) => 6 + Math.min(4, Math.floor(level / 2));
export const isBigBoard = (level) => level % 5 === 0;
/** How fast the board turns at this moment, in radians a second. */
export function spinAt(level, t) {
  const base = 1.55 + Math.min(2.2, level * 0.14);
  if (isBigBoard(level)) {
    // smooth boss oscillation with dramatic slow-downs & reversals
    return base * 1.2 * Math.sin(t / 58) * (0.7 + 0.55 * Math.cos(t / 29));
  }
  if (level % 4 === 2) return base * (0.55 + 0.55 * Math.sin(t / 52));                    // pulse speed
  if (level % 4 === 3) return base * 1.08 * Math.tanh(Math.sin(t / 75) * 2.8);            // smooth reverse
  if (level % 4 === 0) return base * (0.85 + 0.65 * Math.sin(t / 34));                    // whip surge
  return base;
}
export function spinModeName(level) {
  if (isBigBoard(level)) return 'BOSS SPIN';
  const m = level % 4;
  return m === 1 ? 'STEADY' : m === 2 ? 'PULSE' : m === 3 ? 'REVERSE' : 'WHIP';
}
function setLevel(s, p) {
  p.pins = pinsFor(p.level);
  p.stuck = [];
  p.stars = [];
  p.lt = 0;
  // pins already in it, more on later levels
  const pre = Math.min(5, Math.floor((p.level - 1) / 1.5));
  for (let i = 0; i < pre; i++) {
    let a = 0;
    for (let k = 0; k < 20; k++) { a = r3(rnd(s) * TAU); if (p.stuck.every(x => Math.abs(diff(a, x)) > GAP * 2)) break; }
    p.stuck.push(a);
  }
  if (rnd(s) < 0.7) {
    let a = r3(rnd(s) * TAU);
    for (let k = 0; k < 20 && p.stuck.some(x => Math.abs(diff(a, x)) < GAP * 2); k++) a = r3(rnd(s) * TAU);
    p.stars.push(a);
  }
}
const arriving = (p) => norm(-Math.PI / 2 - p.rot);

/** A five-pointed star, for the flat picture. */
function star(g, x, y, r) {
  g.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath();
}

export default {
  hint: 'Tap anywhere to pin',
  noWait: true,
  pad: [['a', '📌 Pin']],
  tapToPlay: true,
  init({ n, seed }) {
    const s = { n, seed, t: 0, ev: [], players: seats(n).map(() => ({ level: 1, rot: 0, alive: true, score: 0, fly: 0, was: false, hitAt: null, lt: 0, pop: 0, popAt: -999, popStar: false, clearMsg: '', clearAt: -999 })) };
    s.players.forEach(p => setLevel(s, p));
    return s;
  },
  step(s, inputs) {
    s.t += 1;
    s.players.forEach((p, i) => {
      if (!p.alive) return;
      p.lt += 1;
      if (p.lt > LEVEL_TICKS) { p.alive = false; p.hitAt = null; s.ev.push({ k: 'crash', seat: i, slow: true }); return; }
      p.rot = r3(norm(p.rot + spinAt(p.level, p.lt) * TICK));
      const pressed = !!inputs[i]?.a;
      if (pressed && !p.was && p.fly === 0 && p.pins > 0) { p.fly = FLY; s.ev.push({ k: 'flap', seat: i }); }
      p.was = pressed;
      if (p.fly > 0 && --p.fly === 0) {
        const a = arriving(p);
        if (p.stuck.some(x => Math.abs(diff(a, x)) < GAP)) { p.alive = false; p.hitAt = r3(a); s.ev.push({ k: 'crash', seat: i }); return; }
        const nearest = p.stuck.reduce((m, x) => Math.min(m, Math.abs(diff(a, x))), Math.PI);
        p.stuck.push(r3(a));
        p.pins -= 1;
        p.score += 1;
        p.pop = 1; p.popAt = s.t; p.popStar = false;
        s.ev.push({ k: 'pass', seat: i });
        if (APP && p.stuck.length > 1) {
          if (nearest >= PERFECT) {
            p.perfect = (p.perfect || 0) + 1;
            p.score += p.perfect; p.pop += p.perfect;
            p.said = p.perfect > 1 ? `Perfect ×${p.perfect}!` : 'Perfect!'; p.saidAt = s.t;
            s.ev.push({ k: 'perfect', seat: i, n: p.perfect });
          } else {
            p.perfect = 0;
            if (nearest < GAP * 1.3) { p.said = 'Phew!'; p.saidAt = s.t; s.ev.push({ k: 'phew', seat: i }); }
          }
        }
        const hit = p.stars.findIndex(x => Math.abs(diff(a, x)) < 0.26);
        if (hit >= 0) {
          p.stars.splice(hit, 1); p.score += 5; p.pop += 5; p.popStar = true;
          // Hitting a gold star sticker earns +1 live CP Coin!
          s.ev.push({ k: 'cpcoin', seat: i, combo: 3, n: 1 });
        }
        if (p.pins === 0) {
          const boss = isBigBoard(p.level);
          const bonus = boss ? p.level * 3 : p.level * 2;
          p.score += bonus;
          p.pop += bonus;
          p.clearMsg = boss ? `👑 BOSS CLEARED! +${bonus} · 🪙+2 CP` : `🎉 LEVEL ${p.level} CLEAR! +${bonus}`;
          p.clearAt = s.t;
          if (boss) s.ev.push({ k: 'cpcoin', seat: i, combo: 4, n: 2 });
          s.ev.push({ k: 'round', seat: i, level: p.level });
          p.level += 1;
          setLevel(s, p);
        }
      }
    });
  },
  revive(s, seat) {
    const p = s.players[seat];
    p.alive = true;
    if (p.hitAt != null) p.stuck = p.stuck.filter(x => Math.abs(diff(x, p.hitAt)) > 0.5);
    p.fly = 0;
    p.lt = 0;
  },
  over(s) {
    const alive = s.players.map((p, i) => p.alive ? i : -1).filter(i => i >= 0);
    if (s.n > 1 && alive.length === 1) return { scores: s.players.map(p => p.score), winners: alive, endless: true };
    if (alive.length) return null;
    const scores = s.players.map(p => p.score), top = Math.max(...scores);
    return { scores, winners: s.n > 1 ? seats(s.n).filter(i => scores[i] === top) : (top > 0 ? [0] : []), endless: true };
  },
  score: (s, seat) => s.players?.[seat]?.score || 0,
  // pins when the spot that will be at the bottom on arrival is clear, and gets less exact as it climbs
  bot(s, seat) {
    const p = s.players[seat];
    if (!p?.alive || p.fly > 0) return {};
    const ahead = norm(-Math.PI / 2 - (p.rot + spinAt(p.level, p.lt) * TICK * FLY));
    const margin = GAP + 0.08 - Math.min(0.12, p.level * 0.012) + Math.sin(s.t / 17 + seat) * 0.05;
    const clear = p.stuck.every(x => Math.abs(diff(ahead, x)) > margin);
    return { a: clear && (s.t + seat * 3) % 9 === 0 };
  },
  hud(g, s, names) {
    scoreBar(g, s.players.map((p, i) => [`${names[i] || `P${i + 1}`} L${p.level}`, p.alive ? p.score : `${p.score} ✕`, SEAT_COLORS[i]]));
    const transformScale = g.getTransform ? g.getTransform().a : 2;
    const actualH = g.canvas.height / (transformScale || 2);
    const isPort = actualH > H;

    s.players.forEach((p, i) => {
      const w = W / s.n, cx = i * w + w / 2;
      g.save();
      g.textAlign = 'center'; g.textBaseline = 'middle';

      // Portrait top HUD sits cleanly BELOW the DOM You/Score/CP strip (~y=248 in 640-wide canvas space)
      const topPillY = isPort ? 250 : 48;
      const curSp = spinAt(p.level, p.lt);
      const dirArrow = curSp >= 0 ? '↺' : '↻';
      const boss = isBigBoard(p.level);
      const topPills = [
        {
          txt: `${dirArrow} LVL ${p.level} · ${spinModeName(p.level)}`,
          col: boss ? '#ff6b5b' : '#ffd27a',
          bg: boss ? 'rgba(120, 22, 18, .88)' : 'rgba(16, 26, 22, .86)',
        },
        (p.perfect || 0) >= 2 && p.alive ? {
          txt: `✨ PERFECT ×${p.perfect}`,
          col: '#fde047',
          bg: 'rgba(110, 62, 8, .88)',
        } : null,
      ].filter(Boolean);
      if (topPills.length && p.alive) {
        g.font = '800 13px system-ui, sans-serif';
        const gap = 8;
        const ws = topPills.map(b => g.measureText(b.txt).width + 22);
        const tot = ws.reduce((a, b) => a + b, 0) + gap * (topPills.length - 1);
        let px = cx - tot / 2;
        topPills.forEach((b, bi) => {
          const bw = ws[bi];
          g.fillStyle = b.bg;
          g.beginPath();
          if (g.roundRect) g.roundRect(px, topPillY - 13, bw, 26, 13); else g.rect(px, topPillY - 13, bw, 26);
          g.fill();
          g.strokeStyle = b.col; g.lineWidth = 1.4; g.stroke();
          g.fillStyle = '#fff';
          g.fillText(b.txt, px + bw / 2, topPillY + 0.5);
          px += bw + gap;
        });
      }

      // Pin Rack & Timer tray placed cleanly up top (below mode pill in portrait; bottom in landscape) — zero overlap with bottom Gift/Chat icons!
      const totalPins = pinsFor(p.level);
      const trayW = Math.min(w - 28, 300);
      const trayH = 44;
      const trayY = isPort ? (topPillY + 20) : (H - 48);
      const trayX = cx - trayW / 2;
      g.fillStyle = 'rgba(12, 18, 26, .84)';
      g.beginPath();
      if (g.roundRect) g.roundRect(trayX, trayY, trayW, trayH, 15); else g.rect(trayX, trayY, trayW, trayH);
      g.fill();
      g.strokeStyle = boss ? '#ff6b5b' : 'rgba(255, 210, 122, .48)';
      g.lineWidth = 1.4; g.stroke();

      g.font = '800 11px system-ui, sans-serif';
      g.fillStyle = boss ? '#ff9688' : '#ffe599';
      g.fillText(boss ? `👑 BOSS BOARD · ${p.pins}/${totalPins} PINS` : `PINS LEFT · ${p.pins}/${totalPins}`, cx, trayY + 10.5);

      const pinSpan = Math.min(20, (trayW - 36) / Math.max(1, totalPins));
      const startX = cx - ((totalPins - 1) * pinSpan) / 2;
      for (let k = 0; k < totalPins; k++) {
        const px = startX + k * pinSpan;
        const leftPin = k < p.pins;
        g.globalAlpha = leftPin ? 1 : 0.22;
        g.fillStyle = '#e2e8f0'; g.fillRect(px - 1, trayY + 23.5, 2, 9);
        g.fillStyle = leftPin ? SEAT_COLORS[i] : '#64748b';
        g.beginPath(); g.arc(px, trayY + 21.5, leftPin ? 4.6 : 3.6, 0, TAU); g.fill();
        if (leftPin) {
          g.fillStyle = '#fff'; g.beginPath(); g.arc(px - 1.3, trayY + 20.2, 1.2, 0, TAU); g.fill();
        }
      }
      g.globalAlpha = 1;

      if (p.alive) {
        const left = Math.max(0, 1 - p.lt / LEVEL_TICKS);
        const bx = trayX + 14, bw = trayW - 28, by = trayY + trayH - 5.5;
        g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(bx, by, bw, 3.5);
        g.fillStyle = left > 0.35 ? '#4ade80' : left > 0.16 ? '#ffd23f' : '#ff5a4f';
        g.fillRect(bx, by, bw * left, 3.5);
      }

      // Level Clear Celebration Banner (cleanly below Pin Rack tray!)
      const cAge = s.t - (p.clearAt ?? -999);
      if (p.clearMsg && cAge >= 0 && cAge < 85) {
        g.save();
        g.globalAlpha = cAge < 12 ? cAge / 12 : cAge > 62 ? (85 - cAge) / 23 : 1;
        g.font = '900 14px system-ui, sans-serif';
        const cw = Math.min(w - 24, g.measureText(p.clearMsg).width + 28);
        const cy = isPort ? (trayY + trayH + 22) : 84;
        g.fillStyle = 'rgba(18, 12, 34, .92)';
        g.beginPath();
        if (g.roundRect) g.roundRect(cx - cw / 2, cy - 14, cw, 28, 14); else g.rect(cx - cw / 2, cy - 14, cw, 28);
        g.fill();
        g.strokeStyle = '#ffd23f'; g.lineWidth = 1.5; g.stroke();
        g.fillStyle = '#fff5c2';
        g.fillText(p.clearMsg, cx, cy + 0.5);
        g.restore();
      }

      // Score / CP Coin pop-up cleanly below the top tray
      const age = s.t - p.popAt;
      if (age >= 0 && age < 42) {
        g.save(); g.globalAlpha = 1 - age / 42;
        g.font = `900 ${p.pop >= 5 ? 28 : 24}px system-ui, sans-serif`;
        g.strokeStyle = 'rgba(0,0,0,.62)'; g.lineWidth = 5;
        g.fillStyle = p.pop >= 5 || p.popStar ? '#ffd23f' : '#fff';
        const y = (isPort ? (trayY + trayH + 50) : 78) - age * 0.55;
        const txt = p.popStar ? `🪙 +1 CP · +${p.pop}` : `+${p.pop}`;
        g.strokeText(txt, cx, y); g.fillText(txt, cx, y);
        g.restore();
      }
      // Perfect / Phew badge cleanly under score pop-up
      const sAge = s.t - (p.saidAt ?? -999);
      if (p.said && sAge >= 0 && sAge < 46) {
        g.save(); g.globalAlpha = 1 - sAge / 46;
        g.font = '900 22px system-ui, sans-serif';
        g.strokeStyle = 'rgba(0,0,0,.62)'; g.lineWidth = 5;
        g.fillStyle = p.said === 'Phew!' ? '#9fe8ff' : '#ffd23f';
        const y = (isPort ? (trayY + trayH + 80) : 108) - sAge * 0.4;
        g.strokeText(p.said, cx, y); g.fillText(p.said, cx, y);
        g.restore();
      }
      g.restore();
    });
  },
  draw(g, s, names) {
    g.fillStyle = '#20352a'; g.fillRect(0, 0, W, H);
    s.players.forEach((p, i) => {
      const cx = (W / s.n) * (i + 0.5), cy = 170, r = Math.min(90, (W / s.n) * 0.32);
      g.save(); g.translate(cx, cy); g.rotate(-p.rot);
      g.fillStyle = isBigBoard(p.level) ? '#b5341f' : '#c89b62'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      g.strokeStyle = '#7a5530'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, r - 3, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(90,60,30,.35)'; for (let k = 0; k < 40; k++) { const a = k * 2.4, d = (k * 37) % (r - 10); g.fillRect(Math.cos(a) * d, Math.sin(a) * d, 2, 2); }
      p.stars.forEach((a) => { g.fillStyle = '#ffd23f'; star(g, Math.cos(a) * (r - 18), -Math.sin(a) * (r - 18), 11); g.fill(); });
      p.stuck.forEach((a) => {
        const x = Math.cos(a), y = -Math.sin(a);
        g.strokeStyle = '#c9ced6'; g.lineWidth = 2; g.beginPath(); g.moveTo(x * (r - 6), y * (r - 6)); g.lineTo(x * (r + 22), y * (r + 22)); g.stroke();
        g.fillStyle = SEAT_COLORS[i]; g.beginPath(); g.arc(x * (r + 26), y * (r + 26), 7, 0, TAU); g.fill();
      });
      g.restore();
      const y = p.fly > 0 ? cy + r + 22 + (p.fly / FLY) * 90 : H - 74;
      if (p.alive && p.pins > 0) { g.fillStyle = '#c9ced6'; g.fillRect(cx - 1, y, 2, 24); g.fillStyle = SEAT_COLORS[i]; g.beginPath(); g.arc(cx, y + 28, 8, 0, TAU); g.fill(); }
    });
    this.hud(g, s, names);
  },
};
