/**
 * 3D Dominoes: Classic Double-Six Dominoes for 2–4 players in 3 modes:
 *  - draw:  Classic Draw Dominoes — draw from the 3D boneyard if you can't match either end.
 *  - block: Strategic Block Dominoes — no boneyard draws; pass if stuck, lowest pips wins a blocked board.
 *  - all5:  All Fives (Muggins) — score instant bonus points whenever open ends sum to a multiple of 5!
 *
 * Tiles are represented as "a-b" strings (0 <= a <= b <= 6).
 * Chain entries are { a, b, id } oriented from left end (chain[0].a) to right end (chain[last].b).
 */
import { best, seatsOf, shuffle, strip, turnLine, who } from '../lib.js?v=20261120-0817';

export const MODES = ['draw', 'block', 'all5'];
const TARGET_SCORE = { draw: 50, block: 50, all5: 60 };
const SEAT_COLS = ['#e64545', '#2e86de', '#f5b027', '#27ae60'];

export function fullSet() {
  const out = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) out.push(`${a}-${b}`);
  }
  return out;
}
export const tileVals = (id) => id.split('-').map(Number);
export const tilePips = (id) => { const [a, b] = tileVals(id); return a + b; };
export const handPips = (hand) => hand.reduce((sum, id) => sum + tilePips(id), 0);
const isDouble = (a, b) => a === b;
const sortTiles = (hand) => hand.slice().sort((x, y) => tilePips(y) - tilePips(x) || x.localeCompare(y));

/** Compute All-Fives open-end sum: doubles on an end count BOTH halves (classic Muggins rule!). */
export function openEndsSum(chain) {
  if (!chain.length) return 0;
  if (chain.length === 1) return chain[0].a + chain[0].b;
  const first = chain[0];
  const last = chain[chain.length - 1];
  const leftVal = isDouble(first.a, first.b) ? first.a * 2 : first.a;
  const rightVal = isDouble(last.a, last.b) ? last.b * 2 : last.b;
  return leftVal + rightVal;
}

function dealRound(s, rng) {
  const deck = shuffle(fullSet(), rng);
  const perPlayer = 7;
  s.hands = seatsOf(s.n).map(() => deck.splice(0, perPlayer));
  s.boneyard = deck;
  s.chain = [];
  s.leftEnd = null;
  s.rightEnd = null;
  s.passes = 0;
  s.lastPlay = null;
  s.lastBonus = null;
  s.between = false;
  s.summary = null;

  // Classic Dominoes rule: whoever holds the highest double (6-6 down to 0-0), or heaviest tile, starts!
  let starter = (s.round - 1) % s.n;
  if (s.round === 1) {
    let bestScore = -1;
    seatsOf(s.n).forEach((seat) => {
      for (const id of s.hands[seat]) {
        const [a, b] = tileVals(id);
        const rank = a === b ? 100 + a * 2 : a + b;
        if (rank > bestScore) { bestScore = rank; starter = seat; }
      }
    });
  }
  s.p = starter;
}

function canFit(tileId, endVal) {
  const [a, b] = tileVals(tileId);
  return a === endVal || b === endVal;
}

function placeOnChain(s, tileId, side) {
  const [a, b] = tileVals(tileId);
  if (!s.chain.length) {
    s.chain.push({ a, b, id: tileId });
    s.leftEnd = a;
    s.rightEnd = b;
    return 'center';
  }
  if (side === 'L') {
    const need = s.leftEnd;
    const oriented = b === need ? { a, b, id: tileId } : { a: b, b: a, id: tileId };
    s.chain.unshift(oriented);
    s.leftEnd = oriented.a;
    return 'L';
  }
  const need = s.rightEnd;
  const oriented = a === need ? { a, b, id: tileId } : { a: b, b: a, id: tileId };
  s.chain.push(oriented);
  s.rightEnd = oriented.b;
  return 'R';
}

function finishRound(s, winnerSeat, reason) {
  const oppPips = seatsOf(s.n).reduce((sum, p) => (p === winnerSeat ? sum : sum + handPips(s.hands[p])), 0);
  const myPips = handPips(s.hands[winnerSeat]);
  let gained = reason === 'blocked' ? Math.max(0, oppPips - myPips) : oppPips;
  if (s.style === 'all5') gained = Math.round(gained / 5) * 5;
  if (gained === 0 && reason === 'domino') gained = 5;
  s.scores[winnerSeat] += gained;
  s.summary = { winner: winnerSeat, gained, reason, pips: seatsOf(s.n).map(p => handPips(s.hands[p])) };
  if (s.scores[winnerSeat] >= s.target || s.round >= 5) {
    s.done = true;
  } else {
    s.between = true;
  }
}

export default {
  init({ n, rng, opts }) {
    const style = MODES.includes(opts?.style) ? opts.style : 'draw';
    const s = {
      n,
      style,
      target: TARGET_SCORE[style] || 50,
      round: 1,
      scores: seatsOf(n).map(() => 0),
      done: false,
      between: false,
      summary: null,
      seq: 0,
    };
    dealRound(s, rng);
    return s;
  },
  active: (s) => (s.done ? [] : s.between ? [0] : [s.p]),
  moves(s, seat) {
    if (s.done) return [];
    if (s.between) return [{ next: 1 }];
    const hand = s.hands[seat] || [];
    const list = [];
    if (!s.chain.length) {
      hand.forEach((tile) => list.push({ tile, side: 'R' }));
      return list;
    }
    const sameEnds = s.leftEnd === s.rightEnd;
    hand.forEach((tile) => {
      const fitsL = canFit(tile, s.leftEnd);
      const fitsR = canFit(tile, s.rightEnd);
      if (fitsL && fitsR) {
        if (sameEnds) {
          list.push({ tile, side: 'R' });
        } else {
          list.push({ tile, side: 'L' });
          list.push({ tile, side: 'R' });
        }
      } else if (fitsL) {
        list.push({ tile, side: 'L' });
      } else if (fitsR) {
        list.push({ tile, side: 'R' });
      }
    });
    if (!list.length) {
      if (s.style !== 'block' && s.boneyard.length > 0) {
        list.push({ draw: 1 });
      } else {
        list.push({ pass: 1 });
      }
    }
    return list;
  },
  apply(s, seat, m, rng) {
    s.seq = (s.seq || 0) + 1;
    if (m.next) {
      s.round += 1;
      dealRound(s, rng);
      return [{ k: 'deal', seat }];
    }
    if (m.draw) {
      if (s.boneyard.length > 0) {
        const picked = s.boneyard.pop();
        s.hands[seat].push(picked);
        s.lastPlay = { kind: 'draw', seat, seq: s.seq };
        s.lastBonus = null;
        return [{ k: 'draw', seat }];
      }
      // Fallback if boneyard unexpectedly empty
      s.passes += 1;
      s.p = (seat + 1) % s.n;
      return [{ k: 'pass', seat }];
    }
    if (m.pass) {
      s.passes += 1;
      s.lastPlay = { kind: 'pass', seat, seq: s.seq };
      s.lastBonus = null;
      s.p = (seat + 1) % s.n;
      if (s.passes >= s.n) {
        // Blocked board: lowest pip total wins!
        const minPips = Math.min(...seatsOf(s.n).map(p => handPips(s.hands[p])));
        const contenders = seatsOf(s.n).filter(p => handPips(s.hands[p]) === minPips);
        const winner = contenders[0];
        finishRound(s, winner, 'blocked');
        return [{ k: 'pass', seat }, { k: 'capture', seat: winner }];
      }
      return [{ k: 'pass', seat }];
    }

    // Play the tile onto the 3D domino chain!
    s.hands[seat] = s.hands[seat].filter(id => id !== m.tile);
    const placedSide = placeOnChain(s, m.tile, m.side);
    s.passes = 0;
    s.lastPlay = { kind: 'place', seat, tile: m.tile, side: placedSide, seq: s.seq };
    s.lastBonus = null;

    const events = [{ k: 'place', seat }];
    // All-Fives live scoring bonus!
    if (s.style === 'all5') {
      const endSum = openEndsSum(s.chain);
      if (endSum > 0 && endSum % 5 === 0) {
        s.scores[seat] += endSum;
        s.lastBonus = { seat, pts: endSum, seq: s.seq };
        events.push({ k: 'point', seat });
        if (s.scores[seat] >= s.target) {
          s.summary = { winner: seat, gained: endSum, reason: 'all5', pips: seatsOf(s.n).map(p => handPips(s.hands[p])) };
          s.done = true;
          return events;
        }
      }
    }

    if (!s.hands[seat].length) {
      events.push({ k: 'capture', seat });
      finishRound(s, seat, 'domino');
      return events;
    }

    s.p = (seat + 1) % s.n;
    return events;
  },
  result(s) {
    if (!s.done) return null;
    const top = Math.max(...s.scores);
    const winners = seatsOf(s.n).filter(p => s.scores[p] === top);
    const modeName = s.style === 'block' ? 'Block' : s.style === 'all5' ? 'All Fives' : 'Draw';
    return {
      scores: s.scores.slice(),
      winners,
      note: `${modeName} Dominoes · Target ${s.target} pts`,
    };
  },
  view: (s, seat) => ({
    n: s.n,
    style: s.style,
    target: s.target,
    round: s.round,
    scores: s.scores.slice(),
    p: s.p,
    chain: s.chain.map(t => ({ ...t })),
    leftEnd: s.leftEnd,
    rightEnd: s.rightEnd,
    boneyard: s.boneyard.length,
    counts: s.hands.map(h => h.length),
    hand: seat >= 0 ? sortTiles(s.hands[seat]) : [],
    lastPlay: s.lastPlay,
    lastBonus: s.lastBonus,
    between: s.between,
    summary: s.summary,
    done: s.done,
    seq: s.seq,
  }),
  bot(s, seat, rng, moves, level = 'normal') {
    if (moves[0]?.next || moves[0]?.draw || moves[0]?.pass) return moves[0];
    if (level === 'easy' && rng() < 0.45) return moves[Math.floor(rng() * moves.length)];
    const hand = s.hands[seat] || [];
    const freq = [0, 0, 0, 0, 0, 0, 0];
    hand.forEach((id) => { const [a, b] = tileVals(id); freq[a]++; if (a !== b) freq[b]++; });

    return best(moves, (m) => {
      const [a, b] = tileVals(m.tile);
      let sc = (a + b) * 1.4 + (a === b ? 7 : 0); // Shed heavy tiles & doubles early!
      // Favor leaving numbers we hold more of in hand
      const exposed = !s.chain.length ? a : (m.side === 'L' ? (b === s.leftEnd ? a : b) : (a === s.rightEnd ? b : a));
      sc += freq[exposed] * (level === 'hard' ? 4.5 : 2.2);
      // In All Fives mode, strongly hunt multiples of 5!
      if (s.style === 'all5') {
        const sim = s.chain.map(x => ({ ...x }));
        const simS = { chain: sim, leftEnd: s.leftEnd, rightEnd: s.rightEnd };
        placeOnChain(simS, m.tile, m.side);
        const sum = openEndsSum(simS.chain);
        if (sum > 0 && sum % 5 === 0) sc += sum * (level === 'hard' ? 4.5 : 2.5);
      }
      return sc;
    }, rng);
  },
  ui(v, ctx) {
    const mine = ctx.active.includes(ctx.me);
    const modeTag = v.style === 'block' ? 'Block' : v.style === 'all5' ? 'All Fives' : 'Draw';
    const players = strip(ctx, SEAT_COLS, p => `🁣 ${v.counts[p]} · ${v.scores[p]} pts`);

    if (v.between && v.summary) {
      const reasonTxt = v.summary.reason === 'blocked' ? 'Board blocked — lowest pips wins!' : 'DOMINO! Hand cleared!';
      return {
        title: `${who(ctx, v.summary.winner)} won Round ${v.round} (+${v.summary.gained} pts)`,
        lead: `${reasonTxt} First to ${v.target} pts wins.`,
        players,
        buttons: mine ? [{ label: `▶ Start Round ${v.round + 1}`, i: 0, primary: true }] : [],
        compact: true,
      };
    }

    const endsTxt = v.chain.length
      ? `Open ends: ${v.leftEnd} & ${v.rightEnd}${v.style === 'all5' ? ` (Sum ${openEndsSum(v.chain)})` : ''}`
      : 'First tile — play any domino!';
    const boneyardTxt = v.style !== 'block' ? ` · Boneyard: ${v.boneyard}` : '';
    const bonusTxt = v.lastBonus ? `✨ +${v.lastBonus.pts} Five Bonus! · ` : '';

    const drawIdx = ctx.legal.findIndex(m => m.draw);
    const passIdx = ctx.legal.findIndex(m => m.pass);
    const buttons = [];
    if (drawIdx >= 0) buttons.push({ label: `🁣 Draw from Boneyard (${v.boneyard})`, i: drawIdx, primary: true, wide: true });
    if (passIdx >= 0) buttons.push({ label: '⏭️ Pass Turn', i: passIdx, primary: true, wide: true });

    return {
      title: turnLine(ctx, v.chain.length ? `match ${v.leftEnd} or ${v.rightEnd}` : 'play any domino'),
      lead: `${bonusTxt}R${v.round} · ${modeTag} (${v.target} pts) · ${endsTxt}${boneyardTxt}`,
      players,
      dominoHand: {
        tiles: v.hand,
        legal: ctx.legal,
        leftEnd: v.leftEnd,
        rightEnd: v.rightEnd,
        mine,
      },
      buttons,
      compact: true,
      hiddenOnWait: !mine && !ctx.pass,
    };
  },
};
