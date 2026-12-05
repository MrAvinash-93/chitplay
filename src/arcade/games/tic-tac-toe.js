/** Tic-Tac-Toe (noughts and crosses): three in a line on a 3×3 grid. */
import { best, strip } from '../lib.js?v=20261120-0817';

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const SQUARES = ['Top left', 'Top middle', 'Top right', 'Middle left', 'Centre', 'Middle right', 'Bottom left', 'Bottom middle', 'Bottom right'];
const winner = (b) => LINES.find(([x, y, z]) => b[x] >= 0 && b[x] === b[y] && b[y] === b[z]) || null;
const free = (b) => b.map((v, i) => (v < 0 ? i : -1)).filter(i => i >= 0);

function minimax(b, p, me) {
  const w = winner(b);
  if (w) return b[w[0]] === me ? 10 : -10;
  const open = free(b);
  if (!open.length) return 0;
  const vals = open.map((c) => { const x = b.slice(); x[c] = p; return minimax(x, 1 - p, me); });
  return (p === me ? Math.max(...vals) : Math.min(...vals)) * 0.9;
}

export default {
  init: () => ({ b: Array(9).fill(-1), p: 0, line: null, done: false }),
  active: (s) => (s.done ? [] : [s.p]),
  moves: (s) => free(s.b).map(c => ({ c })),
  apply(s, seat, m) {
    s.b[m.c] = seat;
    s.line = winner(s.b);
    s.done = !!s.line || !free(s.b).length;
    s.p = 1 - seat;
    return [{ k: 'place', seat }, ...(s.line ? [{ k: 'line', seat }] : [])];
  },
  result(s) {
    if (!s.done) return null;
    if (!s.line) return { scores: [0, 0], winners: [], note: 'A draw: nobody made a line.' };
    const w = s.b[s.line[0]];
    return { scores: w === 0 ? [1, 0] : [0, 1], winners: [w] };
  },
  bot(s, seat, rng, moves) {
    if (rng() < 0.18) return moves[Math.floor(rng() * moves.length)];
    return best(moves, (m) => { const x = s.b.slice(); x[m.c] = seat; return minimax(x, 1 - seat, seat); }, rng);
  },
  ui(v, ctx) {
    const placed = v.b.filter(x => x >= 0).length;
    const mine = ctx.active.includes(ctx.me) && !v.done;
    const activeSeat = ctx.active[0];
    const activeName = ctx.names?.[activeSeat] || `Player ${activeSeat + 1}`;
    let lead = placed ? `Move ${Math.min(placed + 1, 9)}/9 · 3 in a line wins` : '✕ goes first · Centre is strong.';
    if (mine && ctx.level !== 'hard') {
      const canWin = (p) => free(v.b).find((c) => { const x = v.b.slice(); x[c] = p; return !!winner(x); });
      const winSq = canWin(ctx.me);
      const blockSq = winSq == null ? canWin(1 - ctx.me) : null;
      if (winSq != null) lead = `🎯 ${SQUARES[winSq]} makes three!`;
      else if (blockSq != null) lead = `⚠️ Block ${SQUARES[blockSq]}!`;
    } else if (!mine && !v.done) {
      lead = `Waiting for ${activeName} to choose a square`;
    }
    return {
      title: mine ? '🟢 YOUR TURN — TAP A SQUARE' : `⏳ ${activeName}’s TURN`,
      lead,
      players: strip(ctx, ['#d32f2f', '#2e7dd1'], p => (p ? '◯' : '✕')),
      hiddenOnWait: false,
      compact: true,
      buttons: mine ? ctx.legal.map((m, i) => ({ label: `${SQUARES[m.c]} square`, i })) : [],
    };
  },
};
