/**
 * Bingo: classic 5 × 5 paper Bingo (1–25)! Tap any number on your card on your turn; each completed row,
 * column, or diagonal lights up B-I-N-G-O. First to 5 lines shouts BINGO!
 * Features zero-overlap portrait card layout, gleaming 3D-style Bingo Ball caller, and CP Coin rewards.
 */
import { H, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const SIZE = 5;
export const NEED = 5;
const TURN = 60 * 15;
const SHOW = 150;
export const LINES = [
  ...[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4].map(c => r * 5 + c)),
  ...[0, 1, 2, 3, 4].map(c => [0, 1, 2, 3, 4].map(r => r * 5 + c)),
  [0, 6, 12, 18, 24], [4, 8, 12, 16, 20],
];
export const linesOf = (card, called) => LINES.filter(l => l.every(i => called.includes(card[i]))).length;

function shuffled(s) {
  const a = Array.from({ length: SIZE * SIZE }, (_, i) => i + 1);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function rrect(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

function drawBingoLetters(g, { left, y, cell, lines, label = '', labelColor = '#94a3b8', portrait = true, accent = '#f59e0b' }) {
  const boardW = cell * 5;
  if (label) {
    g.textAlign = 'left';
    g.fillStyle = labelColor;
    g.font = '900 11px system-ui, sans-serif';
    g.fillText(label, left + 2, y - 9);
    g.textAlign = 'right';
    g.fillStyle = lines >= NEED ? '#4ade80' : '#fde68a';
    g.font = '800 11px system-ui, sans-serif';
    g.fillText(`${lines}/${NEED} LINES`, left + boardW - 2, y - 9);
  }
  'BINGO'.split('').forEach((ch, j) => {
    const lit = j < lines;
    const bx = left + j * cell + 5;
    const bw = cell - 10;
    const bh = portrait ? 40 : 28;
    if (lit) {
      const lg = g.createLinearGradient(bx, y, bx, y + bh);
      lg.addColorStop(0, '#fde047');
      lg.addColorStop(1, accent);
      g.fillStyle = lg;
    } else {
      g.fillStyle = 'rgba(255,255,255,.06)';
    }
    rrect(g, bx, y, bw, bh, 12);
    g.fill();
    g.strokeStyle = lit ? '#fef9c3' : 'rgba(255,255,255,.14)';
    g.lineWidth = lit ? 2 : 1;
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = lit ? '#1e1030' : 'rgba(148,163,184,.55)';
    g.font = `900 ${portrait ? 23 : 17}px system-ui, sans-serif`;
    g.fillText(ch, bx + bw / 2, y + bh / 2 + 1);
  });
}

function markNumber(s, seat, num) {
  const player = s.players[seat];
  if (!player?.card?.includes(num) || player.marks.includes(num)) return false;
  const before = player.lines;
  player.marks.push(num);
  player.lines = linesOf(player.card, player.marks);
  if (player.lines > before) {
    const gained = player.lines - before;
    if (seat === 0) {
      s.popAt = s.t;
      s.popTxt = player.lines >= NEED ? '🎉 B-I-N-G-O! · 🪙+2 CP!' : `✨ LINE ${player.lines}/5! · 🪙+1 CP!`;
      s.popCol = '#ffd23f';
      s.ev.push({ k: 'cpcoin', seat: 0, combo: player.lines, n: player.lines >= NEED ? 2 : Math.min(2, gained) });
    } else {
      s.ev.push({ k: 'star', seat, combo: player.lines >= NEED ? 3 : 1 });
    }
  }
  return true;
}

function advanceAfterShow(s) {
  if (s.players.some(p => p.lines >= NEED) || s.called.length >= 25) {
    const top = Math.max(...s.players.map(p => p.lines));
    let winners = seats(s.n).filter(i => s.players[i].lines === top);
    if (winners.length > 1 && winners.includes(s.last.seat)) winners = [s.last.seat];
    s.winners = winners;
    s.phase = 'done';
    return;
  }
  s.turn = (s.turn + 1) % s.n;
  s.round += 1;
  s.phase = 'call';
  s.phaseT = s.t;
}

function call(s, num, seat, auto) {
  s.called.push(num);
  s.last = { num, seat, auto };
  s.players.forEach((player, playerSeat) => {
    if (player?.card?.includes(num)) markNumber(s, playerSeat, num);
  });
  s.phase = 'show';
  s.phaseT = s.t;
  advanceAfterShow(s);
}

function bingoLayout(ownCount, realW = W, realH = H) {
  const isPort = realH > realW * 1.1;
  if (isPort && ownCount === 1) {
    const cell = 90;
    // Anchored cleanly BELOW DOM header (y=0..240) + Turn/Bingo-Ball header (y=246..395)!
    const top = Math.max(496, Math.round((realH - cell * 5) / 2) + 56);
    return { isPort: true, cell, top, leftFor: () => Math.round((realW - cell * 5) / 2) };
  }
  const cell = ownCount > 1 ? 38 : 50;
  return { isPort: false, cell, top: 74, leftFor: (k) => (ownCount === 1 ? 64 : 24) + k * (cell * 5 + 18) };
}

export default {
  hint: 'On your turn, tap any number directly on your Bingo card!',
  noWait: true,
  pad: [],
  fullCanvas: true,
  tapCard(s, x, y, mine = [0]) {
    s.players.forEach(p => { if (!Array.isArray(p.marks)) p.marks = [...s.called]; });
    const own = (mine.length ? mine : [0]).filter(i => s.players[i]?.card).slice(0, 2);
    const lay = bingoLayout(own.length, s.lastW || W, s.lastH || H);
    for (const seat of own) {
      const k = own.indexOf(seat);
      const left = lay.leftFor(k), top = lay.top, cell = lay.cell;
      if (x < left || x >= left + cell * 5 || y < top || y >= top + cell * 5) continue;
      const col = Math.floor((x - left) / cell), row = Math.floor((y - top) / cell);
      const num = s.players[seat].card[row * 5 + col];
      if (!num) return null;
      if (s.called.includes(num)) return null;
      if (s.phase === 'call' && seat === s.turn) {
        return { seat, rr: s.round, ans: String(num), mark: false };
      }
      return null;
    }
    return null;
  },
  init({ n, seed }) {
    const s = {
      n, seed, t: 0, round: 1, turn: 0, called: [], last: null, phase: 'call', phaseT: 0,
      note: '', winners: null, ev: [], players: [], lastW: W, lastH: H,
      popAt: -999, popTxt: '', popCol: '#ffd23f',
    };
    s.players = seats(n).map(() => ({ card: shuffled(s), marks: [], lines: 0 }));
    s.turn = Math.floor(rnd(s) * n);
    return s;
  },
  signal(s) { return s.phase === 'done' ? null : { round: s.round, go: s.phase === 'call' }; },
  publicState(s, seat) {
    return { ...s, players: s.players.map((p, i) => (i === seat || s.phase === 'done' ? p : { ...p, card: null, marks: null })) };
  },
  step(s, inputs) {
    s.players.forEach(p => {
      if (!Array.isArray(p.marks)) p.marks = [...s.called];
      p.lines = linesOf(p.card, p.marks);
    });
    s.t += 1;
    const since = s.t - s.phaseT;
    if (s.phase === 'call') {
      const inp = inputs[s.turn] || {};
      if (!inp.mark && inp.rr === s.round && typeof inp.ans === 'string') {
        const num = Number(inp.ans);
        if (Number.isInteger(num) && num >= 1 && num <= 25 && !s.called.includes(num)) { s.note = ''; call(s, num, s.turn, false); }
        else { s.note = s.called.includes(num) ? `${num} already called` : 'Tap any unmarked number'; s.round += 1; s.ev.push({ k: 'hit', seat: s.turn, victim: s.turn }); }
      } else if (since >= TURN) {
        const left = Array.from({ length: 25 }, (_, i) => i + 1).filter(x => !s.called.includes(x));
        s.note = '';
        call(s, left[Math.floor(rnd(s) * left.length)], s.turn, true);
      }
      return;
    }
    if (s.phase === 'show' && since >= SHOW) advanceAfterShow(s);
  },
  over(s) {
    if (s.phase !== 'done') return null;
    return { scores: s.players.map(p => p.lines), winners: s.winners || [] };
  },
  bot(s, seat) {
    if (!Array.isArray(s.players[seat].marks)) s.players[seat].marks = [...s.called];
    if (s.phase !== 'call' || s.turn !== seat) return {};
    const v = (k) => { const x = Math.sin((s.round * 17 + seat * 3 + k + s.players[seat].card[0] * 31) * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const wait = 800 + v(1) * 1100;
    if ((s.t - s.phaseT) * TICK * 1000 < wait) return {};
    const card = s.players[seat].card;
    let best = null, bestScore = -1;
    card.forEach((num, cell) => {
      if (s.called.includes(num)) return;
      const score = LINES.filter(l => l.includes(cell)).reduce((a, l) => { const got = l.filter(i => s.players[seat].marks.includes(card[i])).length; return a + (got + 1) ** 2; }, 0) + v(10 + cell) * 6;
      if (score > bestScore) { bestScore = score; best = num; }
    });
    return { rr: s.round, ans: String(best), rt: Math.round(wait) };
  },
  hud(g, s, names, localSeats) {
    const mine = localSeats?.[0] ?? 0;
    scoreBar(g, s.players.map((p, i) => [i === mine ? 'You' : names[i] || `P${i + 1}`, `${p.lines}/${NEED} lines`, SEAT_COLORS[i]]));
  },
  draw(g, s, names, mine = [0]) {
    s.players.forEach(p => {
      if (!Array.isArray(p.marks)) {
        p.marks = [...s.called];
        p.lines = linesOf(p.card, p.marks);
      }
    });
    const tf = g.getTransform ? g.getTransform().a : 1;
    const realW = g.canvas ? (g.canvas.width / (tf || 1)) : W;
    const realH = g.canvas ? (g.canvas.height / (tf || 1)) : H;
    s.lastW = realW; s.lastH = realH;

    const bg = g.createLinearGradient(0, 0, 0, realH);
    bg.addColorStop(0, '#0b1026'); bg.addColorStop(0.48, '#161b3a'); bg.addColorStop(1, '#090d1f');
    g.fillStyle = bg; g.fillRect(0, 0, realW, realH);

    // Subtle royal spotlight behind caller & board
    const spot = g.createRadialGradient(realW / 2, realH * 0.42, 30, realW / 2, realH * 0.42, realW * 0.72);
    spot.addColorStop(0, 'rgba(99, 102, 241, .16)');
    spot.addColorStop(0.55, 'rgba(245, 158, 11, .06)');
    spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = spot; g.fillRect(0, 0, realW, realH);

    g.save();
    g.textBaseline = 'middle';
    const own = (mine.length ? mine : [0]).filter(i => s.players[i]?.card).slice(0, 2);
    const lay = bingoLayout(own.length, realW, realH);
    const cell = lay.cell, top = lay.top;
    const myTurn = s.phase === 'call' && mine.includes(s.turn);
    const needsMyCall = myTurn;
    const justCalled = !!(s.last && (s.t - s.phaseT) < 55);

    // Top Turn Banner + Gleaming Golden Bingo Ball Caller (cleanly below y = 240 on portrait!)
    const cx = lay.isPort ? realW / 2 : (own.length > 1 ? W - 82 : 470);
    g.textAlign = 'center';
    if (lay.isPort) {
      const turnY = 258;
      const who = names[s.turn] || `P${s.turn + 1}`;
      const leftFrac = Math.max(0, Math.min(1, 1 - (s.t - s.phaseT) / TURN));
      const left = Math.max(0, Math.ceil((TURN - (s.t - s.phaseT)) * TICK));
      const bannerTxt = s.phase === 'done'
        ? `🎉 BINGO! ${(s.winners || []).map(i => names[i] || `P${i + 1}`).join(' & ')} WON!`
        : needsMyCall ? `🟢 YOUR TURN · TAP A NUMBER (${left}s)`
        : `⏳ ${who.toUpperCase()} IS PICKING (${left}s)`;
      g.font = `900 ${needsMyCall ? 15 : 14}px system-ui, sans-serif`;
      const bw = Math.min(realW - 28, Math.max(276, g.measureText(bannerTxt).width + 36));
      g.fillStyle = s.phase === 'done' ? 'rgba(120,53,15,.95)' : needsMyCall ? 'rgba(20,83,45,.94)' : 'rgba(30,41,59,.94)';
      rrect(g, cx - bw / 2, turnY - 19, bw, 38, 19); g.fill();
      g.strokeStyle = s.phase === 'done' ? '#fde047' : needsMyCall ? '#4ade80' : 'rgba(248,113,113,.8)'; g.lineWidth = 2; g.stroke();
      // Countdown timer bar inside bottom edge of pill
      if (s.phase === 'call') {
        g.save();
        rrect(g, cx - bw / 2 + 12, turnY + 13, (bw - 24) * leftFrac, 3, 1.5);
        g.fillStyle = needsMyCall ? '#4ade80' : '#f87171';
        g.fill();
        g.restore();
      }
      g.fillStyle = s.phase === 'done' ? '#fef08a' : needsMyCall ? '#dcfce7' : '#fee2e2';
      g.fillText(bannerTxt, cx, turnY - 1);

      // Gleaming 3D-style Golden Bingo Ball showing the last called number!
      const ballY = 338;
      const ballR = justCalled ? 42 : 36;
      if (s.last) {
        g.save();
        g.fillStyle = justCalled ? 'rgba(255,210,63,.22)' : 'rgba(255,210,63,.1)';
        g.beginPath(); g.arc(cx, ballY, ballR + (justCalled ? 10 : 6), 0, Math.PI * 2); g.fill();
        g.restore();
      }
      const ballGrad = g.createRadialGradient(cx - 11, ballY - 13, 4, cx, ballY, ballR);
      ballGrad.addColorStop(0, '#fffbeb'); ballGrad.addColorStop(0.5, '#fbbf24'); ballGrad.addColorStop(1, '#b45309');
      g.fillStyle = s.last ? ballGrad : 'rgba(255,255,255,.08)';
      g.beginPath(); g.arc(cx, ballY, ballR, 0, Math.PI * 2); g.fill();
      g.strokeStyle = justCalled ? '#ffffff' : 'rgba(253,224,71,.65)'; g.lineWidth = justCalled ? 3 : 2; g.stroke();
      if (s.last) {
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, ballY, ballR * 0.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#0f172a'; g.font = `900 ${justCalled ? 30 : 25}px system-ui, sans-serif`;
        g.fillText(String(s.last.num), cx, ballY + 1);
        const callerName = s.last.seat === 0 ? 'YOU CALLED' : `${String(names[s.last.seat] || `P${s.last.seat + 1}`).toUpperCase()} CALLED`;
        g.fillStyle = '#fde68a'; g.font = '800 11px system-ui, sans-serif';
        g.fillText(callerName, cx, ballY + ballR + 15);
      } else {
        g.fillStyle = '#94a3b8'; g.font = '900 12px system-ui, sans-serif';
        g.fillText('START', cx, ballY + 1);
        g.fillStyle = '#94a3b8'; g.font = '700 11px system-ui, sans-serif';
        g.fillText('TAP ANY NUMBER', cx, ballY + ballR + 15);
      }

      const opponentSeats = s.players.map((_, seat) => seat).filter(seat => !mine.includes(seat));
      const opponentSeat = opponentSeats.includes(s.turn) ? s.turn : opponentSeats[0];
      if (opponentSeat != null) {
        const opponent = s.players[opponentSeat];
        const opponentName = String(names[opponentSeat] || `P${opponentSeat + 1}`).toUpperCase();
        const boardW = cell * 5;
        drawBingoLetters(g, {
          left: cx - boardW / 2,
          y: 424,
          cell,
          lines: Number(opponent.lines || 0),
          label: `${opponentName} · OPPONENT`,
          labelColor: '#fecaca',
          portrait: true,
          accent: '#f97316',
        });
      }
    } else {
      const who = names[s.turn] || `P${s.turn + 1}`;
      g.fillStyle = SEAT_COLORS[s.turn]; g.font = '800 16px system-ui, sans-serif';
      g.fillText(s.phase === 'done' ? 'BINGO!' : (s.phase === 'call' ? (mine.includes(s.turn) ? 'Your call!' : `${who} calling…`) : `${who} called`), cx, 84);
      if (s.last) { g.fillStyle = '#ffd23f'; g.font = '900 56px system-ui, sans-serif'; g.fillText(String(s.last.num), cx, 140); }
    }

    // Sleek 5×5 Bingo Card
    own.forEach((seat, k) => {
      const p = s.players[seat], left = lay.leftFor(k), boardW = cell * 5;
      const seatIsActive = s.turn === seat && s.phase === 'call';
      // Card outer shadow + frame
      g.fillStyle = 'rgba(0,0,0,.48)'; rrect(g, left - 8, top - 4, boardW + 20, boardW + 20, 22); g.fill();
      g.fillStyle = '#18223d'; rrect(g, left - 10, top - 10, boardW + 20, boardW + 20, 20); g.fill();
      g.strokeStyle = seatIsActive ? '#4ade80' : 'rgba(248,113,113,.65)';
      g.lineWidth = seatIsActive ? 3 : 2; g.stroke();

      const completedLines = LINES.filter(l => l.every(i => s.called.includes(p.card[i])));
      const done = new Set(completedLines.flat());
      // Identify "1 away from completing a line" hot cells on your turn
      const hotCells = new Set();
      if (seatIsActive) {
        LINES.forEach(l => {
          const unmarked = l.filter(i => !p.marks.includes(p.card[i]));
          if (unmarked.length === 1) hotCells.add(unmarked[0]);
        });
      }

      p.card.forEach((num, i) => {
        const x = left + (i % 5) * cell, y = top + Math.floor(i / 5) * cell;
        const hit = p.marks.includes(num), isDone = done.has(i), isLast = s.last?.num === num && justCalled;
        const isHot = !hit && hotCells.has(i);
        // Subtle 3D tile lip
        if (!hit && !isDone) {
          g.fillStyle = '#cbd5e1';
          rrect(g, x + 4, y + 6, cell - 8, cell - 7, 12); g.fill();
        }
        if (isDone) {
          const tg = g.createLinearGradient(x, y, x, y + cell);
          tg.addColorStop(0, '#22c55e'); tg.addColorStop(1, '#15803d');
          g.fillStyle = tg;
        } else if (hit) {
          g.fillStyle = '#26334d';
        } else if (isHot) {
          g.fillStyle = '#fffbeb';
        } else {
          g.fillStyle = '#f8f5ee';
        }
        rrect(g, x + 4, y + 4, cell - 8, cell - 8, 12); g.fill();

        if (isLast) {
          g.save();
          g.strokeStyle = '#fde047'; g.lineWidth = 4;
          g.shadowColor = '#fbbf24'; g.shadowBlur = 12; g.stroke();
          g.restore();
        } else if (isHot) {
          g.strokeStyle = '#f59e0b'; g.lineWidth = 2.4; g.stroke();
        } else if (myTurn && !hit) {
          g.strokeStyle = 'rgba(74,222,128,.45)'; g.lineWidth = 1.5; g.stroke();
        } else if (isDone) {
          g.strokeStyle = 'rgba(187,247,208,.55)'; g.lineWidth = 1.5; g.stroke();
        }

        if (hit && !isDone) {
          g.fillStyle = 'rgba(251, 191, 36, .18)';
          g.beginPath(); g.arc(x + cell / 2, y + cell / 2, cell * 0.34, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#fbbf24'; g.lineWidth = 2.4; g.stroke();
        }
        g.textAlign = 'center';
        g.fillStyle = isDone ? '#ffffff' : hit ? '#fde68a' : '#0f172a';
        g.font = `900 ${Math.round(cell * 0.41)}px system-ui, sans-serif`;
        g.fillText(String(num), x + cell / 2, y + cell / 2 + 1);
        if (isHot) {
          g.fillStyle = '#f59e0b'; g.font = '900 11px system-ui, sans-serif';
          g.fillText('★', x + cell - 14, y + 14);
        }
        if (isLast) {
          g.fillStyle = '#14532d'; g.beginPath(); g.arc(x + cell - 14, y + 14, 10, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#ffffff'; g.font = '900 12px system-ui, sans-serif'; g.fillText('✓', x + cell - 14, y + 14.5);
        }
      });

      // Glowing B-I-N-G-O Letter Tiles underneath!
      drawBingoLetters(g, {
        left,
        y: top + boardW + (lay.isPort ? 26 : 10),
        cell,
        lines: p.lines,
        label: seatIsActive ? 'YOU · YOUR TURN' : 'YOU',
        labelColor: seatIsActive ? '#86efac' : '#cbd5e1',
        portrait: lay.isPort,
      });
    });

    // Called numbers history as mini number chips cleanly below BINGO letters
    const calledY = lay.isPort ? top + cell * 5 + 94 : 214;
    g.textAlign = 'center'; g.fillStyle = '#94a3b8'; g.font = `800 ${lay.isPort ? 12 : 11}px system-ui, sans-serif`;
    g.fillText(`CALLED (${s.called.length} / 25)`, cx, calledY);
    if (s.called.length) {
      const chipSize = lay.isPort ? 30 : 24;
      const chipGap = 5;
      const perRow = lay.isPort ? 11 : 10;
      for (let r = 0; r * perRow < s.called.length; r++) {
        const slice = s.called.slice(r * perRow, (r + 1) * perRow);
        const rowW = slice.length * chipSize + (slice.length - 1) * chipGap;
        const startX = cx - rowW / 2;
        const ry = calledY + 14 + r * (chipSize + 5);
        slice.forEach((n, idx) => {
          const isRecent = s.last?.num === n;
          const x = startX + idx * (chipSize + chipGap);
          g.fillStyle = isRecent ? '#fbbf24' : 'rgba(255,255,255,.09)';
          rrect(g, x, ry, chipSize, chipSize, 8); g.fill();
          g.strokeStyle = isRecent ? '#fef08a' : 'rgba(255,255,255,.14)';
          g.lineWidth = isRecent ? 1.8 : 1; g.stroke();
          g.fillStyle = isRecent ? '#1e1030' : '#e2e8f0';
          g.font = `900 ${lay.isPort ? 12.5 : 11}px system-ui, sans-serif`;
          g.fillText(String(n), x + chipSize / 2, ry + chipSize / 2 + 0.5);
        });
      }
    }

    // Floating Line / BINGO CP Coin callout
    const age = s.t - (s.popAt ?? -999);
    if (age >= 0 && age < 52 && s.popTxt) {
      g.globalAlpha = 1 - age / 52;
      g.font = '900 21px system-ui, sans-serif';
      g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineWidth = 5; g.fillStyle = s.popCol;
      const py = (lay.isPort ? 396 : 160) - age * 0.55;
      g.strokeText(s.popTxt, cx, py); g.fillText(s.popTxt, cx, py);
    }

    g.restore();
    this.hud(g, s, names, mine);
  },
};
