/**
 * Fast Typing: type each word cleanly and press ✓ as fast as you can! Ten words getting longer,
 * live WPM / speed rating, sleek terminal card UI, instant start, and CP Coin streak rewards.
 */
import { H, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const WORDS = [
  ['BOOK', 'FISH', 'MILK', 'STAR', 'TREE', 'RAIN', 'DOOR', 'KITE', 'LAMP', 'SHIP', 'CAKE', 'BIRD', 'MOON', 'SOCK', 'FROG', 'CAMEL', 'TIGER', 'APPLE', 'CHAIR', 'MANGO', 'RIVER', 'TRAIN', 'CLOUD', 'HONEY', 'PIANO'],
  ['BANANA', 'GARDEN', 'ROCKET', 'PENCIL', 'MONKEY', 'WINDOW', 'TENNIS', 'BOTTLE', 'CANDLE', 'ORANGE', 'PLANET', 'FOREST', 'BUTTER', 'CASTLE', 'TURTLE', 'BICYCLE', 'BLANKET', 'RAINBOW', 'TEACHER', 'KITCHEN', 'DOLPHIN', 'PANCAKE', 'CRICKET', 'THUNDER', 'LIBRARY'],
  ['ELEPHANT', 'KANGAROO', 'UMBRELLA', 'DINOSAUR', 'SANDWICH', 'KEYBOARD', 'FOOTBALL', 'HOSPITAL', 'BIRTHDAY', 'TREASURE', 'MOUNTAIN', 'NOTEBOOK', 'CROCODILE', 'BUTTERFLY', 'CHOCOLATE', 'PINEAPPLE', 'TELESCOPE', 'SUNFLOWER', 'SNOWFLAKE', 'FIREWORKS', 'ADVENTURE', 'NEWSPAPER', 'WATERMELON', 'BASKETBALL', 'HELICOPTER', 'STRAWBERRY', 'LIGHTHOUSE', 'TOOTHBRUSH'],
];
export const ROUNDS = 10;
const READY = 48;
const RESULT = 110;
export const limitTicks = (len) => 60 * (4 + len);
export const pointsFor = (len, ms) => Math.max(5, Math.min(60, Math.round(10 * len / (Math.max(300, ms) / 1000))));
const band = (round) => (round <= 3 ? 0 : round <= 6 ? 1 : 2);

function newWord(s) {
  const list = WORDS[band(s.round)];
  let word = list[Math.floor(rnd(s) * list.length)], tries = 0;
  while (s.used.includes(word) && tries++ < 20) word = list[Math.floor(rnd(s) * list.length)];
  s.used.push(word);
  Object.assign(s, { word, phase: 'ready', phaseT: s.t });
  s.players.forEach((p) => { p.now = null; });
}
function rrect(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

export default {
  hint: 'Type the word cleanly & press ✓ — build streaks for CP Coins!',
  noWait: true,
  pad: [],
  keypad: 'letters',
  init({ n, seed }) {
    const s = {
      n, seed, t: 0, round: 1, word: '', phase: 'ready', phaseT: 0, used: [], ev: [],
      popAt: -999, popTxt: '', popCol: '#ffd23f',
      players: seats(n).map(() => ({ score: 0, right: 0, streak: 0, letters: 0, ms: 0, now: null })),
    };
    newWord(s);
    return s;
  },
  score: (s, seat) => s.players?.[seat]?.score || 0,
  signal(s) { return s.phase === 'done' ? null : { round: s.round, go: s.phase === 'type' }; },
  step(s, inputs) {
    s.t += 1;
    const since = s.t - s.phaseT;
    if (s.phase === 'ready') { if (since >= READY) { s.phase = 'type'; s.phaseT = s.t; } return; }
    if (s.phase === 'type') {
      s.players.forEach((p, i) => {
        if (p.now) return;
        const inp = inputs[i] || {};
        if (inp.rr !== s.round || typeof inp.ans !== 'string' || !inp.ans) return;
        const text = inp.ans.toUpperCase().slice(0, 24), ms = Math.max(0, Math.round(inp.rt || 0));
        const ok = text === s.word;
        p.now = { text, ok, ms, pts: ok ? pointsFor(s.word.length, ms) : 0 };
        if (ok) {
          p.score += p.now.pts; p.right += 1; p.streak += 1; p.letters += s.word.length; p.ms += Math.max(300, ms);
          if (i === 0 && (p.streak % 4 === 0 || p.now.pts >= 45)) {
            s.popAt = s.t; s.popTxt = p.streak % 4 === 0 ? `🔥 ${p.streak} STREAK! · 🪙+1 CP!` : `⚡ LIGHTNING TYPE! · 🪙+1 CP!`; s.popCol = '#ffd23f';
            s.ev.push({ k: 'cpcoin', seat: 0, combo: p.streak, n: 1 });
          } else {
            s.ev.push({ k: 'star', seat: i, combo: p.now.pts >= 40 ? 3 : 1 });
          }
        } else {
          p.streak = 0;
          s.ev.push({ k: 'hit', seat: i, victim: i });
        }
      });
      if (s.players.every(p => p.now) || since >= limitTicks(s.word.length)) { s.phase = 'result'; s.phaseT = s.t; }
      return;
    }
    if (s.phase === 'result' && since >= RESULT) {
      if (s.round >= ROUNDS) {
        const scores = s.players.map(p => p.score), top = Math.max(...scores);
        if (top > 0 && scores[0] === top) s.ev.push({ k: 'cpcoin', seat: 0, combo: 4, n: 2 });
        s.phase = 'done'; return;
      }
      s.round += 1;
      newWord(s);
    }
  },
  over(s) {
    if (s.phase !== 'done') return null;
    const scores = s.players.map(p => p.score), top = Math.max(...scores);
    return { scores, winners: top > 0 ? seats(s.n).filter(i => scores[i] === top) : [] };
  },
  bot(s, seat) {
    const p = s.players[seat];
    if (s.phase !== 'type' || p.now) return {};
    const v = (k) => { const x = Math.sin((s.round * 23 + seat * 5 + k + (s.seed % 10007)) * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const speed = 2 + v(1) * 1.5, ms = 700 + 1000 * s.word.length / speed;
    if ((s.t - s.phaseT) * TICK * 1000 < ms) return {};
    const slip = v(2) < 0.08;
    const k = Math.floor(v(3) * s.word.length);
    const ans = slip ? s.word.slice(0, k) + (s.word[k] === 'E' ? 'A' : 'E') + s.word.slice(k + 1) : s.word;
    return { rr: s.round, ans, rt: Math.round(ms) };
  },
  hud(g, s, names) {
    scoreBar(g, s.players.map((p, i) => [names[i] || `P${i + 1}`, p.score, SEAT_COLORS[i]]));
  },
  draw(g, s, names) {
    const tf = g.getTransform ? g.getTransform().a : 1;
    const realW = g.canvas ? (g.canvas.width / (tf || 1)) : W;
    const realH = g.canvas ? (g.canvas.height / (tf || 1)) : H;
    const bg = g.createLinearGradient(0, 0, 0, realH);
    bg.addColorStop(0, '#091a16'); bg.addColorStop(1, '#123029');
    g.fillStyle = bg; g.fillRect(0, 0, realW, realH);

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const me = s.players[0];

    const headTxt = `⌨️ WORD ${Math.min(s.round, ROUNDS)} / ${ROUNDS}${me?.streak > 1 ? ` · 🔥 ×${me.streak}` : ''}`;
    g.font = '900 14px system-ui, sans-serif';
    const hw = Math.min(realW - 40, Math.max(210, g.measureText(headTxt).width + 32));
    g.fillStyle = 'rgba(255,255,255,.08)';
    rrect(g, realW / 2 - hw / 2, 40, hw, 28, 14); g.fill();
    g.fillStyle = '#a7f3d0'; g.fillText(headTxt, realW / 2, 54.5);

    const cw = Math.min(540, realW - 44), ch = 172, cx = realW / 2 - cw / 2, cy = 88;
    g.fillStyle = 'rgba(10, 24, 20, .88)'; rrect(g, cx, cy, cw, ch, 22); g.fill();
    g.strokeStyle = s.phase === 'type' ? '#34d399' : s.phase === 'ready' ? '#ffd23f' : '#4ade80';
    g.lineWidth = 2; g.stroke();

    if (s.phase === 'ready') {
      g.fillStyle = '#ffffff'; g.font = '900 32px system-ui, sans-serif'; g.fillText('Get Ready…', realW / 2, cy + ch / 2 - 14);
      g.fillStyle = '#6ee7b7'; g.font = '800 16px system-ui, sans-serif'; g.fillText(`${s.word.length} letters coming up!`, realW / 2, cy + ch / 2 + 24);
    } else if (s.phase === 'done') {
      g.fillStyle = '#ffd23f'; g.font = '900 32px system-ui, sans-serif'; g.fillText('🏆 FINAL SCORES', realW / 2, cy + ch / 2);
    } else {
      g.fillStyle = '#6ee7b7'; g.font = '900 14px system-ui, sans-serif';
      g.fillText(s.phase === 'type' ? '⚡ TYPE THIS WORD FAST!' : 'THE WORD WAS', realW / 2, cy + 28);
      const size = Math.min(58, Math.floor((cw - 36) / Math.max(5, s.word.length) * 1.48));
      g.fillStyle = s.phase === 'type' ? '#ffffff' : '#4ade80';
      g.font = `900 ${size}px ui-monospace, Consolas, monospace`;
      g.fillText(s.word, realW / 2, cy + ch / 2 + 8);
      if (s.phase === 'type') {
        const left = Math.max(0, 1 - (s.t - s.phaseT) / limitTicks(s.word.length));
        g.fillStyle = 'rgba(255,255,255,.12)'; rrect(g, cx + 24, cy + ch - 20, cw - 48, 8, 4); g.fill();
        g.fillStyle = left > 0.35 ? '#34d399' : '#ef4444'; rrect(g, cx + 24, cy + ch - 20, (cw - 48) * left, 8, 4); g.fill();
      }
    }

    s.players.forEach((p, i) => {
      const x = realW / (s.n + 1) * (i + 1), y = realH * 0.79;
      g.fillStyle = SEAT_COLORS[i]; g.font = '800 15px system-ui, sans-serif'; g.fillText(names[i] || `P${i + 1}`, x, y);
      g.font = '800 15px system-ui, sans-serif';
      if (s.phase === 'done') {
        const lps = p.ms ? p.letters / (p.ms / 1000) : 0;
        g.fillStyle = '#fff'; g.fillText(`${p.right}/${ROUNDS} · ${lps.toFixed(1)} ch/s`, x, y + 24);
      } else if (s.phase === 'type' || s.phase === 'ready') { g.fillStyle = p.now ? '#ffd23f' : '#6ee7b7'; g.fillText(p.now ? 'Done!' : 'Typing…', x, y + 24); }
      else if (p.now?.ok) { g.fillStyle = '#4ade80'; g.fillText(`✓ +${p.now.pts} · ${(p.now.ms / 1000).toFixed(1)}s`, x, y + 24); }
      else { g.fillStyle = '#ff6b6b'; g.fillText(p.now ? `✗ ${p.now.text}` : '✗ Too slow', x, y + 24); }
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
