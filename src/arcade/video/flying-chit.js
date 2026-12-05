/**
 * Flying Chit: Tunnel-Race-grade 3D winged paper chit flying through an endless sunlit-to-night classroom.
 * Touch glowing 3D Time Boost Stopwatches to refill your fast-draining timer & chain combos, collect 3D Gold CP Coins,
 * grab strictly rare non-duplicate Shield & Magnet power-ups, and dodge ceiling fans & flying books.
 */
import { H, levelTag, r1, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const AHEAD = 76;
export const LEVEL_D = 320;
export const STAGES = ['Morning class', 'Fans on', 'Moving clocks', 'Paper storm', 'Night class'];
export const levelOf = (d) => 1 + Math.floor(d / LEVEL_D);
export const stageName = (level) => STAGES[Math.min(level, STAGES.length) - 1];
export const speedAt = (d) => Math.min(31, 13.8 + d * 0.014);
const STEER = 3.25;
const hoopSize = (d) => Math.max(0.24, 0.30 - d * 0.00005);
export const GRAZE = 0.08;
export const HITBOX = 0.82;
export const SHIELD_TICKS = 60 * 10;
export const MAGNET_TICKS = 60 * 9;
const PULL = 0.014;
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const glideCurve = (v) => {
  const c = clamp(v, -1, 1);
  return Math.sign(c) * (Math.abs(c) * 0.68 + c * c * 0.32);
};

export function placeAt(o, t) {
  return {
    x: o.sw ? clamp(o.bx + Math.sin(t / 45 + o.ph) * o.sw, -0.95, 0.95) : o.x,
    y: o.bob ? clamp(o.by + Math.sin(t / 38 + o.ph) * o.bob, -0.8, 0.8) : o.y,
  };
}

function spawn(s) {
  s.spawnCount = (s.spawnCount || 0) + 1;
  const lvl = Math.min(1, s.d / 1700), level = s.level || 1;

  // Every new level opens with a sleek Golden Bangle (+10 · +1 CP · Bonus Lift)
  if (s.gold) {
    s.gold = false;
    s.px = r2((s.px || 0) / 2); s.py = r2((s.py || 0) / 2);
    s.objs.push({ k: 'hoop', gold: true, z: r1(s.at), x: s.px, y: s.py, r: 0.31 });
    s.at += 20;
    return;
  }

  // Fewer, wider-spaced rings that get even sparser as distance rises so runs stay short & high-stakes!
  const gap = 20.0 + Math.min(8.5, s.d * 0.0085), time = gap / speedAt(s.at);
  const reach = Math.max(0.32, Math.min(0.95, STEER * time * 0.42));
  const prevX = s.px || 0, prevY = s.py || 0;
  const x = r2(clamp(prevX + (rnd(s) * 2 - 1) * reach, -0.76, 0.76));
  const y = r2(clamp(prevY + (rnd(s) * 2 - 1) * reach * 0.75, -0.66, 0.66));
  s.px = x; s.py = y;

  const hoop = { k: 'hoop', z: r1(s.at), x, y, r: r2(hoopSize(s.d)) };
  if (level >= 2 && rnd(s) < Math.min(0.75, 0.28 + (level - 2) * 0.14)) {
    Object.assign(hoop, { bx: x, sw: r2(0.24 + Math.min(0.28, (level - 2) * 0.06)), ph: r2(rnd(s) * 6) });
  }
  s.objs.push(hoop);

  // Strictly rare, non-duplicate Shield & Magnet power-ups (tuned for wider ring spacing!)
  const hasActiveShield = s.chits.some(c => c.alive && c.shield > 0);
  const hasActiveMagnet = s.chits.some(c => c.alive && c.magnet > 0);
  const hasShieldAhead = s.objs.some(o => o.k === 'shield');
  const hasMagnetAhead = s.objs.some(o => o.k === 'magnet');
  let placedPower = false;
  if (s.spawnCount >= 6 && s.spawnCount - (s.lastPowerAt || -99) >= 10 && rnd(s) < 0.12) {
    const poolChoices = [];
    if (!hasActiveMagnet && !hasMagnetAhead) poolChoices.push('magnet');
    if (s.spawnCount >= 9 && !hasActiveShield && !hasShieldAhead && s.spawnCount - (s.lastShieldAt || -99) >= 14) poolChoices.push('shield');
    if (poolChoices.length) {
      const pk = poolChoices[Math.floor(rnd(s) * poolChoices.length)];
      s.objs.push({ k: pk, z: r1(s.at + gap * 0.48), x: r2((prevX + x) * 0.5), y: r2((prevY + y) * 0.5), r: 0.24 });
      s.lastPowerAt = s.spawnCount;
      if (pk === 'shield') s.lastShieldAt = s.spawnCount;
      placedPower = true;
    }
  }

  // Balanced 3D Gold "CP" Coin floating gently along the corridor (~34% of gaps)
  if (!placedPower && s.spawnCount >= 2 && rnd(s) < 0.34) {
    s.objs.push({ k: 'coin', z: r1(s.at + gap * 0.50), x: r2(clamp((prevX + x) * 0.5 + (rnd(s) - 0.5) * 0.28, -0.78, 0.78)), y: r2(clamp((prevY + y) * 0.5 + (rnd(s) - 0.5) * 0.22, -0.66, 0.66)), r: 0.22 });
  }

  // Classroom hazards (flying book stacks & ceiling fans) patrolling the wide gaps between rings!
  if (rnd(s) < 0.58 + lvl * 0.32) {
    const k = level >= 2 && rnd(s) < 0.52 ? 'fan' : 'book';
    const a = rnd(s) * Math.PI * 2, far = 0.44 + rnd(s) * 0.34;
    const ox = r2(clamp(x + Math.cos(a) * far, -0.84, 0.84)), oy = r2(clamp(y + Math.sin(a) * far * 0.78, -0.68, 0.68));
    const o = { k, z: r1(s.at + gap * (0.32 + rnd(s) * 0.34)), x: ox, y: oy, r: k === 'fan' ? 0.35 : 0.28 };
    if (k === 'book' && level >= 3 && rnd(s) < 0.55) Object.assign(o, { bx: ox, sw: 0.3, ph: r2(rnd(s) * 6) });
    if (k === 'fan' && level >= 4 && rnd(s) < 0.6) Object.assign(o, { by: oy, bob: 0.35, ph: r2(rnd(s) * 6) });
    s.objs.push(o);
  }
  s.at += gap;
}

export default {
  hint: 'Drag to touch ⏱️ Time Boosts for extra time & grab CP coins!',
  noWait: true,
  pad: [['u', '▲'], ['d', '▼'], ['l', '◀'], ['r', '▶']],
  analog: 'xy',
  init({ n, seed }) {
    const s = {
      n, seed, t: 0, d: 0, at: 20, px: 0, py: 0, objs: [], ev: [], level: 1, levelAt: -999,
      gold: false, spawnCount: 0, lastPowerAt: -99, lastShieldAt: -99, ringAt: -99, smashAt: -99,
      chits: seats(n).map(i => ({
        x: r2((i - (n - 1) / 2) * 0.35), y: 0, vx: 0, vy: 0, alive: true, score: 0, lift: 1,
        combo: 0, hit: 0, best: 0, hoops: 0, shield: 0, magnet: 0, pop: 0, popTxt: '', popCol: '#ffffff', popAt: -999,
      })),
    };
    while (s.at < AHEAD) spawn(s);
    return s;
  },
  score: (s, seat) => s.chits?.[seat]?.score || 0,
  step(s, inputs) {
    s.t += 1;
    const from = s.d;
    s.d = Math.round((s.d + speedAt(s.d) * TICK) * 100) / 100;
    if (levelOf(s.d) > s.level) {
      s.level = levelOf(s.d);
      s.levelAt = s.t;
      s.gold = true;
      s.ev.push({ k: 'level', seat: -1, level: s.level, name: stageName(s.level) });
    }
    s.objs.forEach((o) => { if (o.sw || o.bob) { const p = placeAt(o, s.t); o.x = r2(p.x); o.y = r2(p.y); } });
    while (s.at < s.d + AHEAD) spawn(s);

    // Strictly purge any duplicate Shield or Magnet ahead if its timer is already running!
    const activeShield = s.chits.some(c => c.alive && c.shield > 0);
    const activeMagnet = s.chits.some(c => c.alive && c.magnet > 0);
    s.objs = s.objs.filter(o => o.z > s.d - 2 && !o.gone && !(o.k === 'shield' && activeShield) && !(o.k === 'magnet' && activeMagnet));

    // Fast-draining Time bar that accelerates steadily so every Stopwatch touch feels clutch!
    const drain = 0.165 + Math.min(0.28, s.d * 0.00026);
    const next = s.objs.find(o => o.k === 'hoop' && !o.gone && o.z > s.d);

    s.chits.forEach((c, i) => {
      if (!c.alive) { c.y = r3(Math.max(-1.2, c.y - 0.02)); return; }
      const inp = inputs[i] || {};
      const ix = Number.isFinite(inp.x) ? inp.x : (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
      const iy = Number.isFinite(inp.y) ? -inp.y : (inp.u ? 1 : 0) - (inp.d ? 1 : 0);
      // Silky Tunnel-Race-style aerodynamic glide: smooth precision near center, nimble agility on full tilt, graceful float on release
      const txv = glideCurve(ix) * STEER;
      const tyv = glideCurve(iy) * STEER * 0.92;
      const ax = Math.abs(ix) > 0.03 ? 0.22 : 0.14;
      const ay = Math.abs(iy) > 0.03 ? 0.22 : 0.14;
      c.vx = r3(c.vx + (txv - c.vx) * ax);
      c.vy = r3(c.vy + (tyv - c.vy) * ay);
      let nx = c.x + c.vx * TICK;
      let ny = c.y + c.vy * TICK;
      // Soft corridor wall cushion so gliding along edges feels silky instead of snapping hard
      if (nx > 1) { nx = 1; c.vx = r3(c.vx * 0.35); }
      else if (nx < -1) { nx = -1; c.vx = r3(c.vx * 0.35); }
      if (ny > 0.85) { ny = 0.85; c.vy = r3(c.vy * 0.35); }
      else if (ny < -0.85) { ny = -0.85; c.vy = r3(c.vy * 0.35); }
      c.x = r3(nx);
      c.y = r3(ny);

      if (c.shield > 0) c.shield -= 1;
      if (c.magnet > 0) c.magnet -= 1;
      if (c.hit > 0) c.hit -= 1;

      // Gentle magnetic centering toward the next bangle (stronger while Magnet is active!)
      if (next && next.z - s.d < 15) {
        const dx = next.x - c.x, dy = next.y - c.y;
        const pullR = c.magnet > 0 ? next.r + 0.45 : next.r + 0.30;
        if (Math.hypot(dx, dy) < pullR) {
          const p = c.magnet > 0 ? PULL * 1.45 : PULL;
          c.x = r3(c.x + dx * p); c.y = r3(c.y + dy * p);
        }
      }

      // Active Magnet smoothly pulls nearby 3D Gold CP Coins straight into your chit!
      if (c.magnet > 0) {
        for (const o of s.objs) {
          if (o.k === 'coin' && !o.gone && o.z > s.d - 1 && o.z - s.d < 20) {
            o.x = r2(o.x + (c.x - o.x) * 0.22);
            o.y = r2(o.y + (c.y - o.y) * 0.22);
            if (o.z - s.d < 5 && Math.hypot(c.x - o.x, c.y - o.y) < 0.42) {
              o.gone = true;
              c.score += 5;
              c.pop = 5; c.popTxt = '+5 · 🪙+1 CP'; c.popCol = '#ffd23f'; c.popAt = s.t;
              s.ev.push({ k: 'cpcoin', seat: i, combo: Math.max(1, c.combo), n: 1 });
            }
          }
        }
      }

      c.lift = Math.round((c.lift - drain * TICK) * 1000) / 1000;

      for (const o of s.objs) {
        if (o.gone) continue;
        const dist = Math.hypot(c.x - o.x, c.y - o.y);
        // Responsive touch window for 3D Time Boost Stopwatches & Golden Hourglasses — instant pop + time refill!
        if (o.k === 'hoop') {
          const inTouchZ = o.z > from - 0.7 && o.z <= s.d + 0.65;
          const passedZ = o.z > from && o.z <= s.d;
          if (inTouchZ && dist < o.r + GRAZE) {
            o.gone = true;
            if (o.gold) {
              c.score += 10;
              c.hoops += 1;
              c.lift = 1;
              c.pop = 10; c.popTxt = '⏳ FULL TIME · 🪙+1 CP!'; c.popCol = '#ffd23f'; c.popAt = s.t;
              s.ringAt = s.t; s.ringX = o.x; s.ringY = o.y; s.ringGold = true;
              s.ev.push({ k: 'cpcoin', seat: i, combo: 3, n: 1 });
            } else {
              c.combo += 1;
              c.hoops += 1;
              c.best = Math.max(c.best, c.combo);
              const pts = Math.min(5, c.combo);
              c.score += pts;
              c.pop = pts; c.popAt = s.t;
              c.lift = 1;
              s.ringAt = s.t; s.ringX = o.x; s.ringY = o.y; s.ringGold = false;
              if (c.combo > 0 && c.combo % 5 === 0) {
                c.popTxt = `⏱️ FULL TIME · 🪙+1 CP!`; c.popCol = '#ffd23f';
                s.ev.push({ k: 'cpcoin', seat: i, combo: c.combo, n: 1 });
              } else {
                c.popTxt = `⏱️ FULL TIME +${pts}`; c.popCol = '#4ade80';
                s.ev.push({ k: 'star', seat: i, combo: c.combo });
              }
            }
          } else if (passedZ && c.combo && !o.gold) {
            c.combo = 0;
            s.ev.push({ k: 'miss', seat: i });
          }
          continue;
        }
        if (!(o.z > from && o.z <= s.d)) continue;
        if (o.k === 'coin') {
          if (dist < o.r + 0.16) {
            o.gone = true;
            c.score += 5;
            c.pop = 5; c.popTxt = '+5 · 🪙+1 CP'; c.popCol = '#ffd23f'; c.popAt = s.t;
            s.ev.push({ k: 'cpcoin', seat: i, combo: Math.max(1, c.combo), n: 1 });
          }
        } else if (o.k === 'shield') {
          if (dist < o.r + 0.20) {
            o.gone = true;
            c.shield = SHIELD_TICKS;
            c.pop = 0; c.popTxt = '🛡️ SHIELD 10s!'; c.popCol = '#38bdf8'; c.popAt = s.t;
            s.ev.push({ k: 'power', seat: i, p: 'shield' });
          }
        } else if (o.k === 'magnet') {
          if (dist < o.r + 0.20) {
            o.gone = true;
            c.magnet = MAGNET_TICKS;
            c.pop = 0; c.popTxt = '🧲 MAGNET 9s!'; c.popCol = '#ff6b5b'; c.popAt = s.t;
            s.ev.push({ k: 'power', seat: i, p: 'magnet' });
          }
        } else if (dist < o.r * HITBOX) {
          if (c.shield > 0) {
            // Active Shield SMASHES right through fans & books for +15 bonus!
            o.gone = true;
            c.score += 15;
            c.pop = 15; c.popTxt = '💥 SMASH +15!'; c.popCol = '#38bdf8'; c.popAt = s.t;
            s.smashAt = s.t; s.smashX = o.x; s.smashY = o.y;
            s.ev.push({ k: 'smash', seat: i });
          } else if (c.hit <= 0) {
            c.lift -= 0.38;
            c.combo = 0;
            c.hit = 36;
            s.ev.push({ k: 'hit', seat: i, victim: i });
          }
        }
      }
      if (c.lift <= 0) { c.lift = 0; c.alive = false; s.ev.push({ k: 'crash', seat: i }); }
    });
  },
  revive(s, seat) {
    const c = s.chits[seat];
    Object.assign(c, { alive: true, lift: 0.62, hit: 60, shield: 60 * 2, combo: 0, vx: 0, vy: 0 });
    s.objs = s.objs.filter(o => o.k === 'hoop' || o.k === 'coin' || o.z > s.d + 16);
  },
  over(s) {
    const alive = s.chits.map((c, i) => c.alive ? i : -1).filter(i => i >= 0);
    if (s.n > 1 && alive.length === 1) return { scores: s.chits.map(c => c.score), winners: alive, endless: true };
    if (alive.length) return null;
    const scores = s.chits.map(c => c.score), top = Math.max(...scores);
    return { scores, winners: s.n > 1 ? seats(s.n).filter(i => scores[i] === top) : (top > 0 ? [0] : []), endless: true };
  },
  bot(s, seat) {
    const c = s.chits[seat];
    if (!c?.alive) return {};
    if ((s.t + seat * 97) % 420 < 24 + Math.min(42, s.d / 60)) return {};
    const hoop0 = s.objs.find(o => o.k === 'hoop' && o.z > s.d + 1);
    if (!hoop0) return {};
    const when = s.t + ((hoop0.z - s.d) / speedAt(s.d)) * 60;
    const hoop = { ...hoop0, ...placeAt(hoop0, when) };
    const wobble = Math.sin(s.t / 23 + seat * 2) * (0.22 + s.d * 0.00012);
    let tx = hoop.x + wobble, ty = hoop.y - wobble * 0.6;
    const block = s.objs.find(o => (o.k === 'fan' || o.k === 'book') && o.z > s.d && o.z < hoop.z && Math.hypot(o.x - tx, o.y - ty) < o.r + 0.12);
    if (block) { tx += Math.sign(tx - block.x || 1) * 0.35; }
    return { x: clamp((tx - c.x) * 3, -1, 1), y: clamp(-(ty - c.y) * 3, -1, 1) };
  },
  hud(g, s, names) {
    const layout = scoreBar(g, s.chits.map((c, i) => [names[i] || `P${i + 1}`, c.alive ? c.score : `${c.score} ✕`, SEAT_COLORS[i]]));
    const transformScale = g.getTransform ? g.getTransform().a : 2;
    const actualH = g.canvas.height / (transformScale || 2);
    const isPort = actualH > H;
    const me = s.chits[0];

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';

    if (isPort) {
      // Row 1: Time energy bar + Stage progress pill cleanly BELOW DOM .tv-vs-strip!
      const topY = Math.max(304, Math.round(actualH * 0.22));
      const lift = Math.max(0, Math.min(1, me?.lift ?? 0));
      const low = lift <= 0.3;
      const liftW = 186, stageTxt = `LVL ${s.level} · ${stageName(s.level).toUpperCase()}`;
      g.font = '900 12px system-ui, sans-serif';
      const stageW = Math.max(166, g.measureText(stageTxt).width + 24);
      const gap = 10;
      const x0 = (W - (liftW + gap + stageW)) / 2;

      g.fillStyle = 'rgba(10, 14, 28, .86)';
      g.beginPath();
      if (g.roundRect) g.roundRect(x0, topY - 14, liftW, 28, 14); else g.rect(x0, topY - 14, liftW, 28);
      g.fill();
      g.strokeStyle = low ? (Math.floor(s.t / 8) % 2 ? '#ff4d4d' : '#ff9f43') : '#4ade80';
      g.lineWidth = 1.5; g.stroke();
      const barX = x0 + 52, barW = liftW - 64;
      g.fillStyle = 'rgba(255,255,255,.15)';
      g.beginPath();
      if (g.roundRect) g.roundRect(barX, topY - 5, barW, 10, 5); else g.rect(barX, topY - 5, barW, 10);
      g.fill();
      g.fillStyle = low ? (Math.floor(s.t / 8) % 2 ? '#ff4d4d' : '#ff9f43') : lift > 0.55 ? '#4ade80' : '#ffd23f';
      g.beginPath();
      if (g.roundRect) g.roundRect(barX, topY - 5, Math.max(4, barW * lift), 10, 5); else g.rect(barX, topY - 5, barW * lift, 10);
      g.fill();
      g.font = '900 11px system-ui, sans-serif';
      g.fillStyle = low ? '#ff8a8a' : '#e2e8f0';
      g.fillText('⏱️ TIME', x0 + 28, topY + 0.5);

      const sx = x0 + liftW + gap;
      const into = (s.d % LEVEL_D) / LEVEL_D;
      g.fillStyle = 'rgba(10, 14, 28, .86)';
      g.beginPath();
      if (g.roundRect) g.roundRect(sx, topY - 14, stageW, 28, 14); else g.rect(sx, topY - 14, stageW, 28);
      g.fill();
      g.fillStyle = 'rgba(255, 210, 63, .24)';
      g.beginPath();
      if (g.roundRect) g.roundRect(sx + 2, topY - 12, Math.max(8, (stageW - 4) * into), 24, 12); else g.rect(sx + 2, topY - 12, (stageW - 4) * into, 24);
      g.fill();
      g.strokeStyle = 'rgba(255, 210, 122, .6)'; g.lineWidth = 1.4;
      g.beginPath();
      if (g.roundRect) g.roundRect(sx, topY - 14, stageW, 28, 14); else g.rect(sx, topY - 14, stageW, 28);
      g.stroke();
      g.font = '900 12px system-ui, sans-serif';
      g.fillStyle = '#ffffff';
      g.fillText(stageTxt, sx + stageW / 2, topY + 0.5);

      // Row 2 (y = 290): Active Shield / Magnet timer pills + Combo badge cleanly aligned!
      const badges = [];
      if (me?.alive && me.shield > 0) badges.push({ txt: `🛡️ ${Math.ceil(me.shield / 60)}s`, pct: me.shield / SHIELD_TICKS, col: '#38bdf8' });
      if (me?.alive && me.magnet > 0) badges.push({ txt: `🧲 ${Math.ceil(me.magnet / 60)}s`, pct: me.magnet / MAGNET_TICKS, col: '#ff6b5b' });
      if (me?.alive && me.combo > 1) {
        const k = Math.min(5, me.combo);
        badges.push({ txt: `🔥 ×${me.combo}`, pct: null, col: ['#fff', '#fff', '#fff36b', '#ffc23f', '#ff8a3d', '#ff5a4f'][k] });
      }
      if (badges.length) {
        const bw = 104, bgap = 10, py = topY + 40;
        badges.forEach((b, idx) => {
          const cx = W / 2 + (idx - (badges.length - 1) / 2) * (bw + bgap);
          const bx = cx - bw / 2, by = py - 12;
          g.fillStyle = 'rgba(10, 14, 28, .86)';
          g.beginPath();
          if (g.roundRect) g.roundRect(bx, by, bw, 24, 12); else g.rect(bx, by, bw, 24);
          g.fill();
          if (b.pct != null) {
            g.fillStyle = b.col; g.globalAlpha = 0.28;
            g.beginPath();
            if (g.roundRect) g.roundRect(bx + 2, by + 2, (bw - 4) * Math.max(0, Math.min(1, b.pct)), 20, 10); else g.rect(bx + 2, by + 2, (bw - 4) * b.pct, 20);
            g.fill(); g.globalAlpha = 1;
          }
          g.strokeStyle = b.col; g.lineWidth = 1.4;
          g.beginPath();
          if (g.roundRect) g.roundRect(bx, by, bw, 24, 12); else g.rect(bx, by, bw, 24);
          g.stroke();
          g.font = '900 12px system-ui, sans-serif';
          g.fillStyle = b.pct == null ? b.col : '#ffffff';
          g.fillText(b.txt, cx, py + 0.5);
        });
      }

      // Floating bangle / CP / smash callout cleanly visible below HUD pills
      const age = s.t - (me?.popAt ?? -999);
      if (me && age >= 0 && age < 42) {
        g.save();
        g.globalAlpha = 1 - age / 42;
        g.font = `900 ${me.pop >= 10 ? 23 : 20}px system-ui, sans-serif`;
        g.strokeStyle = 'rgba(0,0,0,.78)'; g.lineWidth = 5;
        g.fillStyle = me.popCol || '#ffd23f';
        const y = topY + 86 - age * 0.7;
        const txt = me.popTxt || `+${me.pop}`;
        g.strokeText(txt, W / 2, y); g.fillText(txt, W / 2, y);
        g.restore();
      }
    } else {
      const { left, cellWidth, gap } = layout;
      s.chits.forEach((c, i) => {
        const x0 = left + i * (cellWidth + gap), cx = x0 + cellWidth / 2;
        g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x0, 38, cellWidth, 8);
        g.fillStyle = c.lift > 0.3 ? '#7dff9a' : (Math.floor(s.t / 8) % 2 ? '#ff6b5b' : '#ffb3a8');
        g.fillRect(x0, 38, cellWidth * Math.max(0, c.lift), 8);
        g.fillStyle = '#fff'; g.font = '800 10px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText('TIME', x0 + 4, 42.5);
        if (!c.alive) return;
        if (c.combo > 1) {
          const k = Math.min(5, c.combo), fresh = s.t - c.popAt < 10 ? 1.15 : 1;
          const base = s.n > 1 ? Math.min(20 + k * 2, cellWidth / 6.2) : 20 + k * 2;
          g.font = `900 ${Math.round(base * fresh)}px system-ui, sans-serif`; g.textAlign = 'center';
          g.fillStyle = ['#fff', '#fff', '#fff36b', '#ffc23f', '#ff8a3d', '#ff5a4f'][k];
          g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4;
          const word = s.n > 2 ? `×${k}` : `COMBO ×${k}`;
          g.strokeText(word, cx, 66); g.fillText(word, cx, 66);
        }
        const age = s.t - c.popAt;
        if (age >= 0 && age < 45) {
          g.save();
          g.globalAlpha = 1 - age / 45;
          g.font = `900 ${c.pop >= 10 ? 34 : 28}px system-ui, sans-serif`; g.textAlign = 'center';
          g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 5;
          g.fillStyle = c.popCol || '#ffffff';
          const y = 112 - age * 0.7;
          g.strokeText(c.popTxt || `+${c.pop}`, cx, y); g.fillText(c.popTxt || `+${c.pop}`, cx, y);
          g.restore();
        }
      });
      const into = (s.d % LEVEL_D) / LEVEL_D;
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(W / 2 - 90, H - 5, 180, 4);
      g.fillStyle = '#ffd23f'; g.fillRect(W / 2 - 90, H - 5, 180 * into, 4);
      levelTag(g, s.level, stageName(s.level), s.t - s.levelAt, H - 19);
    }

    if (me && me.hit > 26) {
      const a = (me.hit - 26) / 14 * 0.42;
      const fh = isPort ? actualH : H;
      const grad = g.createRadialGradient(W / 2, fh / 2, fh * 0.30, W / 2, fh / 2, Math.max(W, fh) * 0.65);
      grad.addColorStop(0, 'rgba(255,40,40,0)'); grad.addColorStop(1, `rgba(255,40,40,${a})`);
      g.fillStyle = grad; g.fillRect(0, 0, W, fh);
    }
    g.restore();
  },
  draw(g, s, names) {
    const proj = (x, y, z) => { const k = 3 / (z + 3); return [W / 2 + x * 260 * k, H / 2 + 10 - y * 160 * k, k]; };
    const DAY = [
      { wall: ['#f6e7c8', '#e9d3a6'], floor: ['#b98a5a', '#8a5f38'], win: '#9fd3ff', light: 1 },
      { wall: ['#f3e2bd', '#e2c897'], floor: ['#b0804f', '#7f5631'], win: '#7cc4ff', light: 0.95 },
      { wall: ['#f0d6a8', '#d9b07a'], floor: ['#a5733f', '#734b27'], win: '#ffcf8a', light: 0.85 },
      { wall: ['#d9b48a', '#b98d63'], floor: ['#8a5c34', '#5d3c1f'], win: '#ff9a6b', light: 0.7 },
      { wall: ['#3a3657', '#26233d'], floor: ['#3b2a20', '#22170f'], win: '#1b2a5c', light: 0.45 },
    ][Math.min(s.level, 5) - 1];
    const quad = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
    const RX = 1.35, FY = -1.05, CY = 1.05, NEAR = -2.2, FAR = 46;
    const wall = g.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, DAY.wall[0]); wall.addColorStop(1, DAY.wall[1]);
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    const fl = g.createLinearGradient(0, H / 2, 0, H);
    fl.addColorStop(0, DAY.floor[1]); fl.addColorStop(1, DAY.floor[0]);
    quad([proj(-RX, FY, NEAR), proj(RX, FY, NEAR), proj(RX, FY, FAR), proj(-RX, FY, FAR)], fl);
    quad([proj(-RX, CY, NEAR), proj(RX, CY, NEAR), proj(RX, CY, FAR), proj(-RX, CY, FAR)], `rgba(${DAY.light < 0.6 ? '20,18,40,.55' : '255,255,255,.6'})`);
    const next = s.objs.find(o => o.k === 'hoop' && o.z > s.d);
    [...s.objs].sort((a, b) => b.z - a.z).forEach((o) => {
      const z = o.z - s.d;
      if (z < -0.5) return;
      const [px, py, k] = proj(o.x, o.y, Math.max(0, z));
      g.save();
      if (o.k === 'hoop') {
        const r = Math.max(8, o.r * 130 * k);
        g.fillStyle = o.gold ? '#ffd23f' : (o === next ? '#4ade80' : '#22c55e');
        g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(2, 4 * k); g.stroke();
      } else if (o.k === 'coin') {
        g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(px, py, Math.max(4, 24 * k), 0, Math.PI * 2); g.fill();
      } else if (o.k === 'shield' || o.k === 'magnet') {
        g.fillStyle = o.k === 'shield' ? '#38bdf8' : '#ff6b5b'; g.beginPath(); g.arc(px, py, Math.max(5, 26 * k), 0, Math.PI * 2); g.fill();
      } else {
        g.fillStyle = o.k === 'fan' ? '#4a4f5a' : '#c0392b';
        g.beginPath(); g.arc(px, py, Math.max(5, o.r * 200 * k), 0, Math.PI * 2); g.fill();
      }
      g.restore();
    });
    s.chits.forEach((c, i) => {
      const [px, py] = proj(c.x, c.y, 0.4);
      g.save(); g.translate(px, py); g.fillStyle = SEAT_COLORS[i]; g.fillRect(-16, -8, 32, 16); g.restore();
    });
    this.hud(g, s, names);
  },
};
