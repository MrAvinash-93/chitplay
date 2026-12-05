/**
 * Number Memory: a number flashes up, then hides. Type it back! Every round adds one digit;
 * 3 lives — the longest number remembered wins. Includes crisp digit tiles, fixed canvas typography,
 * instant start, and CP Coin rewards at memory milestones.
 */
import { H, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const START = 3;
export const LIVES = 3;
const MAX_DIGITS = 20;
const ANSWER = 60 * 15;
const RESULT = 110;
export const showTicks = (digits) => Math.round(60 * (1 + digits * 0.45));
export const pointsFor = (digits) => digits * 10;

function newRound(s) {
  let num = String(1 + Math.floor(rnd(s) * 9));
  while (num.length < s.digits) num += String(Math.floor(rnd(s) * 10));
  s.number = num;
  s.phase = 'show'; s.phaseT = s.t;
  s.players.forEach((p) => { p.ans = null; });
}
function rrect(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

export default {
  hint: 'Remember the number, then type it in and press ✓!',
  noWait: true,
  pad: [],
  keypad: 'digits',
  init({ n, seed }) {
    const s = {
      n, seed, t: 0, round: 1, digits: START, number: '', phase: 'show', phaseT: 0, ev: [],
      popAt: -999, popTxt: '', popCol: '#ffd23f',
      players: seats(n).map(() => ({ score: 0, lives: LIVES, best: 0, ans: null, out: false })),
    };
    newRound(s);
    return s;
  },
  score: (s, seat) => s.players?.[seat]?.score || 0,
  signal(s) { return s.phase === 'done' ? null : { round: s.round, go: s.phase === 'answer' }; },
  publicState(s) {
    if (s.phase !== 'answer') return s;
    return { ...s, number: s.number.replace(/./g, '•') };
  },
  step(s, inputs) {
    s.t += 1;
    const since = s.t - s.phaseT;
    const playing = s.players.filter(p => !p.out);
    if (s.phase === 'show' && since >= showTicks(s.digits)) { s.phase = 'answer'; s.phaseT = s.t; return; }
    if (s.phase === 'answer') {
      s.players.forEach((p, i) => {
        if (p.out || p.ans != null) return;
        const inp = inputs[i] || {};
        if (inp.rr === s.round && typeof inp.ans === 'string' && inp.ans) { p.ans = inp.ans.slice(0, 24); s.ev.push({ k: 'flap', seat: i }); }
      });
      if (playing.every(p => p.ans != null) || since >= ANSWER) {
        s.players.forEach((p, i) => {
          if (p.out) return;
          if (p.ans === s.number) {
            p.score += pointsFor(s.digits); p.best = s.digits;
            if (i === 0 && s.digits >= 5 && s.digits % 2 === 1) {
              s.popAt = s.t; s.popTxt = `🧠 ${s.digits} DIGITS! · 🪙+1 CP!`; s.popCol = '#ffd23f';
              s.ev.push({ k: 'cpcoin', seat: 0, combo: 3, n: 1 });
            } else {
              s.ev.push({ k: 'star', seat: i, combo: s.digits >= 8 ? 3 : 1 });
            }
          } else {
            p.lives -= 1; s.ev.push({ k: 'hit', seat: i, victim: i });
            if (p.lives <= 0) { p.out = true; s.ev.push({ k: 'crash', seat: i }); }
          }
        });
        s.phase = 'result'; s.phaseT = s.t;
      }
      return;
    }
    if (s.phase === 'result' && since >= RESULT) {
      const left = s.players.filter(p => !p.out);
      const leaderAlone = s.n > 1 && left.length === 1 && left[0].score > Math.max(...s.players.filter(p => p.out).map(p => p.score));
      if (!left.length || leaderAlone || s.digits >= MAX_DIGITS) { s.phase = 'done'; return; }
      s.round += 1; s.digits += 1;
      newRound(s);
    }
  },
  over(s) {
    if (s.phase !== 'done') return null;
    const scores = s.players.map(p => p.score), top = Math.max(...scores);
    return { scores, winners: top > 0 ? seats(s.n).filter(i => scores[i] === top) : [], endless: s.n === 1 };
  },
  bot(s, seat) {
    const p = s.players[seat];
    if (s.phase !== 'answer' || p.out || p.ans != null) return {};
    const v = (k) => { const x = Math.sin((s.round * 13 + seat * 3 + k + (s.seed % 10007)) * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const typing = 1200 + s.digits * 380 + v(1) * 900;
    if ((s.t - s.phaseT) * TICK * 1000 < typing) return {};
    const sure = Math.max(0.05, Math.min(0.98, 1.3 - s.digits * 0.11));
    let ans = s.number;
    if (v(2) > sure) { const k = Math.floor(v(3) * ans.length); ans = ans.slice(0, k) + String((Number(ans[k]) + 1 + Math.floor(v(4) * 8)) % 10) + ans.slice(k + 1); }
    return { rr: s.round, ans, rt: Math.round(typing) };
  },
  hud(g, s, names) {
    scoreBar(g, s.players.map((p, i) => [`${'♥'.repeat(Math.max(0, p.lives))}${names[i] || `P${i + 1}`}`, p.out ? `${p.score} ✕` : p.score, SEAT_COLORS[i]]));
  },
  draw(g, s, names) {
    const tf = g.getTransform ? g.getTransform().a : 1;
    const realW = g.canvas ? (g.canvas.width / (tf || 1)) : W;
    const realH = g.canvas ? (g.canvas.height / (tf || 1)) : H;
    const bg = g.createLinearGradient(0, 0, 0, realH);
    bg.addColorStop(0, '#0c1324'); bg.addColorStop(1, '#16223d');
    g.fillStyle = bg; g.fillRect(0, 0, realW, realH);

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const me = s.players[0];

    // Header pill with Round, Digits & Lives
    const headTxt = `🧠 ROUND ${s.round} · ${s.digits} DIGITS · ${'❤️'.repeat(Math.max(0, me?.lives ?? 0))}`;
    g.font = '900 14px system-ui, sans-serif';
    const hw = Math.min(realW - 36, Math.max(250, g.measureText(headTxt).width + 32));
    g.fillStyle = 'rgba(255,255,255,.08)';
    rrect(g, realW / 2 - hw / 2, 40, hw, 28, 14); g.fill();
    g.fillStyle = '#e2e8f0'; g.fillText(headTxt, realW / 2, 54.5);

    // Center elevated card
    const cw = Math.min(540, realW - 44), ch = 174, cx = realW / 2 - cw / 2, cy = 88;
    g.fillStyle = 'rgba(15, 23, 42, .85)'; rrect(g, cx, cy, cw, ch, 22); g.fill();
    g.strokeStyle = s.phase === 'show' ? '#38bdf8' : s.phase === 'answer' ? '#ffd23f' : '#4ade80';
    g.lineWidth = 2; g.stroke();

    const size = Math.max(26, Math.min(68, Math.floor((cw - 48) / Math.max(4, s.digits) * 1.45)));
    if (s.phase === 'show') {
      g.fillStyle = '#7dd3fc'; g.font = '900 14px system-ui, sans-serif';
      g.fillText('👀 MEMORIZE THIS NUMBER!', realW / 2, cy + 28);
      g.fillStyle = '#ffffff'; g.font = `900 ${size}px ui-monospace, Consolas, monospace`;
      g.fillText(s.number, realW / 2, cy + ch / 2 + 8);
      const left = Math.max(0, 1 - (s.t - s.phaseT) / showTicks(s.digits));
      g.fillStyle = 'rgba(255,255,255,.12)'; rrect(g, cx + 24, cy + ch - 20, cw - 48, 8, 4); g.fill();
      g.fillStyle = '#38bdf8'; rrect(g, cx + 24, cy + ch - 20, (cw - 48) * left, 8, 4); g.fill();
    } else if (s.phase === 'answer') {
      g.fillStyle = '#ffd23f'; g.font = '900 22px system-ui, sans-serif';
      g.fillText('What was the number?', realW / 2, cy + 38);
      g.font = `900 ${Math.min(44, size)}px ui-monospace, Consolas, monospace`; g.fillStyle = '#64748b';
      g.fillText('• '.repeat(Math.min(12, s.digits)).trim(), realW / 2, cy + ch / 2 + 12);
      const leftSec = Math.max(0, Math.ceil((ANSWER - (s.t - s.phaseT)) * TICK));
      g.fillStyle = leftSec <= 4 ? '#ff6b6b' : '#cbd5e1'; g.font = '800 14px system-ui, sans-serif';
      g.fillText(`Type it below & tap ✓ · ⏱️ ${leftSec}s`, realW / 2, cy + ch - 24);
    } else {
      g.fillStyle = '#94a3b8'; g.font = '800 15px system-ui, sans-serif';
      g.fillText(s.phase === 'done' ? '🏆 FINAL MEMORY SCORES' : 'THE NUMBER WAS', realW / 2, cy + 32);
      g.fillStyle = '#4ade80'; g.font = `900 ${size}px ui-monospace, Consolas, monospace`;
      g.fillText(s.number, realW / 2, cy + ch / 2 + 14);
    }

    s.players.forEach((p, i) => {
      const x = realW / (s.n + 1) * (i + 1), y = realH * 0.80;
      g.fillStyle = SEAT_COLORS[i]; g.font = '800 15px system-ui, sans-serif'; g.fillText(names[i] || `P${i + 1}`, x, y);
      g.font = '800 16px ui-monospace, Consolas, monospace';
      if (s.phase === 'result' || s.phase === 'done') {
        if (s.phase === 'done') { g.fillStyle = '#fff'; g.fillText(`Best: ${p.best} digits`, x, y + 24); }
        else if (p.out && p.ans == null) { g.fillStyle = '#64748b'; g.fillText('Out', x, y + 24); }
        else if (p.ans === s.number) { g.fillStyle = '#4ade80'; g.fillText(`✓ ${p.ans}`, x, y + 24); }
        else { g.fillStyle = '#ff6b6b'; g.fillText(`✗ ${p.ans || '—'}`, x, y + 24); }
      } else if (s.phase === 'answer') {
        g.fillStyle = p.out ? '#64748b' : p.ans != null ? '#4ade80' : '#94a3b8';
        g.fillText(p.out ? 'Out' : p.ans != null ? 'Answered!' : 'Typing…', x, y + 24);
      }
    });

    const age = s.t - (s.popAt ?? -999);
    if (age >= 0 && age < 48 && s.popTxt) {
      g.globalAlpha = 1 - age / 48;
      g.font = '900 22px system-ui, sans-serif';
      g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 5; g.fillStyle = s.popCol;
      g.strokeText(s.popTxt, realW / 2, 112 - age * 0.5); g.fillText(s.popTxt, realW / 2, 112 - age * 0.5);
    }

    g.restore();
    this.hud(g, s, names);
  },
};
