import { H, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

const LEFT = 38, RIGHT = W - 38, TOP = 48, BOTTOM = H - 24;
// Exact inset bounds matching the 3D hall walls (±3.85 × ±2.40) and 3D house walls (±4.60 × ±2.95) so players NEVER cross walls!
const TAG_BIG_BOUNDS = { left: -43, right: 683, top: -18, bottom: 418 };
const LAPA_BOUNDS = { left: -118, right: 758, top: -73, bottom: 473 };
const PLAYER_R = 16;
const PILLAR_R = 40;   // pillar base 26px + player radius 14px = rock-solid pillars!
const FURN_R = 26;     // solid furniture core (outer 56px ring is the hiding spot!)
// Exact interior house walls matching views/tag-game.js (x1, y1, x2, y2) with wide 70-90px doorways!
const LAPA_WALLS = [
  [317, -95, 323, 30],     // upper vertical room divider
  [317, 100, 323, 225],    // lower vertical room divider
  [-140, 222, 62, 228],    // left horizontal room divider
  [132, 222, 357, 228],    // mid horizontal room divider
  [449, 222, 710, 228],    // right horizontal room divider
];
const DURATION = 60 * 75, HIDE_TICKS = 60 * 7, TAG_DISTANCE = 34;
// tag games: "it" counts to three before giving chase, so everyone gets a fair start
const HEAD_START = 60 * 3;
const FOUND_DISTANCE = 56;
const HUMAN_FOUND_DISTANCE = 84;
const CHECK_DISTANCE = 112;
const FLASH_RANGE = 185;
const FLASH_HALF = 0.66;
const DEN_UNLOCK = 60 * 5;
const SEARCH_TICKS = 195;   // relaxed search cadence for computer seeker
const TAG_LEVELS = {
  easy: { label: '🟢 EASY', col: '#4ade80', humanSpd: 166, botItSpd: 108, botRunSpd: 116, pauseMod: 105, pauseLen: 36, sprintMod: 9, winCp: 1 },
  normal: { label: '🟡 NORMAL', col: '#ffd23f', humanSpd: 158, botItSpd: 124, botRunSpd: 132, pauseMod: 135, pauseLen: 28, sprintMod: 6, winCp: 2 },
  hard: { label: '🔴 HARD', col: '#ff5a5f', humanSpd: 150, botItSpd: 138, botRunSpd: 146, pauseMod: 185, pauseLen: 16, sprintMod: 3, winCp: 3 },
};
const tagLevelCfg = (lvl) => TAG_LEVELS[lvl] || TAG_LEVELS.normal;
export const LAPA_DEN = [W / 2, BOTTOM - 14];
// Symmetrical solid hall pillars with wide open center & lanes
export const TAG_COVER = [[100, 92], [540, 92], [220, 195], [140, 315], [500, 315], [420, 195], [52, 200], [588, 200]];
export const LAPA_COVER = [
  [100, 92], [540, 92], [220, 145], [140, 315], [500, 315], [420, 145], [52, 165], [588, 165],
  [-65, 20], [705, 20], [-65, 395], [705, 395], [200, -15], [450, 425],
];
const COVER = TAG_COVER;
const coverFor = (mode) => (mode === 'lapa-chupi' ? LAPA_COVER : TAG_COVER);
const boundsFor = (mode) => (mode === 'lapa-chupi' ? LAPA_BOUNDS : TAG_BIG_BOUNDS);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = (x, y) => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };
const angDiff = (a, b) => { let x = (a - b) % (Math.PI * 2); if (x > Math.PI) x -= Math.PI * 2; else if (x < -Math.PI) x += Math.PI * 2; return Math.abs(x); };

function finish(s, winners, reason) {
  if (s.done) return;
  s.done = true;
  s.result = { scores: s.players.map(p => p.score), winners, reason };
  s.ev.push({ k: 'round', seat: winners.length === 1 ? winners[0] : -1, victim: -1 });
}

/** Smoothly push a player out of solid walls, pillars, and furniture so nobody ever clips through! */
function resolveObstacles(p, mode) {
  const b = boundsFor(mode);
  const list = coverFor(mode);
  const obsR = mode === 'lapa-chupi' ? FURN_R : PILLAR_R;
  for (let pass = 0; pass < 2; pass++) {
    // 1. Solid circular pillars / furniture cores
    for (let k = 0; k < list.length; k++) {
      const [ox, oy] = list[k];
      const dx = p.x - ox, dy = p.y - oy, d = Math.hypot(dx, dy);
      if (d < obsR) {
        const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0;
        p.x = ox + nx * obsR;
        p.y = oy + ny * obsR;
      }
    }
    // 2. Solid interior house walls in Hide & Seek (circle vs AABB)
    if (mode === 'lapa-chupi') {
      for (let k = 0; k < LAPA_WALLS.length; k++) {
        const [x1, y1, x2, y2] = LAPA_WALLS[k];
        const cx = clamp(p.x, x1, x2), cy = clamp(p.y, y1, y2);
        const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
        if (d < PLAYER_R) {
          if (d > 0.01) {
            p.x = cx + (dx / d) * PLAYER_R;
            p.y = cy + (dy / d) * PLAYER_R;
          } else {
            // Inside wall center: push out along shortest axis
            const toL = p.x - x1, toR = x2 - p.x, toT = p.y - y1, toB = y2 - p.y;
            const m = Math.min(toL, toR, toT, toB);
            if (m === toL) p.x = x1 - PLAYER_R;
            else if (m === toR) p.x = x2 + PLAYER_R;
            else if (m === toT) p.y = y1 - PLAYER_R;
            else p.y = y2 + PLAYER_R;
          }
        }
      }
    }
    // 3. Clamp strictly inside the 3D outer arena walls
    p.x = clamp(p.x, b.left, b.right);
    p.y = clamp(p.y, b.top, b.bottom);
  }
}

function move(p, input, speed, mode) {
  let x = clamp(Number.isFinite(input.x) ? input.x : 0, -1, 1);
  let y = clamp(Number.isFinite(input.y) ? input.y : 0, -1, 1);
  const mag = Math.hypot(x, y);
  if (mag > 0.12) {
    [x, y] = [x / mag, y / mag];
    const boost = input.a ? 1.38 : 1;
    p.vx = x * speed * boost; p.vy = y * speed * boost;
    p.dir = Math.atan2(p.vy, p.vx);
  } else {
    p.vx = 0; p.vy = 0;
  }
  p.x += p.vx * TICK;
  p.y += p.vy * TICK;
  resolveObstacles(p, mode);
}

function nearest(seat, players, accept) {
  const from = players[seat];
  let found = null, best = Infinity;
  players.forEach((p, i) => {
    if (i === seat || !accept(p, i)) return;
    const d = dist(from, p);
    if (d < best) { found = p; best = d; }
  });
  return found;
}

function seekerSignal(s) {
  if (s.mode !== 'lapa-chupi' || s.phase !== 'seek') return null;
  const seeker = s.players[s.it];
  if (!seeker) return null;
  let closest = Infinity;
  s.players.forEach((p, i) => {
    if (i !== s.it && p.alive && p.hidden) closest = Math.min(closest, dist(seeker, p));
  });
  if (!Number.isFinite(closest)) return { level: 0, label: 'NO HIDERS IN COVER' };
  if (closest <= 150) return { level: 3, label: 'HOT · CHECK NEARBY COVER' };
  if (closest <= 280) return { level: 2, label: 'WARM · CLOSING IN' };
  return { level: 1, label: 'COLD · SEARCH THE HOUSE' };
}

function drawSeekerSignal(g, signal) {
  if (!signal) return;
  const left = W / 2 - 126;
  const tint = signal.level === 3 ? '#ff725e' : signal.level === 2 ? '#ffd166' : signal.level === 1 ? '#83d7ff' : '#a9bd9c';
  g.save();
  g.fillStyle = 'rgba(10, 6, 3, .72)';
  g.fillRect(left, 103, 252, 34);
  g.font = '800 12px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = tint;
  g.fillText(`HIDER SIGNAL · ${signal.label}`, W / 2, 114);
  for (let i = 0; i < 3; i++) {
    g.fillStyle = i < signal.level ? tint : 'rgba(255,255,255,.2)';
    g.fillRect(W / 2 - 31 + i * 22, 126, 16, 4);
  }
  g.restore();
}

/** The order a computer seeker checks the hiding places in: different each match, the same on every phone. */
function searchOrder(seed, len = COVER.length) {
  const order = Array.from({ length: len }, (_, i) => i);
  let x = (Math.abs(Math.floor(Number(seed) || 0)) * 2654435761) >>> 0 || 1;
  for (let i = order.length - 1; i > 0; i--) {
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    const j = x % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function botMove(s, seat) {
  const p = s.players[seat], target = s.players[s.it];
  if (s.mode === 'lapa-chupi') {
    if (seat === s.it) {
      const seen = nearest(seat, s.players, q => q.alive && !q.safe && !q.hidden);
      if (seen) return { x: clamp((seen.x - p.x) / 70, -1, 1), y: clamp((seen.y - p.y) / 70, -1, 1), a: dist(p, seen) < 130 && p.breath > 0.25 };
      const list = coverFor(s.mode);
      const order = searchOrder(s.seed, list.length);
      const waypoint = list[order[Math.floor(s.phaseTicks / SEARCH_TICKS) % list.length]];
      return { x: clamp((waypoint[0] - p.x) / 65, -1, 1), y: clamp((waypoint[1] - p.y) / 65, -1, 1) };
    }
    if (p.safe) return {};
    // Smart hider: if Dhappa den is unlocked & seeker is far away across the house, occasionally dash for Safe Den!
    const denPt = { x: LAPA_DEN[0], y: LAPA_DEN[1] };
    if (s.phase === 'seek' && s.phaseTicks > DEN_UNLOCK + 240 && !p.found) {
      const dSeekerDen = dist(target, denPt), dMeDen = dist(p, denPt);
      if (dSeekerDen > 290 && dMeDen < dSeekerDen - 80 && ((s.t + seat * 173) % 520 < 120)) {
        return { x: clamp((denPt.x - p.x) / 65, -1, 1), y: clamp((denPt.y - p.y) / 65, -1, 1) };
      }
    }
    // Otherwise rush to a hiding spot & stay tucked inside until flushed out!
    if (s.phase === 'hide' || !p.found) {
      const hiders = s.players.map((_, i) => i).filter(i => i !== s.it);
      const far = coverFor(s.mode).slice().sort((a, b) => Math.hypot(b[0] - denPt.x, b[1] - denPt.y) - Math.hypot(a[0] - denPt.x, a[1] - denPt.y));
      const cover = far[(hiders.indexOf(seat) + Math.abs(Math.floor(Number(s.seed) || 0))) % far.length];
      const d = Math.hypot(cover[0] - p.x, cover[1] - p.y);
      return d > 26 ? { x: clamp((cover[0] - p.x) / 65, -1, 1), y: clamp((cover[1] - p.y) / 65, -1, 1), a: true } : {};
    }
    return flee(p, target);
  }
  if (s.mode === 'baraf-pani') {
    if (seat === s.it) {
      const victim = nearest(seat, s.players, q => q.seat !== s.it && !q.frozen);
      return victim ? chase(p, victim) : {};
    }
    // free a frozen friend ("pani!") only when you'll get there well before the tagger does
    const friend = nearest(seat, s.players, q => q.frozen && q.seat !== s.it);
    if (friend && dist(p, friend) < 160 && dist(target, friend) > dist(p, friend) + 50) {
      return { x: clamp((friend.x - p.x) / 65, -1, 1), y: clamp((friend.y - p.y) / 65, -1, 1), a: p.breath > 0.3 };
    }
    return flee(p, target);
  }
  if (seat === s.it) {
    const victim = nearest(seat, s.players, () => true);
    return victim ? chase(p, victim) : {};
  }
  return flee(p, target);
}

function scores(s) {
  if (s.mode === 'pakda-padi') return s.players.map(p => Math.max(0, Math.floor((s.duration - p.itTicks) / 60)));
  // freeze tag is won as a side (the tagger, or the runners still free): the winners score 1
  if (s.mode === 'baraf-pani' && s.result) return s.players.map((_, i) => (s.result.winners.includes(i) ? 1 : 0));
  return s.players.map(p => p.score);
}

/** A runner's way out: away from the tagger, away from the walls, and a little to the side, never into a corner. */
/**
 * A runner's way out, as playground runners do it: circle round the middle of the yard, the way that
 * leads away from the tagger, and never into a corner. Close to the tagger, also step straight away.
 */
function flee(p, from) {
  // the loop: an oval round the middle, a different size for each runner so they don't bunch up
  const k = 0.85 + ((p.seat * 7) % 5) * 0.05;
  const cx = W / 2, cy = (TOP + BOTTOM) / 2, ax = 200 * k, ay = 112 * k;
  const ex = (p.x - cx) / ax, ey = (p.y - cy) / ay, r = Math.hypot(ex, ey) || 0.001;
  // the two ways round the loop; take the one heading away from the tagger
  // go round the way that keeps the tagger on the far side of the loop; with the tagger still in the
  // middle, or right across from you, keep going the way you were going
  p.spin = p.spin || (p.seat % 2 ? 1 : -1);
  const fx = (from.x - cx) / ax, fy = (from.y - cy) / ay;
  if (Math.hypot(fx, fy) > 0.3) {
    const gap = Math.atan2(ex * fy - ey * fx, ex * fx + ey * fy);   // > 0: the tagger is ahead, going the + way round
    if (Math.abs(gap) < 2.5) p.spin = gap > 0 ? -1 : 1;
  }
  const [tx, ty] = unit(-ey / r * ax * p.spin, ex / r * ay * p.spin);
  // drift back onto the loop
  const back = clamp((1 - r) * 1.6, -1, 1);
  let x = tx + back * ex / r, y = ty + back * ey / r;
  const d = dist(p, from);
  if (d < 110) { const [ux, uy] = unit(p.x - from.x, p.y - from.y); x += ux * (110 - d) / 60; y += uy * (110 - d) / 60; }
  [x, y] = unit(x, y);
  return { x, y, a: d < 90 && (p.breath ?? 1) > 0.2 };
}

/** A tagger cuts across to where the runner is going, not where they are, and saves the sprint for the last dash. */
function chase(p, q) {
  const d = dist(p, q), lead = Math.min(0.6, d / 260);
  const [x, y] = unit(q.x + q.vx * lead - p.x, q.y + q.vy * lead - p.y);
  return { x, y, a: d < 110 && p.breath > 0.3 };
}

function rulesResult(s, timeUp = false) {
  if (s.mode === 'lapa-chupi') {
    const hiders = s.players.map((p, i) => (p.alive || p.safe) && i !== s.it ? i : -1).filter(i => i >= 0);
    if (timeUp || hiders.every(i => s.players[i].safe)) hiders.forEach((i) => { s.players[i].score = Math.max(s.players[i].score, s.n); });
    return hiders.length ? hiders : [s.it];
  }
  if (s.mode === 'baraf-pani') {
    const free = s.players.map((p, i) => !p.frozen && i !== s.it ? i : -1).filter(i => i >= 0);
    return timeUp && free.length ? free : [s.it];
  }
  const values = scores(s), best = Math.max(...values);
  return values.map((value, i) => value === best ? i : -1).filter(i => i >= 0);
}

/* ─── the flat (2D) picture: a house (hide and seek) or a hall (the chase games), seen from above ─── */
const yards = new Map();
const SKINS = ['#8d5524', '#c68642', '#e0ac69', '#f1c27d'];
const HAIR = ['#1c1410', '#3b2414', '#1c1410', '#5a3a1e'];
const rounded = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
/**
 * The ground, drawn once per game and kept. Hide and seek is played in a big house seen from above:
 * rooms with their own floors (a carpeted living room, a tiled kitchen, wooden bedrooms), outer walls
 * and windows. The two chase games are played in a hall: polished stone, a long carpet, pillars.
 */
function yardPicture(mode) {
  if (yards.has(mode)) return yards.get(mode);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = W * 2; c.height = H * 2;
  const g = c.getContext('2d');
  g.scale(2, 2);
  let seed = mode.length * 97;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const x0 = LEFT - 14, y0 = TOP - 16, w = RIGHT - LEFT + 28, h = BOTTOM - TOP + 30;
  if (mode === 'lapa-chupi') {
    g.fillStyle = '#5b4636'; g.fillRect(0, 0, W, H);
    const midX = x0 + w * 0.5, midY = y0 + h * 0.52;
    const rooms = [
      [x0, y0, w * 0.5, h * 0.52, 'wood', '#b98a5a'],
      [midX, y0, w * 0.5, h * 0.52, 'wood', '#a7784b'],
      [x0, midY, w * 0.5, h * 0.48, 'tile', '#e9e1cf'],
      [midX, midY, w * 0.5, h * 0.48, 'carpet', '#8a3b3b'],
    ];
    rooms.forEach(([rx, ry, rw, rh, kind, col]) => {
      g.fillStyle = col; g.fillRect(rx, ry, rw, rh);
      if (kind === 'wood') {
        g.strokeStyle = 'rgba(70,40,15,.25)'; g.lineWidth = 1;
        for (let y = ry + 9; y < ry + rh; y += 9) { g.beginPath(); g.moveTo(rx, y); g.lineTo(rx + rw, y); g.stroke(); }
        for (let k = 0; k < 30; k++) { const y = ry + Math.floor(rnd() * rh / 9) * 9; const x = rx + rnd() * rw; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 9); g.stroke(); }
      }
      if (kind === 'tile') {
        g.strokeStyle = 'rgba(120,105,80,.35)'; g.lineWidth = 1;
        for (let x = rx; x < rx + rw; x += 18) { g.beginPath(); g.moveTo(x, ry); g.lineTo(x, ry + rh); g.stroke(); }
        for (let y = ry; y < ry + rh; y += 18) { g.beginPath(); g.moveTo(rx, y); g.lineTo(rx + rw, y); g.stroke(); }
      }
      if (kind === 'carpet') {
        g.fillStyle = '#a44a43'; g.fillRect(rx + 14, ry + 12, rw - 28, rh - 24);
        g.strokeStyle = '#e2b35d'; g.lineWidth = 3; g.strokeRect(rx + 20, ry + 18, rw - 40, rh - 36);
        g.lineWidth = 1; g.strokeRect(rx + 27, ry + 25, rw - 54, rh - 50);
      }
    });
    // inside walls with wide doorways, so everyone can run through
    g.fillStyle = '#efe6d6';
    const gap = 70;
    g.fillRect(midX - 3, y0, 6, (midY - y0) / 2 - gap / 2);
    g.fillRect(midX - 3, y0 + (midY - y0) / 2 + gap / 2, 6, (midY - y0) / 2 - gap / 2);
    g.fillRect(x0, midY - 3, w * 0.22, 6);
    g.fillRect(x0 + w * 0.22 + gap, midY - 3, w * 0.32 - gap, 6);
    g.fillRect(midX + w * 0.14, midY - 3, w * 0.36 - gap, 6);
    // outer walls and windows
    g.strokeStyle = '#efe6d6'; g.lineWidth = 8; g.strokeRect(x0 - 2, y0 - 2, w + 4, h + 4);
    g.fillStyle = '#9fd3ff'; [[x0 + w * 0.15, y0 - 6], [x0 + w * 0.7, y0 - 6]].forEach(([wx, wy]) => g.fillRect(wx, wy, 60, 5));
  } else {
    // the hall: polished stone in big squares, a long carpet down the middle
    const ice = mode === 'baraf-pani';
    g.fillStyle = '#4b3a2c'; g.fillRect(0, 0, W, H);
    for (let y = y0; y < y0 + h; y += 32) for (let x = x0; x < x0 + w; x += 32) {
      const k = (Math.round((x - x0) / 32) + Math.round((y - y0) / 32)) % 2;
      g.fillStyle = ice ? (k ? '#e8f4f8' : '#d3e7ef') : (k ? '#efe2c8' : '#e2d1b0');
      g.fillRect(x, y, 32, 32);
    }
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.25})`; g.fillRect(x0 + rnd() * w, y0 + rnd() * h, 2, 1); }
    g.fillStyle = ice ? 'rgba(70,140,190,.35)' : 'rgba(150,40,40,.45)';
    g.fillRect(x0 + w * 0.2, y0 + h * 0.38, w * 0.6, h * 0.24);
    g.strokeStyle = ice ? 'rgba(255,255,255,.7)' : 'rgba(230,180,90,.8)'; g.lineWidth = 2;
    g.strokeRect(x0 + w * 0.2 + 5, y0 + h * 0.38 + 5, w * 0.6 - 10, h * 0.24 - 10);
    g.strokeStyle = '#efe6d6'; g.lineWidth = 8; g.strokeRect(x0 - 2, y0 - 2, w + 4, h + 4);
  }
  const shade = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
  shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.25)');
  g.fillStyle = shade; g.fillRect(0, 0, W, H);
  yards.set(mode, c);
  return c;
}
/**
 * A hiding place. In the house, real furniture, each place its own piece: two beds, the dining table,
 * the TV cabinet, a sofa, a big plant, curtains, the fridge. In the hall, a stone pillar (frosty for
 * freeze tag).
 */
export const FURNITURE = ['bed', 'bed2', 'table', 'tv', 'sofa', 'plant', 'curtain', 'fridge'];
function drawCover(g, mode, x, y, i) {
  g.save();
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + 5, y + 8, 28, 15, 0, 0, Math.PI * 2); g.fill();
  if (mode !== 'lapa-chupi') {
    const ice = mode === 'baraf-pani';
    const grad = g.createRadialGradient(x - 6, y - 8, 2, x, y, 22);
    grad.addColorStop(0, ice ? '#ffffff' : '#fff6e2'); grad.addColorStop(1, ice ? '#9fcbe0' : '#c9b48c');
    g.fillStyle = grad; g.beginPath(); g.arc(x, y, 20, 0, Math.PI * 2); g.fill();
    g.strokeStyle = ice ? 'rgba(80,140,180,.9)' : 'rgba(120,95,60,.9)'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 13, Math.PI * 1.1, Math.PI * 1.6); g.stroke();
    g.restore();
    return;
  }
  const kind = FURNITURE[i % FURNITURE.length];
  const box = (bx, by, bw, bh, fill, r = 4) => { g.fillStyle = fill; rounded(g, bx, by, bw, bh, r); g.fill(); };
  if (kind === 'bed' || kind === 'bed2') {
    box(x - 26, y - 20, 52, 40, '#5a3a22', 5);
    box(x - 23, y - 17, 46, 34, '#f4efe4', 4);
    box(x - 23, y - 2, 46, 19, kind === 'bed' ? '#3f7fbf' : '#c0563f', 3);
    box(x - 19, y - 15, 16, 10, '#ffffff', 4); box(x + 3, y - 15, 16, 10, '#ffffff', 4);
  } else if (kind === 'table') {
    box(x - 26, y - 16, 52, 32, '#8a5a32', 5);
    g.fillStyle = 'rgba(255,240,210,.3)'; g.fillRect(x - 24, y - 14, 48, 3);
    [[-30, -8], [26, -8], [-30, 6], [26, 6]].forEach(([dx, dy]) => box(x + dx, y + dy, 6, 6, '#6b4524', 2));
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 8, y, 5, 0, Math.PI * 2); g.arc(x + 9, y + 2, 5, 0, Math.PI * 2); g.fill();
  } else if (kind === 'tv') {
    box(x - 28, y - 8, 56, 18, '#3b2a1e', 3);
    box(x - 22, y - 16, 44, 9, '#111', 2);
    g.fillStyle = '#4ab3ff'; g.fillRect(x - 20, y - 14, 40, 5);
  } else if (kind === 'sofa') {
    box(x - 28, y - 16, 56, 32, '#6b3fa0', 8);
    box(x - 24, y - 4, 48, 16, '#8a5bc2', 6);
    box(x - 30, y - 16, 8, 30, '#5a3489', 4); box(x + 22, y - 16, 8, 30, '#5a3489', 4);
  } else if (kind === 'plant') {
    box(x - 10, y - 2, 20, 16, '#b0643a', 5);
    [[-10, -8, 11], [9, -9, 11], [0, -16, 12], [0, -4, 10]].forEach(([dx, dy, r]) => { g.fillStyle = '#3f8f3a'; g.beginPath(); g.arc(x + dx, y + dy, r, 0, Math.PI * 2); g.fill(); });
  } else if (kind === 'curtain') {
    for (let k = 0; k < 6; k++) box(x - 15 + k * 5, y - 24, 6, 48, k % 2 ? '#d98c3a' : '#c2752a', 3);
    g.fillStyle = '#7a4b25'; g.fillRect(x - 18, y - 27, 36, 4);
  } else {
    box(x - 16, y - 22, 32, 44, '#e9eef2', 4);
    g.fillStyle = '#b8c3cc'; g.fillRect(x - 16, y - 6, 32, 2);
    g.fillStyle = '#8a96a0'; g.fillRect(x + 10, y - 18, 2, 9); g.fillRect(x + 10, y - 1, 2, 12);
  }
  g.restore();
}
/** A child seen from above: shadow, shoulders in their colour, head and hair, facing the way they run. */
function drawKid(g, s, p, i, name) {
  const it = i === s.it, moving = Math.hypot(p.vx, p.vy) > 5;
  const face = moving ? Math.atan2(p.vy, p.vx) : -Math.PI / 2;
  g.save();
  g.translate(p.x, p.y);
  if (it) { g.fillStyle = 'rgba(255,214,60,.28)'; g.beginPath(); g.arc(0, 4, 24, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(3, 8, 15, 8, 0, 0, Math.PI * 2); g.fill();
  g.rotate(face + Math.PI / 2);
  // arms swing while running
  const swing = moving ? Math.sin((s.t + i * 9) * 0.5) * 5 : 0;
  g.fillStyle = SKINS[i % 4];
  g.beginPath(); g.arc(-13, swing, 4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(13, -swing, 4, 0, Math.PI * 2); g.fill();
  const color = p.frozen ? '#9fe4fb' : SEAT_COLORS[i];
  const shirt = g.createLinearGradient(-13, -8, 13, 8);
  shirt.addColorStop(0, '#ffffff'); shirt.addColorStop(0.2, color); shirt.addColorStop(1, color);
  g.fillStyle = shirt; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5;
  g.beginPath(); g.ellipse(0, 1, 13, 9, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = SKINS[i % 4]; g.beginPath(); g.arc(0, -1, 7.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = HAIR[i % 4]; g.beginPath(); g.arc(0, -1, 7.5, Math.PI * 1.05, Math.PI * 1.95); g.closePath(); g.fill();
  if (it) { g.fillStyle = '#ffd23f'; g.strokeStyle = '#8a6400'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, -1, 7.8, Math.PI, Math.PI * 2); g.closePath(); g.fill(); g.stroke(); g.fillRect(-3, -12, 6, 4); }
  g.restore();
  // frozen: a see-through block of ice round them, with a sparkle
  if (p.frozen) {
    g.save();
    g.fillStyle = 'rgba(190,240,255,.45)'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2;
    rounded(g, p.x - 18, p.y - 18, 36, 36, 8); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('❄', p.x + 12, p.y - 12);
    g.restore();
  }
  // name tag, and how much breath is left after a sprint
  g.save();
  g.font = '800 10px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom';
  const label = it ? `${name} · IT` : name;
  const tw = g.measureText(label).width + 10;
  g.fillStyle = it ? 'rgba(120,85,0,.85)' : 'rgba(10,6,3,.62)';
  rounded(g, p.x - tw / 2, p.y - 36, tw, 14, 7); g.fill();
  g.fillStyle = it ? '#ffe9a0' : '#fff'; g.fillText(label, p.x, p.y - 23.5);
  if ((p.breath ?? 1) < 0.98 && !p.frozen) {
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(p.x - 12, p.y + 17, 24, 4);
    g.fillStyle = p.breath < 0.25 ? '#ff7a5a' : '#8ff0ff'; g.fillRect(p.x - 12, p.y + 17, 24 * p.breath, 4);
  }
  g.restore();
}
function drawYard(g, s, names) {
  const pic = yardPicture(s.mode);
  if (pic) g.drawImage(pic, 0, 0, W, H);
  else { g.fillStyle = '#7fb963'; g.fillRect(0, 0, W, H); }
  COVER.forEach(([x, y], i) => drawCover(g, s.mode, x, y, i));
  // the ones further down the yard are drawn last, so they stand in front
  s.players
    .map((p, i) => [p, i])
    .filter(([p]) => p.alive && !p.hidden && Number.isFinite(p.x) && Number.isFinite(p.y))
    .sort(([a], [b]) => a.y - b.y)
    .forEach(([p, i]) => drawKid(g, s, p, i, names?.[i] || `P${i + 1}`));
}

export function makeTagGame(mode) {
  const lapa = mode === 'lapa-chupi', freeze = mode === 'baraf-pani';
  const duration = lapa ? DURATION : freeze ? DURATION : 60 * 60;
  const label = lapa ? 'HIDE & SEEK' : freeze ? 'FREEZE TAG' : 'TAG';
  return {
    hint: lapa ? 'Drag to move · Hide behind furniture or find every hider!' : freeze ? 'Drag to run · Tag frozen teammates to rescue them!' : 'Drag to run · Pass the tag before time runs out!',
    noWait: true,
    analog: true,
    pad: [['u', '▲'], ['d', '▼'], ['l', '◀'], ['r', '▶'], ['a', 'Sprint']],
    init({ n, seed, level = 'normal' }) {
      const it = Math.abs(Math.floor(Number(seed) || 0)) % n;
      const cx = W / 2, cy = (TOP + BOTTOM) / 2;
      const runners = seats(n).filter(i => i !== it);
      const players = seats(n).map((seat) => {
        const k = runners.indexOf(seat);
        const angle = k / runners.length * Math.PI * 2 + Math.PI / 4;
        const den = mode === 'lapa-chupi' ? LAPA_DEN : [cx, cy];
        const [x, y] = seat === it ? den : [cx + Math.cos(angle) * 190, cy + Math.sin(angle) * 120];
        return {
          seat, x: Math.round(x), y: Math.round(y),
          vx: 0, vy: 0, dir: seat === it ? -Math.PI / 2 : angle,
          alive: true, safe: false, frozen: false, hidden: false, hideTicks: 0,
          found: false, score: 0, itTicks: 0, breath: 1, spotAt: -999,
        };
      });
      return {
        n, seed, level: TAG_LEVELS[level] ? level : 'normal', mode, label, t: 0, ev: [], players, it, duration,
        left: duration, phase: lapa ? 'hide' : 'play', phaseTicks: 0,
        tagCooldown: 0, done: false, result: null,
        burstAt: -99, burstX: cx, burstY: cy, burstCol: '#ffd23f',
        popAt: -999, popTxt: '', popCol: '#ffd23f',
      };
    },
    step(s, inputs) {
      if (s.done) return;
      s.t += 1; s.left = Math.max(0, s.left - 1); s.phaseTicks += 1;
      if (s.tagCooldown > 0) s.tagCooldown -= 1;
      if (s.phase === 'hide' && s.phaseTicks >= HIDE_TICKS) {
        s.phase = 'seek'; s.phaseTicks = 0;
        s.popAt = s.t; s.popTxt = '🔍 READY OR NOT, HERE I COME!'; s.popCol = '#ffd23f';
        s.ev.push({ k: 'level', seat: -1, level: 1, name: 'Seek!' });
      }
      const cfg = tagLevelCfg(s.level);
      s.players.forEach((p, i) => {
        if (!p.alive || p.safe || p.frozen) { p.vx = 0; p.vy = 0; return; }
        if (s.phase === 'hide' && i === s.it) { p.vx = 0; p.vy = 0; p.dir = Math.PI / 2; return; }
        const input = inputs[i] || {};
        if (s.mode !== 'lapa-chupi' && i === s.it && s.t <= HEAD_START) { p.vx = 0; p.vy = 0; return; }
        const speed = i === 0 ? cfg.humanSpd : (i === s.it ? cfg.botItSpd : cfg.botRunSpd);
        const sprint = !!input.a && (p.breath ?? 1) > 0.04;
        p.breath = clamp((p.breath ?? 1) + (sprint ? -1 / 110 : 1 / 200), 0, 1);
        move(p, { ...input, a: sprint }, speed, s.mode);
        // During Hide phase, hiders can ALREADY slip into glowing furniture spots so they start hidden!
        if (s.mode === 'lapa-chupi' && s.phase === 'hide' && i !== s.it) {
          const nearCover = LAPA_COVER.some(([x, y]) => Math.hypot(p.x - x, p.y - y) < 52);
          const still = Math.hypot(p.vx, p.vy) < 24;
          p.hideTicks = nearCover && still ? p.hideTicks + 1 : 0;
          if (!p.hidden && p.hideTicks >= 10) {
            p.hidden = true;
            if (i === 0) { s.popAt = s.t; s.popTxt = '🙈 HIDDEN! STAY STILL!'; s.popCol = '#4ade80'; }
          } else if (!nearCover || !still) {
            p.hidden = false;
          }
        }
      });

      if (s.mode === 'lapa-chupi' && s.phase === 'seek') {
        const seeker = s.players[s.it];
        const seekerInp = inputs[s.it] || {};
        const list = coverFor(s.mode);
        const denPt = { x: LAPA_DEN[0], y: LAPA_DEN[1] };
        const denOpen = s.phaseTicks >= DEN_UNLOCK;
        const humanSeeker = s.it === 0;
        const findDist = humanSeeker ? HUMAN_FOUND_DISTANCE : FOUND_DISTANCE;

        s.players.forEach((p, i) => {
          if (i === s.it || !p.alive || p.safe) return;

          // Classic Lapa Chupi "DHAPPA!" Safe Base Win!
          if (denOpen && dist(p, denPt) <= 44 && dist(seeker, denPt) > 48) {
            p.safe = true; p.hidden = false; p.score += 3;
            s.burstAt = s.t; s.burstX = denPt.x; s.burstY = denPt.y; s.burstCol = '#ffd23f';
            s.ev.push({ k: 'thaw', seat: i, victim: i });
            if (i === 0) {
              s.popAt = s.t; s.popTxt = '🏠 DHAPPA! YOU ARE SAFE! · 🪙+2 CP!'; s.popCol = '#ffd23f';
              s.ev.push({ k: 'cpcoin', seat: 0, combo: 4, n: 2 });
            } else if (s.it === 0) {
              s.popAt = s.t; s.popTxt = '🏃 A HIDER REACHED SAFE DEN!'; s.popCol = '#ff9f43';
            }
            return;
          }

          const nearCover = list.some(([x, y]) => Math.hypot(p.x - x, p.y - y) < 52);
          const still = Math.hypot(p.vx, p.vy) < 24;
          const distance = dist(p, seeker);
          const toP = Math.atan2(p.y - seeker.y, p.x - seeker.x);
          const inFlashlight = distance < FLASH_RANGE && angDiff(toP, seeker.dir ?? -Math.PI / 2) < FLASH_HALF;

          // Seeker checks furniture up close (generous when YOU are Seeker, fair when bot is Seeker!)
          const flushed = distance < findDist || (humanSeeker && seekerInp.a && distance < CHECK_DISTANCE && angDiff(toP, seeker.dir ?? -Math.PI / 2) < 1.0);
          if (flushed) {
            if (p.hidden || !p.found) {
              p.found = true; p.hidden = false; p.hideTicks = 0; p.spotAt = s.t;
              s.burstAt = s.t; s.burstX = p.x; s.burstY = p.y; s.burstCol = '#ff6b5b';
              if (s.it === 0) { s.popAt = s.t; s.popTxt = '🔦 FOUND ONE! TAG THEM!'; s.popCol = '#ffd23f'; }
              else if (i === 0) { s.popAt = s.t; s.popTxt = '🚨 SPOTTED! RUN AWAY!'; s.popCol = '#ff5a5f'; }
            }
          } else if (!p.hidden && inFlashlight) {
            // Exposed hider caught in Seeker's 3D Flashlight Cone!
            if (s.t - (p.spotAt || -999) > 90) {
              p.spotAt = s.t; p.found = true;
              if (s.it === 0) { s.popAt = s.t; s.popTxt = '🔦 SPOTTED IN FLASHLIGHT!'; s.popCol = '#ffd23f'; }
              else if (i === 0) { s.popAt = s.t; s.popTxt = '🔦 CAUGHT IN FLASHLIGHT! RUN!'; s.popCol = '#ff5a5f'; }
            }
          } else {
            // Easy re-hide: once you put distance from Seeker (> 95px) & stop near furniture, tuck right back in!
            if (distance > 95) p.found = false;
            p.hideTicks = nearCover && still ? p.hideTicks + 1 : 0;
            const wasHid = p.hidden;
            p.hidden = p.hideTicks >= 10 && !p.found;
            if (!wasHid && p.hidden && i === 0) { s.popAt = s.t; s.popTxt = '🙈 HIDDEN!'; s.popCol = '#4ade80'; }
          }

          const catchDist = humanSeeker ? TAG_DISTANCE + 4 : TAG_DISTANCE - 4;
          if (distance <= catchDist) {
            p.alive = false; p.hidden = false; seeker.score += 1;
            s.burstAt = s.t; s.burstX = p.x; s.burstY = p.y; s.burstCol = '#ffd23f';
            s.ev.push({ k: 'tag', seat: s.it, victim: i });
            if (s.it === 0) {
              s.popAt = s.t; s.popTxt = '🎯 CAUGHT! · 🪙+1 CP!'; s.popCol = '#ffd23f';
              s.ev.push({ k: 'cpcoin', seat: 0, combo: seeker.score, n: 1 });
            } else if (i === 0) {
              s.popAt = s.t; s.popTxt = '😱 CAUGHT BY SEEKER!'; s.popCol = '#ff6b6b';
            }
          }
        });
        const remaining = s.players.filter((p, i) => i !== s.it && p.alive && !p.safe);
        if (remaining.length === 0) {
          const winners = rulesResult(s, false);
          if (winners.includes(0)) s.ev.push({ k: 'cpcoin', seat: 0, combo: 4, n: 2 });
          finish(s, winners, winners.includes(s.it) ? 'found-everyone' : 'all-safe');
        }
      } else if (s.mode === 'baraf-pani') {
        const tagger = s.players[s.it];
        s.players.forEach((p, i) => {
          if (i === s.it || p.frozen) return;
          if (s.tagCooldown <= 0 && dist(p, tagger) <= TAG_DISTANCE) {
            p.frozen = true; p.score = 0; s.tagCooldown = 40;
            s.burstAt = s.t; s.burstX = p.x; s.burstY = p.y; s.burstCol = '#7df9ff';
            s.ev.push({ k: 'freeze', seat: s.it, victim: i });
            if (s.it === 0) {
              s.popAt = s.t; s.popTxt = '🧊 BARAF! · 🪙+1 CP!'; s.popCol = '#7df9ff';
              s.ev.push({ k: 'cpcoin', seat: 0, combo: 2, n: 1 });
            } else if (i === 0) {
              s.popAt = s.t; s.popTxt = '🧊 FROZEN! Wait for a friend!'; s.popCol = '#7df9ff';
            }
          }
        });
        s.players.forEach((p, i) => {
          if (i === s.it || p.frozen) return;
          const friend = s.players.find((q, j) => j !== i && j !== s.it && q.frozen && dist(p, q) <= 36);
          if (friend) {
            friend.frozen = false; friend.score += 1;
            s.burstAt = s.t; s.burstX = friend.x; s.burstY = friend.y; s.burstCol = '#4ade80';
            s.ev.push({ k: 'thaw', seat: i, victim: friend.seat });
            if (i === 0) {
              s.popAt = s.t; s.popTxt = '💧 PANI RESCUE! · 🪙+1 CP!'; s.popCol = '#4ade80';
              s.ev.push({ k: 'cpcoin', seat: 0, combo: 3, n: 1 });
            }
          }
        });
        if (s.players.every((p, i) => i === s.it || p.frozen)) {
          if (s.it === 0) s.ev.push({ k: 'cpcoin', seat: 0, combo: 4, n: 2 });
          finish(s, [s.it], 'all-frozen');
        }
      } else if (s.mode === 'pakda-padi') {
        s.players[s.it].itTicks += 1;
        if (s.tagCooldown <= 0) {
          const tagger = s.players[s.it];
          const victim = nearest(s.it, s.players, q => !(q.seat === s.back && s.t < s.backUntil));
          if (victim && dist(victim, tagger) <= TAG_DISTANCE) {
            tagger.score += 1; s.back = tagger.seat; s.backUntil = s.t + 120; s.it = victim.seat; s.tagCooldown = 35;
            s.burstAt = s.t; s.burstX = victim.x; s.burstY = victim.y; s.burstCol = '#ff9f43';
            s.ev.push({ k: 'tag', seat: tagger.seat, victim: victim.seat });
            if (tagger.seat === 0) {
              s.popAt = s.t; s.popTxt = '🏃 TAGGED! RUN AWAY!'; s.popCol = '#4ade80';
            } else if (victim.seat === 0) {
              s.popAt = s.t; s.popTxt = '👑 YOU ARE IT! CHASE!'; s.popCol = '#ff6b6b';
            }
          }
        }
      }

      if (!s.done && s.left <= 0) {
        const winners = rulesResult(s, true);
        if (winners.includes(0)) s.ev.push({ k: 'cpcoin', seat: 0, combo: 4, n: cfg.winCp });
        finish(s, winners, 'time');
      }
    },
    over(s) { return s.done ? { scores: scores(s), winners: s.result.winners.slice(), endless: false } : null; },
    bot(s, seat) {
      const p = s.players[seat];
      if (!p?.alive || (p.frozen && s.mode !== 'baraf-pani')) return {};
      if (s.mode === 'lapa-chupi' && s.phase === 'hide' && seat === s.it) return {};
      const cfg = tagLevelCfg(s.level);
      const m = botMove(s, seat);
      if (seat === s.it && (s.t + seat * 37) % cfg.pauseMod < cfg.pauseLen) return {};
      if (seat === s.it && m.a && (s.t + seat * 13) % cfg.sprintMod) m.a = false;
      if (s.level === 'easy' && seat !== s.it && m.a && (s.t + seat * 17) % 5) m.a = false;
      // Smoothly steer bots around solid pillars & walls so they never snag!
      if (m.x || m.y) {
        const list = coverFor(s.mode), avoidR = (s.mode === 'lapa-chupi' ? FURN_R : PILLAR_R) + 22;
        let ax = m.x || 0, ay = m.y || 0;
        for (let k = 0; k < list.length; k++) {
          const [ox, oy] = list[k], dx = p.x - ox, dy = p.y - oy, d = Math.hypot(dx, dy);
          if (d < avoidR && d > 0.1) {
            const push = (avoidR - d) / avoidR;
            // Push away + tangential sidestep so bot glides cleanly round the pillar!
            ax += (dx / d + (-dy / d) * 0.7) * push * 1.4;
            ay += (dy / d + (dx / d) * 0.7) * push * 1.4;
          }
        }
        const [ux, uy] = unit(ax, ay);
        return { ...m, x: ux, y: uy };
      }
      return m;
    },
    publicState(s, viewerSeat) {
      if (s.mode !== 'lapa-chupi') return s;
      return {
        ...s,
        isSeeker: viewerSeat === s.it,
        seekSignal: viewerSeat === s.it ? seekerSignal(s) : null,
        players: s.players.map((p, i) => {
          const concealed = i !== viewerSeat && i !== s.it && p.alive && p.hidden && !p.found;
          return concealed ? { ...p, x: null, y: null, vx: 0, vy: 0, hideTicks: 0 } : { ...p };
        }),
        result: s.result ? { ...s.result, scores: s.result.scores.slice(), winners: s.result.winners.slice() } : null,
        ev: s.ev.map(event => ({ ...event })),
      };
    },
    hud(g, s, names) {
      const rows = s.players.map((p, i) => {
        let status;
        if (i === s.it) status = 'IT';
        else if (s.mode === 'lapa-chupi') status = p.safe ? 'SAFE ✓' : !p.alive ? 'FOUND' : p.hidden ? 'HIDDEN' : p.found ? 'SEEN' : 'HIDE';
        else if (s.mode === 'baraf-pani') status = p.frozen ? 'FROZEN' : 'RUN';
        else status = `${Math.ceil(p.itTicks / 60)}s IT`;
        return [names[i] || `P${i + 1}`, status, SEAT_COLORS[i]];
      });
      scoreBar(g, rows);

      const transformScale = g.getTransform ? g.getTransform().a : 2;
      const actualH = g.canvas.height / (transformScale || 2);
      const isPort = actualH > H;
      const me = s.players[0];
      const amIt = s.it === 0;
      const counting = s.mode !== 'lapa-chupi' && s.t <= HEAD_START;
      const secs = Math.ceil(s.left / 60);

      g.save();
      g.textAlign = 'center'; g.textBaseline = 'middle';

      if (isPort) {
        // Seeker Eyes-Closed Blindfold Curtain during Hide Countdown (authentic Hide & Seek!)
        if (s.mode === 'lapa-chupi' && s.phase === 'hide' && amIt) {
          g.save();
          g.fillStyle = 'rgba(8, 6, 18, .92)';
          g.fillRect(0, 0, W, actualH);
          const cnt = Math.max(1, Math.ceil((HIDE_TICKS - s.phaseTicks) / 60));
          g.fillStyle = '#ffd23f'; g.font = '900 84px system-ui, sans-serif';
          g.fillText(`${cnt}`, W / 2, actualH * 0.45);
          g.fillStyle = '#ffffff'; g.font = '900 22px system-ui, sans-serif';
          g.fillText('🙈 EYES SHUT · COUNTING!', W / 2, actualH * 0.45 + 64);
          g.fillStyle = '#cbd5e1'; g.font = '700 14px system-ui, sans-serif';
          g.fillText('Hiders are running to hide in the house…', W / 2, actualH * 0.45 + 96);
          g.restore();
        }

        // Heartbeat Red Tension Vignette when YOU are a hidden hider and the Seeker gets super close!
        if (s.mode === 'lapa-chupi' && s.phase === 'seek' && !amIt && me?.alive && !me.safe) {
          const seeker = s.players[s.it];
          const dSeek = seeker ? dist(me, seeker) : 999;
          if (dSeek < 165) {
            const pulse = (1 - dSeek / 165) * (0.30 + Math.abs(Math.sin(s.t * 0.24)) * 0.25);
            const grad = g.createRadialGradient(W / 2, actualH / 2, actualH * 0.24, W / 2, actualH / 2, Math.max(W, actualH) * 0.62);
            grad.addColorStop(0, 'rgba(220, 20, 40, 0)');
            grad.addColorStop(1, `rgba(220, 20, 40, ${pulse.toFixed(2)})`);
            g.fillStyle = grad; g.fillRect(0, 0, W, actualH);
          }
        }

        // Row 1 (y = 250): Phase/Timer Pill + Role Pill + Difficulty Pill cleanly BELOW DOM 4-player strip!
        const topY = 250;
        const cfg = tagLevelCfg(s.level);
        const timerTxt = s.phase === 'hide' ? `🙈 HIDE · ${Math.ceil((HIDE_TICKS - s.phaseTicks) / 60)}s`
          : counting ? `⏱️ RUN! ${Math.max(1, Math.ceil((HEAD_START - s.t) / 60))}…`
          : `${s.mode === 'lapa-chupi' ? '🔦' : s.mode === 'baraf-pani' ? '🧊' : '🏃'} ${secs}s`;
        const roleTxt = amIt
          ? (s.mode === 'lapa-chupi' ? '🔦 SEEKER!' : '👑 YOU ARE IT!')
          : me?.safe ? '🏠 SAFE ✓'
          : me?.frozen ? '🧊 FROZEN!'
          : (!me?.alive ? '👀 CAUGHT' : s.mode === 'lapa-chupi' ? (me.hidden ? '🙈 HIDDEN ✓' : '🏃 HIDE!') : '🏃 RUN!');
        const roleCol = amIt ? '#ff5a5f' : me?.safe ? '#ffd23f' : me?.frozen ? '#38bdf8' : (me?.hidden ? '#4ade80' : '#ffd23f');

        g.font = '900 12px system-ui, sans-serif';
        const tw = Math.max(108, g.measureText(timerTxt).width + 22);
        const rw = Math.max(130, g.measureText(roleTxt).width + 22);
        const lw = Math.max(92, g.measureText(cfg.label).width + 20);
        const gap = 8, x0 = (W - (tw + rw + lw + gap * 2)) / 2;

        // Timer pill
        g.fillStyle = 'rgba(12, 10, 24, .88)';
        rounded(g, x0, topY - 14, tw, 28, 14); g.fill();
        g.strokeStyle = secs <= 10 ? '#ff4d4d' : 'rgba(255,210,122,.6)'; g.lineWidth = 1.4; g.stroke();
        g.fillStyle = secs <= 10 && Math.floor(s.t / 8) % 2 ? '#ff6b6b' : '#ffffff';
        g.fillText(timerTxt, x0 + tw / 2, topY + 0.5);

        // Role pill
        const rx = x0 + tw + gap;
        g.fillStyle = amIt ? 'rgba(130, 18, 32, .90)' : 'rgba(12, 18, 34, .88)';
        rounded(g, rx, topY - 14, rw, 28, 14); g.fill();
        g.strokeStyle = roleCol; g.lineWidth = 1.6; g.stroke();
        g.fillStyle = roleCol;
        g.fillText(roleTxt, rx + rw / 2, topY + 0.5);

        // Difficulty pill
        const lx = rx + rw + gap;
        g.fillStyle = 'rgba(12, 10, 24, .88)';
        rounded(g, lx, topY - 14, lw, 28, 14); g.fill();
        g.strokeStyle = cfg.col; g.lineWidth = 1.4; g.stroke();
        g.fillStyle = cfg.col;
        g.fillText(cfg.label, lx + lw / 2, topY + 0.5);

        // Row 2 (y = 288): Smart Live Action Guide / Hot-Warm-Cold Radar!
        const row2Y = 288;
        let guideTxt = '', guideCol = '#e2e8f0', sigLevel = 0;
        if (s.mode === 'lapa-chupi') {
          const denOpen = s.phase === 'seek' && s.phaseTicks >= DEN_UNLOCK;
          if (s.phase === 'hide') {
            guideTxt = amIt ? '🙈 Eyes shut! Waiting for hiders to hide…' : '🟢 Run onto ANY green circle & STOP to hide!';
            guideCol = '#4ade80';
          } else if (amIt) {
            const sig = s.seekSignal ?? seekerSignal(s);
            sigLevel = sig?.level || 0;
            guideTxt = sigLevel === 3 ? '🔥 HOT! Furniture shaking nearby — tap to CHECK!' : sigLevel === 2 ? '🟡 WARM · Sweep rooms with your flashlight!' : '❄️ COLD · Check other rooms & guard 🏠 DEN!';
            guideCol = sigLevel === 3 ? '#ff6b5b' : sigLevel === 2 ? '#ffd23f' : '#7df9ff';
          } else {
            guideTxt = me?.safe ? '🏆 Safe at 🏠 DHAPPA Den! Watching others…'
              : !me?.alive ? '👀 Caught! Watching remaining hiders…'
              : me.hidden ? (denOpen ? '🙈 Hidden! Stay still OR dash to 🏠 DHAPPA (+2 CP)!' : '🙈 Hidden & Safe! Stay still near furniture!')
              : '⚠️ Exposed! Stop on a 🟢 spot or dodge the flashlight!';
            guideCol = me?.safe ? '#ffd23f' : me?.hidden ? '#4ade80' : '#ff9f43';
          }
        } else if (s.mode === 'baraf-pani') {
          const frozenN = s.players.filter((p, i) => i !== s.it && p.frozen).length;
          const totalR = Math.max(1, s.n - 1);
          guideTxt = amIt ? `🧊 Frozen ${frozenN}/${totalR} · Tag runners to freeze!`
            : me?.frozen ? '🧊 Frozen! Wait for a friend to touch you!'
            : frozenN > 0 ? `💧 ${frozenN} friend frozen! Touch them to rescue (+1 CP)!`
            : '🏃 Dodge the Gold-Hat tagger!';
          guideCol = amIt ? '#7df9ff' : frozenN > 0 ? '#4ade80' : '#ffe49a';
        } else {
          guideTxt = amIt ? '👑 Touch ANY runner to pass the tag!' : '🏃 Stay away from the Gold-Hat player!';
          guideCol = amIt ? '#ff8a8a' : '#ffe49a';
        }
        g.font = '800 12px system-ui, sans-serif';
        const gw = Math.min(W - 28, Math.max(250, g.measureText(guideTxt).width + (sigLevel ? 54 : 26)));
        g.fillStyle = 'rgba(10, 12, 26, .84)';
        rounded(g, W / 2 - gw / 2, row2Y - 13, gw, 26, 13); g.fill();
        g.strokeStyle = guideCol; g.lineWidth = 1.2; g.stroke();
        g.fillStyle = guideCol;
        g.fillText(guideTxt, W / 2, row2Y + 0.5);

        // Floating Callout (y = 330)
        const age = s.t - (s.popAt ?? -999);
        if (age >= 0 && age < 48 && s.popTxt) {
          g.save();
          g.globalAlpha = 1 - age / 48;
          g.font = '900 20px system-ui, sans-serif';
          g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 5;
          g.fillStyle = s.popCol || '#ffd23f';
          const py = 330 - age * 0.6;
          g.strokeText(s.popTxt, W / 2, py); g.fillText(s.popTxt, W / 2, py);
          g.restore();
        }

        // Bottom Sprint Energy Bar cleanly clear of bottom-right 🎁 💬 buttons!
        if (me && me.alive && !me.frozen) {
          const barW = 224, barH = 26, bx = W / 2 - 34 - barW / 2, by = actualH - 50;
          const br = Math.max(0, Math.min(1, me.breath ?? 1));
          g.fillStyle = 'rgba(10, 12, 26, .86)';
          rounded(g, bx, by, barW, barH, 13); g.fill();
          if (br > 0.02) {
            g.fillStyle = br < 0.25 ? '#f97316' : '#38bdf8';
            rounded(g, bx + 2, by + 2, (barW - 4) * br, barH - 4, 11); g.fill();
          }
          g.strokeStyle = 'rgba(125, 211, 252, .65)'; g.lineWidth = 1.3;
          rounded(g, bx, by, barW, barH, 13); g.stroke();
          g.font = '900 11.5px system-ui, sans-serif'; g.fillStyle = '#ffffff';
          g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3;
          const stxt = br > 0.25 ? '⚡ SPRINT READY · DRAG TO RUN' : '⚡ CATCHING BREATH…';
          g.strokeText(stxt, bx + barW / 2, by + barH / 2 + 0.5);
          g.fillText(stxt, bx + barW / 2, by + barH / 2 + 0.5);
        }
      } else {
        g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 5;
        const message = s.phase === 'hide' ? `HIDE · ${Math.ceil((HIDE_TICKS - s.phaseTicks) / 60)}s`
          : counting ? `${names[s.it] || 'IT'} COUNTS · ${Math.max(1, Math.ceil((HEAD_START - s.t) / 60))}… RUN!`
          : s.mode === 'lapa-chupi' ? `SEEK · ${secs}s`
            : s.mode === 'baraf-pani' ? `FREEZE TAG · ${secs}s`
              : `${label} · ${secs}s`;
        g.font = '900 25px system-ui, sans-serif';
        g.strokeText(message, W / 2, 60); g.fillText(message, W / 2, 60);
        g.font = '700 14px system-ui, sans-serif'; g.fillStyle = '#ffe49a';
        const isSeeker = s.isSeeker ?? true;
        const sub = s.mode === 'lapa-chupi' ? s.phase === 'hide'
          ? 'Stop near cover and stay still to hide'
          : isSeeker ? 'Search the house · the signal gets warmer as you get closer'
            : 'Stay hidden by cover · avoid the seeker'
          : s.mode === 'baraf-pani' ? 'Tag frozen friends to free them'
            : 'Avoid the player marked IT';
        g.lineWidth = 4; g.strokeStyle = 'rgba(20,12,4,.75)'; g.strokeText(sub, W / 2, 91);
        g.fillText(sub, W / 2, 91);
        if (s.mode === 'lapa-chupi' && s.phase === 'seek' && isSeeker) {
          drawSeekerSignal(g, s.seekSignal ?? seekerSignal(s));
        }
      }
      g.restore();
    },
    draw(g, s, names) {
      drawYard(g, s, names);
      this.hud(g, s, names);
    },
  };
}
