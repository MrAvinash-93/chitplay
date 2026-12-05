/**
 * Stroop Test: a colour word flashes in clashing ink! Tap the INK colour (or the WORD on twist cards!).
 * Fifteen brisk brain-bending cards across 3 stages, streak CP Coin bonuses & crisp modern card visuals.
 */
import { H, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const CARDS = 15;
export const COLORS = [
  { key: 'l', name: 'RED', ink: '#ff4b4b', btn: '#d63030', arrow: '←' },
  { key: 'u', name: 'BLUE', ink: '#4da3ff', btn: '#2a74d6', arrow: '↑' },
  { key: 'r', name: 'GREEN', ink: '#3ddc6a', btn: '#1f9e4a', arrow: '→' },
  { key: 'd', name: 'YELLOW', ink: '#ffd23f', btn: '#c9a100', arrow: '↓' },
];
const GAP = [30, 54];
const SHOW = 62;
export const windowFor = (card) => (card > 10 ? 120 : 180);
export const stageOf = (card) => (card <= 5 ? 1 : card <= 10 ? 2 : 3);
export const STAGES = ['Tap the INK', 'INK or WORD?', 'Turbo Brain!'];
export const pointsFor = (ms) => Math.max(10, Math.round((2000 - ms) / 10));

function deal(s) {
  const ink = Math.floor(rnd(s) * 4);
  let word = Math.floor(rnd(s) * 4);
  if (rnd(s) < 0.78 && word === ink) word = (word + 1 + Math.floor(rnd(s) * 3)) % 4;
  const ask = stageOf(s.card) >= 2 && rnd(s) < 0.35 ? 'word' : 'ink';
  s.cardNow = { ink, word, ask };
  s.phase = 'ready'; s.phaseT = s.t; s.gap = GAP[0] + Math.floor(rnd(s) * (GAP[1] - GAP[0]));
  s.players.forEach((p) => { p.now = null; });
}
const answerOf = (c) => (c.ask === 'ink' ? c.ink : c.word);
function rrect(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

export default {
  hint: 'Tap the colour of the INK — watch out for WORD twist cards!',
  noWait: true,
  pad: [['l', 'RED'], ['u', 'BLUE'], ['r', 'GREEN'], ['d', 'YELLOW']],
  choices: COLORS.map(c => [c.key, c.name, c.btn, c.arrow]),
  init({ n, seed }) {
    const s = {
      n, seed, t: 0, card: 1, phase: 'ready', phaseT: 0, gap: 45, cardNow: null, goAt: -1, ev: [],
      popAt: -999, popTxt: '', popCol: '#ffd23f',
      players: seats(n).map(() => ({ score: 0, right: 0, wrong: 0, streak: 0, now: null, ms: [] })),
    };
    deal(s);
    return s;
  },
  score: (s, seat) => s.players?.[seat]?.score || 0,
  signal(s) { return s.phase === 'done' ? null : { round: s.card, go: s.phase === 'card' }; },
  step(s, inputs) {
    s.t += 1;
    const since = s.t - s.phaseT;
    if (s.phase === 'ready' && since >= s.gap) {
      s.phase = 'card'; s.phaseT = s.t; s.goAt = s.t;
      if (s.card === 6 || s.card === 11) s.ev.push({ k: 'level', seat: -1, level: stageOf(s.card), name: STAGES[stageOf(s.card) - 1] });
      return;
    }
    if (s.phase === 'card') {
      const want = COLORS[answerOf(s.cardNow)].key;
      s.players.forEach((p, i) => {
        if (p.now != null) return;
        const inp = inputs[i] || {};
        if (inp.rr !== s.card || !Number.isFinite(inp.rt) || !inp.pick) return;
        const ms = Math.max(0, Math.round(inp.rt));
        if (inp.pick === want && ms >= 120) {
          p.now = { ok: true, ms, pick: inp.pick }; p.right += 1; p.streak += 1; p.ms.push(ms); p.score += pointsFor(ms);
          if (i === 0 && p.streak > 0 && p.streak % 5 === 0) {
            s.popAt = s.t; s.popTxt = `🔥 ${p.streak} STREAK! · 🪙+1 CP!`; s.popCol = '#ffd23f';
            s.ev.push({ k: 'cpcoin', seat: 0, combo: p.streak, n: 1 });
          } else {
            s.ev.push({ k: 'flap', seat: i });
          }
        } else {
          p.now = { ok: false, ms, pick: inp.pick }; p.wrong += 1; p.streak = 0;
          s.ev.push({ k: 'hit', seat: i, victim: i });
        }
      });
      if (s.players.every(p => p.now != null) || since >= windowFor(s.card)) {
        s.players.forEach((p) => { if (p.now == null) { p.now = { ok: false, ms: null, pick: null }; p.wrong += 1; p.streak = 0; } });
        const right = s.players.map((p, i) => (p.now.ok ? [p.now.ms, i] : null)).filter(Boolean).sort((a, b) => a[0] - b[0]);
        if (s.n > 1 && right.length) { s.players[right[0][1]].score += 20; s.ev.push({ k: 'star', seat: right[0][1], combo: 3 }); }
        else if (s.n === 1 && right.length && right[0][0] < 700) s.ev.push({ k: 'star', seat: 0 });
        s.phase = 'answer'; s.phaseT = s.t;
      }
      return;
    }
    if (s.phase === 'answer' && since >= SHOW) {
      if (s.card >= CARDS) {
        const scores = s.players.map(p => p.score), top = Math.max(...scores);
        if (top > 0 && scores[0] === top) s.ev.push({ k: 'cpcoin', seat: 0, combo: 4, n: 2 });
        s.phase = 'done'; return;
      }
      s.card += 1;
      deal(s);
    }
  },
  over(s) {
    if (s.phase !== 'done') return null;
    const scores = s.players.map(p => p.score), top = Math.max(...scores);
    return { scores, winners: top > 0 ? seats(s.n).filter(i => scores[i] === top) : [] };
  },
  bot(s, seat) {
    if (s.phase !== 'card') return {};
    const v = (k) => { const x = Math.sin((s.card * 17 + seat * 5 + k + (s.seed % 10007)) * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const rt = Math.round(620 + v(1) * 560 + (s.cardNow.ask === 'word' ? 180 : 0));
    if ((s.t - s.goAt) * TICK * 1000 < rt) return {};
    const right = v(2) < (s.cardNow.ask === 'word' ? 0.78 : 0.9);
    const pick = right ? COLORS[answerOf(s.cardNow)].key : COLORS[(s.cardNow.word + (s.cardNow.ask === 'word' ? 1 : 0)) % 4].key;
    return { [pick]: true, rr: s.card, rt, pick };
  },
  hud(g, s, names) {
    scoreBar(g, s.players.map((p, i) => [names[i] || `P${i + 1}`, p.score, SEAT_COLORS[i]]));
  },
  draw(g, s, names) {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#131626'); bg.addColorStop(1, '#1d1b38');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';

    const c = s.cardNow, stage = stageOf(Math.min(s.card, CARDS)), me = s.players[0];
    // Top stage + streak pill
    const headTxt = `CARD ${Math.min(s.card, CARDS)} / ${CARDS} · ${STAGES[stage - 1]}${me?.streak > 1 ? ` · 🔥 ×${me.streak}` : ''}`;
    g.font = '900 14px system-ui, sans-serif';
    const hw = Math.min(W - 40, Math.max(240, g.measureText(headTxt).width + 32));
    g.fillStyle = 'rgba(255,255,255,.08)';
    rrect(g, W / 2 - hw / 2, 42, hw, 26, 13); g.fill();
    g.fillStyle = '#e2e8f0'; g.fillText(headTxt, W / 2, 55.5);

    // Sleek elevated flashcard
    const cw = 410, ch = 186, cx = W / 2 - cw / 2, cy = 84;
    g.fillStyle = 'rgba(0,0,0,.38)'; rrect(g, cx + 4, cy + 6, cw, ch, 24); g.fill();
    g.fillStyle = '#faf7f0'; rrect(g, cx, cy, cw, ch, 24); g.fill();
    g.strokeStyle = c?.ask === 'word' && s.phase === 'card' ? '#f59e0b' : 'rgba(255,255,255,.4)';
    g.lineWidth = c?.ask === 'word' && s.phase === 'card' ? 4 : 2; g.stroke();

    if (s.phase === 'ready') {
      g.fillStyle = '#64748b'; g.font = '900 32px system-ui, sans-serif'; g.fillText('Get Ready…', W / 2, cy + ch / 2);
    } else if (s.phase === 'card' || s.phase === 'answer') {
      const isWord = c.ask === 'word';
      // Bold rule banner inside top of flashcard so INK vs WORD twist is unmistakable!
      const bw = 248, bh = 30;
      g.fillStyle = isWord ? '#f59e0b' : '#0f172a';
      rrect(g, W / 2 - bw / 2, cy + 14, bw, bh, 15); g.fill();
      g.fillStyle = isWord ? '#0f172a' : '#38bdf8';
      g.font = '900 14px system-ui, sans-serif';
      g.fillText(isWord ? '📝 TAP THE WORD!' : '🎨 TAP THE INK COLOUR!', W / 2, cy + 29.5);

      g.fillStyle = COLORS[c.ink].ink; g.font = '900 78px system-ui, sans-serif';
      g.strokeStyle = 'rgba(15,23,42,.22)'; g.lineWidth = 4;
      g.strokeText(COLORS[c.word].name, W / 2, cy + ch / 2 + 18);
      g.fillText(COLORS[c.word].name, W / 2, cy + ch / 2 + 18);

      if (s.phase === 'card') {
        const left = Math.max(0, 1 - (s.t - s.goAt) / windowFor(s.card));
        g.fillStyle = 'rgba(15,23,42,.12)'; rrect(g, cx + 22, cy + ch - 18, cw - 44, 8, 4); g.fill();
        g.fillStyle = left > 0.35 ? '#22c55e' : '#ef4444'; rrect(g, cx + 22, cy + ch - 18, (cw - 44) * left, 8, 4); g.fill();
      }
    } else if (s.phase === 'done') {
      g.fillStyle = '#0f172a'; g.font = '900 34px system-ui, sans-serif'; g.fillText('🏆 Final Scores', W / 2, cy + ch / 2);
    }

    s.players.forEach((p, i) => {
      const x = W / (s.n + 1) * (i + 1), y = 306;
      g.fillStyle = SEAT_COLORS[i]; g.font = '800 15px system-ui, sans-serif'; g.fillText(names[i] || `P${i + 1}`, x, y);
      g.font = '800 16px system-ui, sans-serif';
      if (s.phase === 'answer' || s.phase === 'done') {
        if (s.phase === 'done') {
          g.fillStyle = '#fff'; g.fillText(`${p.right}/${CARDS} right`, x, y + 23);
          if (p.ms.length) { g.font = '600 13px system-ui, sans-serif'; g.fillStyle = '#94a3b8'; g.fillText(`avg ${Math.round(p.ms.reduce((a, b) => a + b, 0) / p.ms.length)} ms`, x, y + 42); }
        } else if (p.now?.ok) { g.fillStyle = '#4ade80'; g.fillText(`✓ ${p.now.ms} ms`, x, y + 23); }
        else { g.fillStyle = '#ff6b6b'; g.fillText(p.now?.pick ? '✗ Wrong' : '✗ Missed', x, y + 23); }
      } else if (s.phase === 'card' && p.now) { g.fillStyle = '#cbd5e1'; g.fillText('Answered!', x, y + 23); }
    });

    const age = s.t - (s.popAt ?? -999);
    if (age >= 0 && age < 48 && s.popTxt) {
      g.globalAlpha = 1 - age / 48;
      g.font = '900 22px system-ui, sans-serif';
      g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 5; g.fillStyle = s.popCol;
      g.strokeText(s.popTxt, W / 2, 110 - age * 0.5); g.fillText(s.popTxt, W / 2, 110 - age * 0.5);
    }

    g.restore();
    this.hud(g, s, names);
  },
};
