/**
 * Tunnel Race: a paper plane flying down a tunnel that never ends. Steer round the inside of the
 * tunnel to slip past the walls, collect gems, and keep going: it gets a little faster as you go.
 *
 * The tunnel comes in levels: first plain walls and gaps, then twin walls on both sides, then walls
 * that turn as they come at you. Every new level opens with a ring of gems all the way round.
 *
 * What makes a run worth chasing: gems in a row build a combo (each gem is worth 10 × the combo, up to
 * ×5; a gem that flies past you breaks it), slipping by a wall with almost no room is a close call
 * (+5), and now and then a power-up floats in the tunnel: a shield that takes one crash for you, or a
 * magnet that pulls in every gem near your side of the tunnel for ten seconds.
 *
 * Angles are in radians round the tunnel; distance is in tunnel units.
 */
import { H, levelTag, r1, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const LEVEL_D = 360;
// the Android app adds two stages past the Spin cycle: a gem storm, then the hyper tunnel (faster)
const APP = typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();
export const STAGES = APP ? ['Paper tunnel', 'Twin walls', 'Turning walls', 'Spin cycle', 'Gem storm', 'Hyper tunnel'] : ['Paper tunnel', 'Twin walls', 'Turning walls', 'Spin cycle'];
export const levelOf = (d) => 1 + Math.floor(d / LEVEL_D);
export const stageName = (level) => STAGES[Math.min(level, STAGES.length) - 1];

export const AHEAD = 60;
const TAU = Math.PI * 2;
const PLANE = 0.15;                       // half the plane's width, as an angle
const CLOSE = 0.15;                       // a wall passed with less room than this is a close call
const MAGNET_TICKS = 60 * 12;             // 12 seconds of CP coin magnet
const SHIELD_TICKS = 60 * 15;             // 15 seconds rare timed armor shield
export const POWERUPS = ['shield', 'magnet'];
export const speedAt = (d) => Math.min(APP && levelOf(d) >= 6 ? 35 : 29, 11.5 + d * 0.0055);
const angDiff = (a, b) => { let x = (a - b) % TAU; if (x > Math.PI) x -= TAU; if (x < -Math.PI) x += TAU; return x; };
const r3 = (v) => Math.round(v * 1000) / 1000;

function drawLevelCue(g, s) {
  const since = s.t - s.levelAt;
  const transformScale = g.getTransform ? g.getTransform().a : 2;
  const actualH = g.canvas.height / (transformScale || 2);
  const isPort = actualH > H;

  // Sleek glass bottom pill with stage name + live progress bar to next level
  const tagY = isPort ? actualH - 42 : H - 20;
  const tagText = `LVL ${s.level} · ${stageName(s.level).toUpperCase()}`;
  const prog = Math.max(0, Math.min(1, (s.d % LEVEL_D) / LEVEL_D));
  g.save();
  g.font = '800 11px system-ui, sans-serif';
  const tw = Math.max(150, g.measureText(tagText).width + 28);
  const tx = (W - tw) / 2, ty = tagY - 14, th = 28;
  g.fillStyle = 'rgba(10, 14, 30, .78)';
  g.beginPath();
  if (g.roundRect) g.roundRect(tx, ty, tw, th, 14); else g.rect(tx, ty, tw, th);
  g.fill();
  g.strokeStyle = 'rgba(159, 208, 255, .42)';
  g.lineWidth = 1.2;
  g.stroke();
  // mini level progress track
  const bx = tx + 12, bw = tw - 24, by = ty + th - 6;
  g.fillStyle = 'rgba(255, 255, 255, .14)';
  g.fillRect(bx, by, bw, 3);
  const pGrad = g.createLinearGradient(bx, 0, bx + bw, 0);
  pGrad.addColorStop(0, '#38f9d7'); pGrad.addColorStop(1, '#ffd23f');
  g.fillStyle = pGrad;
  g.fillRect(bx, by, bw * prog, 3);
  g.fillStyle = '#e8f4ff';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(tagText, W / 2, ty + 10.5);
  g.restore();

  if (since < 0 || since >= 120) return;

  const label = `⚡ LEVEL ${s.level} · ${stageName(s.level).toUpperCase()}`;
  g.save();
  g.globalAlpha = since < 15 ? since / 15 : since > 95 ? (120 - since) / 25 : 1;
  g.font = '900 14px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const width = Math.min(W - 20, g.measureText(label).width + 32);
  const left = (W - width) / 2, top = isPort ? 104 : 39;
  g.fillStyle = 'rgba(12, 16, 36, .88)';
  g.beginPath();
  if (g.roundRect) g.roundRect(left, top, width, 28, 14); else g.rect(left, top, width, 28);
  g.fill();
  g.strokeStyle = '#38f9d7'; g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = '#fff';
  g.fillText(label, W / 2, top + 14);
  g.restore();
}

/** Does this obstacle touch a plane at angle a? */
export function blocks(o, a) {
  const d = Math.abs(angDiff(a, o.c));
  if (o.k === 'wall' || o.k === 'pillar') return d < o.w / 2 + PLANE;
  if (o.k === 'gap') return d > o.w / 2 - PLANE;
  if (o.k === 'tri') {
    const t3 = TAU / 3;
    return d < o.w / 2 + PLANE
      || Math.abs(angDiff(a, o.c + t3)) < o.w / 2 + PLANE
      || Math.abs(angDiff(a, o.c + t3 * 2)) < o.w / 2 + PLANE;
  }
  return d < o.w / 2 + PLANE || Math.abs(angDiff(a, o.c + Math.PI)) < o.w / 2 + PLANE;   // 'twin'
}
function spawn(s) {
  const lvl = Math.min(1, s.d / 2600), level = s.level || 1;
  // a new level: a neat ring of 4 golden CP coins, and a little room before the next wall
  if (s.ring) {
    s.ring = false;
    for (let k = 0; k < 4; k++) s.gems.push({ z: r1(s.at), a: r3((k * TAU) / 4) });
    s.at += 10;
    return;
  }
  const roll = rnd(s);
  const c = r3(rnd(s) * TAU);
  const idx = (s.obsCount || 0) + 1;
  let o;
  // First 5 obstacles showcase all 5 distinct 3D obstacle styles right away!
  if (APP && idx === 1) {
    s.eased = true;
    o = { k: 'gap', c: r3(Math.PI * 1.5), w: 2.75 };
  } else if (APP && idx === 2) {
    o = { k: 'pillar', c: r3(Math.PI * 0.55), w: 1.15 };
  } else if (APP && idx === 3) {
    o = { k: 'wall', c: r3(Math.PI * 0.35), w: 1.25 };
  } else if (APP && idx === 4) {
    o = { k: 'twin', c: r3(Math.PI * 0.05), w: 0.78 };
  } else if (APP && idx === 5) {
    o = { k: 'tri', c: r3(Math.PI * 0.2), w: 0.44 };
  } else if (roll < 0.24) {
    o = { k: 'wall', c, w: r3(1.1 + lvl * 1.1 + rnd(s) * 0.32) };
  } else if (roll < 0.48) {
    o = { k: 'gap', c, w: r3(Math.max(1.5, 2.85 - lvl * 1.1 - rnd(s) * 0.28)) };
  } else if (roll < 0.70) {
    o = { k: 'pillar', c, w: r3(1.0 + lvl * 0.85 + rnd(s) * 0.25) };
  } else if (roll < 0.87) {
    o = { k: 'twin', c, w: r3(0.75 + lvl * 0.58) };
  } else {
    o = { k: 'tri', c, w: r3(0.42 + lvl * 0.28) };
  }
  o.z = r1(s.at);
  // turning obstacles: turbines spin gently from level 2+, other walls turn from level 3+
  if (o.k === 'tri' && level >= 2) {
    o.sp = r3((rnd(s) < 0.5 ? -1 : 1) * Math.min(0.95, 0.42 + (level - 2) * 0.12));
  } else if (level >= 3 && rnd(s) < Math.min(0.58, 0.28 + (level - 3) * 0.1)) {
    o.sp = r3((rnd(s) < 0.5 ? -1 : 1) * Math.min(1.15, 0.45 + (level - 3) * 0.14));
  }
  s.obs.push(o);
  s.obsCount = idx;
  s.sincePow = (s.sincePow || 0) + 1;
  s.sinceShield = (s.sinceShield || 0) + 1;
  // where the plane can get through this one
  const open = o.k === 'gap' ? o.c
    : (o.k === 'wall' || o.k === 'pillar') ? o.c + Math.PI
    : o.k === 'tri' ? o.c + TAU / 6
    : o.c + Math.PI / 2;

  // Clean, balanced CP coin placement (never floods the tunnel)
  if (s.obsCount === 1) {
    for (let k = 0; k < 2; k++) {
      s.gems.push({ z: r1(o.z - 9 + k * 4.5), a: r3(Math.PI * 1.5), t: 1 });
    }
  } else if (!o.sp && s.prevOpen != null && rnd(s) < (level >= 5 ? 0.50 : 0.38)) {
    const n = rnd(s) < 0.25 ? 2 : 1;
    const from = s.prevOpen, turn = angDiff(open, from);
    for (let k = 1; k <= n; k++) {
      const f = k / (n + 1), e = f * f * (3 - 2 * f);
      s.gems.push({ z: r1(s.prevZ + (o.z - s.prevZ) * f), a: r3(((from + turn * e) % TAU + TAU) % TAU), t: 1 });
    }
  } else if (!o.sp && rnd(s) < 0.24) {
    s.gems.push({ z: r1(o.z + 3.8), a: r3(((open % TAU) + TAU) % TAU) });
  }

  // Strictly rare, non-overlapping power-ups: ONLY Magnet & rare Shield, NEVER while that timer is running!
  const shieldActive = s.planes.some(p => p.alive && (p.shieldT || 0) > s.t);
  const magnetActive = s.planes.some(p => p.alive && (p.magnet || 0) > s.t);
  const shieldAhead = s.gems.some(g => !g.got && g.p === 'shield');
  const magnetAhead = s.gems.some(g => !g.got && g.p === 'magnet');
  const canShield = !shieldActive && !shieldAhead && s.obsCount >= 18 && s.sinceShield >= 26;
  const canMagnet = !magnetActive && !magnetAhead;

  const firstMagnet = s.obsCount === 9 && canMagnet;
  const duePow = s.obsCount > 9 && s.sincePow >= 14 && (s.sincePow >= 20 || rnd(s) < 0.28);
  if (firstMagnet) {
    s.sincePow = 0;
    s.gems.push({ z: r1(o.z + 3.5), a: r3(((open % TAU) + TAU) % TAU), p: 'magnet' });
  } else if (duePow) {
    if (canShield && (!canMagnet || rnd(s) < 0.28)) {
      s.sincePow = 0;
      s.sinceShield = 0;
      s.gems.push({ z: r1(o.z + 3.5), a: r3(((open % TAU) + TAU) % TAU), p: 'shield' });
    } else if (canMagnet) {
      s.sincePow = 0;
      s.gems.push({ z: r1(o.z + 3.5), a: r3(((open % TAU) + TAU) % TAU), p: 'magnet' });
    }
  }

  s.prevOpen = o.sp ? null : open; s.prevZ = o.z;
  // (after the easy first gap, a little more room before the next one: time to learn to steer)
  s.at += Math.max(7.5, 13.5 - lvl * 5) + (APP && s.obs.length === 1 ? 8 : 0);
}

export default {
  hint: 'Drag left or right to steer',
  pad: [['l', '◀'], ['r', '▶']],
  analog: 'x',
  init({ n, seed }) {
    n = Math.min(2, Math.max(1, n || 1));
    // (the app: the first wall a little further off, a moment to settle after the touch that starts it)
    const s = { n, seed, t: 0, d: 0, at: APP ? 34 : 26, obs: [], gems: [], ev: [], level: 1, levelAt: -999, ring: false,
      planes: seats(n).map(i => ({ a: r3(Math.PI * 1.5 + (i - (n - 1) / 2) * 0.55), w: 0, alive: true, score: 0, gems: 0, popAt: -999, pop: 10, combo: 0, bonus: 0, shield: false, shieldT: 0, magnet: 0, safeT: 0, closeAt: -999, smashAt: -999, smashCount: 0 })) };
    while (s.at < AHEAD) spawn(s);
    return s;
  },
  step(s, inputs) {
    s.t += 1;
    const from = s.d;
    s.d = Math.round((from + speedAt(from) * TICK) * 100) / 100;
    if (levelOf(s.d) > s.level) {
      s.level = levelOf(s.d);
      s.levelAt = s.t;
      s.ring = true;
      s.ev.push({ k: 'level', seat: -1, level: s.level, name: stageName(s.level) });
    }
    s.obs.forEach((o) => { if (o.sp) o.c = r3(((o.c + o.sp * TICK) % TAU + TAU) % TAU); });
    while (s.at < s.d + AHEAD) spawn(s);
    s.obs = s.obs.filter(o => o.z > s.d - 3);
    s.gems = s.gems.filter(g => g.z > s.d - 3 && !g.got);
    s.planes.forEach((p, i) => {
      if (!p.alive) return;
      const inp = inputs[i] || {};
      const x = Number.isFinite(inp.x) ? Math.max(-1, Math.min(1, inp.x)) : (inp.r || inp.u ? 1 : 0) - (inp.l || inp.d ? 1 : 0);
      if (p.bumpLock > 0) p.bumpLock -= 1;
      else p.w += (x * 3.55 - p.w) * 0.22;
      p.a = r3(((p.a + p.w * TICK) % TAU + TAU) % TAU);
      if (p.safeT > 0) p.safeT -= 1;
      const shieldOn = (p.shieldT || 0) > s.t;
      p.shield = shieldOn;
      for (const o of s.obs) {
        if (!(o.z > from && o.z <= s.d)) continue;
        if (blocks(o, p.a)) {
          if (p.safeT > 0) continue;
          // Rare Timed Shield (15s) smashes through obstacles while active!
          if (shieldOn) {
            p.safeT = 18;
            p.smashAt = s.t;
            p.smashCount = (p.smashCount || 0) + 1;
            p.smashPts = 15;
            p.bonus = (p.bonus || 0) + 15;
            s.ev.push({ k: 'smash', seat: i });
            continue;
          }
          p.alive = false; s.ev.push({ k: 'crash', seat: i }); return;
        }
        s.ev.push({ k: 'pass', seat: i });
        // how much room was left: almost none is a close call (+10)
        const room = o.k === 'gap' ? o.w / 2 - PLANE - Math.abs(angDiff(p.a, o.c))
          : (o.k === 'wall' || o.k === 'pillar') ? Math.abs(angDiff(p.a, o.c)) - o.w / 2 - PLANE
          : o.k === 'tri' ? Math.min(Math.abs(angDiff(p.a, o.c)), Math.abs(angDiff(p.a, o.c + TAU / 3)), Math.abs(angDiff(p.a, o.c + (TAU * 2) / 3))) - o.w / 2 - PLANE
            : Math.min(Math.abs(angDiff(p.a, o.c)), Math.abs(angDiff(p.a, o.c + Math.PI))) - o.w / 2 - PLANE;
        if (room >= 0 && room < CLOSE) { p.bonus = (p.bonus || 0) + 10; p.closeAt = s.t; s.ev.push({ k: 'star', seat: i, combo: 2 }); }
      }
      const magnetOn = p.magnet > s.t;
      for (const g of s.gems) {
        if (g.got) continue;
        const dz = g.z - s.d;
        // strong 360° magnet: pulls CP coins from anywhere ahead right onto the plane!
        if (magnetOn && !g.p && dz > -1.8 && dz < 22) {
          const diff = angDiff(p.a, g.a);
          const pullRate = dz < 6 ? 0.34 : 0.16;
          g.a = r3(((g.a + diff * pullRate) % TAU + TAU) % TAU);
          g.pull = Math.min(1, (g.pull || 0) + (dz < 8 ? 0.14 : 0.06));
          if (dz > 0.4 && dz < 11) g.z = r1(g.z - 0.16);
        }
        const passed = g.z > from && g.z <= s.d;
        const magCatch = magnetOn && !g.p && g.z > from - 1.6 && g.z <= s.d + 1.3 && Math.abs(angDiff(p.a, g.a)) < 1.35;
        if (!passed && !magCatch) continue;
        const reach = g.p ? 0.65 : (magnetOn ? 2.6 : 0.48);
        if (magCatch || Math.abs(angDiff(p.a, g.a)) < reach) {
          g.got = true; p.popAt = s.t;
          if (g.p === 'shield') {
            p.shieldT = s.t + SHIELD_TICKS;
            p.shield = true; p.pop = 0; p.powMsg = '🛡️ SHIELD 15s!'; p.powAt = s.t;
            // guarantee zero duplicate shields while timer is active
            for (const x of s.gems) if (!x.got && x.p === 'shield') x.got = true;
            s.ev.push({ k: 'power', seat: i });
          } else if (g.p === 'magnet') {
            p.magnet = s.t + MAGNET_TICKS; p.pop = 0; p.powMsg = '🧲 MAGNET 12s!'; p.powAt = s.t;
            // guarantee zero duplicate magnets while timer is active
            for (const x of s.gems) if (!x.got && x.p === 'magnet') x.got = true;
            s.ev.push({ k: 'power', seat: i });
          } else {
            p.gems += 1;
            p.combo = Math.min(5, (p.combo || 0) + 1);
            p.pop = (g.t ? 5 : 10) * p.combo;
            p.bonus = (p.bonus || 0) + p.pop;
            s.ev.push({ k: 'cpcoin', seat: i, combo: p.combo, n: 1 });
          }
        } else if (!g.p && Math.abs(angDiff(p.a, g.a)) < 1.2) p.combo = 0;   // a CP coin that went by on your side breaks the combo
      }
      p.score = Math.floor(s.d / 6) + (p.bonus || 0);
    });

    // Gentle Plane-vs-Plane Bump Physics: tactile graze & light nudge so 1v1 feels fair without flinging planes into walls
    const MIN_PLANE_SEP = 0.36;
    if (s.planes.length > 1) {
      for (let i = 0; i < s.planes.length; i++) {
        const a = s.planes[i];
        if (!a.alive) continue;
        if (a.bumpCd > 0) a.bumpCd -= 1;
        for (let j = i + 1; j < s.planes.length; j++) {
          const b = s.planes[j];
          if (!b.alive) continue;
          const diff = angDiff(a.a, b.a);
          const dist = Math.abs(diff);
          if (dist < MIN_PLANE_SEP) {
            const dir = dist > 0.001 ? Math.sign(diff) : (i < j ? -1 : 1);
            const push = (MIN_PLANE_SEP - dist) * 0.5 + 0.012;
            a.a = r3(((a.a + dir * push) % TAU + TAU) % TAU);
            b.a = r3(((b.a - dir * push) % TAU + TAU) % TAU);
            const kick = Math.max(1.15, Math.min(1.85, Math.abs(a.w - b.w) * 0.32 + 1.0));
            a.w = r3(dir * kick);
            b.w = r3(-dir * kick);
            a.bumpLock = 3;
            b.bumpLock = 3;
            if (!a.bumpCd && !b.bumpCd) {
              a.bumpCd = 22; b.bumpCd = 22;
              a.powMsg = '💥 BUMP!'; a.powAt = s.t;
              b.powMsg = '💥 BUMP!'; b.powAt = s.t;
              s.bumpAt = s.t;
              s.bumpA = r3(((b.a + diff * 0.5) % TAU + TAU) % TAU);
              s.ev.push({ k: 'hit', seat: i, victim: j });
            }
          }
        }
      }
    }
  },
  revive(s, seat) {
    Object.assign(s.planes[seat], { alive: true, w: 0, combo: 0, safeT: 60 });
    s.obs = s.obs.filter(o => o.z > s.d + 16);
  },
  over(s) {
    const alive = s.planes.map((p, i) => p.alive ? i : -1).filter(i => i >= 0);
    // stars for how deep into the tunnel the run went: level 2, 3 and 4 (the Spin cycle) each add one
    const stars = { got: Math.max(0, Math.min(3, (s.level || 1) - 1)), of: 3, level: s.level || 1, name: stageName(s.level || 1) };
    if (s.n > 1 && alive.length === 1) return { scores: s.planes.map(p => p.score), winners: alive, endless: true, stars };
    if (alive.length) return null;
    const scores = s.planes.map(p => p.score), top = Math.max(...scores);
    return { scores, winners: s.n > 1 ? seats(s.n).filter(i => scores[i] === top) : (top > 0 ? [0] : []), endless: true, stars };
  },
  score: (s, seat) => s.planes?.[seat]?.score || 0,
  // steers for the open side of whatever is next, but reacts late: at speed it can't save every one
  bot(s, seat) {
    const p = s.planes[seat];
    if (!p?.alive) return {};
    const look = 14 + ((seat * 5 + Math.floor(s.t / 120)) % 4) * 2;
    const o0 = s.obs.find(x => x.z > s.d && x.z < s.d + look);
    if (!o0) return { x: 0 };
    // a turning wall: aim for where it will be when it gets here
    const o = o0.sp ? { ...o0, c: o0.c + o0.sp * ((o0.z - s.d) / speedAt(s.d)) } : o0;
    let target;
    if (o.k === 'gap') target = o.c;
    else if (o.k === 'twin') target = [o.c + Math.PI / 2, o.c - Math.PI / 2].sort((u, v) => Math.abs(angDiff(p.a, u)) - Math.abs(angDiff(p.a, v)))[0];
    else if (o.k === 'tri') target = [o.c + TAU / 6, o.c + TAU / 2, o.c + (TAU * 5) / 6].sort((u, v) => Math.abs(angDiff(p.a, u)) - Math.abs(angDiff(p.a, v)))[0];
    else target = Math.abs(angDiff(p.a, o.c)) > o.w / 2 + 0.5 ? p.a : o.c + Math.sign(angDiff(p.a, o.c) || 1) * (o.w / 2 + 0.55);
    return { x: Math.max(-1, Math.min(1, angDiff(target, p.a) * 2.4)) };
  },
  hud(g, s, names) {
    scoreBar(g, s.planes.map((p, i) => [names[i] || `P${i + 1}`, p.alive ? p.score : `${p.score} ✕`, SEAT_COLORS[i]]));
    const transformScale = g.getTransform ? g.getTransform().a : 2;
    const actualH = g.canvas.height / (transformScale || 2);
    const isPort = actualH > H;
    // a gem just taken: +10 rising over that player's score (clear of top strip in portrait)
    const w = W / s.n;
    s.planes.forEach((p, i) => {
      const cx = w * (i + 0.5);
      g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 5;
      const age = s.t - p.popAt;
      if (age >= 0 && age < 40 && p.pop > 0) {
        g.globalAlpha = 1 - age / 40; g.font = `900 ${p.combo > 1 ? 26 : 22}px system-ui, sans-serif`; g.fillStyle = '#ffd23f';
        const y = (isPort ? 132 : 74) - age * 0.6, text = `+1 CP  +${p.pop}${p.combo > 1 ? ` ×${p.combo}` : ''}`;
        g.strokeText(text, cx, y); g.fillText(text, cx, y);
      }
      const powAge = s.t - (p.powAt ?? -999);
      if (powAge >= 0 && powAge < 55 && p.powMsg) {
        g.globalAlpha = powAge > 35 ? (55 - powAge) / 20 : 1;
        g.font = '900 22px system-ui, sans-serif';
        g.fillStyle = p.powMsg.includes('MAGNET') ? '#ff7b6b' : p.powMsg.includes('TURBO') ? '#38f9d7' : '#7ac8ff';
        const py = (isPort ? 162 : 96) - powAge * 0.35;
        g.strokeText(p.powMsg, cx, py); g.fillText(p.powMsg, cx, py);
      }
      const smashAge = s.t - (p.smashAt ?? -999);
      if (smashAge >= 0 && smashAge < 42) {
        g.globalAlpha = 1 - smashAge / 42;
        g.font = '900 20px system-ui, sans-serif'; g.fillStyle = '#38f9d7';
        const sy = (isPort ? 186 : 114) - smashAge * 0.45;
        const stxt = `💥 SMASH +${p.smashPts || 15}`;
        g.strokeText(stxt, cx, sy); g.fillText(stxt, cx, sy);
      }
      const close = s.t - p.closeAt;
      if (close >= 0 && close < 45) { g.globalAlpha = 1 - close / 45; g.font = '900 18px system-ui, sans-serif'; g.fillStyle = '#ff9a5a'; g.strokeText('⚡ CLOSE CALL +10', cx, (isPort ? 210 : 132) - close * 0.3); g.fillText('⚡ CLOSE CALL +10', cx, (isPort ? 210 : 132) - close * 0.3); }
      g.globalAlpha = 1; g.font = '800 13px system-ui, sans-serif'; g.lineWidth = 3;
      const shieldSecs = Math.max(0, Math.ceil(((p.shieldT || 0) - s.t) / 60));
      const badges = [
        shieldSecs > 0 ? { txt: `🛡️ ${shieldSecs}s`, col: shieldSecs <= 3 && Math.floor(s.t / 8) % 2 ? '#fde047' : '#7ac8ff', bg: 'rgba(18,58,124,.84)' } : null,
        p.magnet > s.t ? { txt: `🧲 ${Math.ceil((p.magnet - s.t) / 60)}s`, col: '#ff9080', bg: 'rgba(120,24,20,.82)' } : null,
        p.gems ? { txt: `🪙 +${p.gems} CP`, col: '#ffe580', bg: 'rgba(90,58,8,.82)' } : null,
        p.combo > 1 ? { txt: `🔥 ×${p.combo}`, col: '#ffba66', bg: 'rgba(110,44,8,.82)' } : null,
      ].filter(Boolean);
      if (badges.length && p.alive) {
        const pillY = isPort ? 104 : 50;
        const gap = 7;
        const widths = badges.map(b => g.measureText(b.txt).width + 18);
        const totalW = widths.reduce((a, b) => a + b, 0) + gap * (badges.length - 1);
        let x0 = cx - totalW / 2;
        badges.forEach((b, bi) => {
          const bw = widths[bi];
          g.fillStyle = b.bg;
          g.beginPath();
          if (g.roundRect) g.roundRect(x0, pillY - 12, bw, 24, 12); else g.rect(x0, pillY - 12, bw, 24);
          g.fill();
          g.strokeStyle = b.col; g.lineWidth = 1.2; g.stroke();
          g.fillStyle = '#fff';
          g.fillText(b.txt, x0 + bw / 2, pillY + 0.5);
          x0 += bw + gap;
        });
      }
      g.restore();
    });
    drawLevelCue(g, s);
  },
  // without 3D: the same tunnel, seen from inside, the rings rushing at you
  draw(g, s, names) {
    const cx = W / 2, cy = H / 2 + 14;
    const R = 170;                                   // where the planes fly, round the tunnel wall
    const rAt = (z) => 900 / (z + 3);
    const hue = [262, 200, 320, 28][(Math.min(s.level, 4) - 1)];   // each stage its own colour
    // the far end glows; the walls darken towards you
    const sky = g.createRadialGradient(cx, cy, 4, cx, cy, W * 0.62);
    sky.addColorStop(0, `hsl(${hue}, 90%, 72%)`);
    sky.addColorStop(0.08, `hsl(${hue}, 70%, 34%)`);
    sky.addColorStop(0.45, `hsl(${hue}, 60%, 13%)`);
    sky.addColorStop(1, '#05020c');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // panels of the tunnel wall, alternating, so the speed shows
    for (let k = 26; k >= 0; k--) {
      const z = k * 2 + (2 - (s.d % 2));
      const r0 = rAt(z + 2), r1 = rAt(z);
      if (r0 > W) continue;
      const light = (Math.floor(s.d / 2) + k) % 2 === 0;
      g.fillStyle = `hsla(${hue}, 55%, ${light ? 26 : 19}%, ${Math.min(1, 0.25 + 1.2 / (1 + z / 12))})`;
      g.beginPath(); g.arc(cx, cy, Math.min(r1, W), 0, TAU); g.arc(cx, cy, r0, 0, TAU, true); g.fill();
      g.strokeStyle = `hsla(${hue}, 90%, 78%, ${0.08 + 0.45 / (1 + z / 8)})`;
      g.lineWidth = Math.max(1, 4 / (1 + z / 8));
      g.beginPath(); g.arc(cx, cy, r1, 0, TAU); g.stroke();
    }
    // light streaks along the wall
    g.save();
    g.strokeStyle = `hsla(${hue}, 100%, 85%, .22)`; g.lineWidth = 1.5;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU + 0.2;
      const z = ((k * 7 - s.d * 1.5) % 40 + 40) % 40;
      const ra = rAt(z + 6), rb = rAt(z);
      g.beginPath(); g.moveTo(cx + Math.cos(a) * ra, cy + Math.sin(a) * ra); g.lineTo(cx + Math.cos(a) * rb, cy + Math.sin(a) * rb); g.stroke();
    }
    g.restore();
    // a slab on the wall, from the wall in towards the middle, lit on its edge
    const slab = (r, a0, len, near) => {
      const inner = r * 0.5;
      g.beginPath(); g.arc(cx, cy, r, a0, a0 + len); g.arc(cx, cy, inner, a0 + len, a0, true); g.closePath();
      const grad = g.createRadialGradient(cx, cy, inner, cx, cy, r);
      grad.addColorStop(0, `rgba(255, 120, 60, ${0.35 * near})`);
      grad.addColorStop(1, `rgba(255, 70, 40, ${0.95 * near})`);
      g.fillStyle = grad; g.fill();
      g.strokeStyle = `rgba(255, 220, 160, ${0.9 * near})`; g.lineWidth = Math.max(1, r / 60); g.stroke();
    };
    const items = [...s.obs.map(o => ({ o, z: o.z - s.d })), ...s.gems.filter(x => !x.got).map(gm => ({ gm, z: gm.z - s.d }))]
      .filter(x => x.z >= 0 && x.z <= AHEAD).sort((a, b) => b.z - a.z);
    for (const it of items) {
      const r = rAt(it.z);
      const near = Math.max(0.15, Math.min(1, 1.6 - it.z / AHEAD));
      if (it.o) {
        const o = it.o;
        if (o.k === 'wall' || o.k === 'pillar') slab(r, o.c - o.w / 2, o.w, near);
        else if (o.k === 'gap') slab(r, o.c + o.w / 2, TAU - o.w, near);
        else if (o.k === 'tri') {
          const t3 = TAU / 3;
          slab(r, o.c - o.w / 2, o.w, near);
          slab(r, o.c + t3 - o.w / 2, o.w, near);
          slab(r, o.c + t3 * 2 - o.w / 2, o.w, near);
        } else { slab(r, o.c - o.w / 2, o.w, near); slab(r, o.c + Math.PI - o.w / 2, o.w, near); }
        if (o.sp) {   // a turning wall: little arrows show which way
          g.fillStyle = `rgba(255, 255, 255, ${0.7 * near})`; g.font = `900 ${Math.max(9, r / 9)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(o.sp > 0 ? '↻' : '↺', cx + Math.cos(o.c) * r * 0.75, cy + Math.sin(o.c) * r * 0.75);
        }
      } else {
        // golden CP coin / power-up near the wall
        const gr = Math.min(r, R * 1.4) * (r > R ? 1 : 0.92);
        const x = cx + Math.cos(it.gm.a) * gr, y = cy + Math.sin(it.gm.a) * gr;
        const size = Math.max(3, Math.min(14, r / 13));
        const spin = 0.65 + 0.35 * Math.sin(s.t / 6 + it.gm.a * 3);
        g.save(); g.globalAlpha = near;
        const col = it.gm.p === 'shield' ? '#5aa9ff' : it.gm.p === 'magnet' ? '#ff5244' : '#ffd23f';
        g.shadowColor = col; g.shadowBlur = size * 1.5;
        g.fillStyle = col;
        g.beginPath(); g.ellipse(x, y, size * spin, size, 0, 0, TAU); g.fill();
        if (!it.gm.p && size > 7) {
          g.shadowBlur = 0; g.fillStyle = '#7c2d00'; g.font = `900 ${Math.round(size * 0.85)}px system-ui`;
          g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CP', x, y + 0.5);
        }
        g.restore();
      }
    }
    // the planes: paper planes round the wall, nose pointing down the tunnel
    s.planes.forEach((p, i) => {
      const x = cx + Math.cos(p.a) * R, y = cy + Math.sin(p.a) * R;
      g.save();
      g.translate(x, y);
      g.rotate(p.a + Math.PI / 2 + Math.max(-0.5, Math.min(0.5, p.w * 0.12)));
      const c = p.alive ? SEAT_COLORS[i] : '#666';
      g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
      g.fillStyle = '#fbf6ea';
      g.beginPath(); g.moveTo(0, 16); g.lineTo(-17, -12); g.lineTo(0, -5); g.lineTo(17, -12); g.closePath(); g.fill();
      g.shadowColor = 'transparent';
      g.fillStyle = 'rgba(0,0,0,.13)';
      g.beginPath(); g.moveTo(0, 16); g.lineTo(0, -5); g.lineTo(17, -12); g.closePath(); g.fill();
      g.strokeStyle = c; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, 16); g.lineTo(0, -5); g.stroke();
      g.restore();
      if (!p.alive) { g.font = '900 18px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('✕', x, y); }
      if (p.alive && (p.shield || p.safeT > 0)) { g.strokeStyle = p.safeT > 0 && Math.floor(s.t / 4) % 2 ? 'rgba(90,169,255,.3)' : 'rgba(90,169,255,.85)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 24, 0, TAU); g.stroke(); }
    });
    // a soft vignette round the edge of the screen
    const vig = g.createRadialGradient(cx, cy, H * 0.45, cx, cy, W * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = vig; g.fillRect(0, 0, W, H);
    this.hud(g, s, names);
  },
};
