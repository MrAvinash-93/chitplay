/**
 * Pen Fight: the last-bench desk duel. Players take turns: one flick each turn, pull back and let go.
 * Knock the other pen off the desk to win the round; send your own pen off and you lose it. Too soft
 * and nothing happens, too hard and your own pen sails off the edge: power against aim. First to three.
 */
import { H, r1, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const LAUNCH_TICKS = 480;          // eight seconds to aim and flick on your turn
export const ROUND_WINS = 3;
const RESULT_TICKS = 100, SIM_TICKS = 300, PEN_RADIUS = 19.8, PEN_HALF = 30.6, MAX_FLICKS = 10;
// matches the exact 3D desk edges (6.1 x 2.42 centered at (0, 0.15)): >50% past any edge falls off
const LEFT = 15, RIGHT = 625, TOP = 115, BOTTOM = 357;
const CX = W / 2, CY = 236;
const FRICTION = 1.55;                      // per second: a full flick slides about 400 px
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function resetRound(s) {
  s.round += 1;
  s.phaseTicks = 0;
  s.simTicks = 0;
  s.lastRound = null;
  s.notice = null;
  s.flicks = 0;
  // the player who lost the last round starts the next one (the first round alternates)
  s.turn = s.nextStarter ?? ((s.round - 1) % 2);
  s.pens = seats(s.n).map((seat) => ({
    seat, startX: seat ? CX + 120 : CX - 120,
    x: seat ? CX + 120 : CX - 120, y: CY + (seat ? -10 : 10),
    vx: 0, vy: 0, angle: seat ? Math.PI : 0, spin: 0,
    power: 0, hits: 0, alive: true, actionWas: false, fell: 0,
  }));
  startTurn(s);
}
function startTurn(s) {
  s.phase = 'launch';
  s.launchLeft = LAUNCH_TICKS;
  s.phaseTicks = 0;
}

function finishRound(s, winner, reason) {
  const loser = winner < 0 ? -1 : 1 - winner;
  if (winner >= 0) {
    s.wins[winner] += 1;
    if (s.wins[winner] >= ROUND_WINS) s.done = true;
    s.nextStarter = loser;
  } else {
    s.emptyRounds += 1;
    if (s.emptyRounds >= 4) s.done = true;
  }
  s.lastRound = { winner, loser, reason };
  s.phase = 'result';
  s.phaseTicks = 0;
  if (winner >= 0 && reason === 'knocked') s.ev.push({ k: 'cpcoin', seat: winner, combo: 2, n: 1 });
  s.ev.push({ k: 'round', seat: winner, victim: loser });
}

function launch(s, i, swipe) {
  const p = s.pens[i];
  if (s.phase !== 'launch' || i !== s.turn || !p?.alive) return false;
  let dx = Number.isFinite(swipe?.x) ? clamp(swipe.x, -1, 1) : (i ? -1 : 1);
  let dy = Number.isFinite(swipe?.y) ? clamp(swipe.y, -1, 1) : 0;
  const length = Math.hypot(dx, dy);
  if (length < 0.01) return false;
  dx /= length; dy /= length;
  const power = clamp(Number.isFinite(swipe?.power) ? swipe.power : 0.48, 0.12, 1);
  const speed = (140 + power * 520) * 0.8;
  p.power = power;
  p.spin = (s.t % 2 ? -1 : 1) * (1 + power * 4);
  p.vx = r1(dx * speed);
  p.vy = r1(dy * speed);
  p.angle = Math.atan2(dy, dx);
  s.flicks += 1;
  s.phase = 'flick'; s.simTicks = 0; s.phaseTicks = 0;
  s.ev.push({ k: 'fire', seat: i });
  return true;
}

function stepFall(p) {
  p.fell += 1;
  if ((p.fallY || 0) > -46) {
    p.x = r1(p.x + p.vx * TICK);
    p.y = r1(p.y + p.vy * TICK);
    p.vx = r1(p.vx * 0.992);
    p.vy = r1(p.vy * 0.992);
    p.angle += p.spin * TICK;
    p.fallVy = (p.fallVy || 0) - 980 * TICK;
    p.fallY = r1(Math.max(-46, (p.fallY || 0) + p.fallVy * TICK));
  }
}
function onDesk(p) {
  // a pen falls once its middle is past the edge (half of it hanging over still holds)
  return p.x > LEFT && p.x < RIGHT && p.y > TOP && p.y < BOTTOM;
}

function collide(s) {
  const [a, b] = s.pens;
  if (!a?.alive || !b?.alive) return;
  const dx = b.x - a.x, dy = b.y - a.y, distance = Math.hypot(dx, dy) || 0.001;
  if (distance >= PEN_RADIUS * 2) return;
  const nx = dx / distance, ny = dy / distance;
  const overlap = PEN_RADIUS * 2 - distance;
  a.x -= nx * overlap * 0.5; a.y -= ny * overlap * 0.5;
  b.x += nx * overlap * 0.5; b.y += ny * overlap * 0.5;
  const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (relative >= 0) return;
  // the flicked pen hands most of its speed on: a clean hit sends the other one flying
  const impulse = -(1 + 0.68) * relative * 0.5;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  a.spin += (nx - ny) * 3.4; b.spin -= (nx - ny) * 3.4;
  const attacker = s.turn, victim = 1 - attacker;
  s.pens[attacker].hits += 1;
  if (Math.abs(impulse) > 36) {
    s.hitAt = s.t;
    s.hitX = (a.x + b.x) * 0.5;
    s.hitY = (a.y + b.y) * 0.5;
    s.ev.push({ k: 'hit', seat: attacker, victim });
  }
}
/** Ten flicks and both pens still on: the pen nearer the middle of the desk takes the round. */
function settle(s) {
  const [a, b] = s.pens.map(centreDistance);
  finishRound(s, Math.abs(a - b) < 6 ? -1 : a < b ? 0 : 1, 'centre');
}
const moving = (p) => p.alive && Math.hypot(p.vx, p.vy) > 6;

/**
 * Where a flick would send your pen, worked out with the same sliding as the real thing: the line the
 * player sees while dragging. Stops at the other pen (a hit) or at the desk's edge (your pen falls off).
 */
export function aimPreview(s, seat, aim) {
  const p = s.pens?.[seat], foe = s.pens?.[1 - seat];
  if (!p?.alive || s.phase !== 'launch' || s.turn !== seat || !aim) return null;
  const len = Math.hypot(aim.x, aim.y);
  if (len < 0.01) return null;
  const dx = aim.x / len, dy = aim.y / len;
  const power = clamp(aim.power, 0.12, 1);
  let v = (140 + power * 520) * 0.8, x = p.x, y = p.y;
  const path = [[x, y]];
  let end = 'stop';
  for (let t = 0; t < SIM_TICKS && v > 6; t++) {
    x += dx * v * TICK; y += dy * v * TICK;
    v *= 1 - FRICTION * TICK;
    if (t % 3 === 0) path.push([x, y]);
    if (foe?.alive && Math.hypot(foe.x - x, foe.y - y) < PEN_RADIUS * 2) { end = 'hit'; break; }
    if (!onDesk({ x, y })) { end = 'off'; break; }
  }
  path.push([x, y]);
  return { x0: p.x, y0: p.y, x1: x, y1: y, path, end, power, seat };
}
/** The aim line on the flat picture: dots along the slide, a ring where it ends. */
export function drawAim(g, a) {
  if (!a) return;
  const color = a.end === 'off' ? '#ff4d4d' : a.end === 'hit' ? '#ffd23f' : '#ffffff';
  g.save();
  g.fillStyle = color;
  a.path.forEach(([x, y], k) => { if (k % 2) return; g.globalAlpha = 0.35 + 0.65 * (k / a.path.length); g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill(); });
  g.globalAlpha = 1; g.strokeStyle = color; g.lineWidth = 3;
  g.beginPath(); g.arc(a.x1, a.y1, a.end === 'hit' ? 16 : 12, 0, Math.PI * 2); g.stroke();
  g.font = '800 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(10, 6, 3, .75)';
  g.fillRect(a.x0 - 20, a.y0 - 34, 40, 18);
  g.fillStyle = color;
  g.fillText(`${Math.round(a.power * 100)}%`, a.x0, a.y0 - 25);
  g.restore();
}
const centreDistance = (p) => Math.hypot(p.x - CX, (p.y - CY) * 1.6);

export default {
  hint: 'Pull back opposite your target, then release to flick rival pen off the desk!',
  noWait: true,
  swipe: true,
  // power comes from pull-back distance, and the pen travels toward the dotted line
  aim: true,
  pullBack: true,
  rotateSwipe: true,
  aimPreview,
  drawAim,
  swipeHint: 'Pull back opposite your target, release to flick',
  swipeSub: 'Pull farther = more power · dotted line shows the hit direction',
  pad: [['a', 'Flick']],
  init({ n, seed }) {
    const s = { n, seed, t: 0, ev: [], wins: seats(n).map(() => 0), round: 0, emptyRounds: 0, done: false, nextStarter: null, hitAt: -99 };
    resetRound(s);
    return s;
  },
  step(s, inputs) {
    s.t += 1;
    s.pens.forEach((p, i) => {
      const input = inputs[i] || {};
      let swipe = input.swipe;
      if (!swipe && input.a && !p.actionWas && i === s.turn) {
        const foe = s.pens[1 - i];
        const dx = foe ? foe.x - p.x : (i ? -1 : 1), dy = foe ? foe.y - p.y : 0;
        const d = Math.hypot(dx, dy) || 1;
        swipe = { x: dx / d, y: dy / d, power: 0.55 };
      }
      p.actionWas = !!input.a;
      if (swipe && i !== s.turn && s.phase === 'launch') s.notice = { seat: i, until: s.t + 60, text: 'WAIT FOR YOUR TURN' };
      if (swipe) launch(s, i, swipe);
    });

    if (s.phase === 'launch') {
      s.launchLeft -= 1;
      if (s.launchLeft <= 0) {
        // the time ran out: the turn passes
        s.notice = { seat: s.turn, until: s.t + 70, text: 'TOO SLOW · TURN PASSED' };
        s.flicks += 1;
        s.turn = 1 - s.turn;
        if (s.flicks >= MAX_FLICKS) settle(s); else startTurn(s);
      }
      return;
    }
    if (s.phase === 'flick') {
      s.simTicks += 1;
      s.phaseTicks += 1;
      s.pens.forEach((p) => {
        if (!p.alive) { stepFall(p); return; }
        p.x += p.vx * TICK; p.y += p.vy * TICK;
        p.vx *= 1 - FRICTION * TICK; p.vy *= 1 - FRICTION * TICK;
        p.angle += p.spin * TICK;
        p.spin *= 1 - 2.2 * TICK;
        if (!onDesk(p)) {
          p.alive = false;
          p.fallY = 0;
          p.fallVy = 0;
          // ensure even a slow tip-over slides slightly off the edge under gravity
          if (Math.hypot(p.vx, p.vy) < 45) {
            const dx = p.x <= LEFT ? -45 : p.x >= RIGHT ? 45 : 0;
            const dy = p.y <= TOP ? -45 : p.y >= BOTTOM ? 45 : 0;
            p.vx += dx; p.vy += dy;
          }
          s.ev.push({ k: 'crash', seat: p.seat });
        }
        p.x = r1(p.x); p.y = r1(p.y); p.vx = r1(p.vx); p.vy = r1(p.vy);
      });
      collide(s);
      if (s.pens.some(moving) && s.simTicks < SIM_TICKS) return;
      // everything has stopped: who is still on the desk?
      const alive = s.pens.filter(p => p.alive);
      if (alive.length === 1) finishRound(s, alive[0].seat, s.pens[s.turn].alive ? 'knocked' : 'self-out');
      else if (!alive.length) finishRound(s, 1 - s.turn, 'self-out');   // both off: the flicker went too hard
      else {
        s.pens.forEach((p) => { p.vx = 0; p.vy = 0; p.spin = 0; });
        s.turn = 1 - s.turn;
        if (s.flicks >= MAX_FLICKS) settle(s); else startTurn(s);
      }
      return;
    }
    if (s.phase === 'result' && !s.done) {
      s.phaseTicks += 1;
      s.pens.forEach((p) => { if (!p.alive) stepFall(p); });
      if (s.notice && s.t > s.notice.until) s.notice = null;
      if (s.phaseTicks >= RESULT_TICKS) resetRound(s);
    }
  },
  over(s) {
    return s.done ? { scores: s.wins.slice(), winners: s.wins.map((v, i) => v === Math.max(...s.wins) ? i : -1).filter(i => i >= 0) } : null;
  },
  score: (s, seat) => s.wins?.[seat] || 0,
  bot(s, seat) {
    const p = s.pens[seat];
    if (s.phase !== 'launch' || s.turn !== seat || !p?.alive || s.launchLeft > LAUNCH_TICKS - 44 - (seat * 11 + s.round * 7) % 24) return {};
    const foe = s.pens[1 - seat];
    const dx = foe.x - p.x, dy = foe.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    // enough speed to reach the other pen and still hit hard, with a small human wobble
    const wobble = Math.sin(s.t * 0.37 + seat * 2.1 + s.flicks) * 0.17;
    const near = Math.min(foe.x - LEFT, RIGHT - foe.x, foe.y - TOP, BOTTOM - foe.y);
    // near the edge it goes for the knock-out; otherwise a measured push that keeps its own pen safe
    const need = ((d * FRICTION + (near < 90 ? 225 : 120) - 140) / 0.8) / 520;
    const power = clamp(need + Math.cos(s.t * 0.21 + seat * 1.7) * 0.13, 0.16, 0.92);
    const ang = Math.atan2(dy, dx) + wobble;
    return { swipe: { x: Math.cos(ang), y: Math.sin(ang), power } };
  },
  hud(g, s, names, localSeats) {
    const mine = localSeats?.[0] ?? 0;
    const rival = 1 - mine;
    scoreBar(g, s.wins.map((v, i) => [names[i] || `P${i + 1}`, `${v}/${ROUND_WINS}`, SEAT_COLORS[i]]));
    const transformScale = g.getTransform ? g.getTransform().a : 2;
    const actualH = g.canvas.height / (transformScale || 2);
    const isPort = actualH > H;

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';

    const who = (i) => String(names[i] || `P${i + 1}`).toUpperCase();
    let text = '', accent = '#ffd27a';
    if (s.notice && s.t <= s.notice.until) {
      text = s.notice.text;
      accent = '#ff9f43';
    } else if (s.phase === 'launch') {
      const secs = Math.max(1, Math.ceil(s.launchLeft / 60));
      if (s.turn === mine) {
        text = `🎯 YOUR TURN · PULL BACK & FLICK! (${secs}s)`;
        accent = '#4ade80';
      } else {
        text = `⏳ ${who(s.turn)} IS AIMING…`;
        accent = '#38bdf8';
      }
    } else if (s.phase === 'flick') {
      text = (s.t - (s.hitAt ?? -99) < 28) ? '💥 DIRECT HIT!' : '💨 FLICK!';
      accent = '#ffd23f';
    } else if (s.lastRound?.winner < 0) {
      text = '🤝 DRAW ROUND · NEXT ROUND';
      accent = '#ffd23f';
    } else if (s.lastRound?.reason === 'self-out') {
      text = s.lastRound.loser === mine ? '😱 YOUR PEN FELL OFF THE DESK!' : `🎉 ${who(s.lastRound.loser)} FELL OFF! YOU WIN +1`;
      accent = s.lastRound.loser === mine ? '#ff6b5b' : '#4ade80';
    } else if (s.lastRound?.reason === 'centre') {
      text = s.lastRound.winner === mine ? '🏆 CLOSER TO CENTER! YOU WIN +1' : `🏆 ${who(s.lastRound.winner)} CLOSER TO CENTER`;
      accent = s.lastRound.winner === mine ? '#4ade80' : '#ff6b5b';
    } else if (s.lastRound?.winner >= 0) {
      text = s.lastRound.winner === mine ? '💥 KNOCKED OFF! YOU WIN +1 · 🪙+1 CP' : `😵 ${who(s.lastRound.winner)} KNOCKED YOU OFF!`;
      accent = s.lastRound.winner === mine ? '#4ade80' : '#ff6b5b';
    }

    // Top banner cleanly BELOW the DOM You vs Opponent strip (y = 256 in portrait -> zero overlap!)
    const bannerY = isPort ? 256 : 56;
    g.font = '900 15.5px system-ui, sans-serif';
    const bw = Math.min(W - 24, Math.max(250, g.measureText(text).width + 32));
    g.fillStyle = 'rgba(14, 10, 26, .88)';
    g.beginPath();
    if (g.roundRect) g.roundRect((W - bw) / 2, bannerY - 17, bw, 34, 17); else g.rect((W - bw) / 2, bannerY - 17, bw, 34);
    g.fill();
    g.strokeStyle = accent; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#ffffff';
    g.fillText(text, W / 2, bannerY + 0.5);

    // Compact aim legend pill on your turn in portrait (gold = hit, red = off desk)
    if (isPort && s.phase === 'launch' && s.turn === mine) {
      const tipY = 294;
      const tipTxt = '🟡 GOLD LINE = HIT ENEMY  ·  🔴 RED LINE = FALL OFF';
      g.font = '800 10.5px system-ui, sans-serif';
      const tw = Math.min(W - 32, g.measureText(tipTxt).width + 24);
      g.fillStyle = 'rgba(14, 10, 26, .76)';
      g.beginPath();
      if (g.roundRect) g.roundRect((W - tw) / 2, tipY - 11, tw, 22, 11); else g.rect((W - tw) / 2, tipY - 11, tw, 22);
      g.fill();
      g.fillStyle = '#ffe599';
      g.fillText(tipTxt, W / 2, tipY + 0.5);
    }

    // Bottom Round / Flicks pill shifted slightly left to stay 100% clear of bottom-right Gift/Chat buttons!
    if (isPort) {
      const pillY = actualH - 48;
      const scoreText = `ROUND ${s.round}   ·   YOU ${s.wins[mine]} : ${s.wins[rival]} RIVAL`;
      const detailText = `FIRST TO ${ROUND_WINS} WINS   ·   FLICK ${Math.min(s.flicks + (s.phase === 'launch' ? 1 : 0), MAX_FLICKS)}/${MAX_FLICKS}`;
      g.font = '900 15px system-ui, sans-serif';
      const pw = Math.min(W - 84, 390);
      const cx = W / 2 - 18;
      g.fillStyle = 'rgba(14, 10, 26, .92)';
      g.beginPath();
      if (g.roundRect) g.roundRect(cx - pw / 2, pillY - 24, pw, 48, 18); else g.rect(cx - pw / 2, pillY - 24, pw, 48);
      g.fill();
      g.strokeStyle = 'rgba(255, 210, 122, .65)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#ffe599';
      g.fillText(scoreText, cx, pillY - 7);
      g.font = '800 11.5px system-ui, sans-serif';
      g.fillStyle = '#cbd5e1';
      g.fillText(detailText, cx, pillY + 12);
    }
    g.restore();
  },
  draw(g, s, names, localSeats) {
    const transformScale = g.getTransform ? g.getTransform().a : 2;
    const actualH = Math.max(H, g.canvas.height / (transformScale || 2));
    const wood = g.createLinearGradient(0, 40, W, actualH);
    wood.addColorStop(0, '#7b5737'); wood.addColorStop(0.5, '#533920'); wood.addColorStop(1, '#8a6340');
    g.fillStyle = wood; g.fillRect(0, 0, W, actualH);
    g.strokeStyle = 'rgba(245,207,150,.22)'; g.lineWidth = 2;
    for (let y = 52; y < actualH; y += 38) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + 9, W * 0.7, y - 9, W, y); g.stroke(); }
    g.fillStyle = 'rgba(15,10,7,.25)'; g.fillRect(LEFT, TOP, RIGHT - LEFT, BOTTOM - TOP);
    g.strokeStyle = '#e8d0a8'; g.lineWidth = 3; g.strokeRect(LEFT, TOP, RIGHT - LEFT, BOTTOM - TOP);
    g.setLineDash([8, 10]); g.strokeStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(CX, TOP); g.lineTo(CX, BOTTOM); g.stroke(); g.setLineDash([]);
    s.pens.forEach((p, i) => {
      if (!p.alive && p.fell > 30) return;
      if (p.alive && s.phase === 'launch' && i === s.turn) {
        g.save(); g.strokeStyle = SEAT_COLORS[i]; g.globalAlpha = 0.55 + 0.35 * Math.sin(s.t * 0.15); g.lineWidth = 4;
        g.beginPath(); g.arc(p.x, p.y, PEN_HALF + 10, 0, Math.PI * 2); g.stroke(); g.restore();
      }
      g.save(); g.translate(p.x, p.y); g.rotate(p.angle);
      if (!p.alive) { const k = Math.max(0.2, 1 - p.fell / 30); g.scale(k, k); g.globalAlpha = k; }
      g.fillStyle = '#141414'; g.fillRect(-PEN_HALF - 2, -7, PEN_HALF * 2 + 4, 14);
      g.fillStyle = SEAT_COLORS[i]; g.fillRect(-PEN_HALF, -5, PEN_HALF * 2 - 7, 10);
      g.fillStyle = '#d7e2ea'; g.fillRect(-PEN_HALF + 7, -4, 5, 8);
      g.fillStyle = '#f2d8a4'; g.beginPath(); g.moveTo(PEN_HALF, -5); g.lineTo(PEN_HALF + 11, 0); g.lineTo(PEN_HALF, 5); g.fill();
      g.restore();
    });
    this.hud(g, s, names, localSeats);
  },
};
