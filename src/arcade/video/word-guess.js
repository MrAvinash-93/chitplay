/**
 * Word Guess: a hidden word & category clue! Letters reveal one by one — guess early for huge points
 * and CP Coin bonuses! Features crisp rounded letter tiles, glowing clue badges & instant start.
 */
import { H, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const WORDS = {
  Animal: ['TIGER', 'HORSE', 'RABBIT', 'MONKEY', 'ZEBRA', 'CAMEL', 'PANDA', 'EAGLE', 'SHEEP', 'DONKEY', 'TURTLE', 'PARROT', 'LION', 'GOAT', 'WHALE', 'SNAKE', 'MOUSE', 'SPIDER', 'GIRAFFE', 'DOLPHIN'],
  Fruit: ['MANGO', 'APPLE', 'BANANA', 'GRAPES', 'ORANGE', 'LEMON', 'CHERRY', 'PAPAYA', 'GUAVA', 'MELON', 'PEACH', 'PEAR', 'COCONUT', 'LITCHI', 'PLUM'],
  Food: ['BREAD', 'RICE', 'PIZZA', 'SALAD', 'BUTTER', 'CHEESE', 'NOODLES', 'SOUP', 'HONEY', 'COOKIE', 'SAMOSA', 'PANCAKE', 'SUGAR', 'PASTA', 'BURGER'],
  'At home': ['CHAIR', 'TABLE', 'PILLOW', 'MIRROR', 'WINDOW', 'BLANKET', 'SPOON', 'BUCKET', 'CLOCK', 'CANDLE', 'SOFA', 'KETTLE', 'CARPET', 'LADDER', 'BASKET'],
  Sport: ['CRICKET', 'TENNIS', 'HOCKEY', 'BOXING', 'GOLF', 'RUGBY', 'KABADDI', 'CYCLING', 'KARATE', 'ROWING', 'CHESS', 'SKATING', 'DIVING'],
  Nature: ['RIVER', 'MOUNTAIN', 'FOREST', 'ISLAND', 'DESERT', 'OCEAN', 'CLOUD', 'RAINBOW', 'VALLEY', 'FLOWER', 'THUNDER', 'SUNSET', 'VOLCANO', 'BEACH'],
  Job: ['DOCTOR', 'TEACHER', 'FARMER', 'PILOT', 'BAKER', 'TAILOR', 'DRIVER', 'NURSE', 'CHEF', 'PAINTER', 'SINGER', 'DENTIST', 'POLICE'],
  Travel: ['TRAIN', 'BICYCLE', 'ROCKET', 'TRUCK', 'BOAT', 'PLANE', 'SCOOTER', 'TICKET', 'STATION', 'AIRPORT', 'SUITCASE', 'BRIDGE', 'TAXI'],
  School: ['PENCIL', 'ERASER', 'NOTEBOOK', 'RULER', 'TEACHER', 'LIBRARY', 'PAPER', 'CRAYON', 'GLOBE', 'SCHOOL', 'LESSON', 'SCIENCE', 'MARKER'],
  Body: ['HEART', 'FINGER', 'ELBOW', 'SHOULDER', 'KNEE', 'NOSE', 'TOOTH', 'ANKLE', 'THUMB', 'MOUTH'],
};
const CLUE_ICON = { Animal: '🐾', Fruit: '🥭', Food: '🍕', 'At home': '🏠', Sport: '🏏', Nature: '🌿', Job: '💼', Travel: '✈️', School: '📚', Body: '❤️' };
const CLUES = Object.keys(WORDS);
export const ROUNDS = 8;
export const REVEAL = 90;
const AFTER_LAST = 360;
const RESULT = 135;
export const shownAfter = (len, ms) => Math.min(len - 1, 1 + Math.floor(ms / (REVEAL * TICK * 1000)));
export const pointsFor = (len, ms) => 10 + 10 * (len - shownAfter(len, ms));

function newWord(s) {
  const clue = CLUES[Math.floor(rnd(s) * CLUES.length)];
  const list = WORDS[clue];
  let word = list[Math.floor(rnd(s) * list.length)], tries = 0;
  while (s.used.includes(word) && tries++ < 20) word = list[Math.floor(rnd(s) * list.length)];
  s.used.push(word);
  const order = [...Array(word.length).keys()];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  Object.assign(s, { word, clue, order, phase: 'guess', phaseT: s.t });
  s.players.forEach((p) => { p.guess = null; });
}
const shownNow = (s) => (s.phase === 'guess' ? shownAfter(s.word.length, (s.t - s.phaseT) * TICK * 1000) : s.word.length);
export const masked = (s) => s.word.split('').map((c, i) => (s.order.indexOf(i) < shownNow(s) ? c : '_')).join('');
function rrect(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

export default {
  hint: 'Type the whole word and press ✓ — earlier guesses earn bonus CP!',
  noWait: true,
  pad: [],
  keypad: 'letters',
  init({ n, seed }) {
    const s = {
      n, seed, t: 0, round: 1, word: '', clue: '', order: [], phase: 'guess', phaseT: 0, used: [], ev: [],
      popAt: -999, popTxt: '', popCol: '#ffd23f',
      players: seats(n).map(() => ({ score: 0, right: 0, guess: null })),
    };
    newWord(s);
    return s;
  },
  score: (s, seat) => s.players?.[seat]?.score || 0,
  signal(s) { return s.phase === 'done' ? null : { round: s.round, go: s.phase === 'guess' }; },
  publicState(s) {
    if (s.phase !== 'guess') return s;
    return { ...s, word: masked(s), used: [], players: s.players.map(p => ({ ...p, guess: p.guess ? { ...p.guess, text: p.guess.ok ? '✓' : '✗' } : null })) };
  },
  step(s, inputs) {
    s.t += 1;
    const since = s.t - s.phaseT;
    if (s.phase === 'guess') {
      s.players.forEach((p, i) => {
        if (p.guess) return;
        const inp = inputs[i] || {};
        if (inp.rr !== s.round || typeof inp.ans !== 'string' || !inp.ans) return;
        const text = inp.ans.toUpperCase().slice(0, 24), ms = Math.max(0, Math.round(inp.rt || 0));
        const ok = text === s.word;
        const hiddenAtGuess = s.word.length - shownAfter(s.word.length, ms);
        p.guess = { text, ok, ms, pts: ok ? pointsFor(s.word.length, ms) : 0 };
        if (ok) {
          p.score += p.guess.pts; p.right += 1;
          if (i === 0 && hiddenAtGuess >= 3) {
            s.popAt = s.t; s.popTxt = `⚡ FAST GUESS! · 🪙+1 CP!`; s.popCol = '#ffd23f';
            s.ev.push({ k: 'cpcoin', seat: 0, combo: 3, n: 1 });
          } else {
            s.ev.push({ k: 'star', seat: i });
          }
        } else s.ev.push({ k: 'hit', seat: i, victim: i });
      });
      const end = (s.word.length - 2) * REVEAL + AFTER_LAST;
      if (s.players.every(p => p.guess) || since >= end) {
        const right = s.players.map((p, i) => (p.guess?.ok ? [p.guess.ms, i] : null)).filter(Boolean).sort((a, b) => a[0] - b[0]);
        if (s.n > 1 && right.length) s.players[right[0][1]].score += 10;
        s.phase = 'result'; s.phaseT = s.t;
      }
    } else if (s.phase === 'result' && since >= RESULT) {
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
    if (s.phase !== 'guess' || p.guess) return {};
    const v = (k) => { const x = Math.sin((s.round * 19 + seat * 7 + k + (s.seed % 10007)) * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const len = s.word.length, hiddenWanted = Math.min(2 + Math.floor(v(1) * 3), Math.ceil(len / 2));
    const ms = (s.t - s.phaseT) * TICK * 1000;
    const hidden = len - shownAfter(len, ms);
    if (hidden > hiddenWanted) return {};
    const wrong = v(2) < 0.06 + 0.4 * hidden / len;
    const ans = wrong ? s.word.slice(0, -1) + (s.word.endsWith('S') ? 'E' : 'S') : s.word;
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
    bg.addColorStop(0, '#16112b'); bg.addColorStop(1, '#261b47');
    g.fillStyle = bg; g.fillRect(0, 0, realW, realH);

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';

    // Top Round + Category Clue pills
    const headTxt = `🔤 WORD ${Math.min(s.round, ROUNDS)} / ${ROUNDS}`;
    g.font = '900 14px system-ui, sans-serif';
    g.fillStyle = '#c4b5fd'; g.fillText(headTxt, realW / 2, 52);

    const clueTxt = `${CLUE_ICON[s.clue] || '🔎'} CLUE: ${String(s.clue || '').toUpperCase()}`;
    g.font = '900 18px system-ui, sans-serif';
    const cw = Math.min(realW - 40, Math.max(220, g.measureText(clueTxt).width + 36));
    g.fillStyle = 'rgba(255, 210, 63, .16)';
    rrect(g, realW / 2 - cw / 2, 74, cw, 36, 18); g.fill();
    g.strokeStyle = 'rgba(255, 210, 63, .75)'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#ffd23f'; g.fillText(clueTxt, realW / 2, 92.5);

    // Sleek rounded letter tiles
    const word = s.phase === 'guess' ? (s.word.includes('_') ? s.word : masked(s)) : s.word;
    const len = word.length;
    const tile = Math.min(58, Math.floor((realW - 48) / Math.max(5, len)));
    const gap = Math.min(9, Math.floor((realW - 36 - tile * len) / Math.max(1, len - 1)));
    const left = realW / 2 - (len * tile + (len - 1) * gap) / 2;
    const tileY = realH * 0.41;

    word.split('').forEach((c, i) => {
      const x = left + i * (tile + gap);
      const revealed = c !== '_';
      g.fillStyle = 'rgba(0,0,0,.35)'; rrect(g, x + 2, tileY + 4, tile, tile, 12); g.fill();
      g.fillStyle = !revealed ? '#2e2454' : s.phase === 'guess' ? '#faf7f0' : '#22c55e';
      rrect(g, x, tileY, tile, tile, 12); g.fill();
      g.strokeStyle = revealed ? (s.phase === 'guess' ? '#ffd23f' : '#86efac') : 'rgba(196, 181, 253, .35)';
      g.lineWidth = revealed ? 2 : 1.4; g.stroke();
      if (revealed) {
        g.fillStyle = s.phase === 'guess' ? '#1e1b4b' : '#ffffff';
        g.font = `900 ${Math.round(tile * 0.6)}px system-ui, sans-serif`;
        g.fillText(c, x + tile / 2, tileY + tile / 2 + 2);
      }
    });

    if (s.phase === 'guess') {
      const hidden = word.split('').filter(c => c === '_').length;
      g.fillStyle = '#e2e8f0'; g.font = '800 15px system-ui, sans-serif';
      g.fillText(`${hidden} hidden · Guess now for +${10 + 10 * hidden} pts${hidden >= 3 ? ' + 🪙1 CP!' : ''}`, realW / 2, realH * 0.65);
    } else if (s.phase === 'done') {
      g.fillStyle = '#ffd23f'; g.font = '900 26px system-ui, sans-serif'; g.fillText('🏆 FINAL SCORES', realW / 2, realH * 0.65);
    }

    s.players.forEach((p, i) => {
      const x = realW / (s.n + 1) * (i + 1), y = realH * 0.81;
      g.fillStyle = SEAT_COLORS[i]; g.font = '800 15px system-ui, sans-serif'; g.fillText(names[i] || `P${i + 1}`, x, y);
      g.font = '800 15px system-ui, sans-serif';
      if (s.phase === 'guess') { g.fillStyle = p.guess ? '#ffd23f' : '#a78bfa'; g.fillText(p.guess ? 'Guessed!' : 'Thinking…', x, y + 24); }
      else if (s.phase === 'done') { g.fillStyle = '#fff'; g.fillText(`${p.right}/${ROUNDS} words`, x, y + 24); }
      else if (p.guess?.ok) { g.fillStyle = '#4ade80'; g.fillText(`✓ +${p.guess.pts}`, x, y + 24); }
      else { g.fillStyle = '#ff6b6b'; g.fillText(p.guess ? `✗ ${p.guess.text}` : '✗ Missed', x, y + 24); }
    });

    const age = s.t - (s.popAt ?? -999);
    if (age >= 0 && age < 48 && s.popTxt) {
      g.globalAlpha = 1 - age / 48;
      g.font = '900 22px system-ui, sans-serif';
      g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 5; g.fillStyle = s.popCol;
      g.strokeText(s.popTxt, realW / 2, 136 - age * 0.5); g.fillText(s.popTxt, realW / 2, 136 - age * 0.5);
    }

    g.restore();
    this.hud(g, s, names);
  },
};
