/**
 * Reaction Time: wait for emerald GREEN, then tap anywhere as fast as humanly possible!
 * Five rounds with blue fake-out rounds (3 & 4), millisecond reflex grading, zero-overlap portrait UI,
 * and CP Coin rewards for lightning reflexes & wins.
 */
import { H, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const ROUNDS = 5;
export const MIN_HUMAN = 100;
export const MISS = 1500;
const WINDOW = 150;
const SHOW = 135;
const DECOY = 28;
export const pointsFor = (ms) => (typeof ms === 'number' ? Math.max(0, 500 - ms) : 0);
const decoyRound = (round) => round === 3 || round === 4;

function startRound(s) {
  s.phase = 'wait';
  s.phaseT = s.t;
  s.waitLen = 85 + Math.floor(rnd(s) * 165);
  s.decoyAt = decoyRound(s.round) && rnd(s) < 0.8 ? 28 + Math.floor(rnd(s) * Math.max(10, s.waitLen - 65)) : -1;
  s.goAt = -1;
  s.players.forEach((p) => { p.now = null; });
}

function rrect(g, x, y, w, h, r) {
  g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}

export default {
  hint: 'Wait for GREEN, then tap anywhere as fast as you can!',
  noWait: true,
  pad: [['a', '⚡ TAP']],
  fullCanvas: true,
  init({ n, seed }) {
    const s = {
      n, seed, t: 0, round: 1, phase: 'wait', phaseT: 0, waitLen: 0, decoyAt: -1, goAt: -1, ev: [],
      popAt: -999, popTxt: '', popCol: '#ffd23f',
      players: seats(n).map(() => ({ times: [], pts: 0, score: 0, now: null, best: null })),
    };
    startRound(s);
    return s;
  },
  score: (s, seat) => s.players?.[seat]?.score || 0,
  signal(s) {
    if (s.phase === 'done') return null;
    return { round: s.round, go: s.phase === 'go' };
  },
  step(s, inputs) {
    s.t += 1;
    const since = s.t - s.phaseT;
    if (s.phase === 'wait' || s.phase === 'decoy') {
      s.phase = s.decoyAt >= 0 && since >= s.decoyAt && since < s.decoyAt + DECOY ? 'decoy' : 'wait';
      if (since >= s.waitLen && !(s.decoyAt >= 0 && since < s.decoyAt + DECOY + 38)) {
        s.phase = 'go'; s.goAt = s.t;
        s.ev.push({ k: 'level', seat: -1, level: s.round, name: 'GO!' });
      }
    }
    if (s.phase === 'wait' || s.phase === 'decoy' || s.phase === 'go') {
      s.players.forEach((p, i) => {
        if (p.now != null) return;
        const inp = inputs[i] || {};
        if (inp.early === s.round) { p.now = 'early'; s.ev.push({ k: 'hit', seat: i, victim: i }); return; }
        if (s.phase === 'go' && inp.rr === s.round && Number.isFinite(inp.rt)) {
          const ms = Math.round(inp.rt);
          if (ms < MIN_HUMAN) { p.now = 'early'; s.ev.push({ k: 'hit', seat: i, victim: i }); return; }
          p.now = Math.min(MISS, ms);
          s.ev.push({ k: 'flap', seat: i });
        }
      });
    }
    if (s.phase === 'go') {
      const everyone = s.players.every(p => p.now != null);
      if (everyone || s.t - s.goAt >= WINDOW) {
        s.players.forEach((p) => { if (p.now == null) p.now = 'miss'; });
        const valid = s.players.map(p => (typeof p.now === 'number' ? p.now : Infinity));
        const fastest = Math.min(...valid);
        s.players.forEach((p, i) => {
          p.times.push(p.now);
          p.pts += pointsFor(p.now) + (s.n > 1 && p.now === fastest && Number.isFinite(fastest) ? 50 : 0);
          if (typeof p.now === 'number' && (p.best == null || p.now < p.best)) p.best = p.now;
          p.score = p.pts;
          if (i === 0 && typeof p.now === 'number' && p.now < 260) {
            s.popAt = s.t; s.popTxt = `⚡ ${p.now} ms! · 🪙+1 CP!`; s.popCol = '#ffd23f';
            s.ev.push({ k: 'cpcoin', seat: 0, combo: p.now < 200 ? 4 : 2, n: 1 });
          } else if (s.n > 1 && p.now === fastest && Number.isFinite(fastest)) {
            s.ev.push({ k: 'star', seat: i, combo: 3 });
          }
        });
        s.phase = 'show'; s.phaseT = s.t;
      }
    } else if (s.phase === 'show' && since >= SHOW) {
      if (s.round >= ROUNDS) {
        const scores = s.players.map(p => p.score), top = Math.max(...scores);
        if (top > 0 && scores[0] === top) s.ev.push({ k: 'cpcoin', seat: 0, combo: 4, n: 2 });
        s.phase = 'done'; return;
      }
      s.round += 1;
      startRound(s);
    }
  },
  over(s) {
    if (s.phase !== 'done') return null;
    const scores = s.players.map(p => p.score), top = Math.max(...scores);
    return { scores, winners: top > 0 ? seats(s.n).filter(i => scores[i] === top) : [] };
  },
  bot(s, seat) {
    if (s.phase === 'done') return {};
    const hsh = (k) => { const v = Math.sin((s.round * 31 + seat * 7 + k + (s.seed % 10007)) * 12.9898) * 43758.5453; return v - Math.floor(v); };
    if (s.phase === 'decoy' && hsh(1) < 0.18) return { a: true, early: s.round };
    if (s.phase !== 'go') return {};
    const rt = Math.round(230 + hsh(2) * 190 + (hsh(3) < 0.1 ? 250 : 0));
    return (s.t - s.goAt) * TICK * 1000 >= rt ? { a: true, rr: s.round, rt } : {};
  },
  hud(g, s, names) {
    scoreBar(g, s.players.map((p, i) => [names[i] || `P${i + 1}`, p.score, SEAT_COLORS[i]]));
  },
  draw(g, s, names) {
    const tf = g.getTransform ? g.getTransform().a : 1;
    const realW = g.canvas ? (g.canvas.width / (tf || 1)) : W;
    const realH = g.canvas ? (g.canvas.height / (tf || 1)) : H;
    const isPort = realH > realW * 1.1;
    const since = s.t - s.phaseT;

    const pal = {
      wait: ['#7f1d1d', '#b91c1c', '#ef4444'],
      decoy: ['#1e3a8a', '#1d4ed8', '#3b82f6'],
      go: ['#14532d', '#16a34a', '#4ade80'],
      show: ['#0f172a', '#1e293b', '#38bdf8'],
      done: ['#0f172a', '#1e293b', '#ffd23f'],
    }[s.phase];

    const grad = g.createRadialGradient(realW / 2, realH * 0.48, 30, realW / 2, realH * 0.48, Math.max(realW, realH) * 0.72);
    grad.addColorStop(0, pal[1]); grad.addColorStop(1, pal[0]);
    g.fillStyle = grad; g.fillRect(0, 0, realW, realH);

    // Animated pulsing radar rings
    g.save();
    g.globalAlpha = s.phase === 'go' ? 0.22 : 0.12;
    g.strokeStyle = '#ffffff'; g.lineWidth = 10;
    for (let k = 0; k < 4; k++) {
      const r = 80 + k * 82 + (s.phase === 'go' ? (since * 4) % 82 : Math.sin(s.t * 0.06 + k) * 6);
      g.beginPath(); g.arc(realW / 2, realH * 0.50, r, 0, Math.PI * 2); g.stroke();
    }
    g.restore();

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';

    // Top Round Pill cleanly BELOW DOM header (y = 252 on portrait!)
    const pillY = isPort ? 252 : 58;
    const decoyWarn = decoyRound(s.round) && s.phase !== 'show' && s.phase !== 'done';
    const roundTxt = `⚡ ROUND ${Math.min(s.round, ROUNDS)} / ${ROUNDS}${decoyWarn ? ' · WATCH FOR BLUE FAKE!' : ''}`;
    g.font = '900 13px system-ui, sans-serif';
    const pw = Math.min(realW - 30, Math.max(200, g.measureText(roundTxt).width + 30));
    g.fillStyle = 'rgba(8, 12, 24, .72)';
    rrect(g, realW / 2 - pw / 2, pillY - 15, pw, 30, 15); g.fill();
    g.strokeStyle = decoyWarn ? '#60a5fa' : 'rgba(255,255,255,.35)'; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = '#ffffff';
    g.fillText(roundTxt, realW / 2, pillY + 0.5);

    if (s.phase === 'wait' || s.phase === 'decoy' || s.phase === 'go') {
      const cy = realH * 0.50;
      // Glowing center reflex medallion
      g.fillStyle = 'rgba(0,0,0,.22)';
      g.beginPath(); g.arc(realW / 2, cy, isPort ? 168 : 118, 0, Math.PI * 2); g.fill();
      g.strokeStyle = pal[2]; g.lineWidth = 6; g.stroke();

      g.fillStyle = '#ffffff';
      g.font = `900 ${isPort ? 68 : 54}px system-ui, sans-serif`;
      const mainTxt = s.phase === 'wait' ? 'WAIT…' : s.phase === 'decoy' ? 'FAKE!' : 'TAP!';
      g.fillText(mainTxt, realW / 2, cy - 16);

      g.font = `800 ${isPort ? 20 : 17}px system-ui, sans-serif`;
      g.fillStyle = s.phase === 'go' ? '#fef08a' : 'rgba(255,255,255,.9)';
      const subTxt = s.phase === 'wait' ? 'Tap anywhere on GREEN' : s.phase === 'decoy' ? 'BLUE is a trick — wait for GREEN!' : `${Math.round((s.t - s.goAt) * TICK * 1000)} ms`;
      g.fillText(subTxt, realW / 2, cy + 44);
    } else {
      // Clean Zero-Overlap Round Result Cards (starts at y = 310 on portrait!)
      const titleY = isPort ? 316 : 98;
      g.fillStyle = '#ffffff'; g.font = `900 ${isPort ? 30 : 26}px system-ui, sans-serif`;
      g.fillText(s.phase === 'done' ? '🏆 FINAL REFLEX SCORES' : `ROUND ${s.round} RESULT`, realW / 2, titleY);

      const rows = s.players.map((p, i) => ({ i, v: p.now ?? p.times[p.times.length - 1] }));
      const valid = rows.filter(r => typeof r.v === 'number').map(r => r.v);
      const fastest = valid.length ? Math.min(...valid) : null;
      const barW = Math.min(480, realW - 44), barX = (realW - barW) / 2;
      const startY = isPort ? 386 : 156;

      rows.forEach(({ i, v }, k) => {
        const y = startY + k * (isPort ? 76 : 54);
        const rate = (ms) => (ms < 200 ? ' ⚡ Godlike' : ms < 250 ? ' 🔥 Super' : ms < 310 ? ' 👍 Fast' : ms < 400 ? ' 🙂 Good' : ' 🐢 Slow');
        const label = typeof v === 'number' ? `${v} ms${rate(v)}` : v === 'early' ? '❌ Too soon!' : '⏱️ Missed';
        const fillW = typeof v === 'number' ? Math.max(28, (barW - 8) * (1 - Math.min(v, 750) / 850)) : 28;
        const bh = isPort ? 52 : 36;

        g.fillStyle = 'rgba(255,255,255,.09)';
        rrect(g, barX, y - bh / 2, barW, bh, 14); g.fill();
        g.fillStyle = typeof v === 'number' ? SEAT_COLORS[i] : 'rgba(239,68,68,.55)';
        g.globalAlpha = 0.78;
        rrect(g, barX + 3, y - bh / 2 + 3, fillW, bh - 6, 11); g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = v === fastest && s.n > 1 ? '#ffd23f' : 'rgba(255,255,255,.2)'; g.lineWidth = v === fastest && s.n > 1 ? 2.2 : 1;
        rrect(g, barX, y - bh / 2, barW, bh, 14); g.stroke();

        g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = `900 ${isPort ? 17 : 15}px system-ui, sans-serif`;
        g.fillText(`${v === fastest && s.n > 1 ? '🏆 ' : ''}${names[i] || `P${i + 1}`}`, barX + 14, y + 1);
        g.textAlign = 'right'; g.fillText(label, barX + barW - 14, y + 1);
        g.textAlign = 'center';

        const p = s.players[i], good = p.times.filter(x => typeof x === 'number');
        if (s.phase === 'done' && good.length) {
          g.fillStyle = '#cbd5e1'; g.font = '700 13px system-ui, sans-serif';
          g.fillText(`Avg: ${Math.round(good.reduce((a, b) => a + b, 0) / good.length)} ms · Best: ${p.best} ms`, realW / 2, y + bh / 2 + 13);
        }
      });
    }

    // Floating CP Coin Callout
    const age = s.t - (s.popAt ?? -999);
    if (age >= 0 && age < 48 && s.popTxt) {
      g.save();
      g.globalAlpha = 1 - age / 48;
      g.font = '900 22px system-ui, sans-serif';
      g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 5;
      g.fillStyle = s.popCol || '#ffd23f';
      const py = (isPort ? 300 : 120) - age * 0.6;
      g.strokeText(s.popTxt, realW / 2, py); g.fillText(s.popTxt, realW / 2, py);
      g.restore();
    }

    g.restore();
    this.hud(g, s, names);
  },
};
