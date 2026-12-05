/**
 * Turbo Tunnel: race futuristic GT supercars down a neon 360° tunnel that never ends.
 * Steer smoothly around floor, walls, and ceiling to dodge traffic, barriers, laser gates & cave-in rocks,
 * collect gleaming 3D Gold CP Coins (+1 CP every 4 coins), hit Nitro pads for ×2 speed bursts,
 * and grab strictly rare non-duplicate Shield (12s smash!) & Magnet (10s coin pull!) power-ups.
 */
import { H, levelTag, r1, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

const TAU = Math.PI * 2;
export const LEVEL_D = 460;
export const STAGES = ['City tunnel', 'Traffic', 'Wrong way', 'Laser gates', 'Cave-in', 'Turbo night'];
export const levelOf = (d) => 1 + Math.floor(d / LEVEL_D);
export const stageName = (level) => STAGES[Math.min(level, STAGES.length) - 1];
export const AHEAD = 88;
export const SHIELD_TICKS = 60 * 12;
export const MAGNET_TICKS = 60 * 10;
export const NITRO_TICKS = 60 * 3.5;
/** Half the car's width (as an angle) and its length, for hitting things. */
export const CAR = 0.095;
export const CAR_LEN = 1.15;
const STEER = 3.05;                        // crisp, responsive steering around the 360° tunnel
export const speedAt = (d) => Math.min(38, 15.2 + d * 0.0068);
export const turnTo = (a, b) => { let x = (a - b) % TAU; if (x > Math.PI) x -= TAU; else if (x < -Math.PI) x += TAU; return x; };
const wrap = (a) => ((a % TAU) + TAU) % TAU;
const r3 = (v) => Math.round(v * 1000) / 1000;

/** What each kind of thing is: half its width, its length, does it end the run, and its speed share. */
export const KINDS = {
  cone: { hw: 0.085, len: 0.5, lethal: true },
  barrier: { hw: 0.3, len: 0.6, lethal: true },
  car: { hw: 0.13, len: 1.7, lethal: true, f: 0.45 },
  oncoming: { hw: 0.13, len: 1.7, lethal: true, f: -0.45 },
  truck: { hw: 0.16, len: 3.2, lethal: true, f: 0.3 },
  gate: { hw: 0, len: 0.35, lethal: true },
  rock: { hw: 0.17, len: 0.9, lethal: true },
  oil: { hw: 0.22, len: 1.6, lethal: false },
  boost: { hw: 0.15, len: 1.25, lethal: false },
  shield: { hw: 0.14, len: 0.9, lethal: false },
  magnet: { hw: 0.14, len: 0.9, lethal: false },
};
/** Where a thing is now: moving cars drive along the tunnel and reach their row as you do. */
export const zOf = (o, d) => (o.f ? o.z + o.f * (d - o.z) : o.z);
/** A laser gate turns as you come at it; its gap ends up exactly on the way through. */
export const gateAt = (o, d) => wrap(o.c + (o.sp || 0) * (o.z - d) * -1);

/** Is a car at angle a, at distance d, touching this thing? */
export function touches(o, a, d) {
  const k = KINDS[o.k];
  const dz = zOf(o, d) - d;
  if (Math.abs(dz) >= (k.len + CAR_LEN) / 2) return false;
  if (o.k === 'gate') return Math.abs(turnTo(a, gateAt(o, d))) > o.w - CAR;
  return Math.abs(turnTo(a, o.c)) < (o.w || k.hw) + CAR;
}

/** The next row of the tunnel, with a clear way through that can be reached from the last one. */
function spawn(s) {
  s.spawnCount = (s.spawnCount || 0) + 1;
  const level = s.level || 1, stage = Math.min(level, STAGES.length);
  const lvl = Math.min(1, s.at / 3200);
  const Z = r1(s.at);
  // A new level opens with a clean ring of 8 golden CP coins all the way round!
  if (s.ring) {
    s.ring = false;
    for (let k = 0; k < 8; k++) s.items.push({ k: 'coin', z: Z, c: r3((k * TAU) / 8) });
    s.at += 15;
    return;
  }
  const gapZ = Z - s.lastZ;
  const reach = Math.max(0.25, Math.min(1.28, STEER * (gapZ / speedAt(s.lastZ)) * 0.5));
  const before = s.safe;
  const safe = r3(wrap(before + (rnd(s) * 2 - 1) * reach));
  const gh = Math.max(0.39, 0.76 - lvl * 0.29 - (stage >= 6 ? 0.04 : 0));
  const put = (k, ow, extra = {}) => {
    const span = Math.PI - gh - ow;
    if (span <= 0.05) return;
    const side = rnd(s) < 0.5 ? -1 : 1;
    const c = r3(wrap(safe + side * (gh + ow + rnd(s) * span)));
    s.obs.push({ k, z: Z, c, ...(ow !== KINDS[k].hw ? { w: r3(ow) } : {}), ...extra });
  };
  const roll = rnd(s);
  // Laser gates from level 4: turning ring with a guaranteed clear gap
  if (stage >= 4 && roll < (stage === 4 ? 0.32 : 0.20)) {
    const sp = r3((rnd(s) < 0.5 ? -1 : 1) * Math.min(0.048, 0.022 + (level - 4) * 0.006));
    s.obs.push({ k: 'gate', z: Z, c: safe, w: r3(gh), sp });
  } else {
    const count = 1 + Math.floor(rnd(s) * Math.min(4, 1 + stage * 0.6));
    for (let q = 0; q < count; q++) {
      const pick = rnd(s);
      if (stage >= 5 && pick < 0.25) put('rock', KINDS.rock.hw, { drop: 1 });
      else if (stage >= 3 && pick < 0.42) { const kind = rnd(s) < 0.4 ? 'truck' : 'oncoming'; put(kind, KINDS[kind].hw, kind === 'truck' ? { tint: Math.floor(rnd(s) * 3) } : {}); }
      else if (stage >= 2 && pick < 0.62) put('car', KINDS.car.hw, { tint: Math.floor(rnd(s) * 6) });
      else if (pick < 0.82) put('barrier', 0.22 + rnd(s) * 0.17 + lvl * 0.09);
      else {
        const n = 2 + Math.floor(rnd(s) * 3), ow = 0.085 + (n - 1) * 0.09;
        const span = Math.PI - gh - ow;
        if (span > 0.05) {
          const side = rnd(s) < 0.5 ? -1 : 1, mid = wrap(safe + side * (gh + ow + rnd(s) * span));
          for (let k = 0; k < n; k++) s.obs.push({ k: 'cone', z: Z, c: r3(wrap(mid - ow + 0.085 + k * 0.18)) });
        }
      }
    }
    if (stage >= 2 && rnd(s) < 0.20) put('oil', KINDS.oil.hw);
  }

  // Strictly rare non-duplicate Shield & Magnet, plus exciting Nitro pads & 3D CP Coin arcs!
  const midZ = r1(s.lastZ + gapZ * 0.55), midA = r3(wrap(before + turnTo(safe, before) * 0.8));
  const hasActiveShield = s.cars.some(p => p.alive && p.shield > 0);
  const hasActiveMagnet = s.cars.some(p => p.alive && p.magnet > 0);
  const hasShieldAhead = s.obs.some(o => o.k === 'shield' && !o.gone);
  const hasMagnetAhead = s.obs.some(o => o.k === 'magnet' && !o.gone);

  let placedPower = false;
  if (s.spawnCount >= 8 && s.spawnCount - (s.lastPowerAt || -99) >= 16 && rnd(s) < 0.11) {
    const choices = [];
    if (!hasActiveMagnet && !hasMagnetAhead) choices.push('magnet');
    if (s.spawnCount >= 12 && !hasActiveShield && !hasShieldAhead && s.spawnCount - (s.lastShieldAt || -99) >= 22) choices.push('shield');
    if (choices.length) {
      const pk = choices[Math.floor(rnd(s) * choices.length)];
      s.obs.push({ k: pk, z: midZ, c: midA });
      s.lastPowerAt = s.spawnCount;
      if (pk === 'shield') s.lastShieldAt = s.spawnCount;
      placedPower = true;
    }
  }
  if (!placedPower) {
    const helper = rnd(s);
    if (helper < 0.09) s.obs.push({ k: 'boost', z: midZ, c: midA });
    else if (helper < 0.56) {
      [0.3, 0.5, 0.7].forEach((t, i) => s.items.push({ k: 'coin', z: r1(s.lastZ + gapZ * t), c: r3(wrap(before + turnTo(safe, before) * [0.7, 1, 1][i])) }));
    }
  }

  s.safe = safe;
  s.lastZ = Z;
  s.path.push([Z, safe]);
  s.at += Math.max(9.5, 17.5 - lvl * 6.8 - (stage >= 6 ? 1 : 0));
}

const playerOf = (i, n) => ({
  a: r3(Math.PI * 1.5 + (i - (n - 1) / 2) * 0.5), w: 0, alive: true,
  pts: 0, coins: 0, cpCount: 0, bonus: 0, score: 0, streak: 0, chain: 0,
  popAt: -999, pop: 0, popTxt: '', popCol: '#ffd23f',
  slip: 0, nitro: 0, shield: 0, magnet: 0, safeT: 0,
});

export default {
  hint: 'Drag left or right to steer round the 360° tunnel!',
  noWait: true,
  pad: [['l', '◀'], ['r', '▶']],
  analog: 'x',
  init({ n, seed }) {
    n = Math.min(2, Math.max(1, n || 1));
    const s = {
      n, seed, t: 0, d: 0, at: 40, lastZ: 0, safe: r3(Math.PI * 1.5),
      obs: [], items: [], path: [], ev: [], level: 1, levelAt: -999, ring: false,
      spawnCount: 0, lastPowerAt: -99, lastShieldAt: -99, smashAt: -99, smashA: 0, nitroAt: -99,
      cars: seats(n).map(i => playerOf(i, n)),
    };
    while (s.at < AHEAD) spawn(s);
    return s;
  },
  score: (s, seat) => s.cars?.[seat]?.score || 0,
  step(s, inputs) {
    s.t += 1;
    const from = s.d, v = speedAt(from);
    s.d = Math.round((from + v * TICK) * 100) / 100;
    if (levelOf(s.d) > s.level) {
      s.level = levelOf(s.d);
      s.levelAt = s.t;
      s.ring = true;
      s.ev.push({ k: 'level', seat: -1, level: s.level, name: stageName(s.level) });
    }
    while (s.at < s.d + AHEAD) spawn(s);

    // Strictly purge any duplicate Shield or Magnet ahead if its timer is already running!
    const activeShield = s.cars.some(p => p.alive && p.shield > 0);
    const activeMagnet = s.cars.some(p => p.alive && p.magnet > 0);
    s.obs = s.obs.filter(o => o.z > s.d - 6 && !o.gone && !(o.k === 'shield' && activeShield) && !(o.k === 'magnet' && activeMagnet));
    s.items = s.items.filter(c => c.z > s.d - 3 && !c.got);
    s.path = s.path.filter(([z]) => z > s.d - 6);

    s.cars.forEach((p, i) => {
      if (!p.alive) return;
      const inp = inputs[i] || {};
      const x = Number.isFinite(inp.x) ? Math.max(-1, Math.min(1, inp.x)) : (inp.r || inp.u ? 1 : 0) - (inp.l || inp.d ? 1 : 0);
      const grip = p.slip > 0 ? 0.07 : 0.26;
      p.w += (x * STEER - p.w) * grip;
      if (p.slip > 0) { p.w += (p.slip % 2 ? 0.02 : 0.025) * (p.slipDir || 1); p.slip -= 1; }
      p.a = r3(wrap(p.a + p.w * TICK));
      p.w = r3(p.w);
      if (p.nitro > 0) p.nitro -= 1;
      if (p.shield > 0) p.shield -= 1;
      if (p.magnet > 0) p.magnet -= 1;
      if (p.safeT > 0) p.safeT -= 1;
      p.pts = Math.round((p.pts + (v * TICK) / 5 * (p.nitro > 0 ? 2 : 1)) * 100) / 100;

      // Active Magnet smoothly pulls nearby 3D Gold CP Coins straight into your supercar!
      if (p.magnet > 0) {
        for (const c of s.items) {
          if (c.got) continue;
          const dz = c.z - s.d;
          if (dz > -1 && dz < 22 && Math.abs(turnTo(p.a, c.c)) < 1.35) {
            c.c = r3(wrap(c.c + turnTo(p.a, c.c) * 0.26));
          }
        }
      }

      for (const o of s.obs) {
        if (o.gone) continue;
        const k = KINDS[o.k];
        if (!touches(o, p.a, s.d)) {
          if (k.lethal && o.z > from && o.z <= s.d) {
            const clear = o.k === 'gate' ? (o.w - CAR) - Math.abs(turnTo(p.a, gateAt(o, s.d))) : Math.abs(turnTo(p.a, o.c)) - ((o.w || k.hw) + CAR);
            if (clear >= 0 && clear < 0.1) {
              p.chain = s.t - (p.closeAt ?? -999) < 180 ? Math.min(5, (p.chain || 0) + 1) : 1;
              p.closeAt = s.t;
              p.bonus += 5 * p.chain; p.popAt = s.t; p.pop = 5 * p.chain;
              p.popTxt = `🔥 CLOSE CALL +${5 * p.chain}${p.chain > 1 ? ` ×${p.chain}` : ''}`;
              p.popCol = '#ff9f43';
              s.ev.push({ k: 'pass', seat: i, near: true });
            }
          }
          continue;
        }
        const bit = 1 << i;
        if (o.k === 'oil') {
          if (p.shield > 0) continue;
          if (!(o.hit & bit)) { o.hit = (o.hit || 0) | bit; p.slip = 38; p.slipDir = p.w >= 0 ? 1 : -1; s.ev.push({ k: 'hit', seat: i, victim: i }); }
          continue;
        }
        if (o.k === 'boost') {
          if (!(o.hit & bit)) {
            o.hit = (o.hit || 0) | bit;
            p.nitro = NITRO_TICKS;
            p.popAt = s.t; p.pop = 0; p.popTxt = '⚡ NITRO ×2!'; p.popCol = '#38bdf8';
            s.nitroAt = s.t;
            s.ev.push({ k: 'star', seat: i, combo: 3 });
          }
          continue;
        }
        if (o.k === 'shield') {
          if (!o.gone) {
            o.gone = true;
            p.shield = SHIELD_TICKS;
            p.popAt = s.t; p.pop = 0; p.popTxt = '🛡️ SHIELD 12s!'; p.popCol = '#38bdf8';
            s.ev.push({ k: 'power', seat: i, p: 'shield' });
          }
          continue;
        }
        if (o.k === 'magnet') {
          if (!o.gone) {
            o.gone = true;
            p.magnet = MAGNET_TICKS;
            p.popAt = s.t; p.pop = 0; p.popTxt = '🧲 MAGNET 10s!'; p.popCol = '#ff6b5b';
            s.ev.push({ k: 'power', seat: i, p: 'magnet' });
          }
          continue;
        }
        if (p.safeT > 0 || (o.hit & bit)) continue;
        if (p.shield > 0) {
          // Active Shield SMASHES straight through obstacles, cars & barriers for +20 bonus!
          if (o.k !== 'gate') o.gone = true; else o.hit = (o.hit || 0) | bit;
          p.bonus += 20;
          p.popAt = s.t; p.pop = 20; p.popTxt = '💥 SMASH +20!'; p.popCol = '#38bdf8';
          s.smashAt = s.t; s.smashA = p.a;
          s.ev.push({ k: 'smash', seat: i });
          continue;
        }
        p.alive = false;
        s.ev.push({ k: 'crash', seat: i });
        break;
      }
      if (!p.alive) return;
      const coinRad = p.magnet > 0 ? 0.52 : 0.30;
      for (const c of s.items) {
        if (c.got) continue;
        if (Math.abs(c.z - s.d) < 1.0 && Math.abs(turnTo(p.a, c.c)) < coinRad) {
          c.got = true; p.coins += 1; p.cpCount = (p.cpCount || 0) + 1;
          p.streak = Math.min(5, (p.streak || 0) + 1);
          p.bonus += 10 * (p.streak - 1); p.popAt = s.t; p.pop = 10 * p.streak;
          if (p.cpCount % 4 === 0) {
            p.popTxt = `+${10 * p.streak} · 🪙+1 CP!`; p.popCol = '#ffd23f';
            s.ev.push({ k: 'cpcoin', seat: i, combo: p.streak, n: 1 });
          } else {
            p.popTxt = `+${10 * p.streak}${p.streak > 1 ? ` ×${p.streak}` : ''}`; p.popCol = '#ffd23f';
            s.ev.push({ k: 'star', seat: i, combo: p.streak });
          }
        } else if (c.z < s.d - 1.0 && !c.passed?.[i] && Math.abs(turnTo(p.a, c.c)) < 1.0) {
          (c.passed ||= {})[i] = true; p.streak = 0;
        }
      }
      p.score = Math.floor(p.pts) + p.coins * 10 + p.bonus;
    });

    // Solid Car-vs-Car Bump Physics: matched to full 3D supercar width so cars slam & ricochet cleanly!
    const MIN_CAR_SEP = 0.35;
    if (s.cars.length > 1) {
      for (let i = 0; i < s.cars.length; i++) {
        const a = s.cars[i];
        if (!a.alive) continue;
        if (a.bumpCd > 0) a.bumpCd -= 1;
        for (let j = i + 1; j < s.cars.length; j++) {
          const b = s.cars[j];
          if (!b.alive) continue;
          const diff = turnTo(a.a, b.a);
          const dist = Math.abs(diff);
          if (dist < MIN_CAR_SEP) {
            const dir = dist > 0.001 ? Math.sign(diff) : (i < j ? -1 : 1);
            const push = (MIN_CAR_SEP - dist) * 0.5 + 0.03;
            a.a = r3(wrap(a.a + dir * push));
            b.a = r3(wrap(b.a - dir * push));
            const kick = Math.max(3.4, Math.min(4.8, Math.abs(a.w - b.w) * 0.6 + 3.0));
            a.w = r3(dir * kick);
            b.w = r3(-dir * kick);
            a.slip = Math.max(a.slip || 0, 8);
            b.slip = Math.max(b.slip || 0, 8);
            if (!a.bumpCd && !b.bumpCd) {
              a.bumpCd = 14; b.bumpCd = 14;
              a.popAt = s.t; a.pop = 0; a.popTxt = '💥 BUMP!'; a.popCol = '#ff9a3d';
              b.popAt = s.t; b.pop = 0; b.popTxt = '💥 BUMP!'; b.popCol = '#ff9a3d';
              s.bumpAt = s.t;
              s.bumpA = r3(wrap(b.a + diff * 0.5));
              s.ev.push({ k: 'hit', seat: i, victim: j });
            }
          }
        }
      }
    }
  },
  revive(s, seat) {
    Object.assign(s.cars[seat], { alive: true, w: 0, slip: 0, safeT: 90, shield: 60 * 3 });
    s.obs = s.obs.filter(o => o.z > s.d + 20);
  },
  over(s) {
    const alive = s.cars.map((p, i) => p.alive ? i : -1).filter(i => i >= 0);
    if (s.n > 1 && alive.length === 1) return { scores: s.cars.map(p => p.score), winners: alive, endless: true };
    if (alive.length) return null;
    const scores = s.cars.map(p => p.score), top = Math.max(...scores);
    return { scores, winners: s.n > 1 ? seats(s.n).filter(i => scores[i] === top) : (top > 0 ? [0] : []), endless: true };
  },
  bot(s, seat) {
    const p = s.cars[seat];
    if (!p?.alive) return {};
    const look = 16 + ((seat * 7 + Math.floor(s.t / 150)) % 4) * 3;
    const rows = [...new Set(s.obs.filter(o => KINDS[o.k].lethal && o.z > s.d - 0.6 && o.z < s.d + look).map(o => o.z))].sort((u, v) => u - v).slice(0, 2);
    const misread = (z) => { const hsh = Math.sin(z * 12.9898 + seat * 78.233) * 43758.5453; return (hsh - Math.floor(hsh)) < Math.min(0.16, 0.016 + (s.level - 1) * 0.011); };
    const blocked = (a) => rows.some((z, ri) => !misread(z) && s.obs.some(o => o.z === z && KINDS[o.k].lethal && (o.k === 'gate'
      ? Math.abs(turnTo(a, o.c)) > o.w - CAR - 0.06
      : Math.abs(turnTo(a, o.c)) < (o.w || KINDS[o.k].hw) + CAR + 0.08 - ri * 0.03)));
    let target = p.a;
    const line = s.path.find(([z]) => z > s.d - 0.4 && z < s.d + look);
    if (line && misread(line[0])) target = p.a + Math.sin(line[0] * 3.1 + seat) * 0.5;
    else if (line) target = line[1];
    else if (blocked(p.a)) {
      let best = null;
      for (let q = 1; q <= 36 && best == null; q++) for (const sgn of [1, -1]) { const a = p.a + sgn * q * 0.06; if (!blocked(a)) { best = a; break; } }
      target = best ?? p.a;
    } else {
      const coin = s.items.find(c => c.z > s.d + 1 && c.z < s.d + 12);
      if (coin && !blocked(coin.c) && (seat + Math.floor(s.t / 90)) % 3 !== 0) target = coin.c;
    }
    return { x: Math.max(-1, Math.min(1, turnTo(target, p.a) * 3)) };
  },
  hud(g, s, names) {
    scoreBar(g, s.cars.map((p, i) => [`${p.shield > 0 ? '🛡️' : ''}${names[i] || `P${i + 1}`}`, p.alive ? p.score : `${p.score} ✕`, SEAT_COLORS[i]]));
    const transformScale = g.getTransform ? g.getTransform().a : 2;
    const actualH = g.canvas.height / (transformScale || 2);
    const isPort = actualH > H;
    const me = s.cars[0];

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';

    if (isPort) {
      // Row 1 (y = 250): Stage Progress Pill + Live Speedometer Pill cleanly BELOW DOM You/Opponent cards!
      const topY = 250;
      const kmh = Math.round(speedAt(s.d) * (me?.nitro > 0 ? 10.5 : 8.2));
      const spdTxt = `${me?.nitro > 0 ? '⚡' : '🏎️'} ${kmh} KM/H`;
      const stageTxt = `LVL ${s.level} · ${stageName(s.level).toUpperCase()}`;
      g.font = '900 12px system-ui, sans-serif';
      const stageW = Math.max(176, g.measureText(stageTxt).width + 26);
      const spdW = Math.max(114, g.measureText(spdTxt).width + 24);
      const gap = 10;
      const x0 = (W - (stageW + gap + spdW)) / 2;

      // Stage progress pill
      const into = (s.d % LEVEL_D) / LEVEL_D;
      g.fillStyle = 'rgba(10, 14, 28, .86)';
      g.beginPath();
      if (g.roundRect) g.roundRect(x0, topY - 14, stageW, 28, 14); else g.rect(x0, topY - 14, stageW, 28);
      g.fill();
      g.fillStyle = 'rgba(255, 210, 63, .24)';
      g.beginPath();
      if (g.roundRect) g.roundRect(x0 + 2, topY - 12, Math.max(8, (stageW - 4) * into), 24, 12); else g.rect(x0 + 2, topY - 12, (stageW - 4) * into, 24);
      g.fill();
      g.strokeStyle = 'rgba(255, 210, 122, .6)'; g.lineWidth = 1.4;
      g.beginPath();
      if (g.roundRect) g.roundRect(x0, topY - 14, stageW, 28, 14); else g.rect(x0, topY - 14, stageW, 28);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.fillText(stageTxt, x0 + stageW / 2, topY + 0.5);

      // Speedometer pill
      const sx = x0 + stageW + gap;
      g.fillStyle = 'rgba(10, 14, 28, .86)';
      g.beginPath();
      if (g.roundRect) g.roundRect(sx, topY - 14, spdW, 28, 14); else g.rect(sx, topY - 14, spdW, 28);
      g.fill();
      g.strokeStyle = me?.nitro > 0 ? '#38bdf8' : 'rgba(148, 163, 184, .55)'; g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = me?.nitro > 0 ? '#7df9ff' : '#e2e8f0';
      g.fillText(spdTxt, sx + spdW / 2, topY + 0.5);

      // Row 2 (y = 290): Active Shield / Magnet / Nitro / Streak pills cleanly centered!
      const badges = [];
      if (me?.alive && me.shield > 0) badges.push({ txt: `🛡️ ${Math.ceil(me.shield / 60)}s`, pct: me.shield / SHIELD_TICKS, col: '#38bdf8' });
      if (me?.alive && me.magnet > 0) badges.push({ txt: `🧲 ${Math.ceil(me.magnet / 60)}s`, pct: me.magnet / MAGNET_TICKS, col: '#ff6b5b' });
      if (me?.alive && me.nitro > 0) badges.push({ txt: `⚡ ×2 · ${Math.ceil(me.nitro / 60)}s`, pct: me.nitro / NITRO_TICKS, col: '#7df9ff' });
      if (me?.alive && me.streak > 1) badges.push({ txt: `🔥 ×${me.streak}`, pct: null, col: '#ffd23f' });
      if (badges.length) {
        const bw = 104, bgap = 8, py = 290;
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
          g.font = '900 11.5px system-ui, sans-serif';
          g.fillStyle = b.pct == null ? b.col : '#ffffff';
          g.fillText(b.txt, cx, py + 0.5);
        });
      }

      // Floating CP / Smash / Close-call callout cleanly visible (y = 338)
      const age = s.t - (me?.popAt ?? -999);
      if (me && age >= 0 && age < 42) {
        g.save();
        g.globalAlpha = 1 - age / 42;
        g.font = '900 21px system-ui, sans-serif';
        g.strokeStyle = 'rgba(0,0,0,.78)'; g.lineWidth = 5;
        g.fillStyle = me.popCol || '#ffd23f';
        const y = 338 - age * 0.65;
        const txt = me.popTxt || `+${me.pop}`;
        g.strokeText(txt, W / 2, y); g.fillText(txt, W / 2, y);
        g.restore();
      }
    } else {
      const w = W / s.n;
      s.cars.forEach((p, i) => {
        const age = s.t - p.popAt;
        if (age >= 0 && age < 40) {
          g.save(); g.globalAlpha = 1 - age / 40;
          g.font = '900 24px system-ui, sans-serif';
          g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 5; g.fillStyle = p.popCol || '#ffd23f';
          const y = 74 - age * 0.6;
          const text = p.popTxt || `+${p.pop}`;
          g.strokeText(text, w * (i + 0.5), y); g.fillText(text, w * (i + 0.5), y);
          g.restore();
        }
        if (p.alive && p.nitro > 0) {
          g.save(); g.font = '900 15px system-ui, sans-serif';
          g.fillStyle = Math.floor(s.t / 8) % 2 ? '#7df9ff' : '#ffffff';
          g.fillText(`NITRO ×2 · ${Math.ceil(p.nitro / 60)}`, w * (i + 0.5), 46);
          g.restore();
        }
      });
      levelTag(g, s.level, stageName(s.level), s.t - s.levelAt, 52, stageName(s.level));
    }
    g.restore();
  },
  draw(g, s, names) {
    const cx = W / 2, cy = H / 2 + 14, me = s.cars[0], rot = me ? -(me.a - Math.PI / 2) : 0;
    const rOf = (z) => 900 / (z + 3);
    const night = Math.min(s.level, STAGES.length) >= 6;
    const sky = g.createRadialGradient(cx, cy, 2, cx, cy, W * 0.62);
    sky.addColorStop(0, night ? '#7b6cff' : '#ffe2a6'); sky.addColorStop(0.07, night ? '#2a2060' : '#7a5a2c');
    sky.addColorStop(0.4, night ? '#100c22' : '#1d1912'); sky.addColorStop(1, '#050507');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let k = 28; k >= 0; k--) {
      const z = k * 2.4 + (2.4 - (s.d % 2.4));
      const r0 = rOf(z + 2.4), r1 = Math.min(rOf(z), W);
      if (r0 > W) continue;
      const near = 1 / (1 + z / 12);
      g.fillStyle = (Math.floor(s.d / 2.4) + k) % 2 ? `rgba(58,58,66,${0.35 + near * 0.6})` : `rgba(44,44,52,${0.35 + near * 0.6})`;
      g.beginPath(); g.arc(cx, cy, r1, 0, TAU); g.arc(cx, cy, r0, 0, TAU, true); g.fill();
      if (k % 2 === 0) {
        for (let l = 0; l < 6; l++) {
          const a = (l / 6) * TAU + rot + 0.26;
          const lx = cx + Math.cos(a) * r1, ly = cy + Math.sin(a) * r1;
          g.fillStyle = night ? `rgba(140,200,255,${0.25 + near * 0.7})` : `rgba(255,200,110,${0.25 + near * 0.7})`;
          g.beginPath(); g.arc(lx, ly, Math.max(1, 5 * near), 0, TAU); g.fill();
        }
      }
    }
    const colour = { cone: '#ff8a1a', barrier: '#e8e8e8', car: '#4aa3ff', oncoming: '#ffef5a', truck: '#b06cff', gate: '#ff2a55', rock: '#9b7653', oil: '#202020', boost: '#3df5ff', shield: '#38bdf8', magnet: '#ff6b5b' };
    const along = [...s.obs].map(o => ({ o, z: zOf(o, s.d) - s.d })).filter(x => x.z > -0.5 && x.z < AHEAD).sort((u, v) => v.z - u.z);
    along.forEach(({ o, z }) => {
      const r = rOf(Math.max(0, z)), r2 = rOf(Math.max(0, z) + 1.2);
      const fade = Math.min(1, 1.6 - z / AHEAD);
      g.globalAlpha = Math.max(0, fade);
      const band = (c, hw, inset = 0) => { g.beginPath(); g.arc(cx, cy, r - inset, c - hw + rot, c + hw + rot); g.arc(cx, cy, r2 + inset, c + hw + rot, c - hw + rot, true); g.closePath(); g.fill(); };
      const glow = o.k === 'gate' || o.k === 'boost' || o.k === 'shield' || o.k === 'magnet';
      if (glow) { g.shadowColor = colour[o.k]; g.shadowBlur = 14; }
      g.fillStyle = colour[o.k];
      if (o.k === 'gate') { const c = gateAt(o, s.d); band(c + Math.PI, Math.PI - o.w); }
      else band(o.c, o.w || KINDS[o.k].hw);
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    });
    s.items.forEach((c) => {
      const z = c.z - s.d; if (z < 0 || z > AHEAD) return;
      const r = rOf(z) * 0.9, size = Math.max(2, 14 / (1 + z / 6));
      const x = cx + Math.cos(c.c + rot) * r, y = cy + Math.sin(c.c + rot) * r;
      g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(x, y, size * (0.55 + 0.45 * Math.abs(Math.sin(s.t / 8 + c.c))), size, 0, 0, TAU); g.fill();
    });
    s.cars.forEach((p, i) => {
      const r = Math.min(rOf(0) * 0.86, 158), x = cx + Math.cos(p.a + rot) * r, y = cy + Math.sin(p.a + rot) * r;
      g.save(); g.translate(x, y); g.rotate(p.a + rot - Math.PI / 2);
      g.globalAlpha = p.alive ? (p.safeT > 0 && Math.floor(s.t / 4) % 2 ? 0.4 : 1) : 0.35;
      g.fillStyle = SEAT_COLORS[i]; g.fillRect(-12, -18, 24, 34);
      if (p.shield > 0) { g.strokeStyle = '#38bdf8'; g.lineWidth = 2; g.beginPath(); g.arc(0, -2, 24, 0, TAU); g.stroke(); }
      g.restore();
    });
    this.hud(g, s, names);
  },
};
