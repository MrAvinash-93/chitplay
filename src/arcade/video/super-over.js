/**
 * Super Over Cricket: High-energy 3D 1v1 Cricket Duel (Super Over / 2 Overs / 5 Overs).
 * Innings 1: Seat 0 bats vs Seat 1 bowls. Innings 2: Seat 1 chases the target vs Seat 0 bowls!
 * Batting: Tap LEG (◀) / LOFT (🏏) / OFF (▶) right as the ball hits the glowing sweet spot!
 * Bowling: Pick FAST (🔥) / YORKER (🎯) / SPIN (🌀) to deceive the batter and shatter LED stumps!
 * Fully synced for Solo vs AI Bot (Easy/Normal/Hard), Arena 1v1, Online Public Tables & Friends Rooms.
 */
import { H, r1, rnd, scoreBar, SEAT_COLORS, TICK, W } from './lib.js?v=20261120-0817';

export const CRICKET_MODES = {
  '1over': { label: 'SUPER OVER', balls: 6, wickets: 2 },
  '2over': { label: '2 OVERS', balls: 12, wickets: 3 },
  '5over': { label: '5 OVERS', balls: 30, wickets: 5 },
  target:  { label: 'TARGET CHASE', balls: 6, wickets: 2 },
};

export const DELIVERIES = {
  fast:     { id: 'fast',     label: '🔥 FAST',     note: 'Pace + seam', kph: 151, dur: 55, bounceP: 0.68, swing: 0.08, arc: 0.34, col: '#ff4d4d', trail: '#ff8a65', spin: 18 },
  outswing: { id: 'outswing', label: '🌪️ OUTSWING', note: 'Late away swing', kph: 139, dur: 61, bounceP: 0.66, swing: 0.34, arc: 0.46, col: '#f97316', trail: '#fdba74', spin: 24 },
  yorker:   { id: 'yorker',   label: '🎯 YORKER',   note: 'Full + stump attack', kph: 143, dur: 62, bounceP: 0.86, swing: 0.04, arc: 0.24, col: '#ffd23f', trail: '#fef08a', spin: 14 },
  legspin:  { id: 'legspin',  label: '🌀 LEG SPIN', note: 'Big leg-break', kph: 92, dur: 82, bounceP: 0.58, swing: 0.52, arc: 0.88, col: '#38bdf8', trail: '#7dd3fc', spin: 46 },
  offspin:  { id: 'offspin',  label: '↪ OFF SPIN',  note: 'Drift + off-break', kph: 88, dur: 86, bounceP: 0.56, swing: -0.44, arc: 0.82, col: '#c084fc', trail: '#e9d5ff', spin: -42 },
};

const AI_LEVELS = {
  easy:   { label: '🟢 EASY',   col: '#4ade80', batErr: 0.165, missRate: 0.28, smartBowl: 0.35 },
  normal: { label: '🟡 NORMAL', col: '#ffd23f', batErr: 0.115, missRate: 0.16, smartBowl: 0.60 },
  hard:   { label: '🔴 HARD',   col: '#ff5a5f', batErr: 0.068, missRate: 0.07, smartBowl: 0.88 },
};

const r3 = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SWEET_P = 0.84;
const CHOOSE_AFK = 60 * 25; // Never auto-bowls while player aims (25s safety only for AFK online!)
const RUNUP_TICKS = 30;
const BREAK_TICKS = 135;

function rrect(g, x, y, w, h, rad) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, rad);
  else g.rect(x, y, w, h);
}

function resetBall(s) {
  s.phase = 'choose';
  s.phaseT = s.t;
  s.deliv = null;
  s.ballLine = 0;         // -1 leg, 0 middle, +1 off
  s.ballDir = 1;          // spin/swing sign
  s.ballP = 0;
  s.ballDur = 48;
  s.swung = false;
  s.swingAt = -999;
  s.swingDir = 0;         // -1 leg, 0 straight, +1 off
  s.aimDir = 0;           // batter's chosen shot direction (-1 leg / 0 mid / +1 off)
  s.bowlAim = 0;          // bowler's chosen pitch line (-1 leg / 0 stumps / +1 off)
  s.bowlPower = 0.78;     // release strength from the bowling swipe
  s.deliveryKph = 0;
  s.swingTiming = 0;      // signed (p - SWEET_P)
  s.timingLabel = '';     // 'PERFECT!' / 'GREAT!' / 'EARLY' / 'LATE'
  s.shotKind = '';        // '6','4','2','1','0','bowled','caught'
  s.stumpsBroken = false;
  s.bailsAt = -999;
  s.contactAt = -999;
  s.hitX = 0; s.hitY = 0.65; s.hitZ = 0;
  s.hitVx = 0; s.hitVy = 0; s.hitVz = 0;
  s.flightDur = 64;
  s.batImpact = 0;
  s.lastPower = 0;
  s.lastShotType = '';
  s.prevBtn = [0, 0];
  s.aiPlan = null;
}

function startDelivery(s, kind) {
  const d = DELIVERIES[kind] || DELIVERIES.fast;
  const power = clamp(Number(s.bowlPower) || 0.78, 0.25, 1);
  s.deliv = d.id;
  s.bowlPower = power;
  s.deliveryKph = Math.round(d.kph * (0.84 + power * 0.20));
  s.ballDur = Math.max(38, Math.round(d.dur / (0.84 + power * 0.20)));
  s.ballP = 0;
  // Continuous smooth bowler line (-1 leg .. 0 stumps .. +1 off)
  s.ballLine = r3(clamp(s.bowlAim || 0, -1, 1));
  s.ballDir = d.id === 'offspin' ? -1 : Math.abs(s.ballLine) > 0.2 ? -Math.sign(s.ballLine) : (rnd(s) < 0.5 ? -1 : 1);
  s.phase = 'runup';
  s.phaseT = s.t;
  s.ev.push({ k: 'fire', seat: s.bowlSeat });
}

function recordOutcome(s, kind, runs, label, col, timingDelta, shotDir) {
  const b = s.batSeat;
  const w = s.bowlSeat;
  const quality = Math.abs(timingDelta ?? 0) <= 0.118;
  if (quality && runs >= 4) {
    s.streak[b] = (s.streak[b] || 0) + 1;
    s.bestStreak[b] = Math.max(s.bestStreak[b] || 0, s.streak[b]);
    s.momentum[b] = Math.min(100, (s.momentum[b] || 0) + (runs === 6 ? 18 : 12));
  } else {
    s.streak[b] = runs >= 1 ? Math.min(1, s.streak[b] || 0) : 0;
    s.momentum[b] = Math.max(0, (s.momentum[b] || 0) - (kind === 'bowled' || kind === 'caught' ? 28 : 7));
  }
  s.shotKind = kind;
  s.phase = 'flight';
  s.phaseT = s.t;
  s.balls[b] += 1;
  s.runs[b] += runs;
  const isOut = kind === 'bowled' || kind === 'caught';
  if (isOut) s.wickets[b] += 1;
  const tag = isOut ? 'W' : (runs === 0 ? '•' : String(runs));
  s.log[b].push(tag);
  if (s.log[b].length > 36) s.log[b].shift();

  s.popAt = s.t;
  s.popTxt = label;
  s.popCol = col;
  s.flightDur = kind === '2' ? 98 : (kind === '1' ? 76 : ((kind === '6' || kind === '4' || isOut) ? 84 : 54));
  if (s.streak[b] >= 2 && runs >= 4 && quality) {
    s.ev.push({ k: 'star', seat: b, combo: s.streak[b] });
    label = `${label} · 🔥 ${s.streak[b]}x HOT STREAK`;
  }

  // Compute crisp 3D ball trajectory for the 3D broadcast stadium view
  const sideAngle = shotDir * 0.56 + (timingDelta * 0.8) + (rnd(s) - 0.5) * 0.14;
  if (kind === '6') {
    const spd = 25.5 + rnd(s) * 4.0;
    s.hitX = r3(s.ballLine * 0.24); s.hitY = 0.72; s.hitZ = 0.1;
    s.hitVx = r3(Math.sin(sideAngle) * spd);
    s.hitVy = r3(14.5 + rnd(s) * 2.5);
    s.hitVz = r3(-Math.cos(sideAngle) * spd);
    s.sixes[b] += 1;
    s.sixAt = s.t;
    s.ev.push({ k: 'cpcoin', seat: b, combo: 4, n: 1 });
  } else if (kind === '4') {
    const spd = 22.0 + rnd(s) * 3.0;
    s.hitX = r3(s.ballLine * 0.24); s.hitY = 0.52; s.hitZ = 0.1;
    s.hitVx = r3(Math.sin(sideAngle) * spd);
    s.hitVy = r3(3.4 + rnd(s) * 1.6);
    s.hitVz = r3(-Math.cos(sideAngle) * spd);
    s.fours[b] += 1;
    s.fourAt = s.t;
    s.ev.push({ k: 'star', seat: b, combo: 3 });
  } else if (kind === '2' || kind === '1') {
    const spd = (kind === '2' ? 14.5 : 10.5) + rnd(s) * 2.0;
    s.hitX = r3(s.ballLine * 0.22); s.hitY = 0.45; s.hitZ = 0.1;
    s.hitVx = r3(Math.sin(sideAngle) * spd);
    s.hitVy = r3(2.8 + rnd(s) * 1.4);
    s.hitVz = r3(-Math.cos(sideAngle) * spd);
    s.ev.push({ k: 'star', seat: b, combo: 1 });
  } else if (kind === 'caught') {
    const spd = 8.5 + rnd(s) * 2.5;
    s.hitX = r3(s.ballLine * 0.22); s.hitY = 0.75; s.hitZ = 0.1;
    s.hitVx = r3(Math.sin(sideAngle) * spd);
    s.hitVy = r3(11.5);
    s.hitVz = r3(-Math.cos(sideAngle) * spd);
    s.wicketAt = s.t;
    s.ev.push({ k: 'hit', seat: w, victim: b });
    s.ev.push({ k: 'cpcoin', seat: w, combo: 3, n: 1 });
  } else if (kind === 'bowled') {
    s.stumpsBroken = true;
    s.bailsAt = s.t;
    s.wicketAt = s.t;
    s.hitX = 0; s.hitY = 0.45; s.hitZ = 0.65;
    s.hitVx = r3((rnd(s) - 0.5) * 3.5);
    s.hitVy = r3(3.2);
    s.hitVz = r3(6.5);
    s.ev.push({ k: 'smash', seat: w });
    s.ev.push({ k: 'hit', seat: w, victim: b });
    s.ev.push({ k: 'cpcoin', seat: w, combo: 4, n: 1 });
  } else {
    // Dot ball passes straight to wicketkeeper
    s.hitX = r3(s.ballLine * 0.34); s.hitY = 0.52; s.hitZ = 0.3;
    s.hitVx = r3(s.ballLine * 0.8); s.hitVy = 0.6; s.hitVz = 9.5;
    s.ev.push({ k: 'pass', seat: w });
  }
}

function finishBall(s) {
  const b = s.batSeat;
  const chased = s.innings === 1 && s.runs[b] >= s.target;
  const innOver = chased || s.wickets[b] >= s.maxWickets || s.balls[b] >= s.maxBalls;
  if (!innOver) {
    resetBall(s);
    return;
  }
  if (s.innings === 0) {
    s.target = s.runs[b] + 1;
    s.phase = 'break';
    s.phaseT = s.t;
    s.popAt = s.t;
    s.popTxt = `🎯 TARGET: ${s.target} RUNS!`;
    s.popCol = '#ffd23f';
    s.ev.push({ k: 'level', seat: -1, level: 2, name: `TARGET ${s.target}` });
    return;
  }
  s.phase = 'done';
  s.done = true;
}

export function ballPosAt(s, p) {
  const d = DELIVERIES[s.deliv] || DELIVERIES.fast;
  const bp = d.bounceP;
  const z = -15.5 * (1 - p);
  let x, y;
  if (p <= bp) {
    const f = p / Math.max(0.01, bp);
    x = s.ballDir * 0.44 * (1 - f) + s.ballLine * 0.32 * f;
    y = 2.05 * (1 - f) + 0.11 * f + Math.sin(f * Math.PI) * d.arc;
  } else {
    const f = (p - bp) / Math.max(0.01, 1 - bp);
    const bounceX = s.ballLine * 0.32;
    const turn = d.swing * s.ballDir * f;
    x = bounceX + turn;
    const bounceH = d.id === 'yorker' ? 0.18 : (d.id === 'legspin' || d.id === 'offspin' ? 0.88 : d.id === 'outswing' ? 0.62 : 0.72);
    y = 0.11 + Math.sin(Math.min(1, f * 0.92) * Math.PI * 0.72) * bounceH;
  }
  return { x, y, z };
}

export default {
  hint: 'Swipe on screen to Hit or Bowl!',
  noWait: true,
  cricketControls: true,
  pad: [['l', '◀'], ['u', '🏏'], ['a', '⚾'], ['r', '▶']],
  init({ seed, level = 'normal', style = '1over' }) {
    const m = CRICKET_MODES[style] || CRICKET_MODES['1over'];
    const targetMode = style === 'target';
    const targetBase = { easy: 9, normal: 13, hard: 17 }[level] || 13;
    const targetVariation = Math.abs(Math.floor(seed / 17)) % 3 - 1;
    const s = {
      n: 2,
      seed,
      level: AI_LEVELS[level] ? level : 'normal',
      style: CRICKET_MODES[style] ? style : '1over',
      targetMode,
      modeLabel: m.label,
      maxBalls: m.balls,
      maxWickets: m.wickets,
      t: 0,
      innings: targetMode ? 1 : 0,
      batSeat: 0,
      bowlSeat: 1,
      runs: [0, 0],
      wickets: [0, 0],
      balls: [0, 0],
      sixes: [0, 0],
      fours: [0, 0],
      log: [[], []],
      target: targetMode ? Math.max(6, targetBase + targetVariation) : 0,
      done: false,
      ev: [],
      popAt: -999, popTxt: '', popCol: '#ffd23f',
      sixAt: -999, fourAt: -999, wicketAt: -999,
      streak: [0, 0], bestStreak: [0, 0], momentum: [0, 0],
    };
    resetBall(s);
    return s;
  },
  score: (s, seat) => s.runs?.[seat] ?? 0,
  step(s, inputs) {
    s.t += 1;
    if (s.done) return;

    const readEdge = (seat) => {
      const inp = inputs[seat] || {};
      const mask = (inp.l ? 1 : 0) | (inp.a ? 2 : 0) | (inp.r ? 4 : 0) | (inp.u ? 8 : 0);
      const prev = s.prevBtn[seat] || 0;
      s.prevBtn[seat] = mask;
      const fresh = mask & ~prev;
      if (fresh & 2) return 'a'; // LOFT / YORKER
      if (fresh & 8) return 'u'; // GROUND SHOT / FAST
      if (fresh & 1) return 'l'; // LEG AIM / FAST
      if (fresh & 4) return 'r'; // OFF AIM / SPIN
      return null;
    };

    const batInp = inputs[s.batSeat] || {};
    if (Number.isFinite(batInp.x)) s.aimDir = r3(clamp(batInp.x, -1, 1));
    else if (batInp.l) s.aimDir = -1;
    else if (batInp.r) s.aimDir = 1;
    else if (batInp.d) s.aimDir = 0;

    // Smooth continuous Bowler Pitch Line Aiming (-1 .. +1) by dragging right on the 3D pitch!
    const bowlInp = inputs[s.bowlSeat] || {};
    if (s.phase === 'choose' && Number.isFinite(bowlInp.x)) {
      s.bowlAim = r3(clamp(bowlInp.x, -1, 1));
    }

    const batPress = readEdge(s.batSeat);
    const bowlPress = readEdge(s.bowlSeat);
    const since = s.t - s.phaseT;

    if (s.phase === 'break') {
      if (since >= BREAK_TICKS) {
        s.innings = 1;
        s.batSeat = 1;
        s.bowlSeat = 0;
        resetBall(s);
      }
      return;
    }

    if (s.phase === 'choose') {
      if (bowlPress) {
        s.bowlPower = clamp(Number(bowlInp.bowlPower) || s.bowlPower || 0.78, 0.25, 1);
        const pick = DELIVERIES[bowlInp.delivery] ? bowlInp.delivery : (bowlPress === 'l' ? 'fast' : (bowlPress === 'r' ? 'legspin' : bowlPress === 'u' ? 'outswing' : 'yorker'));
        startDelivery(s, pick);
        return;
      }
      // Never auto-bowl quickly! Only 25s safety fallback for AFK online disconnects
      if (since >= CHOOSE_AFK) {
        const keys = Object.keys(DELIVERIES);
        s.bowlPower = 0.78;
        startDelivery(s, keys[Math.floor(rnd(s) * keys.length)]);
      }
      return;
    }

    if (s.phase === 'runup') {
      if (since >= RUNUP_TICKS) {
        s.phase = 'pitch';
        s.phaseT = s.t;
        s.ballP = 0;
      }
      return;
    }

    if (s.phase === 'pitch') {
      s.ballP = r3((s.t - s.phaseT) / s.ballDur);

      // Bat swings on SHOT ('u') or LOFT ('a'); direction comes from aimDir (-1 Leg / 0 Straight / +1 Off)
      const swingType = batPress === 'a' ? 'loft' : (batPress === 'u' ? 'shot' : null);
      if (!s.swung && swingType) {
        const shotPower = clamp(Number(batInp.shotPower) || 0.68, 0.12, 1);
        const requestedType = batInp.shotType;
        const effectiveSwing = requestedType === 'ground' ? 'shot' : requestedType === 'loft' ? 'loft' : swingType;
        s.swung = true;
        s.batImpact = shotPower;
        s.lastPower = shotPower;
        s.lastShotType = effectiveSwing === 'loft' ? 'LOFT' : 'GROUND';
        s.swingAt = s.t;
        s.swingDir = s.aimDir || 0;
        const signed = s.ballP - SWEET_P;
        s.swingTiming = r3(signed);

        // Direction alignment bonus (matching pitch line makes sweet-spot even more forgiving!)
        const aligned = Math.abs(s.swingDir - s.ballLine) < 0.45 ? 0.040 : 0.018;
        const speedPressure = (DELIVERIES[s.deliv]?.kph || 140) / 151;
        const err = Math.max(0, Math.abs(signed) - aligned + (speedPressure - 1) * 0.012);
        s.timingLabel = err <= 0.118 ? '★ PERFECT! · PURE TIMING'
          : err <= 0.205 ? '⚡ GREAT!'
          : (signed < 0 ? 'EARLY' : 'LATE');

        if (s.ballP < 0.38) {
          s.timingLabel = '⏪ WAIT FOR GOLD ZONE!';
          s.popAt = s.t;
          s.popTxt = '⏳ WAIT FOR GOLD ZONE!';
          s.popCol = '#fde047';
          s.ev.push({ k: 'flap', seat: s.batSeat });
        } else if (effectiveSwing === 'loft') {
          s.contactAt = s.t;
          // Generous, fun timing so players smash satisfying SIXES & FOURS!
          if (err <= 0.118) {
            if (shotPower >= 0.68) recordOutcome(s, '6', 6, '💥 MAXIMUM SIX! +6 · 🪙+1 CP', '#ffd23f', signed, s.swingDir);
            else if (shotPower >= 0.34) recordOutcome(s, '4', 4, '⚡ TIMED FOUR! +4', '#38f9d7', signed, s.swingDir);
            else recordOutcome(s, '2', 2, '🏏 SOFT LOFT · 2 RUNS!', '#86efac', signed, s.swingDir);
            return;
          } else if (err <= 0.205) {
            recordOutcome(s, '4', 4, '⚡ LOFTED FOUR! +4', '#38f9d7', signed, s.swingDir);
            return;
          } else if (err <= 0.285) {
            recordOutcome(s, '2', 2, '🏏 2 RUNS!', '#86efac', signed, s.swingDir);
            return;
          } else if (err <= 0.345) {
            recordOutcome(s, '1', 1, '🏏 SAFE SINGLE +1', '#e2e8f0', signed, s.swingDir);
            return;
          } else {
            recordOutcome(s, 'caught', 0, '🖐️ CAUGHT OUT! · 🪙+1 CP', '#ff5a5f', signed, s.swingDir);
            return;
          }
        } else {
          s.contactAt = s.t;
          // Ground SHOT: ultra-safe reliable runs (4 / 2 / 1) — never cheaply caught out!
          if (err <= 0.165) {
            if (shotPower >= 0.56) recordOutcome(s, '4', 4, '⚡ CRACKING FOUR! +4', '#38f9d7', signed, s.swingDir);
            else if (shotPower >= 0.28) recordOutcome(s, '2', 2, '🏏 PLACED 2 RUNS!', '#86efac', signed, s.swingDir);
            else recordOutcome(s, '1', 1, '🏏 QUICK SINGLE +1', '#e2e8f0', signed, s.swingDir);
            return;
          } else if (err <= 0.275) {
            recordOutcome(s, '2', 2, '🏏 SOLID 2 RUNS!', '#86efac', signed, s.swingDir);
            return;
          } else if (err <= 0.385) {
            recordOutcome(s, '1', 1, '🏏 QUICK SINGLE +1', '#e2e8f0', signed, s.swingDir);
            return;
          } else {
            recordOutcome(s, '0', 0, '• DOT BALL', '#94a3b8', signed, s.swingDir);
            return;
          }
        }
      }

      if (s.ballP >= 1.05) {
        // Ball passed the batter without contact — only clean bowled on dead-straight/yorker deliveries!
        const onStumps = s.deliv === 'yorker' || s.ballLine === 0;
        if (onStumps) {
          recordOutcome(s, 'bowled', 0, '💥 CLEAN BOWLED! · 🪙+1 CP', '#ff4d4d', 0.2, 0);
        } else {
          recordOutcome(s, '0', 0, '• DOT BALL', '#94a3b8', 0.2, 0);
        }
      }
      return;
    }

    if (s.phase === 'flight') {
      if (since >= s.flightDur) {
        finishBall(s);
      }
    }
  },
  over(s) {
    if (!s.done) return null;
    if (s.targetMode) {
      return { scores: [...s.runs], winners: s.runs[0] >= s.target ? [0] : [1] };
    }
    const [r0, r1] = s.runs;
    let winners;
    if (r0 > r1) winners = [0];
    else if (r1 > r0) winners = [1];
    else if (s.wickets[0] < s.wickets[1]) winners = [0];
    else if (s.wickets[1] < s.wickets[0]) winners = [1];
    else winners = [0, 1];
    return { scores: [...s.runs], winners };
  },
  bot(s, seat) {
    if (s.done) return {};
    const cfg = AI_LEVELS[s.level] || AI_LEVELS.normal;
    const since = s.t - s.phaseT;

    // Bot bowling: pick smart varied pitch line + delivery after brief natural pause
    if (seat === s.bowlSeat && s.phase === 'choose') {
      if (!s.aiPlan || s.aiPlan.t0 !== s.phaseT) {
        const delay = 26 + Math.floor(((s.seed + s.t * 37) % 24));
        const r = ((s.seed + s.balls[s.batSeat] * 73 + s.t * 17) % 100) / 100;
        const pick = r < 0.22 ? 'a' : r < 0.44 ? 'l' : r < 0.62 ? 'u' : r < 0.81 ? 'r' : 'd';
        const lineRoll = ((s.seed + s.balls[s.batSeat] * 41) % 3) - 1;
        const delivery = { a: 'yorker', l: 'fast', u: 'outswing', r: 'legspin', d: 'offspin' }[pick];
        s.aiPlan = { t0: s.phaseT, delay, pick, delivery, x: pick === 'a' ? 0 : lineRoll };
      }
      if (since >= s.aiPlan.delay && since <= s.aiPlan.delay + 3) {
        const power = 0.58 + (((s.seed + s.balls[s.batSeat] * 19) % 37) / 100);
        return { x: s.aiPlan.x, delivery: s.aiPlan.delivery, bowlPower: power, a: true };
      }
      return { x: s.aiPlan.x };
    }

    // Bot batting: aim for sweet spot with difficulty-calibrated human-like error
    if (seat === s.batSeat && s.phase === 'pitch' && !s.swung) {
      if (!s.aiPlan || s.aiPlan.t0 !== s.phaseT) {
        const h1 = Math.abs(Math.sin(s.seed * 0.13 + s.phaseT * 1.71));
        const h2 = Math.sin(s.seed * 0.29 + s.phaseT * 2.93);
        const willMiss = h1 < cfg.missRate;
        const targetP = willMiss ? 1.15 : clamp(SWEET_P + h2 * cfg.batErr, 0.58, 0.99);
        const shotBtn = h1 < 0.58 ? 'a' : 'u'; // Mix of LOFT and ground SHOT!
        const aimKey = s.ballLine < 0 ? 'l' : (s.ballLine > 0 ? 'r' : 'd');
        s.aiPlan = { t0: s.phaseT, targetP, shotBtn, aimKey };
      }
      const out = { [s.aiPlan.aimKey]: true };
      if (s.ballP >= s.aiPlan.targetP) out[s.aiPlan.shotBtn] = true;
      return out;
    }
    return {};
  },
  hud(g, s, names, localSeats = [0]) {
    scoreBar(g, [
      [names[0] || 'P1', `${s.runs[0]}/${s.wickets[0]}`, SEAT_COLORS[0]],
      [names[1] || 'P2', `${s.runs[1]}/${s.wickets[1]}`, SEAT_COLORS[1]],
    ]);
    const transformScale = g.getTransform ? g.getTransform().a : 2;
    const actualH = g.canvas.height / (transformScale || 2);
    const isPort = actualH > H;
    const me = localSeats?.[0] ?? 0;
    const amBat = me === s.batSeat;
    const b = s.batSeat;
    const ovStr = `${Math.floor(s.balls[b] / 6)}.${s.balls[b] % 6}/${s.maxBalls / 6}`;
    const leftBalls = Math.max(0, s.maxBalls - s.balls[b]);

    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    // Row 1: Broadcast Score Pill cleanly below .tv-vs-strip (keeps full 3D stadium wide open!)
    const topY = isPort ? Math.max(246, Math.round(actualH * 0.185)) : 48;
    const scoreTxt = `🏏 ${(names[b] || `P${b + 1}`).slice(0, 9)} ${s.runs[b]}/${s.wickets[b]} (${ovStr})`;
    const rightTxt = s.innings === 1
      ? (s.targetMode
        ? `${s.runs[b] >= s.target ? 'CHASED' : 'TARGET'} ${s.target} · ${leftBalls} BALL${leftBalls === 1 ? '' : 'S'}`
        : `NEED ${Math.max(0, s.target - s.runs[b])} OFF ${leftBalls}`)
      : `${s.modeLabel} · INN 1`;
    const hot = Number(s.streak?.[b] || 0);
    const delivery = DELIVERIES[s.deliv] || null;

    g.font = '900 12px system-ui, sans-serif';
    const wL = Math.max(152, g.measureText(scoreTxt).width + 22);
    const wR = Math.max(134, g.measureText(rightTxt).width + 22);
    const gap = 8;
    const x0 = (W - (wL + gap + wR)) / 2;

    // Batter Score Pill
    g.fillStyle = 'rgba(10, 16, 30, .88)';
    rrect(g, x0, topY - 14, wL, 28, 14);
    g.fill();
    g.strokeStyle = amBat ? '#4ade80' : '#38bdf8';
    g.lineWidth = 1.6;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.fillText(scoreTxt, x0 + wL / 2, topY + 0.5);

    // Target / Mode Pill
    const xr = x0 + wL + gap;
    g.fillStyle = s.innings === 1 ? 'rgba(120, 42, 12, .90)' : 'rgba(10, 16, 30, .88)';
    rrect(g, xr, topY - 14, wR, 28, 14);
    g.fill();
    g.strokeStyle = '#ffd23f';
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = '#fde68a';
    g.fillText(rightTxt, xr + wR / 2, topY + 0.5);
    if (hot > 1) {
      const hotTxt = `🔥 ${hot} HIT STREAK`;
      g.font = '900 11px system-ui, sans-serif';
      const hw = g.measureText(hotTxt).width + 18;
      g.fillStyle = 'rgba(124,45,18,.94)';
      rrect(g, W / 2 - hw / 2, topY + 17, hw, 21, 11);
      g.fill();
      g.strokeStyle = '#fb923c'; g.lineWidth = 1.3; g.stroke();
      g.fillStyle = '#ffedd5';
      g.fillText(hotTxt, W / 2, topY + 28);
    }

    // Row 2: Live 6-Ball Current Over Strip
    const overY = topY + 36;
    const curOverStart = Math.floor(Math.max(0, s.balls[b] - (s.balls[b] > 0 && s.balls[b] % 6 === 0 && s.phase === 'flight' ? 6 : 0)) / 6) * 6;
    const overBalls = s.log[b].slice(curOverStart, curOverStart + 6);
    const dotR = 12, dotGap = 30;
    const bx0 = W / 2 - (5 * dotGap) / 2;
    g.fillStyle = 'rgba(10, 16, 30, .74)';
    rrect(g, bx0 - 20, overY - 15, 5 * dotGap + 40, 30, 15);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.16)';
    g.lineWidth = 1.2;
    g.stroke();

    for (let k = 0; k < 6; k++) {
      const cx = bx0 + k * dotGap;
      const val = overBalls[k];
      g.beginPath();
      g.arc(cx, overY, dotR, 0, Math.PI * 2);
      if (!val) {
        g.fillStyle = 'rgba(255,255,255,.16)';
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,.32)';
        g.lineWidth = 1.2;
        g.stroke();
      } else if (val === '6') {
        g.fillStyle = '#f59e0b'; g.fill();
      } else if (val === '4') {
        g.fillStyle = '#0ea5e9'; g.fill();
      } else if (val === 'W') {
        g.fillStyle = '#ef4444'; g.fill();
      } else if (val === '•') {
        g.fillStyle = '#475569'; g.fill();
      } else {
        g.fillStyle = '#16a34a'; g.fill();
      }
      if (val) {
        g.font = '900 11px system-ui, sans-serif';
        g.fillStyle = '#ffffff';
        g.fillText(val, cx, overY + 0.5);
      }
    }

    // Clean minimal delivery speed badge (no cluttered instructions!)
    const cueY = overY + 32;
    let cueTxt = '', cueCol = '#e2e8f0';
    if (s.phase === 'runup' || s.phase === 'pitch') {
      const d = DELIVERIES[s.deliv] || DELIVERIES.fast;
      cueTxt = `${d.label} · ${s.deliveryKph || d.kph} km/h · ${d.note}`;
      cueCol = d.col;
    } else if (s.phase === 'break') {
      cueTxt = `🎯 TARGET ${s.target}`;
      cueCol = '#ffd23f';
    }
    if (cueTxt) {
      g.font = '900 11.5px system-ui, sans-serif';
      const cw = Math.max(138, g.measureText(cueTxt).width + 22);
      g.fillStyle = 'rgba(10, 16, 30, .78)';
      rrect(g, W / 2 - cw / 2, cueY - 11, cw, 22, 11);
      g.fill();
      g.strokeStyle = cueCol; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = cueCol;
      g.fillText(cueTxt, W / 2, cueY + 0.5);
    }

    // Ultra-Clean Minimalist Sweet-Spot Timing Bar (zero text clutter!)
    if (amBat && (s.phase === 'runup' || s.phase === 'pitch')) {
      const barW = 248, barH = 16;
      const barY = isPort ? actualH - 186 : H - 40;
      const bx = W / 2 - barW / 2;
      const mp = s.phase === 'runup' ? 0 : clamp(s.ballP, 0, 1);
      const inGold = s.phase === 'pitch' && Math.abs(mp - SWEET_P) <= 0.125;

      g.fillStyle = 'rgba(8, 13, 28, .78)';
      rrect(g, bx - 7, barY - 6, barW + 14, barH + 12, 14);
      g.fill();
      g.strokeStyle = inGold ? '#fde047' : 'rgba(255,255,255,.22)';
      g.lineWidth = inGold ? 2.4 : 1.2;
      g.stroke();

      g.font = '900 10px system-ui, sans-serif';
      g.fillStyle = '#e2e8f0';
      g.fillText(delivery ? `${delivery.kph} KM/H · ${delivery.label}` : 'BOWLER RUN-UP', W / 2, barY - 15);

      g.fillStyle = 'rgba(255,255,255,.14)';
      rrect(g, bx, barY, barW, barH, 8); g.fill();
      // 4-run cyan zone
      const z4x = bx + (SWEET_P - 0.205) * barW, z4w = Math.min(barW - (z4x - bx), 0.36 * barW);
      g.fillStyle = 'rgba(56, 249, 215, .58)';
      rrect(g, z4x, barY, z4w, barH, 7); g.fill();
      // 6-run bright GOLD sweet spot
      const z6x = bx + (SWEET_P - 0.118) * barW, z6w = Math.min(barW - (z6x - bx), 0.236 * barW);
      g.fillStyle = '#ffd23f';
      rrect(g, z6x, barY, z6w, barH, 6); g.fill();

      // Moving ball dot
      const mx = bx + mp * barW;
      g.beginPath();
      g.arc(mx, barY + barH / 2, inGold ? 11 : 9, 0, Math.PI * 2);
      g.fillStyle = '#ef4444'; g.fill();
      g.strokeStyle = inGold ? '#fde047' : '#ffffff';
      g.lineWidth = inGold ? 2.8 : 2;
      g.stroke();
    }
    if (amBat && s.lastPower > 0 && s.phase === 'flight') {
      g.font = '900 12px system-ui, sans-serif';
      g.fillStyle = '#fff';
      g.fillText(`${s.lastShotType} · ${Math.round(s.lastPower * 100)}% POWER`, W / 2, isPort ? actualH - 151 : H - 18);
    }

    // Top-Left Real-Cricket "FIELD SETTING" Live Radar Minimap!
    const radR = isPort ? 34 : 28;
    const radX = 16 + radR;
    const radY = topY + 62;
    g.save();
    g.beginPath(); g.arc(radX, radY, radR, 0, Math.PI * 2);
    g.fillStyle = 'rgba(10, 22, 16, .76)'; g.fill();
    g.strokeStyle = 'rgba(255, 255, 255, .45)'; g.lineWidth = 1.6; g.stroke();
    // 30-yard oval + center pitch strip inside radar
    g.beginPath(); g.arc(radX, radY, radR * 0.56, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(255, 255, 255, .32)'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#e3c48e';
    g.fillRect(radX - 2.5, radY - 8, 5, 16);
    // 7 live fielder dots around the field
    const fDots = [[-0.36, -0.18], [0.36, -0.18], [-0.56, 0.08], [0.56, 0.08], [-0.38, 0.52], [0.38, 0.52], [0.02, 0.72]];
    g.fillStyle = '#fde047';
    for (const [fx, fy] of fDots) {
      g.beginPath(); g.arc(radX + fx * radR, radY - fy * radR, 2.3, 0, Math.PI * 2); g.fill();
    }
    // Aim direction arrow on radar (flips cleanly between Batting & Bowling camera perspectives!)
    if (amBat) {
      const ang = -Math.PI / 2 + (s.aimDir || 0) * 0.65;
      g.strokeStyle = '#38f9d7'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(radX, radY + 6); g.lineTo(radX + Math.cos(ang) * (radR - 6), radY + 6 + Math.sin(ang) * (radR - 6)); g.stroke();
    } else {
      const bx = radX - (s.bowlAim || 0) * 6;
      g.fillStyle = '#ff6b5b';
      g.beginPath(); g.arc(bx, radY - 6, 3.5, 0, Math.PI * 2); g.fill();
    }
    g.font = '800 8px system-ui, sans-serif';
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillText(amBat ? 'BATTING' : 'BOWLING', radX, radY + radR + 9);
    g.restore();

    // Big Broadcast Shot / Wicket Callout Banner + Timing Feedback Sub-Badge
    const age = s.t - (s.popAt ?? -999);
    if (s.popTxt && age >= 0 && age < 68) {
      g.save();
      const fade = age < 8 ? age / 8 : (age > 52 ? (68 - age) / 16 : 1);
      const scale = age < 8 ? (0.75 + 0.35 * (age / 8)) : 1;
      g.globalAlpha = clamp(fade, 0, 1);
      g.translate(W / 2, cueY + 44 - age * 0.22);
      g.scale(scale, scale);
      g.font = '900 22px system-ui, sans-serif';
      g.strokeStyle = 'rgba(0,0,0,.85)';
      g.lineWidth = 5;
      g.fillStyle = s.popCol || '#ffd23f';
      g.strokeText(s.popTxt, 0, 0);
      g.fillText(s.popTxt, 0, 0);
      if (s.timingLabel && s.phase === 'flight' && s.swung) {
        g.font = '800 12px system-ui, sans-serif';
        g.lineWidth = 3;
        g.fillStyle = '#ffffff';
        g.strokeText(s.timingLabel, 0, 22);
        g.fillText(s.timingLabel, 0, 22);
      }
      g.restore();
    }

    g.restore();
  },
  draw(g, s, names, localSeats) {
    // 2D fallback broadcast stadium view
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0f294a'); sky.addColorStop(0.42, '#1f6f43'); sky.addColorStop(1, '#14532d');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // Clay pitch trapezoid
    g.fillStyle = '#d9b57e';
    g.beginPath();
    g.moveTo(W / 2 - 26, H * 0.32); g.lineTo(W / 2 + 26, H * 0.32);
    g.lineTo(W / 2 + 78, H * 0.92); g.lineTo(W / 2 - 78, H * 0.92);
    g.closePath(); g.fill();
    // Stumps
    g.fillStyle = s.stumpsBroken ? '#ef4444' : '#f8fafc';
    [-12, 0, 12].forEach(dx => g.fillRect(W / 2 + dx - 2, H * 0.80, 4, 34));
    // Ball
    if (s.phase === 'pitch') {
      const bp = ballPosAt(s, s.ballP);
      const sx = W / 2 + bp.x * 110, sy = H * 0.34 + s.ballP * H * 0.50 - bp.y * 22;
      g.fillStyle = '#ef4444';
      g.beginPath(); g.arc(sx, sy, 5 + s.ballP * 6, 0, Math.PI * 2); g.fill();
    }
    this.hud(g, s, names, localSeats);
  },
};
