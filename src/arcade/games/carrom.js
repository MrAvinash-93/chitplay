/**
 * Carrom for two, with a little physics. Seat 0 plays the white coins, seat 1 the black. Put a coin
 * of yours in a pocket and you shoot again. The queen must be "covered": sink one of your own coins
 * on the same or the next shot, or she returns to the centre. Sinking the striker is a foul: one of
 * your pocketed coins comes back and your turn ends. Sink all your coins, once the queen is covered,
 * to win: you score 1 for each coin the other player has left, plus 3 for holding the queen.
 *
 * Coordinates: the board is -1…1 on both axes. Seat 0 shoots from the near baseline (y = +0.72)
 * towards -y; seat 1 from the far one. The physics is in plain JS so the host alone decides.
 */
import { best, turnLine, strip, who } from '../lib.js?v=20261120-0817';

export const WALL = 1;
export const R = 0.052;           // a coin's radius
export const STRIKER_R = 0.066;
export const POCKET_R = 0.098;
export const BASE_Y = 0.72;
export const BASE_X = 0.62;       // how far along the baseline the striker may sit
export const POCKETS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => [x * (WALL - 0.045), y * (WALL - 0.045)]);
const MAX_SPEED = 3.6;
const FRICTION = 0.76;            // loss of speed per second, in units/s²
const WALL_BOUNCE = 0.74;
const COIN_BOUNCE = 0.94;
const DT = 1 / 120;
const SAMPLE = 6;                 // keep every 6th step (20 frames a second) for the animation

function rack() {
  const coins = [{ id: 'q', x: 0, y: 0 }];
  const gap = R * 2.04;
  const ids = { w: 0, b: 0 };
  // an inner ring of six, then an outer ring of twelve, alternating colours
  const put = (color, x, y) => { ids[color] += 1; coins.push({ id: `${color}${ids[color]}`, x, y }); };
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; put(i % 2 ? 'b' : 'w', Math.cos(a) * gap, Math.sin(a) * gap); }
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2; put(i % 2 ? 'w' : 'b', Math.cos(a) * gap * 2, Math.sin(a) * gap * 2); }
  return coins;
}
const colorOf = (id) => id[0];
const mineColor = (seat) => (seat === 0 ? 'w' : 'b');
const baseY = (seat) => (seat === 0 ? BASE_Y : -BASE_Y);

/** Play one shot out. Returns where everything ended, what sank, and frames to animate. */
export function simulate(coins, seat, shot) {
  const bodies = coins.map(c => ({ ...c, vx: 0, vy: 0, r: R, sunk: false }));
  const speed = shot.p * MAX_SPEED;
  const striker = { id: 'S', x: shot.x, y: baseY(seat), vx: Math.cos(shot.a) * speed, vy: Math.sin(shot.a) * speed, r: STRIKER_R, sunk: false };
  bodies.push(striker);
  const frames = [];
  const sunk = [];
  // the knocks worth hearing: [frame, how hard 0…1], so the replay can clack at the right moment
  const hits = [];
  let touched = false;
  const limit = 120 * 14;
  for (let n = 0; n < limit; n++) {
    let moving = false;
    for (const b of bodies) {
      if (b.sunk) continue;
      const v = Math.hypot(b.vx, b.vy);
      if (v > 0) {
        const nv = Math.max(0, v - FRICTION * DT);
        const k = v ? nv / v : 0;
        b.vx *= k; b.vy *= k;
        b.x += b.vx * DT; b.y += b.vy * DT;
        if (nv > 0) moving = true;
      }
      if (Math.abs(b.x) > WALL - b.r) { b.x = Math.sign(b.x) * (WALL - b.r); b.vx *= -WALL_BOUNCE; }
      if (Math.abs(b.y) > WALL - b.r) { b.y = Math.sign(b.y) * (WALL - b.r); b.vy *= -WALL_BOUNCE; }
      for (const [px, py] of POCKETS) {
        if (Math.hypot(b.x - px, b.y - py) < POCKET_R) { b.sunk = true; b.vx = 0; b.vy = 0; sunk.push(b.id); break; }
      }
    }
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (a.sunk) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.sunk) continue;
        const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        const massA = a.id === 'S' ? 1.6 : 1, massB = b.id === 'S' ? 1.6 : 1;
        const overlap = (min - d) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;
        const imp = (1 + COIN_BOUNCE) * rel / (1 / massA + 1 / massB);
        a.vx -= (imp / massA) * nx; a.vy -= (imp / massA) * ny;
        b.vx += (imp / massB) * nx; b.vy += (imp / massB) * ny;
        if (a.id === 'S' || b.id === 'S') touched = true;
        if (rel > 0.25 && hits.length < 60 && hits[hits.length - 1]?.[0] !== frames.length) hits.push([frames.length, Math.round(Math.min(1, rel / 3) * 100) / 100]);
        moving = true;
      }
    }
    if (n % SAMPLE === 0) frames.push(bodies.map(b => (b.sunk ? null : [Math.round(b.x * 1000), Math.round(b.y * 1000)])));
    if (!moving) break;
  }
  frames.push(bodies.map(b => (b.sunk ? null : [Math.round(b.x * 1000), Math.round(b.y * 1000)])));
  const left = bodies.filter(b => !b.sunk && b.id !== 'S').map(({ id, x, y }) => ({ id, x, y }));
  return { left, sunk, frames, ids: bodies.map(b => b.id), touched, hits };
}

/** A free spot near the centre for a coin that comes back. */
function freeSpot(coins, rng) {
  for (let i = 0; i < 80; i++) {
    const a = rng() * Math.PI * 2, d = i * 0.012;
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    if (coins.every(c => Math.hypot(c.x - x, c.y - y) > R * 2.1)) return { x, y };
  }
  return { x: 0, y: 0 };
}
const count = (coins, color) => coins.filter(c => colorOf(c.id) === color).length;
const finishable = (coins) => !coins.some(c => c.id === 'q');

/**
 * Lucky Shot (the app's daily bonus): a few coins lie near the pockets, set out the same way for
 * everyone on the same day (seed). Three shots; every coin in is worth ChitPlay coins.
 */
export const LUCKY = { w: 10, b: 5, q: 25, shots: 3 };
function luckyRack(seed) {
  let n = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const rnd = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  const coins = [];
  const ids = ['q', 'w1', 'w2', 'w3', 'b1', 'b2', 'b3'];
  for (const id of ids) {
    for (let tries = 0; tries < 200; tries++) {
      // near a pocket (the far two more often), never on or behind the striker's line
      const [px, py] = POCKETS[rnd() < 0.7 ? Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 2)];
      const d = 0.16 + rnd() * 0.34, a = rnd() * Math.PI * 2;
      const x = px + Math.cos(a) * d, y = py + Math.sin(a) * d;
      if (Math.abs(x) > WALL - R * 1.5 || Math.abs(y) > WALL - R * 1.5 || y > BASE_Y - 0.14) continue;
      if (POCKETS.some(([qx, qy]) => Math.hypot(x - qx, y - qy) < POCKET_R + R * 1.6)) continue;
      if (coins.some(c => Math.hypot(c.x - x, c.y - y) < R * 2.6)) continue;
      coins.push({ id, x, y });
      break;
    }
  }
  return coins;
}
function luckyShot(s, seat, r) {
  const got = r.sunk.filter(id => id !== 'S');
  const gained = got.reduce((t, id) => t + (id === 'q' ? LUCKY.q : LUCKY[colorOf(id)]), 0);
  s.reward = (s.reward || 0) + gained;
  s.note = r.sunk.includes('S') ? (gained ? `+${gained} · the striker went in` : 'The striker went in') : gained ? `+${gained}` : 'No coin that time';
  const events = [{ k: 'shot', seat }];
  if (got.includes('q')) events.push({ k: 'capture', seat });
  if (s.turns >= LUCKY.shots || !s.coins.length) {
    s.won = seat;
    s.scoreOut = [s.reward, 0];
  }
  return events;
}

/** Freestyle's points: what each coin is worth, and what a foul costs. */
export const FREE = { w: 20, b: 10, q: 50, foul: 10 };
/**
 * A Freestyle shot: every coin in scores for the shooter (white 20, black 10). The queen scores 50 once
 * covered, by any coin on the same shot or the next; uncovered she goes back. Sinking the striker costs
 * 10 and ends the turn. A coin in shoots again. When the coins are gone (or after 80 shots), most points wins.
 */
function freestyle(s, seat, r, rng) {
  const events = [{ k: 'shot', seat }];
  if (!Array.isArray(s.points)) s.points = [0, 0];
  const putBack = (id) => { const at = freeSpot(s.coins, rng); s.coins.push({ id, ...at }); };
  const coins = r.sunk.filter(id => id !== 'S' && id !== 'q');
  const foul = r.sunk.includes('S');
  const gotQueen = r.sunk.includes('q');
  let gained = coins.reduce((t, id) => t + FREE[colorOf(id)], 0);
  s.note = '';
  if (gotQueen && !foul) {
    // covered on the same shot, or nothing left on the board to cover her with: hers at once
    if (coins.length || !s.coins.length) { gained += FREE.q; s.queen = seat; s.note = `Queen covered! +${FREE.q}`; events.push({ k: 'capture', seat }); }
    else { s.cover = seat; s.note = 'Queen in: pocket any coin next shot to keep her (+50).'; }
  } else if (gotQueen) putBack('q');
  else if (s.cover === seat) {
    if (coins.length && !foul) { gained += FREE.q; s.queen = seat; s.note = `Queen covered! +${FREE.q}`; events.push({ k: 'capture', seat }); }
    else { putBack('q'); s.note = 'Not covered: the queen goes back.'; }
    s.cover = -1;
  }
  if (foul) {
    gained -= FREE.foul;
    s.note = `Foul: the striker went in. −${FREE.foul}`;
    events.push({ k: 'foul', seat });
    if (s.cover === seat) { putBack('q'); s.cover = -1; }
  }
  s.points[seat] = Math.max(0, s.points[seat] + gained);
  if (gained > 0 && !s.note) s.note = `+${gained}`;
  const over = (!s.coins.length && s.cover < 0) || s.turns >= 80;
  if (over) {
    s.won = s.points[0] === s.points[1] ? seat : s.points[0] > s.points[1] ? 0 : 1;
    s.scoreOut = s.points.slice();
    return events;
  }
  if (!((coins.length || (gotQueen && !foul)) && !foul)) s.p = 1 - seat;
  return events;
}

export default {
  // skill: the computer's level (easy, normal, hard), from the game's settings
  init: ({ opts } = {}) => ({ coins: opts?.style === 'lucky' ? luckyRack(Number(opts?.seed) || 1) : rack(), p: 0, queen: -1, cover: -1, won: -1, shot: 0, frames: null, ids: null, note: '', scoreOut: null, turns: 0, skill: ['easy', 'normal', 'hard'].includes(opts?.level) ? opts.level : 'normal',
    // Freestyle (as in Carrom Pool): any coin counts, white 20, black 10, the queen 50 once covered
    // Lucky Shot: the app's daily bonus (see LUCKY)
    style: ['free', 'lucky'].includes(opts?.style) ? opts.style : 'classic', points: [0, 0], reward: 0 }),
  active: (s) => (s.won >= 0 ? [] : [s.p]),
  moves: () => [{ aim: 1 }],
  // the shot is free-form: tidied up and kept within the rules here
  check(s, seat, m) {
    const x = Number(m?.x), a = Number(m?.a), p = Number(m?.p);
    if (![x, a, p].every(Number.isFinite)) return null;
    return { x: Math.max(-BASE_X, Math.min(BASE_X, x)), a, p: Math.max(0.1, Math.min(1, p)) };
  },
  apply(s, seat, m, rng) {
    const r = simulate(s.coins, seat, m);
    s.coins = r.left;
    s.shot += 1;
    s.turns += 1;
    s.frames = r.frames;
    s.ids = r.ids;
    s.hits = r.hits;
    if (s.style === 'free') return freestyle(s, seat, r, rng);
    if (s.style === 'lucky') return luckyShot(s, seat, r);
    const mine = mineColor(seat), foe = seat === 0 ? 'b' : 'w';
    const gotMine = r.sunk.filter(id => colorOf(id) === mine).length;
    const gotQueen = r.sunk.includes('q');
    const foul = r.sunk.includes('S');
    const events = [{ k: 'shot', seat }];
    s.note = '';
    const putBack = (id) => { const at = freeSpot(s.coins, rng); s.coins.push({ id, ...at }); };
    // the queen: covered now, or waiting one more shot
    if (gotQueen && !foul) {
      if (gotMine) { s.queen = seat; s.note = 'Queen pocketed and covered!'; events.push({ k: 'capture', seat }); }
      else { s.cover = seat; s.note = 'Queen pocketed: cover her on your next shot.'; }
    } else if (gotQueen) putBack('q');
    else if (s.cover === seat) {
      if (gotMine && !foul) { s.queen = seat; s.note = 'Queen covered!'; events.push({ k: 'capture', seat }); }
      else { putBack('q'); s.note = 'Not covered: the queen goes back.'; }
      s.cover = -1;
    }
    let again = (gotMine > 0 || (gotQueen && !foul)) && !foul;
    if (foul) {
      s.note = 'Foul: the striker went in. One of your coins comes back.';
      events.push({ k: 'foul', seat });
      if (count(s.coins, mine) < 9) {
        const ids = new Set(s.coins.map(c => c.id));
        for (let i = 1; i <= 9; i++) if (!ids.has(`${mine}${i}`)) { putBack(`${mine}${i}`); break; }
      }
      if (s.cover === seat) { putBack('q'); s.cover = -1; }
    }
    // the last coin can't be sunk before the queen is dealt with: it comes back
    [mine, foe].forEach((color) => {
      if (!count(s.coins, color) && !finishable(s.coins)) {
        for (let i = 1; i <= 9; i++) { if (!s.coins.some(c => c.id === `${color}${i}`)) { putBack(`${color}${i}`); break; } }
        s.note = 'The queen must go before the last coin: it comes back.';
      }
    });
    // a long game: after 80 shots the player with fewer coins left takes it
    const myLeft = count(s.coins, mine), foeLeft = count(s.coins, foe);
    const over = (myLeft === 0 || foeLeft === 0) && s.cover < 0 && finishable(s.coins);
    if (over || s.turns >= 80) {
      const zero = myLeft === 0 ? seat : foeLeft === 0 ? 1 - seat : (myLeft < foeLeft ? seat : foeLeft < myLeft ? 1 - seat : seat);
      s.won = zero;
      const rest = count(s.coins, zero === 0 ? 'b' : 'w');
      s.scoreOut = zero === 0 ? [rest + (s.queen === 0 ? 3 : 0), 0] : [0, rest + (s.queen === 1 ? 3 : 0)];
      return events;
    }
    if (!again) s.p = 1 - seat;
    return events;
  },
  result: (s) => (s.won < 0 ? null : { scores: s.scoreOut, winners: [s.won], note: s.style === 'lucky' ? `Lucky Shot: +${s.reward || 0} coins. Come back tomorrow for another.` : s.style === 'free' ? `Freestyle: white ${FREE.w}, black ${FREE.b}, the queen ${FREE.q}. Most points wins.` : 'One point for each coin the loser has left, three for the queen.' }),
  // takes the shot a simple ghost-coin aim thinks is best, with a human-sized wobble
  bot(s, seat, rng) {
    const color = mineColor(seat);
    const free = s.style === 'free';
    // Freestyle: every coin is a target (white first: it is worth more)
    const targets = s.coins.filter(c => free || colorOf(c.id) === color || (c.id === 'q' && s.queen < 0));
    const options = [];
    const sy = baseY(seat);
    for (const c of targets) {
      for (const [px, py] of POCKETS) {
        const dx = px - c.x, dy = py - c.y, d = Math.hypot(dx, dy);
        // the "ghost": where the striker must be at the moment it hits, to send the coin to the pocket
        const gx = c.x - (dx / d) * (R + STRIKER_R), gy = c.y - (dy / d) * (R + STRIKER_R);
        for (let k = -3; k <= 3; k++) {
          const sx = (k / 3) * BASE_X;
          const toGhost = Math.hypot(gx - sx, gy - sy);
          const cos = ((gx - sx) * dx + (gy - sy) * dy) / (toGhost * d);
          if (cos < 0.35) continue;
          options.push({ x: sx, a: Math.atan2(gy - sy, gx - sx), p: Math.min(1, 0.42 + (toGhost + d) * 0.22), value: cos * 2 - d * 0.4 + (c.id === 'q' ? 0.35 : 0) });
        }
      }
    }
    const blast = { x: (rng() - 0.5) * BASE_X, a: seat === 0 ? -Math.PI / 2 : Math.PI / 2, p: 0.85 };
    if (!options.length) return blast;
    /*
     * Then it plays the most promising shots out in its head (the same physics as the real shot) and
     * keeps the one that does best: its own coins in, the queen taken when it can be covered, no foul,
     * none of the other player's coins in. Thirty shots: quick enough on a phone (a few ms each).
     */
    const foe = color === 'w' ? 'b' : 'w';
    const tryShots = options.sort((p, q) => q.value - p.value).slice(0, 24);
    for (const o of tryShots.slice(0, 3)) for (let j = 0; j < 2; j++) tryShots.push({ x: o.x, a: o.a + (rng() - 0.5) * 0.05, p: Math.min(1, Math.max(0.2, o.p + (rng() - 0.5) * 0.2)), value: o.value });
    tryShots.push(blast);
    const mineLeft = count(s.coins, color);
    const score = (shot) => {
      const r = simulate(s.coins, seat, shot);
      if (free) {
        const got = r.sunk.filter(id => id !== 'S' && id !== 'q');
        const foulF = r.sunk.includes('S');
        let fv = got.reduce((t, id) => t + FREE[colorOf(id)], 0) / 10 - (foulF ? 3 : 0) + (r.touched ? 0 : -0.5);
        if (r.sunk.includes('q') && !foulF) fv += got.length ? FREE.q / 10 : 2;
        if (s.cover === seat && !got.length) fv -= FREE.q / 10;
        return fv + o0(shot.value) * 0.3;
      }
      const mine = r.sunk.filter(id => colorOf(id) === color).length;
      const theirs = r.sunk.filter(id => colorOf(id) === foe).length;
      const queen = r.sunk.includes('q');
      const foul = r.sunk.includes('S');
      let v = mine * 10 - theirs * 6 - (foul ? 14 : 0) + (r.touched ? 0 : -2);
      if (queen && !foul) v += mine ? 12 : mineLeft > 1 ? 5 : -3;   // covered at once is best; alone, it must be covered next shot
      if (s.cover === seat && !mine) v -= 6;                        // the queen waiting to be covered goes back
      if (mine && mine >= mineLeft && !finishable(r.left)) v -= 8;   // the last coin before the queen comes back
      return v + o0(shot.value) * 0.5;
    };
    const o0 = (x) => (Number.isFinite(x) ? x : 0);
    const ranked = tryShots.map(shot => ({ shot, v: score(shot) + rng() * 0.3 })).sort((p, q) => q.v - p.v);
    // the level: easy often takes its second or third idea and has a shaky hand; hard is nearly exact
    const skill = s.skill || 'normal';
    const pick = skill === 'easy' ? ranked[Math.min(ranked.length - 1, Math.floor(rng() * 3))] : ranked[0];
    const wobble = skill === 'easy' ? 0.16 : skill === 'hard' ? 0.025 : 0.06;
    const top = pick.shot;
    return { x: top.x, a: top.a + (rng() - 0.5) * wobble, p: top.p };
  },
  ui(v, ctx) {
    const left = [count(v.coins, 'w'), count(v.coins, 'b')];
    const queen = v.queen >= 0 ? `👑 ${who(ctx, v.queen)} has the queen` : v.cover >= 0 ? `👑 ${who(ctx, v.cover)} must cover the queen on this shot` : '👑 The queen is still on the board';
    const free = v.style === 'free';
    if (v.style === 'lucky') {
      const shots = Math.max(0, LUCKY.shots - (v.turns || 0));
      return {
        title: `🍀 Lucky Shot · ${shots} shot${shots === 1 ? '' : 's'} left`,
        lead: `${v.note ? `${v.note} · ` : ''}⚪ ${LUCKY.w} · ⚫ ${LUCKY.b} · 👑 ${LUCKY.q} coins`,
        aim: ctx.active.includes(ctx.me),
        // only you play: one card, with what you've won so far
        players: strip(ctx, ['#f4ead5', '#3a2a1c'], () => `💰 ${v.reward || 0} · 🎯 ${shots} left`).slice(0, 1),
      };
    }
    return {
      title: turnLine(ctx, free ? 'any coin counts' : 'aim and shoot'),
      lead: `${v.note ? `${v.note} · ` : ''}${free ? `⚪ ${FREE.w} · ⚫ ${FREE.b} · 👑 ${FREE.q} · ` : ''}${queen}`,
      aim: ctx.active.includes(ctx.me),
      players: free
        ? strip(ctx, ['#f4ead5', '#3a2a1c'], p => `⭐ ${v.points?.[p] || 0} pts${v.queen === p ? ' · 👑' : ''}`)
        : strip(ctx, ['#f4ead5', '#3a2a1c'], p => `${p ? '⚫' : '⚪'} ${left[p]} left${v.queen === p ? ' · 👑' : ''}`),
    };
  },
};
