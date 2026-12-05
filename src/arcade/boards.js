/**
 * The boards, in 3D, on the mat in the room. Each draw() says where everything should be now; pieces
 * of the same kind are matched up with where they were and glide, hop or flip to the new place, so
 * no game has to think about animation. All art here is made in code: no image files to download.
 * A piece the player may tap carries its move's number in userData.pick.
 */
import * as THREE from '../vendor/three.chitplay.min.js';
import { audioManager } from '../audio/audio-manager.js';
import { COLS as FOUR_COLS, ROWS as FOUR_ROWS } from './games/four-in-a-row.js?v=20261120-0817';
import { destination as ludoDestination, COLORS as LUDO_COLORS, HOME as LUDO_HOME, SAFE as LUDO_SAFE, STARTS as LUDO_STARTS, quarter as ludoQuarter, threat as ludoThreat, square as ludoSquare } from './games/ludo.js?v=20261120-0817';
import { LADDERS, SNAKES } from './games/snakes-and-ladders.js?v=20261120-0817';
import { N as DOTS_N } from './games/dots-and-boxes.js?v=20261120-0817';
import { BASE_Y as CARROM_BASE, R as COIN_R, STRIKER_R, POCKETS, POCKET_R } from './games/carrom.js?v=20261120-0817';
import { isRed, rankOf, suitOf, SUIT_ICON } from './cards.js?v=20261120-0817';
import { selectedGameCosmetic } from './game-cosmetics.js?v=20261120-0817';

export const PLAYER_COLORS = ['#d32f2f', '#2e7dd1', '#f2b705', '#2e9e4f'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// the Android app feels the game too: a tiny tap per square walked, a jolt on a capture (navigator.vibrate)
const APP_HAPTICS = !!window.Capacitor?.isNativePlatform?.();
/**
 * The app's big call over the board (Carrom: "Foul!", "Queen covered!", "+30"), as the big apps do,
 * so what a shot did is never only a line of small text. kind: foul | queen | gain. App only.
 */
function shotCall(text, sub = '', kind = 'gain') {
  if (!APP_HAPTICS || !text) return;
  document.querySelectorAll('.shotcall').forEach(e => e.remove());
  const box = document.createElement('div');
  box.className = `shotcall shotcall--${kind}`;
  box.setAttribute('role', 'status');
  const big = document.createElement('strong');
  big.textContent = text;
  box.append(big);
  if (sub) { const s = document.createElement('small'); s.textContent = sub; box.append(s); }
  document.body.append(box);
  setTimeout(() => box.remove(), 1900);
}
/** What a Carrom shot's note says, as a big call: the kind and the words. */
function carromCall(note, style) {
  if (!note) return null;
  // Lucky Shot: what went in is coins for the wallet
  if (style === 'lucky') { const n = note.match(/^\+(\d+)/)?.[1]; return n ? [`💰 +${n} coins`, 'into your wallet', 'gain'] : null; }
  if (/^Foul/.test(note)) return null;   // called the moment the striker drops
  if (/Queen covered|covered!/.test(note)) return ['👑 Queen covered!', note.match(/\+\d+/)?.[0] || '', 'queen'];
  if (/^Queen/.test(note)) return ['👑 Queen in!', 'Pocket a coin next shot to keep her', 'queen'];
  if (/goes back/.test(note)) return ['👑 Queen goes back', 'She was not covered', 'foul'];
  if (/^\+\d+$/.test(note)) return [note, 'points', 'gain'];
  return null;
}
/** The turn's countdown ({ deadline, ms } or null), set by the table: Ludo shows it as a light round the corner. */
let turnLight = null;
export function setTurnLight(t) { turnLight = t && t.deadline ? t : null; }
const LIGHT_FULL = new THREE.Color('#3ddc84'), LIGHT_MID = new THREE.Color('#ffd23f'), LIGHT_END = new THREE.Color('#ff4d4d');
const TAU = Math.PI * 2;
const CHESS_BOARD_STYLES = {
  jade: { dark: '#28614f', light: '#d8e8ce', frame: '#174538' },
  ocean: { dark: '#245b78', light: '#d8eaf0', frame: '#153c55' },
  obsidian: { dark: '#1e293b', light: '#cbd5e1', frame: '#0f172a' },
  crimson: { dark: '#7f1d1d', light: '#fef3c7', frame: '#450a0a' },
};
const CHESS_PIECE_STYLES = {
  classic: { white: '#fffaf0', black: '#262335', whiteDetail: '#8c6d46', blackDetail: '#d4b46a', felt: '#1f5a32' },
  royal: { white: '#f2d18a', black: '#35204b', whiteDetail: '#fff0c2', blackDetail: '#df9fff', felt: '#5a321d' },
  neon: { white: '#b9fff4', black: '#351f5e', whiteDetail: '#2ed9cd', blackDetail: '#ff79de', felt: '#103d43' },
  crystal: { white: '#e0f2fe', black: '#1e3a8a', whiteDetail: '#7dd3fc', blackDetail: '#93c5fd', felt: '#0c4a6e' },
};
const LUDO_BOARD_STYLES = {
  classic: { colors: ['#c81622', '#0b8a3b', '#e5a300', '#0e58c8'], tokens: ['#990f18', '#08632a', '#b87d00', '#0a3d91'], base: '#fbfaf7', border: '#94a3b8', safe: '#d97706', frame: '#1b1536' },
  candy: { colors: ['#e83973', '#1da878', '#f2a900', '#287ed5'], tokens: ['#a91d4d', '#08764f', '#a76500', '#14519b'], base: '#fff9f3', border: '#57334f', safe: '#7d3b84', frame: '#513252' },
  sunset: { colors: ['#d13a4a', '#16817b', '#ef8b2c', '#6256b5'], tokens: ['#912331', '#0c5d58', '#a95b12', '#403688'], base: '#fff4e8', border: '#62402d', safe: '#a05f32', frame: '#54351f' },
  // festival colours on warm gold, a deep maroon frame
  diwali: { colors: ['#c2185b', '#2e7d32', '#ff8f00', '#3949ab'], tokens: ['#8e0f41', '#1b5e20', '#c25e00', '#232f7a'], base: '#fff1cf', border: '#8a5a12', safe: '#d4a017', frame: '#6e1414' },
  // a dark board with bright, glowing colours: easy on the eyes at night
  night: { colors: ['#ff4d6d', '#2ee59d', '#ffd23f', '#4aa8ff'], tokens: ['#ff8aa0', '#7af5c4', '#ffe680', '#8cc8ff'], base: '#1b1636', border: '#5d52a3', safe: '#ffd23f', frame: '#0c0920' },
  royal: { colors: ['#b91c1c', '#0f766e', '#d97706', '#1d4ed8'], tokens: ['#7f1d1d', '#115e59', '#b45309', '#1e3a8a'], base: '#fdf8e6', border: '#b48a2c', safe: '#d4a017', frame: '#0f3d2e' },
  frost: { colors: ['#ec4899', '#06b6d4', '#f59e0b', '#3b82f6'], tokens: ['#be185d', '#0e7490', '#b45309', '#1d4ed8'], base: '#eef8ff', border: '#60a5fa', safe: '#0284c7', frame: '#0c4a6e' },
};
const CARROM_BOARD_STYLES = {
  classic: { rail: '#2b1709', ply0: '#f3dfb4', ply1: '#ecd29f', ply2: '#e2c38c', ink: '#2d1a10', red: '#b3261e', holeRim: '#5a3a1f', wood: '#3b2110' },
  emerald: { rail: '#0b3822', ply0: '#e2f5e9', ply1: '#ccebd7', ply2: '#b6dfc5', ink: '#123824', red: '#d97706', holeRim: '#14532d', wood: '#0f3d25' },
  midnight: { rail: '#0f172a', ply0: '#252d52', ply1: '#1d2444', ply2: '#161c36', ink: '#93c5fd', red: '#f43f5e', holeRim: '#334155', wood: '#0c1222' },
  rosewood: { rail: '#4a1216', ply0: '#fae8c8', ply1: '#f2d6a7', ply2: '#e6c289', ink: '#4a1814', red: '#c81e1e', holeRim: '#6b1d20', wood: '#5c1a1b' },
  frost: { rail: '#0c4a6e', ply0: '#f0f9ff', ply1: '#e0f2fe', ply2: '#bae6fd', ink: '#0c4a6e', red: '#0284c7', holeRim: '#0369a1', wood: '#082f49' },
};
const CHECKERS_BOARD_STYLES = {
  emerald: { dark: '#1e6b4a', light: '#d8f3dc', frame: '#10452e' },
  ocean: { dark: '#1d4e89', light: '#dbeafe', frame: '#102e54' },
  obsidian: { dark: '#18181b', light: '#d4d4d8', frame: '#09090b' },
  cherry: { dark: '#7f1d1d', light: '#fde68a', frame: '#450a0a' },
};

/* ─── materials and shapes, shared to stay light (adaptive for smooth low-end mobile GPUs) ─── */
const MOBILE_GPU = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || !!window.Capacitor?.isNativePlatform?.());
const LOW_GPU = MOBILE_GPU && ((navigator.deviceMemory || 4) <= 4 || (navigator.hardwareConcurrency || 4) <= 4);
const mats = new Map();
const mat = (color, roughness = 0.55, metalness = 0.05) => {
  const key = `${color}|${roughness}|${metalness}`;
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.5 }));
  return mats.get(key);
};
const geos = new Map();
const geo = (key, make) => { if (!geos.has(key)) geos.set(key, make()); return geos.get(key); };
const cyl = (rt, rb, h, seg = 24) => {
  const s = LOW_GPU ? Math.min(seg, 14) : (MOBILE_GPU ? Math.min(seg, 18) : seg);
  return geo(`c${rt}|${rb}|${h}|${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
};
const box = (w, h, d) => geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
const ball = (r) => geo(`s${r}`, () => new THREE.SphereGeometry(r, LOW_GPU ? 10 : (MOBILE_GPU ? 12 : 16), LOW_GPU ? 7 : (MOBILE_GPU ? 8 : 12)));
function mesh(g, m, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow && !LOW_GPU;
  return o;
}
function group(...parts) { const g = new THREE.Group(); g.add(...parts); return g; }
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = LOW_GPU ? 1 : (MOBILE_GPU ? 2 : 4);
  return t;
}
/** A flat square board: a block of wood with a picture on top. */
function plate(size, depth, picture, { color = '#5a3a20', thick = 0.05, roughness = 0.75, res = 1024, fullRes = false, envMapIntensity = null } = {}) {
  const capped = LOW_GPU ? Math.min(res, fullRes ? 768 : 512) : (MOBILE_GPU && !fullRes ? Math.min(res, 768) : res);
  const w = capped, h = Math.round(capped * (depth / size));
  const top = new THREE.MeshStandardMaterial({ map: canvasTexture(w, h, picture), roughness, envMapIntensity: envMapIntensity ?? (roughness < 0.5 ? 0.6 : 0.3) });
  const side = mat(color, 0.6);
  const m = new THREE.Mesh(new THREE.BoxGeometry(size, thick, depth), [side, side, top, side, side, side]);
  m.position.y = thick / 2;
  m.receiveShadow = true;
  m.castShadow = !LOW_GPU;
  return m;
}
const TOP_Y = 0.05;   // the top of a plate

/* ─── pieces ─── */
/** A flat round piece, standing on y = 0. */
const disc = (color, r = 0.06, h = 0.028) => group(mesh(cyl(r, r, h), mat(color, 0.35), 0, h / 2, 0));
function pawnShape(color, s = 1) {
  const m = mat(color, 0.32);
  return group(mesh(cyl(0.042 * s, 0.056 * s, 0.03 * s), m, 0, 0.015 * s, 0), mesh(cyl(0.02 * s, 0.038 * s, 0.075 * s), m, 0, 0.066 * s, 0), mesh(ball(0.032 * s), m, 0, 0.122 * s, 0));
}
/** A Ludo King-grade sculpted glossy teardrop pawn with gleaming white+gold base, collar ring, and bright top shine. */
function glossyPawn(color, s = 1, finish = 'classic') {
  const surface = finish === 'royal' ? { roughness: 0.12, metalness: 0.85, ring: '#ffd23f', collar: '#fff3b0' }
    : finish === 'metallic' ? { roughness: 0.18, metalness: 0.65, ring: '#ffe28a', collar: '#ffffff' }
    : finish === 'matte' ? { roughness: 0.65, metalness: 0.04, ring: '#fffaf0', collar: '#ffffff' }
      : { roughness: 0.14, metalness: 0.18, ring: '#ffffff', collar: '#fffdf7' };
  const m = new THREE.MeshStandardMaterial({ color, roughness: surface.roughness, metalness: surface.metalness });
  const ringMat = mat(surface.ring, 0.25);
  const collarMat = mat(surface.collar, 0.2);
  return group(
    mesh(cyl(0.064 * s, 0.068 * s, 0.01 * s), ringMat, 0, 0.005 * s, 0),
    mesh(cyl(0.046 * s, 0.062 * s, 0.03 * s), m, 0, 0.02 * s, 0),
    mesh(cyl(0.022 * s, 0.044 * s, 0.078 * s), m, 0, 0.072 * s, 0),
    mesh(cyl(0.029 * s, 0.026 * s, 0.011 * s), collarMat, 0, 0.106 * s, 0),
    mesh(ball(0.041 * s), m, 0, 0.142 * s, 0),
    mesh(cyl(0.017 * s, 0.021 * s, 0.006 * s), collarMat, 0, 0.178 * s, 0),
  );
}
/**
 * Chess pieces in the classic tournament shapes, so each one is known at a glance, from the side or
 * from above: the king is tallest with a cross on top, the queen wears a crown of beads, the bishop
 * a mitre with its slit, the knight is a horse's head, the rook a castle tower and the pawn a small
 * ball. Turned on a lathe like real wooden pieces, with green felt underneath.
 */
const lathe = (key, pts) => geo(`lathe:${key}`, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), LOW_GPU ? 14 : (MOBILE_GPU ? 18 : 32)));
/** The turned foot every piece stands on: a wide base, a bead, and the start of the stem. */
const FOOT = [[0, 0], [0.058, 0], [0.058, 0.007], [0.054, 0.012], [0.056, 0.017], [0.05, 0.022], [0.04, 0.026], [0.042, 0.03], [0.034, 0.033]];
const PROFILES = {
  P: [...FOOT, [0.026, 0.045], [0.019, 0.066], [0.03, 0.07], [0.031, 0.074], [0.02, 0.077], [0.016, 0.08]],
  R: [...FOOT, [0.031, 0.05], [0.029, 0.09], [0.04, 0.096], [0.042, 0.106], [0.04, 0.124], [0, 0.124]],
  N: [...FOOT, [0.03, 0.046], [0.032, 0.054], [0.04, 0.058], [0, 0.058]],
  B: [...FOOT, [0.025, 0.06], [0.018, 0.098], [0.031, 0.102], [0.032, 0.107], [0.02, 0.11], [0.018, 0.112]],
  Q: [...FOOT, [0.026, 0.06], [0.017, 0.112], [0.032, 0.118], [0.033, 0.124], [0.022, 0.128], [0.026, 0.134], [0.038, 0.152], [0.034, 0.156], [0, 0.158]],
  K: [...FOOT, [0.027, 0.062], [0.018, 0.122], [0.034, 0.128], [0.035, 0.134], [0.023, 0.138], [0.027, 0.144], [0.036, 0.162], [0.024, 0.168], [0, 0.17]],
};
/** 2D view: the camera looks straight down, so every board piece must read from above. */
export const flat2d = () => document.documentElement.dataset.view === '2d';
/**
 * Striker designs from the game's Styles (the shop): each one a face painted on a canvas and the colour
 * of its rim. classic is the plain ivory striker.
 */
const STRIKER_STYLES = {
  gold: { rim: '#c99a2e', rough: 0.15, metal: 0.55, paint(g, w, c) {
    const b = g.createRadialGradient(c - 20, c - 24, 4, c, c, c); b.addColorStop(0, '#fff6c8'); b.addColorStop(0.45, '#f2c64b'); b.addColorStop(1, '#a8761c');
    g.fillStyle = b; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(120,80,10,.7)'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c - 4, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(255,250,220,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * 0.72, 0, TAU); g.stroke();
    star(g, c, c, c * 0.42, c * 0.18, '#fff1b0');
  } },
  fire: { rim: '#c2361b', rough: 0.25, metal: 0.1, paint(g, w, c) {
    const b = g.createRadialGradient(c, c, 4, c, c, c); b.addColorStop(0, '#ffe36b'); b.addColorStop(0.5, '#ff8a1f'); b.addColorStop(1, '#b3200f');
    g.fillStyle = b; g.fillRect(0, 0, w, w);
    g.fillStyle = 'rgba(255,240,150,.85)';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU; g.beginPath();
      g.moveTo(c + Math.cos(a) * c * 0.2, c + Math.sin(a) * c * 0.2);
      g.quadraticCurveTo(c + Math.cos(a + 0.5) * c * 0.75, c + Math.sin(a + 0.5) * c * 0.75, c + Math.cos(a + 0.25) * c * 0.9, c + Math.sin(a + 0.25) * c * 0.9);
      g.quadraticCurveTo(c + Math.cos(a + 0.1) * c * 0.5, c + Math.sin(a + 0.1) * c * 0.5, c + Math.cos(a) * c * 0.2, c + Math.sin(a) * c * 0.2); g.fill();
    }
    g.strokeStyle = 'rgba(90,10,0,.75)'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c - 4, 0, TAU); g.stroke();
  } },
  galaxy: { rim: '#2b1d6b', rough: 0.2, metal: 0.2, paint(g, w, c) {
    const b = g.createRadialGradient(c - 10, c - 10, 4, c, c, c); b.addColorStop(0, '#b583ff'); b.addColorStop(0.45, '#4b2aa8'); b.addColorStop(1, '#120a35');
    g.fillStyle = b; g.fillRect(0, 0, w, w);
    let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${0.4 + rnd() * 0.6})`; g.beginPath(); g.arc(rnd() * w, rnd() * w, 0.6 + rnd() * 1.8, 0, TAU); g.fill(); }
    star(g, c, c, c * 0.3, c * 0.12, '#fff');
    g.strokeStyle = 'rgba(170,140,255,.85)'; g.lineWidth = 5; g.beginPath(); g.arc(c, c, c - 4, 0, TAU); g.stroke();
  } },
  tiger: { rim: '#3a2208', rough: 0.3, metal: 0, paint(g, w, c) {
    g.fillStyle = '#f5932a'; g.fillRect(0, 0, w, w);
    g.fillStyle = '#2a1606';
    for (let i = -3; i <= 3; i++) {
      const x = c + i * 17; g.beginPath();
      g.moveTo(x - 4, 0); g.quadraticCurveTo(x + 10, c * 0.5, x - 2, c * 0.9); g.quadraticCurveTo(x + 3, c * 0.5, x + 4, 0); g.fill();
      g.beginPath(); g.moveTo(x - 3, w); g.quadraticCurveTo(x + 9, w - c * 0.5, x - 2, w - c * 0.85); g.quadraticCurveTo(x + 2, w - c * 0.5, x + 5, w); g.fill();
    }
    const shine = g.createRadialGradient(c - 22, c - 24, 2, c, c, c); shine.addColorStop(0, 'rgba(255,255,255,.55)'); shine.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.fillStyle = shine; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(40,20,0,.85)'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c - 4, 0, TAU); g.stroke();
  } },
  ice: { rim: '#4aa6d6', rough: 0.08, metal: 0.15, paint(g, w, c) {
    const b = g.createRadialGradient(c - 20, c - 22, 4, c, c, c); b.addColorStop(0, '#ffffff'); b.addColorStop(0.55, '#bfe9ff'); b.addColorStop(1, '#5fb4e3');
    g.fillStyle = b; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, x = Math.cos(a), y = Math.sin(a);
      g.beginPath(); g.moveTo(c, c); g.lineTo(c + x * c * 0.7, c + y * c * 0.7); g.stroke();
      const m = 0.42, bx = c + x * c * m, by = c + y * c * m;
      [-0.6, 0.6].forEach((t) => { g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + t) * c * 0.18, by + Math.sin(a + t) * c * 0.18); g.stroke(); });
    }
    g.strokeStyle = 'rgba(40,110,160,.8)'; g.lineWidth = 5; g.beginPath(); g.arc(c, c, c - 4, 0, TAU); g.stroke();
  } },
  volt: { rim: '#06b6d4', rough: 0.14, metal: 0.48, paint(g, w, c) {
    const b = g.createRadialGradient(c, c, 4, c, c, c); b.addColorStop(0, '#38f9d7'); b.addColorStop(0.55, '#0284c7'); b.addColorStop(1, '#0f172a');
    g.fillStyle = b; g.fillRect(0, 0, w, w);
    g.fillStyle = '#fde047';
    g.beginPath(); g.moveTo(c + 12, 18); g.lineTo(c - 18, c + 4); g.lineTo(c - 2, c + 4); g.lineTo(c - 12, w - 18); g.lineTo(c + 18, c - 4); g.lineTo(c + 2, c - 4); g.closePath(); g.fill();
    g.strokeStyle = '#38f9d7'; g.lineWidth = 5; g.beginPath(); g.arc(c, c, c - 4, 0, TAU); g.stroke();
  } },
};
/** A five-pointed star on a canvas (striker designs). */
function star(g, x, y, outer, inner, color) {
  g.fillStyle = color; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? inner : outer; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  g.closePath(); g.fill();
}
/** The striker in the design chosen in Styles (the plain ivory one when none is). */
function carromStriker(r) {
  const style = STRIKER_STYLES[selectedGameCosmetic('carrom', 'striker')?.style];
  if (!style) return carromCoin('#fdf5e0', r, true);
  const key = `striker|${selectedGameCosmetic('carrom', 'striker').style}`;
  if (!coinFaces.has(key)) {
    coinFaces.set(key, new THREE.MeshStandardMaterial({ roughness: style.rough, metalness: style.metal, envMapIntensity: 0.8, map: canvasTexture(128, 128, (g, w) => style.paint(g, w, w / 2)) }));
  }
  const h = 0.024;
  const side = mat(style.rim, 0.3);
  const coin = new THREE.Mesh(cyl(r, r, h), [side, coinFaces.get(key), side]);
  coin.position.y = h / 2;
  coin.castShadow = true;
  return group(coin);
}
/** A carrom coin: turned wood with the grooved rings on top (the striker is plain and glossier). */
const coinFaces = new Map();
function carromCoin(color, r, striker = false) {
  const key = `${color}|${striker}`;
  if (!coinFaces.has(key)) {
    const dark = color === '#2a211c';
    coinFaces.set(key, new THREE.MeshStandardMaterial({
      roughness: striker ? 0.22 : 0.35, envMapIntensity: 0.6,
      map: canvasTexture(128, 128, (g, w) => {
        const c = w / 2;
        const body = g.createRadialGradient(c - 18, c - 22, 6, c, c, c);
        body.addColorStop(0, dark ? '#4a3b33' : '#ffffff'); body.addColorStop(1, color);
        g.fillStyle = body; g.fillRect(0, 0, w, w);
        // a dark edge, so pale coins still stand out on the pale board when seen from above
        g.strokeStyle = dark ? 'rgba(0,0,0,.6)' : 'rgba(95,60,25,.75)'; g.lineWidth = 7; g.beginPath(); g.arc(c, c, c - 4, 0, TAU); g.stroke();
        if (!striker) {
          g.strokeStyle = dark ? 'rgba(0,0,0,.55)' : 'rgba(110,70,30,.5)'; g.lineWidth = 3;
          [0.82, 0.55, 0.28].forEach((k) => { g.beginPath(); g.arc(c, c, c * k, 0, TAU); g.stroke(); });
        } else {
          g.strokeStyle = 'rgba(160,120,60,.35)'; g.lineWidth = 4; g.beginPath(); g.arc(c, c, c * 0.8, 0, TAU); g.stroke();
        }
      }),
    }));
  }
  const h = striker ? 0.024 : 0.022;
  const side = mat(color, 0.4);
  const coin = new THREE.Mesh(cyl(r, r, h), [side, coinFaces.get(key), side]);
  coin.position.y = h / 2;
  coin.castShadow = true;
  return group(coin);
}
/** A chess piece seen from above in 2D: a flat token with the piece's symbol on it. */
function flatChessToken(kind, white, style = 'classic') {
  const palette = CHESS_PIECE_STYLES[style] || CHESS_PIECE_STYLES.classic;
  const fill = white ? palette.white : palette.black, ink = white ? palette.black : palette.white;
  const glyph = `${{ K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' }[kind] || '♟'}︎`;
  const r = (SIZE / 8) * 0.43;
  const face = canvasTexture(256, 256, (g, w, h) => {
    const c = w / 2, R = w / 2 - 6;
    // a turned wooden token: light from the top left, a raised rim, a dished middle
    const body = g.createRadialGradient(c - R * 0.35, c - R * 0.4, R * 0.1, c, c, R);
    body.addColorStop(0, white ? '#ffffff' : '#5a4a40');
    body.addColorStop(0.55, fill);
    body.addColorStop(1, white ? '#c9bba0' : '#0a0705');
    g.fillStyle = body; g.beginPath(); g.arc(c, c, R, 0, TAU); g.fill();
    g.lineWidth = 10; g.strokeStyle = white ? palette.whiteDetail : palette.blackDetail; g.beginPath(); g.arc(c, c, R - 5, 0, TAU); g.stroke();
    g.lineWidth = 3; g.strokeStyle = white ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(c, c, R - 13, Math.PI * 0.95, Math.PI * 1.6); g.stroke();
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = white ? 'rgba(0,0,0,.25)' : 'rgba(0,0,0,.6)'; g.shadowOffsetY = 3; g.shadowBlur = 4;
    g.scale(2, 2); w /= 2; h /= 2;
    g.font = `${kind === 'P' ? 84 : 100}px "Segoe UI Symbol", "Noto Sans Symbols2", "DejaVu Sans", serif`;
    g.lineWidth = 3; g.strokeStyle = ink; g.lineJoin = 'round';
    // every font puts these symbols a little differently in its line, so measure the drawn shape and
    // put its middle on the middle of the token: the piece sits dead centre in its square
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const box = g.measureText(glyph);
    const left = box.actualBoundingBoxLeft || 0, right = box.actualBoundingBoxRight || box.width;
    const up = box.actualBoundingBoxAscent || 70, down = box.actualBoundingBoxDescent || 0;
    const gx = w / 2 - (right - left) / 2, gy = h / 2 + (up - down) / 2;
    g.strokeText(glyph, gx, gy);
    g.fillText(glyph, gx, gy);
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: face, transparent: true }));
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.022;
  return group(mesh(cyl(r, r, 0.02, 32), mat(fill, 0.5), 0, 0.01, 0), top);
}
// the mitre of the bishop: an egg shape on top of the collar
const MITRE =[[0, 0], [0.022, 0.004], [0.029, 0.018], [0.027, 0.032], [0.018, 0.045], [0.006, 0.052], [0, 0.053]];
function chessPiece(kind, color, style = 'classic') {
  const white = color !== '#17110d';
  const palette = CHESS_PIECE_STYLES[style] || CHESS_PIECE_STYLES.classic;
  const m = mat(white ? palette.white : palette.black, white ? 0.28 : 0.26, white ? 0.04 : 0.14);
  const detail = mat(white ? palette.whiteDetail : palette.blackDetail, 0.34, 0.25);
  const gold = mat(white ? '#d8aa3a' : '#f0c451', 0.26, 0.65);
  const felt = mat(palette.felt, 0.95);
  const body = mesh(lathe(kind, PROFILES[kind]), m);
  const parts = [body, mesh(cyl(0.057, 0.057, 0.003, 28), felt, 0, -0.0015, 0)];
  if (kind === 'P') {
    parts.push(mesh(ball(0.025), m, 0, 0.098, 0));
    const g = group(...parts);
    g.scale.set(0.84, 0.80, 0.84);   // clearly shorter & smaller than every major piece
    return g;
  }
  if (kind === 'R') {
    // Bold crenellated castle tower with 4 chunky square merlons + contrasting collar ring
    const collar = mesh(geo('rcollar', () => new THREE.TorusGeometry(0.036, 0.0045, 8, 28)), detail, 0, 0.114, 0);
    collar.rotation.x = Math.PI / 2;
    parts.push(collar);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      const b = mesh(box(0.028, 0.026, 0.016), m, Math.cos(a) * 0.033, 0.136, Math.sin(a) * 0.033);
      b.rotation.y = Math.PI / 2 - a;
      parts.push(b);
    }
    parts.push(mesh(cyl(0.029, 0.029, 0.003, 20), detail, 0, 0.125, 0));
  }
  if (kind === 'B') {
    // Tall slender pointed mitre with contrasting diagonal slash + collar ring + bright finial bead
    const collar = mesh(geo('bcollar', () => new THREE.TorusGeometry(0.025, 0.0048, 8, 24)), detail, 0, 0.112, 0);
    collar.rotation.x = Math.PI / 2;
    const mitre = mesh(lathe('mitre', MITRE), m, 0, 0.114, 0);
    mitre.scale.set(1.06, 1.24, 1.06);
    const slit = mesh(box(0.008, 0.044, 0.062), detail, 0, 0.148, 0);
    slit.rotation.z = 0.52;
    parts.push(collar, mitre, slit, mesh(ball(0.012), gold, 0, 0.184, 0));
  }
  if (kind === 'Q') {
    // Royal gold-accented crown of outward-leaning spikes + tall golden finial orb
    const collar = mesh(geo('qcollar', () => new THREE.TorusGeometry(0.023, 0.0046, 8, 28)), gold, 0, 0.12, 0);
    collar.rotation.x = Math.PI / 2;
    const rim = mesh(geo('qrim', () => new THREE.TorusGeometry(0.038, 0.0042, 8, 32)), gold, 0, 0.156, 0);
    rim.rotation.x = Math.PI / 2;
    parts.push(collar, rim);
    const point = geo('qpoint', () => new THREE.ConeGeometry(0.0078, 0.034, 10));
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      const p = mesh(point, m, Math.cos(a) * 0.036, 0.172, Math.sin(a) * 0.036);
      p.rotation.set(Math.sin(a) * 0.34, 0, -Math.cos(a) * 0.34);
      parts.push(p, mesh(ball(0.0055), gold, Math.cos(a) * 0.042, 0.19, Math.sin(a) * 0.042));
    }
    parts.push(mesh(ball(0.018), m, 0, 0.178, 0), mesh(ball(0.0105), gold, 0, 0.202, 0));
  }
  if (kind === 'K') {
    // Tallest piece on the board: royal gold collar + bold gleaming GOLD CROSS unmistakable from any angle!
    const collar = mesh(geo('kcollar', () => new THREE.TorusGeometry(0.028, 0.005, 8, 28)), gold, 0, 0.158, 0);
    collar.rotation.x = Math.PI / 2;
    parts.push(
      collar,
      mesh(ball(0.02), m, 0, 0.174, 0),
      mesh(box(0.014, 0.056, 0.014), gold, 0, 0.214, 0),
      mesh(box(0.044, 0.014, 0.014), gold, 0, 0.222, 0),
    );
  }
  if (kind === 'N') {
    // Bold sculpted horse head (1.18×) with contrasting arched mane & pointed ears clearly visible in profile
    const head = new THREE.Group();
    const neck = mesh(box(0.034, 0.07, 0.048), m, 0, 0.032, 0.004);
    neck.rotation.x = -0.32;
    const chest = mesh(box(0.036, 0.032, 0.032), m, 0, 0.014, -0.016);
    const skull = mesh(box(0.032, 0.036, 0.048), m, 0, 0.074, -0.016);
    skull.rotation.x = 0.25;
    const muzzle = mesh(box(0.026, 0.028, 0.054), m, 0, 0.052, -0.054);
    muzzle.rotation.x = 0.75;
    const mane = mesh(box(0.015, 0.088, 0.022), detail, 0, 0.048, 0.03);
    mane.rotation.x = -0.3;
    const ear = (x) => { const e = mesh(geo('ear', () => new THREE.ConeGeometry(0.009, 0.028, 8)), m, x, 0.104, 0.002); e.rotation.x = -0.25; return e; };
    const eye = (x) => mesh(ball(0.0055), gold, x, 0.078, -0.026);
    const nostril = (x) => mesh(ball(0.004), detail, x, 0.032, -0.076);
    head.add(neck, chest, skull, muzzle, mane, ear(-0.01), ear(0.01), eye(-0.017), eye(0.017), nostril(-0.008), nostril(0.008));
    head.position.y = 0.056;
    head.scale.setScalar(1.16);
    head.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    parts.push(head);
  }
  return group(...parts);
}
/** A die: 1 on top, 6 below, 2 and 5 front and back, 3 and 4 right and left. */
const PIPS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
const dieFaces = new Map();
function dieFace(v, ink = '#2a1a10', paper = '#fbf6e9') {
  const key = v + ink + paper;
  if (!dieFaces.has(key)) {
    dieFaces.set(key, new THREE.MeshStandardMaterial({ roughness: 0.35, envMapIntensity: 0.4, map: canvasTexture(128, 128, (g) => {
      g.fillStyle = paper; g.fillRect(0, 0, 128, 128);
      g.fillStyle = ink;
      PIPS[v].forEach(([x, y]) => { g.beginPath(); g.arc(32 + x * 32, 32 + y * 32, 12, 0, TAU); g.fill(); });
    }) }));
  }
  return dieFaces.get(key);
}
const dieMesh = (size = 0.13) => {
  const m = new THREE.Mesh(box(size, size, size), [3, 4, 1, 6, 2, 5].map(v => dieFace(v)));
  m.castShadow = true;
  return m;
};
export const DIE_TURN = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 2: [-Math.PI / 2, 0, 0], 5: [Math.PI / 2, 0, 0], 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2] };

const cardFaces = new Map();
function cardFace(code) {
  if (!cardFaces.has(code)) {
    const paint = code === 'back'
      ? (g, w, h) => { g.fillStyle = '#7a1f2b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f0c869'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24); for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(16 + i * 24, 18); g.lineTo(16, 18 + i * 34); g.stroke(); } }
      : (g, w, h) => {
        g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, w, h);
        g.fillStyle = isRed(code) ? '#c62828' : '#17140f';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '800 54px system-ui, sans-serif';
        g.fillText(rankOf(code), w * 0.27, 44);
        g.font = '88px system-ui, "Segoe UI Symbol", sans-serif';
        g.fillText(SUIT_ICON[suitOf(code)], w / 2, h * 0.58);
      };
    cardFaces.set(code, new THREE.MeshStandardMaterial({ map: canvasTexture(192, 270, paint), roughness: 0.55, envMapIntensity: 0.3 }));
  }
  return cardFaces.get(code);
}
function cardMesh(code, w = 0.2) {
  const edge = mat('#ded7c6', 0.7), d = w * 1.4;
  const m = new THREE.Mesh(box(w, 0.006, d), [edge, edge, cardFace(code), cardFace('back'), edge, edge]);
  m.castShadow = true;
  return m;
}
function textSprite(text, { size = 0.09, color = '#fff6dc', bg = 'rgba(30,16,8,.72)' } = {}) {
  const t = canvasTexture(128, 64, (g, w, h) => {
    if (bg) { g.fillStyle = bg; g.beginPath(); g.arc(h / 2, h / 2, h / 2, Math.PI / 2, -Math.PI / 2); g.arc(w - h / 2, h / 2, h / 2, -Math.PI / 2, Math.PI / 2); g.fill(); }
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 40px system-ui, sans-serif';
    g.fillText(String(text), w / 2, h / 2 + 2);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(size * 2, size, 1);
  s.renderOrder = 5;
  s.userData.ownTexture = true;
  return s;
}

/** Free a label's or a chit's one-off texture; shared materials stay. */
function disposeOwn(obj) {
  obj.traverse((o) => {
    if (!o.userData.ownTexture) return;
    [].concat(o.material).forEach((m) => { m.map?.dispose(); m.dispose(); });
    if (o.isMesh) o.geometry.dispose();
  });
}

const DIE_SIZE = 0.115;
// Ludo in the app: a big die, easy to see and to tap, as in Ludo King
const LUDO_DIE = APP_HAPTICS ? 0.17 : DIE_SIZE;
/**
 * The squares a Ludo token has just walked: a dot of its colour on each, one after the other as it goes,
 * fading out (Ludo King leaves the same trail), so everyone sees where it came from.
 */
function ludoTrail(st, route, color) {
  if (reduced || !route || route.length < 2) return;
  route.slice(0, -1).forEach(([x, z], k) => setTimeout(() => {
    const m = mesh(cyl(0.032, 0.032, 0.003, 18), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false }), x, TOP_Y + 0.004, z);
    m.renderOrder = 2;
    st.world.add(m);
    const born = performance.now();
    const fade = (now) => {
      const f = 1 - (now - born) / 1400;
      if (f <= 0) { st.world.remove(m); m.material.dispose(); return; }
      m.material.opacity = 0.8 * f;
      m.scale.setScalar(0.8 + 0.4 * (1 - f));
      requestAnimationFrame(fade);
    };
    requestAnimationFrame(fade);
  }, 150 * (k + 1)));
}
export const STEP_SECONDS = 0.135;  // crisp, snappy Ludo King-style hop-by-hop pace

/*
 * A soft dark patch right under each piece, where the light can't reach. With it a piece sits on the
 * board instead of floating over it, and when it hops the patch shrinks and fades, so you see it in the air.
 */
let blobTexture = null;
/** How far a piece reaches sideways from its middle (our slim three.js has no Box3 to ask). */
function reachOf(obj) {
  let r = 0;
  obj.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    o.geometry.boundingBox || o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox, sx = Math.abs(o.scale.x), sz = Math.abs(o.scale.z);
    const dx = o === obj ? 0 : Math.abs(o.position.x), dz = o === obj ? 0 : Math.abs(o.position.z);
    r = Math.max(r, dx + Math.max(-b.min.x, b.max.x) * sx, dz + Math.max(-b.min.z, b.max.z) * sz);
  });
  return r;
}
function contactShadow(obj) {
  const r = reachOf(obj);
  if (!(r > 0.02 && r < 0.3)) return null;   // big flat things (a chit, a tray) need none
  // a round blob only suits round, standing pieces: under a long thin stick or a paper-flat square it
  // reads as a dirty smudge (Dots and Boxes), so those get none
  let sx = 0, sy = 0, sz = 0;
  obj.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    o.geometry.boundingBox || o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    sx = Math.max(sx, (b.max.x - b.min.x) * Math.abs(o.scale.x));
    sy = Math.max(sy, (b.max.y - b.min.y) * Math.abs(o.scale.y));
    sz = Math.max(sz, (b.max.z - b.min.z) * Math.abs(o.scale.z));
  });
  if (sy < 0.01 || Math.max(sx, sz) / Math.max(1e-4, Math.min(sx, sz)) > 3) return null;
  blobTexture = blobTexture || canvasTexture(64, 64, (g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(0.5, 'rgba(0,0,0,.6)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, w);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.7, r * 2.7), new THREE.MeshBasicMaterial({ map: blobTexture, transparent: true, depthWrite: false, opacity: 0.5 }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}

/* ─── the stage: reconciles what should be with what is, and animates the difference ─── */
class Stage {
  constructor(root) {
    this.root = root;
    this.world = new THREE.Group();
    root.add(this.world);
    this.live = [];
    this.want = [];
    this.picks = [];
    this.marks = [];
    this.playing = null;
    this.fx = [];
    this.glows = [];   // rings that pulse while they are switched on (whose turn it is)
  }
  add(obj) { this.world.add(obj); return obj; }
  /** Sparks flying out from a point, in a piece's colour (a capture, a piece reaching home). */
  burst(x, y, z, color = '#ffd23f', n = 14, speed = 0.55) {
    if (reduced) return;
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.012), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
      const a = (k / n) * TAU + Math.random() * 0.4, v = speed * (0.5 + Math.random() * 0.7);
      m.position.set(x, y, z);
      this.world.add(m);
      this.fx.push({ m, vx: Math.cos(a) * v, vy: 0.5 + Math.random() * 0.6, vz: Math.sin(a) * v, life: 0.7, max: 0.7 });
    }
  }
  /** A glowing dot left behind on the board that fades away (a carrom striker's trail). */
  trace(x, z, color = '#fff3b0') {
    if (reduced) return;
    const m = new THREE.Mesh(cyl(0.022, 0.022, 0.003, 12), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false }));
    m.position.set(x, TOP_Y + 0.006, z);
    this.world.add(m);
    this.fx.push({ m, still: true, life: 0.35, max: 0.35 });
  }
  /** A line on the board from one point to another, gone at the next redraw (the last chess move). */
  line(x1, z1, x2, z2, color = '#ffd23f', w = 0.022) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false });
    const bar = new THREE.Mesh(box(Math.max(0.001, len - 0.05), 0.003, w), mat);
    bar.position.x = (len - 0.05) / 2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(w * 1.6, 0.06, 3), mat);
    head.rotation.z = -Math.PI / 2; head.position.x = len - 0.03; head.scale.z = 0.15;
    g.add(bar, head);
    g.position.set(x1, TOP_Y + 0.007, z1);
    g.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    this.world.add(g);
    this.marks.push(g);
    return g;
  }
  /** A soft ring spreading on the board where a piece has just landed. */
  ripple(x, z, color = '#ffffff') {
    if (reduced) return;
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.005, 6, 28), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false }));
    m.rotation.x = Math.PI / 2;
    m.position.set(x, TOP_Y + 0.004, z);
    this.world.add(m);
    this.fx.push({ m, ring: true, life: 0.45, max: 0.45 });
  }
  begin() { this.want = []; this.marks.forEach((o) => { this.world.remove(o); }); this.marks = []; this.picks = []; }
  /** Something should be at x,y,z. `kind` says which older piece may become this one. */
  put(kind, make, x, y, z, o = {}) { this.want.push({ kind, make, x, y, z, ...o }); }
  /** A glowing spot on the board that can be tapped. */
  mark(x, z, pick, { r = 0.05, y = TOP_Y + 0.004, color = '#ffe08a', solid = true, pulse = false } = {}) {
    const glow = new THREE.Mesh(cyl(r, r, 0.006, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: solid ? 0.62 : 0 }));
    glow.position.set(x, y, z);
    glow.userData.pick = pick;
    glow.userData.pulse = pulse;
    this.world.add(glow);
    this.marks.push(glow);
    this.picks.push(glow);
    return glow;
  }
  /** An invisible area that can be tapped. */
  area(x, z, w, d, pick, { y = TOP_Y + 0.01, show = false, color = '#ffe08a' } = {}) {
    const a = new THREE.Mesh(box(w, 0.004, d), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: show ? 0.4 : 0, depthWrite: false }));
    a.position.set(x, y, z);
    this.world.add(a);
    this.marks.push(a);
    if (pick != null) { a.userData.pick = pick; this.picks.push(a); }
    return a;
  }
  end() {
    const old = this.live.slice();
    const next = [];
    const claim = (spec, test) => {
      let bestI = -1, bestD = Infinity;
      old.forEach((p, i) => {
        if (!p || p.dying != null || p.kind !== spec.kind || !test(p)) return;
        const d = Math.hypot(p.to[0] - spec.x, p.to[2] - spec.z);
        if (d < bestD) { bestD = d; bestI = i; }
      });
      if (bestI < 0) return null;
      const p = old[bestI];
      old[bestI] = null;
      return p;
    };
    const unmatched = [];
    // first whatever hasn't moved, so a jump doesn't shuffle every piece on the board
    for (const spec of this.want) {
      const p = claim(spec, q => Math.hypot(q.to[0] - spec.x, q.to[2] - spec.z) < 1e-3);
      if (p) next.push(this.#update(p, spec)); else unmatched.push(spec);
    }
    for (const spec of unmatched) {
      const p = claim(spec, () => true);
      if (p) next.push(this.#update(p, spec));
      else next.push(this.#create(spec));
    }
    old.forEach((p) => {
      if (!p) return;
      if (p.dying == null) this.burst(p.obj.position.x, p.obj.position.y + 0.04, p.obj.position.z, colorOf(p.obj), 10, 0.4);
      p.dying = p.dying ?? 0; p.spec = null; next.push(p);
    });
    this.live = next;
    next.forEach((p) => { if (p.spec?.pick != null) { p.obj.userData.pick = p.spec.pick; this.picks.push(p.obj); } else delete p.obj.userData.pick; });
  }
  #create(spec) {
    const obj = spec.make();
    const shadow = contactShadow(obj);
    if (shadow) this.world.add(shadow);
    obj.position.set(spec.x, spec.y + (reduced || spec.noDrop ? 0 : 0.5), spec.z);
    if (spec.from && !reduced) obj.position.set(spec.from[0], spec.y + 0.12, spec.from[1]);
    if (spec.rot) obj.rotation.set(...spec.rot);
    this.world.add(obj);
    spec.update?.(obj);
    return { shadow, kind: spec.kind, obj, spec, to: [spec.x, spec.y, spec.z], from: obj.position.toArray(), t: reduced ? 1 : 0, dur: spec.from ? 0.42 : 0.32, hop: 0, spin: spec.spin, rotFrom: (spec.rot || [0, 0, 0]).slice(), rotTo: (spec.rot || [0, 0, 0]).slice() };
  }
  #update(p, spec) {
    const moved = Math.hypot(p.to[0] - spec.x, p.to[2] - spec.z, p.to[1] - spec.y) > 1e-3;
    const rot = spec.rot || [0, 0, 0];
    const turned = rot.some((v, i) => Math.abs(v - p.rotTo[i]) > 1e-3);
    const spun = spec.spin !== undefined && spec.spin !== p.spin;
    spec.update?.(p.obj);
    if (moved || turned || spun) {
      const dist = Math.hypot(p.to[0] - spec.x, p.to[2] - spec.z);
      p.from = p.obj.position.toArray();
      p.to = [spec.x, spec.y, spec.z];
      p.t = reduced ? 1 : 0;
      p.dur = spun ? 0.6 : Math.min(0.7, 0.26 + dist * 0.5);
      p.hop = spun ? 0.26 : moved ? (spec.hop ?? Math.min(0.2, 0.05 + dist * 0.15)) : (turned ? 0.1 : 0);
      if (moved && p.hop >= 0.5) this.burst(p.from[0], p.from[1] + 0.05, p.from[2], colorOf(p.obj), 14, 0.5);
      p.landing = moved && !spun;
      p.rotFrom = [p.obj.rotation.x, p.obj.rotation.y, p.obj.rotation.z];
      p.rotTo = rot.slice();
      if (spec.route?.length >= 1 && !reduced) { p.stepAt = null; p.route = spec.route; p.routeFrom = [p.obj.position.x, p.obj.position.z]; p.routeT = 0; p.routeY = spec.y; p.t = 1; p.glideFrom = spec.glideFrom ?? null; }
      if (spun) {
        p.rotFrom = p.rotFrom.map(v => v - (Math.floor(Math.random() * 2) + 2) * TAU);
        p.spin = spec.spin;
      }
    }
    p.spec = spec;
    return p;
  }
  tick(dt) {
    let dead = false;
    this.clock = (this.clock || 0) + dt;
    if (!reduced) this.marks.forEach((m) => { if (m.userData.pulse) m.material.opacity = 0.5 + 0.4 * Math.sin(this.clock * 5); });
    this.glows.forEach((r) => { r.material.opacity = r.userData.on ? (reduced ? 0.7 : 0.55 + Math.sin(this.clock * 4) * 0.35) : 0; });
    this.turnLightTick?.();
    for (const p of this.live) {
      if (p.route && p.dying == null) {
        // a glide (a ladder climbed, a snake slid down) goes smoothly and quicker, with no hop at each point
        const gliding = p.glideFrom != null && Math.floor(p.routeT) >= p.glideFrom;
        p.routeT += dt / (gliding ? STEP_SECONDS * 0.4 : STEP_SECONDS);
        const at = Math.floor(p.routeT);
        if (at >= p.route.length) { const [x, z] = p.route[p.route.length - 1]; p.obj.position.set(x, p.routeY, z); p.route = null; if (p.landing) { p.landing = false; this.ripple(x, z); audioManager.play('piece'); } continue; }
        if (at !== p.stepAt) {
          if (!(p.glideFrom != null && at > p.glideFrom)) {
            audioManager.play(p.spec?.stepSound || 'step');
            // in the app each square a token hops gives a tiny tap, so every step is felt one-by-one
            if (APP_HAPTICS) try { navigator.vibrate?.(6); } catch { /* fine */ }
          }
          p.stepAt = at;
        }
        const [fx, fz] = at ? p.route[at - 1] : p.routeFrom;
        const [tx, tz] = p.route[at];
        const k = p.routeT - at;
        // Distinct crisp Ludo square-by-square hop with tiny settle beat on each square ("ek-ek karke")
        const isGlide = p.glideFrom != null && at > p.glideFrom;
        const hk = isGlide ? k : Math.min(1, k * 1.18);
        const hopY = isGlide ? 0.03 : 0.46 * hk * (1 - hk);
        p.obj.position.set(fx + (tx - fx) * hk, p.routeY + hopY, fz + (tz - fz) * hk);
        continue;
      }
      if (p.dying != null) {
        p.dying += dt;
        const k = Math.max(0, 1 - p.dying / 0.22);
        p.size = p.size || p.obj.scale.clone();
        p.obj.scale.set(p.size.x * k, p.size.y * k, p.size.z * k);
        if (k <= 0) { this.world.remove(p.obj); disposeOwn(p.obj); if (p.shadow) { this.world.remove(p.shadow); p.shadow.material.dispose(); } p.gone = true; dead = true; }
        continue;
      }
      // a piece you can move hovers a little, bobbing, so it stands out from the rest
      if (p.t >= 1 && p.spec?.float && !p.route && !reduced) { p.obj.position.y = p.to[1] + Math.sin(this.clock * 4.5 + p.to[0] * 9) * 0.012; continue; }
      if (p.t >= 1) continue;
      p.t = Math.min(1, p.t + dt / p.dur);
      if (p.t >= 1 && p.landing && !p.route) { p.landing = false; this.ripple(p.to[0], p.to[2]); }
      const e = 1 - (1 - p.t) ** 3;
      const o = p.obj.position;
      o.x = p.from[0] + (p.to[0] - p.from[0]) * e;
      o.z = p.from[2] + (p.to[2] - p.from[2]) * e;
      o.y = p.from[1] + (p.to[1] - p.from[1]) * e + 4 * p.hop * p.t * (1 - p.t);
      p.obj.rotation.set(p.rotFrom[0] + (p.rotTo[0] - p.rotFrom[0]) * e, p.rotFrom[1] + (p.rotTo[1] - p.rotFrom[1]) * e, p.rotFrom[2] + (p.rotTo[2] - p.rotFrom[2]) * e);
    }
    // each piece's soft shadow stays on the board: smaller and fainter while the piece is in the air
    for (const p of this.live) {
      if (!p.shadow) continue;
      const o = p.obj.position, lift = Math.max(0, o.y - TOP_Y), k = 1 / (1 + lift * 7), grow = p.obj.scale.x;
      p.shadow.position.set(o.x, TOP_Y + 0.003, o.z);
      p.shadow.scale.setScalar(grow * (0.65 + 0.35 * k));
      p.shadow.material.opacity = 0.5 * k * grow;
    }
    if (dead) this.live = this.live.filter(p => !p.gone);
    // sparks and ripples
    for (let k = this.fx.length - 1; k >= 0; k--) {
      const f = this.fx[k];
      f.life -= dt;
      if (f.life <= 0) { this.world.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); this.fx.splice(k, 1); continue; }
      const t = 1 - f.life / f.max;
      if (f.ring) { f.m.scale.setScalar(1 + t * 2.4); f.m.material.opacity = 0.7 * (1 - t); continue; }
      if (f.still) { f.m.material.opacity = 0.6 * (1 - t); f.m.scale.setScalar(1 - t * 0.5); continue; }
      f.vy -= 2.2 * dt;
      f.m.position.x += f.vx * dt; f.m.position.y = Math.max(TOP_Y + 0.005, f.m.position.y + f.vy * dt); f.m.position.z += f.vz * dt;
      f.m.material.opacity = Math.min(1, f.life / f.max * 1.6);
    }
    this.playing?.(dt);
  }
  dispose() {
    this.root.remove(this.world);
    this.live = [];
    this.picks = [];
    this.fx = [];
  }
}
/** The colour of a piece, from the first coloured mesh in it (for its sparks). */
function colorOf(obj) {
  let c = '#ffd23f';
  obj.traverse?.((o) => { if (c === '#ffd23f' && o.material?.color && !o.material.map) c = '#' + o.material.color.getHexString(); });
  return c;
}

/* ─── pictures for the boards ─── */
function woodPaper(g, w, h, a = '#c49a62', b = '#b48a52') {
  g.fillStyle = a; g.fillRect(0, 0, w, h);
  g.strokeStyle = b; g.lineWidth = 2;
  for (let y = 4; y < h; y += 13) { g.beginPath(); g.moveTo(0, y + Math.sin(y) * 2); g.bezierCurveTo(w * 0.3, y + 5, w * 0.6, y - 5, w, y); g.stroke(); }
}
const SIZE = 1.7;
/** Column/row (0-based from the far left corner) to board x/z, for an n×n grid. */
const cell = (c, r, n, size = SIZE) => [((c + 0.5) / n - 0.5) * size, ((r + 0.5) / n - 0.5) * size];
function chequered(n, dark, light, frame = '#3a2412') {
  return (g, w, h) => {
    g.fillStyle = frame; g.fillRect(0, 0, w, h);
    const s = (w - 40) / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? dark : light; g.fillRect(20 + x * s, 20 + y * s, s, s); }
  };
}

/* ─── one drawing per game ─── */
const twoStep = (ctx, st, onPiece) => { // tap a piece, then where it goes
  if (st.sel != null && !ctx.legal.some(m => m.f === st.sel)) st.sel = null;
  // a hint: its piece is picked up already, so the piece and where it goes both glow
  if (ctx.hinting && ctx.legal.length === 1 && ctx.legal[0].f != null) st.sel = ctx.legal[0].f;
  onPiece(st.sel);
};

/** The player picks the die up, holds it for a moment, and throws it onto the middle of the board (fast=true for snappy Ludo King pace). */
function thrower(st, kind, size, spread, value, hand, done, onRelease, fast = false) {
  const p = st.live.find(x => x.kind === kind);
  const DIE_SIZE = size;
      const rot = DIE_TURN[value];
      const a = Math.random() * TAU;
      // where it lands: the middle, or the board's own spot (e.g. Ludo player's corner yard)
      const home = st.dieHome || [0, 0];
      const r = (fast && st.dieHome) ? (0.008 + Math.random() * 0.024) : ((fast ? 0.03 : 0.05) + Math.random() * (fast ? 0.09 : 0.13));
      const land = [home[0] + Math.cos(a) * r * (st.dieHome && !fast ? 0.5 : 1), home[1] + Math.sin(a) * r * (st.dieHome && !fast ? 0.25 : 1)];
      const restY = TOP_Y + DIE_SIZE / 2;
      if (!p || reduced) { st.dieAt = land; done(); return; }
      const o = p.obj, from = o.position.clone(), spin = [3.5 + Math.random() * 2, 2.5 + Math.random() * 2, 2.5 + Math.random() * 2];
      let t = 0, out = null;
      p.t = 1;
      p.bounced = false;
      st.dieAt = land;
      const tPick = fast ? 0.07 : 0.32;
      const tHold = fast ? 0.11 : 0.64;
      const tFly = fast ? 0.44 : 0.62;
      const settle = () => {
        st.playing = null;
        st.finishThrow = null;
        o.position.set(land[0], restY, land[1]);
        o.rotation.set(rot[0], rot[1], rot[2]);
        p.to = [land[0], restY, land[1]];
        p.from = p.to.slice();
        p.rotTo = rot.slice();
        p.rotFrom = rot.slice();
      };
      st.finishThrow = settle;
      st.playing = (dt) => {
        t += dt;
        if (t < tPick) {                 // quick lift right above the yard (or from hand)
          const h = fast ? new THREE.Vector3(st.dieHome ? home[0] : from.x * 0.4, restY + 0.34, st.dieHome ? home[1] : from.z * 0.4) : hand();
          const k = (t / tPick) ** 2;
          o.position.set(from.x + (h.x - from.x) * k, from.y + (h.y - from.y) * k, from.z + (h.z - from.z) * k);
          return;
        }
        if (t < tHold) {                 // brief apex before release
          if (!fast) o.position.copy(hand());
          return;
        }
        if (!out) { out = o.position.clone(); onRelease?.(); }
        const k = Math.min(1, (t - tHold) / tFly), e = 1 - (1 - k) ** 2;
        // flies in a crisp arc with a lively double bounce before settling
        if (k >= 0.72 && !p.bounced) { p.bounced = true; audioManager.play('dice-hit'); }
        const peak = fast ? 0.26 : 0.2;
        const arc = k < 0.72 ? 4 * peak * (k / 0.72) * (1 - k / 0.72) + (out.y - restY) * (1 - k / 0.72) : 4 * 0.045 * ((k - 0.72) / 0.28) * (1 - (k - 0.72) / 0.28);
        o.position.set(out.x + (land[0] - out.x) * e, restY + arc, out.z + (land[1] - out.z) * e);
        const left = (1 - k) ** 2;
        o.rotation.set(rot[0] + spin[0] * TAU * left, rot[1] + spin[1] * TAU * left, rot[2] + spin[2] * TAU * left);
        if (k < 1) return;
        audioManager.play('dice-land');
        if (fast && value === 6) st.burst(land[0], restY + 0.04, land[1], '#ffd23f', 22, 0.75);
        settle();
        done();
      };
}

const BOARDS = {
  'tic-tac-toe': {
    span: 1.75,
    build(st) {
      const style = selectedGameCosmetic('tic-tac-toe', 'board')?.style;
      const pal = style === 'neon' ? ['#0f172a', '#1e293b', '#38f9d7', '#020617']
        : style === 'emerald' ? ['#065f46', '#047857', '#a7f3d0', '#064e3b']
        : style === 'royal' ? ['#3b0764', '#581c87', '#fde047', '#2e1065']
        : ['#e6cf9f', '#d9bf8a', '#5a3a20', '#5a3a20'];
      st.add(plate(SIZE * 0.86, SIZE * 0.86, (g, w, h) => {
        woodPaper(g, w, h, pal[0], pal[1]);
        g.strokeStyle = pal[2]; g.lineWidth = 16; g.lineCap = 'round';
        [1, 2].forEach((k) => { const p = (k * w) / 3; g.beginPath(); g.moveTo(p, 40); g.lineTo(p, h - 40); g.moveTo(40, p); g.lineTo(w - 40, p); g.stroke(); });
      }, { color: pal[3] }));
    },
    draw(st, v, ctx) {
      const S = SIZE * 0.86;
      v.b.forEach((p, i) => {
        const [x, z] = cell(i % 3, Math.floor(i / 3), 3, S);
        if (p === 0) st.put('x', () => { const m = mat('#c62828', 0.3); const a = mesh(box(0.34, 0.05, 0.06), m); const b = mesh(box(0.34, 0.05, 0.06), m); a.rotation.y = Math.PI / 4; b.rotation.y = -Math.PI / 4; return group(a, b); }, x, TOP_Y + 0.03, z);
        if (p === 1) st.put('o', () => { const t = mesh(geo('o', () => new THREE.TorusGeometry(0.11, 0.032, 12, 32)), mat('#1565c0', 0.3)); t.rotation.x = Math.PI / 2; return group(t); }, x, TOP_Y + 0.035, z);
      });
      v.line?.forEach((c, i) => {
        const [x, z] = cell(c % 3, Math.floor(c / 3), 3, S);
        st.area(x, z, S / 3 - 0.03, S / 3 - 0.03, null, { show: true, color: '#7dff9a', y: TOP_Y + 0.002 });
        if (!reduced) setTimeout(() => st.burst(x, TOP_Y + 0.06, z, '#7dff9a', 18, 0.55), i * 140);
      });
      ctx.legal.forEach((m, i) => { const [x, z] = cell(m.c % 3, Math.floor(m.c / 3), 3, S); st.area(x, z, S / 3 - 0.04, S / 3 - 0.04, i, { show: ctx.mine }); });
    },
  },
  'four-in-a-row': {
    span: 1.9,
    build(st) {
      const style = selectedGameCosmetic('four-in-a-row', 'board')?.style;
      const pal = style === 'midnight' ? ['#1e1b4b', '#0b0924', '#312e81']
        : style === 'emerald' ? ['#047857', '#022c22', '#065f46']
        : style === 'crimson' ? ['#991b1b', '#450a0a', '#7f1d1d']
        : style === 'gold' ? ['#b45309', '#451a03', '#92400e']
        : ['#1b4fa8', '#0c2758', '#143a80'];
      const rack = plate(SIZE, SIZE * 0.86, (g, w, h) => {
        g.fillStyle = pal[0]; g.fillRect(0, 0, w, h);
        const sx = w / FOUR_COLS, sy = h / FOUR_ROWS;
        for (let c = 0; c < FOUR_COLS; c++) for (let r = 0; r < FOUR_ROWS; r++) {
          g.fillStyle = pal[1]; g.beginPath(); g.arc((c + 0.5) * sx, (r + 0.5) * sy, Math.min(sx, sy) * 0.4, 0, TAU); g.fill();
        }
      }, { color: pal[2] });
      st.add(rack);
    },
    draw(st, v, ctx) {
      const W = SIZE, D = SIZE * 0.86;
      const app = APP_HAPTICS;
      const at = (c, r) => [((c + 0.5) / FOUR_COLS - 0.5) * W, (0.5 - (r + 0.5) / FOUR_ROWS) * D];
      const before = st.fourPrev;
      st.fourPrev = v.b.slice();
      v.b.forEach((p, i) => {
        if (p < 0) return;
        const c = i % FOUR_COLS, r = (i - c) / FOUR_COLS;
        const [x, z] = at(c, r);
        // the app: a new disc drops in from the top of its column, past every slot, with a little bounce
        const dropped = app && before && before[i] < 0 && !reduced;
        if (dropped) {
          // a new piece slides from where it starts (from) to its slot: down the column
          st.put(p === 0 ? 'fr' : 'fy', () => disc(p === 0 ? '#d32f2f' : '#f2b705', 0.092, 0.03), x, TOP_Y, z, { from: [x, -D / 2 - 0.09] });
          setTimeout(() => { try { navigator.vibrate?.(16); } catch { /* fine */ } audioManager.play('piece'); }, 420);
        } else st.put(p === 0 ? 'fr' : 'fy', () => disc(p === 0 ? '#d32f2f' : '#f2b705', 0.092, 0.03), x, TOP_Y, z, { hop: 0.06 });
      });
      v.line?.forEach((i, k) => {
        const c = i % FOUR_COLS, r = (i - c) / FOUR_COLS;
        const [x, z] = at(c, r);
        st.mark(x, z, { none: 1 }, { r: 0.11, y: TOP_Y + 0.002, color: '#7dff9a', pulse: true });
        // the app: the four that won light up one after another
        if (app && st.fourWon !== v.line.join() && !reduced) setTimeout(() => st.burst(x, TOP_Y + 0.06, z, '#7dff9a', 16, 0.5), 700 + k * 160);
      });
      if (v.line) st.fourWon = v.line.join();
      ctx.legal.forEach((m, i) => {
        const x = ((m.c + 0.5) / FOUR_COLS - 0.5) * W;
        st.area(x, 0, W / FOUR_COLS - 0.015, D, i, { show: false });
        st.mark(x, -D / 2 - 0.07, i, { r: 0.05 });
        // the app: where your disc would land in this column, blinking in your colour
        if (app && ctx.mine) {
          let r = 0;
          while (r < FOUR_ROWS && v.b[r * FOUR_COLS + m.c] >= 0) r += 1;
          if (r < FOUR_ROWS) { const [lx, lz] = at(m.c, r); st.mark(lx, lz, i, { r: 0.06, y: TOP_Y + 0.003, color: ctx.me === 1 ? '#f2b705' : '#d32f2f', pulse: true }); }
        }
      });
    },
  },
  reversi: {
    span: 1.9,
    build(st) {
      const style = selectedGameCosmetic('reversi', 'board')?.style;
      const pal = style === 'ocean' ? ['#0369a1', '#0284c7', '#082f49']
        : style === 'crimson' ? ['#7f1d1d', '#991b1b', '#450a0a']
        : style === 'midnight' ? ['#312e81', '#3730a3', '#1e1b4b']
        : ['#1f7a3f', '#238a48', '#123d20'];
      st.add(plate(SIZE, SIZE, chequered(8, pal[0], pal[1], pal[2]), { color: pal[2] }));
    },
    draw(st, v, ctx) {
      const side = mat('#555', 0.5), dark = mat('#191919', 0.35), light = mat('#f3efe4', 0.35);
      v.b.forEach((p, i) => {
        if (p < 0) return;
        const [x, z] = cell(i % 8, Math.floor(i / 8), 8);
        st.put('rv', () => { const m = new THREE.Mesh(cyl(0.082, 0.082, 0.026), [side, dark, light]); m.castShadow = true; return m; }, x, TOP_Y + 0.016, z, { rot: [p === 0 ? 0 : Math.PI, 0, 0], hop: 0.1 });
      });
      if (v.last != null) { const [x, z] = cell(v.last % 8, Math.floor(v.last / 8), 8); st.area(x, z, 0.2, 0.2, null, { show: true, color: '#f7d774', y: TOP_Y + 0.001 }); }
      // the app: where you can play shows as a ghost of your own disc, blinking (as Othello apps do)
      const ghost = APP_HAPTICS && ctx.mine;
      ctx.legal.forEach((m, i) => { const [x, z] = cell(m.c % 8, Math.floor(m.c / 8), 8); st.mark(x, z, i, ghost ? { r: 0.07, y: TOP_Y + 0.004, color: ctx.me === 1 ? '#f3efe4' : '#191919', pulse: true } : { r: 0.036 }); });
      // the app: every disc turned over clicks, one after another, with a tiny tap each
      if (APP_HAPTICS && st.rvPrev) {
        const flipped = v.b.filter((p, i) => p >= 0 && st.rvPrev[i] >= 0 && p !== st.rvPrev[i]).length;
        for (let k = 0; k < Math.min(flipped, 8); k++) setTimeout(() => { audioManager.play('flip'); try { navigator.vibrate?.(8); } catch { /* fine */ } }, 180 + k * 70);
      }
      st.rvPrev = v.b.slice();
    },
  },
  checkers: {
    span: 1.9,
    faces: true,
    build(st) {
      const b = CHECKERS_BOARD_STYLES[selectedGameCosmetic('checkers', 'board')?.style];
      st.add(plate(SIZE, SIZE, chequered(8, b?.dark || '#3f2a1c', b?.light || '#c9a26f'), { color: b?.frame || '#3a2412' }));
    },
    draw(st, v, ctx) {
      const app = APP_HAPTICS;
      // the app: the last move's two squares stay lit, as on every draughts app
      if (app && v.last) [v.last.f, v.last.t].forEach((sq) => { const [x, z] = cell(sq % 8, Math.floor(sq / 8), 8); st.area(x, z, 0.2, 0.2, null, { show: true, color: '#f7d774', y: TOP_Y + 0.001 }); });
      // the app: a piece taken bursts where it stood; a man crowned shines gold
      // (only for one move's worth of change: a new game or an undo is no capture)
      const lost = st.ckPrev ? st.ckPrev.filter((w, i) => w >= 0 && v.b[i] < 0).length : 0;
      if (app && st.ckPrev && !reduced && lost <= 4) {
        st.ckPrev.forEach((was, i) => {
          const [x, z] = cell(i % 8, Math.floor(i / 8), 8);
          if (was >= 0 && v.b[i] < 0 && !(v.last && v.last.f === i)) setTimeout(() => st.burst(x, TOP_Y + 0.05, z, was % 2 === 0 ? '#ff6b5b' : '#fff6dc', 18, 0.5), 260);
          if (was >= 0 && was < 2 && v.b[i] >= 2) setTimeout(() => st.burst(x, TOP_Y + 0.1, z, '#ffd23f', 26, 0.6), 300);
        });
      }
      st.ckPrev = v.b.slice();
      const froms = [...new Set(ctx.legal.map(m => m.f))];
      const lifted = app ? (st.sel ?? (froms.length === 1 ? froms[0] : null)) : null;
      v.b.forEach((p, i) => {
        if (p < 0) return;
        const [x, z] = cell(i % 8, Math.floor(i / 8), 8);
        const color = p % 2 === 0 ? '#d32f2f' : '#f7f0e0';
        const king = p >= 2;
        st.put(`c${p}`, () => (king ? group(disc(color, 0.08, 0.03), mesh(cyl(0.07, 0.07, 0.03), mat(color, 0.35), 0, 0.045, 0), mesh(ball(0.02), mat('#f0c040', 0.3), 0, 0.075, 0)) : disc(color, 0.08, 0.034)), x, TOP_Y + (i === lifted ? 0.045 : 0), z);
      });
      twoStep(ctx, st, (sel) => {
        // with a single piece to move (a jump in progress) it's selected already
        const active = sel ?? (froms.length === 1 ? froms[0] : null);
        // the app: rings that show round the pieces (red when a capture is a must)
        const must = app && ctx.legal.some(m => m.x != null);
        froms.forEach((f) => { const [x, z] = cell(f % 8, Math.floor(f / 8), 8); st.mark(x, z, { sel: f }, app ? { r: 0.108, y: TOP_Y + 0.002, color: f === active ? '#ffb347' : must ? '#ff5d5d' : '#ffe08a', pulse: f !== active } : { r: 0.09, y: TOP_Y + 0.002, color: f === active ? '#ffb347' : '#ffe08a' }); });
        ctx.legal.forEach((m, i) => { if (m.f === active) { const [x, z] = cell(m.t % 8, Math.floor(m.t / 8), 8); st.mark(x, z, i, app ? { r: 0.07, y: TOP_Y + 0.008, color: m.x != null ? '#ff4d4d' : '#4dff88' } : { r: 0.06 }); } });
      });
    },
  },
  chess: {
    span: 1.82,
    faces: true,
    build(st) {
      const board = CHESS_BOARD_STYLES[selectedGameCosmetic('chess', 'board')?.style];
      const darkCol = board?.dark || '#774928';
      const lightCol = board?.light || '#efe2c6';
      const frameCol = board?.frame || '#1c152e';
      st.chessPieceStyle = selectedGameCosmetic('chess', 'pieces')?.style || 'classic';
      // Luxury 3D layered royal frame: deep polished outer bezel + gleaming brushed-gold 3D inner trim
      const rimMat = mat(frameCol, 0.36, 0.22);
      const goldTrimMat = mat('#e6b94c', 0.28, 0.72);
      const outer = SIZE + 0.11;
      const baseBox = mesh(box(outer, 0.048, outer), rimMat, 0, 0.024, 0);
      baseBox.receiveShadow = true; baseBox.castShadow = !LOW_GPU;
      st.add(baseBox);
      const railW = 0.056, railH = 0.068;
      [
        [0, railH / 2, -(SIZE + railW) / 2, outer, railH, railW],
        [0, railH / 2, (SIZE + railW) / 2, outer, railH, railW],
        [-(SIZE + railW) / 2, railH / 2, 0, railW, railH, SIZE],
        [(SIZE + railW) / 2, railH / 2, 0, railW, railH, SIZE],
      ].forEach(([rx, ry, rz, rw, rh, rd]) => {
        const rail = mesh(box(rw, rh, rd), rimMat, rx, ry, rz);
        rail.receiveShadow = true; rail.castShadow = !LOW_GPU;
        st.add(rail);
      });
      const trimW = 0.014, trimH = 0.062, trimSpan = SIZE + trimW * 2;
      [
        [0, trimH / 2, -(SIZE + trimW) / 2, trimSpan, trimH, trimW],
        [0, trimH / 2, (SIZE + trimW) / 2, trimSpan, trimH, trimW],
        [-(SIZE + trimW) / 2, trimH / 2, 0, trimW, trimH, SIZE],
        [(SIZE + trimW) / 2, trimH / 2, 0, trimW, trimH, SIZE],
      ].forEach(([rx, ry, rz, rw, rh, rd]) => {
        st.add(mesh(box(rw, rh, rd), goldTrimMat, rx, ry, rz));
      });
      // Crisp 1024px retina Chess playing surface with tournament coordinates (a-h, 1-8) & glare-free finish
      st.add(plate(SIZE, SIZE, (g, w) => {
        const s = w / 8;
        const files = 'abcdefgh';
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const isDark = (c + r) % 2 === 1;
            g.fillStyle = isDark ? darkCol : lightCol;
            g.fillRect(c * s, r * s, s, s);
            // Subtle inner bevel sheen on light squares for rich wood/marble feel
            if (!isDark) {
              g.fillStyle = 'rgba(255,255,255,.08)';
              g.fillRect(c * s, r * s, s, s * 0.14);
            }
          }
        }
        // Crisp tournament coordinates (1-8 on left edge, a-h on bottom edge)
        g.font = `800 ${Math.round(s * 0.20)}px system-ui, sans-serif`;
        for (let r = 0; r < 8; r++) {
          const isDark = r % 2 === 1;
          g.fillStyle = isDark ? lightCol : darkCol;
          g.textAlign = 'left'; g.textBaseline = 'top';
          g.fillText(String(8 - r), s * 0.07, r * s + s * 0.06);
        }
        for (let c = 0; c < 8; c++) {
          const isDark = (c + 7) % 2 === 1;
          g.fillStyle = isDark ? lightCol : darkCol;
          g.textAlign = 'right'; g.textBaseline = 'bottom';
          g.fillText(files[c], (c + 1) * s - s * 0.07, w - s * 0.05);
        }
        // Subtle crisp outer hairline border
        g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = Math.max(2, s * 0.03);
        g.strokeRect(1, 1, w - 2, w - 2);
      }, { color: frameCol, roughness: 0.90, envMapIntensity: 0.08, fullRes: true }));
    },
    draw(st, v, ctx) {
      // Detect piece capture for tactile gold/crimson spark burst + crisp haptic
      const pieceCount = v.b.filter(x => x !== '.').length;
      if (st.chessCount != null && pieceCount < st.chessCount && v.last) {
        const [cx, cz] = cell(v.last.t % 8, Math.floor(v.last.t / 8), 8);
        st.burst(cx, TOP_Y + 0.08, cz, '#f59e0b', 22, 0.72);
        st.burst(cx, TOP_Y + 0.06, cz, '#ff3b5c', 12, 0.55);
        if (APP_HAPTICS) try { navigator.vibrate?.(16); } catch {}
      }
      st.chessCount = pieceCount;
      // Resolve currently selected square first so the selected 3D piece lifts & hovers cleanly!
      if (st.sel != null && !ctx.legal.some(m => m.f === st.sel)) st.sel = null;
      if (ctx.hinting && ctx.legal.length === 1 && ctx.legal[0].f != null) st.sel = ctx.legal[0].f;
      const activeSel = st.sel;
      v.b.forEach((c, i) => {
        if (c === '.') return;
        const [x, z] = cell(i % 8, Math.floor(i / 8), 8);
        const white = c === c.toUpperCase();
        const kind = c.toUpperCase();
        const isSel = ctx.mine && i === activeSel;
        const turn = kind === 'N' ? (i % 8 < 4 ? Math.PI * 0.42 : -Math.PI * 0.42) : white ? 0 : Math.PI;
        if (flat2d()) { const up = st.world.rotation.y; st.put(`f${c}`, () => flatChessToken(kind, white, st.chessPieceStyle), x, isSel ? TOP_Y + 0.025 : TOP_Y, z, { ...(up ? { rot: [0, up, 0] } : {}), float: isSel }); return; }
        const hop = kind === 'N' ? 0.24 : 0.065;
        st.put(`p${c}`, () => { const g = chessPiece(kind, white ? '#fffaf0' : '#17110d', st.chessPieceStyle); g.rotation.y = turn; return g; }, x, isSel ? TOP_Y + 0.042 : TOP_Y, z, { ...(turn ? { rot: [0, turn, 0] } : {}), hop, float: isSel });
      });
      if (v.last) {
        [v.last.f, v.last.t].forEach((sq) => { const [x, z] = cell(sq % 8, Math.floor(sq / 8), 8); st.area(x, z, 0.205, 0.205, null, { show: true, color: '#facc15', y: TOP_Y + 0.001 }); });
        const [fx, fz] = cell(v.last.f % 8, Math.floor(v.last.f / 8), 8), [tx, tz] = cell(v.last.t % 8, Math.floor(v.last.t / 8), 8);
        st.line(fx, fz, tx, tz, '#fde047');
      }
      // In check: vivid pulsing crimson square glow + ring under the checked King!
      if (v.check && !v.end) {
        const k = v.b.indexOf(v.p === 0 ? 'K' : 'k');
        if (k >= 0) {
          const [x, z] = cell(k % 8, Math.floor(k / 8), 8);
          st.area(x, z, 0.205, 0.205, null, { show: true, color: '#ff2a4b', y: TOP_Y + 0.002 });
          st.mark(x, z, undefined, { r: 0.095, y: TOP_Y + 0.004, color: '#ff2a4b', pulse: true });
          st.picks.pop();
        }
      }
      // Checkmate: royal gold celebration sparks round the winning King
      if (v.end && v.end.winner >= 0 && st.chessEnded !== v.end) {
        st.chessEnded = v.end;
        const k = v.b.indexOf(v.end.winner === 0 ? 'K' : 'k');
        if (k >= 0) { const [x, z] = cell(k % 8, Math.floor(k / 8), 8); setTimeout(() => st.burst(x, TOP_Y + 0.15, z, '#ffd23f', 36, 0.8), 420); }
      }
      // Premove waiting for your turn: Chess.com-style rose-pink highlight
      if (ctx.premove) {
        [ctx.premove.f, ctx.premove.t].filter(Number.isInteger).forEach((sq) => { const [x, z] = cell(sq % 8, Math.floor(sq / 8), 8); st.area(x, z, 0.205, 0.205, null, { show: true, color: '#ff4f8b', y: TOP_Y + 0.004 }); });
      }
      twoStep(ctx, st, (sel) => {
        [...new Set(ctx.legal.map(m => m.f))].forEach((f) => { const [x, z] = cell(f % 8, Math.floor(f / 8), 8); st.area(x, z, 0.205, 0.205, { sel: f }, { show: f === sel, color: '#fbbf24', y: TOP_Y + 0.003 }); });
        if (sel == null) return;
        const seen = new Set();
        const moverChar = v.b[sel] || '';
        ctx.legal.forEach((m, i) => {
          if (m.f !== sel || seen.has(m.t)) return;
          seen.add(m.t);
          const [x, z] = cell(m.t % 8, Math.floor(m.t / 8), 8);
          const promos = ctx.legal.filter(o => o.f === sel && o.t === m.t && o.q);
          const pickVal = promos.length ? { promote: { f: sel, t: m.t } } : i;
          // Distinct Chess.com visual markers: crimson target ring for captures, crisp emerald dot for quiet squares!
          const isEnPassant = moverChar.toUpperCase() === 'P' && (m.f % 8 !== m.t % 8) && v.b[m.t] === '.';
          const isCapture = v.b[m.t] !== '.' || isEnPassant;
          if (isCapture) {
            st.mark(x, z, pickVal, { r: 0.088, y: TOP_Y + 0.006, color: '#ff3b5c', pulse: true });
          } else {
            st.mark(x, z, pickVal, { r: 0.038, y: TOP_Y + 0.006, color: '#22c55e', pulse: false });
          }
        });
      });
    },
  },
  'nine-mens-morris': {
    span: 1.85,
    build(st) {
      const style = selectedGameCosmetic('nine-mens-morris', 'board')?.style;
      const pal = style === 'marble' ? ['#f1f5f9', '#e2e8f0', '#334155', '#475569']
        : style === 'emerald' ? ['#065f46', '#047857', '#fde68a', '#064e3b']
        : style === 'night' ? ['#1e1b4b', '#312e81', '#facc15', '#0f0d2b']
        : ['#d9b983', '#ca9f68', '#3a2412', '#5a3a20'];
      st.add(plate(SIZE, SIZE, (g, w, h) => {
        woodPaper(g, w, h, pal[0], pal[1]);
        g.strokeStyle = pal[2]; g.lineWidth = 10;
        [0, 1, 2].forEach((ring) => { const m = 90 + ring * 140; g.strokeRect(m, m, w - m * 2, h - m * 2); });
        g.beginPath();
        g.moveTo(w / 2, 90); g.lineTo(w / 2, 370); g.moveTo(w / 2, h - 90); g.lineTo(w / 2, h - 370);
        g.moveTo(90, h / 2); g.lineTo(370, h / 2); g.moveTo(w - 90, h / 2); g.lineTo(w - 370, h / 2);
        g.stroke();
      }, { color: pal[3] }));
    },
    point(i) {
      const ring = Math.floor(i / 8), k = i % 8;
      const R = (1 - (90 + ring * 140) / 512) * (SIZE / 2);
      const corners = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
      return [corners[k][0] * R, corners[k][1] * R];
    },
    draw(st, v, ctx) {
      const at = this.point;
      v.b.forEach((p, i) => {
        if (p < 0) return;
        const [x, z] = at(i);
        st.put(`m${p}`, () => disc(p === 0 ? '#f4ead5' : '#2a211c', 0.075, 0.034), x, TOP_Y, z);
      });
      twoStep(ctx, st, (sel) => {
        ctx.legal.forEach((m, i) => {
          if (m.x != null) { const [x, z] = at(m.x); st.mark(x, z, i, { r: 0.09, y: TOP_Y + 0.04, color: '#ff6b5b' }); return; }
          if (m.f == null) { const [x, z] = at(m.t); st.mark(x, z, i, { r: 0.05 }); return; }
          if (m.f === sel) { const [x, z] = at(m.t); st.mark(x, z, i, { r: 0.05 }); }
        });
        [...new Set(ctx.legal.map(m => m.f).filter(f => f != null))].forEach((f) => { const [x, z] = at(f); st.mark(x, z, { sel: f }, { r: 0.09, y: TOP_Y + 0.002, color: f === sel ? '#ffb347' : '#ffe08a' }); });
      });
    },
  },
  mancala: {
    half: [1.01, 0.4],
    span: 1.9,
    pit(i) {
      if (i === 6) return [0.82, 0];
      if (i === 13) return [-0.82, 0];
      if (i < 6) return [(i - 2.5) * 0.235, 0.17];
      return [(9.5 - i) * 0.235, -0.17];
    },
    build(st) {
      const style = selectedGameCosmetic('mancala', 'board')?.style;
      const pal = style === 'mahogany' ? ['#7c2d12', '#64200c', '#3b1006', '#431407']
        : style === 'jade' ? ['#115e59', '#0f766e', '#042f2e', '#042f2e']
        : style === 'obsidian' ? ['#27272a', '#18181b', '#09090b', '#09090b']
        : ['#a0713f', '#8d5f30', '#4c2f15', '#5a3a20'];
      const pos = (i) => this.pit(i);
      st.add(plate(1.98, 0.72, (g, w, h) => {
        woodPaper(g, w, h, pal[0], pal[1]);
        const kx = w / 1.98, kz = h / 0.72;
        for (let i = 0; i < 14; i++) {
          const [x, z] = pos(i);
          const px = (x + 0.99) * kx, pz = (z + 0.36) * kz;
          g.fillStyle = pal[2]; g.beginPath();
          if (i === 6 || i === 13) g.ellipse(px, pz, 0.1 * kx, 0.3 * kz, 0, 0, TAU);
          else g.ellipse(px, pz, 0.095 * kx, 0.13 * kz, 0, 0, TAU);
          g.fill();
        }
      }, { color: pal[3] }));
    },
    draw(st, v, ctx) {
      const COLORS = ['#e2574c', '#f2b705', '#2e9e4f', '#2e7dd1', '#b05cc6', '#ef8a3c'];
      /*
       * The app: a move is sown seed by seed, as hands do it: the pit empties, then one seed drops into
       * each pit along the way (skipping the other store), with a tap each; a capture lands at the end.
       */
      let shownB = v.b;
      if (APP_HAPTICS && !reduced && v.last && st.mcPrev && st.mcKey !== v.last.n) {
        st.mcKey = v.last.n;
        const STORES = [6, 13], b = st.mcPrev.slice();
        let n = b[v.last.pit], at = v.last.pit;
        if (n > 0 && n < 40) {
          b[at] = 0;
          const frames = [b.slice()];
          while (n > 0) { at = (at + 1) % 14; if (at === STORES[1 - v.last.seat]) continue; b[at] += 1; n -= 1; frames.push(b.slice()); }
          frames.push(v.b.slice());
          st.mcAnim = { frames, i: 0, final: v.b.slice() };
          const tick = () => {
            if (!st.mcAnim) return;
            st.mcAnim.i += 1;
            if (st.mcAnim.i >= st.mcAnim.frames.length - 1) { st.mcAnim = null; st.redraw?.(); return; }
            audioManager.play('tok');
            try { navigator.vibrate?.(6); } catch { /* fine */ }
            st.redraw?.();
            setTimeout(tick, 200);
          };
          setTimeout(tick, 200);
        }
      }
      if (st.mcAnim) shownB = st.mcAnim.frames[st.mcAnim.i];
      st.mcPrev = v.b.slice();
      shownB.forEach((count, i) => {
        const [x, z] = this.pit(i);
        const store = i === 6 || i === 13;
        for (let k = 0; k < count; k++) {
          const a = k * 2.4, d = Math.min(store ? 0.07 : 0.055, 0.016 * Math.sqrt(k) * 1.9);
          const sx = x + Math.cos(a) * d, sz = z + Math.sin(a) * d * (store ? 2.6 : 1.1);
          const color = COLORS[k % COLORS.length];
          st.put(`seed${color}`, () => mesh(ball(0.022), mat(color, 0.3)), sx, TOP_Y + 0.024 + Math.floor(k / 9) * 0.03, sz, { hop: 0.1 });
        }
        st.put(`lab${i}:${count}`, () => textSprite(count, { size: 0.075 }), x, TOP_Y + 0.17, z + (store ? 0.34 : (i < 6 ? 0.19 : -0.19)), { noDrop: true });
      });
      ctx.legal.forEach((m, i) => { const [x, z] = this.pit(m.pit); st.area(x, z, 0.21, 0.29, i, { show: ctx.mine, color: '#ffe08a', y: TOP_Y + 0.003 }); });
    },
  },
  'dots-and-boxes': {
    span: 1.85,
    build(st) {
      const style = selectedGameCosmetic('dots-and-boxes', 'board')?.style;
      const pal = style === 'midnight' ? ['#172554', 'rgba(56,189,248,.28)', '#38bdf8', '#0f172a']
        : style === 'chalk' ? ['#1f2937', 'rgba(255,255,255,.14)', '#fde047', '#111827']
        : style === 'sunset' ? ['#fff3e8', 'rgba(234,88,12,.22)', '#9a3412', '#7c2d12']
        : ['#f4efe2', 'rgba(70,110,190,.28)', '#2a2422', '#cfc4a6'];
      st.add(plate(SIZE, SIZE, (g, w, h) => { g.fillStyle = pal[0]; g.fillRect(0, 0, w, h); g.strokeStyle = pal[1]; g.lineWidth = 3; for (let y = 40; y < h; y += 44) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, { color: pal[3] }));
      const u = (SIZE * 0.88) / DOTS_N, o = -(SIZE * 0.88) / 2;
      for (let y = 0; y <= DOTS_N; y++) for (let x = 0; x <= DOTS_N; x++) st.add(mesh(cyl(0.018, 0.018, 0.018, 12), mat(pal[2], 0.4), o + x * u, TOP_Y + 0.009, o + y * u));
    },
    draw(st, v, ctx) {
      const u = (SIZE * 0.88) / DOTS_N, o = -(SIZE * 0.88) / 2, total = DOTS_N * (DOTS_N + 1);
      const where = (e) => (e < total
        ? { x: o + ((e % DOTS_N) + 0.5) * u, z: o + Math.floor(e / DOTS_N) * u, horizontal: true }
        : { x: o + ((e - total) % (DOTS_N + 1)) * u, z: o + (Math.floor((e - total) / (DOTS_N + 1)) + 0.5) * u, horizontal: false });
      v.lines.forEach((p, e) => {
        if (p < 0) return;
        const { x, z, horizontal } = where(e);
        st.put(`l${e}`, () => mesh(horizontal ? box(u - 0.03, 0.014, 0.02) : box(0.02, 0.014, u - 0.03), mat(PLAYER_COLORS[p], 0.4)), x, TOP_Y + 0.008, z, { noDrop: true });
      });
      v.boxes.forEach((p, b) => {
        if (p < 0) return;
        const x = o + ((b % DOTS_N) + 0.5) * u, z = o + (Math.floor(b / DOTS_N) + 0.5) * u;
        st.put(`box${b}`, () => mesh(box(u - 0.05, 0.006, u - 0.05), mat(PLAYER_COLORS[p], 0.7)), x, TOP_Y + 0.003, z, { noDrop: true });
      });
      ctx.legal.forEach((m, i) => {
        const { x, z, horizontal } = where(m.e);
        st.area(x, z, horizontal ? u - 0.05 : 0.09, horizontal ? 0.09 : u - 0.05, i, { show: ctx.mine, color: '#d7c56f', y: TOP_Y + 0.004 });
      });
    },
  },
  ludo: {
    span: 1.82,
    path: [[1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0], [7, 0], [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6], [14, 7], [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8], [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14], [7, 14], [6, 14], [6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8], [0, 7], [0, 6]],
    colors: LUDO_COLORS,
    // tokens are deeper than the squares they stand on, so a token never melts into its own colour
    pawns: ['#9c1212', '#0e5c2c', '#b57a00', '#124b94'],
    yards: [[0, 0], [9, 0], [9, 9], [0, 9]],
    column(q, k) { return [[1 + k, 7], [7, 1 + k], [13 - k, 7], [7, 13 - k]][q]; },
    build(st) {
      const boardStyle = selectedGameCosmetic('ludo', 'board')?.style || 'classic';
      const palette = LUDO_BOARD_STYLES[boardStyle] || LUDO_BOARD_STYLES.classic;
      const path = this.path, colors = palette.colors, yards = this.yards, column = this.column;
      st.ludoTokenColors = palette.tokens || this.pawns;
      st.ludoTokenStyle = selectedGameCosmetic('ludo', 'pieces')?.style || 'classic';
      // Luxury 3D layered royal frame: deep polished outer bezel + gleaming brushed-gold inner 3D trim + soft shadow halo
      const rimMat = mat(palette.frame, 0.36, 0.22);
      const goldTrimMat = mat('#e6b94c', 0.28, 0.72);
      const outer = SIZE + 0.11;
      const baseBox = mesh(box(outer, 0.048, outer), rimMat, 0, 0.024, 0);
      baseBox.receiveShadow = true; baseBox.castShadow = !LOW_GPU;
      st.add(baseBox);
      // Outer raised dark royal beveled rails
      const railW = 0.056, railH = 0.068;
      [
        [0, railH / 2, -(SIZE + railW) / 2, outer, railH, railW],
        [0, railH / 2, (SIZE + railW) / 2, outer, railH, railW],
        [-(SIZE + railW) / 2, railH / 2, 0, railW, railH, SIZE],
        [(SIZE + railW) / 2, railH / 2, 0, railW, railH, SIZE],
      ].forEach(([rx, ry, rz, rw, rh, rd]) => {
        const rail = mesh(box(rw, rh, rd), rimMat, rx, ry, rz);
        rail.receiveShadow = true; rail.castShadow = !LOW_GPU;
        st.add(rail);
      });
      // Thin gleaming brushed-gold 3D inner inlay trim wrapping the playing surface
      const trimW = 0.014, trimH = 0.062, trimSpan = SIZE + trimW * 2;
      [
        [0, trimH / 2, -(SIZE + trimW) / 2, trimSpan, trimH, trimW],
        [0, trimH / 2, (SIZE + trimW) / 2, trimSpan, trimH, trimW],
        [-(SIZE + trimW) / 2, trimH / 2, 0, trimW, trimH, SIZE],
        [(SIZE + trimW) / 2, trimH / 2, 0, trimW, trimH, SIZE],
      ].forEach(([rx, ry, rz, rw, rh, rd]) => {
        st.add(mesh(box(rw, rh, rd), goldTrimMat, rx, ry, rz));
      });
      // Crisp 1024px retina Ludo playing surface — rich saturated colors, zero glare washout
      st.add(plate(SIZE, SIZE, (g, w) => {
        const u = w / 15;
        const rrect = (rx, ry, rw, rh, rad) => {
          g.beginPath();
          g.moveTo(rx + rad, ry);
          g.lineTo(rx + rw - rad, ry);
          g.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rad);
          g.lineTo(rx + rw, ry + rh - rad);
          g.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rad, ry + rh);
          g.lineTo(rx + rad, ry + rh);
          g.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rad);
          g.lineTo(rx, ry + rad);
          g.quadraticCurveTo(rx, ry, rx + rad, ry);
          g.closePath();
        };
        // Clean crisp warm-white playing surface
        g.fillStyle = palette.base; g.fillRect(0, 0, w, w);
        yards.forEach(([x, y], q) => {
          // Rich saturated solid yard with subtle inner highlight border
          g.fillStyle = colors[q]; g.fillRect(x * u, y * u, 6 * u, 6 * u);
          g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = Math.max(2, u * 0.05);
          g.strokeRect(x * u + u * 0.16, y * u + u * 0.16, 6 * u - u * 0.32, 6 * u - u * 0.32);
          // Crisp pure-white rounded inner sanctuary card with subtle depth shadow
          g.fillStyle = 'rgba(0,0,0,.15)';
          rrect((x + 0.88) * u, (y + 0.94) * u, 4.24 * u, 4.24 * u, u * 0.44);
          g.fill();
          g.fillStyle = palette.base;
          rrect((x + 0.88) * u, (y + 0.88) * u, 4.24 * u, 4.24 * u, u * 0.44);
          g.fill();
          g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = Math.max(1.5, u * 0.035);
          g.stroke();
          // 4 crisp tactile circular token pads
          [[2, 2], [4, 2], [2, 4], [4, 4]].forEach(([a, b]) => {
            const px = (x + a) * u, py = (y + b) * u;
            g.fillStyle = colors[q]; g.beginPath(); g.arc(px, py, 0.58 * u, 0, TAU); g.fill();
            g.strokeStyle = palette.base; g.lineWidth = Math.max(2.5, u * 0.085); g.beginPath(); g.arc(px, py, 0.44 * u, 0, TAU); g.stroke();
            g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(px, py, 0.30 * u, 0, TAU); g.fill();
          });
          // Rich colored home stretch lane (5 squares)
          for (let k = 0; k < 5; k++) {
            const [c, r] = column(q, k);
            g.fillStyle = colors[q]; g.fillRect(c * u, r * u, u, u);
          }
          // Start square in rich player color
          const [sc, sr] = path[LUDO_STARTS[q]];
          g.fillStyle = colors[q]; g.fillRect(sc * u, sr * u, u, u);
        });
        // Subtle warm-gold tint on the 4 Safe Star squares so they stand out cleanly
        LUDO_SAFE.forEach((sq) => {
          if (LUDO_STARTS.includes(sq)) return;
          const [c, r] = path[sq];
          g.fillStyle = 'rgba(251, 191, 36, .16)';
          g.fillRect(c * u, r * u, u, u);
        });
        // Crisp uniform grid borders across track & home lanes
        g.strokeStyle = palette.border; g.lineWidth = Math.max(1.5, u * 0.036);
        path.forEach(([c, r]) => g.strokeRect(c * u, r * u, u, u));
        g.strokeStyle = 'rgba(255,255,255,.58)'; g.lineWidth = Math.max(1.5, u * 0.036);
        yards.forEach((_, q) => {
          for (let k = 0; k < 5; k++) {
            const [c, r] = column(q, k);
            g.strokeRect(c * u, r * u, u, u);
          }
        });
        // Bold clean section lines around each 6×6 yard for razor-sharp structure
        g.strokeStyle = 'rgba(15, 23, 42, .28)'; g.lineWidth = Math.max(2, u * 0.045);
        yards.forEach(([x, y]) => g.strokeRect(x * u, y * u, 6 * u, 6 * u));
        // Crisp golden 5-point Safe Stars
        LUDO_SAFE.forEach((sq) => {
          if (LUDO_STARTS.includes(sq)) return;
          const [c, r] = path[sq];
          star(g, (c + 0.5) * u, (r + 0.5) * u, u * 0.35, u * 0.15, palette.safe || '#d97706');
        });
        // Crisp Start square white star + colored entry arrow
        yards.forEach((_, q) => {
          const [sc, sr] = path[LUDO_STARTS[q]];
          star(g, (sc + 0.5) * u, (sr + 0.5) * u, u * 0.34, u * 0.145, '#ffffff');
          const [ec, er] = path[(LUDO_STARTS[q] + 50) % 52];
          const [hc, hr] = column(q, 0);
          const ang = Math.atan2(hr - er, hc - ec);
          g.save(); g.translate((ec + 0.5) * u, (er + 0.5) * u); g.rotate(ang);
          g.fillStyle = colors[q];
          g.beginPath(); g.moveTo(u * 0.30, 0); g.lineTo(-u * 0.17, -u * 0.23); g.lineTo(-u * 0.08, 0); g.lineTo(-u * 0.17, u * 0.23); g.closePath(); g.fill();
          g.restore();
        });
        // Classic 4-color Home triangles with crisp white dividers & subtle center crown star
        const m = 7.5 * u;
        [[6, 6, 9, 6], [9, 6, 9, 9], [9, 9, 6, 9], [6, 9, 6, 6]].forEach(([a, b, c, d], i) => {
          g.fillStyle = colors[[1, 2, 3, 0][i]];
          g.beginPath(); g.moveTo(a * u, b * u); g.lineTo(c * u, d * u); g.lineTo(m, m); g.closePath(); g.fill();
          g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(2.5, u * 0.055); g.stroke();
        });
        g.strokeStyle = 'rgba(15, 23, 42, .35)'; g.lineWidth = Math.max(2, u * 0.05);
        g.strokeRect(6 * u, 6 * u, 3 * u, 3 * u);
        // Clean minimal golden star emblem right at the Home center point
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(m, m, u * 0.42, 0, TAU); g.fill();
        g.strokeStyle = '#e6b94c'; g.lineWidth = Math.max(2, u * 0.06); g.stroke();
        star(g, m, m, u * 0.28, u * 0.12, '#d97706');
      }, { color: palette.frame, roughness: 0.92, envMapIntensity: 0.08, fullRes: true }));
      // Subtle, crisp golden perimeter highlight hugging the outer square of the active player's 6×6 yard
      st.ludoGlow = [0, 1, 2, 3].map((q) => {
        const [x, y] = yards[q];
        const [cx, cz] = cell(x + 2.5, y + 2.5, 15);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.006, 6, 4), new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0, depthWrite: false }));
        ring.rotation.set(Math.PI / 2, 0, Math.PI / 4);
        ring.position.set(cx, TOP_Y + 0.003, cz);
        st.add(ring);
        return ring;
      });
      st.glows.push(...st.ludoGlow);
      // Sleek 20-second turn timer: crisp slim progress frame hugging the exact 90° outer edge of the active player's 6×6 yard
      const span = (SIZE / 15) * 2.91, lift = TOP_Y + 0.005, barThick = (SIZE / 15) * 0.12;
      const trackMat = new THREE.MeshBasicMaterial({ color: '#0f172a', transparent: true, opacity: 0.24, depthWrite: false });
      const lightMat = new THREE.MeshBasicMaterial({ color: LIGHT_FULL.clone(), transparent: true, opacity: 0.96, depthWrite: false });
      st.ludoTrack = [];
      st.ludoLight = [0, 1, 2, 3].map((q) => {
        const [x, y] = yards[q];
        const [cx, cz] = cell(x + 2.5, y + 2.5, 15);
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + a * span, cz + b * span]);
        const trackBars = [];
        const bars = corners.map(([ax, az], i) => {
          const [bx, bz] = corners[(i + 1) % 4];
          const len = Math.hypot(bx - ax, bz - az);
          const ang = Math.atan2(-(bz - az), bx - ax);
          const tg = new THREE.BoxGeometry(len, 0.003, barThick);
          tg.translate(len / 2, 0, 0);
          const tm = new THREE.Mesh(tg, trackMat);
          tm.position.set(ax, lift - 0.001, az);
          tm.rotation.y = ang;
          tm.visible = false;
          st.add(tm);
          trackBars.push(tm);
          const g = new THREE.BoxGeometry(len, 0.005, barThick);
          g.translate(len / 2, 0, 0);   // smoothly shrinks from its start corner clockwise
          const m = new THREE.Mesh(g, lightMat);
          m.position.set(ax, lift, az);
          m.rotation.y = ang;
          m.visible = false;
          st.add(m);
          return m;
        });
        st.ludoTrack.push(trackBars);
        return bars;
      });
      st.ludoLightQ = -1;
      // and the seconds left, as a number in the middle of that corner (web only; Android shows sleek HUD timer)
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
      const secTex = new THREE.CanvasTexture(cv);
      const secs = new THREE.Sprite(new THREE.SpriteMaterial({ map: secTex, depthTest: false, transparent: true }));
      secs.scale.set(0.11, 0.11, 1); secs.renderOrder = 6; secs.visible = false;
      st.add(secs);
      let secShown = '';
      const paintSecs = (n, color) => {
        const g = cv.getContext('2d');
        g.clearRect(0, 0, 128, 128);
        g.fillStyle = 'rgba(15,23,42,.85)'; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
        g.lineWidth = 8; g.strokeStyle = color; g.beginPath(); g.arc(64, 64, 50, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 58px system-ui, sans-serif';
        g.fillText(String(n), 64, 67);
        secTex.needsUpdate = true;
      };
      // Crisp floating "MOVE X!" badge shown inside the active player's own corner yard once the die is rolled
      const mbCv = document.createElement('canvas'); mbCv.width = 256; mbCv.height = 112;
      const mbTex = new THREE.CanvasTexture(mbCv);
      mbTex.colorSpace = THREE.SRGBColorSpace;
      const moveBadge = new THREE.Sprite(new THREE.SpriteMaterial({ map: mbTex, depthTest: false, transparent: true }));
      moveBadge.scale.set(0.36, 0.16, 1); moveBadge.renderOrder = 7; moveBadge.visible = false;
      st.add(moveBadge);
      st.ludoMoveBadge = moveBadge;
      st.ludoMoveBadgeBase = TOP_Y + 0.085;
      let mbKey = '';
      st.paintMoveBadge = (die, color, mine) => {
        const key = `${die}|${color}|${mine ? 1 : 0}`;
        if (key === mbKey) return;
        mbKey = key;
        const g = mbCv.getContext('2d');
        g.clearRect(0, 0, 256, 112);
        const rx = 14, ry = 14, rw = 228, rh = 84, rad = 42;
        g.save();
        g.shadowColor = 'rgba(0,0,0,0.48)'; g.shadowBlur = 14; g.shadowOffsetY = 5;
        g.beginPath();
        g.moveTo(rx + rad, ry); g.lineTo(rx + rw - rad, ry); g.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rad);
        g.lineTo(rx + rw, ry + rh - rad); g.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rad, ry + rh);
        g.lineTo(rx + rad, ry + rh); g.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rad);
        g.lineTo(rx, ry + rad); g.quadraticCurveTo(rx, ry, rx + rad, ry); g.closePath();
        if (mine && die === 6) {
          const gr = g.createLinearGradient(0, ry, 0, ry + rh);
          gr.addColorStop(0, '#fde047'); gr.addColorStop(1, '#d97706');
          g.fillStyle = gr;
        } else {
          g.fillStyle = color;
        }
        g.fill();
        g.restore();
        g.lineWidth = 6;
        g.strokeStyle = mine ? '#ffffff' : 'rgba(255,255,255,0.75)';
        g.stroke();
        g.fillStyle = (mine && die === 6) ? '#1c0f05' : '#ffffff';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '900 38px system-ui, sans-serif';
        g.fillText(mine ? (die === 6 ? 'MOVE 6!' : `MOVE ${die} ↑`) : `ROLLED ${die}`, 128, 58);
        mbTex.needsUpdate = true;
      };
      st.turnLightTick = () => {
        const q = st.ludoLightQ;
        const f = turnLight && q >= 0 ? Math.max(0, Math.min(1, (turnLight.deadline - Date.now()) / turnLight.ms)) : 0;
        const active = f > 0.001 && q >= 0;
        st.ludoTrack.forEach((bars, k) => bars.forEach((tm) => { tm.visible = active && k === q; }));
        st.ludoLight.forEach((bars, k) => bars.forEach((m, i) => {
          const part = k === q ? Math.max(0, Math.min(1, f * 4 - i)) : 0;
          m.visible = part > 0.001;
          if (m.visible) m.scale.x = part;
        }));
        if (q >= 0) {
          if (f > 0.5) lightMat.color.copy(LIGHT_MID).lerp(LIGHT_FULL, (f - 0.5) * 2);
          else lightMat.color.copy(LIGHT_END).lerp(LIGHT_MID, f * 2);
          // gentle pulse in the last 5 seconds
          lightMat.opacity = f < 0.25 && !reduced ? 0.62 + 0.36 * Math.abs(Math.sin(st.clock * 8)) : 0.96;
        }
        if (st.ludoDiceHandoff && Date.now() >= st.ludoDiceHandoff.at) {
          const ho = st.ludoDiceHandoff;
          st.ludoDiceHandoff = null;
          // Token just finished its last step: smoothly hand off the 3D dice to the next player's corner yard!
          const [nx, nz] = ho.to;
          const rot = DIE_TURN[ho.face || 1];
          const existing = st.live.find(p => p.kind === 'die' && p.dying == null);
          if (existing) {
            existing.from = existing.obj.position.toArray();
            existing.to = [nx, TOP_Y + LUDO_DIE / 2, nz];
            existing.t = 0;
            existing.dur = 0.28;
            existing.hop = 0.22;
            existing.rotFrom = [existing.obj.rotation.x, existing.obj.rotation.y, existing.obj.rotation.z];
            existing.rotTo = rot.slice();
            if (ho.pick != null) {
              existing.obj.userData.pick = ho.pick;
              if (!st.picks.includes(existing.obj)) st.picks.push(existing.obj);
            } else {
              delete existing.obj.userData.pick;
            }
          } else {
            const obj = dieMesh(LUDO_DIE);
            const shadow = contactShadow(obj);
            if (shadow) st.world.add(shadow);
            obj.position.set(nx, TOP_Y + LUDO_DIE / 2 + 0.14, nz);
            obj.rotation.set(...rot);
            st.world.add(obj);
            if (ho.pick != null) { obj.userData.pick = ho.pick; st.picks.push(obj); }
            st.live.push({ shadow, kind: 'die', obj, spec: { kind: 'die', pick: ho.pick }, to: [nx, TOP_Y + LUDO_DIE / 2, nz], from: obj.position.toArray(), t: 0, dur: 0.22, hop: 0.08, rotFrom: rot.slice(), rotTo: rot.slice() });
          }
          if (ho.glow) st.mark(nx, nz, 0, { r: LUDO_DIE * 1.32, y: TOP_Y + 0.004, color: '#ffd23f', pulse: true });
        }
        if (moveBadge.visible && !reduced) {
          const pulse = 1 + 0.06 * Math.sin(st.clock * 6);
          moveBadge.scale.set(0.36 * pulse, 0.16 * pulse, 1);
          moveBadge.position.y = st.ludoMoveBadgeBase + 0.012 * Math.sin(st.clock * 6);
        }
        const left = turnLight && q >= 0 ? Math.max(0, Math.ceil((turnLight.deadline - Date.now()) / 1000)) : -1;
        // Never show floating countdown circle on the 3D Ludo board/dice
        secs.visible = false;
        if (left >= 0) {
          const [cx, cz] = cell(yards[q][0] + 2.5, yards[q][1] + 2.5, 15);
          secs.position.set(cx, TOP_Y + 0.06, cz);
          const key = `${q}|${left}`;
          if (key !== secShown) { secShown = key; paintSecs(left, '#' + lightMat.color.getHexString()); }
        }
      };
    },
    tokenAt(v, seat, t, pos) {
      const q = ludoQuarter(v, seat);
      let c, r;
      if (pos < 0) { const [yx, yy] = this.yards[q]; const [a, b] = [[2, 2], [4, 2], [2, 4], [4, 4]][t]; c = yx + a - 0.5; r = yy + b - 0.5; }
      else if (pos === LUDO_HOME) { c = 7 + (t % 2 ? 0.2 : -0.2); r = 7 + (t < 2 ? 0.2 : -0.2); }
      else if (pos > 50) { [c, r] = this.column(q, pos - 51); }
      else { [c, r] = this.path[(LUDO_STARTS[q] + pos) % 52]; }
      return cell(c, r, 15);
    },
    draw(st, v, ctx) {
      st.finishThrow?.();
      const spots = new Map();
      const before = st.ludoWas || v.t.map(row => row.slice());
      // whose turn: their yard glows
      st.ludoGlow?.forEach((r, q) => { const on = (ctx.active || []).some(seat => ludoQuarter(v, seat) === q); r.userData.on = on; if (!on) r.material.opacity = 0; });
      st.ludoLightQ = (ctx.active || []).length && !(v.won >= 0 || v.ended) ? ludoQuarter(v, ctx.active[0]) : -1;
      // a token that has just reached home: gold sparks in the middle of the board
      v.t.forEach((tokens, seat) => tokens.forEach((pos, t) => { if (pos === LUDO_HOME && before[seat]?.[t] !== LUDO_HOME && st.ludoWas) { const [hx, hz] = cell(7, 7, 15); setTimeout(() => st.burst(hx, TOP_Y + 0.08, hz, '#ffd23f', 24, 0.7), 600); } }));
      st.ludoWas = v.t.map(row => row.slice());
      const totalAt = new Map();
      v.t.forEach((tokens, seat) => tokens.forEach((pos, t) => {
        if (pos >= 0 && pos !== LUDO_HOME) {
          const [tx, tz] = this.tokenAt(v, seat, t, pos);
          const k = `${tx.toFixed(3)},${tz.toFixed(3)}`;
          totalAt.set(k, (totalAt.get(k) || 0) + 1);
        }
      }));
      let walkSteps = 0, moverQ = -1, moverSeat = -1;
      v.t.forEach((tokens, seat) => tokens.forEach((pos, t) => {
        let [x, z] = this.tokenAt(v, seat, t, pos);
        let stackCnt = 1;
        if (pos >= 0 && pos !== LUDO_HOME) {   // tokens sharing a square stand neatly in a 2x2 cluster without overlapping
          const key = `${x.toFixed(3)},${z.toFixed(3)}`;
          stackCnt = totalAt.get(key) || 1;
          const n = spots.get(key) || 0;
          spots.set(key, n + 1);
          if (stackCnt === 2) {
            x += [-0.032, 0.032][n] || 0;
          } else if (stackCnt >= 3) {
            x += [-0.032, 0.032, -0.032, 0.032][n % 4];
            z += [-0.032, -0.032, 0.032, 0.032][n % 4];
          }
        }
        const q = ludoQuarter(v, seat);
        const move = ctx.legal.findIndex(m => m.t === t);
        const mine = ctx.mine && seat === ctx.me && move >= 0;
        // moving forward: walk the squares in between one by one, so you can count every single step
        const was = before[seat]?.[t] ?? pos;
        let route;
        if (was >= 0 && pos >= 0 && pos !== was && (pos > was || (pos <= 6 && was >= 45))) {
          // forwards, or round again past its own start (the capture-first rule)
          route = [];
          const steps = pos > was ? pos - was : pos + 51 - was;
          for (let k = 1; k < steps; k++) { const p2 = was + k > 50 && pos < was ? was + k - 51 : was + k; route.push(this.tokenAt(v, seat, t, p2)); }
          route.push([x, z]);
          if (route.length > walkSteps) { walkSteps = route.length; moverQ = q; moverSeat = seat; }
          // the squares it walks keep a fading dot of its colour behind it
          ludoTrail(st, [this.tokenAt(v, seat, t, was), ...route], st.ludoTokenColors[ludoQuarter(v, seat)]);
        } else if (was < 0 && pos === 0) {
          if (walkSteps < 2) { walkSteps = 2; moverQ = q; moverSeat = seat; }
        }
        // captured: a high arc all the way back to the yard
        const sentHome = was >= 0 && pos < 0;
        // the moment of a capture: a burst in the captured token's colour where it stood, and a jolt
        if (sentHome) {
          const [ox, oz] = this.tokenAt(v, seat, t, was);
          st.burst(ox, TOP_Y + 0.05, oz, st.ludoTokenColors[q], 38, 0.95);
          setTimeout(() => st.burst(ox, TOP_Y + 0.05, oz, '#ffd23f', 18, 0.7), 100);
          try { navigator.vibrate?.([40, 45, 95]); } catch { /* no vibration here */ }
        }
        const pawnScale = stackCnt > 1 ? 0.72 : 0.88;
        // a token that can move rises off the board and bobs; the others stand still
        st.put(`t${seat}.${t}`, () => glossyPawn(st.ludoTokenColors[q], pawnScale, st.ludoTokenStyle), x, mine ? TOP_Y + 0.072 : TOP_Y, z, mine ? { pick: move, hop: 0.095, route, float: true, stepSound: 'tok' } : { hop: sentHome ? 0.72 : 0.14, route, stepSound: 'tok' });
        // where this move would land: color-coded ring (green = safe/home, crimson = risky/capture, cyan = normal)
        if (mine) {
          const to = ludoDestination(v, seat, t);
          if (to != null) {
            const [lx, lz] = this.tokenAt(v, seat, t, to);
            const destSq = to <= 50 ? ludoSquare(v, seat, to) : -1;
            const isSafeLand = to === LUDO_HOME || (destSq >= 0 && LUDO_SAFE.includes(destSq));
            const risky = !isSafeLand && to !== LUDO_HOME && to <= 50 && ludoThreat(v, seat, destSq);
            st.mark(lx, lz, move, { r: 0.056, y: TOP_Y + 0.004, color: isSafeLand ? '#22c55e' : risky ? '#ff3b5c' : '#38f9d7', pulse: true });
          }
        }
        if (mine) { st.mark(x, z, move, { r: 0.082, y: TOP_Y + 0.002, color: '#ffd23f', pulse: true }); st.mark(x, z, move, { r: 0.048, y: TOP_Y + 0.003, color: '#ffffff', pulse: true }); }
      }));
      // Place 3D dice inside the ACTIVE PLAYER'S OWN CORNER YARD (never covering center Home!)
      // - While a token is STILL hopping step-by-step (walkSteps > 0), keep dice at the moving player's yard (if opponent)
      //   and delay transferring the dice to the next player's yard until the goti finishes its final step!
      // - On YOUR turn after rolling (ctx.mine && v.die != null): hide the dice & show crisp "MOVE X ↑" badge in your yard
      // - On OPPONENT'S turn (!ctx.mine): keep ONLY the 3D dice in opponent's yard clearly showing the rolled face!
      st.ludoDiceHandoff = null;
      const over = v.won >= 0 || v.ended;
      const activeSeat = (ctx.active && ctx.active.length) ? ctx.active[0] : (v.p ?? 0);
      const activeQ = ludoQuarter(v, activeSeat);
      const [ayx, ayy] = this.yards[activeQ];
      const yardCenter = cell(ayx + 2.5, ayy + 2.5, 15);
      st.dieHome = yardCenter;
      const rolling = !over && ctx.mine && v.die == null;
      const myMovePhase = !over && ctx.mine && v.die != null;
      const waitingWalk = !over && !myMovePhase && walkSteps > 0 && moverQ >= 0 && !reduced;
      if (waitingWalk) {
        clearTimeout(st.ludoMoveRevealTimer);
        st.ludoMoveRevealKey = '';
        // Token is walking step-by-step: keep opponent's dice in opponent's yard until the walk ends, then hand off to next player!
        if (moverSeat !== ctx.me) {
          const [myx, myy] = this.yards[moverQ];
          const [mx, mz] = cell(myx + 2.5, myy + 2.5, 15);
          st.put('die', () => dieMesh(LUDO_DIE), mx, TOP_Y + LUDO_DIE / 2, mz, { rot: DIE_TURN[v.shown || 1], noDrop: true });
        }
        if (st.ludoMoveBadge) st.ludoMoveBadge.visible = false;
        st.ludoDiceHandoff = {
          at: Date.now() + walkSteps * STEP_SECONDS * 1000 + 180,
          to: yardCenter,
          face: v.shown || 1,
          pick: rolling ? 0 : undefined,
          glow: rolling,
        };
      } else if (!over && !myMovePhase) {
        clearTimeout(st.ludoMoveRevealTimer);
        st.ludoMoveRevealKey = '';
        const [dx, dz] = yardCenter;
        const face = v.die || v.shown || 1;
        st.put('die', () => dieMesh(LUDO_DIE), dx, TOP_Y + LUDO_DIE / 2, dz, { rot: DIE_TURN[face], pick: rolling ? 0 : undefined, noDrop: true });
        const dice = st.live.find(p => p.kind === 'die' && !p.dying);
        if (dice) dice.obj.visible = true;
        if (rolling) st.mark(dx, dz, 0, { r: LUDO_DIE * 1.32, y: TOP_Y + 0.004, color: '#ffd23f', pulse: true });
        if (st.ludoMoveBadge) st.ludoMoveBadge.visible = false;
      } else if (myMovePhase && st.ludoMoveBadge) {
        const [mx, mz] = yardCenter;
        const key = `${activeSeat}|${v.rollId}|${v.die}`;
        if (st.ludoMoveRevealKey !== key) {
          clearTimeout(st.ludoMoveRevealTimer);
          st.ludoMoveRevealKey = key;
          st.put('die', () => dieMesh(LUDO_DIE), mx, TOP_Y + LUDO_DIE / 2, mz, { rot: DIE_TURN[v.die], noDrop: true });
          const dice = st.live.find(p => p.kind === 'die' && !p.dying);
          if (dice) dice.obj.visible = true;
          st.ludoMoveBadge.visible = false;
          st.ludoMoveRevealTimer = setTimeout(() => {
            if (st.ludoMoveRevealKey !== key) return;
            const current = st.live.find(p => p.kind === 'die' && !p.dying);
            if (current) current.obj.visible = false;
            st.paintMoveBadge(v.die, st.ludoTokenColors[activeQ] || '#1e88e5', true);
            st.ludoMoveBadge.position.set(mx, st.ludoMoveBadgeBase, mz);
            st.ludoMoveBadge.visible = true;
          }, 1000);
        }
      } else if (st.ludoMoveBadge) {
        clearTimeout(st.ludoMoveRevealTimer);
        st.ludoMoveRevealKey = '';
        st.ludoMoveBadge.visible = false;
      }
    },
    throwDie(st, value, hand, done, onRelease) { thrower(st, 'die', LUDO_DIE, 0, value, hand, done, onRelease, true); },
  },
  'snakes-and-ladders': {
    throwDie(st, value, hand, done, onRelease) { thrower(st, 'die', DIE_SIZE, 0, value, hand, done, onRelease); },
    span: 1.85,
    square(n) { // 1 at the near left, snaking up to 100 at the far left
      const k = n - 1, row = Math.floor(k / 10), col = row % 2 ? 9 - (k % 10) : k % 10;
      return cell(col, 9 - row, 10);
    },
    build(st) {
      const style = selectedGameCosmetic('snakes-and-ladders', 'board')?.style;
      const theme = style === 'night'
        ? { tints: ['#1e1b4b', '#312e81', '#1e293b', '#2e1065', '#172554'], num: '#e2e8f0', lad: '#facc15', frame: '#0f0d2b' }
        : style === 'sunset'
          ? { tints: ['#ffedd5', '#fed7aa', '#fecaca', '#fde68a', '#fbcfe8'], num: '#7c2d12', lad: '#9a3412', frame: '#7c2d12' }
          : style === 'candy'
            ? { tints: ['#fce7f3', '#e0f2fe', '#dcfce7', '#fef9c3', '#f3e8ff'], num: '#831843', lad: '#db2777', frame: '#831843' }
            : style === 'royal'
              ? { tints: ['#ecfdf5', '#fef3c7', '#d1fae5', '#fde68a', '#f0fdf4'], num: '#064e3b', lad: '#b45309', frame: '#064e3b' }
              : { tints: ['#f6e3b4', '#cfe6c4', '#f3c9b5', '#c6d9ee', '#ecd0e6'], num: '#4a3a28', lad: '#7a4f24', frame: '#6b4a2b' };
      const toPx = (n, w) => { const k = n - 1, row = Math.floor(k / 10), col = row % 2 ? 9 - (k % 10) : k % 10; return [(col + 0.5) * w / 10, (9 - row + 0.5) * w / 10]; };
      st.add(plate(SIZE, SIZE, (g, w) => {
        const u = w / 10;
        const tints = theme.tints;
        for (let n = 1; n <= 100; n++) {
          const [x, y] = toPx(n, w);
          g.fillStyle = tints[(n * 7 + Math.floor((n - 1) / 10)) % tints.length]; g.fillRect(x - u / 2, y - u / 2, u, u);
          g.fillStyle = theme.num; g.font = `800 ${u * 0.27}px system-ui, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'top';
          g.fillText(String(n), x - u * 0.45, y - u * 0.45);
        }
        Object.entries(LADDERS).forEach(([a, b]) => {
          const [x1, y1] = toPx(Number(a), w), [x2, y2] = toPx(b, w);
          const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), nx = (-dy / len) * u * 0.13, ny = (dx / len) * u * 0.13;
          g.strokeStyle = theme.lad; g.lineWidth = u * 0.07; g.lineCap = 'round';
          g.beginPath(); g.moveTo(x1 + nx, y1 + ny); g.lineTo(x2 + nx, y2 + ny); g.moveTo(x1 - nx, y1 - ny); g.lineTo(x2 - nx, y2 - ny); g.stroke();
          g.lineWidth = u * 0.05;
          for (let t = 0.08; t < 1; t += u * 0.42 / len) { const px = x1 + dx * t, py = y1 + dy * t; g.beginPath(); g.moveTo(px + nx, py + ny); g.lineTo(px - nx, py - ny); g.stroke(); }
        });
        Object.entries(SNAKES).forEach(([a, b], i) => {
          const [x1, y1] = toPx(Number(a), w), [x2, y2] = toPx(b, w);
          const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
          const color = ['#2e8b57', '#c0392b', '#6a3fb5', '#d17a10'][i % 4];
          g.strokeStyle = color; g.lineCap = 'round'; g.lineWidth = u * 0.17;
          g.beginPath(); g.moveTo(x1, y1);
          const waves = Math.max(2, Math.round(len / (u * 1.1)));
          for (let k = 1; k <= waves; k++) {
            const t0 = (k - 0.5) / waves, t1 = k / waves, off = (k % 2 ? 1 : -1) * u * 0.42;
            g.quadraticCurveTo(x1 + dx * t0 + nx * off, y1 + dy * t0 + ny * off, x1 + dx * t1, y1 + dy * t1);
          }
          g.stroke();
          g.fillStyle = color; g.beginPath(); g.arc(x1, y1, u * 0.19, 0, TAU); g.fill();
          g.fillStyle = '#fff'; [-1, 1].forEach((s) => { g.beginPath(); g.arc(x1 + nx * s * u * 0.08, y1 + ny * s * u * 0.08, u * 0.05, 0, TAU); g.fill(); });
        });
      }, { color: theme.frame }));
    },
    /** A bite: red sparks and a ring at the snake's head. A climb: gold sparks at the ladder's top. */
    effect(st, name, sq) {
      if (!Number.isInteger(sq) || sq < 1 || sq > 100) return;
      const [x, z] = this.square(sq);
      if (name === 'bite') { st.burst(x, TOP_Y + 0.06, z, '#ff3b3b', 22, 0.5); st.ripple(x, z, '#ff6b6b'); }
      if (name === 'climb') st.burst(x, TOP_Y + 0.08, z, '#ffd23f', 26, 0.6);
    },
    /**
     * The way a token goes along a ladder (straight up its rails) or down a snake (along its curves, the
     * same curve as painted on the board), as points on the board, from the start square to the end one.
     */
    slidePath(from, to, snake) {
      const [x1, z1] = this.square(from), [x2, z2] = this.square(to);
      const pts = [];
      if (!snake) { for (let t = 0.2; t < 1; t += 0.2) pts.push([x1 + (x2 - x1) * t, z1 + (z2 - z1) * t]); return pts; }
      const u = SIZE / 10, dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
      const waves = Math.max(2, Math.round(len / (u * 1.1)));
      let px = x1, pz = z1;
      for (let k = 1; k <= waves; k++) {
        const t0 = (k - 0.5) / waves, t1 = k / waves, off = (k % 2 ? 1 : -1) * u * 0.42;
        const cx = x1 + dx * t0 + nx * off, cz = z1 + dz * t0 + nz * off, ex = x1 + dx * t1, ez = z1 + dz * t1;
        for (const t of [0.34, 0.67, 1]) {
          if (k === waves && t === 1) break;
          const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
          pts.push([a * px + b * cx + c * ex, a * pz + b * cz + c * ez]);
        }
        px = ex; pz = ez;
      }
      return pts;
    },
    draw(st, v, ctx) {
      st.finishThrow?.();
      const before = st.snakesWas || v.at;
      st.snakesWas = v.at;
      // the app: the die is thrown below the squares, so it never hides a number
      if (APP_HAPTICS) st.dieHome = [0, SIZE / 2 + 0.17];
      v.at.forEach((n, seat) => {
        let x, z;
        if (n === 0 && APP_HAPTICS) { [x, z] = this.square(1); x += (seat - (v.n - 1) / 2) * 0.042; z += 0.035; }   // waiting on square 1, in view
        else if (n === 0) { [x, z] = this.square(1); x -= 0.14 + seat * 0.02; z += 0.11 - seat * 0.045; }
        else { [x, z] = this.square(n); x += (seat - (v.n - 1) / 2) * 0.042; z += seat % 2 ? 0.02 : -0.02; }
        const was = before[seat] ?? n;
        let route;
        if (n > was && n - was <= 6 && was > 0) {
          // a normal roll walks square by square
          route = [];
          for (let k = was + 1; k < n; k++) route.push(this.square(k));
          route.push([x, z]);
        } else if (APP_HAPTICS && n !== was && was >= 0) {
          // a ladder or a snake (the app): walk to its foot or head, then climb its rails or slide down its body
          const foot = Object.keys(LADDERS).map(Number).find(a => LADDERS[a] === n && a > was && a - was <= 6);
          const head = Object.keys(SNAKES).map(Number).find(a => SNAKES[a] === n && a > was && a - was <= 6);
          const via = foot ?? head;
          if (via != null) {
            route = [];
            for (let k = Math.max(1, was + 1); k <= via; k++) route.push(this.square(k));
            const glideFrom = route.length - 1;
            route.push(...this.slidePath(via, n, head != null));
            route.push([x, z]);
            st.put(`s${seat}`, () => pawnShape(PLAYER_COLORS[seat], 0.78), x, TOP_Y, z, { hop: 0.14, route, glideFrom });
            return;
          }
        }
        st.put(`s${seat}`, () => pawnShape(PLAYER_COLORS[seat], 0.78), x, TOP_Y, z, { hop: 0.14, route });
      });
      const [dx, dz] = st.dieAt || st.dieHome || [0, 0];
      st.put('die', () => dieMesh(DIE_SIZE), dx, TOP_Y + DIE_SIZE / 2, dz, { rot: DIE_TURN[v.shown || 1], pick: ctx.mine ? 0 : undefined, noDrop: true });
      if (ctx.mine) st.mark(dx, dz, 0, { r: 0.14, y: TOP_Y + 0.002, pulse: true });
    },
  },
  'memory-match': {
    half: [0.87, 0.63],
    span: 1.8,
    build(st) {
      const style = selectedGameCosmetic('memory-match', 'board')?.style;
      const pal = style === 'ocean' ? ['#0c4a6e', '#082f49', '#0284c7']
        : style === 'emerald' ? ['#065f46', '#022c22', '#059669']
        : style === 'gold' ? ['#78350f', '#451a03', '#b45309']
        : ['#2d1f4d', '#1e1436', '#6a1b9a'];
      this.back = null;
      this.backCol = pal[2];
      st.add(plate(SIZE, SIZE * 0.72, (g, w, h) => { g.fillStyle = pal[0]; g.fillRect(0, 0, w, h); }, { color: pal[1] }));
    },
    tileMat(face) {
      this.faces = this.faces || new Map();
      if (!this.faces.has(face)) {
        this.faces.set(face, new THREE.MeshStandardMaterial({ roughness: 0.5, envMapIntensity: 0.3, map: canvasTexture(128, 128, (g) => {
          g.fillStyle = '#fbf6e9'; g.fillRect(0, 0, 128, 128);
          g.font = '82px system-ui, "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(face, 64, 72);
        }) }));
      }
      return this.faces.get(face);
    },
    backMat() {
      const col = this.backCol || '#6a1b9a';
      if (!this.back) this.back = new THREE.MeshStandardMaterial({ roughness: 0.5, envMapIntensity: 0.3, map: canvasTexture(128, 128, (g) => { g.fillStyle = col; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fef3c7'; g.lineWidth = 6; g.strokeRect(14, 14, 100, 100); g.fillStyle = '#fef3c7'; g.font = '800 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 68); }) });
      return this.back;
    },
    draw(st, v, ctx) {
      const shown = new Set([...v.up, ...v.miss]);
      const W = SIZE * 0.94, D = SIZE * 0.68, cols = 6, rows = 4;
      v.owner.forEach((owner, t) => {
        if (owner >= 0) return;
        const c = t % cols, r = Math.floor(t / cols);
        const x = ((c + 0.5) / cols - 0.5) * W, z = ((r + 0.5) / rows - 0.5) * D;
        const up = shown.has(t);
        const move = ctx.legal.findIndex(m => m.t === t);
        st.put(`tile${t}`, () => { const e = mat('#ded7c6', 0.7); const m = new THREE.Mesh(box(W / cols - 0.02, 0.02, D / rows - 0.02), [e, e, this.backMat(), this.backMat(), e, e]); m.castShadow = true; return m; },
          x, TOP_Y + 0.012, z, {
            rot: [up ? Math.PI : 0, 0, 0], hop: 0.08, pick: move >= 0 ? move : undefined,
            // the face is painted on the underside, and only when somebody may see it
            update: (m) => { m.material[3] = v.faces[t] ? this.tileMat(v.faces[t]) : this.backMat(); },
          });
      });
    },
  },
  pig: { span: 1.4, tray: true, dice: (v) => (v.style === 'two' ? [{ v: v.shown }, { v: v.shown2 || 1 }] : [{ v: v.shown }]), throwDie(st, value, hand, done, onRelease) { thrower(st, 'dice0', 0.2, 0, value, hand, done, onRelease); } },
  yacht: { span: 1.5, tray: true, dice: (v) => v.dice.map((n, i) => ({ v: n, spin: v.spins[i], keep: v.keep[i] })) },
  'crazy-eights': {
    span: 1.7,
    felt: true,
    draw(st, v, ctx, seatOf) {
      const stateKey = `${v.top}:${v.stock}:${v.by}:${v.counts.join(',')}`;
      if (st._ceKey !== stateKey) { st._ceKey = stateKey; st._ceSeq = (st._ceSeq || 0) + 1; }
      const fromSpot = v.by != null ? spotFor(v.by, ctx, v.counts.length, 0.6, seatOf) || undefined : undefined;
      st.put(`card:${v.top}:${st._ceSeq}`, () => cardMesh(v.top, 0.24), 0.17, TOP_Y + 0.004, 0, { from: fromSpot, hop: 0.34, rot: [0, ((st._ceSeq || 0) % 5) * 0.06 - 0.12, 0] });
      if (st._cePrevStock != null && v.stock < st._cePrevStock && fromSpot) {
        st.put(`cedraw:${st._ceSeq}`, () => cardMesh('back', 0.22), fromSpot[0], TOP_Y + 0.012, fromSpot[1], { from: [-0.17, 0], hop: 0.28, rot: [Math.PI, 0, 0] });
      }
      st._cePrevStock = v.stock;
      for (let i = 0; i < Math.min(6, Math.ceil(v.stock / 8)); i++) st.put(`stock${i}`, () => cardMesh('back', 0.24), -0.17, TOP_Y + 0.004 + i * 0.007, -0.002 * i, { rot: [Math.PI, 0, 0], noDrop: true });
      const draw = ctx.legal.findIndex(m => m.draw);
      if (draw >= 0) {
        st.area(-0.17, 0, 0.26, 0.36, draw, { show: true });
        st.put('drawlbl', () => textSprite('DRAW', { size: 0.065, color: '#ffe08a' }), -0.17, TOP_Y + 0.14, 0.22, { noDrop: true });
      }
      st.put(`suit:${v.suit}`, () => textSprite(SUIT_ICON[v.suit], { size: 0.14, color: v.suit === 'H' || v.suit === 'D' ? '#ff7b72' : '#fff' }), 0.17, TOP_Y + 0.25, -0.26, { noDrop: true });
      if (v.owe > 0) st.put(`owe:${v.owe}`, () => textSprite(`+${v.owe}`, { size: 0.12, color: '#ff6b5b' }), 0.17, TOP_Y + 0.34, 0.02, { noDrop: true });
      opponents(st, v.counts, ctx, seatOf);
    },
  },
  'color-clash': {
    span: 1.7,
    felt: true,
    face(code) {
      this.faces = this.faces || new Map();
      if (!this.faces.has(code)) {
        const COL = { R: '#d32f2f', G: '#2e9e4f', B: '#1e6fd0', Y: '#f2b705' };
        const LBL = { S: '⊘', T: '⇄', D: '+2', W: '★', W4: '+4' };
        const v = code[0] === 'W' ? code : code.slice(1);
        this.faces.set(code, new THREE.MeshStandardMaterial({ roughness: 0.5, envMapIntensity: 0.3, map: canvasTexture(192, 270, (g, w, h) => {
          g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, w, h);
          if (code[0] === 'W') { ['#d32f2f', '#2e9e4f', '#1e6fd0', '#f2b705'].forEach((c, i) => { g.fillStyle = c; g.fillRect(12 + (i % 2) * 84, 12 + Math.floor(i / 2) * 123, 84, 123); }); }
          else { g.fillStyle = COL[code[0]]; g.fillRect(12, 12, w - 24, h - 24); }
          g.fillStyle = '#fff'; g.beginPath(); g.ellipse(w / 2, h / 2, 62, 92, -0.5, 0, Math.PI * 2); g.fill();
          g.fillStyle = code[0] === 'W' ? '#222' : COL[code[0]]; g.font = '900 78px system-ui, "Segoe UI Symbol", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(LBL[v] ?? v, w / 2, h / 2 + 4);
        }) }));
      }
      return this.faces.get(code);
    },
    draw(st, v, ctx, seatOf) {
      const edge = mat('#ded7c6', 0.7);
      const card = (code) => { const m = new THREE.Mesh(box(0.27, 0.006, 0.378), [edge, edge, this.face(code), cardFace('back'), edge, edge]); m.castShadow = true; return m; };
      const stateKey = `${v.top}:${v.stock}:${v.by}:${v.counts.join(',')}`;
      if (st._ccKey !== stateKey) { st._ccKey = stateKey; st._ccSeq = (st._ccSeq || 0) + 1; }
      const fromSpot = v.by != null ? spotFor(v.by, ctx, v.counts.length, 0.6, seatOf) || undefined : undefined;
      st.put(`rp:${v.top}:${st._ccSeq}`, () => card(v.top), 0.17, TOP_Y + 0.004, 0, { from: fromSpot, hop: 0.34, rot: [0, (v.top.charCodeAt(1) || 3) * 0.07 - 0.2, 0] });
      if (st._ccPrevStock != null && v.stock < st._ccPrevStock && fromSpot) {
        st.put(`ccdraw:${st._ccSeq}`, () => cardMesh('back', 0.22), fromSpot[0], TOP_Y + 0.012, fromSpot[1], { from: [-0.17, 0], hop: 0.28, rot: [Math.PI, 0, 0] });
      }
      st._ccPrevStock = v.stock;
      for (let i = 0; i < Math.min(6, Math.ceil(v.stock / 12)); i++) st.put(`stock${i}`, () => cardMesh('back', 0.24), -0.17, TOP_Y + 0.004 + i * 0.007, -0.002 * i, { rot: [Math.PI, 0, 0], noDrop: true });
      const draw = ctx.legal.findIndex(m => m.draw);
      if (draw >= 0) {
        st.area(-0.17, 0, 0.26, 0.36, draw, { show: true });
        st.put('drawlbl', () => textSprite('DRAW', { size: 0.065, color: '#ffe08a' }), -0.17, TOP_Y + 0.14, 0.22, { noDrop: true });
      }
      const COLHEX = { R: '#ff6b5b', G: '#5be37d', B: '#59a8ff', Y: '#ffd23f' };
      st.mark(0.17, 0, { none: 1 }, { r: 0.23, color: COLHEX[v.colour] || '#ffd27a', y: TOP_Y + 0.002 });
      st.put(`colour:${v.colour}:${v.dir}`, () => textSprite(v.dir > 0 ? '⟳' : '⟲', { size: 0.14, color: COLHEX[v.colour] }), 0.17, TOP_Y + 0.25, -0.26, { noDrop: true });
      if (v.owe > 0) st.put(`owe:${v.owe}`, () => textSprite(`+${v.owe}`, { size: 0.12, color: '#ff6b5b' }), 0.17, TOP_Y + 0.34, 0.02, { noDrop: true });
      opponents(st, v.counts, ctx, seatOf);
    },
  },
  dominoes: {
    span: 1.75,
    felt: true,
    tileFace(a, b, styleKey) {
      this._faces = this._faces || new Map();
      const key = `${a}-${b}|${styleKey}`;
      if (this._faces.has(key)) return this._faces.get(key);
      const THEMES = {
        classic:  { bg: '#fdf6e3', bg2: '#f3e5c3', rim: '#c9972c', bar: '#b8860b', pin: '#ffd23f', pips: ['#94a3b8', '#dc2626', '#15803d', '#1d4ed8', '#d97706', '#7c3aed', '#111827'] },
        obsidian: { bg: '#181c28', bg2: '#0b0e16', rim: '#f59e0b', bar: '#fbbf24', pin: '#fef08a', pips: ['#64748b', '#fde047', '#facc15', '#fbbf24', '#f59e0b', '#fcd34d', '#fef08a'] },
        jade:     { bg: '#0f5c3a', bg2: '#0a3d26', rim: '#fcd34d', bar: '#f59e0b', pin: '#fef3c7', pips: ['#a7f3d0', '#fef08a', '#ffffff', '#fde68a', '#fffbeb', '#fcd34d', '#ffffff'] },
        marble:   { bg: '#fdf2f8', bg2: '#f5d0e6', rim: '#be185d', bar: '#9f1239', pin: '#fbbf24', pips: ['#9d174d', '#be123c', '#881337', '#b45309', '#9f1239', '#701a75', '#4c0519'] },
      };
      const th = THEMES[styleKey] || THEMES.classic;
      const PIP_POS = {
        0: [],
        1: [[0.5, 0.5]],
        2: [[0.25, 0.25], [0.75, 0.75]],
        3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
        4: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]],
        5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
        6: [[0.25, 0.22], [0.75, 0.22], [0.25, 0.5], [0.75, 0.5], [0.25, 0.78], [0.75, 0.78]],
      };
      const m = new THREE.MeshStandardMaterial({
        roughness: styleKey === 'obsidian' ? 0.22 : 0.30,
        metalness: styleKey === 'obsidian' ? 0.25 : 0.10,
        envMapIntensity: 0.65,
        map: canvasTexture(128, 256, (g, w, h) => {
          const gr = g.createLinearGradient(0, 0, w, h);
          gr.addColorStop(0, th.bg); gr.addColorStop(1, th.bg2);
          g.fillStyle = gr; g.fillRect(0, 0, w, h);
          // Metallic gold bevel frame
          g.strokeStyle = th.rim; g.lineWidth = 8;
          g.strokeRect(5, 5, w - 10, h - 10);
          // Center brass divider bar & spinner rivet
          g.fillStyle = th.bar; g.fillRect(14, h / 2 - 4, w - 28, 8);
          g.beginPath(); g.arc(w / 2, h / 2, 7, 0, TAU); g.fillStyle = th.pin; g.fill();
          // Draw crisp recessed pips on top half (a) & bottom half (b)
          const paintHalf = (val, y0) => {
            const col = th.pips[val] || th.pips[6];
            for (const [px, py] of (PIP_POS[val] || [])) {
              const cx = 18 + px * (w - 36);
              const cy = y0 + 16 + py * (h / 2 - 32);
              g.beginPath(); g.arc(cx, cy, 11.5, 0, TAU);
              g.fillStyle = 'rgba(0,0,0,.22)'; g.fill();
              g.beginPath(); g.arc(cx, cy - 1, 10.5, 0, TAU);
              g.fillStyle = col; g.fill();
              g.beginPath(); g.arc(cx - 3, cy - 4, 2.8, 0, TAU);
              g.fillStyle = 'rgba(255,255,255,.45)'; g.fill();
            }
          };
          paintHalf(a, 0);
          paintHalf(b, h / 2);
        }),
      });
      this._faces.set(key, m);
      return m;
    },
    tileBack(styleKey) {
      this._backs = this._backs || new Map();
      if (this._backs.has(styleKey)) return this._backs.get(styleKey);
      const col = styleKey === 'obsidian' ? '#111827' : styleKey === 'jade' ? '#0b462c' : styleKey === 'marble' ? '#831843' : '#f2e3bf';
      const rim = styleKey === 'marble' ? '#fbcfe8' : '#d4a017';
      const m = new THREE.MeshStandardMaterial({
        roughness: 0.32, metalness: 0.2,
        map: canvasTexture(96, 192, (g, w, h) => {
          g.fillStyle = col; g.fillRect(0, 0, w, h);
          g.strokeStyle = rim; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16);
          g.strokeStyle = rim; g.lineWidth = 3;
          g.beginPath(); g.arc(w / 2, h / 2, 18, 0, TAU); g.stroke();
        }),
      });
      this._backs.set(styleKey, m);
      return m;
    },
    tileMesh(a, b, styleKey, faceDown = false) {
      const sideCol = styleKey === 'obsidian' ? '#272c3d' : styleKey === 'jade' ? '#0e5235' : styleKey === 'marble' ? '#e7c6d8' : '#e8d7b2';
      const edge = mat(sideCol, 0.35, 0.12);
      const topMat = faceDown ? this.tileBack(styleKey) : this.tileFace(a, b, styleKey);
      const m = new THREE.Mesh(box(0.088, 0.022, 0.172), [edge, edge, topMat, this.tileBack(styleKey), edge, edge]);
      m.castShadow = true; m.receiveShadow = true;
      return m;
    },
    draw(st, v, ctx, seatOf) {
      const styleKey = selectedGameCosmetic('dominoes', 'tiles')?.style || 'classic';
      const chain = v.chain || [];
      const fromSpot = v.lastPlay?.seat != null ? (spotFor(v.lastPlay.seat, ctx, v.n, 0.62, seatOf) || undefined) : undefined;

      // Smart automatic snake layout so all placed 3D dominoes fit cleanly & read crisply!
      const MAX_ROW = 6;
      const STEP_X = 0.178, STEP_Z = 0.255;
      const placed = [];
      if (chain.length) {
        const total = chain.length;
        const rows = Math.ceil(total / MAX_ROW);
        const startZ = -((rows - 1) * STEP_Z) / 2;
        for (let idx = 0; idx < total; idx++) {
          const t = chain[idx];
          const row = Math.floor(idx / MAX_ROW);
          const inRow = idx % MAX_ROW;
          const rowLen = Math.min(MAX_ROW, total - row * MAX_ROW);
          const ltr = row % 2 === 0;
          const colIdx = ltr ? inRow : (rowLen - 1 - inRow);
          const x = (colIdx - (rowLen - 1) / 2) * STEP_X;
          const z = startZ + row * STEP_Z;
          const isDbl = t.a === t.b;
          // Standard horizontal orientation along row (a on left if LTR, a on right if RTL); doubles stand crosswise!
          const rotY = isDbl ? 0 : (ltr ? Math.PI / 2 : -Math.PI / 2);
          placed.push({ t, x, z, rotY, isDbl, idx });
        }
        // Center & fit scale gracefully when chain gets long
        placed.forEach((p) => {
          const isNew = v.lastPlay?.kind === 'place' && v.lastPlay.tile === p.t.id;
          st.put(
            `dom:${p.t.id}:${styleKey}`,
            () => this.tileMesh(p.t.a, p.t.b, styleKey, false),
            p.x, TOP_Y + 0.012, p.z,
            { from: isNew ? fromSpot : undefined, hop: isNew ? 0.24 : 0, rot: [0, p.rotY, 0], noDrop: !isNew }
          );
        });

        // Glowing Open-End indicators on Left & Right ends of the chain!
        const firstP = placed[0], lastP = placed[placed.length - 1];
        const leftEndMove = ctx.legal.findIndex(m => m.side === 'L');
        const rightEndMove = ctx.legal.findIndex(m => m.side === 'R');
        if (leftEndMove >= 0) {
          st.mark(firstP.x - 0.14, firstP.z, { none: 1 }, { r: 0.085, color: '#ffd23f', y: TOP_Y + 0.004 });
        }
        if (rightEndMove >= 0) {
          st.mark(lastP.x + 0.14, lastP.z, { none: 1 }, { r: 0.085, color: '#38f9d7', y: TOP_Y + 0.004 });
        }
        st.put(`endL:${v.leftEnd}`, () => textSprite(`${v.leftEnd}`, { size: 0.085, color: '#fde047' }), firstP.x - 0.15, TOP_Y + 0.11, firstP.z, { noDrop: true });
        if (placed.length > 1 || v.leftEnd !== v.rightEnd) {
          st.put(`endR:${v.rightEnd}`, () => textSprite(`${v.rightEnd}`, { size: 0.085, color: '#38f9d7' }), lastP.x + 0.15, TOP_Y + 0.11, lastP.z, { noDrop: true });
        }
      } else {
        // Empty table: glowing golden center mat invites first domino!
        st.mark(0, 0, { none: 1 }, { r: 0.14, color: '#ffd23f', y: TOP_Y + 0.004 });
        st.put('domStart', () => textSprite('✨ PLAY FIRST TILE', { size: 0.072, color: '#fde68a' }), 0, TOP_Y + 0.11, 0, { noDrop: true });
      }

      // 3D Boneyard Stack (clickable right on the 3D table when draw is legal!)
      if (v.boneyard > 0 && v.style !== 'block') {
        const bx = -0.66, bz = -0.52;
        const stacks = Math.min(5, Math.ceil(v.boneyard / 3));
        for (let k = 0; k < stacks; k++) {
          st.put(`bone:${k}:${styleKey}`, () => this.tileMesh(0, 0, styleKey, true), bx + (k % 2) * 0.008, TOP_Y + 0.012 + k * 0.023, bz - k * 0.004, { rot: [0, 0.25 + k * 0.06, 0], noDrop: true });
        }
        const drawIdx = ctx.legal.findIndex(m => m.draw);
        if (drawIdx >= 0) {
          st.area(bx, bz, 0.24, 0.26, drawIdx, { show: true });
          st.put('boneDraw', () => textSprite(`DRAW (${v.boneyard})`, { size: 0.068, color: '#fde047' }), bx, TOP_Y + 0.18, bz + 0.14, { noDrop: true });
        } else {
          st.put(`boneCnt:${v.boneyard}`, () => textSprite(`${v.boneyard}`, { size: 0.060, color: '#cbd5e1' }), bx, TOP_Y + 0.15, bz, { noDrop: true });
        }
      }

      // Floating All-Fives Bonus Celebration Sprite!
      if (v.lastBonus && v.lastBonus.seq === v.seq) {
        st.put(`fives:${v.seq}`, () => textSprite(`+${v.lastBonus.pts} FIVES!`, { size: 0.11, color: '#ffd23f' }), 0, TOP_Y + 0.26, -0.38, { noDrop: true });
      }

      // 3D Opponent Standing Facedown Tile Racks around the table
      (v.counts || []).forEach((cnt, seat) => {
        if (seat === ctx.me || cnt <= 0) return;
        const sp = spotFor(seat, ctx, v.n, 0.72, seatOf);
        if (!sp) return;
        const showN = Math.min(7, cnt);
        const ang = Math.atan2(sp[0], sp[1]);
        const perpX = Math.cos(ang), perpZ = -Math.sin(ang);
        for (let k = 0; k < showN; k++) {
          const off = (k - (showN - 1) / 2) * 0.095;
          st.put(
            `opp:${seat}:${k}:${styleKey}`,
            () => this.tileMesh(0, 0, styleKey, true),
            sp[0] + perpX * off, TOP_Y + 0.086, sp[1] + perpZ * off,
            { rot: [Math.PI / 2, ang, 0], noDrop: true }
          );
        }
      });
    },
  },
  'call-break': {
    span: 1.7,
    felt: true,
    draw(st, v, ctx, seatOf) {
      const n = v.counts.length;
      const cards = v.trick.length ? v.trick : v.lastTrick?.cards || [];
      // a trick just won (the app): it stays a moment where it was played, then slides to the winner
      let sweep = false;
      if (APP_HAPTICS && !v.trick.length && v.lastTrick && !reduced) {
        const key = v.lastTrick.cards.map(t => t.c).join();
        if (st.trickKey !== key) { st.trickKey = key; st.sweepAt = performance.now() + 1100; setTimeout(() => st.redraw?.(), 1150); }
        sweep = performance.now() >= st.sweepAt;
      }
      cards.forEach(({ seat, c }, i) => {
        const at = sweep ? spotFor(v.lastTrick.w, ctx, n, 0.5, seatOf) : spotFor(seat, ctx, n, 0.22, seatOf);
        if (!at) return;
        const [x, z] = at;
        st.put(`card:${c}`, () => cardMesh(c, 0.22), x + (sweep ? i * 0.012 : 0), TOP_Y + 0.004 + (sweep ? i * 0.003 : 0), z, { rot: sweep ? [Math.PI, 0.2 * i, 0] : [0, (x - z) * 0.3, 0], hop: sweep ? 0.12 : 0.30, from: sweep ? undefined : spotFor(seat, ctx, n, 0.62, seatOf) || undefined });
      });
      opponents(st, v.counts, ctx, seatOf);
      // the app: each player's tricks won against their call, by their place at the table
      if (APP_HAPTICS && v.phase === 'play') {
        for (let seat = 0; seat < n; seat++) {
          if (v.bids[seat] == null) continue;
          const at = spotFor(seat, ctx, n, seat === ctx.me ? 0.5 : 0.4, seatOf);
          if (!at) continue;
          const made = v.won[seat] >= v.bids[seat];
          const text = `${v.won[seat]}/${v.bids[seat]}`;
          st.put(`bw${seat}:${text}`, () => textSprite(text, { size: 0.075, color: made ? '#7dffb0' : '#ffe08a' }), at[0], TOP_Y + 0.06, at[1], { noDrop: true });
        }
      }
    },
  },
  carrom: {
    half: [0.95, 0.95],
    span: 1.95,
    faces: true,
    build(st) {
      const S = SIZE / 2;
      const cb = CARROM_BOARD_STYLES[selectedGameCosmetic('carrom', 'board')?.style] || CARROM_BOARD_STYLES.classic;
      // a real carrom board: polished ply, double baselines with red end circles, arrows from corners, centre star & pockets
      st.add(plate(SIZE + 0.14, SIZE + 0.14, (g, w) => {
        const f = w / (SIZE + 0.14);
        const m = 0.07 * f, inner = SIZE * f, U = inner / 2;
        const P = (v) => m + (v + 1) * U;
        // frame (seen under the rails at the corners) and the playing surface with its grain
        g.fillStyle = cb.rail; g.fillRect(0, 0, w, w);
        const ply = g.createLinearGradient(m, m, m + inner, m + inner);
        ply.addColorStop(0, cb.ply0); ply.addColorStop(0.5, cb.ply1); ply.addColorStop(1, cb.ply2);
        g.fillStyle = ply; g.fillRect(m, m, inner, inner);
        let seed = 11;
        const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        for (let i = 0; i < 90; i++) {
          const y = m + rnd() * inner;
          g.strokeStyle = `rgba(150, 100, 40, ${0.03 + rnd() * 0.05})`; g.lineWidth = 1 + rnd() * 2.5;
          g.beginPath(); g.moveTo(m, y);
          for (let x = 0; x <= inner; x += 40) g.lineTo(m + x, y + Math.sin((x + i * 37) / 90) * 4);
          g.stroke();
        }
        // a soft sheen across the middle, like a freshly powdered board
        const sheen = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, U * 1.1);
        sheen.addColorStop(0, 'rgba(255, 250, 235, .28)'); sheen.addColorStop(1, 'rgba(255, 250, 235, 0)');
        g.fillStyle = sheen; g.fillRect(m, m, inner, inner);
        const ink = cb.ink, red = cb.red;
        // pockets: a dark rim, then the hole fading into the net
        POCKETS.forEach(([x, y]) => {
          const cx = P(x), cy = P(y), r = POCKET_R * U;
          g.fillStyle = cb.holeRim; g.beginPath(); g.arc(cx, cy, r * 1.12, 0, TAU); g.fill();
          const hole = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
          hole.addColorStop(0, '#000'); hole.addColorStop(0.75, '#120a05'); hole.addColorStop(1, '#2a1a0d');
          g.fillStyle = hole; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
        });
        // four baselines: two lines with a red circle at each end
        const half = 0.62, gap = STRIKER_R * 0.95, endR = STRIKER_R * 1.05;
        g.lineCap = 'round';
        [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([ax, ay]) => {
          const along = (t, off) => (ax === 0 ? [P(t), P(ay * CARROM_BASE + off)] : [P(ax * CARROM_BASE + off), P(t)]);
          g.strokeStyle = ink; g.lineWidth = 6;
          [-gap, gap].forEach((off) => { const [x1, y1] = along(-half, off), [x2, y2] = along(half, off); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); });
          [-half, half].forEach((t) => {
            const [cx, cy] = along(t, 0);
            g.fillStyle = red; g.beginPath(); g.arc(cx, cy, endR * U, 0, TAU); g.fill();
            g.lineWidth = 5; g.strokeStyle = ink; g.stroke();
            g.fillStyle = cb.ply0; g.beginPath(); g.arc(cx, cy, endR * U * 0.45, 0, TAU); g.fill();
          });
        });
        // arrows from each corner towards the middle, with the little arc where they stop
        POCKETS.forEach(([x, y]) => {
          const dx = -Math.sign(x), dy = -Math.sign(y);
          const s0 = 0.16, s1 = 0.62;
          const x1 = P(x + dx * s0), y1 = P(y + dy * s0), x2 = P(x + dx * s1), y2 = P(y + dy * s1);
          g.strokeStyle = ink; g.lineWidth = 6;
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
          const a = Math.atan2(y2 - y1, x2 - x1), hl = 0.06 * U;
          g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - Math.cos(a - 0.5) * hl, y2 - Math.sin(a - 0.5) * hl); g.moveTo(x2, y2); g.lineTo(x2 - Math.cos(a + 0.5) * hl, y2 - Math.sin(a + 0.5) * hl); g.stroke();
          g.beginPath(); g.arc(x2 + Math.cos(a) * 0.02 * U, y2 + Math.sin(a) * 0.02 * U, 0.09 * U, a + Math.PI * 0.55, a + Math.PI * 1.45, true); g.stroke();
        });
        // the centre: two rings, a red circle and an eight-pointed star
        const C = P(0);
        g.strokeStyle = ink; g.lineWidth = 6;
        g.beginPath(); g.arc(C, C, 0.32 * U, 0, TAU); g.stroke();
        g.beginPath(); g.arc(C, C, 0.29 * U, 0, TAU); g.stroke();
        g.fillStyle = 'rgba(179, 38, 30, .9)';
        g.beginPath();
        for (let i = 0; i < 16; i++) { const r = (i % 2 ? 0.07 : 0.2) * U, t = (i / 16) * TAU - Math.PI / 2; g.lineTo(C + Math.cos(t) * r, C + Math.sin(t) * r); }
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = red; g.beginPath(); g.arc(C, C, 0.075 * U, 0, TAU); g.fill(); g.stroke();
      }, { color: '#2a1a0c', roughness: 0.38, res: 2048 }));
      // the raised wooden rail round the edge
      const railW = 0.07, railH = 0.035, len = SIZE + 0.14, wood = mat('#3b2010', 0.32, 0.05);
      [[0, -(S + railW / 2), len, railW], [0, S + railW / 2, len, railW], [-(S + railW / 2), 0, railW, SIZE], [S + railW / 2, 0, railW, SIZE]].forEach(([x, z, sx, sz]) => {
        const rail = mesh(box(sx, railH, sz), wood, x, TOP_Y + railH / 2, z);
        rail.castShadow = true; rail.receiveShadow = true;
        st.add(rail);
      });
      st.scale = S;
      // the aim: a thin light line with a faint dark edge (so it still shows on the pale board and on the
      // coins), and a faint ring where the striker will be at the end of it
      st.aimLine = mesh(box(1, 0.003, 0.011), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthTest: false }));
      st.aimLine.renderOrder = 6;
      const edge = mesh(box(1, 0.002, 0.02), new THREE.MeshBasicMaterial({ color: '#1d1030', transparent: true, opacity: 0.3, depthTest: false }));
      edge.position.y = -0.001;
      edge.renderOrder = 5;
      st.aimLine.add(edge);
      st.aimLine.visible = false;
      st.add(st.aimLine);
      st.aimRebound = mesh(box(1, 0.003, 0.009), new THREE.MeshBasicMaterial({ color: '#38f9d7', transparent: true, opacity: 0.72, depthTest: false }));
      st.aimRebound.renderOrder = 6;
      st.aimRebound.visible = false;
      st.add(st.aimRebound);
      st.aimEnd = mesh(cyl(STRIKER_R * S, STRIKER_R * S, 0.003), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, depthTest: false }));
      st.aimEnd.renderOrder = 6;
      st.aimEnd.visible = false;
      st.add(st.aimEnd);
      // where the first coin hit will go: a second, fainter line from that coin
      st.aimCoin = mesh(box(1, 0.003, 0.009), new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.75, depthTest: false }));
      st.aimCoin.renderOrder = 6;
      st.aimCoin.visible = false;
      st.add(st.aimCoin);
      st.aimStriker = carromStriker(STRIKER_R * S);   // in the design chosen in Styles
      st.aimStriker.visible = false;
      st.add(st.aimStriker);
    },
    coin(id) {
      const color = id === 'q' ? '#c2185b' : id[0] === 'w' ? '#f5ecd8' : '#2a211c';
      const r = (id === 'S' ? STRIKER_R : COIN_R) * (SIZE / 2);
      return () => (id === 'S' ? carromStriker(r) : carromCoin(color, r));
    },
    draw(st, v) {
      const S = SIZE / 2;
      const place = (state) => {
        st.carromCoins = state.coins;   // where the coins stand now: the aim guide finds the first one in the way
        st.begin();
        state.coins.forEach(c => st.put(`coin${c.id}`, this.coin(c.id), c.x * S, TOP_Y, c.y * S, { noDrop: true, hop: 0 }));
        st.end();
      };
      // a shot is playing out: the newest state waits until the coins stop
      if (st.playing) { st.latest = v; return; }
      const fresh = v.frames && st.lastShot != null && v.shot !== st.lastShot;
      st.lastShot = v.shot;
      if (!fresh || reduced) { place(v); return; }
      st.latest = v;
      st.aimStriker.visible = false;
      st.aimLine.visible = false;
      const pieces = new Map(st.live.map(p => [p.kind.slice(4), p]));
      const striker = this.coin('S')();
      st.add(striker);
      let f = 0;
      const pocketed = new Set();
      const coinColor = (id) => (id === 'q' ? '#ff4d8a' : id === 'S' ? '#fff3b0' : String(id)[0] === 'w' ? '#fff6dc' : '#5a4434');
      // the sounds of the shot: the striker's knock, every hard clack on its frame, a plop for each coin in
      const hits = new Map((v.hits || []).map(([fr, k]) => [fr, k]));
      let heard = -1, lastClack = 0, inThisShot = 0;
      const clack = () => { const now = performance.now(); if (now - lastClack > 55) { lastClack = now; audioManager.play('clack'); } };
      audioManager.play('clack');
      if (APP_HAPTICS) try { navigator.vibrate?.(14); } catch { /* fine */ }
      st.playing = (dt) => {
        f += dt * 20;
        if (striker.visible) st.trace(striker.position.x, striker.position.z, '#fff3b0');
        const at = Math.floor(f);
        for (let fr = heard + 1; fr <= at; fr++) if (hits.has(fr)) clack();
        heard = Math.max(heard, at);
        const a = v.frames[Math.min(v.frames.length - 1, at)];
        const b = v.frames[Math.min(v.frames.length - 1, at + 1)];
        const k = f - at;
        v.ids.forEach((id, i) => {
          const o = id === 'S' ? striker : pieces.get(id)?.obj;
          if (!o) return;
          if (!a[i]) {
            // in the pocket: a burst of its colour where it went down (gold for the queen)
            if (o.visible && !pocketed.has(id)) {
              pocketed.add(id);
              st.burst(o.position.x, TOP_Y + 0.03, o.position.z, id === 'q' ? '#ffd23f' : coinColor(id), id === 'q' ? 24 : 12, 0.45);
              audioManager.play('pocket');
              if (id === 'S') {
                // the striker went in: say so, and what it cost, as it happens
                const free = v.style === 'free';
                if (v.style === 'lucky') shotCall('🙈 Striker in', 'No penalty in Lucky Shot', 'foul');
                else shotCall('🚫 Foul!', free ? 'Striker in: −10 points' : 'Striker in: one of your coins comes back', 'foul');
              } else {
                inThisShot += 1;
                // two or more in one shot: a combo
                if (inThisShot === 2) setTimeout(() => audioManager.play('combo'), 180);
              }
              if (APP_HAPTICS) try { navigator.vibrate?.(id === 'q' ? [30, 40, 60] : 22); } catch { /* fine */ }
            }
            o.visible = false; return;
          }
          const to = b[i] || a[i];
          o.position.set(((a[i][0] + (to[0] - a[i][0]) * k) / 1000) * S, TOP_Y, ((a[i][1] + (to[1] - a[i][1]) * k) / 1000) * S);
        });
        if (f < v.frames.length - 1) return;
        st.playing = null;
        st.world.remove(striker);
        pieces.forEach((p) => { p.obj.visible = true; p.t = 1; });
        place(st.latest);
        if (!pocketed.has('S') || v.style === 'lucky') { const call = carromCall(v.note, v.style); if (call) shotCall(...call); }
        st.onShotDone?.();
      };
    },
    /** While aiming: where the striker sits and the line it will take. */
    aim(st, seat, x, angle, power, line = true) {
      const S = SIZE / 2, y = (seat === 0 ? CARROM_BASE : -CARROM_BASE);
      st.aimStriker.visible = true;
      st.aimStriker.position.set(x * S, TOP_Y, y * S);   // a group sitting on the board, like the coins
      // placing the striker shows only the striker; the line comes while the shot is being aimed
      if (!line) {
        st.aimLine.visible = false;
        if (st.aimEnd) st.aimEnd.visible = false;
        if (st.aimCoin) st.aimCoin.visible = false;
        if (st.aimRebound) st.aimRebound.visible = false;
        return;
      }
      /*
       * The guide, as Carrom Pool draws it: the line runs to the first coin the striker would touch, a
       * faint striker stands where it touches, and a second line shows which way that coin will go (from
       * the striker's centre through the coin's: straight physics, no spin). No coin in the way: the line
       * is as long as the shot is strong.
       */
      const dx = Math.cos(angle), dz = Math.sin(angle);
      let hitT = Infinity, hitCoin = null;
      const rr = COIN_R + STRIKER_R;
      for (const c of st.carromCoins || []) {
        const ox = c.x - x, oz = c.y - y;
        const along = ox * dx + oz * dz;
        if (along <= 0) continue;
        const off2 = ox * ox + oz * oz - along * along;
        if (off2 > rr * rr) continue;
        const t = along - Math.sqrt(rr * rr - off2);
        if (t > 0 && t < hitT) { hitT = t; hitCoin = c; }
      }
      const rail = 1 - STRIKER_R;
      const wallTs = [];
      if (Math.abs(dx) > 0.0001) wallTs.push(((dx > 0 ? rail : -rail) - x) / dx);
      if (Math.abs(dz) > 0.0001) wallTs.push(((dz > 0 ? rail : -rail) - y) / dz);
      const wallT = Math.min(...wallTs.filter(t => t > 0));
      const guideMax = 1.9;
      const contactT = hitCoin && hitT <= guideMax ? hitT : Math.min(0.25 / S + power * 1.1 / S, wallT);
      const hitRail = !hitCoin && contactT >= wallT - 0.001;
      const len = contactT * S;
      st.aimLine.visible = true;
      st.aimLine.scale.x = len;
      st.aimLine.position.set(x * S + (dx * len) / 2, TOP_Y + 0.006, y * S + (dz * len) / 2);
      st.aimLine.rotation.y = -angle;
      const endX = x + dx * contactT, endZ = y + dz * contactT;
      if (st.aimEnd) { st.aimEnd.visible = true; st.aimEnd.position.set(endX * S, TOP_Y + 0.01, endZ * S); }
      if (st.aimRebound) {
        st.aimRebound.visible = hitRail;
        if (hitRail) {
          let rx = dx, rz = dz;
          if (Math.abs(Math.abs(endX) - rail) < 0.008) rx = -rx;
          if (Math.abs(Math.abs(endZ) - rail) < 0.008) rz = -rz;
          const reboundLen = 0.48 * S;
          const reboundAngle = Math.atan2(rz, rx);
          st.aimRebound.scale.x = reboundLen;
          st.aimRebound.position.set(endX * S + Math.cos(reboundAngle) * reboundLen / 2, TOP_Y + 0.008, endZ * S + Math.sin(reboundAngle) * reboundLen / 2);
          st.aimRebound.rotation.y = -reboundAngle;
        }
      }
      if (st.aimCoin) {
        const show = !!hitCoin && hitT <= guideMax;
        st.aimCoin.visible = show;
        if (show) {
          const gx = x + dx * hitT, gz = y + dz * hitT;
          const nx = hitCoin.x - gx, nz = hitCoin.y - gz, nl = Math.hypot(nx, nz) || 1;
          const cl = 0.42 * S;
          const ca = Math.atan2(nz / nl, nx / nl);
          st.aimCoin.scale.x = cl;
          st.aimCoin.position.set(hitCoin.x * S + (Math.cos(ca) * cl) / 2, TOP_Y + 0.007, hitCoin.y * S + (Math.sin(ca) * cl) / 2);
          st.aimCoin.rotation.y = -ca;
        }
      }
    },
    aimOff(st) { st.aimStriker.visible = false; st.aimLine.visible = false; if (st.aimEnd) st.aimEnd.visible = false; if (st.aimCoin) st.aimCoin.visible = false; if (st.aimRebound) st.aimRebound.visible = false; },
  },
};

/**
 * Card tables in the app (no chairs, no room): you sit at the bottom and the others go round the table
 * in turn order, right, top, left, as card apps lay it out. Off the app: the chair's own corner.
 */
function spotFor(seat, ctx, n, r, seatOf) {
  if (!APP_HAPTICS) { const k = seatOf(seat); return k >= 0 ? seatSpot(k, r) : null; }
  const me = ctx.me >= 0 ? ctx.me : 0;
  const a = (((seat - me + n) % n) / n) * TAU;
  return [Math.sin(a) * r * 1.15, Math.cos(a) * r];
}
function seatSpot(actorSeat, r) {
  const a = [[-0.75, -0.65], [0.75, -0.65], [0.75, 0.65], [-0.75, 0.65]][actorSeat] || [0, 0];
  return [a[0] * r / 0.75, a[1] * r / 0.65];
}
/** Face-down hands in front of the other players, with a count. */
function opponents(st, counts, ctx, seatOf) {
  counts.forEach((n, seat) => {
    if (seat === ctx.me) return;
    const at = APP_HAPTICS && counts.length === 2 ? [0, -0.72] : spotFor(seat, ctx, counts.length, 0.6, seatOf);
    if (!at) return;
    const [x, z] = at;
    const isTurn = Array.isArray(ctx.active) && ctx.active.includes(seat);
    if (isTurn) st.mark(x, z, { none: 1 }, { r: 0.21, color: '#ffd27a', y: TOP_Y + 0.003 });
    const shown = Math.min(5, n);
    for (let i = 0; i < shown; i++) {
      st.put(`hand${seat}.${i}`, () => cardMesh('back', 0.14), x + (i - (shown - 1) / 2) * 0.026, TOP_Y + 0.004 + i * 0.004, z, { rot: [Math.PI, 0, 0.04 * (i - 2)], noDrop: true });
    }
    st.put(`cnt${seat}:${n}:${isTurn ? 1 : 0}`, () => textSprite(isTurn ? `⚡ ${n} CARDS` : `${n} CARDS`, { size: 0.075, color: isTurn ? '#ffd27a' : '#fff' }), x, TOP_Y + 0.16, z - 0.10, { noDrop: true });
  });
}

const FELT_PALETTES = {
  classic: ['#1d5e3c', 'rgba(255,255,255,.16)', '#3a2412'],
  crimson: ['#7f1d3a', 'rgba(255,210,122,.28)', '#450a18'],
  midnight: ['#172554', 'rgba(56,189,248,.28)', '#0f172a'],
  violet: ['#4c1d95', 'rgba(232,121,249,.28)', '#2e1065'],
  gold: ['#713f12', 'rgba(253,224,71,.36)', '#422006'],
};
const TRAY_PALETTES = {
  classic: ['#7b2d26', 'rgba(255,220,170,.3)', '#3a2412'],
  emerald: ['#065f46', 'rgba(110,231,183,.34)', '#064e3b'],
  midnight: ['#1e1b4b', 'rgba(129,140,248,.34)', '#0f0d2b'],
  gold: ['#78350f', 'rgba(253,224,71,.42)', '#451a03'],
};
const CHIT_PALETTES = {
  classic: ['#f3ead2', 'rgba(70,110,190,.28)', '#3a2a18', '#d9ccab'],
  midnight: ['#1e293b', 'rgba(56,189,248,.24)', '#f8fafc', '#0f172a'],
  crimson: ['#450a0a', 'rgba(248,113,113,.24)', '#fef2f2', '#2b0606'],
  blood: ['#3b0712', 'rgba(239,68,68,.28)', '#ffe4e6', '#210309'],
  emerald: ['#064e3b', 'rgba(52,211,153,.24)', '#ecfdf5', '#022c22'],
  violet: ['#3b0764', 'rgba(192,132,252,.28)', '#faf5ff', '#210438'],
  neon: ['#1f103d', 'rgba(236,72,153,.32)', '#fdf2f8', '#120826'],
  sunset: ['#fff1e6', 'rgba(249,115,22,.28)', '#7c2d12', '#fed7aa'],
  gold: ['#fef3c7', 'rgba(217,119,6,.32)', '#78350f', '#fde68a'],
};
const makeFelt = (style) => {
  const [bg, line] = FELT_PALETTES[style] || FELT_PALETTES.classic;
  return (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = line; g.lineWidth = 6; g.strokeRect(28, 28, w - 56, h - 56); };
};
const makeTray = (style) => {
  const [bg, line] = TRAY_PALETTES[style] || TRAY_PALETTES.classic;
  return (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = line; g.lineWidth = 6; g.strokeRect(24, 24, w - 48, h - 48); };
};

function drawTray(st, def, v, ctx) {
  st.finishThrow?.();
  const dice = def.dice(v);
  dice.forEach((d, i) => {
    const count = dice.length;
    const x = count === 1 ? (st.dieAt?.[0] ?? 0) : ((i + 0.5) / count - 0.5) * 1.15;
    const z = count === 1 ? (st.dieAt?.[1] ?? 0) : d.keep ? 0.3 : -0.08;
    const holdMove = ctx.legal.findIndex(m => m.h === i);
    const move = holdMove >= 0 ? holdMove : (ctx.legal[0]?.roll ? 0 : -1);
    st.put(`dice${i}`, () => dieMesh(count === 1 ? 0.2 : 0.17), x, TOP_Y + (count === 1 ? 0.1 : 0.085), z, { rot: DIE_TURN[d.v], spin: d.spin, pick: move >= 0 ? move : undefined, noDrop: true });
    if (d.keep) st.mark(x, z, move >= 0 ? move : { none: 1 }, { r: 0.13, color: '#ffe08a', y: TOP_Y + 0.003 });
  });
}

/** The chit games: one sheet of paper on the mat, showing what the table may all read. */
function chitPicture(text, label, style = 'classic') {
  const [bg, rule, ink] = CHIT_PALETTES[style] || CHIT_PALETTES.classic;
  return (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = rule; g.lineWidth = 3;
    for (let y = 80; y < h; y += 52) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.textAlign = 'center';
    if (label) { g.fillStyle = ink; g.globalAlpha = 0.68; g.font = '700 42px system-ui, sans-serif'; g.fillText(label, w / 2, 60); g.globalAlpha = 1; }
    if (!text) return;
    g.fillStyle = ink; g.textBaseline = 'middle';
    const words = String(text).split(/\s+/);
    let size = 110, lines = [];
    for (; size > 26; size -= 4) {
      g.font = `800 ${size}px system-ui, sans-serif`;
      lines = [];
      let line = '';
      for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (g.measureText(next).width > w - 90 && line) { lines.push(line); line = word; } else line = next;
      }
      lines.push(line);
      if (lines.length * size * 1.18 < h - 150 && lines.every(l => g.measureText(l).width <= w - 60)) break;
    }
    const top = h / 2 - ((lines.length - 1) * size * 1.18) / 2 + 24;
    lines.forEach((l, i) => g.fillText(l, w / 2, top + i * size * 1.18));
  };
}
function chitDraw(st, info, slug = '') {
  const text = info?.text || '', label = info?.label || '';
  const style = selectedGameCosmetic(slug, 'theme')?.style || 'classic';
  const rim = (CHIT_PALETTES[style] || CHIT_PALETTES.classic)[3];
  const W = 1.0, D = 0.7;
  st.put(`paper:${style}:${label}:${text}`, () => {
    const m = plate(W, D, chitPicture(text, label, style), { color: rim, thick: 0.008 });
    m.userData.ownTexture = true;
    return group(m);
  }, 0, 0.012, 0.02, { rot: [0, -0.03, 0] });
}

/**
 * The 3D side of one game. draw(view, ctx) makes the board match the state; pickAt(x, y) says what
 * a tap means: a move's number, or null. Returns null if there's no 3D (the panel still works).
 */
export function createBoard(slug, world, ctxHelpers) {
  const story = world?.story;
  if (!story?.boardRoot) return null;
  const def = BOARDS[slug] || { span: 1.5, chit: true };
  const st = new Stage(story.boardRoot);
  if (def.felt) {
    const fs = selectedGameCosmetic(slug, 'table')?.style || 'classic';
    st.add(plate(SIZE, slug === 'color-clash' ? SIZE : SIZE * 0.9, makeFelt(fs), { color: (FELT_PALETTES[fs] || FELT_PALETTES.classic)[2] }));
  }
  if (def.tray) {
    const ts = selectedGameCosmetic(slug, 'tray')?.style || 'classic';
    st.add(plate(SIZE * 0.86, SIZE * 0.56, makeTray(ts), { color: (TRAY_PALETTES[ts] || TRAY_PALETTES.classic)[2] }));
  }
  def.build?.(st);
  let last = 0, raf = 0, stop = false;
  const loop = (now) => {
    if (stop) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.12, (now - last) / 1000 || 0.016);
    last = now;
    st.tick(dt);
  };
  raf = requestAnimationFrame(loop);
  return {
    span: def.span,
    get pickIndices() {
      return new Set(st.picks.map(o => o.userData?.pick).filter(Number.isInteger));
    },
    // how far the board reaches from the middle, across and deep: the players sit clear of it
    half: def.half || (def.tray ? [0.75, 0.5] : def.felt ? [0.87, 0.79] : [0.88, 0.88]),
    stage: st,
    def,
    draw(view, ctx, game) {
      // Ludo: the board turns so the corner of the player on this phone is at the bottom left
      const ludoTurn = slug === 'ludo' && ctx.me >= 0 && !ctx.pass ? (ludoQuarter(view, ctx.me) + 1) % 4 : 0;
      st.world.rotation.y = def.faces && ctx.me === 1 ? Math.PI : ludoTurn * Math.PI / 2;
      const seatOf = ctxHelpers.seatOf;
      if (def.chit) {
        st.begin();
        chitDraw(st, game.chit ? game.chit(view) : { text: 'ChitPlay', label: '' }, slug);
        st.end();
        return;
      }
      if (slug === 'carrom') { def.draw(st, view, ctx); return; }
      // a game's drawing can ask to be drawn again a little later (Call Break: the trick slides away)
      // only while nothing newer has been drawn since
      const seq = (st.seq = (st.seq || 0) + 1);
      st.redraw = () => { if (st.seq !== seq) return; try { this.draw(view, ctx, game); } catch { /* the next state draws anyway */ } };
      st.begin();
      if (def.tray) drawTray(st, def, view, ctx);
      else def.draw.call(def, st, view, ctx, seatOf);
      st.end();
    },
    /** The move number under a tap; selecting a piece redraws and returns null. */
    /** A spot worth pointing at for a new player: the first tappable mark on the board. */
    hintTarget() { return st.picks.find(o => o.visible !== false && o.material?.opacity > 0) || st.picks[0] || null; },
    /** Chess's premove: the square (0…63) under a screen point, whatever is on it; null off the board. */
    squareAt(x, y) {
      const p = story.boardPoint?.(x, y, TOP_Y);
      if (!p) return null;
      // the board may be turned round (playing Black): back to the board's own corners
      const flip = Math.abs(Math.round(st.world.rotation.y / Math.PI)) % 2 === 1;
      const bx = flip ? -p.x : p.x, bz = flip ? -p.z : p.z;
      const c = Math.floor((bx / SIZE + 0.5) * 8), r = Math.floor((bz / SIZE + 0.5) * 8);
      return c >= 0 && c < 8 && r >= 0 && r < 8 ? r * 8 + c : null;
    },
    pickAt(x, y, redraw, ask) {
      const hit = story.boardAt(x, y, st.picks);
      if (hit == null) return null;
      if (typeof hit === 'number') { st.sel = null; return hit; }
      if (hit.sel != null) { st.sel = st.sel === hit.sel ? null : hit.sel; redraw(); return null; }
      if (hit.promote) { ask(hit.promote); return null; }
      return null;
    },
    throwDie: def.throwDie ? (value, hand, done, onRelease) => def.throwDie(st, value, hand, done, onRelease) : null,
    /** A game's own moment on the board (Snakes and Ladders: 'bite' at a snake's head, 'climb' at a ladder's top). */
    effect(name, arg) { try { def.effect?.(st, name, arg); } catch { /* only a flourish */ } },
    aim(seat, x, a, p, line = true) { if (def.aim) def.aim(st, seat, x, a, p, line); },
    aimOff() { def.aimOff?.(st); },
    get animating() { return !!st.playing; },
    dispose() {
      stop = true;
      cancelAnimationFrame(raf);
      st.dispose();
    },
  };
}
