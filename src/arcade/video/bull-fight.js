/**
 * Bull Fight: two bulls in a sunlit 3D village sand ring. Steer your bull & tap to launch heavy horn charges!
 * Push the rival bull out of the ring to score +1 CP Coin; first to 3 rounds wins.
 * Includes 3 Difficulty Levels (Easy / Normal / Hard), shrinking ring tension, and zero-overlap portrait HUD.
 */
import { H, r1, scoreBar, SEAT_COLORS, TICK, W } from './lib.js?v=20261120-0817';

export const CX = W / 2, CY = 221, RING = 165, BODY = 24;
const ACCEL = 780, DRAG = 3.5, CHARGE = 385, CHARGE_TICKS = 16, ROUND_WINS = 3, SHRINK_AT = 60 * 22;
export const COOL = 46;
export const AIM_CONE = 1.05;      // generous aim-assist cone when charging toward the rival bull
export const GRIP = 30;            // hooves grip the sand near the edge so you only go out on real hits
export const edgeGap = (s, b) => s.ring - Math.hypot(b.x - CX, b.y - CY);

const LEVELS = {
  easy: { label: '🟢 EASY', col: '#4ade80', spd: 0.72, pauseMod: 210, pauseLen: 52, wobble: 0.36, edge: 0.76, aimDiff: 0.32, chargeMod: 14 },
  normal: { label: '🟡 NORMAL', col: '#ffd23f', spd: 0.94, pauseMod: 310, pauseLen: 32, wobble: 0.22, edge: 0.72, aimDiff: 0.38, chargeMod: 7 },
  hard: { label: '🔴 HARD', col: '#ff5a5f', spd: 1.06, pauseMod: 480, pauseLen: 14, wobble: 0.08, edge: 0.64, aimDiff: 0.45, chargeMod: 4 },
};
const levelCfg = (lvl) => LEVELS[lvl] || LEVELS.normal;

function newRound(s) {
  s.bulls = [
    { x: CX - 90, y: CY, vx: 0, vy: 0, dir: 0, charge: 0, cool: 24, stun: 0 },
    { x: CX + 90, y: CY, vx: 0, vy: 0, dir: Math.PI, charge: 0, cool: 24, stun: 0 },
  ];
  s.round = (s.wins ? s.wins[0] + s.wins[1] : 0) + 1;
  s.ring = RING - Math.min(40, (s.round - 1) * 10);
  s.clock = 0;
  s.pause = 72;
}
const r3 = (v) => Math.round(v * 1000) / 1000;

export default {
  hint: 'Drag to steer · Tap anywhere to 🐂 Charge!',
  noWait: true,
  pad: [['u', '▲'], ['d', '▼'], ['l', '◀'], ['r', '▶'], ['a', '🐂 Charge']],
  analog: 'xy',
  init({ seed, level = 'normal' }) {
    const s = {
      n: 2, seed, level: LEVELS[level] ? level : 'normal',
      t: 0, wins: [0, 0], ev: [], done: false,
      clashAt: -99, clashX: CX, clashY: CY,
      popAt: -999, popTxt: '', popCol: '#ffd23f',
    };
    newRound(s);
    return s;
  },
  step(s, inputs) {
    s.t += 1;
    if (s.pause > 0) { s.pause -= 1; return; }
    s.clock += 1;
    if (s.clock > SHRINK_AT) s.ring = r1(Math.max(70, s.ring - 0.13));

    s.bulls.forEach((b, i) => {
      const inp = inputs[i] || {};
      const ix = Number.isFinite(inp.x) ? Math.max(-1, Math.min(1, inp.x)) : (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
      const iy = Number.isFinite(inp.y) ? Math.max(-1, Math.min(1, inp.y)) : (inp.d ? 1 : 0) - (inp.u ? 1 : 0);
      if (b.cool > 0) b.cool -= 1;
      if (b.stun > 0) b.stun -= 1;
      if (b.charge > 0) b.charge -= 1;
      else if (b.stun <= 0) {
        b.vx += ix * ACCEL * TICK;
        b.vy += iy * ACCEL * TICK;
        if (Math.hypot(ix, iy) > 0.18) b.dir = r3(Math.atan2(iy, ix));
        if (inp.a && b.cool <= 0) {
          const foe = s.bulls[1 - i], to = Math.atan2(foe.y - b.y, foe.x - b.x);
          const off = Math.abs(((to - b.dir + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          if (off < AIM_CONE && Math.hypot(foe.x - b.x, foe.y - b.y) < 260) b.dir = r3(to);
          b.charge = CHARGE_TICKS;
          b.cool = COOL;
          b.vx = Math.cos(b.dir) * CHARGE;
          b.vy = Math.sin(b.dir) * CHARGE;
          s.ev.push({ k: 'fire', seat: i });
        }
      }
      const drag = b.charge > 0 ? 0.55 : DRAG;
      b.vx *= Math.max(0, 1 - drag * TICK);
      b.vy *= Math.max(0, 1 - drag * TICK);
      if (b.stun <= 0 && edgeGap(s, b) < GRIP) {
        const ox = (b.x - CX), oy = (b.y - CY), ol = Math.hypot(ox, oy) || 1;
        const out = (b.vx * ox + b.vy * oy) / ol;
        if (out > 0) { b.vx -= (ox / ol) * out * 0.14; b.vy -= (oy / ol) * out * 0.14; }
      }
      b.x = r1(b.x + b.vx * TICK);
      b.y = r1(b.y + b.vy * TICK);
      b.vx = r1(b.vx); b.vy = r1(b.vy);
    });

    // Horns lock & clash: charging bulls deliver heavy shockwave knockback!
    const [a, b] = s.bulls;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < BODY * 2 && d > 0) {
      const nx = dx / d, ny = dy / d, push = (BODY * 2 - d) / 2;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel > 0) {
        const hitA = a.charge > 0 ? 1.24 : 0.82, hitB = b.charge > 0 ? 1.24 : 0.82;
        a.vx -= nx * rel * hitB; a.vy -= ny * rel * hitB;
        b.vx += nx * rel * hitA; b.vy += ny * rel * hitA;
        if (a.charge > 0 || b.charge > 0) {
          s.clashAt = s.t; s.clashX = r1((a.x + b.x) / 2); s.clashY = r1((a.y + b.y) / 2);
        }
        if (a.charge > 0 && b.charge <= 0) {
          b.stun = 26;
          s.popAt = s.t; s.popTxt = '💥 HORN SMASH!'; s.popCol = '#ffd23f';
          s.ev.push({ k: 'smash', seat: 0 });
        } else if (b.charge > 0 && a.charge <= 0) {
          a.stun = 26;
          s.ev.push({ k: 'hit', seat: 1, victim: 0 });
        } else if (a.charge > 0 && b.charge > 0) {
          s.popAt = s.t; s.popTxt = '⚡ HORN CLASH!'; s.popCol = '#ff9f43';
          s.ev.push({ k: 'smash', seat: 0 });
        } else {
          s.ev.push({ k: 'pass', seat: 0 });
        }
        a.charge = 0; b.charge = 0;
      }
    }

    const out = s.bulls.findIndex(x => Math.hypot(x.x - CX, x.y - CY) > s.ring + BODY * 0.4);
    if (out >= 0) {
      const w = 1 - out;
      s.wins[w] += 1;
      s.ev.push({ k: 'round', seat: w, victim: out });
      const wonMatch = s.wins[w] >= ROUND_WINS;
      if (w === 0) {
        const cp = wonMatch && s.level === 'hard' ? 2 : 1;
        s.popAt = s.t;
        s.popTxt = wonMatch ? `🏆 VICTORY! · 🪙+${cp} CP!` : `🐂 RING OUT! · 🪙+1 CP!`;
        s.popCol = '#ffd23f';
        s.ev.push({ k: 'cpcoin', seat: 0, combo: s.wins[0], n: cp });
      } else {
        s.popAt = s.t; s.popTxt = '💨 PUSHED OUT!'; s.popCol = '#ff6b6b';
      }
      if (wonMatch) s.done = true; else newRound(s);
    }
  },
  over: (s) => (s.done ? { scores: s.wins.slice(), winners: [s.wins[0] > s.wins[1] ? 0 : 1] } : null),
  score: (s, seat) => s.wins?.[seat] || 0,
  bot(s, seat) {
    const me = s.bulls[seat], foe = s.bulls[1 - seat];
    if (!me || !foe || s.pause > 0) return {};
    const cfg = levelCfg(s.level);
    if ((s.t + seat * 71) % cfg.pauseMod < cfg.pauseLen) return {};
    const fromC = Math.hypot(me.x - CX, me.y - CY);
    if (fromC > s.ring * cfg.edge) return { x: ((CX - me.x) / fromC) * cfg.spd, y: ((CY - me.y) / fromC) * cfg.spd };
    // Position behind the player relative to ring center to drive them outward!
    const fx = foe.x - CX, fy = foe.y - CY, fl = Math.hypot(fx, fy) || 1;
    const flank = s.level === 'hard' ? 48 : 38;
    const tx = foe.x - (fx / fl) * flank, ty = foe.y - (fy / fl) * flank;
    const ax = tx - me.x, ay = ty - me.y, al = Math.hypot(ax, ay) || 1;
    const toFoe = Math.atan2(foe.y - me.y, foe.x - me.x);
    const diff = Math.abs(((toFoe - me.dir + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const distFoe = Math.hypot(foe.x - me.x, foe.y - me.y);
    const near = distFoe < (s.level === 'hard' ? 185 : 150);
    const wobble = Math.sin(s.t / 33 + seat) * cfg.wobble;
    return {
      x: Math.max(-1, Math.min(1, (ax / al) * cfg.spd + wobble)),
      y: Math.max(-1, Math.min(1, (ay / al) * cfg.spd - wobble)),
      a: near && diff < cfg.aimDiff && s.t % cfg.chargeMod === 0,
    };
  },
  hud(g, s, names) {
    const dots = (w) => '●'.repeat(w) + '○'.repeat(Math.max(0, ROUND_WINS - w));
    scoreBar(g, s.bulls.map((_, i) => [names[i] || `P${i + 1}`, dots(s.wins[i]), SEAT_COLORS[i]]));
    const transformScale = g.getTransform ? g.getTransform().a : 2;
    const actualH = g.canvas.height / (transformScale || 2);
    const isPort = actualH > H;
    const cfg = levelCfg(s.level);

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';

    if (isPort) {
      // Row 1 (y = 250): Round pill + Difficulty pill cleanly BELOW DOM You/Opponent cards!
      const topY = 250;
      const rndTxt = `ROUND ${s.round} · FIRST TO ${ROUND_WINS}`;
      const lvlTxt = cfg.label;
      g.font = '900 12px system-ui, sans-serif';
      const rndW = Math.max(158, g.measureText(rndTxt).width + 24);
      const lvlW = Math.max(96, g.measureText(lvlTxt).width + 22);
      const gap = 10;
      const x0 = (W - (rndW + gap + lvlW)) / 2;

      g.fillStyle = 'rgba(14, 10, 22, .86)';
      g.beginPath();
      if (g.roundRect) g.roundRect(x0, topY - 14, rndW, 28, 14); else g.rect(x0, topY - 14, rndW, 28);
      g.fill();
      g.strokeStyle = 'rgba(255, 210, 122, .55)'; g.lineWidth = 1.4; g.stroke();
      g.fillStyle = '#ffffff';
      g.fillText(rndTxt, x0 + rndW / 2, topY + 0.5);

      const lx = x0 + rndW + gap;
      g.fillStyle = 'rgba(14, 10, 22, .86)';
      g.beginPath();
      if (g.roundRect) g.roundRect(lx, topY - 14, lvlW, 28, 14); else g.rect(lx, topY - 14, lvlW, 28);
      g.fill();
      g.strokeStyle = cfg.col; g.lineWidth = 1.4; g.stroke();
      g.fillStyle = cfg.col;
      g.fillText(lvlTxt, lx + lvlW / 2, topY + 0.5);

      // Ring shrinking alert pill (y = 288)
      if (s.clock > SHRINK_AT && s.pause <= 0) {
        const sw = 196, sy = 288;
        g.fillStyle = 'rgba(160, 24, 18, .88)';
        g.beginPath();
        if (g.roundRect) g.roundRect(W / 2 - sw / 2, sy - 12, sw, 24, 12); else g.rect(W / 2 - sw / 2, sy - 12, sw, 24);
        g.fill();
        g.strokeStyle = Math.floor(s.t / 8) % 2 ? '#ffd23f' : '#ff6b5b'; g.lineWidth = 1.5; g.stroke();
        g.fillStyle = '#fff'; g.font = '900 12px system-ui, sans-serif';
        g.fillText('⚡ RING SHRINKING! ⚡', W / 2, sy + 0.5);
      }

      // Crisp Round Countdown Banner cleanly visible above the sand ring (y = 365)
      if (s.pause > 0) {
        const a = Math.min(1, s.pause / 16);
        const sub = s.wins[0] === ROUND_WINS - 1 && s.wins[1] === ROUND_WINS - 1 ? '🔥 FINAL ROUND!'
          : Math.max(...s.wins) === ROUND_WINS - 1 ? '⚡ MATCH POINT!'
          : s.round > 1 ? 'Smaller Sand Ring!' : 'Push Rival Out of the Ring!';
        const count = s.pause > 48 ? '3' : s.pause > 24 ? '2' : '1';
        g.save(); g.globalAlpha = a;
        const bw = 290, bh = 82, by = 330;
        g.fillStyle = 'rgba(14, 10, 18, .84)';
        g.beginPath();
        if (g.roundRect) g.roundRect(W / 2 - bw / 2, by, bw, bh, 18); else g.rect(W / 2 - bw / 2, by, bw, bh);
        g.fill();
        g.strokeStyle = 'rgba(255, 210, 63, .75)'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#ffd23f'; g.font = '900 32px system-ui, sans-serif';
        g.fillText(`ROUND ${s.round} · ${count}`, W / 2, by + 30);
        g.fillStyle = '#f8fafc'; g.font = '800 15px system-ui, sans-serif';
        g.fillText(sub, W / 2, by + 60);
        g.restore();
      }

      // Floating Horn Smash / Ring Out / CP Coin callout (y = 326)
      const age = s.t - (s.popAt ?? -999);
      if (age >= 0 && age < 48 && s.popTxt) {
        g.save();
        g.globalAlpha = 1 - age / 48;
        g.font = '900 22px system-ui, sans-serif';
        g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 5;
        g.fillStyle = s.popCol || '#ffd23f';
        const py = 326 - age * 0.65;
        g.strokeText(s.popTxt, W / 2, py); g.fillText(s.popTxt, W / 2, py);
        g.restore();
      }

      // Clean single bottom Charge Pill for YOUR bull (shifted left of bottom-right social buttons!)
      const me = s.bulls[0];
      if (me) {
        const ready = me.cool <= 0;
        const edgeWarn = s.pause <= 0 && edgeGap(s, me) < GRIP;
        const barW = 228, barH = 30;
        const bx = W / 2 - 28 - barW / 2, by = actualH - 54;
        g.fillStyle = 'rgba(14, 10, 22, .86)';
        g.beginPath();
        if (g.roundRect) g.roundRect(bx, by, barW, barH, 15); else g.rect(bx, by, barW, barH);
        g.fill();

        const fillW = Math.max(0, Math.min(barW - 4, (barW - 4) * (1 - me.cool / COOL)));
        if (fillW > 2) {
          g.fillStyle = ready ? (Math.floor(s.t / 10) % 2 ? '#22c55e' : '#4ade80') : '#f59e0b';
          g.beginPath();
          if (g.roundRect) g.roundRect(bx + 2, by + 2, fillW, barH - 4, 13); else g.rect(bx + 2, by + 2, fillW, barH - 4);
          g.fill();
        }
        g.strokeStyle = edgeWarn ? (Math.floor(s.t / 6) % 2 ? '#ff3b3b' : '#ffd23f') : ready ? '#86efac' : 'rgba(255,255,255,.3)';
        g.lineWidth = edgeWarn ? 2.2 : 1.5;
        g.beginPath();
        if (g.roundRect) g.roundRect(bx, by, barW, barH, 15); else g.rect(bx, by, barW, barH);
        g.stroke();

        g.fillStyle = ready ? '#052e16' : '#ffffff';
        g.font = '900 13px system-ui, sans-serif';
        g.fillText(ready ? '🐂 TAP TO CHARGE! ⚡' : 'Recharging Horn…', bx + barW / 2, by + barH / 2 + 0.5);

        if (edgeWarn) {
          g.fillStyle = '#ff4d4d';
          g.strokeStyle = 'rgba(0,0,0,.78)'; g.lineWidth = 4;
          g.font = '900 14px system-ui, sans-serif';
          g.strokeText('⚠ EDGE DANGER!', bx + barW / 2, by - 14);
          g.fillText('⚠ EDGE DANGER!', bx + barW / 2, by - 14);
        }
      }
    } else {
      // Landscape HUD
      if (s.pause > 0) {
        const a = Math.min(1, s.pause / 16);
        const sub = s.wins[0] === ROUND_WINS - 1 && s.wins[1] === ROUND_WINS - 1 ? 'Final round!' : Math.max(...s.wins) === ROUND_WINS - 1 ? 'Match point!' : s.round > 1 ? 'A smaller ring' : 'Push the other bull out';
        g.save(); g.globalAlpha = a;
        g.fillStyle = 'rgba(10,6,3,.55)'; g.fillRect(0, 62, W, 78);
        g.fillStyle = '#ffd23f'; g.font = '900 40px system-ui, sans-serif'; g.fillText(`ROUND ${s.round}`, W / 2, 90);
        g.fillStyle = '#fff'; g.font = '700 19px system-ui, sans-serif'; g.fillText(sub, W / 2, 122);
        g.restore();
      }
      const bottomY = H - 30, barW = 144;
      s.bulls.forEach((b, i) => {
        const ready = b.cool <= 0, x = i ? W - 158 : 14, y = bottomY;
        g.fillStyle = 'rgba(10, 6, 20, .75)';
        g.beginPath(); if (g.roundRect) g.roundRect(x, y, barW, 20, 8); else g.rect(x, y, barW, 20); g.fill();
        g.fillStyle = ready ? '#4ade80' : SEAT_COLORS[i];
        const fillW = Math.max(0, Math.min(barW, barW * (1 - b.cool / COOL)));
        g.beginPath(); if (g.roundRect) g.roundRect(x, y, fillW, 20, 8); else g.rect(x, y, fillW, 20); g.fill();
        g.fillStyle = ready ? '#092413' : '#fff'; g.font = '800 12px system-ui, sans-serif';
        g.fillText(ready ? '⚡ READY!' : 'Charging…', x + barW / 2, y + 10.5);
      });
      if (s.clock > SHRINK_AT && s.pause <= 0) {
        g.fillStyle = '#ffd27a'; g.font = '800 16px system-ui, sans-serif';
        g.fillText('⚡ Ring Shrinking! ⚡', W / 2, 74);
      }
    }
    g.restore();
  },
  draw(g, s, names) {
    const TAU = Math.PI * 2;
    g.fillStyle = '#3d2a1a'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 36; k++) {
      g.strokeStyle = k % 2 ? '#f4efe6' : '#c0392b'; g.lineWidth = 9;
      g.beginPath(); g.arc(CX, CY, RING + 12, (k / 36) * TAU, ((k + 1) / 36) * TAU); g.stroke();
    }
    g.fillStyle = '#7a5532'; g.beginPath(); g.arc(CX, CY, RING + 6, 0, TAU); g.fill();
    const sand = g.createRadialGradient(CX - 30, CY - 40, 10, CX, CY, s.ring);
    sand.addColorStop(0, '#f2dcab'); sand.addColorStop(1, '#d6b47a');
    g.fillStyle = sand; g.beginPath(); g.arc(CX, CY, s.ring, 0, TAU); g.fill();
    g.strokeStyle = s.ring < RING - 2 ? '#ff6b57' : '#fff'; g.lineWidth = 4;
    g.beginPath(); g.arc(CX, CY, s.ring, 0, TAU); g.stroke();
    s.bulls.forEach((b, i) => {
      g.save(); g.translate(b.x, b.y); g.rotate(b.dir);
      g.fillStyle = i ? '#2d211b' : '#7a4522';
      g.beginPath(); g.ellipse(-2, 0, BODY + 4, BODY - 5, 0, 0, TAU); g.fill();
      g.fillStyle = SEAT_COLORS[i]; g.beginPath(); g.ellipse(-4, 0, 9, BODY - 7, 0, 0, TAU); g.fill();
      g.restore();
    });
    this.hud(g, s, names);
  },
};
