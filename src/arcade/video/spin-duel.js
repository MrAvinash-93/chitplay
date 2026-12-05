/**
 * Spin Duel: launch a schoolyard spinning top with one fast swipe. Both players get three seconds;
 * the tops then battle in a shallow arena. First to three round wins takes the match.
 */
import { H, r1, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const LAUNCH_TICKS = 150;          // crisp 3-2-1 countdown (50 ticks per digit = 2.5s), then BOTH tops auto-launch & clash!
export const ARENA_RADIUS = 142;
export const ROUND_WINS = 3;
const TOP_RADIUS = 13, SPIN_TICKS = 780, RESULT_TICKS = 95, KO_MIN_TICKS = 300; // compact tops + guaranteed 5s+ battle before ring-out KO!
const CX = W / 2, CY = 221;
// responsive smash dash during battle: unlimited swipes with a snappy 0.65s recharge!
const APP = typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();
export const RUSHES = 99, RUSH_COOL = 38, RUSH_SPIN = 0.015;
// balanced bot power so player's aimed smashes feel rewarding and fair
const BOT_POWER = 0.58, BOT_AIM = 12;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function resetRound(s) {
  s.round += 1;
  s.phase = 'launch';
  s.launchLeft = LAUNCH_TICKS;
  s.phaseTicks = 0;
  s.simTicks = 0;
  s.lastRound = null;
  s.notice = null;
  s.tops = seats(s.n).map((seat) => ({
    seat, x: CX + (seat === 0 ? -68 : 68), y: CY, vx: 0, vy: 0,
    angle: seat ? Math.PI : 0, spin: 0, spinDir: seat ? -1 : 1,
    power: 0, launched: false, alive: true, actionWas: false, rushes: RUSHES, rushCool: 0,
    steerX: 0, steerY: 0, holdTicks: 0, peakMag: 0, lastSteerX: 0, lastSteerY: 0, hitStun: 0,
  }));
}

function finishRound(s, winner, reason) {
  const loser = winner < 0 ? -1 : 1 - winner;
  if (winner >= 0) {
    s.wins[winner] += 1;
    s.emptyRounds = 0;
    if (s.wins[winner] >= ROUND_WINS) s.done = true;
  } else {
    s.emptyRounds += 1;
    if (s.emptyRounds >= 3) s.done = true;
  }
  s.lastRound = { winner, loser, reason };
  s.phase = 'result';
  s.phaseTicks = 0;
  if (winner >= 0 && reason === 'knockout') s.ev.push({ k: 'cpcoin', seat: winner, combo: 2, n: 1 });
  s.ev.push({ k: 'round', seat: winner, victim: loser });
}

function launch(s, i, swipe) {
  const p = s.tops[i];
  if (s.phase !== 'launch' || p.launched) return false;
  let dx = Number.isFinite(swipe?.x) ? clamp(swipe.x, -1, 1) : (i ? -1 : 1);
  let dy = Number.isFinite(swipe?.y) ? clamp(swipe.y, -1, 1) : 0;
  const length = Math.hypot(dx, dy);
  if (length < 0.01) return false;
  dx /= length; dy /= length;
  const power = clamp(Number.isFinite(swipe?.power) ? swipe.power : 0.48, 0.12, 1);
  const speed = 110 + power * 185;
  p.launched = true;
  p.power = power;
  p.spin = 0.28 + power * 0.68;
  p.spinDir = dx * dy >= 0 ? 1 : -1;
  p.vx = r1(dx * speed);
  p.vy = r1(dy * speed);
  p.angle = Math.atan2(dy, dx);
  s.ev.push({ k: 'fire', seat: i });
  return true;
}

/** A smash dash during battle: swipe anywhere to slam your top that way! */
function rush(s, i, swipe) {
  const p = s.tops[i];
  if (p.rushCool > 0 || !p.alive) return false;
  let dx = clamp(Number(swipe.x) || 0, -1, 1), dy = clamp(Number(swipe.y) || 0, -1, 1);
  const l = Math.hypot(dx, dy);
  if (l < 0.01) return false;
  dx /= l; dy /= l;
  const kick = 200 + clamp(Number(swipe.power) || 0.65, 0.15, 1) * 215;
  p.vx = r1(p.vx * 0.45 + dx * kick); p.vy = r1(p.vy * 0.45 + dy * kick);
  p.spin = Math.max(0.14, p.spin - RUSH_SPIN);
  p.rushCool = RUSH_COOL;
  p.rushCount = (p.rushCount || 0) + 1;
  s.ev.push({ k: 'rush', seat: i });
  return true;
}

function winnerBySpin(s) {
  const score = (p) => p.spin * 0.75 + p.power * 0.12
    + (ARENA_RADIUS - Math.hypot(p.x - CX, p.y - CY)) / ARENA_RADIUS * 0.13;
  const a = score(s.tops[0]), b = score(s.tops[1]);
  return Math.abs(a - b) < 0.035 ? -1 : a > b ? 0 : 1;
}

function moveTop(s, p) {
  if (!p.alive || !p.launched) return;
  if (p.hitStun > 0) p.hitStun -= 1;
  const ox = p.x - CX, oy = p.y - CY, radius = Math.hypot(ox, oy) || 1;
  // Curved Beyblade stadium dish gently pulls both tops toward center so they keep clashing!
  const bowlPull = Math.min(185, radius * 1.25);
  p.vx += (-ox / radius) * bowlPull * TICK;
  p.vy += (-oy / radius) * bowlPull * TICK;
  p.vx += (-oy / radius) * p.spin * 34 * p.spinDir * TICK;
  p.vy += (ox / radius) * p.spin * 34 * p.spinDir * TICK;
  // Smooth laptop-touchpad 360-degree steering drive!
  const sm = Math.hypot(p.steerX || 0, p.steerY || 0);
  if (sm > 0.08) {
    const drive = 460;
    p.vx += p.steerX * drive * TICK;
    p.vy += p.steerY * drive * TICK;
    if (p.hitStun <= 0) {
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > 340) { p.vx = (p.vx / spd) * 340; p.vy = (p.vy / spd) * 340; }
    }
  }
  p.x += p.vx * TICK;
  p.y += p.vy * TICK;
  const dx = p.x - CX, dy = p.y - CY, distance = Math.hypot(dx, dy) || 1;
  const nx = dx / distance, ny = dy / distance;
  const radialSpeed = p.vx * nx + p.vy * ny;
  // Guaranteed 5-second clash window (KO_MIN_TICKS = 300) so rounds never end too fast — after 5s, hard smashes knock enemy out!
  if (distance > ARENA_RADIUS - TOP_RADIUS && radialSpeed > 168 && p.hitStun > 0 && s.simTicks > KO_MIN_TICKS) {
    p.alive = false;
    s.ev.push({ k: 'crash', seat: p.seat });
  } else if (distance > ARENA_RADIUS - TOP_RADIUS) {
    p.x = CX + nx * (ARENA_RADIUS - TOP_RADIUS);
    p.y = CY + ny * (ARENA_RADIUS - TOP_RADIUS);
    if (radialSpeed > 0) {
      p.vx -= nx * radialSpeed * 1.55;
      p.vy -= ny * radialSpeed * 1.55;
      p.spin = Math.max(0, p.spin - radialSpeed * 0.00008);
    }
  }
  p.vx *= 1 - 1.35 * TICK;
  p.vy *= 1 - 1.35 * TICK;
  p.spin = Math.max(0, p.spin - (0.024 + Math.hypot(p.vx, p.vy) * 0.000011) * TICK);
  p.angle += p.spin * p.spinDir * (11 + p.power * 8) * TICK;
  p.x = r1(p.x); p.y = r1(p.y); p.vx = r1(p.vx); p.vy = r1(p.vy);
  if (p.spin < 0.055 && Math.hypot(p.vx, p.vy) < 12) p.alive = false;
}

function collide(s) {
  const [a, b] = s.tops;
  if (!a?.alive || !b?.alive) return;
  const dx = b.x - a.x, dy = b.y - a.y, distance = Math.hypot(dx, dy) || 0.001;
  if (distance >= TOP_RADIUS * 2) return;
  const nx = dx / distance, ny = dy / distance;
  const overlap = TOP_RADIUS * 2 - distance;
  a.x -= nx * overlap * 0.5; a.y -= ny * overlap * 0.5;
  b.x += nx * overlap * 0.5; b.y += ny * overlap * 0.5;
  const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (relative >= 0) return;
  const aInto = Math.max(0, a.vx * nx + a.vy * ny);
  const bInto = Math.max(0, -(b.vx * nx + b.vy * ny));
  const impulse = -(1 + 0.92) * relative * 0.52;
  // Whoever charged harder pushes the defender further toward the danger rim!
  const aExtra = bInto > aInto + 45 ? 1.18 : 0.94;
  const bExtra = aInto > bInto + 45 ? 1.18 : 0.94;
  a.vx -= impulse * nx * aExtra; a.vy -= impulse * ny * aExtra;
  b.vx += impulse * nx * bExtra; b.vy += impulse * ny * bExtra;
  a.spin = Math.max(0, a.spin - impulse * 0.00040 * aExtra);
  b.spin = Math.max(0, b.spin - impulse * 0.00040 * bExtra);
  if (impulse > 90) {
    a.hitStun = Math.max(a.hitStun || 0, bInto >= aInto ? 52 : 34);
    b.hitStun = Math.max(b.hitStun || 0, aInto >= bInto ? 52 : 34);
  }
  if (s.t - s.lastHitAt > 12) {
    s.lastHitAt = s.t;
    s.hitAt = s.t;
    s.hitX = (a.x + b.x) * 0.5;
    s.hitY = (a.y + b.y) * 0.5;
    const victim = a.spin < b.spin ? 0 : b.spin < a.spin ? 1 : (a.power < b.power ? 0 : 1);
    s.ev.push({ k: 'hit', victim, seat: 1 - victim });
  }
}

export default {
  hint: 'Slide on the touchpad below to steer your top & clash — tap or flick for Smash!',
  noWait: true,
  analog: true,
  pad: [['u', 'Up'], ['d', 'Down'], ['l', 'Left'], ['r', 'Right'], ['a', 'Smash']],
  init({ n, seed }) {
    const s = { n, seed, t: 0, ev: [], wins: seats(n).map(() => 0), round: 0, emptyRounds: 0, done: false, lastHitAt: -99 };
    resetRound(s);
    return s;
  },
  step(s, inputs) {
    s.t += 1;
    s.tops.forEach((p, i) => {
      const input = inputs[i] || {};
      const ix = clamp(Number.isFinite(input.x) ? input.x : ((input.r ? 1 : 0) - (input.l ? 1 : 0)), -1, 1);
      const iy = clamp(Number.isFinite(input.y) ? input.y : ((input.d ? 1 : 0) - (input.u ? 1 : 0)), -1, 1);
      const mag = Math.hypot(ix, iy);

      if (s.phase === 'spin' && p.alive) {
        p.steerX = ix;
        p.steerY = iy;
        // Track quick flicks on touchpad -> fires a Smash Dash automatically on lift!
        if (mag > 0.15) {
          p.holdTicks = (p.holdTicks || 0) + 1;
          if (mag >= (p.peakMag || 0)) {
            p.peakMag = mag;
            p.lastSteerX = ix / mag;
            p.lastSteerY = iy / mag;
          }
        } else if (p.holdTicks > 0) {
          if (p.holdTicks <= 16 && (p.peakMag || 0) >= 0.45 && p.rushCool <= 0) {
            rush(s, i, { x: p.lastSteerX, y: p.lastSteerY, power: Math.min(1, p.peakMag) });
          }
          p.holdTicks = 0; p.peakMag = 0;
        }
        // Quick tap / Smash button -> instant auto-aim Smash Dash straight into opponent!
        if (input.a && !p.actionWas && p.rushCool <= 0) {
          const target = s.tops[1 - i];
          const dx = mag > 0.25 ? ix : (target ? target.x - p.x : (i ? -1 : 1));
          const dy = mag > 0.25 ? iy : (target ? target.y - p.y : 0);
          const d = Math.hypot(dx, dy) || 1;
          rush(s, i, { x: dx / d, y: dy / d, power: 0.85 });
        }
      } else {
        p.steerX = 0; p.steerY = 0; p.holdTicks = 0; p.peakMag = 0;
      }
      p.actionWas = !!input.a;
    });

    if (s.phase === 'launch') {
      s.launchLeft -= 1;
      s.phaseTicks += 1;
      // Rev both tops faster and faster during 3, 2, 1 countdown!
      const prog = 1 - Math.max(0, s.launchLeft) / LAUNCH_TICKS;
      s.tops.forEach((p) => {
        p.spin = 0.20 + prog * 0.72;
        p.angle += p.spin * p.spinDir * (8 + prog * 18) * TICK;
      });
      // When 3, 2, 1 finishes -> BOTH tops auto-launch straight into each other for an immediate CLASH!
      if (s.launchLeft <= 0) {
        const skew = ((s.round % 2 ? 1 : -1) * 0.08);
        s.tops.forEach((p, i) => {
          const dirX = i === 0 ? 1 : -1;
          const dirY = i === 0 ? skew : -skew * 0.7;
          const pwr = i === 0 ? 0.80 : (0.72 + ((s.round % 3) * 0.04));
          launch(s, i, { x: dirX, y: dirY, power: pwr });
        });
        s.phase = 'spin'; s.phaseTicks = 0; s.simTicks = 0;
      }
      return;
    }
    if (s.phase === 'spin') {
      s.simTicks += 1;
      s.phaseTicks += 1;
      s.tops.forEach((p) => { if (p.rushCool > 0) p.rushCool -= 1; moveTop(s, p); });
      collide(s);
      const alive = s.tops.filter(p => p.alive);
      if (alive.length < 2) finishRound(s, alive[0]?.seat ?? -1, 'knockout');
      else if (s.simTicks >= SPIN_TICKS) finishRound(s, winnerBySpin(s), 'spin-down');
      return;
    }
    if (s.phase === 'result' && !s.done) {
      s.phaseTicks += 1;
      if (s.notice && s.t > s.notice.until) s.notice = null;
      if (s.phaseTicks >= RESULT_TICKS) resetRound(s);
    }
  },
  over(s) {
    return s.done ? { scores: s.wins.slice(), winners: s.wins.map((v, i) => v === Math.max(...s.wins) ? i : -1).filter(i => i >= 0) } : null;
  },
  score: (s, seat) => s.wins?.[seat] || 0,
  bot(s, seat) {
    const p = s.tops[seat];
    if (s.phase !== 'spin' || s.simTicks <= 28 || !p?.alive) return {};
    const foe = s.tops[1 - seat];
    if (!foe?.alive) return {};
    const dx = foe.x - p.x, dy = foe.y - p.y + Math.sin(s.t * 0.08 + seat) * (APP ? BOT_AIM : 14);
    const d = Math.hypot(dx, dy) || 1;
    const steerScale = 0.56 + ((s.round + seat) % 3) * 0.06;
    const smash = p.rushCool <= 0 && (s.t + seat * 17) % 72 === 0;
    return { x: (dx / d) * steerScale, y: (dy / d) * steerScale, a: smash };
  },
  hud(g, s, names) {
    scoreBar(g, s.wins.map((v, i) => [names[i] || `P${i + 1}`, `${v}/${ROUND_WINS}`, SEAT_COLORS[i]]));
    const transformScale = g.getTransform ? g.getTransform().a : 2;
    const actualH = g.canvas.height / (transformScale || 2);
    const isPort = actualH > H;

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';

    // Top Battle Banner cleanly below DOM You vs Opponent strip (y = 252 in portrait)
    const bannerY = isPort ? 252 : 56;
    const meTop = s.tops[0];
    let text = '', accent = '#ffd27a';
    if (s.phase === 'launch') {
      const cdNum = Math.min(3, Math.max(1, Math.ceil(s.launchLeft / (LAUNCH_TICKS / 3))));
      text = `🔥 ROUND ${s.round} · STARTING IN ${cdNum}…`;
      accent = cdNum === 1 ? '#4ade80' : cdNum === 2 ? '#fb923c' : '#ffd23f';
    } else if (s.phase === 'spin') {
      const ready = meTop?.alive && meTop.rushCool <= 0;
      text = ready ? `🕹️ SLIDE ANYWHERE TO MOVE · TAP TO SMASH! · ${Math.max(0, Math.ceil((SPIN_TICKS - s.simTicks) / 60))}s` : `🌀 STEERING · SMASH RECHARGING… · ${Math.max(0, Math.ceil((SPIN_TICKS - s.simTicks) / 60))}s`;
      accent = ready ? '#4ade80' : '#38bdf8';
    } else if (s.lastRound?.winner >= 0) {
      const ko = s.lastRound.reason === 'knockout';
      const youWon = s.lastRound.winner === 0;
      text = ko
        ? (youWon ? '💥 KNOCKOUT! YOU WIN +1 · 🪙+1 CP' : `😵 ${names[1] || 'OPPONENT'} KNOCKED YOU OUT!`)
        : (youWon ? '🏆 YOU OUT-SPUN THEM! +1' : `🏆 ${names[1] || 'OPPONENT'} WINS ROUND ${s.round}`);
      accent = youWon ? '#4ade80' : '#ff6b5b';
    } else {
      text = '🤝 DRAW ROUND · TRY AGAIN!';
      accent = '#ffd23f';
    }

    g.font = '900 15.5px system-ui, sans-serif';
    const bw = Math.min(W - 24, Math.max(260, g.measureText(text).width + 30));
    g.fillStyle = 'rgba(12, 16, 30, .88)';
    g.beginPath();
    if (g.roundRect) g.roundRect((W - bw) / 2, bannerY - 17, bw, 34, 17); else g.rect((W - bw) / 2, bannerY - 17, bw, 34);
    g.fill();
    g.strokeStyle = accent; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#ffffff';
    g.fillText(text, W / 2, bannerY + 0.5);

    // Clear YOU vs OPPONENT Spin Power + Smash Ready bars cleanly below banner
    const subY = isPort ? 298 : 94;
    s.tops.forEach((p, i) => {
      const cx = i ? W - 155 : 155;
      const cardW = 248, cardH = 36;
      const cx0 = cx - cardW / 2, cy0 = subY - cardH / 2;
      g.fillStyle = 'rgba(12, 16, 30, .82)';
      g.beginPath();
      if (g.roundRect) g.roundRect(cx0, cy0, cardW, cardH, 12); else g.rect(cx0, cy0, cardW, cardH);
      g.fill();
      g.strokeStyle = SEAT_COLORS[i]; g.lineWidth = 1.4; g.stroke();

      const who = i === 0 ? 'YOU (GOLD RING)' : (names[1] || 'OPPONENT').toUpperCase();
      if (s.phase === 'launch') {
        g.font = '800 12px system-ui, sans-serif';
        g.fillStyle = i === 0 ? '#ffd27a' : '#93c5fd';
        g.fillText(i === 0 ? '🌀 YOU · REVVING UP!' : `🌀 ${(names[1] || 'BOT').toUpperCase().slice(0, 9)} · READY`, cx, subY + 0.5);
      } else {
        const pct = Math.max(0, Math.min(1, p.spin / 0.96));
        const barX = cx0 + 12, barW = 132, barY = subY + 5;
        g.font = '800 10px system-ui, sans-serif';
        g.textAlign = 'left';
        g.fillStyle = i === 0 ? '#ffd27a' : '#93c5fd';
        g.fillText(`${who.slice(0, 12)} · ${Math.round(pct * 100)}%`, barX, subY - 6);
        g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(barX, barY, barW, 5);
        g.fillStyle = pct > 0.45 ? '#4ade80' : pct > 0.2 ? '#ffd23f' : '#ff4d4d';
        g.fillRect(barX, barY, barW * pct, 5);
        g.textAlign = 'right';
        g.font = '800 11.5px system-ui, sans-serif';
        const dashReady = p.alive && p.rushCool <= 0;
        g.fillStyle = dashReady ? '#4ade80' : '#94a3b8';
        g.fillText(dashReady ? '⚡ READY' : '⏳ WAIT', cx0 + cardW - 10, subY + 1);
        g.textAlign = 'center';
      }
    });

    // Big dramatic 3 -> 2 -> 1 -> CLASH! center countdown right over the stadium
    const centerY = isPort ? actualH * 0.48 : H * 0.50;
    if (s.phase === 'launch' && s.launchLeft > 0) {
      const step = LAUNCH_TICKS / 3;
      const cdNum = Math.min(3, Math.max(1, Math.ceil(s.launchLeft / step)));
      const frac = ((s.launchLeft - 1) % step) / step;
      const pop = 1 + frac * 0.42;
      const ringCol = cdNum === 1 ? '#4ade80' : cdNum === 2 ? '#fb923c' : '#ffd23f';

      g.save();
      g.translate(W / 2, centerY);
      g.fillStyle = 'rgba(10, 14, 28, .78)';
      g.beginPath(); g.arc(0, 0, 62, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 7;
      g.beginPath(); g.arc(0, 0, 56, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = ringCol; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.arc(0, 0, 56, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); g.stroke();

      g.scale(pop, pop);
      g.font = '900 72px system-ui, sans-serif';
      g.shadowColor = ringCol; g.shadowBlur = 20;
      g.fillStyle = '#ffffff';
      g.fillText(String(cdNum), 0, 3);
      g.restore();

      const subTxt = 'GET READY · AUTO CLASH!';
      g.font = '900 13px system-ui, sans-serif';
      const sw = g.measureText(subTxt).width + 26;
      g.fillStyle = 'rgba(10, 14, 28, .85)';
      g.beginPath();
      if (g.roundRect) g.roundRect((W - sw) / 2, centerY + 72, sw, 26, 13); else g.rect((W - sw) / 2, centerY + 72, sw, 26);
      g.fill();
      g.strokeStyle = ringCol; g.lineWidth = 1.4; g.stroke();
      g.fillStyle = '#fff5cc';
      g.fillText(subTxt, W / 2, centerY + 85.5);
    } else if (s.phase === 'spin' && s.simTicks < 38) {
      const fade = 1 - s.simTicks / 38;
      const sc = 0.85 + (1 - fade) * 0.45;
      g.save();
      g.globalAlpha = Math.min(1, fade * 1.6);
      g.translate(W / 2, centerY - 24);
      g.scale(sc, sc);
      g.font = '900 46px system-ui, sans-serif';
      g.shadowColor = '#ffd23f'; g.shadowBlur = 24;
      g.lineWidth = 6; g.strokeStyle = 'rgba(10,14,28,.9)';
      g.strokeText('💥 CLASH!', 0, 0);
      g.fillStyle = '#ffd23f';
      g.fillText('💥 CLASH!', 0, 0);
      g.restore();
    }

    // Bottom Best-of-5 series pill cleanly above Gesture bar (clear of bottom-right Gift/Chat icons on left/center)
    // Screen stays clean with zero rectangle overlay — slide anywhere outside the stadium to steer smoothly!
    if (isPort) {
      const pillY = actualH - 46;
      const pTxt = `ROUND ${s.round} · FIRST TO ${ROUND_WINS} (${s.wins[0]} - ${s.wins[1]})`;
      g.font = '800 11.5px system-ui, sans-serif';
      const pw = Math.max(190, g.measureText(pTxt).width + 26);
      g.fillStyle = 'rgba(12, 16, 30, .82)';
      g.beginPath();
      if (g.roundRect) g.roundRect((W - pw) / 2 - 20, pillY - 13, pw, 26, 13); else g.rect((W - pw) / 2 - 20, pillY - 13, pw, 26);
      g.fill();
      g.strokeStyle = 'rgba(255, 210, 122, .45)'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#ffe599';
      g.fillText(pTxt, W / 2 - 20, pillY + 0.5);
    }
    g.restore();
  },
  draw(g, s, names) {
    const wood = g.createLinearGradient(0, 40, W, H);
    wood.addColorStop(0, '#725034'); wood.addColorStop(0.5, '#3e291b'); wood.addColorStop(1, '#805a36');
    g.fillStyle = wood; g.fillRect(0, 34, W, H - 34);
    g.strokeStyle = 'rgba(240,190,120,.16)'; g.lineWidth = 2;
    for (let y = 52; y < H; y += 34) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y - 9, W * 0.7, y + 9, W, y); g.stroke(); }
    const bowl = g.createRadialGradient(CX, CY - 16, 20, CX, CY, ARENA_RADIUS + 8);
    bowl.addColorStop(0, '#7b8795'); bowl.addColorStop(0.76, '#374250'); bowl.addColorStop(1, '#202732');
    g.fillStyle = bowl; g.beginPath(); g.arc(CX, CY, ARENA_RADIUS + 8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#d7e1eb'; g.lineWidth = 8; g.beginPath(); g.arc(CX, CY, ARENA_RADIUS, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 2; g.beginPath(); g.arc(CX, CY, ARENA_RADIUS * 0.56, 0, Math.PI * 2); g.stroke();
    s.tops.forEach((p, i) => {
      if (!p.alive) return;
      g.save(); g.translate(p.x, p.y); g.rotate(p.angle);
      g.fillStyle = SEAT_COLORS[i]; g.shadowColor = SEAT_COLORS[i]; g.shadowBlur = 18;
      g.beginPath(); g.moveTo(20, 0); g.lineTo(-8, -15); g.lineTo(-3, 0); g.lineTo(-8, 15); g.closePath(); g.fill();
      g.shadowBlur = 0; g.fillStyle = '#ffe8a0'; g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fill();
      g.restore();
    });
    this.hud(g, s, names);
  },
};
