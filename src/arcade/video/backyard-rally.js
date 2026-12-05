/**
 * Backyard Rally: bat and tennis ball in the backyard. Keep the rally going: the ball
 * speeds up with every hit. First to seven points wins.
 */
import { H, r1, scoreBar, SEAT_COLORS, rnd, TICK, W } from './lib.js?v=20261120-0817';

export const TOP = 42, BAT = 66, WIN = 7;
// the app: a bat moving as it hits puts spin on the ball (it flies off steeper that way): a skill to win points with
const APP = typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();
const LEVELS = {
  // Easy: relaxed & friendly opponent
  easy:   { botSpeed: 270, baseSpeed: 265, ramp: 36, maxSpeed: 720, predict: 0.0,  wobble: 28, rallyWobble: 6.0, skipEvery: 3, cornerAim: 0,    cpWin: 1, tag: '🟢 EASY',   col: '#4ade80' },
  // Normal (default): noticeably sharper opponent — takes real aim & spin to beat!
  normal: { botSpeed: 445, baseSpeed: 295, ramp: 44, maxSpeed: 840, predict: 0.65, wobble: 13, rallyWobble: 3.0, skipEvery: 6, cornerAim: 0.35, cpWin: 1, tag: '🟡 NORMAL', col: '#ffd23f' },
  // Hard: pro champion opponent — fast coverage, bounce prediction, sharp corner angles & spin!
  hard:   { botSpeed: 690, baseSpeed: 315, ramp: 50, maxSpeed: 900, predict: 1.0,  wobble: 3.5, rallyWobble: 1.1, skipEvery: 0, cornerAim: 0.78, cpWin: 2, tag: '🔴 HARD',   col: '#ff5a4f' },
};
const cfgOf = (s) => LEVELS[s?.level] || LEVELS.normal;

function predictY(b, tx) {
  if (!b.vx) return b.y;
  const t = (tx - b.x) / b.vx;
  if (t <= 0) return H / 2;
  const lo = TOP + 7, hi = H - 7, span = hi - lo;
  let y = b.y + b.vy * t - lo;
  y = ((y % (2 * span)) + 2 * span) % (2 * span);
  return lo + (y > span ? 2 * span - y : y);
}

function serve(s, to) {
  const cfg = cfgOf(s);
  const a = (rnd(s) - 0.5) * 0.85;
  s.ball = { x: W / 2, y: r1(TOP + 64 + rnd(s) * (H - TOP - 128)), vx: to * cfg.baseSpeed * Math.cos(a), vy: cfg.baseSpeed * Math.sin(a), spin: 0 };
  s.pause = 36;
  s.rally = 0;
}
/* the flat picture's ground, drawn once */
let yardPicture = null;

export default {
  hint: 'Slide left or right to move your player & curve spin shots!',
  noWait: true,
  pad: [['u', '▲'], ['d', '▼']],
  // Portrait mode uses behind-the-player 3D tennis view -> horizontal thumb slide controls your player 1:1!
  follow: 'xOnPort',
  followAt: (s, seat) => s.bats[seat],
  init({ seed, level }) {
    const lv = LEVELS[level] ? level : 'normal';
    const s = { n: 2, seed, level: lv, t: 0, bats: [200, 200], points: [0, 0], ev: [], best: 0, spinAt: -99, popAt: -99, popTxt: '' };
    serve(s, rnd(s) < 0.5 ? -1 : 1);
    return s;
  },
  score: (s, seat) => s.points?.[seat] || 0,
  step(s, inputs) {
    s.t += 1;
    const cfg = cfgOf(s);
    const before = s.bats.slice();
    s.bats = s.bats.map((y, i) => {
      const inp = inputs[i] || {};
      const spd = i === 1 ? cfg.botSpeed : 420;
      const next = Number.isFinite(inp.to) ? y + Math.max(-1350 * TICK, Math.min(1350 * TICK, inp.to - y)) : y + ((inp.d ? 1 : 0) - (inp.u ? 1 : 0)) * spd * TICK;
      return Math.max(TOP + BAT / 2, Math.min(H - BAT / 2, next));
    });
    s.bv = s.bats.map((y, i) => (y - before[i]) / TICK);
    if (s.pause > 0) { s.pause -= 1; return; }
    const b = s.ball;
    // Live topspin/curve bends the ball gently mid-flight while preserving exact equal rally speed!
    if (b.spin) {
      const spdNow = Math.hypot(b.vx, b.vy) || cfg.baseSpeed;
      b.vy += b.spin * TICK;
      b.spin *= 1 - 1.6 * TICK;
      const curSpd = Math.hypot(b.vx, b.vy) || 1;
      b.vx = (b.vx / curSpd) * spdNow;
      b.vy = (b.vy / curSpd) * spdNow;
    }
    const prevX = b.x;
    b.x += b.vx * TICK;
    b.y += b.vy * TICK;
    if (b.y < TOP + 7) { b.y = TOP + 7; b.vy = Math.abs(b.vy); b.spin = (b.spin || 0) * -0.4; }
    if (b.y > H - 7) { b.y = H - 7; b.vy = -Math.abs(b.vy); b.spin = (b.spin || 0) * -0.4; }
    [[0, 34, 1], [1, W - 34, -1]].forEach(([i, x, dir]) => {
      // Swept X check so high-speed shots NEVER tunnel through either player's bat!
      const crossed = dir > 0
        ? (b.vx < 0 && prevX >= x - 12 && b.x <= x + 14)
        : (b.vx > 0 && prevX <= x + 12 && b.x >= x - 14);
      if (crossed && Math.abs(b.y - s.bats[i]) < BAT / 2 + 10) {
        b.x = x + dir * 6;
        const off = Math.max(-1, Math.min(1, (b.y - s.bats[i]) / (BAT / 2)));
        // Exact equal rally speed for BOTH players: ramps every shot based on selected difficulty!
        const speed = Math.min(cfg.maxSpeed, cfg.baseSpeed + (s.rally + 1) * cfg.ramp);
        b.vx = dir * speed * Math.cos(off * 0.80);
        b.vy = speed * Math.sin(off * 0.80);
        b.spin = 0;
        const botSpin = i === 1 && s.level === 'hard' && Math.abs(s.bv?.[1] || 0) > 120;
        if ((APP && i === 0 && Math.abs(s.bv?.[0] || 0) > 140) || botSpin) {
          b.vy = Math.max(-speed * 0.76, Math.min(speed * 0.76, b.vy + s.bv[i] * 0.30));
          b.vx = dir * Math.sqrt(Math.max(speed * speed * 0.42, speed * speed - b.vy * b.vy));
          b.spin = Math.max(-220, Math.min(220, s.bv[i] * 0.40));
          s.spinAt = s.t;
          if (i === 0) { s.popAt = s.t; s.popTxt = '🌀 SPIN SHOT!'; }
          s.ev.push({ k: 'spin', seat: i });
        }
        s.rally += 1;
        s.best = Math.max(s.best, s.rally);
        s.ev.push({ k: 'pass', seat: i });
      }
    });
    if (b.x < -10 || b.x > W + 10) {
      const w = b.x < 0 ? 1 : 0;
      const longRally = s.rally >= 6;
      s.points[w] += 1;
      if (w === 0 && (longRally || s.points[0] >= WIN)) {
        const cp = s.points[0] >= WIN ? cfg.cpWin : 1;
        s.popAt = s.t;
        s.popTxt = s.points[0] >= WIN ? `🏆 MATCH WIN · 🪙+${cp} CP!` : '🔥 RALLY WIN · 🪙+1 CP!';
        s.ev.push({ k: 'cpcoin', seat: 0, combo: longRally ? 3 : 2, n: cp });
      } else {
        s.popAt = s.t;
        s.popTxt = w === 0 ? '🎾 POINT YOU! +1' : '😵 OPPONENT POINT!';
      }
      s.ev.push({ k: 'round', seat: w, victim: 1 - w });
      serve(s, w === 0 ? 1 : -1);
    }
  },
  over: (s) => (Math.max(...s.points) >= WIN ? { scores: s.points.slice(), winners: [s.points[0] > s.points[1] ? 0 : 1] } : null),
  // 3 distinct opponent AI tiers: Easy (simple), Normal (default, competitive), Hard (pro bounce-predictive + corner targeting!)
  bot(s, seat) {
    const cfg = cfgOf(s);
    const b = s.ball, y = s.bats[seat];
    const coming = seat === 0 ? b.vx < 0 : b.vx > 0;
    const tx = seat === 0 ? 34 : W - 34;
    if (cfg.skipEvery > 0 && s.t % cfg.skipEvery === 0) return {};
    if (!coming && s.level === 'easy' && s.t % 2) return {};
    let targetY = H / 2;
    if (coming) {
      const pred = predictY(b, tx);
      const raw = b.y * (1 - cfg.predict) + pred * cfg.predict;
      const err = Math.sin(s.t / 37 + seat * 1.7 + s.points[0]) * (cfg.wobble + s.rally * cfg.rallyWobble);
      // Normal & Hard opponents angle shots away from the player toward the open corner!
      let cornerShift = 0;
      if (cfg.cornerAim > 0 && Math.abs(b.x - tx) < 150) {
        const foeY = s.bats[1 - seat] ?? H / 2;
        const aimDir = foeY < H / 2 ? 1 : -1; // hit away from opponent's half
        cornerShift = -aimDir * (BAT * 0.34) * cfg.cornerAim;
      }
      targetY = raw + err + cornerShift;
    } else if (s.level === 'hard') {
      // Hard bot smoothly shades back toward center-court ready for any return
      targetY = H / 2 + ((s.bats[1 - seat] ?? H / 2) - H / 2) * 0.25;
    }
    const deadzone = s.level === 'hard' ? 4 : s.level === 'normal' ? 7 : 11;
    return { u: y > targetY + deadzone, d: y < targetY - deadzone };
  },
  hud(g, s, names) {
    scoreBar(g, s.points.map((v, i) => [names[i] || `P${i + 1}`, v, SEAT_COLORS[i]]));
    const transformScale = g.getTransform ? g.getTransform().a : 2;
    const actualH = g.canvas.height / (transformScale || 2);
    const isPort = actualH > H;
    const cfg = cfgOf(s);

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';

    // Top rally / match-point / difficulty pill strictly BELOW DOM You vs Opponent strip (y = 252 in portrait!)
    const topY = isPort ? 252 : 56;
    const isMatchPt = Math.max(...s.points) === WIN - 1;
    let text = `${cfg.tag}  ·  FIRST TO ${WIN} (${s.points[0]}-${s.points[1]})`, accent = cfg.col;
    if (s.pause > 0 && isMatchPt) { text = `🔥 MATCH POINT! · ${cfg.tag}`; accent = '#ffd23f'; }
    else if (s.rally >= 10) { text = `🔥 FIRE RALLY ×${s.rally}! · ${cfg.tag}`; accent = '#ff5a4f'; }
    else if (s.rally >= 5) { text = `⚡ SUPER RALLY ×${s.rally}! · ${cfg.tag}`; accent = '#fb923c'; }
    else if (s.rally >= 2) { text = `🎾 RALLY ×${s.rally} · ${cfg.tag}`; accent = '#4ade80'; }

    g.font = '900 13.5px system-ui, sans-serif';
    const bw = Math.min(W - 30, Math.max(220, g.measureText(text).width + 28));
    g.fillStyle = 'rgba(12, 18, 32, .86)';
    g.beginPath();
    if (g.roundRect) g.roundRect((W - bw) / 2, topY - 15, bw, 30, 15); else g.rect((W - bw) / 2, topY - 15, bw, 30);
    g.fill();
    g.strokeStyle = accent; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#ffffff';
    g.fillText(text, W / 2, topY + 0.5);

    // Floating Spin Shot / Point / CP callout cleanly below top pill
    const age = s.t - (s.popAt ?? -999);
    if (age >= 0 && age < 48 && s.popTxt) {
      g.save();
      g.globalAlpha = 1 - age / 48;
      const py = (isPort ? 304 : 96) - age * 0.45;
      g.font = '900 20px system-ui, sans-serif';
      g.strokeStyle = 'rgba(0,0,0,.78)'; g.lineWidth = 5;
      g.fillStyle = s.popTxt.includes('OPPONENT') ? '#ff6b5b' : '#ffd23f';
      g.strokeText(s.popTxt, W / 2, py); g.fillText(s.popTxt, W / 2, py);
      g.restore();
    }

    // Subtle bottom guide for first 3.5 seconds only (clear of bottom-right Gift/Chat buttons!)
    if (isPort && s.t < 210) {
      const fade = s.t > 160 ? 1 - (s.t - 160) / 50 : 1;
      g.globalAlpha = fade * 0.9;
      const tipY = actualH - 46;
      const tip = '◀▶ SLIDE BELOW TO MOVE  ·  FAST FLICK = 🌀 SPIN SHOT';
      g.font = '800 10.5px system-ui, sans-serif';
      const tw = Math.min(W - 140, g.measureText(tip).width + 22);
      const tx = W / 2 - 28;
      g.fillStyle = 'rgba(12, 18, 32, .82)';
      g.beginPath();
      if (g.roundRect) g.roundRect(tx - tw / 2, tipY - 13, tw, 26, 13); else g.rect(tx - tw / 2, tipY - 13, tw, 26);
      g.fill();
      g.strokeStyle = 'rgba(255, 210, 122, .45)'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#ffe599';
      g.fillText(tip, tx, tipY + 0.5);
    }
    g.restore();
  },
  draw(g, s, names) {
    // the backyard: worn grass with bare earth where everyone stands, drawn once and kept
    if (!yardPicture && typeof document !== 'undefined') {
      yardPicture = document.createElement('canvas');
      yardPicture.width = W * 2; yardPicture.height = H * 2;
      const f = yardPicture.getContext('2d');
      f.scale(2, 2);
      f.fillStyle = '#4f8a3f'; f.fillRect(0, 0, W, H);
      let seed = 3;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      [[60, H / 2 + 20], [W - 60, H / 2 + 20], [W / 2, H / 2 + 30]].forEach(([x, y], k) => {
        const dirt = f.createRadialGradient(x, y, 10, x, y, k === 2 ? 110 : 90);
        dirt.addColorStop(0, 'rgba(176,130,82,.85)'); dirt.addColorStop(1, 'rgba(176,130,82,0)');
        f.fillStyle = dirt; f.fillRect(0, TOP, W, H - TOP);
      });
      for (let i = 0; i < 900; i++) {
        const x = rnd() * W, y = TOP + rnd() * (H - TOP);
        f.strokeStyle = `rgba(${rnd() < 0.5 ? '35,80,30' : '150,200,105'},${0.3 + rnd() * 0.35})`; f.lineWidth = 1;
        f.beginPath(); f.moveTo(x, y); f.lineTo(x + (rnd() - 0.5) * 3, y - 2 - rnd() * 4); f.stroke();
      }
      f.strokeStyle = 'rgba(255,255,240,.6)'; f.lineWidth = 3; f.setLineDash([16, 4]);
      f.strokeRect(6, TOP + 4, W - 12, H - TOP - 10); f.setLineDash([]);
    }
    if (yardPicture) g.drawImage(yardPicture, 0, 0, W, H);
    else { g.fillStyle = '#4f8a3f'; g.fillRect(0, 0, W, H); }
    // the "net": a washing line between two bricks, with clothes pegged on it
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(W / 2 - 2 + 4, TOP + 6, 4, H - TOP - 10);
    g.strokeStyle = '#efe6d2'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2, TOP + 10); g.lineTo(W / 2, H - 10); g.stroke();
    [[TOP + 4], [H - 18]].forEach(([y]) => { g.fillStyle = '#a4563a'; g.fillRect(W / 2 - 9, y, 18, 12); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(W / 2 - 9, y, 18, 2); });
    [[120, '#e86a5c'], [210, '#5aa9e6'], [300, '#f2c94c']].forEach(([y, c]) => {
      if (y > H - 40) return;
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(W / 2 + 3, y + 3, 10, 26);
      g.fillStyle = c; g.fillRect(W / 2 - 5, y, 10, 26);
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(W / 2 - 5, y, 3, 26);
    });
    // the bats: round wooden paddles with a coloured rubber face and a handle
    s.bats.forEach((y, i) => {
      const x = i === 0 ? 34 : W - 34, dir = i === 0 ? -1 : 1;
      g.save();
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x + 4, y + 6, 10, BAT / 2, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#8a5a2b'; g.strokeStyle = '#3d2410'; g.lineWidth = 2;
      g.beginPath(); g.roundRect?.(x + dir * 8 - 5, y - 5, 18 * (dir > 0 ? 1 : 1), 10, 4) ?? g.rect(x + dir * 8 - 5, y - 5, 18, 10); g.fill(); g.stroke();
      const face = g.createLinearGradient(x - 8, 0, x + 8, 0);
      face.addColorStop(0, SEAT_COLORS[i]); face.addColorStop(0.5, '#ffffff'); face.addColorStop(0.62, SEAT_COLORS[i]); face.addColorStop(1, SEAT_COLORS[i]);
      g.fillStyle = '#c99a5c'; g.beginPath(); g.ellipse(x, y, 9, BAT / 2, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = face; g.beginPath(); g.ellipse(x - dir * 1.5, y, 6.5, BAT / 2 - 3, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    });
    // the ball: a fuzzy tennis ball with its seam, a shadow, and a faint trail when it flies fast
    const b = s.ball;
    if (b) {
      const vx = b.vx || 0, vy = b.vy || 0, fast = Math.hypot(vx, vy);
      if (fast > 1) {
        for (let k = 3; k >= 1; k--) { g.fillStyle = `rgba(215,242,79,${0.12 * (4 - k)})`; g.beginPath(); g.arc(b.x - vx * 0.012 * k * 3, b.y - vy * 0.012 * k * 3, 8 - k, 0, Math.PI * 2); g.fill(); }
      }
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(b.x + 4, b.y + 9, 8, 3.5, 0, 0, Math.PI * 2); g.fill();
      const fuzz = g.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, 9);
      fuzz.addColorStop(0, '#f6ffb0'); fuzz.addColorStop(1, '#b9d43a');
      g.fillStyle = fuzz; g.beginPath(); g.arc(b.x, b.y, 8, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.4;
      g.beginPath(); g.arc(b.x - 7, b.y, 6, -0.9, 0.9); g.stroke();
      g.beginPath(); g.arc(b.x + 7, b.y, 6, Math.PI - 0.9, Math.PI + 0.9); g.stroke();
    }
    scoreBar(g, s.points.map((v, i) => [names[i] || `P${i + 1}`, v, SEAT_COLORS[i]]));
    if (s.rally > 2) { g.fillStyle = 'rgba(255,255,255,.85)'; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 4; g.font = '800 26px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(`Rally ${s.rally}`, W / 2, 66); g.fillText(`Rally ${s.rally}`, W / 2, 66); }
  },
};

