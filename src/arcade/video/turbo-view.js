/**
 * Turbo Tunnel in 3D: race sleek GT supercars around the inside of a lit 360° neon tunnel.
 * Clean clutter-free sightlines (no hanging boards or blinking red boxes), far-horizon early visibility,
 * gleaming 3D Gold CP Coins, rare 3D Beveled Shield (with smash dome & shockwaves) & 3D Horseshoe Magnet!
 */
import * as THREE from '../../vendor/three.chitplay.min.js';
import { SEAT_COLORS, TICK } from './lib.js?v=20261120-0817';
import { AHEAD, KINDS, gateAt, speedAt, zOf } from './turbo-tunnel.js?v=20261120-0817';
import { selectedGameCosmetic } from '../game-cosmetics.js?v=20261120-0817';

const TAU = Math.PI * 2;
const R = 3, PZ = -1.2;
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...extra });
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
const glow = (color, opacity = 0.5) => basic(color, { transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const turnTo = (a, b) => { let x = (a - b) % TAU; if (x > Math.PI) x -= TAU; else if (x < -Math.PI) x += TAU; return x; };
const wrapAngle = (a) => ((a % TAU) + TAU) % TAU;

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function pool(scene, make) {
  const list = [];
  let used = 0;
  return {
    begin() { used = 0; },
    next() { if (used >= list.length) { const m = make(); scene.add(m); list.push(m); } const m = list[used++]; m.visible = true; return m; },
    end() { for (let i = used; i < list.length; i++) list[i].visible = false; },
  };
}
function holder(child, lift = 0) {
  const g = new THREE.Group();
  child.position.y = -R + lift;
  g.add(child);
  g.userData.child = child;
  return g;
}
const place = (g, a, z) => { g.rotation.z = a + Math.PI / 2; g.position.z = z; return g; };

const MOODS = [
  { bg: '#070b14', tube: '#a6b1c4', lamp: '#ffd998' },
  { bg: '#060c18', tube: '#93a6c7', lamp: '#cfe8ff' },
  { bg: '#12080b', tube: '#b89f97', lamp: '#ffb27a' },
  { bg: '#0d0624', tube: '#8a82bd', lamp: '#ff6bd8' },
  { bg: '#160f07', tube: '#b59c7b', lamp: '#ffcf6b' },
  { bg: '#031320', tube: '#68a2c4', lamp: '#62f3ff' },
];
const TURBO_TUNNEL_SKINS = {
  cyberpunk: { bg: '#12062b', tube: '#8b6fd6', lamp: '#38f9d7' },
  lava: { bg: '#1f0806', tube: '#c96f4a', lamp: '#ff9233' },
  ice: { bg: '#04182a', tube: '#7ec8e8', lamp: '#bae6fd' },
};
const TURBO_CAR_SKINS = {
  gold: { paint: '#facc15', em: '#a16207', under: '#fde047', metal: 0.85, rough: 0.14 },
  plasma: { paint: '#06b6d4', em: '#0284c7', under: '#38f9d7', metal: 0.72, rough: 0.16 },
  crimson: { paint: '#ef4444', em: '#991b1b', under: '#ff5244', metal: 0.65, rough: 0.18 },
  carbon: { paint: '#18181b', em: '#f43f5e', under: '#f43f5e', metal: 0.82, rough: 0.22 },
};
const TRAFFIC = ['#f1f5f9', '#334155', '#dc2626', '#2563eb', '#eab308', '#10b981'];
const TRUCKS = ['#ea580c', '#0d9488', '#7c3aed'];

let beamTexture = null;
const beamTex = () => beamTexture || (beamTexture = canvasTex(64, 128, (g, w, h) => {
  const fade = g.createLinearGradient(0, h, 0, 0);
  fade.addColorStop(0, 'rgba(255,255,255,.9)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fade; g.beginPath(); g.moveTo(w * 0.3, h); g.lineTo(0, 0); g.lineTo(w, 0); g.lineTo(w * 0.7, h); g.fill();
}));

/** Sleek 3D GT Supercar with twin stripes, LED tailbar, neon underglow & nitro burners. */
function raceCar(color, { lamps = '#fff3c4', oncoming = false, isHero = false } = {}) {
  const g = new THREE.Group();
  const paint = std(color, { roughness: 0.20, metalness: 0.58, emissive: color, emissiveIntensity: isHero ? 0.14 : 0.05 });
  const trim = std('#11141a', { roughness: 0.5, metalness: 0.3 });
  const glass = std('#bae6fd', { roughness: 0.06, metalness: 0.45, transparent: true, opacity: 0.78 });
  const body = box(0.60, 0.16, 1.24, paint); body.position.y = 0.18;
  const nose = box(0.54, 0.09, 0.34, paint); nose.position.set(0, 0.145, -0.74); nose.rotation.x = 0.14;
  const skirt = box(0.64, 0.05, 1.32, trim); skirt.position.y = 0.10;
  const cabin = box(0.45, 0.15, 0.56, paint); cabin.position.set(0, 0.33, 0.05);
  const screen = box(0.42, 0.13, 0.02, glass); screen.position.set(0, 0.33, -0.25); screen.rotation.x = -0.5;
  const back = box(0.42, 0.11, 0.02, glass); back.position.set(0, 0.33, 0.34); back.rotation.x = 0.45;
  const sides = [-1, 1].map((k) => { const s = box(0.012, 0.09, 0.42, glass); s.position.set(k * 0.227, 0.34, 0.05); return s; });
  const stripes = [-0.065, 0.065].map((x) => { const st = box(0.045, 0.008, 1.24, basic('#ffffff')); st.position.set(x, 0.264, -0.02); return st; });
  const wing = box(0.64, 0.026, 0.15, trim); wing.position.set(0, 0.41, 0.57);
  const posts = [-1, 1].map((k) => { const p = box(0.03, 0.13, 0.05, trim); p.position.set(k * 0.21, 0.33, 0.57); return p; });
  const lampMat = basic(lamps), tailMat = basic('#ff2a3a');
  const heads = [-1, 1].map((k) => { const l = box(0.13, 0.042, 0.02, lampMat); l.position.set(k * 0.19, 0.17, -0.91); return l; });
  const tailBar = box(0.52, 0.042, 0.024, tailMat); tailBar.position.set(0, 0.20, 0.625);
  const tyre = new THREE.CylinderGeometry(0.115, 0.115, 0.095, 14), tyreMat = std('#0d0d0d', { roughness: 0.9 }), rim = std('#e2e8f0', { metalness: 0.85, roughness: 0.25 });
  const wheels = [[-0.31, -0.42], [0.31, -0.42], [-0.31, 0.4], [0.31, 0.4]].map(([x, z]) => {
    const w = new THREE.Group();
    const t = new THREE.Mesh(tyre, tyreMat); t.rotation.z = Math.PI / 2;
    const r = box(0.098, 0.10, 0.10, rim);
    w.add(t, r); w.position.set(x, 0.115, z);
    return w;
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.5), basic(lamps, { map: beamTex(), transparent: true, opacity: oncoming ? 0.62 : 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
  beam.rotation.x = -Math.PI / 2; beam.position.set(0, 0.02, -2.05);
  const underMat = glow(isHero ? '#38bdf8' : color, isHero ? 0.42 : 0.0);
  const underglow = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.55), underMat);
  underglow.rotation.x = -Math.PI / 2; underglow.position.set(0, 0.025, 0);
  underglow.visible = isHero;

  const flameMat = glow('#5ff3ff', 0.9);
  const flames = [-1, 1].map((k) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.48, 8), flameMat); f.rotation.x = Math.PI / 2; f.position.set(k * 0.14, 0.14, 0.90); f.visible = false; return f; });

  // Attached 3D Shield Dome + Dual Magnet Rings on hero cars!
  const shieldDomeMat = glow('#38bdf8', 0.26);
  const shieldDome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 18, 12), shieldDomeMat);
  shieldDome.scale.set(0.82, 0.64, 1.24); shieldDome.position.y = 0.24;
  const shieldRim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.032, 8, 28), glow('#7dd3fc', 0.78));
  shieldDome.add(shieldRim); shieldDome.visible = false;

  const magRingMat = glow('#ff5a4a', 0.58);
  const magRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.028, 8, 28), magRingMat);
  const magRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.024, 8, 24), magRingMat);
  magRing1.rotation.x = magRing2.rotation.x = Math.PI / 2;
  magRing1.position.y = magRing2.position.y = 0.22;
  magRing1.visible = magRing2.visible = false;

  g.add(body, nose, skirt, cabin, screen, back, ...sides, ...stripes, wing, ...posts, ...heads, tailBar, ...wheels, beam, underglow, ...flames, shieldDome, magRing1, magRing2);
  if (oncoming) g.rotation.y = Math.PI;
  g.userData = { wheels, flames, paint, beam, underMat, shieldDome, shieldDomeMat, shieldRim, magRing1, magRing2, magRingMat };
  return g;
}

function truck(color) {
  const g = new THREE.Group();
  const paint = std(color, { roughness: 0.38, metalness: 0.22 });
  const trailer = box(0.66, 0.66, 2.3, std('#f1efe9', { roughness: 0.65 })); trailer.position.set(0, 0.52, 0.42);
  const band = box(0.67, 0.13, 2.31, paint); band.position.set(0, 0.42, 0.42);
  const cab = box(0.64, 0.5, 0.7, paint); cab.position.set(0, 0.42, -1.12);
  const glass = box(0.56, 0.18, 0.02, std('#bae6fd', { roughness: 0.1, metalness: 0.4 })); glass.position.set(0, 0.56, -1.475);
  const tails = [-1, 1].map((k) => { const t = box(0.11, 0.06, 0.02, basic('#ff2a2a')); t.position.set(k * 0.25, 0.24, 1.575); return t; });
  const tyre = new THREE.CylinderGeometry(0.13, 0.13, 0.1, 12), tyreMat = std('#0d0d0d', { roughness: 0.9 });
  const wheels = [-1.2, -0.1, 0.9, 1.25].flatMap(z => [-1, 1].map((k) => { const w = new THREE.Mesh(tyre, tyreMat); w.rotation.z = Math.PI / 2; w.position.set(k * 0.32, 0.13, z); return w; }));
  g.add(trailer, band, cab, glass, ...tails, ...wheels);
  return g;
}

function annularPrism(hw, rIn, rOut, depth) {
  const segs = Math.max(3, Math.ceil(hw * 24));
  const pos = [], uv = [], idx = [], z0 = -depth / 2, z1 = depth / 2;
  const v = (x, y, z, u, w) => { pos.push(x, y, z); uv.push(u, w); return pos.length / 3 - 1; };
  const front = [], back = [];
  for (const [z, list] of [[z1, front], [z0, back]]) {
    for (let k = 0; k <= segs; k++) {
      const a = -hw + (2 * hw * k) / segs, c = Math.cos(a), s = Math.sin(a);
      list.push([v(c * rIn, s * rIn, z, c * rIn / 1.2, s * rIn / 1.2), v(c * rOut, s * rOut, z, c * rOut / 1.2, s * rOut / 1.2)]);
    }
  }
  for (let k = 0; k < segs; k++) {
    const [a0, b0] = front[k], [a1, b1] = front[k + 1];
    idx.push(a0, b0, a1, b0, b1, a1);
    const [c0, d0] = back[k], [c1, d1] = back[k + 1];
    idx.push(c0, c1, d0, d0, c1, d1);
  }
  const caps = idx.length;
  const top = [];
  for (let k = 0; k <= segs; k++) {
    const a = -hw + (2 * hw * k) / segs, c = Math.cos(a), s = Math.sin(a);
    top.push([v(c * rIn, s * rIn, z0, k / segs, 0), v(c * rIn, s * rIn, z1, k / segs, 1)]);
  }
  for (let k = 0; k < segs; k++) { const [p0, q0] = top[k], [p1, q1] = top[k + 1]; idx.push(p0, q0, p1, q0, q1, p1); }
  for (const a of [-hw, hw]) {
    const c = Math.cos(a), s = Math.sin(a), flip = a > 0;
    const i0 = v(c * rIn, s * rIn, z0, 0, 0), i1 = v(c * rOut, s * rOut, z0, 1, 0), i2 = v(c * rIn, s * rIn, z1, 0, 1), i3 = v(c * rOut, s * rOut, z1, 1, 1);
    if (flip) idx.push(i0, i2, i1, i1, i2, i3); else idx.push(i0, i1, i2, i1, i3, i2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.addGroup(0, caps, 0);
  geo.addGroup(caps, idx.length - caps, 1);
  geo.computeVertexNormals();
  return geo;
}

const arcGeos = new Map();
function arcSlab(hw, depth, height) {
  const key = `${hw.toFixed(3)}|${depth}|${height}`;
  if (!arcGeos.has(key)) arcGeos.set(key, annularPrism(hw, R - height, R * 0.998, depth));
  return arcGeos.get(key);
}

const gateGeos = new Map();
function gateGeo(w) {
  const key = w.toFixed(3);
  if (!gateGeos.has(key)) {
    const len = TAU - 2 * w;
    const sheet = annularPrism(Math.PI - w, R * 0.5, R * 0.995, 0.04);
    sheet.rotateZ(Math.PI);
    gateGeos.set(key, { sheet, edge: new THREE.TorusGeometry(R * 0.97, 0.055, 6, 64, len) });
  }
  return gateGeos.get(key);
}

export function turboView() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(MOODS[0].bg);
  // Far-horizon fog so every barrier, car & laser gate is cleanly visible well ahead!
  scene.fog = new THREE.Fog(MOODS[0].bg, 28, 92);
  const camera = new THREE.PerspectiveCamera(68, 1.6, 0.1, 160);
  scene.add(new THREE.HemisphereLight('#ffffff', '#343d52', 1.38));
  const key = new THREE.DirectionalLight('#ffffff', 0.92); key.position.set(0, 1, 6); scene.add(key);

  const tubeTex = canvasTex(1024, 64, (g, w, h) => {
    const lanes = 8, lw = w / lanes;
    for (let k = 0; k < lanes; k++) {
      const shade = g.createLinearGradient(k * lw, 0, (k + 1) * lw, 0);
      shade.addColorStop(0, '#3e444e'); shade.addColorStop(0.5, '#505764'); shade.addColorStop(1, '#393e47');
      g.fillStyle = shade; g.fillRect(k * lw, 0, lw, h);
      g.fillStyle = 'rgba(255,255,255,.045)';
      for (let q = 0; q < 40; q++) g.fillRect(k * lw + ((q * 37) % lw), (q * 13) % h, 2, 2);
      g.fillStyle = '#f2f2ea'; g.fillRect(k * lw - 2, 0, 4, h);
    }
  }, [1, 1]);
  const tubeMat = basic('#ffffff', { map: tubeTex, side: THREE.BackSide });
  tubeMat.color.set(MOODS[0].tube);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 175, 64, 1, true), tubeMat);
  tube.rotation.x = Math.PI / 2; tube.position.z = -72;
  scene.add(tube);

  const dashMat = basic('#fff7d6');
  const dashes = pool(scene, () => holder(box(0.05, 0.01, 1.15, dashMat), 0.004));
  const lampMat = basic(MOODS[0].lamp);
  const ringMat = glow(MOODS[0].lamp, 0.30);
  const lamps = pool(scene, () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TorusGeometry(R * 0.992, 0.036, 4, 72), ringMat));
    for (let k = 0; k < 8; k++) {
      const a = (k + 0.5) * TAU / 8;
      const l = box(0.36, 0.05, 0.12, lampMat); l.position.set(Math.cos(a) * (R - 0.03), Math.sin(a) * (R - 0.03), 0); l.rotation.z = a + Math.PI / 2;
      g.add(l);
    }
    return g;
  });

  // Obstacles (clean, crisp, high-contrast — zero hanging signs, zero red danger boxes!)
  const coneMat = std('#ff7a1a', { roughness: 0.45, emissive: '#5a2000' }), coneBand = basic('#ffffff');
  const cones = pool(scene, () => {
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.56, 14), coneMat); c.position.y = 0.3;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.135, 0.075, 14), coneBand); band.position.y = 0.33;
    const foot = box(0.42, 0.04, 0.42, std('#222')); foot.position.y = 0.02;
    g.add(c, band, foot);
    return holder(g);
  });
  const stripeTex = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d62828';
    for (let k = -2; k < 4; k++) { g.beginPath(); g.moveTo(k * 32, 0); g.lineTo(k * 32 + 16, 0); g.lineTo(k * 32 + 16 + h, h); g.lineTo(k * 32 + h, h); g.fill(); }
  }, [2.5, 2.5]);
  const barrierMats = [std('#ffffff', { map: stripeTex, roughness: 0.42, emissive: '#2a0000' }), std('#c02424', { roughness: 0.48, emissive: '#300000' })];
  const barriers = pool(scene, () => new THREE.Mesh(arcSlab(0.3, 0.6, 0.62), barrierMats));
  const blink = basic('#ffcc33');
  const barrierLamps = pool(scene, () => holder(new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), blink), 0.68));
  const carPools = TRAFFIC.map(c => pool(scene, () => holder(raceCar(c))));
  const oncomingPool = pool(scene, () => holder(raceCar('#f8fafc', { lamps: '#ffffff', oncoming: true })));
  const truckPools = TRUCKS.map(c => pool(scene, () => holder(truck(c))));
  const rockMat = std('#856343', { roughness: 0.92, flatShading: true });
  const rocks = pool(scene, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.45, 7, 5), rockMat); m.scale.set(1, 0.82, 1.1); return m; });
  const oilMat = std('#0b0b0d', { roughness: 0.05, metalness: 0.92, transparent: true, opacity: 0.92 });
  const oils = pool(scene, () => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), oilMat); m.rotation.x = -Math.PI / 2; return holder(m, 0.012); });
  const boostTex = canvasTex(64, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#3ff2ff';
    for (let k = 0; k < 3; k++) { const y = 10 + k * 40; g.beginPath(); g.moveTo(4, y + 30); g.lineTo(w / 2, y); g.lineTo(w - 4, y + 30); g.lineTo(w - 16, y + 34); g.lineTo(w / 2, y + 14); g.lineTo(16, y + 34); g.fill(); }
  });
  const boostMat = basic('#ffffff', { map: boostTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const boosts = pool(scene, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.80, 1.35), boostMat); m.rotation.x = -Math.PI / 2; return holder(m, 0.016); });

  // Gleaming 3D Gold "CP" Coins!
  const cpCoinTex = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w * 0.4, h * 0.36, 6, w / 2, h / 2, w / 2);
    gr.addColorStop(0, '#fff9d6'); gr.addColorStop(0.5, '#ffd23f'); gr.addColorStop(1, '#b87d00');
    g.fillStyle = gr; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, TAU); g.fill();
    g.strokeStyle = '#fff1a6'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 12, 0, TAU); g.stroke();
    g.fillStyle = '#704500'; g.font = '900 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('CP', w / 2, h / 2 + 3);
  });
  const cpEdgeMat = std('#e6a800', { metalness: 0.86, roughness: 0.2 });
  const cpFaceMat = std('#ffffff', { map: cpCoinTex, metalness: 0.68, roughness: 0.22, emissive: '#785000', emissiveIntensity: 0.42 });
  const coins = pool(scene, () => {
    const g = new THREE.Group();
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.055, 20), [cpEdgeMat, cpFaceMat, cpFaceMat]);
    coin.rotation.x = Math.PI / 2;
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), glow('#ffe680', 0.24));
    g.add(coin, aura);
    g.userData.coin = coin;
    return holder(g, 0.44);
  });

  // Rare 3D Beveled Heraldic Shield Power-Up!
  const shieldGeo = (() => {
    const pts = [[0, 0.30], [0.23, 0.23], [0.21, -0.02], [0.12, -0.19], [0, -0.30], [-0.12, -0.19], [-0.21, -0.02], [-0.23, 0.23]];
    const verts = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
      verts.push(0, 0, 0.08, x1, y1, 0.03, x2, y2, 0.03);
      verts.push(0, 0, -0.08, x2, y2, -0.03, x1, y1, -0.03);
      verts.push(x1, y1, 0.03, x1, y1, -0.03, x2, y2, -0.03);
      verts.push(x1, y1, 0.03, x2, y2, -0.03, x2, y2, 0.03);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    return geo;
  })();
  const shields = pool(scene, () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(shieldGeo, std('#1d9bf0', { metalness: 0.78, roughness: 0.18, emissive: '#064e8a', emissiveIntensity: 0.52 }));
    const crossV = box(0.06, 0.32, 0.14, std('#ffd23f', { metalness: 0.86, roughness: 0.2 }));
    const crossH = box(0.26, 0.06, 0.14, std('#ffd23f', { metalness: 0.86, roughness: 0.2 }));
    crossH.position.y = 0.05;
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), glow('#38bdf8', 0.26));
    g.add(body, crossV, crossH, aura);
    return holder(g, 0.50);
  });

  // Rare 3D Horseshoe Magnet Power-Up!
  const magnets = pool(scene, () => {
    const g = new THREE.Group();
    const red = std('#ef4444', { emissive: '#5a0a08', roughness: 0.26, metalness: 0.42 }), tip = std('#e2e8f0', { metalness: 0.88, roughness: 0.2 });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 10, 18, Math.PI), red); arc.rotation.z = Math.PI;
    const l = box(0.11, 0.19, 0.11, red); l.position.set(-0.18, 0.10, 0);
    const r = l.clone(); r.position.x = 0.18;
    const t1 = box(0.12, 0.075, 0.12, tip); t1.position.set(-0.18, 0.21, 0);
    const t2 = t1.clone(); t2.position.x = 0.18;
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.40, 12, 8), glow('#ff6b5b', 0.26));
    g.add(arc, l, r, t1, t2, aura);
    return holder(g, 0.48);
  });

  const gateSheetMat = glow('#ff2a55', 0.24), gateEdgeMat = glow('#ff6b8a', 0.96);
  const gates = pool(scene, () => { const g = new THREE.Group(); const sheet = new THREE.Mesh(gateGeo(0.5).sheet, gateSheetMat); const edge = new THREE.Mesh(gateGeo(0.5).edge, gateEdgeMat); g.add(sheet, edge); g.userData = { sheet, edge }; return g; });

  // Subtle green racing-line chevron guide in Stage 1 only (fades out cleanly after Stage 1!)
  const lineTex = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(10, 46); g.lineTo(w / 2, 18); g.lineTo(w - 10, 46); g.stroke(); });
  const lineMat = basic('#9dffb0', { map: lineTex, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });
  const lines = pool(scene, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.48), lineMat); m.rotation.x = -Math.PI / 2; return holder(m, 0.02); });

  // Expanding 3D Shockwave Ring for Shield Smashes & Nitro boosts!
  const smashWaveMat = glow('#38bdf8', 0);
  const smashWave = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 8, 32), smashWaveMat);
  smashWave.visible = false;
  scene.add(smashWave);
  let lastSmashAt = -99, lastNitroAt = -99, lastBumpAt = -99, waveT = 0;

  const cars = [], shown = [];
  const sparks = [];
  const spark = pool(scene, () => new THREE.Mesh(new THREE.OctahedronGeometry(0.055), basic('#ffffff', { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  const burst = (x, y, z, color, n = 16, speed = 2.2) => { for (let q = 0; q < n; q++) { const a = (q / n) * TAU; sparks.push({ x, y, z, vx: Math.cos(a) * speed * (0.6 + Math.random() * 0.6), vy: Math.sin(a) * speed * (0.6 + Math.random() * 0.6), vz: 1 + Math.random() * 2.5, life: 0.7, color }); } };
  const streakMat = glow('#ffffff', 0);
  const streaks = Array.from({ length: 28 }, (_, i) => { const m = box(0.02, 0.02, 3.2, streakMat); m.userData = { a: (i / 28) * TAU + (i % 3) * 0.17, z: -((i * 6.1) % 62) }; scene.add(m); return m; });

  let dShown = null, aCam = null, shake = 0, fov = 68;
  const want = new THREE.Color();

  return {
    scene, camera,
    update(s, dt, alpha = 0, focus = 0) {
      if (!s.cars[focus]) focus = 0;
      const sp = speedAt(s.d);
      if (dShown == null || Math.abs(s.d - dShown) > 4) dShown = s.d;
      dShown += sp * dt;
      dShown += (s.d + sp * TICK * alpha - dShown) * (1 - Math.exp(-dt * 10));
      const d = dShown, tNow = s.t + alpha;
      const Zw = (z) => -(z - d) + PZ;

      const tStyle = selectedGameCosmetic('turbo-tunnel', 'tunnel')?.style;
      const mood = (tStyle && TURBO_TUNNEL_SKINS[tStyle]) || MOODS[Math.min(MOODS.length, s.level || 1) - 1];
      const k = 1 - Math.exp(-dt * 1.5);
      scene.background.lerp(want.set(mood.bg), k);
      scene.fog.color.copy(scene.background);
      tubeMat.color.lerp(want.set(mood.tube), k);
      lampMat.color.lerp(want.set(mood.lamp), k);
      ringMat.color.copy(lampMat.color);

      dashes.begin();
      for (let q = 0; q < 18; q++) {
        const z = Zw(Math.floor(d / 5) * 5 + q * 5);
        for (let l = 0; l < 8; l++) place(dashes.next(), (l + 0.5) * TAU / 8, z);
      }
      dashes.end();
      lamps.begin();
      for (let q = 0; q < 14; q++) lamps.next().position.z = Zw(Math.floor(d / 7) * 7 + q * 7);
      lamps.end();

      const me = s.cars[focus];

      [cones, barriers, barrierLamps, oncomingPool, rocks, oils, boosts, shields, magnets, gates, ...carPools, ...truckPools].forEach(p => p.begin());
      for (const o of s.obs) {
        if (o.gone) continue;
        const zNow = zOf(o, d), dz = zNow - d;
        if (dz > AHEAD + 16 || dz < -4) continue;
        const z = Zw(zNow);
        if (o.k === 'cone') place(cones.next(), o.c, z);
        else if (o.k === 'barrier') {
          const m = barriers.next(); m.geometry = arcSlab(o.w || KINDS.barrier.hw, 0.6, 0.62); m.rotation.set(0, 0, o.c); m.position.z = z;
          if (Math.floor(tNow / 20) % 2 === 0) {
            place(barrierLamps.next(), o.c - (o.w || 0.3) * 0.7, z);
            place(barrierLamps.next(), o.c + (o.w || 0.3) * 0.7, z);
          }
        } else if (o.k === 'car') {
          const m = place(carPools[(o.tint || 0) % carPools.length].next(), o.c, z);
          m.userData.child.userData.wheels.forEach(w => { w.rotation.x -= dt * 9; });
        } else if (o.k === 'oncoming') place(oncomingPool.next(), o.c, z);
        else if (o.k === 'truck') place(truckPools[(o.tint || 0) % truckPools.length].next(), o.c, z);
        else if (o.k === 'rock') {
          const fall = Math.max(0, Math.min(1, (38 - dz) / 14));
          const r = (R - 0.42) * (0.25 + 0.75 * fall * fall);
          const m = rocks.next(); m.position.set(Math.cos(o.c) * r, Math.sin(o.c) * r, z);
          m.rotation.set(tNow * 0.03 * (1 - fall), o.z, tNow * 0.02 * (1 - fall));
        } else if (o.k === 'oil') {
          const m = place(oils.next(), o.c, z);
          m.userData.child.scale.set((o.w || KINDS.oil.hw) * R, KINDS.oil.len / 2, 1);
        } else if (o.k === 'boost') place(boosts.next(), o.c, z);
        else if (o.k === 'shield') {
          const m = place(shields.next(), o.c, z);
          m.userData.child.rotation.y = tNow * 0.08;
        } else if (o.k === 'magnet') {
          const m = place(magnets.next(), o.c, z);
          m.userData.child.rotation.y = tNow * 0.08;
        } else if (o.k === 'gate') {
          const g = gates.next(), geo = gateGeo(o.w);
          g.userData.sheet.geometry = geo.sheet; g.userData.edge.geometry = geo.edge;
          g.userData.edge.rotation.z = o.w;
          g.rotation.set(0, 0, gateAt(o, d)); g.position.z = z;
          gateSheetMat.opacity = 0.20 + Math.sin(tNow * 0.5) * 0.06;
        }
      }
      [cones, barriers, barrierLamps, oncomingPool, rocks, oils, boosts, shields, magnets, gates, ...carPools, ...truckPools].forEach(p => p.end());

      // Gleaming 3D Gold CP Coins
      coins.begin();
      s.items.forEach((c) => {
        if (c.got) return;
        const m = place(coins.next(), c.c, Zw(c.z));
        if (m.userData.child.userData.coin) m.userData.child.userData.coin.rotation.z = tNow * 0.14;
      });
      coins.end();

      // Subtle guide chevrons in Stage 1 only
      lines.begin();
      if ((s.level || 1) === 1) {
        (s.path || []).forEach(([z, a]) => { if (z > s.d + 2) { place(lines.next(), a, Zw(z - 2.2)); } });
      }
      lines.end();

      // Players' GT Supercars + Active 3D Shield Dome + Dual Magnet Rings!
      const cStyle = selectedGameCosmetic('turbo-tunnel', 'car')?.style || 'classic';
      const cSkin = TURBO_CAR_SKINS[cStyle] || null;
      s.cars.forEach((p, i) => {
        if (!cars[i]) { cars[i] = holder(raceCar(SEAT_COLORS[i], { isHero: true })); scene.add(cars[i]); shown[i] = { a: p.a, alive: p.alive, coins: p.coins, roll: 0 }; }
        const v = shown[i], m = cars[i], car = m.userData.child, u = car.userData;
        if (i === focus && u.appliedSkin !== cStyle) {
          u.appliedSkin = cStyle;
          if (cSkin) {
            u.paint.color.set(cSkin.paint);
            u.paint.emissive.set(cSkin.em);
            u.paint.emissiveIntensity = 0.26;
            u.paint.metalness = cSkin.metal;
            u.paint.roughness = cSkin.rough;
          } else {
            u.paint.color.set(SEAT_COLORS[i]);
            u.paint.emissive.set(SEAT_COLORS[i]);
            u.paint.emissiveIntensity = 0.14;
            u.paint.metalness = 0.58;
            u.paint.roughness = 0.20;
          }
        }
        const ta = p.a + (p.alive ? p.w * TICK * alpha : 0);
        if (i === focus && p.alive) v.a = wrapAngle(ta);
        else v.a = wrapAngle(v.a + turnTo(ta, v.a) * (1 - Math.exp(-dt * 20)));
        place(m, v.a, PZ);
        if (p.alive) { car.rotation.set(0, -p.w * 0.08 + (p.slip > 0 ? Math.sin(tNow * 0.6) * 0.25 : 0), -p.w * 0.06); v.roll = 0; }
        else { v.roll = Math.min(Math.PI, v.roll + dt * 6); car.rotation.set(v.roll * 0.3, v.roll * 1.5, v.roll); }
        u.wheels.forEach((w) => { w.rotation.x -= dt * (p.alive ? sp * 2.2 : 0); });
        u.flames.forEach((f) => { f.visible = p.alive && p.nitro > 0; f.scale.set(1, 0.85 + Math.random() * 0.55, 1); });
        u.underMat.color.set(p.nitro > 0 ? '#7df9ff' : p.shield > 0 ? '#38bdf8' : (i === focus && cSkin ? cSkin.under : SEAT_COLORS[i]));
        u.underMat.opacity = p.alive ? (p.nitro > 0 ? 0.72 : 0.42) : 0;

        // Attached 3D Shield Dome
        u.shieldDome.visible = p.alive && (p.shield > 0 || p.safeT > 0);
        if (u.shieldDome.visible) {
          u.shieldRim.rotation.z = tNow * 0.10;
          u.shieldRim.rotation.x = tNow * 0.06;
          u.shieldDomeMat.opacity = p.shield > 0 && p.shield < 120 && Math.floor(tNow / 8) % 2 ? 0.08 : 0.26;
        }
        // Dual Pulsing Magnet Rings
        u.magRing1.visible = u.magRing2.visible = p.alive && p.magnet > 0;
        if (u.magRing1.visible) {
          const p1 = (tNow * 0.035) % 1, p2 = (p1 + 0.5) % 1;
          u.magRing1.scale.setScalar(0.75 + p1 * 0.75); u.magRing2.scale.setScalar(0.75 + p2 * 0.75);
          u.magRingMat.opacity = p.magnet < 120 && Math.floor(tNow / 8) % 2 ? 0.15 : 0.55;
        }

        m.visible = p.alive ? !(p.safeT > 0 && Math.floor(tNow / 4) % 2) : true;
        const wx = Math.cos(v.a) * (R - 0.32), wy = Math.sin(v.a) * (R - 0.32);
        if (p.coins > v.coins) burst(wx, wy, PZ - 0.4, '#ffe066', 12, 1.8);
        if (v.alive && !p.alive) { burst(wx, wy, PZ - 0.6, '#ff8a3d', 28, 3.2); burst(wx, wy, PZ - 0.6, '#ffffff', 12, 2.2); if (i === focus) shake = 0.5; }
        v.alive = p.alive; v.coins = p.coins;
      });
      // Hide any extra cached supercars left over from lobby preview or larger prior match!
      for (let i = s.cars.length; i < cars.length; i++) {
        if (cars[i]) cars[i].visible = false;
      }

      // Car-vs-Car collision spark burst & camera shake!
      if (s.bumpAt != null && s.bumpAt !== lastBumpAt) {
        lastBumpAt = s.bumpAt;
        const ba = s.bumpA ?? myA;
        const bx = Math.cos(ba) * (R - 0.35), by = Math.sin(ba) * (R - 0.35);
        burst(bx, by, PZ - 0.25, '#ff9a3d', 18, 2.7);
        burst(bx, by, PZ - 0.25, '#fff08a', 10, 2.0);
        shake = Math.max(shake, 0.30);
      }
      // Shield Smash & Nitro Shockwave Ring + Sparks!
      const myA = shown[focus]?.a ?? -Math.PI / 2;
      if (s.smashAt != null && s.smashAt !== lastSmashAt) {
        lastSmashAt = s.smashAt;
        const wx = Math.cos(myA) * (R - 0.35), wy = Math.sin(myA) * (R - 0.35);
        smashWave.position.set(wx, wy, PZ - 0.5);
        smashWave.rotation.set(0, 0, myA + Math.PI / 2);
        smashWaveMat.color.set('#38bdf8');
        waveT = 0.36;
        shake = Math.max(shake, 0.34);
        burst(wx, wy, PZ - 0.6, '#38bdf8', 22, 2.8);
      } else if (s.nitroAt != null && s.nitroAt !== lastNitroAt) {
        lastNitroAt = s.nitroAt;
        const wx = Math.cos(myA) * (R - 0.35), wy = Math.sin(myA) * (R - 0.35);
        smashWave.position.set(wx, wy, PZ - 0.4);
        smashWave.rotation.set(0, 0, myA + Math.PI / 2);
        smashWaveMat.color.set('#7df9ff');
        waveT = 0.32;
      }
      if (waveT > 0) {
        waveT = Math.max(0, waveT - dt);
        const f = 1 - waveT / 0.36;
        smashWave.visible = true;
        smashWave.scale.setScalar(0.8 + f * 2.4);
        smashWaveMat.opacity = (waveT / 0.36) * 0.85;
      } else smashWave.visible = false;

      spark.begin();
      for (let q = sparks.length - 1; q >= 0; q--) {
        const p = sparks[q];
        p.life -= dt;
        if (p.life <= 0) { sparks.splice(q, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const m = spark.next(); m.position.set(p.x, p.y, p.z); m.scale.setScalar(p.life * 2.2); m.material.opacity = Math.min(1, p.life * 2); m.material.color.set(p.color);
      }
      spark.end();

      const nitro = me?.alive && me.nitro > 0;
      const fast = Math.max(0, (sp - 16) / 18) + (nitro ? 0.65 : 0);
      streakMat.opacity = Math.min(0.65, fast * 0.45);
      streakMat.color.set(nitro ? '#7df9ff' : '#ffffff');
      streaks.forEach((m) => { const u = m.userData; u.z += sp * dt * (nitro ? 2.4 : 1.6); if (u.z > 5) u.z -= 64; m.visible = fast > 0.03; m.position.set(Math.cos(u.a) * R * 0.9, Math.sin(u.a) * R * 0.9, u.z); });

      // Rock-steady portrait chase camera behind hero GT Supercar with far down-tunnel sightline!
      if (aCam == null) aCam = myA;
      aCam = wrapAngle(aCam + turnTo(myA, aCam) * (1 - Math.exp(-dt * 7.5)));
      shake = Math.max(0, shake - dt);
      const isPort = camera.aspect < 1;
      const lift = R - (isPort ? 1.72 : 1.48), sx = shake ? Math.sin(tNow * 2.3) * shake * 0.28 : 0;
      camera.up.set(-Math.cos(aCam), -Math.sin(aCam), 0);
      camera.position.set(Math.cos(aCam) * lift + sx, Math.sin(aCam) * lift, PZ + (isPort ? 4.6 : 3.2));
      camera.lookAt(Math.cos(aCam) * (R - 2.05), Math.sin(aCam) * (R - 2.05), PZ - 10);
      const baseFov = isPort ? 80 : 66;
      const wantFov = baseFov + Math.min(10, (sp - 15) * 0.45) + (nitro ? 9 : 0);
      if (Math.abs(wantFov - fov) > 0.05) { fov += (wantFov - fov) * (1 - Math.exp(-dt * 3)); camera.fov = fov; camera.updateProjectionMatrix(); }
    },
  };
}
