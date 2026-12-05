/**
 * Ghost Hostel: survive one haunted night in a 3D hostel! Sleep to earn gold coins, tap the 1-tap Upgrade Dock
 * to level up your Bed (more coins/sec), strengthen your Door, build Fans to blast the ghost back, and Repair
 * on the fly. Repel the ghost from your door or survive till sunrise to earn real CP Coins!
 */
import { H, rnd, scoreBar, SEAT_COLORS, seats, TICK, W } from './lib.js?v=20261120-0817';

export const NIGHT = 60 * 120;          // crisp 2-minute haunted night until sunrise
export const WAKE = 60 * 12;            // ghost wakes after 12s so action starts fast!
export const RAGE = NIGHT - 60 * 35;
export const CORRIDOR_Y = 300;
export const ALTAR = { x: W / 2, y: 370 };
export const BED = { income: [2, 5, 9, 15, 23, 34], cost: [15, 40, 95, 210, 420] };
export const DOOR = { hp: [120, 240, 440, 760, 1200, 1850], cost: [20, 55, 130, 270, 540] };
export const FAN = { dps: [0, 8, 17, 29, 46, 70, 102], cost: [25, 60, 140, 290, 580, 1050] };
export const ITEMS = ['bed', 'door', 'fan', 'fix'];
export const ITEM_ICON = { bed: '🛏️', door: '🚪', fan: '🌀', fix: '🔧' };
export const ITEM_NAME = { bed: 'BED', door: 'DOOR', fan: 'FAN', fix: 'FIX' };
const r1 = (v) => Math.round(v * 10) / 10;
export const roomX = (s, i) => (W / s.rooms) * (i + 0.5);
export const ghostHp = (lv) => Math.round(260 * Math.pow(1.55, lv - 1));
const ghostDps = (lv) => 6 * Math.pow(1.52, lv - 1);
const fixCost = (p) => 8 + p.door * 6;

export function costOf(p, item) {
  if (item === 'bed') return BED.cost[p.bed] ?? null;
  if (item === 'door') return DOOR.cost[p.door] ?? null;
  if (item === 'fan') return FAN.cost[p.fan] ?? null;
  if (item === 'fix') return p.hp < DOOR.hp[p.door] && p.fixWait <= 0 ? fixCost(p) : null;
  return null;
}

function buyItem(s, p, i, item) {
  const c = costOf(p, item);
  if (c == null || p.coins < c) { s.ev.push({ k: 'nope', seat: i }); return; }
  p.coins -= c;
  if (item === 'bed') {
    p.bed += 1;
    if (i === 0) { s.popAt = s.t; s.popTxt = `🛏️ BED LV ${p.bed + 1}! (+${BED.income[p.bed]}/s)`; s.popCol = '#ffd23f'; }
  } else if (item === 'door') {
    const before = DOOR.hp[p.door]; p.door += 1; p.hp += DOOR.hp[p.door] - before;
    if (i === 0) { s.popAt = s.t; s.popTxt = `🚪 DOOR LV ${p.door + 1}!`; s.popCol = '#7dff9a'; }
  } else if (item === 'fan') {
    p.fan += 1;
    if (i === 0) { s.popAt = s.t; s.popTxt = `🌀 FAN LV ${p.fan}! (${FAN.dps[p.fan]} DPS)`; s.popCol = '#7df9ff'; }
  } else {
    p.hp = Math.min(DOOR.hp[p.door], p.hp + DOOR.hp[p.door] * 0.45);
    p.fixWait = 60 * 3.5;
    if (i === 0) { s.popAt = s.t; s.popTxt = '🔧 DOOR REPAIRED!'; s.popCol = '#4ade80'; }
  }
  p.hp = r1(p.hp);
  s.upgradeAt = s.t; s.upgradeSeat = i;
  s.ev.push({ k: 'buy', seat: i, item });
}

function pickTarget(s) {
  const open = s.players.map((p, i) => [p, i]).filter(([p]) => p.alive);
  if (!open.length) return -1;
  let bestI = open[0][1], bestV = Infinity;
  open.forEach(([p, i]) => {
    const v = p.hp + p.fan * 60 + rnd(s) * 120;
    if (v < bestV) { bestV = v; bestI = i; }
  });
  return bestI;
}

/** Compute the 4 crisp 1-tap Upgrade Card rectangles cleanly ABOVE bottom social buttons. */
function cardRects(actualH) {
  const isPort = actualH > H;
  if (isPort) {
    // 4 spacious centered cards cleanly ABOVE the bottom-right 🎁 💬 buttons — zero overlap!
    const cw = 148, ch = 104, gap = 8, totalW = cw * 4 + gap * 3, x0 = (W - totalW) / 2, y0 = actualH - 224;
    return ITEMS.map((item, idx) => ({ item, idx, x: x0 + idx * (cw + gap), y: y0, w: cw, h: ch }));
  }
  const cw = 136, ch = 56, gap = 10, totalW = cw * 4 + gap * 3, x0 = (W - totalW) / 2, y0 = H - 64;
  return ITEMS.map((item, idx) => ({ item, idx, x: x0 + idx * (cw + gap), y: y0, w: cw, h: ch }));
}

export default {
  hint: 'Tap 🛏️ Bed, 🚪 Door, 🌀 Fan, or 🔧 Fix cards to upgrade!',
  noWait: true,
  fullCanvas: true,
  pad: [],
  init({ n, seed }) {
    const rooms = Math.max(n, 1);
    const s = {
      n, rooms, seed, t: 0, ev: [], done: null, lastH: H,
      popAt: -999, popTxt: '', popCol: '#ffd23f', upgradeAt: -99, upgradeSeat: -1,
      ghost: { x: ALTAR.x, y: ALTAR.y, lv: 1, hp: ghostHp(1), max: ghostHp(1), mode: 'sleep', target: -1, levelAt: WAKE + 60 * 26, hitFlash: 0 },
      players: seats(n).map(() => ({ alive: true, coins: 22, earned: 0, bed: 0, door: 0, hp: DOOR.hp[0], fan: 0, pick: 0, fixWait: 0, was: {}, bang: 0 })),
    };
    return s;
  },
  tapCard(s, x, y, here) {
    const seat = here[0] ?? 0;
    if (!s.players?.[seat]?.alive) return null;
    const rects = cardRects(s.lastH || H);
    const hit = rects.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (!hit) return null;
    return { seat, rr: s.t, ans: hit.item };
  },
  step(s, inputs) {
    if (s.done) return;
    s.t += 1;
    const gh = s.ghost;

    s.players.forEach((p, i) => {
      if (!p.alive) return;
      const inp = inputs[i] || {};
      // Direct 1-tap Upgrade Card purchase!
      if (typeof inp.ans === 'string' && ITEMS.includes(inp.ans)) {
        p.pick = ITEMS.indexOf(inp.ans);
        buyItem(s, p, i, inp.ans);
      }
      // Keyboard / bot fallback support
      ['l', 'r', 'a'].forEach((k) => {
        if (inp[k] && !p.was[k]) {
          if (k === 'l') p.pick = (p.pick + ITEMS.length - 1) % ITEMS.length;
          if (k === 'r') p.pick = (p.pick + 1) % ITEMS.length;
          if (k === 'a') buyItem(s, p, i, ITEMS[p.pick]);
        }
        p.was[k] = !!inp[k];
      });
      if (Number.isInteger(inp.pick) && inp.pick >= 0 && inp.pick < ITEMS.length) p.pick = inp.pick;
      // Bed pays every second
      if (s.t % 60 === 0) { const c = BED.income[p.bed]; p.coins += c; p.earned += c; }
      if (p.fixWait > 0) p.fixWait -= 1;
      if (p.bang > 0) p.bang -= 1;
    });

    if (gh.hitFlash > 0) gh.hitFlash -= 1;
    if (s.t >= gh.levelAt) {
      gh.lv += 1; gh.levelAt = s.t + 60 * 26;
      const k = gh.hp / gh.max; gh.max = ghostHp(gh.lv); gh.hp = r1(gh.max * k);
      s.ev.push({ k: 'round', seat: -1, level: gh.lv });
    }
    if (s.t === RAGE) s.ev.push({ k: 'rage', seat: -1 });
    if (gh.mode === 'sleep' && s.t >= WAKE) { gh.mode = 'walk'; gh.target = pickTarget(s); s.ev.push({ k: 'wake', seat: -1 }); }

    const toward = (x, y, speed) => {
      const dx = x - gh.x, dy = y - gh.y, d = Math.hypot(dx, dy);
      if (d < speed * TICK) { gh.x = x; gh.y = y; return true; }
      gh.x = r1(gh.x + (dx / d) * speed * TICK); gh.y = r1(gh.y + (dy / d) * speed * TICK);
      return false;
    };

    if (gh.mode === 'walk') {
      if (gh.target < 0 || !s.players[gh.target].alive) gh.target = pickTarget(s);
      if (gh.target >= 0 && toward(roomX(s, gh.target), CORRIDOR_Y - 40, 115)) gh.mode = 'attack';
    } else if (gh.mode === 'attack') {
      const p = s.players[gh.target];
      if (!p || !p.alive) { gh.mode = 'walk'; gh.target = pickTarget(s); }
      else {
        p.hp = r1(p.hp - ghostDps(gh.lv) * (s.t > RAGE ? 1.45 : 1) * TICK);
        if (s.t % 30 === 0) { p.bang = 12; s.ev.push({ k: 'bang', seat: gh.target }); }
        if (p.fan > 0) { gh.hp = r1(gh.hp - FAN.dps[p.fan] * TICK); gh.hitFlash = 4; }
        if (p.hp <= 0) {
          p.hp = 0; p.alive = false;
          s.ev.push({ k: 'crash', seat: gh.target });
          gh.target = pickTarget(s); gh.mode = 'walk';
        } else if (gh.hp <= gh.max * 0.25) {
          gh.mode = 'retreat';
          if (gh.target === 0) {
            s.popAt = s.t; s.popTxt = '🌀 GHOST REPELLED! · 🪙+1 CP!'; s.popCol = '#ffd23f';
            s.ev.push({ k: 'cpcoin', seat: 0, combo: 3, n: 1 });
          } else {
            s.ev.push({ k: 'star', seat: gh.target });
          }
        }
      }
    } else if (gh.mode === 'retreat') {
      if (gh.hp <= 0) { gh.mode = 'gone'; s.ev.push({ k: 'banish', seat: -1 }); }
      else if (toward(ALTAR.x, ALTAR.y, 155)) gh.mode = 'heal';
    } else if (gh.mode === 'heal') {
      gh.hp = r1(Math.min(gh.max, gh.hp + gh.max * 0.16 * TICK));
      if (gh.hp >= gh.max) { gh.mode = 'walk'; gh.target = pickTarget(s); }
    }

    if (gh.mode !== 'gone' && gh.hp <= 0) { gh.mode = 'gone'; s.ev.push({ k: 'banish', seat: -1 }); }
    if (gh.mode === 'gone' || s.t >= NIGHT) {
      s.done = gh.mode === 'gone' ? 'banished' : 'sunrise';
      if (s.players[0]?.alive) {
        const reward = s.done === 'banished' ? 3 : 2;
        s.ev.push({ k: 'cpcoin', seat: 0, combo: 4, n: reward });
      }
    } else if (!s.players.some(p => p.alive)) {
      s.done = 'caught';
    }
  },
  over(s) {
    if (!s.done) return null;
    const scores = s.players.map(p => p.earned + (p.alive ? 100 + (s.done === 'banished' ? 150 : 0) : 0));
    const winners = s.done === 'caught' ? [] : seats(s.n).filter(i => s.players[i].alive);
    return {
      scores, winners,
      note: s.done === 'banished' ? '🌀 Ghost banished! (+3 CP Coins)' : s.done === 'sunrise' ? '🌅 You survived till sunrise! (+2 CP Coins)' : '👻 The ghost caught everyone.',
    };
  },
  bot(s, seat) {
    const p = s.players[seat];
    if (!p?.alive || (s.t + seat * 11) % (16 + ((s.seed + seat) % 4) * 6)) return {};
    const want = (() => {
      const max = DOOR.hp[p.door], under = s.ghost.mode === 'attack' && s.ghost.target === seat;
      if (under && p.fan === 0) return 'fan';
      if (under && p.hp < max * 0.7 && DOOR.cost[p.door] != null && p.coins >= DOOR.cost[p.door]) return 'door';
      if (p.hp < max * 0.45 && costOf(p, 'fix') != null) return 'fix';
      if (p.bed < 2 || (p.bed < 4 && s.t < NIGHT * 0.45 && p.bed <= p.door)) return 'bed';
      if (p.door <= p.fan) return 'door';
      return p.fan < FAN.cost.length ? 'fan' : 'door';
    })();
    const c = costOf(p, want);
    if (c == null || p.coins < c) return {};
    return { ans: want };
  },
  hud(g, s, names) {
    scoreBar(g, s.players.map((p, i) => [names[i] || `P${i + 1}`, p.alive ? `💰${p.coins}` : `💰${p.coins} ✕`, SEAT_COLORS[i]]));
    const transformScale = g.getTransform ? g.getTransform().a : 2;
    const actualH = g.canvas.height / (transformScale || 2);
    s.lastH = actualH;
    const isPort = actualH > H;
    const me = s.players[0];
    const gh = s.ghost;
    const left = Math.max(0, NIGHT - s.t), mm = Math.floor(left / 3600), ss = Math.floor((left % 3600) / 60);
    const timeStr = `${mm}:${String(ss).padStart(2, '0')}`;

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';

    if (isPort) {
      // Row 1 (y = 250): Sunrise Countdown Pill + Ghost Level/HP Pill cleanly BELOW DOM You/Opponent cards!
      const topY = 250;
      const sunW = 174, ghW = 170, gap = 10;
      const x0 = (W - (sunW + gap + ghW)) / 2;

      // Sunrise timer pill
      g.fillStyle = 'rgba(12, 10, 28, .88)';
      g.beginPath(); if (g.roundRect) g.roundRect(x0, topY - 14, sunW, 28, 14); else g.rect(x0, topY - 14, sunW, 28); g.fill();
      g.fillStyle = 'rgba(255, 210, 122, .22)';
      g.beginPath(); if (g.roundRect) g.roundRect(x0 + 2, topY - 12, Math.max(8, (sunW - 4) * (s.t / NIGHT)), 24, 12); else g.rect(x0 + 2, topY - 12, (sunW - 4) * (s.t / NIGHT), 24); g.fill();
      g.strokeStyle = s.t > RAGE ? '#ff6b6b' : 'rgba(255, 224, 150, .6)'; g.lineWidth = 1.4;
      g.beginPath(); if (g.roundRect) g.roundRect(x0, topY - 14, sunW, 28, 14); else g.rect(x0, topY - 14, sunW, 28); g.stroke();
      g.font = '900 12px system-ui, sans-serif'; g.fillStyle = '#ffe9a8';
      g.fillText(`${s.t > NIGHT * 0.78 ? '🌅' : '🌙'} ${timeStr} SUNRISE`, x0 + sunW / 2, topY + 0.5);

      // Ghost level + HP bar pill
      const gx = x0 + sunW + gap;
      g.fillStyle = 'rgba(12, 10, 28, .88)';
      g.beginPath(); if (g.roundRect) g.roundRect(gx, topY - 14, ghW, 28, 14); else g.rect(gx, topY - 14, ghW, 28); g.fill();
      const ghPct = Math.max(0, Math.min(1, gh.hp / gh.max));
      g.fillStyle = s.t > RAGE ? 'rgba(239, 68, 68, .42)' : 'rgba(168, 85, 247, .38)';
      g.beginPath(); if (g.roundRect) g.roundRect(gx + 2, topY - 12, Math.max(6, (ghW - 4) * ghPct), 24, 12); else g.rect(gx + 2, topY - 12, (ghW - 4) * ghPct, 24); g.fill();
      g.strokeStyle = s.t > RAGE ? '#ff5a5f' : '#c084fc'; g.lineWidth = 1.4;
      g.beginPath(); if (g.roundRect) g.roundRect(gx, topY - 14, ghW, 28, 14); else g.rect(gx, topY - 14, ghW, 28); g.stroke();
      g.fillStyle = '#ffffff';
      const ghLabel = gh.mode === 'sleep' ? `👻 WAKES ${Math.ceil((WAKE - s.t) / 60)}s` : `👻 LV ${gh.lv}${s.t > RAGE ? ' 😡' : ''} · ${Math.round(ghPct * 100)}%`;
      g.fillText(ghLabel, gx + ghW / 2, topY + 0.5);

      // Row 2 (y = 290): YOUR Room Status Pill (Door HP + Income + Fan DPS)
      if (me) {
        const myW = 354, myY = 290, mx = (W - myW) / 2;
        const hpPct = Math.max(0, Math.min(1, me.hp / DOOR.hp[me.door]));
        g.fillStyle = 'rgba(12, 10, 28, .86)';
        g.beginPath(); if (g.roundRect) g.roundRect(mx, myY - 13, myW, 26, 13); else g.rect(mx, myY - 13, myW, 26); g.fill();
        g.strokeStyle = hpPct < 0.35 ? '#ff4d4d' : 'rgba(255,210,63,.55)'; g.lineWidth = 1.3; g.stroke();
        // Door HP bar inside left side
        const bx = mx + 64, bw = 96;
        g.fillStyle = 'rgba(255,255,255,.15)';
        g.beginPath(); if (g.roundRect) g.roundRect(bx, myY - 5, bw, 10, 5); else g.rect(bx, myY - 5, bw, 10); g.fill();
        g.fillStyle = hpPct > 0.45 ? '#4ade80' : hpPct > 0.22 ? '#facc15' : '#ff4d4d';
        g.beginPath(); if (g.roundRect) g.roundRect(bx, myY - 5, Math.max(4, bw * hpPct), 10, 5); else g.rect(bx, myY - 5, bw * hpPct, 10); g.fill();
        g.font = '900 11.5px system-ui, sans-serif';
        g.fillStyle = '#ffd23f'; g.fillText('🚪 DOOR', mx + 34, myY + 0.5);
        g.fillStyle = '#f8fafc'; g.fillText(`${Math.round(hpPct * 100)}%`, bx + bw + 24, myY + 0.5);
        g.fillStyle = '#ffd23f'; g.fillText(`💰+${BED.income[me.bed]}/s`, mx + 246, myY + 0.5);
        g.fillStyle = '#7df9ff'; g.fillText(`🌀${FAN.dps[me.fan]} DPS`, mx + 314, myY + 0.5);
      }

      // Urgent Alert when ghost is approaching or banging YOUR door (y = 332)
      if (me?.alive && gh.target === 0 && (gh.mode === 'attack' || gh.mode === 'walk')) {
        const hot = gh.mode === 'attack';
        const aw = 310, ay = 332;
        g.fillStyle = hot ? (Math.floor(s.t / 8) % 2 ? 'rgba(210, 24, 48, .92)' : 'rgba(135, 14, 34, .92)') : 'rgba(95, 28, 92, .88)';
        g.beginPath(); if (g.roundRect) g.roundRect(W / 2 - aw / 2, ay - 14, aw, 28, 14); else g.rect(W / 2 - aw / 2, ay - 14, aw, 28); g.fill();
        g.strokeStyle = hot ? '#ffd23f' : '#e879f9'; g.lineWidth = 1.6; g.stroke();
        g.fillStyle = '#ffffff'; g.font = '900 13px system-ui, sans-serif';
        g.fillText(hot ? '⚠️ GHOST AT YOUR DOOR! TAP 🌀 OR 🔧!' : '👻 GHOST HEADING TO YOUR ROOM!', W / 2, ay + 0.5);
      }

      // Floating Upgrade / CP Coin Callout (y = 374)
      const age = s.t - (s.popAt ?? -999);
      if (age >= 0 && age < 48 && s.popTxt) {
        g.save();
        g.globalAlpha = 1 - age / 48;
        g.font = '900 20px system-ui, sans-serif';
        g.strokeStyle = 'rgba(0,0,0,.82)'; g.lineWidth = 5;
        g.fillStyle = s.popCol || '#ffd23f';
        const py = 374 - age * 0.6;
        g.strokeText(s.popTxt, W / 2, py); g.fillText(s.popTxt, W / 2, py);
        g.restore();
      }
    } else {
      g.font = '800 15px system-ui, sans-serif'; g.fillStyle = '#ffe9a8';
      g.fillText(`🌙 ${timeStr} to sunrise · 👻 Lv ${gh.lv}${s.t > RAGE ? ' 😡' : ''}`, W / 2, 58);
      if (gh.mode !== 'sleep' && gh.mode !== 'gone') {
        g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(W / 2 - 80, 68, 160, 6);
        g.fillStyle = '#b48cff'; g.fillRect(W / 2 - 80, 68, 160 * (gh.hp / gh.max), 6);
      }
    }

    // 4-Card 1-Tap Upgrade Dock + Crystal-Clear Step-by-Step Guide Pill for YOUR room!
    if (me?.alive) {
      const rects = cardRects(actualH);
      const underAttack = gh.target === 0 && (gh.mode === 'attack' || gh.mode === 'walk');
      const hpPct = me.hp / DOOR.hp[me.door];

      if (isPort) {
        // Dynamic 1-line guide pill right above the 4 Upgrade Cards so ANY player knows what to do instantly!
        const tipTxt = gh.mode === 'sleep'
          ? '💡 Tap 🛏️ BED to earn faster coins before 👻 wakes!'
          : (gh.target === 0 && gh.mode === 'attack')
          ? '🚨 GHOST AT YOUR DOOR! Tap 🌀 FAN & 🔧 FIX now!'
          : (gh.target === 0 && gh.mode === 'walk')
          ? '⚠️ Ghost heading to YOUR room! Buy 🌀 FAN or 🚪 DOOR!'
          : me.fan === 0
          ? '💡 Buy a 🌀 FAN to blast the ghost away from your door!'
          : hpPct < 0.55
          ? '🔧 Your door is damaged — tap 🔧 FIX or 🚪 DOOR!'
          : '🌙 Upgrade 🛏️ Bed, 🚪 Door & 🌀 Fans — survive till sunrise!';
        const tipY = rects[0].y - 26;
        g.font = '800 12.5px system-ui, sans-serif';
        const tipW = Math.min(W - 24, Math.max(300, g.measureText(tipTxt).width + 28));
        g.fillStyle = underAttack ? 'rgba(155, 22, 42, .88)' : 'rgba(12, 12, 32, .84)';
        g.beginPath(); if (g.roundRect) g.roundRect(W / 2 - tipW / 2, tipY - 14, tipW, 28, 14); else g.rect(W / 2 - tipW / 2, tipY - 14, tipW, 28); g.fill();
        g.strokeStyle = underAttack ? '#ffd23f' : 'rgba(148, 163, 184, .4)'; g.lineWidth = 1.3; g.stroke();
        g.fillStyle = underAttack ? '#fff7d6' : '#e2e8f0';
        g.fillText(tipTxt, W / 2, tipY + 0.5);
      }

      const SUB = { bed: 'More Coins', door: 'Strong Door', fan: 'Hit Ghost', fix: 'Heal Door' };
      rects.forEach((r) => {
        const c = costOf(me, r.item);
        const canBuy = c != null && me.coins >= c;
        const urgent = underAttack && canBuy && (r.item === 'fan' || r.item === 'fix' || (r.item === 'door' && hpPct < 0.6));
        const lvTxt = r.item === 'bed' ? `LV ${me.bed + 1}` : r.item === 'door' ? `LV ${me.door + 1}` : r.item === 'fan' ? `LV ${me.fan}` : `${Math.round(hpPct * 100)}%`;
        const priceTxt = c == null ? (r.item === 'fix' ? (me.fixWait > 0 ? `⏳ ${Math.ceil(me.fixWait / 60)}s` : 'FULL ✓') : 'MAX ✓') : `💰 ${c}`;

        g.fillStyle = urgent ? (Math.floor(s.t / 10) % 2 ? 'rgba(20, 72, 62, .94)' : 'rgba(14, 48, 56, .92)') : canBuy ? 'rgba(18, 22, 48, .92)' : 'rgba(12, 10, 26, .78)';
        g.beginPath(); if (g.roundRect) g.roundRect(r.x, r.y, r.w, r.h, 16); else g.rect(r.x, r.y, r.w, r.h); g.fill();
        g.strokeStyle = urgent ? '#4ade80' : canBuy ? '#ffd23f' : 'rgba(255, 255, 255, .18)';
        g.lineWidth = urgent ? 2.4 : canBuy ? 1.8 : 1.1; g.stroke();

        if (isPort) {
          g.font = '900 24px system-ui, sans-serif';
          g.fillStyle = '#ffffff';
          g.fillText(ITEM_ICON[r.item], r.x + r.w / 2, r.y + 22);
          g.font = '900 12.5px system-ui, sans-serif';
          g.fillStyle = '#ffffff';
          g.fillText(`${ITEM_NAME[r.item]} · ${lvTxt}`, r.x + r.w / 2, r.y + 44);
          g.font = '700 11px system-ui, sans-serif';
          g.fillStyle = canBuy ? '#bae6fd' : '#94a3b8';
          g.fillText(SUB[r.item], r.x + r.w / 2, r.y + 61);
          // Price pill
          const pw = r.w - 20, ph = 24, px = r.x + 10, py = r.y + 73;
          g.fillStyle = canBuy ? (urgent ? '#22c55e' : '#f59e0b') : 'rgba(255,255,255,.1)';
          g.beginPath(); if (g.roundRect) g.roundRect(px, py, pw, ph, 12); else g.rect(px, py, pw, ph); g.fill();
          g.font = '900 12.5px system-ui, sans-serif';
          g.fillStyle = canBuy ? '#0a0f1c' : (c == null ? '#94a3b8' : '#fca5a5');
          g.fillText(priceTxt, r.x + r.w / 2, py + ph / 2 + 0.5);
        } else {
          g.font = '900 14px system-ui, sans-serif';
          g.fillStyle = '#ffffff';
          g.fillText(`${ITEM_ICON[r.item]} ${ITEM_NAME[r.item]} ${lvTxt}`, r.x + r.w / 2, r.y + 19);
          g.font = '900 13px system-ui, sans-serif';
          g.fillStyle = canBuy ? '#ffd23f' : '#94a3b8';
          g.fillText(priceTxt, r.x + r.w / 2, r.y + 40);
        }
      });
    } else if (me && !me.alive) {
      const y = isPort ? actualH - 180 : H - 40;
      g.fillStyle = 'rgba(140, 18, 42, .88)';
      g.beginPath(); if (g.roundRect) g.roundRect(W / 2 - 140, y - 18, 280, 36, 18); else g.rect(W / 2 - 140, y - 18, 280, 36); g.fill();
      g.fillStyle = '#ffffff'; g.font = '900 14px system-ui, sans-serif';
      g.fillText('😱 CAUGHT! Watching survivors…', W / 2, y + 0.5);
    }

    g.restore();
  },
  draw(g, s, names) {
    const TAU = Math.PI * 2;
    const dawn = Math.max(0, (s.t - NIGHT * 0.8) / (NIGHT * 0.2));
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `rgb(${20 + dawn * 60}, ${16 + dawn * 30}, ${41 + dawn * 20})`); sky.addColorStop(1, '#0b0818');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let y = CORRIDOR_Y - 14; y < H; y += 18) for (let x = 0; x < W; x += 18) {
      g.fillStyle = ((x + y) / 18) % 2 ? '#211a3b' : '#2a2247'; g.fillRect(x, y, 18, 18);
    }
    s.players.forEach((p, i) => {
      const w = W / s.rooms, x0 = i * w, cx = x0 + w / 2, top = 84, bottom = CORRIDOR_Y - 16;
      g.fillStyle = p.alive ? '#3e3368' : '#2c0e1e'; g.fillRect(x0 + 6, top, w - 12, bottom - top);
      g.fillStyle = SEAT_COLORS[i]; g.fillRect(cx - 20, top + 68, 40, 14);
      g.fillStyle = '#8f643d'; g.fillRect(cx - 20, bottom - 24, 40, 28);
    });
    const gh = s.ghost;
    if (gh.mode !== 'gone') {
      g.fillStyle = '#eef3ff'; g.beginPath(); g.arc(gh.x, gh.y, 18, 0, TAU); g.fill();
    }
    this.hud(g, s, names);
  },
};
