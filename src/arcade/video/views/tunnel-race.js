/** The 3D picture of tunnel-race on the TV (src/arcade/video/views.js picks it). */
import * as THREE from '../../../vendor/three.chitplay.min.js';
import { TAU, basic, box, canvasTex, pool, std, turnTo, wingedChit, wrapAngle } from './common.js?v=20261120-0817';
import { selectedGameCosmetic } from '../../game-cosmetics.js?v=20261120-0817';
import { SEAT_COLORS, TICK } from '../lib.js?v=20261120-0817';
import { blocks as tunnelBlocks, speedAt as tunnelSpeed } from '../tunnel-race.js?v=20261120-0817';

function paperPlane(color, skin = 'paper') {
  const grp = new THREE.Group();
  const craft = new THREE.Group();
  // pitched slightly so the chase camera sees the full iconic folded paper-jet top silhouette
  craft.rotation.x = -0.26;
  const wingCol = skin === 'gold' ? '#fde047' : skin === 'neon' ? '#0f172a' : '#ffffff';
  const foldCol = skin === 'gold' ? '#d97706' : skin === 'neon' ? '#1e1b4b' : '#c8daf5';
  const accentCol = skin === 'gold' ? '#fff7c2' : skin === 'neon' ? '#38f9d7' : color;
  const wingEm = skin === 'gold' ? '#a16207' : skin === 'neon' ? '#38f9d7' : '#223355';

  // Sleek origami dart main wings (crisp swept delta, clean dihedral, aerodynamic ratio)
  const wingGeo = new THREE.BufferGeometry();
  const wv = [
    // left outer wing (nose -> wingtip -> inner ridge)
    0, 0.02, -0.60,   -0.29, 0.10, 0.30,   -0.065, 0.068, 0.26,
    // right outer wing
    0, 0.02, -0.60,    0.065, 0.068, 0.26,  0.29, 0.10, 0.30,
  ];
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute(wv, 3));
  wingGeo.computeVertexNormals();
  const wingMesh = new THREE.Mesh(wingGeo, std(wingCol, { side: THREE.DoubleSide, roughness: skin === 'gold' ? 0.2 : 0.42, metalness: skin === 'gold' ? 0.78 : skin === 'neon' ? 0.45 : 0.08, emissive: wingEm, emissiveIntensity: skin === 'neon' ? 0.45 : 0.24 }));

  // Inner folded V-valley & underside keel (cooler shade so the origami fold pops clearly)
  const foldGeo = new THREE.BufferGeometry();
  const fv = [
    // left inner valley
    0, 0.02, -0.60,   -0.065, 0.068, 0.26,   0, 0.014, 0.25,
    // right inner valley
    0, 0.02, -0.60,    0, 0.014, 0.25,       0.065, 0.068, 0.26,
    // bottom paper keel
    0, 0.02, -0.60,    0, -0.105, 0.25,      0, 0.014, 0.25,
  ];
  foldGeo.setAttribute('position', new THREE.Float32BufferAttribute(fv, 3));
  foldGeo.computeVertexNormals();
  const foldMesh = new THREE.Mesh(foldGeo, std(foldCol, { side: THREE.DoubleSide, roughness: 0.45, metalness: skin === 'gold' ? 0.65 : 0.08 }));

  // Bold wingtip winglets & swept wing racing stripes in player's color
  const trimGeo = new THREE.BufferGeometry();
  const tv = [
    // left winglet
    -0.19, 0.072, 0.01,   -0.29, 0.10, 0.30,   -0.32, 0.175, 0.32,
    // right winglet
     0.19, 0.072, 0.01,    0.32, 0.175, 0.32,   0.29, 0.10, 0.30,
    // left wing racing chevron stripe
    -0.06, 0.056, -0.22,  -0.21, 0.095, 0.29,  -0.145, 0.086, 0.275,
    // right wing racing chevron stripe
     0.06, 0.056, -0.22,   0.145, 0.086, 0.275, 0.21, 0.095, 0.29,
  ];
  trimGeo.setAttribute('position', new THREE.Float32BufferAttribute(tv, 3));
  trimGeo.computeVertexNormals();
  const trimMat = std(accentCol, { side: THREE.DoubleSide, roughness: 0.28, emissive: accentCol, emissiveIntensity: skin === 'neon' ? 0.85 : 0.44 });
  const winglets = new THREE.Mesh(trimGeo, trimMat);

  // Center spine racing stripe + glowing jet thruster core
  const stripe = box(0.032, 0.018, 0.68, basic(accentCol));
  stripe.position.set(0, 0.044, -0.09);
  const tailCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 10, 8),
    basic('#fff7c2', { transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  tailCore.position.set(0, 0.014, 0.28);
  const tailHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.088, 10, 8),
    basic(accentCol, { transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  tailHalo.position.set(0, 0.014, 0.29);

  craft.add(wingMesh, foldMesh, winglets, stripe, tailCore, tailHalo);
  grp.add(craft);
  return grp;
}
/* ─── Tunnel Race: a glowing paper tunnel that turns round you ─── */
// each level has its own colours: the tunnel, the air, the walls and the safe way through
const TUNNEL_MOODS = [
  { bg: '#0b1426', tube: '#4a6fae', ring: '#9fd0ff', wall: '#e0455a', gap: '#f39c34' },   // paper blue
  { bg: '#160b26', tube: '#7553a8', ring: '#e2b8ff', wall: '#ff4f7a', gap: '#ffb03b' },   // purple night
  { bg: '#04201f', tube: '#2f8f87', ring: '#a6fff3', wall: '#ff5d5d', gap: '#ffd23f' },   // teal
  { bg: '#26100a', tube: '#b8662f', ring: '#ffd7a8', wall: '#ff3b3b', gap: '#ffe066' },   // spin cycle: hot
  // the app's two extra stages (video/tunnel-race.js STAGES)
  { bg: '#1e1604', tube: '#9a7a1c', ring: '#fff0a0', wall: '#ff5a3c', gap: '#7dff9a' },   // gem storm: gold
  { bg: '#020b1c', tube: '#1d4fbf', ring: '#7dffff', wall: '#ff2a8a', gap: '#d6ff3d' },   // hyper tunnel: neon
];
const TUNNEL_THEMES = {
  cosmic: [
    { bg: '#100a2e', tube: '#473276', ring: '#c9a7ff', wall: '#ff4f9a', gap: '#62f1ff' },
    { bg: '#17072d', tube: '#633175', ring: '#f2a4ff', wall: '#ff5b83', gap: '#70f5e5' },
    { bg: '#081d36', tube: '#235e8b', ring: '#8de8ff', wall: '#ff647d', gap: '#b6ff78' },
    { bg: '#240b32', tube: '#793c86', ring: '#ffb1e6', wall: '#ff5961', gap: '#f7ec78' },
  ],
  sunset: [
    { bg: '#32131e', tube: '#9b4c42', ring: '#ffd1a1', wall: '#f0445c', gap: '#ffe16a' },
    { bg: '#3a1820', tube: '#b65b4a', ring: '#ffbd91', wall: '#f04f64', gap: '#ffdf73' },
    { bg: '#27202b', tube: '#855f69', ring: '#ffd2bc', wall: '#fa5360', gap: '#ffc36a' },
    { bg: '#31171c', tube: '#a45b44', ring: '#ffe0a6', wall: '#ff4554', gap: '#fff078' },
  ],
  emerald: [
    { bg: '#041f18', tube: '#10896a', ring: '#6ee7b7', wall: '#f43f5e', gap: '#fde047' },
    { bg: '#052920', tube: '#149e7a', ring: '#a7f3d0', wall: '#fb7185', gap: '#38f9d7' },
    { bg: '#021c22', tube: '#0d8a88', ring: '#5eead4', wall: '#f97316', gap: '#fde047' },
    { bg: '#062614', tube: '#15803d', ring: '#86efac', wall: '#ef4444', gap: '#facc15' },
  ],
  solar: [
    { bg: '#240c04', tube: '#c2591a', ring: '#fde047', wall: '#ef4444', gap: '#38f9d7' },
    { bg: '#2b0e05', tube: '#d96b1f', ring: '#fef08a', wall: '#f43f5e', gap: '#6ee7b7' },
    { bg: '#1f080a', tube: '#b93c28', ring: '#fdba74', wall: '#fb923c', gap: '#fde047' },
    { bg: '#2a1204', tube: '#ca8a04', ring: '#fef9c3', wall: '#ef4444', gap: '#7dd3fc' },
  ],
};
function tunnelView() {
  const tunnelPalette = (style) => TUNNEL_THEMES[style] || TUNNEL_MOODS;
  let themeStyle = selectedGameCosmetic('tunnel-race', 'tunnel')?.style || 'paper';
  let craftStyle = selectedGameCosmetic('tunnel-race', 'craft')?.style || 'paper';
  let moods = tunnelPalette(themeStyle);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(moods[0].bg);
  scene.fog = new THREE.Fog(moods[0].bg, 18, 66);
  const camera = new THREE.PerspectiveCamera(72, 1.6, 0.1, 130);
  camera.position.set(0, 0, 4.4);
  const R = 3, PZ = -1.2, PR = R * 0.72;
  // the tunnel: light paper with folds and grid lines, tinted by the level's colour
  const tex = canvasTex(1024, 256, (g, w, h) => {
    // panels with a soft light-to-shade fall across each, so the wall reads as a curved surface
    const panel = w / 16;
    for (let k = 0; k < 16; k++) {
      const shade = g.createLinearGradient(k * panel, 0, (k + 1) * panel, 0);
      shade.addColorStop(0, '#e6ebf3'); shade.addColorStop(0.5, '#c9d1de'); shade.addColorStop(1, '#a9b3c4');
      g.fillStyle = shade; g.fillRect(k * panel, 0, panel, h);
    }
    // a band where the panels meet, ridged
    g.fillStyle = '#8e98aa'; g.fillRect(0, h / 2 - 6, w, 12);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, h / 2 - 6, w, 2);
    g.strokeStyle = 'rgba(30,40,60,.45)'; g.lineWidth = 2;
    for (let x = 0; x < w; x += panel) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    // four light strips running the length of the tunnel: they rush past and give the speed
    [0, 4, 8, 12].forEach((k) => {
      const x = k * panel + panel / 2;
      const glow = g.createLinearGradient(x - 14, 0, x + 14, 0);
      glow.addColorStop(0, 'rgba(255,255,255,0)'); glow.addColorStop(0.5, 'rgba(255,255,255,.95)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = glow; g.fillRect(x - 14, 0, 28, h);
      g.fillStyle = '#ffffff'; for (let y = 10; y < h; y += 42) g.fillRect(x - 3, y, 6, 18);
    });
    // rivets
    g.fillStyle = 'rgba(40,50,70,.4)';
    for (let x = panel / 4; x < w; x += panel / 2) { g.beginPath(); g.arc(x, 14, 2.5, 0, Math.PI * 2); g.arc(x, h - 14, 2.5, 0, Math.PI * 2); g.fill(); }
  }, [1, 14]);
  const tubeMat = basic(moods[0].tube, { map: tex, side: THREE.BackSide });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 120, 48, 1, true), tubeMat);
  tube.rotation.x = Math.PI / 2;
  tube.position.z = -55;
  scene.add(tube);
  // rings of light along the tunnel, rushing past
  const ringMat = basic(moods[0].ring, { transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const rings = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(R * 0.985, 0.03, 6, 64), ringMat); scene.add(m); return m; });
  // speed lines along the walls
  const streakMat = basic('#ffffff', { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const streaks = Array.from({ length: 22 }, (_, i) => { const m = box(0.025, 0.025, 2.6, streakMat); m.userData = { a: (i / 22) * TAU + (i % 3) * 0.2, z: -((i * 5.3) % 50) }; scene.add(m); return m; });
  // 5 distinct obstacle styles: Hazard Caution Gate, Cyber Iris Portal, 3D Armor Blocks, Dual Plasma Blades, 3-Blade Turbine
  const hazardTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#1f1916';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f59e0b';
    for (let i = -h; i < w + h; i += 44) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 22, 0); g.lineTo(i + 22 - h, h); g.lineTo(i - h, h); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2;
    for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  }, [2, 2]);
  const cyberTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#1b153b';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6366f1'; g.lineWidth = 3;
    for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = 'rgba(56, 249, 215, .18)';
    for (let x = 0; x < w; x += 64) for (let y = 0; y < h; y += 64) g.fillRect(x + 4, y + 4, 24, 24);
  }, [2, 2]);
  const armorTex = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#0ea5e9'); gr.addColorStop(0.5, '#0284c7'); gr.addColorStop(1, '#1e3a8a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#fde047'; g.fillRect(14, h / 2 - 6, w - 28, 12);
  });

  const OBS_STYLES = {
    wall:   { col: '#ffffff', em: '#b45309', tex: hazardTex, rim: '#ffb703', safe: '#38f9d7' },
    gap:    { col: '#c4b5fd', em: '#4338ca', tex: cyberTex,  rim: '#38bdf8', safe: '#38f9d7' },
    pillar: { col: '#ffffff', em: '#0369a1', tex: armorTex,  rim: '#38f9d7', safe: '#fde047' },
    twin:   { col: '#ff3b9a', em: '#9d174d', tex: null,      rim: '#ff99cc', safe: '#7dffe3' },
    tri:    { col: '#22e58b', em: '#065f46', tex: null,      rim: '#a7f3d0', safe: '#fde047' },
  };
  const walls = new Map();
  const sector = (a0, len, m) => new THREE.Mesh(new THREE.CircleGeometry(R * 0.995, 36, a0, len), m);
  const arc = (a0, len, mat) => { const t = new THREE.Mesh(new THREE.TorusGeometry(PR, 0.055, 6, 32, len), mat); t.rotation.z = a0; return t; };
  const radialBar = (a, mat, r0 = 0.25, r1 = R * 0.98, thick = 0.075, depth = 0.12) => {
    const len = r1 - r0;
    const bar = box(len, thick, depth, mat);
    const mid = (r0 + r1) * 0.5;
    bar.position.set(Math.cos(a) * mid, Math.sin(a) * mid, 0.03);
    bar.rotation.z = a;
    return bar;
  };
  // 3D golden CP Coins with embossed "CP" emblem on both faces
  const cpTex = canvasTex(128, 128, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    const grad = g.createRadialGradient(cx - 16, cy - 18, 6, cx, cy, 62);
    grad.addColorStop(0, '#fff9c4');
    grad.addColorStop(0.45, '#ffd54f');
    grad.addColorStop(0.85, '#f59e0b');
    grad.addColorStop(1, '#b45309');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#fff2a6';
    g.lineWidth = 6;
    g.beginPath(); g.arc(cx, cy, 52, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(138, 68, 0, .65)';
    g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, 44, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#7c2d00';
    g.font = '900 44px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('CP', cx, cy + 3);
    g.fillStyle = '#fff7cc';
    g.fillText('CP', cx - 1.5, cy + 1);
  });
  const coinEdgeMat = std('#f59e0b', { emissive: '#78350f', metalness: 0.8, roughness: 0.22 });
  const coinFaceMat = std('#ffffff', { map: cpTex, emissive: '#784400', emissiveIntensity: 0.4, metalness: 0.62, roughness: 0.24 });
  const coinGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.058, 20);
  const gems = pool(scene, () => {
    const holder = new THREE.Group();
    const disc = new THREE.Mesh(coinGeo, [coinEdgeMat, coinFaceMat, coinFaceMat]);
    disc.rotation.x = Math.PI / 2;
    holder.add(disc);
    return holder;
  });
  // Real 3D beveled heraldic Shield geometry (classic crest silhouette — NOT a circle/sphere!)
  function makeShieldGeo(scale = 1, depth = 0.045, peak = 0.085) {
    const pts = [
      [0, 0.30], [0.24, 0.24], [0.22, -0.02], [0.12, -0.20],
      [0, -0.32], [-0.12, -0.20], [-0.22, -0.02], [-0.24, 0.24],
    ].map(([x, y]) => [x * scale, y * scale]);
    const v = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
      // front beveled face -> center peak
      v.push(0, 0.02 * scale, peak, x1, y1, depth, x0, y0, depth);
      // back beveled face -> center peak
      v.push(0, 0.02 * scale, -peak, x0, y0, -depth, x1, y1, -depth);
      // solid rim side wall
      v.push(x0, y0, depth, x1, y1, depth, x1, y1, -depth);
      v.push(x0, y0, depth, x1, y1, -depth, x0, y0, -depth);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    return geo;
  }
  const shieldCoreGeo = makeShieldGeo(1.0, 0.045, 0.095);
  const shieldRimGeo = makeShieldGeo(1.16, 0.032, 0.045);
  const shieldCoreMat = std('#1d8cf8', { emissive: '#0c4a9e', emissiveIntensity: 0.75, metalness: 0.55, roughness: 0.22 });
  const shieldRimMat = std('#ffd23f', { emissive: '#9a6700', emissiveIntensity: 0.55, metalness: 0.82, roughness: 0.22 });
  const shieldEmblemMat = basic('#e0f7ff');

  // power-ups: 3D Heraldic Shield, glowing Red-Silver Magnet, and Neon Cyan-Gold Turbo Ring
  const shieldOrb = pool(scene, () => {
    const g = new THREE.Group();
    const core = new THREE.Mesh(shieldCoreGeo, shieldCoreMat);
    const rim = new THREE.Mesh(shieldRimGeo, shieldRimMat);
    // crisp raised cross crest on front & back of the shield
    const barV = box(0.06, 0.30, 0.20, shieldEmblemMat);
    const barH = box(0.24, 0.06, 0.20, shieldEmblemMat);
    barH.position.y = 0.05;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 10), basic('#38bdf8', { transparent: true, opacity: 0.20, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(rim, core, barV, barH, halo);
    g.rotation.order = 'ZYX';
    g.scale.setScalar(1.22);
    return g;
  });
  const magnetOrb = pool(scene, () => {
    const g = new THREE.Group();
    const u = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.075, 10, 20, Math.PI), std('#ff3b30', { emissive: '#991108', roughness: 0.28, metalness: 0.35 }));
    const tipMat = std('#eef4ff', { emissive: '#334466', metalness: 0.78, roughness: 0.2 });
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.14), tipMat);
    const t2 = t1.clone();
    t1.position.set(-0.20, -0.06, 0);
    t2.position.set(0.20, -0.06, 0);
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), basic('#ff5244', { transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(u, t1, t2, aura);
    g.scale.setScalar(1.22);
    return g;
  });
  const boostOrb = pool(scene, () => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.052, 8, 24), std('#00f5ff', { emissive: '#0891b2', emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.2 }));
    const boltMat = basic('#fde047');
    const b1 = box(0.08, 0.22, 0.06, boltMat); b1.position.set(0.03, 0.09, 0); b1.rotation.z = -0.35;
    const b2 = box(0.16, 0.07, 0.06, boltMat); b2.position.set(0, 0, 0);
    const b3 = box(0.08, 0.22, 0.06, boltMat); b3.position.set(-0.03, -0.09, 0); b3.rotation.z = -0.35;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), basic('#38f9d7', { transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(ring, b1, b2, b3, halo);
    g.scale.setScalar(1.18);
    return g;
  });
  // Active shield barrier around plane (layered glowing shield dome + rotating front defense ring)
  const bubbles = pool(scene, () => {
    const g = new THREE.Group();
    const domeMat = basic('#38bdf8', { transparent: true, opacity: 0.20, blending: THREE.AdditiveBlending, depthWrite: false });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 12), domeMat);
    const ringMat = basic('#7de8ff', { transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false });
    const frontRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.028, 8, 6), ringMat);
    frontRing.position.z = -0.22;
    const backRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.018, 8, 24), ringMat);
    backRing.position.z = 0.16;
    g.add(dome, frontRing, backRing);
    g.userData = { domeMat, ringMat, frontRing };
    return g;
  });
  // Active magnetic field rings around the plane when magnet power-up is on
  const magnetAuras = pool(scene, () => {
    const g = new THREE.Group();
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.026, 8, 32), basic('#ff5244', { transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }));
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.018, 8, 32), basic('#ffd23f', { transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(r1, r2);
    return g;
  });
  // Active Turbo Boost blazing afterburner aura around the plane
  const boostAuras = pool(scene, () => {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.35, 10, 1, true), basic('#00f5ff', { transparent: true, opacity: 0.65, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    cone.rotation.x = Math.PI / 2;
    cone.position.z = 0.95;
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.95, 8, 1, true), basic('#fde047', { transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    core.rotation.x = Math.PI / 2;
    core.position.z = 0.78;
    g.add(cone, core);
    return g;
  });
  const gemGlow = pool(scene, () => new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), basic('#ffd23f', { transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false })));
  const spark = pool(scene, () => new THREE.Mesh(new THREE.OctahedronGeometry(0.055), basic('#ffe89a', { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  const sparks = [];
  const trailMats = SEAT_COLORS.map(c => basic(c, { transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
  const trails = SEAT_COLORS.map((_, i) => pool(scene, () => new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 4), trailMats[i])));
  scene.add(new THREE.HemisphereLight('#ffffff', '#3d2466', 1.35));
  const dirLight = new THREE.DirectionalLight('#fff8eb', 1.35);
  dirLight.position.set(1.5, 4.5, 5.5);
  scene.add(dirLight);
  const planes = [], shown = [];
  const clearPlanes = () => {
    planes.forEach((plane) => {
      if (!plane) return;
      scene.remove(plane);
      plane.traverse((part) => {
        part.geometry?.dispose();
        (Array.isArray(part.material) ? part.material : [part.material]).forEach(material => material?.dispose());
      });
    });
    planes.length = 0;
    shown.length = 0;
  };
  const refreshCosmetics = () => {
    const nextTheme = selectedGameCosmetic('tunnel-race', 'tunnel')?.style || 'paper';
    const nextCraft = selectedGameCosmetic('tunnel-race', 'craft')?.style || 'paper';
    if (nextTheme !== themeStyle) { themeStyle = nextTheme; moods = tunnelPalette(themeStyle); }
    if (nextCraft !== craftStyle) { craftStyle = nextCraft; clearPlanes(); }
  };
  let dShown = null, aCam = null, shake = 0, lastBumpAt = -99;
  const want = new THREE.Color();
  return {
    scene, camera,
    update(s, dt, alpha = 0, focus = 0) {
      refreshCosmetics(s);
      if (!s.planes[focus]) focus = 0;
      const isPort = camera.aspect < 1;
      // smooth: the tunnel moves on every frame, carried on between the game's ticks
      const sp = tunnelSpeed(s.d);
      if (dShown == null || Math.abs(s.d - dShown) > 4) dShown = s.d;
      dShown += sp * dt;
      dShown += (s.d + sp * TICK * alpha - dShown) * (1 - Math.exp(-dt * 10));
      const d = dShown, tNow = s.t + alpha;
      // the level's colours, blended in
      const mood = moods[Math.min(moods.length, s.level || 1) - 1];
      const k = 1 - Math.exp(-dt * 1.5);
      scene.background.lerp(want.set(mood.bg), k);
      scene.fog.color.copy(scene.background);
      tubeMat.color.lerp(want.set(mood.tube), k);
      ringMat.color.lerp(want.set(mood.ring), k);
      tex.offset.y = (d * 0.04) % 1;
      rings.forEach((m, i) => { const z = i * 5 - (d % 5); m.position.z = -z + PZ + 2; });
      // the plane on this screen, and where it is about to be
      const me = s.planes[focus];
      const meA = me ? me.a + (me.alive ? me.w * TICK * alpha : 0) : -Math.PI / 2;
      // walls coming at you
      const next = s.obs.find(o => o.z > s.d);
      const seen = new Set();
      s.obs.forEach((o) => {
        const key = `${o.z}_${o.k}_${o.w}`;
        seen.add(key);
        let m = walls.get(key);
        if (!m) {
          m = new THREE.Group();
          const st = OBS_STYLES[o.k] || OBS_STYLES.wall;
          const mat = std(st.col, {
            side: THREE.DoubleSide,
            roughness: o.k === 'pillar' ? 0.32 : 0.42,
            metalness: o.k === 'pillar' || o.k === 'tri' ? 0.35 : 0.15,
            emissive: st.em,
            emissiveIntensity: 0.65,
            ...(st.tex ? { map: st.tex } : {}),
          });
          const rimMat = basic(st.rim);
          const safe = basic(st.safe, { transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
          if (o.k === 'wall') {
            // Hazard Caution-Stripe Barrier + glowing amber edge bars
            m.add(sector(o.c - o.w / 2, o.w, mat));
            m.add(radialBar(o.c - o.w / 2, rimMat, 0.1, R * 0.98, 0.09, 0.18));
            m.add(radialBar(o.c + o.w / 2, rimMat, 0.1, R * 0.98, 0.09, 0.18));
            m.add(arc(o.c + o.w / 2 + 0.1, TAU - o.w - 0.2, safe));
          } else if (o.k === 'gap') {
            // Neon Cyber Iris Portal + bright cyan safe portal frame
            m.add(sector(o.c + o.w / 2, TAU - o.w, mat));
            m.add(radialBar(o.c - o.w / 2, safe, 0.15, R * 0.98, 0.09, 0.18));
            m.add(radialBar(o.c + o.w / 2, safe, 0.15, R * 0.98, 0.09, 0.18));
            m.add(arc(o.c - o.w / 2 + 0.08, o.w - 0.16, safe));
          } else if (o.k === 'pillar') {
            // True 3D Volumetric Armored Bumper Blocks jutting inward from tunnel wall!
            const blocksN = Math.max(3, Math.round(o.w * 4));
            const capMat = basic('#fde047');
            for (let b = 0; b < blocksN; b++) {
              const frac = blocksN === 1 ? 0.5 : b / (blocksN - 1);
              const ba = o.c - o.w * 0.44 + o.w * 0.88 * frac;
              const colW = Math.max(0.32, (o.w * PR) / blocksN * 0.92);
              const pillarLen = R * 0.72;
              const blk = box(pillarLen, colW, 0.72, mat);
              const midR = R - pillarLen * 0.5;
              blk.position.set(Math.cos(ba) * midR, Math.sin(ba) * midR, 0);
              blk.rotation.z = ba;
              m.add(blk);
              const cap = box(0.11, colW * 0.95, 0.76, capMat);
              const capR = R - pillarLen;
              cap.position.set(Math.cos(ba) * capR, Math.sin(ba) * capR, 0);
              cap.rotation.z = ba;
              m.add(cap);
            }
            m.add(arc(o.c + o.w / 2 + 0.1, TAU - o.w - 0.2, safe));
          } else if (o.k === 'tri') {
            // 3-Blade Neon Lime Turbine Rotor with glowing central hub
            const t3 = TAU / 3;
            const hubMat = std('#0f172a', { metalness: 0.7, roughness: 0.3 });
            const hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.09, 8, 24), rimMat);
            const hubCore = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.26, 18), hubMat);
            hubCore.rotation.x = Math.PI / 2;
            m.add(hubRing, hubCore);
            for (let b = 0; b < 3; b++) {
              const ba = o.c + b * t3;
              m.add(sector(ba - o.w / 2, o.w, mat));
              m.add(radialBar(ba, rimMat, 0.55, R * 0.98, 0.08, 0.22));
              m.add(arc(ba + o.w / 2 + 0.08, t3 - o.w - 0.16, safe));
            }
          } else {
            // Dual Hot-Magenta Plasma Laser Blades with bright energy cores
            const coreMat = basic('#ffffff');
            m.add(sector(o.c - o.w / 2, o.w, mat), sector(o.c + Math.PI - o.w / 2, o.w, mat));
            m.add(radialBar(o.c, coreMat, 0.1, R * 0.98, 0.1, 0.22));
            m.add(radialBar(o.c + Math.PI, coreMat, 0.1, R * 0.98, 0.1, 0.22));
            m.add(arc(o.c + o.w / 2 + 0.08, Math.PI - o.w - 0.16, safe), arc(o.c + Math.PI + o.w / 2 + 0.08, Math.PI - o.w - 0.16, safe));
          }
          m.add(new THREE.Mesh(new THREE.TorusGeometry(R * 0.99, 0.048, 6, 48), rimMat));
          m.userData = { c0: o.c, mat, safe, baseCol: st.col, baseEm: st.em, safeCol: st.safe };
          scene.add(m);
          walls.set(key, m);
        }
        m.position.z = -(o.z - d) + PZ;
        m.rotation.z = o.c - m.userData.c0;
        // keeps its own vibrant style when safe; flashes bright red-white warning ONLY if lined up to hit!
        const u = m.userData, danger = o === next && me?.alive && tunnelBlocks(o, meA) && o.z - s.d < 22;
        if (danger) {
          u.mat.color.set(Math.floor(tNow / 5) % 2 ? '#ff2a2a' : '#ffd0d0');
          u.mat.emissive.set('#d90000');
          u.mat.emissiveIntensity = 1.15;
        } else {
          u.mat.color.set(u.baseCol);
          u.mat.emissive.set(u.baseEm);
          u.mat.emissiveIntensity = 0.65;
        }
        u.safe.color.set(u.safeCol);
        u.safe.opacity = o === next ? 0.72 + Math.sin(tNow * 0.3) * 0.25 : 0.38;
      });
      walls.forEach((m, key) => { if (!seen.has(key)) { scene.remove(m); m.traverse((x) => { x.geometry?.dispose(); }); walls.delete(key); } });
      gems.begin(); gemGlow.begin(); shieldOrb.begin(); magnetOrb.begin(); boostOrb.begin();
      const meMagOn = me?.alive && me.magnet > s.t;
      s.gems.forEach((g) => {
        if (g.got) return;
        const p = [Math.cos(g.a) * PR, Math.sin(g.a) * PR, -(g.z - d) + PZ];
        if (g.p === 'shield') {
          const m = shieldOrb.next();
          m.position.set(...p);
          m.rotation.z = g.a + Math.PI / 2;
          m.rotation.y = tNow * 0.07;
          m.scale.setScalar(1.22 + Math.sin(tNow * 0.24) * 0.10);
          return;
        }
        if (g.p === 'magnet') { const m = magnetOrb.next(); m.position.set(...p); m.rotation.z = Math.sin(tNow * 0.22) * 0.35; m.rotation.y = tNow * 0.07; return; }
        if (g.p === 'boost') {
          const m = boostOrb.next();
          m.position.set(...p);
          m.rotation.z = tNow * 0.1;
          m.scale.setScalar(1.18 + Math.sin(tNow * 0.3) * 0.12);
          return;
        }
        // when magnet is active, pulled CP coins visually curve & zip straight onto the plane!
        if (meMagOn && g.pull > 0) {
          const pull = Math.min(0.85, g.pull * 0.65);
          const tx = Math.cos(meA) * PR, ty = Math.sin(meA) * PR;
          p[0] += (tx - p[0]) * pull;
          p[1] += (ty - p[1]) * pull;
        }
        const m = gems.next(); m.position.set(...p); m.rotation.y = tNow * 0.09 + g.z * 0.4; m.rotation.z = 0;
        const gl = gemGlow.next(); gl.position.set(...p);
        gl.scale.setScalar((g.pull ? 1.35 : 1) + Math.sin(tNow * 0.22 + g.z) * 0.15);
      });
      gems.end(); gemGlow.end(); shieldOrb.end(); magnetOrb.end(); boostOrb.end();
      bubbles.begin(); magnetAuras.begin(); boostAuras.begin();
      s.planes.forEach((p, i) => {
        const pa = shown[i]?.a ?? p.a;
        const px = Math.cos(pa) * PR, py = Math.sin(pa) * PR;
        const shieldLeft = (p.shieldT || 0) - s.t;
        if (p.alive && (shieldLeft > 0 || p.safeT > 0)) {
          const b = bubbles.next(); b.position.set(px, py, PZ);
          const warnBlink = shieldLeft > 0 && shieldLeft <= 180 && Math.floor(tNow / 6) % 2 === 0;
          b.userData.domeMat.opacity = warnBlink ? 0.07 : 0.22;
          b.userData.ringMat.color.set(warnBlink ? '#fde047' : '#7de8ff');
          b.userData.ringMat.opacity = warnBlink ? 0.45 : 0.88;
          b.userData.frontRing.rotation.z = tNow * 0.08;
        }
        if (p.alive && p.magnet > s.t) {
          const ma = magnetAuras.next();
          ma.position.set(px, py, PZ);
          const pulse = 1 + Math.sin(tNow * 0.35) * 0.14;
          ma.scale.setScalar(pulse);
          ma.rotation.z = tNow * 0.09;
          ma.rotation.y = Math.sin(tNow * 0.12) * 0.3;
        }
        if (p.alive && (p.boostT || 0) > s.t) {
          const ba = boostAuras.next();
          ba.position.set(px, py, PZ);
          ba.rotation.z = pa + Math.PI / 2;
          const flick = 0.85 + Math.sin(tNow * 0.9) * 0.2;
          ba.scale.set(1, 1, flick);
        }
      });
      bubbles.end(); magnetAuras.end(); boostAuras.end();
      // the planes: smoothed, banking into the turn, a trail of light behind
      s.planes.forEach((p, i) => {
        if (!planes[i]) { planes[i] = craftStyle === 'winged-chit' ? wingedChit(SEAT_COLORS[i]) : paperPlane(SEAT_COLORS[i], i === focus ? craftStyle : 'paper'); scene.add(planes[i]); shown[i] = { a: p.a, gems: p.gems, smash: p.smashCount || 0, trail: [] }; }
        const v = shown[i], m = planes[i];
        const ta = p.a + (p.alive ? p.w * TICK * alpha : 0);
        // the plane on this phone is drawn exactly where the game checks it (already smoothed between
        // ticks), so what you see is what hits; other planes, which arrive over the network, are eased
        if (i === focus && p.alive) v.a = wrapAngle(ta);
        else v.a = wrapAngle(v.a + turnTo(ta, v.a) * (1 - Math.exp(-dt * 26)));
        m.position.set(Math.cos(v.a) * PR, Math.sin(v.a) * PR, PZ);
        m.scale.setScalar(isPort ? 1.52 : 1.38);
        m.rotation.set(0, 0, v.a + Math.PI / 2 - p.w * 0.32);
        m.visible = p.alive || Math.floor(tNow / 6) % 2 === 0;
        if (p.gems > v.gems) {
          for (let q = 0; q < 14; q++) { const a = (q / 14) * TAU; sparks.push({ x: m.position.x, y: m.position.y, z: PZ - 0.25, vx: Math.cos(a) * 1.9, vy: Math.sin(a) * 1.9, vz: 2.8, life: 0.55 }); }
        }
        if ((p.smashCount || 0) > (v.smash || 0)) {
          for (let q = 0; q < 24; q++) { const a = (q / 24) * TAU; const spd = 2.0 + (q % 3) * 0.9; sparks.push({ x: m.position.x, y: m.position.y, z: PZ - 0.4, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, vz: 4.2, life: 0.65 }); }
          if (i === focus) shake = Math.max(shake, 0.24);
        }
        if (!p.alive && v.alive !== false && i === focus) shake = 0.4;
        v.alive = p.alive; v.gems = p.gems; v.smash = p.smashCount || 0;
        v.trail.unshift([m.position.x, m.position.y]);
        if (v.trail.length > 16) v.trail.length = 16;
        trails[i].begin();
        if (p.alive) v.trail.forEach(([x, y], q) => { const t = trails[i].next(); t.position.set(x, y, PZ + 0.32 + q * 0.11); t.scale.setScalar(Math.max(0.2, 1 - q * 0.055)); });
        trails[i].end();
      });
      // Hide any extra cached planes/trails left over from lobby preview or larger prior match!
      for (let i = s.planes.length; i < planes.length; i++) {
        if (planes[i]) planes[i].visible = false;
        if (trails[i]) { trails[i].begin(); trails[i].end(); }
      }
      if (s.bumpAt != null && s.bumpAt !== lastBumpAt) {
        lastBumpAt = s.bumpAt;
        const ba = s.bumpA ?? (shown[focus]?.a ?? -Math.PI / 2);
        const bx = Math.cos(ba) * PR, by = Math.sin(ba) * PR;
        for (let q = 0; q < 20; q++) {
          const a = (q / 20) * TAU, spd = 1.9 + (q % 3) * 0.85;
          sparks.push({ x: bx, y: by, z: PZ - 0.15, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, vz: 3.4, life: 0.55 });
        }
        shake = Math.max(shake, 0.28);
      }
      // sparkles from CP coins & obstacle smashes
      spark.begin();
      for (let q = sparks.length - 1; q >= 0; q--) {
        const p = sparks[q];
        p.life -= dt;
        if (p.life <= 0) { sparks.splice(q, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const m = spark.next(); m.position.set(p.x, p.y, p.z); m.scale.setScalar(p.life * 2.1); m.material.opacity = Math.min(1, p.life * 2);
      }
      spark.end();
      // speed lines (supercharged during Turbo Boost!)
      const meBoostOn = me?.alive && (me.boostT || 0) > s.t;
      const fast = meBoostOn ? 1.0 : Math.max(0.18, (sp - 11) / 16);
      streakMat.color.set(meBoostOn ? '#38f9d7' : '#ffffff');
      streakMat.opacity = fast * (meBoostOn ? 0.85 : 0.42);
      streaks.forEach((m) => { const u = m.userData; u.z += sp * dt * (meBoostOn ? 2.6 : 1.5); if (u.z > 5) u.z -= 55; m.visible = fast > 0.02; m.position.set(Math.cos(u.a) * R * 0.9, Math.sin(u.a) * R * 0.9, u.z); });
      // the camera turns with the plane, pulled back cleanly so full tunnel + plane fit comfortably in portrait
      const myA = shown[focus]?.a ?? -Math.PI / 2;
      if (aCam == null) aCam = myA;
      aCam = wrapAngle(aCam + turnTo(myA, aCam) * (1 - Math.exp(-dt * 6)));
      shake = Math.max(0, shake - dt);
      const lean = R * (isPort ? 0.14 : 0.26), sx = shake ? Math.sin(tNow * 2.3) * shake * 0.3 : 0;
      camera.position.set(Math.cos(aCam) * lean + sx, Math.sin(aCam) * lean, isPort ? 6.0 : 4.4);
      camera.rotation.set(0, 0, aCam + Math.PI / 2);
      const fov = (isPort ? 83 : 70) + Math.min(7, (sp - 12) * 0.45) + (meBoostOn ? 8 : 0);
      if (Math.abs(camera.fov - fov) > 0.1) { camera.fov = fov; camera.updateProjectionMatrix(); }
    },
  };
}

export default tunnelView;
