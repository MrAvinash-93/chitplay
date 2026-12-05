/**
 * Unblock Puzzle: a 6 × 6 parking jam! Slide cars and trucks forward/backward to clear a path and drive
 * your green-gold Auto-Rickshaw out the right EXIT gate. Five hand-verified solvable lots (Easy → Hard),
 * smooth gliding vehicles, 1-tap Undo / Hint / Reset buttons, CP Coin rewards, and zero-overlap portrait UI.
 */
import { H, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const N = 6, EXIT_ROW = 2;
export const LOTS = {
  // Simple (Easy): 4–6 cars, super clean & quick 2–4 move puzzles
  easy: [
    '.CC......D..AA.D....E.....E..B.....B:2',
    'FCC..EF....EFAA..EB.....B..DD.B.....:2',
    'CCC.....E...AAED....BD....BD........:4',
    'C.....CEE.B.AA..B..DD...............:2',
    '............AA...D..B.CD..BEC....EC.:2',
    '...CC.......AA...DBB.E.D...E........:2',
    '......B...D.BAA.DC....EC....E.FFF...:3',
    '...BB.......AA..CD....CD............:3',
    '.....B.....B.AA..B..DD...C.....C....:2',
    '.......BB....AAE.....E..DD......CC..:2',
    '........DD.E.AA..E....BECC..B.......:2',
    '..BB..DDD...AAF..E..F..E..F....CCC..:4',
  ],
  // Normal (Default): 6–8 cars, fun balanced 5–7 move puzzles
  normal: [
    '........B...AAB.....BFE.GDDFE.G.CC..:6',
    'B...EEB.GDD.AAG.....G....FFF.C.HH..C:6',
    'DD........F.AA.EF....EF.....CCGG.BB.:5',
    '...FE....FE..AAFGB.D..GB.D..GB..CCC.:5',
    '....F....EF.AA.EF...BBBCGG...C....DD:5',
    '.......BBBD.AAE.D...E.D.GGF.....F.CC:7',
    '.D...E.D.B.E.AAB.EG.CC..G.......FFHH:5',
    '....DD....EC.AA.EC....EC..FFGG....BB:6',
    '..BBB....G.HAA.GCH.FDDC..F...E.....E:5',
    'D.....D...C.AA..C.BE..C.BE.FFF......:5',
    '...EB.G..EBDGAAE.D...CCC....F..HHHF.:5',
    '.......DD..EAAG.BE..GCB...FC....FC..:5',
  ],
  // Hard (Original packed lots): 9–13 cars, challenging 9–18 move parking jams!
  hard: [
    '..EHH...EGD.AAEGD.FFIIC..BB.C..JJ...:9',
    '..DD..FGG...FIAAJC.I..JC.E...C.EHHBB:8',
    '..DD..........AAE..BBHE.CF.HE.CFIIGG:10',
    'H.GIEEH.GIBKCAAJBKCL.JD.CL..DF.L...F:10',
    'HM...JHM.E.JAAFEKC.BF.KCLBFG.CLIIGDD:9',
    '.......EE.C.FAADC.F..DC.F.BGG.HHB...:10',
    'KFFF..K.IICH..AACH.EEECH.DDJGG...JBB:12',
    '.CCC..GG..BDAA..BDJJEEBDMHHLKKMIILFF:18',
    'CC.DKK...DGGFAAD..FE.HHJIE...JIE..BB:14',
    '.HHHI..FFFI..AA.I..EB.GG.EBCCJ..DDDJ:18',
    '..CCC....D...AAD.B...D.BIEHFFBIEHGGG:17',
    'IKKFF.IBB.HD.AA.HD.EEEH..CJ....CJGG.:15',
  ],
};
export const PLAN = ['easy', 'normal', 'normal', 'hard', 'hard'];
const LEVELS = {
  easy: { id: 'easy', label: '🟢 EASY', col: '#4ade80', pool: 'easy', cp: 1, cpPar: 1 },
  normal: { id: 'normal', label: '🟡 NORMAL', col: '#ffd23f', pool: 'normal', cp: 1, cpPar: 2 },
  hard: { id: 'hard', label: '🔴 HARD', col: '#ff5a5f', pool: 'hard', cp: 2, cpPar: 3 },
};
const levelCfg = (lvl) => LEVELS[lvl] || LEVELS.normal;
const TOTAL_LOTS = 5;
const LOT_TIME = 60 * 120;
const RESULT = 140;
const DRIVE = 42;
const VEHICLE_COLORS = ['#3b82f6', '#ef4444', '#8b5cf6', '#f97316', '#06b6d4', '#ec4899', '#64748b', '#eab308', '#6366f1', '#b45309', '#0ea5e9', '#84cc16', '#14b8a6'];

export function parse(code) {
  const [cells, par] = code.split(':');
  const by = new Map();
  [...cells].forEach((ch, i) => { if (ch !== '.') { if (!by.has(ch)) by.set(ch, []); by.get(ch).push(i); } });
  const vehicles = [...by.entries()].sort((a, b) => (a[0] === 'A' ? -1 : b[0] === 'A' ? 1 : a[0] < b[0] ? -1 : 1)).map(([, list]) => {
    const h = Math.floor(list[0] / N) === Math.floor(list[1] / N);
    return { h, len: list.length, fix: h ? Math.floor(list[0] / N) : list[0] % N, start: h ? list[0] % N : Math.floor(list[0] / N) };
  });
  return { vehicles: vehicles.map(({ start, ...v }) => v), pos: vehicles.map(v => v.start), par: Number(par) };
}
const cellOf = (v, p, k) => (v.h ? v.fix * N + p + k : (p + k) * N + v.fix);
export function grid(vs, pos) {
  const g = new Array(N * N).fill(-1);
  vs.forEach((v, i) => { for (let k = 0; k < v.len; k++) g[cellOf(v, pos[i], k)] = i; });
  return g;
}
export function slideTo(vs, pos, i, want) {
  const v = vs[i], g = grid(vs, pos);
  want = Math.max(0, Math.min(N - v.len, want));
  let p = pos[i];
  const step = Math.sign(want - p);
  while (p !== want) {
    const next = p + step, cell = step > 0 ? cellOf(v, next, v.len - 1) : cellOf(v, next, 0);
    if (g[cell] >= 0 && g[cell] !== i) break;
    p = next;
  }
  return p;
}
export const solved = (b) => b.pos[0] === N - 2;
export const pointsFor = (moves, par) => 50 + Math.max(0, 50 - 5 * Math.max(0, moves - par));

function newLot(s) {
  const cfg = levelCfg(s.level);
  const list = LOTS[cfg.pool] || LOTS.normal;
  let code = list[Math.floor(rnd(s) * list.length)], tries = 0;
  while (s.used.includes(code) && tries++ < 24) code = list[Math.floor(rnd(s) * list.length)];
  s.used.push(code);
  const { vehicles, pos, par } = parse(code);
  Object.assign(s, { vehicles, startPos: pos.slice(), par, phase: 'play', phaseT: s.t });
  s.players.forEach((p) => {
    Object.assign(p, { pos: pos.slice(), vPos: pos.slice(), history: [], hintMove: null, moves: 0, done: null, cur: 0, hold: false, prev: {} });
  });
}

export function boardBox(index, count, customW, customH) {
  const w = customW || W;
  const h = customH || (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.() && window.innerHeight > window.innerWidth ? Math.round(W * (window.innerHeight / Math.max(1, window.innerWidth))) : H);
  const isPort = h > w * 1.1;
  if (isPort && count === 1) {
    const cell = 84;
    const size = cell * N;
    // Safely positioned below top 2-row HUD (Difficulty switcher + Lot/Par/Timer) and above Undo/Hint buttons!
    const idealY = Math.round((h - size) / 2) - 14;
    return { x: Math.round((w - size) / 2), y: Math.max(346, Math.min(idealY, h - size - 245)), cell };
  }
  const cell = count > 1 ? 40 : 50;
  return { x: count > 1 ? 18 + index * (cell * N + 28) : 30, y: 66, cell };
}

/** 1-tap Difficulty switcher pills (🟢 Easy · 🟡 Normal · 🔴 Hard) at top Row 1 on portrait! */
function diffButtons(isPort) {
  if (!isPort) return [];
  const bw = 114, bh = 28, gap = 8, totalW = bw * 3 + gap * 2;
  const x0 = Math.round((W - totalW) / 2), y0 = 238;
  return [
    { id: 'lvl:easy', lvl: 'easy', label: '🟢 EASY', col: '#4ade80', x: x0, y: y0, w: bw, h: bh },
    { id: 'lvl:normal', lvl: 'normal', label: '🟡 NORMAL', col: '#ffd23f', x: x0 + bw + gap, y: y0, w: bw, h: bh },
    { id: 'lvl:hard', lvl: 'hard', label: '🔴 HARD', col: '#ff5a5f', x: x0 + (bw + gap) * 2, y: y0, w: bw, h: bh },
  ];
}

/** Tactile 1-tap helper buttons below the parking lot on portrait phones! */
function actionButtons(b, isPort) {
  if (!isPort) return [];
  const size = b.cell * N;
  const bw = 152, bh = 46, gap = 14, totalW = bw * 3 + gap * 2;
  const x0 = Math.round((W - totalW) / 2), y0 = b.y + size + 26;
  return [
    { id: 'undo', label: '↩️ UNDO', x: x0, y: y0, w: bw, h: bh, col: '#94a3b8' },
    { id: 'hint', label: '💡 HINT', x: x0 + bw + gap, y: y0, w: bw, h: bh, col: '#ffd23f' },
    { id: 'reset', label: '🔄 RESET', x: x0 + (bw + gap) * 2, y: y0, w: bw, h: bh, col: '#f97316' },
  ];
}

function move(s, p, i, to) {
  if (to === p.pos[i]) return;
  p.history.push([i, p.pos[i]]);
  if (p.history.length > 60) p.history.shift();
  p.pos[i] = to; p.moves += 1;
  p.hintMove = null;
  const seat = s.players.indexOf(p);
  if (solved(p)) {
    p.done = { t: s.t - s.phaseT, moves: p.moves };
    const isPar = p.moves <= s.par;
    const cfg = levelCfg(s.level);
    if (seat === 0) {
      const cp = isPar ? cfg.cpPar : cfg.cp;
      s.popAt = s.t;
      s.popTxt = isPar ? `⭐ PAR! ESCAPED! · 🪙+${cp} CP!` : `🛺 ESCAPED! · 🪙+${cp} CP!`;
      s.popCol = '#ffd23f';
      s.ev.push({ k: 'cpcoin', seat: 0, combo: isPar ? 4 : 2, n: cp });
    } else {
      s.ev.push({ k: 'star', seat, combo: isPar ? 3 : 1 });
    }
  } else if (seat === 0) {
    s.ev.push({ k: 'pass', seat: 0 });
  }
}

export default {
  hint: 'Drag any car or truck to slide it — drive the 🛺 Auto-Rickshaw out the EXIT!',
  noWait: true,
  pad: [['u', '▲'], ['d', '▼'], ['l', '◀'], ['r', '▶'], ['a', '✊ Hold']],
  drag: true,
  fullCanvas: true,
  init({ n, seed, level = 'normal' }) {
    const lvl = LEVELS[level] ? level : 'normal';
    const s = {
      n, seed, level: lvl, t: 0, lot: 1, vehicles: [], startPos: [], par: 0, phase: 'play', phaseT: 0, used: [], ev: [],
      lastW: W, lastH: H, popAt: -999, popTxt: '', popCol: '#ffd23f',
      players: seats(n).map(() => ({ score: 0, solved: 0, pos: [], vPos: [], history: [], hintMove: null, moves: 0, done: null, cur: 0, hold: false, prev: {} })),
    };
    newLot(s);
    return s;
  },
  score: (s, seat) => s.players?.[seat]?.score || 0,
  tapCard(s, x, y, here) {
    if (s.phase !== 'play') return null;
    const seat = here[0] ?? 0;
    const p = s.players?.[seat];
    if (!p) return null;
    const isPort = (s.lastH || H) > (s.lastW || W) * 1.1;
    // Allow 1-tap live difficulty switch (Easy / Normal / Hard) in solo play!
    if (s.n === 1) {
      const dHit = diffButtons(isPort).find(btn => x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h);
      if (dHit && dHit.lvl !== s.level) return { seat, rr: s.t, ans: dHit.id };
    }
    if (p.done) return null;
    const b = boardBox(0, 1, s.lastW || W, s.lastH || H);
    const hit = actionButtons(b, isPort).find(btn => x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h);
    if (!hit) return null;
    return { seat, rr: s.t, ans: hit.id };
  },
  dragSeat(s, x, y, mine) {
    const here = mine.slice(0, 2);
    const k = here.findIndex((seat, i) => {
      const b = boardBox(i, here.length, s.lastW || W, s.lastH || H);
      return x >= b.x && x < b.x + b.cell * N && y >= b.y && y < b.y + b.cell * N;
    });
    return here[Math.max(0, k)];
  },
  step(s, inputs) {
    s.t += 1;
    const since = s.t - s.phaseT;
    if (s.phase === 'play') {
      s.players.forEach((p, i) => {
        const inp = inputs[i] || {};
        // Live 1-tap difficulty switch in solo mode (Easy / Normal / Hard)!
        if (s.n === 1 && typeof inp.ans === 'string' && inp.ans.startsWith('lvl:')) {
          const nextLvl = inp.ans.slice(4);
          if (LEVELS[nextLvl] && nextLvl !== s.level) {
            s.level = nextLvl;
            s.lot = 1;
            s.used = [];
            p.score = 0; p.solved = 0;
            try { localStorage.setItem('chitplay.level', nextLvl); } catch {}
            newLot(s);
            s.popAt = s.t; s.popTxt = `${LEVELS[nextLvl].label} BOARDS!`; s.popCol = LEVELS[nextLvl].col;
            s.ev.push({ k: 'pass', seat: 0 });
            return;
          }
        }
        if (p.done) { p.prev = inp; return; }
        // 1-tap Undo / Hint / Reset actions!
        if (inp.ans === 'undo' && p.history.length) {
          const [idx, oldPos] = p.history.pop();
          p.pos[idx] = oldPos;
          p.moves = Math.max(0, p.moves - 1);
          p.hintMove = null;
          s.ev.push({ k: 'pass', seat: i });
        } else if (inp.ans === 'hint') {
          p.hintMove = bestMove(s.vehicles, p.pos);
          if (i === 0 && p.hintMove) {
            s.popAt = s.t; s.popTxt = '💡 SLIDE THE GLOWING VEHICLE!'; s.popCol = '#ffd23f';
            s.ev.push({ k: 'pass', seat: 0 });
          }
        } else if (inp.ans === 'reset' && p.moves > 0) {
          p.pos = s.startPos.slice();
          p.history = [];
          p.moves = 0;
          p.hintMove = null;
          s.ev.push({ k: 'pass', seat: i });
        }

        if (inp.drag) {
          const here = inp.drag, count = here.n === 2 ? 2 : 1;
          const boards = [0, 1].slice(0, count).map(k => boardBox(k, count, s.lastW || W, s.lastH || H));
          const b = boards.find(bb => here.x0 >= bb.x && here.x0 < bb.x + bb.cell * N && here.y0 >= bb.y && here.y0 < bb.y + bb.cell * N);
          if (b) {
            const c = Math.floor((here.x0 - b.x) / b.cell), r = Math.floor((here.y0 - b.y) / b.cell);
            const who = grid(s.vehicles, p.pos)[r * N + c];
            if (who >= 0) {
              const v = s.vehicles[who], delta = v.h ? here.x1 - here.x0 : here.y1 - here.y0;
              // Snappy drag threshold (even a crisp 30%-cell flick moves 1 slot!)
              let by = Math.round(delta / b.cell);
              if (by === 0 && Math.abs(delta) > b.cell * 0.25) by = Math.sign(delta);
              p.cur = who; p.hold = false;
              move(s, p, who, slideTo(s.vehicles, p.pos, who, p.pos[who] + by));
            }
          }
        }
        const press = (k) => inp[k] && !p.prev[k];
        if (press('a')) p.hold = !p.hold;
        const dir = press('l') ? [0, -1] : press('r') ? [0, 1] : press('u') ? [-1, 0] : press('d') ? [1, 0] : null;
        if (dir && !p.done) {
          const v = s.vehicles[p.cur];
          if (p.hold && (v.h ? dir[0] === 0 : dir[1] === 0)) move(s, p, p.cur, slideTo(s.vehicles, p.pos, p.cur, p.pos[p.cur] + (v.h ? dir[1] : dir[0])));
          else if (!p.hold) {
            const g = grid(s.vehicles, p.pos), from = g.indexOf(p.cur);
            let r = Math.floor(from / N), c = from % N;
            for (let k = 0; k < N; k++) {
              r += dir[0]; c += dir[1];
              if (r < 0 || r >= N || c < 0 || c >= N) break;
              const w = g[r * N + c];
              if (w >= 0 && w !== p.cur) { p.cur = w; break; }
            }
          }
        }
        p.prev = { a: inp.a, u: inp.u, d: inp.d, l: inp.l, r: inp.r };
      });
      if (s.players.every(p => p.done) || since >= LOT_TIME) {
        const order = s.players.map((p, i) => (p.done ? [p.done.t, i] : null)).filter(Boolean).sort((a, b) => a[0] - b[0]);
        s.players.forEach((p) => { if (p.done) { p.done.pts = pointsFor(p.done.moves, s.par); p.score += p.done.pts; p.solved += 1; } });
        if (s.n > 1 && order.length) { const first = s.players[order[0][1]]; first.score += 20; first.done.first = true; }
        s.phase = 'result'; s.phaseT = s.t;
      }
      return;
    }
    if (s.phase === 'result' && since >= RESULT) {
      if (s.lot >= TOTAL_LOTS) { s.phase = 'done'; return; }
      s.lot += 1;
      newLot(s);
    }
  },
  over(s) {
    if (s.phase !== 'done') return null;
    const scores = s.players.map(p => p.score), top = Math.max(...scores);
    return { scores, winners: top > 0 ? seats(s.n).filter(i => scores[i] === top) : [] };
  },
  bot(s, seat) {
    const p = s.players[seat];
    if (s.phase !== 'play' || p.done) return {};
    const v = (k) => { const x = Math.sin((s.lot * 29 + seat * 11 + k + p.moves * 7 + s.par) * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const every = 85 + Math.floor(v(1) * 105);
    if ((s.t - s.phaseT) % every !== every - 1) return {};
    const step = v(2) < 0.18 ? randomMove(s, p, v(3)) : bestMove(s.vehicles, p.pos);
    if (!step) return {};
    const b = boardBox(0, 1, s.lastW || W, s.lastH || H), veh = s.vehicles[step[0]], cell = cellOf(veh, p.pos[step[0]], 0);
    const x0 = b.x + (cell % N + 0.5) * b.cell, y0 = b.y + (Math.floor(cell / N) + 0.5) * b.cell, d = (step[1] - p.pos[step[0]]) * b.cell;
    return { drag: { x0, y0, x1: x0 + (veh.h ? d : 0), y1: y0 + (veh.h ? 0 : d) } };
  },
  hud(g, s, names) {
    scoreBar(g, s.players.map((p, i) => [names[i] || `P${i + 1}`, p.score, SEAT_COLORS[i]]));
  },
  draw(g, s, names, mine = [0]) {
    const tf = g.getTransform ? g.getTransform().a : 1;
    const realW = g.canvas ? (g.canvas.width / (tf || 1)) : W;
    const realH = g.canvas ? (g.canvas.height / (tf || 1)) : H;
    s.lastW = realW; s.lastH = realH;
    const isPort = realH > realW * 1.1;

    // Rich dark slate parking-garage gradient backdrop
    const bgGrad = g.createLinearGradient(0, 0, 0, realH);
    bgGrad.addColorStop(0, '#131824'); bgGrad.addColorStop(0.5, '#1d2432'); bgGrad.addColorStop(1, '#111621');
    g.fillStyle = bgGrad; g.fillRect(0, 0, realW, realH);

    const here = (mine.length ? mine : [0]).filter(i => s.players[i]).slice(0, 2);
    const b0 = boardBox(0, here.length, realW, realH);

    // Smooth visual glide interpolation for vehicles
    here.forEach((seat) => {
      const p = s.players[seat];
      if (!p.vPos || p.vPos.length !== p.pos.length) p.vPos = p.pos.slice();
      for (let i = 0; i < p.pos.length; i++) p.vPos[i] += (p.pos[i] - p.vPos[i]) * 0.34;
    });

    here.forEach((seat, k) => drawBoard(g, s, s.players[seat], boardBox(k, here.length, realW, realH), seat, here.length > 1 ? names[seat] : null));

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';

    if (isPort) {
      const cfg = levelCfg(s.level);
      const left = Math.max(0, Math.ceil((LOT_TIME - (s.t - s.phaseT)) * TICK));
      const timeStr = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      const me = s.players[here[0]];

      // Row 1 (y = 252): Live 1-tap Difficulty Switcher (🟢 EASY · 🟡 NORMAL · 🔴 HARD) cleanly BELOW DOM header!
      const dBtns = diffButtons(true);
      dBtns.forEach((btn) => {
        const on = s.level === btn.lvl;
        g.fillStyle = on ? 'rgba(28, 36, 60, .95)' : 'rgba(12, 16, 30, .74)';
        roundRect(g, btn.x, btn.y, btn.w, btn.h, 14); g.fill();
        g.strokeStyle = on ? btn.col : 'rgba(255,255,255,.16)';
        g.lineWidth = on ? 2.0 : 1.1; g.stroke();
        g.font = '900 12px system-ui, sans-serif';
        g.fillStyle = on ? btn.col : '#94a3b8';
        g.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 0.5);
      });

      // Row 2 (y = 288): Lot Progress + Moves/Par + Timer pills cleanly aligned!
      const row2Y = 288;
      const overPar = me && me.moves > s.par;
      const pills = [
        { txt: `LOT ${Math.min(s.lot, TOTAL_LOTS)}/${TOTAL_LOTS}`, col: cfg.col, w: 96 },
        { txt: `🛺 MOVES ${me?.moves || 0} · ⭐ PAR ${s.par}`, col: overPar ? '#f97316' : '#ffd23f', w: 184 },
        { txt: `⏱️ ${timeStr}`, col: left <= 20 ? '#ff5a5f' : '#e2e8f0', w: 88 },
      ];
      const gap = 8, totalW = pills.reduce((a, p) => a + p.w, 0) + gap * 2;
      let px = (realW - totalW) / 2;
      pills.forEach((pl) => {
        g.fillStyle = 'rgba(12, 16, 30, .86)';
        roundRect(g, px, row2Y - 13, pl.w, 26, 13); g.fill();
        g.strokeStyle = pl.col; g.lineWidth = 1.3; g.stroke();
        g.font = '900 11.5px system-ui, sans-serif'; g.fillStyle = pl.col;
        g.fillText(pl.txt, px + pl.w / 2, row2Y + 0.5);
        px += pl.w + gap;
      });

      // 1-Tap Undo / Hint / Reset Buttons cleanly below the parking lot!
      const btns = actionButtons(b0, true);
      btns.forEach((btn) => {
        const disabled = s.phase !== 'play' || me?.done || (btn.id === 'undo' && !(me?.history?.length)) || (btn.id === 'reset' && !(me?.moves > 0));
        g.fillStyle = disabled ? 'rgba(15, 20, 34, .55)' : 'rgba(22, 30, 52, .94)';
        roundRect(g, btn.x, btn.y, btn.w, btn.h, 14); g.fill();
        g.strokeStyle = disabled ? 'rgba(255,255,255,.14)' : btn.col;
        g.lineWidth = disabled ? 1.1 : 1.8; g.stroke();
        g.font = '900 14px system-ui, sans-serif';
        g.fillStyle = disabled ? '#64748b' : (btn.id === 'hint' ? '#ffd23f' : '#ffffff');
        g.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 0.5);
      });

      // Compact multi-player status row below buttons (only when >1 player)
      if (s.n > 1) {
        const py = b0.y + b0.cell * N + 96;
        s.players.forEach((p, i) => {
          const colW = Math.min(240, (realW - 36) / s.n);
          const cx = realW / 2 + (i - (s.n - 1) / 2) * colW;
          g.fillStyle = SEAT_COLORS[i]; g.font = '800 13px system-ui, sans-serif';
          g.fillText(names[i] || `P${i + 1}`, cx, py);
          g.font = '700 12px system-ui, sans-serif';
          g.fillStyle = p.done ? '#4ade80' : '#94a3b8';
          g.fillText(p.done ? `✓ ${p.done.moves} moves` : `${p.moves} moves`, cx, py + 17);
        });
      }

      // Floating Par / CP Coin / Hint Callout cleanly above the board (y = b0.y - 16)
      const age = s.t - (s.popAt ?? -999);
      if (age >= 0 && age < 52 && s.popTxt) {
        g.save();
        g.globalAlpha = 1 - age / 52;
        g.font = '900 20px system-ui, sans-serif';
        g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineWidth = 5;
        g.fillStyle = s.popCol || '#ffd23f';
        const fy = Math.max(320, b0.y - 12) - age * 0.55;
        g.strokeText(s.popTxt, realW / 2, fy); g.fillText(s.popTxt, realW / 2, fy);
        g.restore();
      }
    } else {
      const cx = here.length > 1 ? W - 64 : 480;
      g.fillStyle = '#9fb0c0'; g.font = '800 14px system-ui, sans-serif';
      g.fillText(`LOT ${Math.min(s.lot, TOTAL_LOTS)} / ${TOTAL_LOTS} · ${(s.level || 'normal').toUpperCase()}`, cx, 78);
      g.fillStyle = '#fff'; g.font = '900 18px system-ui, sans-serif';
      g.fillText(`Par: ${s.par} moves`, cx, 104);
      if (here.length === 1) {
        const me = s.players[here[0]];
        g.fillStyle = '#ffd23f'; g.font = '900 30px system-ui, sans-serif'; g.fillText(`${me.moves}`, cx, 144);
        g.fillStyle = '#9fb0c0'; g.font = '700 13px system-ui, sans-serif'; g.fillText('your moves', cx, 168);
      }
      if (s.phase === 'play') {
        const left = Math.max(0, Math.ceil((LOT_TIME - (s.t - s.phaseT)) * TICK));
        g.fillStyle = '#9fb0c0'; g.font = '700 13px system-ui, sans-serif'; g.fillText(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`, cx, 190);
      }
      s.players.forEach((p, i) => {
        const y = 222 + i * 38;
        g.fillStyle = SEAT_COLORS[i]; g.font = '800 14px system-ui, sans-serif'; g.fillText(names[i] || `P${i + 1}`, cx, y);
        g.font = '700 12px system-ui, sans-serif';
        g.fillStyle = p.done ? '#3ddc6a' : '#9fb0c0';
        g.fillText(p.done ? `out in ${p.done.moves} moves!` : `${p.moves} moves`, cx, y + 19);
      });
    }
    g.restore();
    this.hud(g, s, names);
  },
};

function drawBoard(g, s, p, b, seat, label) {
  const size = b.cell * N;
  if (label) { g.fillStyle = SEAT_COLORS[seat]; g.font = '800 13px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(label, b.x, b.y - 10); }

  // Metallic outer parking kerb with drop shadow
  g.save();
  g.fillStyle = 'rgba(0,0,0,.45)';
  roundRect(g, b.x - 10, b.y - 6, size + 24, size + 24, 18); g.fill();
  g.fillStyle = '#64748b';
  roundRect(g, b.x - 10, b.y - 10, size + 20, size + 20, 16); g.fill();
  g.strokeStyle = '#94a3b8'; g.lineWidth = 2; g.stroke();

  // Dark textured tarmac lot floor
  g.fillStyle = '#272f3b';
  roundRect(g, b.x, b.y, size, size, 8); g.fill();

  // Painted parking bay grid + subtle exit lane stripe on Row 2
  const gy = b.y + EXIT_ROW * b.cell;
  g.fillStyle = 'rgba(255, 210, 63, .07)';
  g.fillRect(b.x, gy, size, b.cell);
  g.strokeStyle = 'rgba(255,255,255,.09)'; g.lineWidth = 1.5;
  for (let k = 1; k < N; k++) {
    g.beginPath(); g.moveTo(b.x + k * b.cell, b.y); g.lineTo(b.x + k * b.cell, b.y + size);
    g.moveTo(b.x, b.y + k * b.cell); g.lineTo(b.x + size, b.y + k * b.cell); g.stroke();
  }

  // Open EXIT gate on right edge of Row 2 with pulsing golden arrows!
  g.fillStyle = '#272f3b'; g.fillRect(b.x + size - 1, gy, 13, b.cell);
  g.fillStyle = '#22c55e'; g.fillRect(b.x + size + 1, gy - 4, 8, 5); g.fillRect(b.x + size + 1, gy + b.cell - 1, 8, 5);
  const pulse = 0.65 + Math.sin(s.t * 0.16) * 0.35;
  g.fillStyle = `rgba(255, 210, 63, ${pulse.toFixed(2)})`;
  for (let k = 0; k < 3; k++) {
    const ax = b.x + size + 14 + k * 9 + ((s.t * 0.25) % 4);
    g.beginPath(); g.moveTo(ax, gy + b.cell * 0.28); g.lineTo(ax + 7, gy + b.cell / 2); g.lineTo(ax, gy + b.cell * 0.72); g.fill();
  }
  g.font = '900 11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffd23f';
  g.fillText('EXIT', b.x + size + 28, gy + b.cell * 0.12);

  // Draw vehicles with smooth gliding positions (p.vPos)
  const drive = p.done && s.phase === 'play' ? Math.min(1, (s.t - s.phaseT - p.done.t) / DRIVE) : 0;
  const vPos = p.vPos || p.pos;
  s.vehicles.forEach((v, i) => {
    const posNow = vPos[i] ?? p.pos[i];
    let x = b.x + (v.h ? posNow : v.fix) * b.cell, y = b.y + (v.h ? v.fix : posNow) * b.cell;
    if (i === 0 && (drive > 0 || (p.done && s.phase !== 'play'))) x += (drive || 1) * b.cell * 2.4;
    if (i === 0 && x > b.x + size + 28) return;

    const w = (v.h ? v.len : 1) * b.cell, hh = (v.h ? 1 : v.len) * b.cell, pad = b.cell * 0.085;
    const vx = x + pad, vy = y + pad, vw = w - pad * 2, vh = hh - pad * 2, rad = b.cell * 0.20;
    const color = i === 0 ? '#16a34a' : VEHICLE_COLORS[(i - 1) % VEHICLE_COLORS.length];

    // Drop shadow
    g.fillStyle = 'rgba(0,0,0,.42)'; roundRect(g, vx + 3, vy + 4, vw, vh, rad); g.fill();

    // Vehicle body with sleek top-down shading
    const grad = v.h ? g.createLinearGradient(vx, vy, vx, vy + vh) : g.createLinearGradient(vx, vy, vx + vw, vy);
    grad.addColorStop(0, color); grad.addColorStop(0.5, color); grad.addColorStop(1, 'rgba(0,0,0,.22)');
    g.fillStyle = color; roundRect(g, vx, vy, vw, vh, rad); g.fill();
    g.strokeStyle = i === 0 ? '#fde047' : 'rgba(255,255,255,.22)'; g.lineWidth = i === 0 ? 2.5 : 1.4; g.stroke();

    if (i === 0) {
      // Hero ChitPlay Green-Gold Auto-Rickshaw 🛺!
      g.fillStyle = '#ffd23f';
      roundRect(g, vx + vw * 0.08, vy + vh * 0.14, vw * 0.58, vh * 0.72, rad * 0.7); g.fill();
      // Windshield
      g.fillStyle = '#bae6fd';
      roundRect(g, vx + vw * 0.68, vy + vh * 0.18, vw * 0.18, vh * 0.64, 5); g.fill();
      // Bright twin headlights pointing right toward EXIT!
      g.fillStyle = '#fef08a';
      g.beginPath(); g.arc(vx + vw - 4, vy + vh * 0.26, 4.5, 0, Math.PI * 2); g.arc(vx + vw - 4, vy + vh * 0.74, 4.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#14532d'; g.font = '900 13px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('🛺', vx + vw * 0.37, vy + vh * 0.52);
    } else {
      // Sleek Car / Bus / Truck with windshields + headlights + subtle slide arrows
      g.fillStyle = 'rgba(186, 230, 253, .62)';
      if (v.h) {
        roundRect(g, vx + vw * 0.64, vy + vh * 0.18, vw * 0.20, vh * 0.64, 5); g.fill();
        roundRect(g, vx + vw * 0.14, vy + vh * 0.22, vw * 0.14, vh * 0.56, 4); g.fill();
        g.fillStyle = 'rgba(255,255,255,.16)';
        roundRect(g, vx + vw * 0.30, vy + vh * 0.18, vw * 0.31, vh * 0.64, 5); g.fill();
      } else {
        roundRect(g, vx + vw * 0.18, vy + vh * 0.14, vw * 0.64, vh * 0.20, 5); g.fill();
        roundRect(g, vx + vw * 0.22, vy + vh * 0.72, vw * 0.56, vh * 0.14, 4); g.fill();
        g.fillStyle = 'rgba(255,255,255,.16)';
        roundRect(g, vx + vw * 0.18, vy + vh * 0.36, vw * 0.64, vh * 0.33, 5); g.fill();
      }
      // Subtle slide axis indicator (⇄ or ⇅)
      g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '800 14px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(v.h ? '⇄' : '⇅', vx + vw / 2, vy + vh / 2);
    }

    // Golden pulsing Hint highlight if player tapped 💡 HINT!
    if (p.hintMove && p.hintMove[0] === i && !p.done && s.phase === 'play') {
      const dir = Math.sign(p.hintMove[1] - p.pos[i]);
      const hPulse = 0.55 + Math.abs(Math.sin(s.t * 0.2)) * 0.45;
      g.strokeStyle = `rgba(255, 210, 63, ${hPulse.toFixed(2)})`; g.lineWidth = 4.5;
      roundRect(g, vx - 4, vy - 4, vw + 8, vh + 8, rad + 3); g.stroke();
      g.fillStyle = '#ffd23f'; g.font = '900 22px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const arrow = v.h ? (dir > 0 ? '➔' : '⬅') : (dir > 0 ? '⬇' : '⬆');
      g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 4;
      g.strokeText(arrow, vx + vw / 2, vy + vh / 2); g.fillText(arrow, vx + vw / 2, vy + vh / 2);
    }
  });

  if (p.done && s.phase === 'play') {
    g.fillStyle = 'rgba(10, 22, 16, .82)';
    roundRect(g, b.x + 24, b.y + size / 2 - 30, size - 48, 60, 16); g.fill();
    g.strokeStyle = '#4ade80'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#4ade80'; g.font = '900 22px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`🛺 OUT IN ${p.done.moves} MOVES!`, b.x + size / 2, b.y + size / 2);
  }
  g.restore();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export function bestMove(vs, start) {
  const key = (p) => p.join(','), seen = new Map([[key(start), null]]);
  let front = [start];
  while (front.length) {
    const next = [];
    for (const p of front) {
      if (p[0] === N - 2) {
        let k = key(p), step = null;
        while (seen.get(k)) { step = seen.get(k); k = step.from; }
        return step ? [step.i, step.to] : null;
      }
      const g = grid(vs, p);
      vs.forEach((v, i) => {
        for (const dir of [-1, 1]) {
          for (let q = p[i] + dir; q >= 0 && q + v.len <= N; q += dir) {
            const cell = dir > 0 ? cellOf(v, q, v.len - 1) : cellOf(v, q, 0);
            if (g[cell] >= 0 && g[cell] !== i) break;
            const n = p.slice(); n[i] = q; const k = key(n);
            if (!seen.has(k)) { seen.set(k, { from: key(p), i, to: q }); next.push(n); }
          }
        }
      });
    }
    front = next;
  }
  return null;
}

function randomMove(s, p, r) {
  const options = [];
  s.vehicles.forEach((v, i) => { for (const to of [slideTo(s.vehicles, p.pos, i, 0), slideTo(s.vehicles, p.pos, i, N)]) if (to !== p.pos[i]) options.push([i, to]); });
  return options.length ? options[Math.floor(r * options.length)] : null;
}
