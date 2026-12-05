/**
 * Road Dash: pure, clean Indian highway traffic dodge.
 * Only oncoming vehicles (cars, SUVs, buses, trucks) coming straight down the 4-lane highway,
 * smooth gradual acceleration up to thrilling high speed, gleaming CP coins, and rare Shield/Magnet.
 */
import { H, levelTag, r1, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const LANES = 4;
export const LEVEL_DIST = 3400;
export const STAGES = ['Highway Cruise', 'Fast Lane', 'Expressway', 'Midnight Rush'];
export const levelOf = (dist) => 1 + Math.floor(dist / LEVEL_DIST);
export const stageName = (level) => STAGES[Math.min(level, STAGES.length) - 1];
const RUSH = 130;
const SPAWN_X = 1480; // spawns far ahead on the highway (z ≈ -26) so oncoming vehicles are visible early!
const TRAFFIC_DELAY_TICKS = 60 * 5; // 5 seconds clean headstart before oncoming cars begin!
const X_MIN = 58, X_MAX = 295, X_BASE = 115;
const laneY = (l) => 76 + l * 78;
// 0: Oncoming Racing Car (clean oncoming cars only vs player's auto-rickshaw!)
const THINGS = ['🏎️'];

export function trafficAt(level, dist = 0) {
  return {
    kinds: [0],
    // Clean, well-spaced waves: single cars early, occasional pairs later (never overcrowded!)
    pair: level <= 1 ? 0.08 : level === 2 ? 0.20 : Math.min(0.36, 0.24 + (level - 3) * 0.05),
    oncoming: Math.min(250, 115 + Math.floor(dist / 75)),
  };
}

function spawn(s, spawnX = SPAWN_X) {
  s.spawnCount = (s.spawnCount || 0) + 1;
  // Coin Rush between stages: clean zigzag ribbon of gleaming CP coins
  if (s.rush > 0) {
    s.rushLane = Math.max(0, Math.min(LANES - 1, s.rushLane + (rnd(s) < 0.5 ? -1 : 1)));
    s.coins.push({ x: spawnX, l: s.rushLane, y: laneY(s.rushLane) });
    return;
  }
  const free = Math.floor(rnd(s) * LANES);
  // First 5 seconds: NO oncoming cars yet — only CP coins so players can position, boost & overtake freely!
  if ((s.t || 0) < TRAFFIC_DELAY_TICKS) {
    const nCoins = 3;
    for (let k = 0; k < nCoins; k++) {
      s.coins.push({ x: spawnX + k * 56, l: free, y: laneY(free) });
    }
    return;
  }
  const tr = trafficAt(s.level, s.dist);
  const count = rnd(s) < tr.pair ? 2 : 1;
  const used = new Set([free]);
  for (let i = 0; i < count; i++) {
    let l = Math.floor(rnd(s) * LANES);
    if (used.has(l)) l = (l + 1) % LANES;
    if (used.has(l)) continue;
    used.add(l);
    s.things.push({
      x: spawnX + i * 50,
      l,
      kind: 0,
      v: tr.oncoming,
      col: Math.floor(rnd(s) * 5),
    });
  }

  // Clean 2-3 Gold CP coin line in the open lane
  if (rnd(s) < 0.58) {
    const nCoins = rnd(s) < 0.4 ? 3 : 2;
    for (let k = 0; k < nCoins; k++) {
      s.coins.push({ x: spawnX + k * 56, l: free, y: laneY(free) });
    }
  }

  // Strictly rare Shield & Magnet: never before spawn 12, 20-spawn cooldown, and NEVER spawn while timer is active!
  if (s.extra && !s.powers.length && s.spawnCount >= 12 && s.spawnCount - (s.lastPowerAt || -99) >= 20 && rnd(s) < 0.05) {
    const anyShield = s.carts.some(c => c.alive && c.shield > 0);
    const anyMagnet = s.carts.some(c => c.alive && c.magnet > 0);
    const choices = [];
    if (!anyMagnet) choices.push('magnet');
    if (!anyShield && s.spawnCount >= 18) choices.push('shield');
    if (choices.length) {
      const p = choices[Math.floor(rnd(s) * choices.length)];
      s.powers.push({ x: spawnX + 40, l: free, p });
      s.lastPowerAt = s.spawnCount;
    }
  }
}

// Brisk start (295) smoothly ramping to thrilling high speed (780)!
export const speedOf = (dist) => Math.min(780, 295 + dist * 0.044 + Math.pow(dist / 3200, 1.35) * 48);

const APP = typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();
export const MAGNET = 60 * 10, SHIELD = 60 * 12, CLOSE = 5;

export default {
  hint: 'Slide left or right to steer · Tap 🔥 BOOST to overtake!',
  flatHint: 'Drag up or down to change lanes · Press Boost to overtake!',
  noWait: true,
  boostBtn: true,
  pad: [['l', '◀'], ['r', '▶'], ['a', '🔥 Boost']],
  flatAxis: 'y',
  init({ n, seed }) {
    n = Math.min(2, Math.max(1, n || 1));
    const startLane = (i) => (n === 2 ? i + 1 : i % LANES);
    const s = {
      n, seed, t: 0, dist: 0, next: 54, spawnCount: 0, lastPowerAt: -99,
      things: [], coins: [], ev: [], level: 1, levelAt: -999, rush: 0, rushLane: 1, smashAt: -99,
      carts: seats(n).map(i => ({
        l: startLane(i), y: laneY(startLane(i)), alive: true, score: 0, coins: 0, bonus: 0,
        popAt: -999, popTxt: '', popCol: '#ffd23f', wl: false, wr: false, hl: 0, hr: 0,
        x: X_BASE + (i % 2 === 0 ? -10 : 48) + Math.floor(i / 2) * 24,
        vx: 0, nitro: 100, boost: 0, boostMin: 0,
        ...(APP ? { magnet: 0, shield: 0, close: 0, closeAt: -999 } : {}),
      })),
      ...(APP ? { extra: true, powers: [] } : {}),
    };
    // Open road for the first 5s: seed welcoming starter CP coins only (zero oncoming traffic!)
    for (let k = 0; k < 3; k++) {
      s.coins.push({ x: 520 + k * 64, l: 1, y: laneY(1) });
      s.coins.push({ x: 860 + k * 64, l: 2, y: laneY(2) });
    }
    return s;
  },
  score: (s, seat) => s.carts?.[seat]?.score || 0,
  step(s, inputs) {
    s.t += 1;
    const v = speedOf(s.dist);
    s.dist += v * TICK;
    if (s.t === TRAFFIC_DELAY_TICKS) {
      // Exactly at 5 seconds: kick off the first oncoming car wave immediately!
      s.next = 1;
    }
    if (levelOf(s.dist) > s.level) {
      s.level = levelOf(s.dist);
      s.levelAt = s.t;
      s.rush = RUSH;
      s.rushLane = Math.floor(rnd(s) * LANES);
      s.ev.push({ k: 'level', seat: -1, level: s.level, name: stageName(s.level) });
    }
    if (s.rush > 0) s.rush -= 1;
    if (--s.next <= 0) {
      spawn(s);
      // Generous, clean spacing between oncoming cars so the road never feels overcrowded
      s.next = s.t < TRAFFIC_DELAY_TICKS ? 58 : (s.rush > 0 ? 11 : Math.max(30, Math.round(72 - (v - 295) * 0.075)));
    }
    s.things.forEach((t) => { t.x = r1(t.x - (v + (t.v || 0)) * TICK); });
    s.coins.forEach((c) => {
      c.x = r1(c.x - v * TICK);
      if (c.y == null) c.y = laneY(c.l);
    });
    if (s.extra) {
      s.powers.forEach((p) => { p.x = r1(p.x - v * TICK); });
      const hasShield = s.carts.some(c => c.alive && c.shield > 0);
      const hasMagnet = s.carts.some(c => c.alive && c.magnet > 0);
      s.powers = s.powers.filter(p => p.x > -30 && !(p.p === 'shield' && hasShield) && !(p.p === 'magnet' && hasMagnet));
    }
    s.things = s.things.filter(t => t.x > -80);
    s.coins = s.coins.filter(c => c.x > -30);

    s.carts.forEach((c, i) => {
      if (!c.alive) { c.x -= v * TICK; c.boost = 0; return; }
      const inp = inputs[i] || {};
      if (c.nitro == null) c.nitro = 100;
      if (c.vx == null) c.vx = 0;

      // Ultra-responsive left/right lane step + smooth hold-glide across multiple lanes
      let changedLane = false;
      if (inp.l) {
        c.hl = (c.hl || 0) + 1;
        if ((!c.wl || c.hl === 10 || c.hl === 18) && c.l > 0) {
          c.prevL = c.l; c.laneAt = s.t; c.l -= 1; changedLane = true; s.ev.push({ k: 'flap', seat: i });
        }
      } else c.hl = 0;
      if (inp.r) {
        c.hr = (c.hr || 0) + 1;
        if ((!c.wr || c.hr === 10 || c.hr === 18) && c.l < LANES - 1) {
          c.prevL = c.l; c.laneAt = s.t; c.l += 1; changedLane = true; s.ev.push({ k: 'flap', seat: i });
        }
      } else c.hr = 0;
      c.wl = !!inp.l; c.wr = !!inp.r;

      // Nitro Boost activation & fuel management (tap OR hold!)
      if (inp.a && !c.boost && c.nitro >= 25) {
        c.boost = 1;
        c.boostMin = 32;
        c.popAt = s.t; c.popTxt = '🔥 NITRO BOOST!'; c.popCol = '#38f9d7';
        s.ev.push({ k: 'boost', seat: i });
      }
      if (c.boost) {
        c.nitro = Math.max(0, c.nitro - 1.15);
        c.boostMin = Math.max(0, (c.boostMin || 0) - 1);
        c.bonus = (c.bonus || 0) + 0.08;
        if (c.nitro <= 0 || (!inp.a && c.boostMin <= 0)) c.boost = 0;
      } else {
        c.nitro = Math.min(100, c.nitro + 0.34);
      }

      // Dynamic ahead/behind racing movement so cars overtake & stagger cleanly!
      const waveAnchor = X_BASE + (s.n > 1 ? Math.sin(s.t * 0.022 + i * 2.35) * 32 + (i % 2 ? 16 : -14) : 0);
      const targetVx = c.boost ? 225 : (waveAnchor - c.x) * 1.15 - (changedLane ? 18 : 0);
      c.vx = r1(c.vx + (targetVx - c.vx) * (c.boost ? 0.20 : 0.09));
      c.x = r1(Math.max(X_MIN, Math.min(X_MAX, c.x + c.vx * TICK)));

      if (s.extra) {
        if (c.magnet > 0) c.magnet -= 1;
        if (c.shield > 0) c.shield -= 1;
        s.powers = s.powers.filter((p) => {
          if (Math.abs(laneY(p.l) - c.y) > 36 || Math.abs(p.x - c.x) >= 34) return true;
          if (p.p === 'magnet') { c.magnet = MAGNET; c.popTxt = '🧲 MAGNET 10s!'; c.popCol = '#ff6b5b'; }
          else { c.shield = SHIELD; c.popTxt = '🛡️ SHIELD 12s!'; c.popCol = '#38bdf8'; }
          c.popAt = s.t;
          s.ev.push({ k: 'power', seat: i, p: p.p });
          return false;
        });
      }

      c.y = r1(c.y + (laneY(c.l) - c.y) * 0.36);

      if (c.magnet > 0) {
        s.coins.forEach((k) => {
          if (k.x > c.x - 24 && k.x - c.x < 190) {
            k.x = r1(k.x + (c.x - k.x) * 0.25);
            k.y = r1((k.y ?? laneY(k.l)) + (c.y - (k.y ?? laneY(k.l))) * 0.28);
          }
        });
      }

      s.coins = s.coins.filter((k) => {
        const ky = k.y ?? laneY(k.l);
        if ((Math.abs(ky - c.y) < 34 && Math.abs(k.x - c.x) < 34) || (c.magnet > 0 && Math.abs(ky - c.y) < 56 && Math.abs(k.x - c.x) < 46)) {
          c.coins += 1;
          c.nitro = Math.min(100, (c.nitro ?? 0) + 12);
          c.vx = Math.min(240, (c.vx || 0) + 28);
          c.popAt = s.t;
          if (c.coins % 4 === 0) {
            c.popTxt = '+5 · 🪙+1 CP'; c.popCol = '#ffd23f';
            s.ev.push({ k: 'cpcoin', seat: i, n: 1, combo: s.rush > 0 ? 3 : 1 });
          } else {
            c.popTxt = '+5'; c.popCol = '#ffe680';
            s.ev.push({ k: 'star', seat: i });
          }
          return false;
        }
        return true;
      });

      const hit = s.things.find(t => Math.abs(laneY(t.l) - c.y) < 26 && Math.abs(t.x - c.x) < (t.kind >= 2 ? 40 : 34));
      if (hit && s.extra && c.shield > 0) {
        s.smashAt = s.t; s.smashX = hit.x; s.smashL = hit.l;
        c.bonus = (c.bonus || 0) + 10;
        c.popAt = s.t; c.popTxt = '💥 SMASH +10!'; c.popCol = '#ffd23f';
        s.things = s.things.filter(t => t !== hit);
        s.ev.push({ k: 'smash', seat: i });
      } else if (hit) {
        c.alive = false;
        c.boost = 0;
        s.ev.push({ k: 'crash', seat: i });
      }

      if (s.extra && c.alive) s.things.forEach((t) => {
        const bit = 1 << i;
        if ((t.passed || 0) & bit || t.x > c.x - 28) return;
        t.passed = (t.passed || 0) | bit;
        if (Math.abs(t.l - c.l) === 1 && c.prevL === t.l && s.t - (c.laneAt ?? -999) < 48) {
          c.close += 1;
          c.bonus = (c.bonus || 0) + CLOSE;
          c.nitro = Math.min(100, (c.nitro ?? 0) + 18);
          c.closeAt = s.t;
          s.ev.push({ k: 'close', seat: i });
        }
      });

      c.score = Math.floor(s.dist / 38) + c.coins * 5 + Math.floor(c.bonus || 0);
    });

    // Solid Racer-vs-Racer Bump & Slam Physics: vehicles NEVER pass through each other — side bumps & rear-end slams!
    if (s.carts.length > 1) {
      for (let i = 0; i < s.carts.length; i++) {
        const a = s.carts[i];
        if (!a.alive) continue;
        if (a.bumpCd > 0) a.bumpCd -= 1;
        for (let j = i + 1; j < s.carts.length; j++) {
          const b = s.carts[j];
          if (!b.alive) continue;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          // Gentle front/back stagger when running neck-and-neck in adjacent lanes so either car can cut in & overtake
          if (Math.abs(dx) < 64 && a.l !== b.l && !a.boost && !b.boost) {
            const leadSign = dx === 0 ? (i < j ? -1 : 1) : Math.sign(dx);
            a.x = r1(Math.max(X_MIN, Math.min(X_MAX, a.x + leadSign * 16 * TICK)));
            b.x = r1(Math.max(X_MIN, Math.min(X_MAX, b.x - leadSign * 16 * TICK)));
          }
          const nearX = Math.abs(dx) < 62;
          const nearY = a.l === b.l || Math.abs(dy) < 54;
          if (nearX && nearY) {
            const rearEnd = a.l === b.l && Math.abs(dy) < 34 && Math.abs(dx) >= 18;
            if (rearEnd) {
              // Rear-end slam: front car gets boosted forward, rear car recoils back cleanly (never overlaps!)
              const aFront = dx >= 0;
              const front = aFront ? a : b;
              const back = aFront ? b : a;
              const need = 64 - Math.abs(front.x - back.x);
              if (need > 0) {
                front.x = r1(Math.min(X_MAX, front.x + need * 0.55));
                back.x = r1(Math.max(X_MIN, back.x - need * 0.55));
              }
              front.vx = r1(Math.min(260, (front.vx || 0) + 145));
              back.vx = r1(Math.max(-220, (back.vx || 0) - 115));
              back.boost = 0;
            } else {
              // Side-slam bump: recoil both cars laterally & bounce mover back out of occupied lane!
              const dir = dy === 0 ? (i < j ? -1 : 1) : Math.sign(dy);
              if (a.l === b.l) {
                const aNewer = (a.laneAt || 0) >= (b.laneAt || 0);
                const mover = aNewer ? a : b;
                const other = aNewer ? b : a;
                const backLane = mover.prevL != null && mover.prevL !== other.l
                  ? mover.prevL
                  : (other.l > 0 ? other.l - 1 : other.l + 1);
                mover.l = Math.max(0, Math.min(LANES - 1, backLane));
                if (mover.l === other.l) {
                  other.l = Math.max(0, Math.min(LANES - 1, other.l + (other.l < LANES - 1 ? 1 : -1)));
                }
              }
              a.y = r1(a.y + dir * 22);
              b.y = r1(b.y - dir * 22);
              const xDir = dx === 0 ? (a.boost ? 1 : b.boost ? -1 : (i < j ? -1 : 1)) : Math.sign(dx);
              a.vx = r1((a.vx || 0) + xDir * 68);
              b.vx = r1((b.vx || 0) - xDir * 68);
            }
            if (!a.bumpCd && !b.bumpCd) {
              a.bumpCd = 14; b.bumpCd = 14;
              const tag = rearEnd ? '💥 SLAM!' : '💥 BUMP!';
              a.popAt = s.t; a.popTxt = tag; a.popCol = '#ff9a3d';
              b.popAt = s.t; b.popTxt = tag; b.popCol = '#ff9a3d';
              s.bumpAt = s.t;
              s.bumpX = r1((a.x + b.x) * 0.5);
              s.bumpY = r1((a.y + b.y) * 0.5);
              s.ev.push({ k: 'hit', seat: i, victim: j });
            }
          }
        }
      }
    }
  },
  revive(s, seat) {
    const c = s.carts[seat];
    Object.assign(c, { alive: true, x: X_BASE, vx: 0, nitro: 100, boost: 0, boostMin: 0, shield: 60 * 3 });
    s.things = s.things.filter(t => t.x > c.x + 560);
  },
  over(s) {
    const alive = s.carts.map((c, i) => c.alive ? i : -1).filter(i => i >= 0);
    if (s.n > 1 && alive.length === 1) return { scores: s.carts.map(c => c.score), winners: alive, endless: true };
    if (alive.length) return null;
    const scores = s.carts.map(c => c.score), top = Math.max(...scores);
    return { scores, winners: s.n > 1 ? seats(s.n).filter(i => scores[i] === top) : (top > 0 ? [0] : []), endless: true };
  },
  bot(s, seat) {
    const c = s.carts[seat];
    if (!c?.alive) return {};
    const v = speedOf(s.dist);
    const clear = (l, extra = 0) => !s.things.some(t => t.l === l && t.x > c.x - 44 && t.x - c.x < 105 + extra + (v + (t.v || 0)) * 0.36);
    const wantBoost = (c.nitro ?? 0) >= 82 && clear(c.l, 260) && ((s.t > 70 && s.t < TRAFFIC_DELAY_TICKS - 40) || s.carts.some((o, j) => j !== seat && o.alive && o.x > c.x + 15));
    if (s.t % 4) return c.boost && clear(c.l, 140) ? { a: true } : {};
    if (!clear(c.l)) {
      if (c.l > 0 && clear(c.l - 1)) return { l: true };
      if (c.l < LANES - 1 && clear(c.l + 1)) return { r: true };
      return {};
    }
    const coin = s.coins.find(k => k.x > c.x + 20 && k.x - c.x < 160);
    if (coin && coin.l !== c.l && (s.t + seat * 8) % 12 === 0) {
      const to = c.l + Math.sign(coin.l - c.l);
      if (clear(to)) return coin.l < c.l ? { l: true, a: wantBoost } : { r: true, a: wantBoost };
    }
    return wantBoost ? { a: true } : {};
  },
  hud(g, s, names) {
    scoreBar(g, s.carts.map((c, i) => [names[i] || `P${i + 1}`, c.alive ? c.score : `${c.score} ✕`, SEAT_COLORS[i]]));
    const transformScale = g.getTransform ? g.getTransform().a : 2;
    const actualH = g.canvas.height / (transformScale || 2);
    const isPort = actualH > H;
    const me = s.carts[0];

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';

    // Clean, minimal top pill clearly below DOM You vs Opponent cards (zero overlap on any aspect ratio!)
    const topY = isPort ? Math.max(304, Math.round(actualH * 0.22)) : 52;
    const kmh = Math.round(speedOf(s.dist) * 0.24) + (me?.boost ? 68 : 0);
    const warmupLeft = TRAFFIC_DELAY_TICKS - (s.t || 0);
    const stageTxt = warmupLeft > 0
      ? `🏁 TRAFFIC IN ${Math.ceil(warmupLeft / 60)}s · ${kmh} KM/H`
      : (warmupLeft > -90)
        ? `🚗 TRAFFIC AHEAD! · ${kmh} KM/H`
        : s.rush > 0
          ? `🪙 COIN RUSH! · ${kmh} KM/H`
          : `LVL ${s.level} · ${stageName(s.level).toUpperCase()} · ${kmh} KM/H`;
    g.font = '900 12.5px system-ui, sans-serif';
    const stageW = Math.min(W - 36, Math.max(210, g.measureText(stageTxt).width + 26));
    g.fillStyle = 'rgba(10, 14, 28, .82)';
    g.beginPath();
    if (g.roundRect) g.roundRect((W - stageW) / 2, topY - 14, stageW, 28, 14); else g.rect((W - stageW) / 2, topY - 14, stageW, 28);
    g.fill();
    g.strokeStyle = warmupLeft > 0 ? '#38f9d7' : (warmupLeft > -90 ? '#ff6b5b' : (s.rush > 0 ? '#ffd23f' : 'rgba(255, 210, 122, .55)'));
    g.lineWidth = 1.4; g.stroke();
    g.fillStyle = warmupLeft > 0 ? '#38f9d7' : (warmupLeft > -90 ? '#ff9a8a' : (s.rush > 0 ? '#ffd23f' : '#ffffff'));
    g.fillText(stageTxt, W / 2, topY + 0.5);

    // Active Shield / Magnet timers (only visible when active)
    if (s.extra && me?.alive) {
      const pills = [];
      if (me.shield > 0) pills.push({ icon: '🛡️', label: `${Math.ceil(me.shield / 60)}s`, pct: me.shield / SHIELD, col: '#38bdf8' });
      if (me.magnet > 0) pills.push({ icon: '🧲', label: `${Math.ceil(me.magnet / 60)}s`, pct: me.magnet / MAGNET, col: '#ff6b5b' });
      const py = isPort ? topY + 38 : 86;
      pills.forEach((pl, k) => {
        const pw = 104, ph = 24;
        const cx = W / 2 + (k - (pills.length - 1) / 2) * (pw + 10);
        const x0 = cx - pw / 2, y0 = py - ph / 2;
        g.fillStyle = 'rgba(10, 14, 28, .84)';
        g.beginPath();
        if (g.roundRect) g.roundRect(x0, y0, pw, ph, 12); else g.rect(x0, y0, pw, ph);
        g.fill();
        g.fillStyle = pl.col; g.globalAlpha = 0.28;
        g.beginPath();
        if (g.roundRect) g.roundRect(x0 + 2, y0 + 2, (pw - 4) * Math.max(0, Math.min(1, pl.pct)), ph - 4, 10); else g.rect(x0 + 2, y0 + 2, (pw - 4) * pl.pct, ph - 4);
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = pl.col; g.lineWidth = 1.3;
        g.beginPath();
        if (g.roundRect) g.roundRect(x0, y0, pw, ph, 12); else g.rect(x0, y0, pw, ph);
        g.stroke();
        g.font = '900 11.5px system-ui, sans-serif';
        g.fillStyle = '#ffffff';
        g.fillText(`${pl.icon} ${pl.label}`, cx, py + 0.5);
      });
    }

    // Floating score / CP / close-call popups
    const popBaseY = isPort ? topY + 86 : 110;
    s.carts.forEach((c, i) => {
      const w = W / s.n, cx = w * (i + 0.5);
      const age = s.t - c.popAt;
      if (age >= 0 && age < 38) {
        g.save();
        g.globalAlpha = 1 - age / 38;
        g.font = '900 21px system-ui, sans-serif';
        g.strokeStyle = 'rgba(0,0,0,.76)'; g.lineWidth = 5;
        g.fillStyle = c.popCol || '#ffd23f';
        const txt = c.popTxt || '+5';
        const y = popBaseY - age * 0.7;
        g.strokeText(txt, cx, y); g.fillText(txt, cx, y);
        g.restore();
      }
      const cAge = s.t - (c.closeAt ?? -999);
      if (s.extra && cAge >= 0 && cAge < 38) {
        g.save();
        g.globalAlpha = 1 - cAge / 38;
        g.font = '900 17px system-ui, sans-serif';
        g.strokeStyle = 'rgba(0,0,0,.74)'; g.lineWidth = 4; g.fillStyle = '#7dd3fc';
        const y = popBaseY + 28 - cAge * 0.5;
        g.strokeText(`⚡ CLOSE CALL +${CLOSE}`, cx, y); g.fillText(`⚡ CLOSE CALL +${CLOSE}`, cx, y);
        g.restore();
      }
    });

    if (!isPort) levelTag(g, s.level, s.rush > 0 ? 'Coin rush!' : stageName(s.level), s.t - s.levelAt, 52, `${stageName(s.level)} · coin rush!`);
    g.restore();
  },
  draw(g, s, names) {
    const off = s.dist % 64;
    g.fillStyle = '#6fa84f'; g.fillRect(0, 0, W, 46);
    const tar = g.createLinearGradient(0, 46, 0, 356);
    tar.addColorStop(0, '#34383f'); tar.addColorStop(0.5, '#41454d'); tar.addColorStop(1, '#30343a');
    g.fillStyle = tar; g.fillRect(0, 46, W, 310);
    g.fillStyle = '#f2d34f'; g.fillRect(0, 46, W, 3); g.fillRect(0, 351, W, 3);
    g.fillStyle = 'rgba(255, 255, 255, .78)';
    for (let l = 1; l < LANES; l++) for (let x = -off; x < W; x += 64) g.fillRect(x, 37 + l * 78, 34, 4);
    for (let x = -(s.dist % 40); x < W; x += 40) { g.fillStyle = '#f2c230'; g.fillRect(x, 356, 20, 7); g.fillStyle = '#1c1c1c'; g.fillRect(x + 20, 356, 20, 7); }
    g.fillStyle = '#b9a58a'; g.fillRect(0, 363, W, H - 363);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    s.coins.forEach((c) => {
      if (c.x > W + 30) return;
      const X = c.x, Y = c.y ?? laneY(c.l);
      const gold = g.createRadialGradient(X - 4, Y - 4, 1, X, Y, 12);
      gold.addColorStop(0, '#fff6c0'); gold.addColorStop(0.5, '#ffd23f'); gold.addColorStop(1, '#c79a10');
      g.fillStyle = gold; g.strokeStyle = '#8a6a00'; g.lineWidth = 2;
      g.beginPath(); g.arc(X, Y, 11, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#7a5a00'; g.font = '800 10px system-ui, sans-serif'; g.fillText('CP', X, Y + 1);
    });
    s.things.forEach((t) => {
      if (t.x > W + 40) return;
      const Y = laneY(t.l);
      g.font = '40px system-ui, sans-serif'; g.fillText(THINGS[t.kind] || '🚗', t.x, Y);
    });
    s.carts.forEach((c, i) => {
      g.save(); g.translate(c.x, c.y); g.globalAlpha = c.alive ? 1 : 0.5;
      if (c.alive && c.boost) {
        g.fillStyle = '#38f9d7';
        g.beginPath(); g.moveTo(-30, -4); g.lineTo(-54 - (s.t % 4) * 4, 4); g.lineTo(-30, 12); g.closePath(); g.fill();
        g.fillStyle = '#fde047';
        g.beginPath(); g.moveTo(-30, 0); g.lineTo(-44 - (s.t % 3) * 3, 4); g.lineTo(-30, 8); g.closePath(); g.fill();
      }
      g.fillStyle = SEAT_COLORS[i]; g.strokeStyle = '#151515'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(-30, 14); g.lineTo(-30, -2); g.lineTo(14, -2); g.quadraticCurveTo(30, 0, 30, 14); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#f5c518'; g.fillRect(-28, -28, 48, 12);
      g.restore();
    });
    this.hud(g, s, names);
  },
};
