/** The 3D picture of road-dash on the TV (src/arcade/video/views.js picks it). */
import * as THREE from '../../../vendor/three.chitplay.min.js';
import { TAU, basic, box, canvasTex, ease, pool, std } from './common.js?v=20261120-0817';
import { speedOf as roadSpeed } from '../road-dash.js?v=20261120-0817';
import { SEAT_COLORS, TICK } from '../lib.js?v=20261120-0817';
import { selectedGameCosmetic } from '../../game-cosmetics.js?v=20261120-0817';

/* ─── Road Dash: Clean open highway with oncoming cars, SUVs, buses & trucks + CP coins ─── */
const ROAD_MOODS = [
  { sky: '#7ec8ff', ground: '#62a846', fog: '#a6dcff', sun: 1.80, sunY: 9.0, sunCol: '#fff4bd', lights: 0.0 },   // 1: Highway Cruise
  { sky: '#72bdf2', ground: '#7e914e', fog: '#bce2f7', sun: 1.65, sunY: 7.5, sunCol: '#ffe699', lights: 0.15 },  // 2: Fast Lane
  { sky: '#e07b4f', ground: '#686246', fog: '#eba073', sun: 1.35, sunY: 3.8, sunCol: '#ff964f', lights: 0.55 },  // 3: Expressway Sunset
  { sky: '#182042', ground: '#20283a', fog: '#23294d', sun: 0.65, sunY: -2.0, sunCol: '#ff6b8b', lights: 1.0 },  // 4: Midnight Rush
];
const ROAD_HWY_OVERRIDES = {
  sunset: { sky: '#df6b44', ground: '#6a5538', fog: '#f09b6c', sun: 1.45, sunY: 4.0, sunCol: '#ffaa55', lights: 0.55 },
  midnight: { sky: '#121536', ground: '#1a2038', fog: '#1e1b4b', sun: 0.72, sunY: -1.5, sunCol: '#ec4899', lights: 1.0 },
  desert: { sky: '#f6d28b', ground: '#c9974c', fog: '#fbe2a8', sun: 1.9, sunY: 8.5, sunCol: '#fff3a8', lights: 0.05 },
};
const ROAD_VEHICLE_SKINS = {
  gold: { paint: '#f5b82e', top: '#fff2a6', rough: 0.16, metal: 0.78, em: '#784400' },
  cyber: { paint: '#06b6d4', top: '#a855f7', rough: 0.20, metal: 0.52, em: '#0e7490' },
  crimson: { paint: '#dc2626', top: '#fde047', rough: 0.22, metal: 0.42, em: '#7f1d1d' },
  carbon: { paint: '#1f2937', top: '#38bdf8', rough: 0.30, metal: 0.65, em: '#0f172a' },
};

const CAR_PALETTES = ['#ef4444', '#2563eb', '#f59e0b', '#f8fafc', '#10b981'];

function roadView() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(ROAD_MOODS[0].sky);
  scene.fog = new THREE.Fog(ROAD_MOODS[0].fog, 30, 56);
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 85);
  camera.position.set(0, 2.7, 4.7);
  camera.lookAt(0, 0, -6);

  const hemi = new THREE.HemisphereLight('#fff6e0', '#62a846', 1.35);
  const sun = new THREE.DirectionalLight('#ffffff', 1.8);
  sun.position.set(3, 8, 5);
  scene.add(hemi, sun);

  // Clean sun orb high on the distant horizon
  const sunDiscMat = basic('#fff4bd', { transparent: true, opacity: 0.9, fog: false });
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24), sunDiscMat);
  sunDisc.position.set(0, 9.0, -50);
  const sunHaloMat = basic('#ffd27a', { transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const sunHalo = new THREE.Mesh(new THREE.CircleGeometry(5.0, 24), sunHaloMat);
  sunHalo.position.set(0, 9.0, -50.5);
  scene.add(sunDisc, sunHalo);

  // Clean 4-lane highway asphalt stretching far into the horizon
  const roadTex = canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#2d3138'); gr.addColorStop(0.5, '#3e434d'); gr.addColorStop(1, '#2d3138');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 340; k++) {
      g.fillStyle = k % 2 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.08)';
      g.fillRect((k * 37) % w, (k * 61) % h, 3, 4);
    }
    g.fillStyle = '#facc15'; g.fillRect(4, 0, 7, h); g.fillRect(w - 11, 0, 7, h);
    g.fillStyle = '#f8fafc';
    for (let l = 1; l < 4; l++) for (let y = 0; y < h; y += 64) g.fillRect((l * w) / 4 - 3, y, 6, 34);
  }, [1, 10]);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 70), std('#ffffff', { map: roadTex, roughness: 0.64, metalness: 0.06 }));
  road.rotation.x = -Math.PI / 2; road.position.z = -21;
  const groundMat = std(ROAD_MOODS[0].ground, { roughness: 0.95 });
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(60, 70), groundMat);
  grass.rotation.x = -Math.PI / 2; grass.position.set(0, -0.02, -21);

  const kerbTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#dc2626'; g.fillRect(0, 0, w, h / 2); }, [1, 35]);
  const kerbs = [-1, 1].map((side) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.09, 70), std('#ffffff', { map: kerbTex }));
    m.position.set(side * 2.40, 0.045, -21);
    return m;
  });
  scene.add(grass, road, ...kerbs);

  const laneGlowMat = basic('#ffd23f', { transparent: true, opacity: 0.09, depthWrite: false });
  const laneGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 16), laneGlowMat);
  laneGlow.rotation.x = -Math.PI / 2; laneGlow.position.set(0, 0.014, -5.5);
  scene.add(laneGlow);

  const laneX = (l) => (l - 1.5) * 1.1;
  const zOf = (x) => -(x - 110) / 52;

  // Clean roadside-only scenery (trees, roadside shops, slim lamps) — zero overhead clutter!
  const leaf = std('#2e8b3c', { roughness: 0.85 }), leaf2 = std('#43a047', { roughness: 0.85 }), trunkMat = std('#6b4423');
  const trees = pool(scene, () => {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.80, 8), trunkMat); trunk.position.y = 0.40;
    const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 8), leaf); c1.position.set(0, 1.0, 0);
    const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), leaf2); c2.position.set(0.24, 0.84, 0.12);
    t.add(trunk, c1, c2); return t;
  });
  const shopCols = ['#e8742a', '#2563eb', '#dc2626', '#16a34a', '#9333ea', '#eab308'];
  const shopSigns = ['CHAI', 'SAMOSA', 'SWEETS', 'DHABA', 'MOBILE', 'PAAN'];
  const signTex = shopSigns.map((t, k) => canvasTex(128, 36, (g, w, h) => {
    g.fillStyle = shopCols[k]; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.font = '900 20px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(t, w / 2, h / 2 + 1);
  }));
  let shopN = 0;
  const shops = pool(scene, () => {
    const k = shopN++ % shopSigns.length;
    const g = new THREE.Group();
    const body = box(1.4, 1.25, 1.0, std(['#f2e2c4', '#e5cfa8', '#f7edd8'][k % 3], { roughness: 0.9 }));
    body.position.y = 0.62;
    const awning = box(1.5, 0.07, 0.52, std(shopCols[k]));
    awning.position.set(0, 0.88, 0.58); awning.rotation.x = 0.28;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.30), basic('#ffffff', { map: signTex[k] }));
    sign.position.set(0, 1.12, 0.51);
    g.add(body, awning, sign); return g;
  });
  const bulbMat = basic('#fff4bf');
  const glowMat = basic('#ffd27a', { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const poles = pool(scene, () => {
    const g = new THREE.Group();
    const p = box(0.06, 2.0, 0.06, std('#475569', { metalness: 0.6 })); p.position.y = 1.0;
    const arm = box(0.55, 0.04, 0.04, std('#475569', { metalness: 0.6 })); arm.position.set(0.28, 2.0, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), bulbMat); bulb.position.set(0.54, 1.96, 0);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.40, 10, 8), glowMat); glow.position.copy(bulb.position);
    g.add(p, arm, bulb, glow); return g;
  });

  // Shared vehicle materials
  const autoYellow = std('#facc15', { roughness: 0.35, metalness: 0.15 }), canvasMat = std('#18181b', { roughness: 0.88 }), chrome = std('#e2e8f0', { metalness: 0.85, roughness: 0.2 });
  const rubber = std('#111111', { roughness: 0.9 }), glassMat = std('#93c5fd', { metalness: 0.3, roughness: 0.08 });
  const headlightMat = basic('#fff9c4');
  const taillightMat = basic('#ff2a2a');
  const beamMat = basic('#fff7c2', { transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false });

  const makeWheel = (r = 0.13) => {
    const w = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.34, 8, 16), rubber);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, r * 0.45, 10), chrome); hub.rotation.x = Math.PI / 2;
    w.add(tyre, hub); w.rotation.y = Math.PI / 2; return w;
  };

  // Player's Indian Auto-Rickshaw
  const rickshaw = (color) => {
    const g = new THREE.Group();
    const paint = std(color, { roughness: 0.28, metalness: 0.22 });
    const tub = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.44, 6, 14), paint);
    tub.rotation.x = Math.PI / 2; tub.scale.set(1, 1, 0.78); tub.position.set(0, 0.36, 0.05);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), paint);
    nose.scale.set(1, 0.9, 1.25); nose.position.set(0, 0.36, -0.40);
    const bumper = box(0.52, 0.05, 0.06, chrome); bumper.position.set(0, 0.22, -0.58);
    const floor = box(0.58, 0.05, 0.72, std('#27272a')); floor.position.set(0, 0.20, 0.08);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.74, 16, 1, true, -Math.PI / 2, Math.PI), canvasMat);
    hood.rotation.x = Math.PI / 2; hood.rotation.z = Math.PI / 2; hood.scale.set(1, 1, 0.85); hood.position.set(0, 0.56, 0.08);
    hood.material.side = THREE.DoubleSide;
    const topMat = std('#facc15', { roughness: 0.35, metalness: 0.15 });
    const top = box(0.52, 0.05, 0.76, topMat); top.position.set(0, 0.83, 0.08);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.27), std('#bae6fd', { transparent: true, opacity: 0.6 })); glass.position.set(0, 0.62, -0.30); glass.rotation.x = -0.25;
    const frame = box(0.52, 0.035, 0.035, chrome); frame.position.set(0, 0.77, -0.30);
    const bar = box(0.44, 0.025, 0.025, chrome); bar.position.set(0, 0.50, -0.36);
    const mirrors = [-1, 1].map((k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), chrome); m.position.set(k * 0.28, 0.68, -0.32); return m; });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), headlightMat); lamp.position.set(0, 0.42, -0.62);
    const tail = [-1, 1].map((k) => { const t = box(0.075, 0.045, 0.025, taillightMat); t.position.set(k * 0.21, 0.38, 0.46); return t; });
    const w1 = makeWheel(0.11); w1.position.set(0, 0.13, -0.43);
    const w2 = makeWheel(0.11); w2.position.set(0.32, 0.13, 0.30);
    const w3 = makeWheel(0.11); w3.position.set(-0.32, 0.13, 0.30);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.8, 12, 1, true), beamMat);
    beam.rotation.x = Math.PI / 2; beam.position.set(0, 0.12, -2.0);
    const flameOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.95, 10, 1, true),
      basic('#38f9d7', { transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    flameOuter.rotation.x = Math.PI / 2;
    flameOuter.position.set(0, 0.28, 0.92);
    const flameCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.10, 0.68, 8, 1, true),
      basic('#fde047', { transparent: true, opacity: 0.92, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    flameCore.rotation.x = Math.PI / 2;
    flameCore.position.set(0, 0.28, 0.78);
    const boostFlame = new THREE.Group();
    boostFlame.add(flameOuter, flameCore);
    boostFlame.visible = false;
    g.add(tub, nose, bumper, floor, hood, top, glass, frame, bar, ...mirrors, lamp, ...tail, w1, w2, w3, beam, boostFlame);
    g.userData = { wheels: [w1, w2, w3], lamp, beam, boostFlame, paint, topMat, baseColor: color };
    return g;
  };
  const carts = [], shownY = [], shownX = [];

  // Sleek Oncoming 3D Racing Cars (low wide stance, racing stripe, rear spoiler, glowing LED headlights facing +Z!)
  const things = [
    pool(scene, () => {
      const g = new THREE.Group();
      const paint = std('#ef4444', { roughness: 0.20, metalness: 0.52 });
      const stripeMat = basic('#ffffff');
      const carbon = std('#18181b', { roughness: 0.45, metalness: 0.35 });
      const body = box(0.88, 0.28, 1.76, paint); body.position.set(0, 0.24, 0);
      const hoodSlope = box(0.84, 0.14, 0.56, paint); hoodSlope.position.set(0, 0.34, 0.46); hoodSlope.rotation.x = 0.22;
      const cabin = box(0.72, 0.25, 0.80, paint); cabin.position.set(0, 0.49, -0.08);
      const fWind = box(0.68, 0.22, 0.06, glassMat); fWind.position.set(0, 0.48, 0.34); fWind.rotation.x = -0.40;
      const sWind = box(0.74, 0.18, 0.64, glassMat); sWind.position.set(0, 0.48, -0.08);
      // Center racing stripe across hood & roof
      const stripe = box(0.14, 0.015, 1.66, stripeMat); stripe.position.set(0, 0.39, 0.02);
      const roofStripe = box(0.14, 0.015, 0.78, stripeMat); roofStripe.position.set(0, 0.625, -0.08);
      // Rear GT racing spoiler wing!
      const wing = box(0.88, 0.04, 0.16, carbon); wing.position.set(0, 0.54, -0.78);
      const stL = box(0.05, 0.18, 0.08, carbon); stL.position.set(-0.28, 0.44, -0.78);
      const stR = stL.clone(); stR.position.x = 0.28;
      // Front splitter, dark grille & bright glowing LED headlights facing +Z!
      const splitter = box(0.92, 0.06, 0.10, carbon); splitter.position.set(0, 0.12, 0.88);
      const grille = box(0.46, 0.10, 0.04, carbon); grille.position.set(0, 0.22, 0.88);
      const hlL = box(0.20, 0.08, 0.05, headlightMat); hlL.position.set(-0.30, 0.26, 0.88);
      const hlR = hlL.clone(); hlR.position.x = 0.30;
      [[-0.44, 0.56], [0.44, 0.56], [-0.44, -0.56], [0.44, -0.56]].forEach(([wx, wz]) => {
        const w = makeWheel(0.14); w.position.set(wx, 0.14, wz); g.add(w);
      });
      g.add(body, hoodSlope, cabin, fWind, sWind, stripe, roofStripe, wing, stL, stR, splitter, grille, hlL, hlR);
      g.userData = { paint };
      return g;
    }),
  ];

  // Gleaming 3D Golden "CP" Coins
  const cpCoinTex = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w * 0.4, h * 0.36, 6, w / 2, h / 2, w / 2);
    gr.addColorStop(0, '#fff9d6'); gr.addColorStop(0.5, '#ffd23f'); gr.addColorStop(1, '#b87d00');
    g.fillStyle = gr; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, TAU); g.fill();
    g.strokeStyle = '#fff1a6'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 12, 0, TAU); g.stroke();
    g.fillStyle = '#704500'; g.font = '900 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('CP', w / 2, h / 2 + 3);
  });
  const coinEdgeMat = std('#e6a800', { metalness: 0.85, roughness: 0.2 });
  const coinFaceMat = std('#ffffff', { map: cpCoinTex, metalness: 0.65, roughness: 0.24, emissive: '#6e4900', emissiveIntensity: 0.34 });
  const coins = pool(scene, () => new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.055, 22), [coinEdgeMat, coinFaceMat, coinFaceMat]));
  const coinGlow = pool(scene, () => new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), basic('#ffe680', { transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false })));

  // Rare 3D power-ups: red horseshoe Magnet + real 3D beveled heraldic Shield
  const powerMag = pool(scene, () => {
    const g = new THREE.Group();
    const red = std('#e0322b', { emissive: '#4a0a08' }), tip = std('#d8d8d8', { metalness: 0.8, roughness: 0.3 });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 8, 16, Math.PI), red); arc.rotation.z = Math.PI;
    const l = box(0.12, 0.2, 0.12, red); l.position.set(-0.18, 0.1, 0);
    const r = l.clone(); r.position.x = 0.18;
    const t1 = box(0.13, 0.08, 0.13, tip); t1.position.set(-0.18, 0.22, 0);
    const t2 = t1.clone(); t2.position.x = 0.18;
    g.add(arc, l, r, t1, t2); return g;
  });
  const shieldGeo = (() => {
    const pts = [[0, 0.32], [0.24, 0.24], [0.22, -0.02], [0.12, -0.20], [0, -0.32], [-0.12, -0.20], [-0.22, -0.02], [-0.24, 0.24]];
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
  const powerHelm = pool(scene, () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(shieldGeo, std('#1d9bf0', { metalness: 0.72, roughness: 0.2, emissive: '#064e8a', emissiveIntensity: 0.45 }));
    const crossV = box(0.06, 0.36, 0.15, std('#ffd23f', { metalness: 0.85, roughness: 0.2 }));
    const crossH = box(0.28, 0.06, 0.15, std('#ffd23f', { metalness: 0.85, roughness: 0.2 }));
    crossH.position.y = 0.06;
    g.add(body, crossV, crossH); return g;
  });
  const powerGlow = pool(scene, () => new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), basic('#ffffff', { transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })));

  const bubbleMat = basic('#38bdf8', { transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false });
  const bubbles = [];
  const magnetMat = basic('#ff5a4a', { transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false });
  const magnetRings = [];
  const shadowMat = basic('#000000', { transparent: true, opacity: 0.28, depthWrite: false });
  const shadows = [];
  const waveMat = basic('#38bdf8', { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const smashWave = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 8, 28), waveMat);
  smashWave.rotation.x = Math.PI / 2; smashWave.visible = false;
  scene.add(smashWave);

  // Subtle high-speed wind lines only once speed ramps high!
  const streakMat = basic('#e0f2fe', { transparent: true, opacity: 0, depthWrite: false });
  const streaks = Array.from({ length: 14 }, (_, i) => {
    const m = box(0.022, 0.022, 1.6, streakMat);
    m.userData = { x: (i % 2 ? -1 : 1) * (2.6 + (i % 3) * 0.45), y: 0.4 + (i % 3) * 0.5, z: -(i * 2.4) % 32 };
    scene.add(m); return m;
  });

  const puffs = [];
  const puff = pool(scene, () => new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), basic('#ffffff', { transparent: true, depthWrite: false })));
  const add = (x, y, z, vx, vy, vz, life, size, color) => puffs.push({ x, y, z, vx, vy, vz, life, max: life, size, color });

  let dShown = null, camX = 0, camZ = 0, shake = 0, lastSmashAt = -99, lastBumpAt = -99, waveT = 0;
  const lastCoins = [], lastAlive = [];
  const want = new THREE.Color();

  return {
    scene, camera,
    update(s, dt, alpha = 0, focus = 0) {
      if (!s.carts[focus]) focus = 0;
      const tNow = s.t + alpha;
      const v = roadSpeed(s.dist);
      if (dShown == null || Math.abs(s.dist - dShown) > 220) dShown = s.dist;
      dShown += v * dt;
      dShown += (s.dist + v * TICK * alpha - dShown) * (1 - Math.exp(-dt * 10));
      const d = dShown;

      const lv = s.level || 1;
      const hwyStyle = selectedGameCosmetic('road-dash', 'highway')?.style;
      const mood = (hwyStyle && ROAD_HWY_OVERRIDES[hwyStyle]) || ROAD_MOODS[Math.min(ROAD_MOODS.length, lv) - 1];
      const k = 1 - Math.exp(-dt * 1.4);
      scene.background.lerp(want.set(mood.sky), k);
      scene.fog.color.lerp(want.set(mood.fog), k);
      groundMat.color.lerp(want.set(mood.ground), k);
      sun.intensity = ease(sun.intensity, mood.sun, k);
      glowMat.opacity = ease(glowMat.opacity, mood.lights * 0.40, k);
      sunDisc.position.y = ease(sunDisc.position.y, mood.sunY, k);
      sunHalo.position.y = sunDisc.position.y;
      sunDiscMat.color.lerp(want.set(mood.sunCol), k);
      sunHaloMat.color.lerp(want.set(mood.sunCol), k);
      sunDisc.visible = sunDisc.position.y > -1.0;
      sunHalo.visible = sunDisc.visible;

      roadTex.offset.y = (d / 250) % 1;
      kerbTex.offset.y = (d / 125) % 1;

      // Clean roadside-only scenery (zero overhead boards/arches!)
      trees.begin(); shops.begin(); poles.begin();
      for (let q = 0; q < 12; q++) {
        const z = -((q * 4.6 + (d / 52)) % 55.2) + 6;
        [-1, 1].forEach((side) => {
          const x = side * 3.35;
          if (lv === 1) {
            trees.next().position.set(x + (q % 2) * 0.55 * side, 0, z);
          } else if (lv === 2) {
            const sh = shops.next(); sh.position.set(side * 3.7, 0, z); sh.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          } else {
            if (q % 2 === 0) trees.next().position.set(x + side * 1.1, 0, z);
            else { const sh = shops.next(); sh.position.set(side * 4.0, 0, z); sh.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; }
          }
          if (q % 2 === 0) { const pl = poles.next(); pl.position.set(side * 2.65, 0, z + 1.5); pl.rotation.y = side > 0 ? Math.PI : 0; }
        });
      }
      trees.end(); shops.end(); poles.end();

      // ONLY oncoming vehicles — clean highway asphalt with ZERO red warning patches or pothole circles!
      const me = s.carts[focus];
      things.forEach(p => p.begin());
      s.things.forEach((t) => {
        const x = t.x - (v + (t.v || 0)) * TICK * alpha;
        const z = zOf(x);
        if (z > 2.2 || z < -48) return;
        const m = things[0].next();
        const bounce = Math.abs(Math.sin(tNow * 0.45 + t.l)) * 0.022;
        m.position.set(laneX(t.l), bounce, z);
        m.rotation.y = 0; // Oncoming racing car faces +Z straight toward the player!
        if (m.userData?.paint) m.userData.paint.color.set(CAR_PALETTES[(t.col || 0) % CAR_PALETTES.length]);
      });
      things.forEach(p => p.end());

      if (s.bumpAt != null && s.bumpAt !== lastBumpAt) {
        lastBumpAt = s.bumpAt;
        const bx = laneX(((s.bumpY ?? 154) - 76) / 78), bz = zOf(s.bumpX ?? 115);
        shake = Math.max(shake, 0.30);
        for (let q = 0; q < 18; q++) {
          const a = Math.random() * TAU, sp = 1.8 + Math.random() * 2.4;
          add(bx, 0.45, bz, Math.cos(a) * sp, 0.9 + Math.random() * 1.8, Math.sin(a) * sp, 0.45, 1.05, q % 2 ? '#ff9a3d' : '#fff08a');
        }
      }
      if (s.smashAt != null && s.smashAt !== lastSmashAt) {
        lastSmashAt = s.smashAt;
        const sx = laneX(s.smashL ?? (me?.l || 1)), sz = zOf(s.smashX ?? (me?.x || 110));
        smashWave.position.set(sx, 0.35, sz);
        waveT = 0.36;
        shake = Math.max(shake, 0.32);
        for (let q = 0; q < 20; q++) {
          const a = Math.random() * TAU, sp = 1.6 + Math.random() * 2.4;
          add(sx, 0.55, sz, Math.cos(a) * sp, 1.0 + Math.random() * 2.2, Math.sin(a) * sp, 0.52, 1.1, q % 2 ? '#38bdf8' : '#ffd23f');
        }
      }
      if (waveT > 0) {
        waveT = Math.max(0, waveT - dt);
        const f = 1 - waveT / 0.36;
        smashWave.visible = true;
        smashWave.scale.setScalar(1 + f * 3.2);
        waveMat.opacity = (waveT / 0.36) * 0.85;
      } else smashWave.visible = false;

      coins.begin(); coinGlow.begin();
      s.coins.forEach((c) => {
        const x = c.x - v * TICK * alpha;
        const z = zOf(x);
        if (z > 2.0 || z < -48) return;
        const cl = c.y != null ? (c.y - 76) / 78 : c.l;
        const m = coins.next();
        m.position.set(laneX(cl), 0.40 + Math.sin(tNow * 0.15 + c.x) * 0.05, z);
        m.rotation.set(Math.PI / 2, 0, tNow * 0.13);
        const gl = coinGlow.next(); gl.position.copy(m.position); gl.scale.setScalar(s.rush > 0 ? 1.3 : 1);
      });
      coins.end(); coinGlow.end();

      powerMag.begin(); powerHelm.begin(); powerGlow.begin();
      (s.powers || []).forEach((p) => {
        const x = p.x - v * TICK * alpha;
        const z = zOf(x);
        if (z > 2.0 || z < -48) return;
        const m = (p.p === 'magnet' ? powerMag : powerHelm).next();
        m.position.set(laneX(p.l), 0.50 + Math.sin(tNow * 0.12) * 0.08, z);
        m.rotation.y = tNow * 0.08;
        const gl = powerGlow.next(); gl.position.copy(m.position); gl.material.color.set(p.p === 'magnet' ? '#ff7a6a' : '#38bdf8');
      });
      powerMag.end(); powerHelm.end(); powerGlow.end();

      const vehStyle = selectedGameCosmetic('road-dash', 'vehicle')?.style || 'classic';
      const vehSkin = ROAD_VEHICLE_SKINS[vehStyle] || null;
      s.carts.forEach((c, i) => {
        if (!carts[i]) { carts[i] = rickshaw(SEAT_COLORS[i]); scene.add(carts[i]); shownY[i] = c.y; shownX[i] = c.x; }
        const m = carts[i];
        if (i === focus && m.userData.paint && m.userData.appliedSkin !== vehStyle) {
          m.userData.appliedSkin = vehStyle;
          if (vehSkin) {
            m.userData.paint.color.set(vehSkin.paint);
            m.userData.paint.roughness = vehSkin.rough;
            m.userData.paint.metalness = vehSkin.metal;
            m.userData.paint.emissive.set(vehSkin.em);
            m.userData.paint.emissiveIntensity = 0.28;
            m.userData.topMat?.color.set(vehSkin.top);
          } else {
            m.userData.paint.color.set(m.userData.baseColor);
            m.userData.paint.roughness = 0.28;
            m.userData.paint.metalness = 0.22;
            m.userData.paint.emissive.set('#000000');
            m.userData.paint.emissiveIntensity = 0;
            m.userData.topMat?.color.set('#facc15');
          }
        }
        shownY[i] += (c.y - shownY[i]) * (1 - Math.exp(-dt * 20));
        shownX[i] += (c.x - shownX[i]) * (1 - Math.exp(-dt * 14));
        const lane = (shownY[i] - 76) / 78;
        const steerDelta = laneX(c.l) - laneX(lane);
        m.visible = true;
        m.position.set(laneX(lane), c.alive ? Math.abs(Math.sin(tNow * 0.45 + i)) * 0.02 : 0, zOf(shownX[i]));

        if (s.extra) {
          if (!shadows[i]) { shadows[i] = new THREE.Mesh(new THREE.CircleGeometry(0.44, 16), shadowMat); shadows[i].rotation.x = -Math.PI / 2; scene.add(shadows[i]); }
          shadows[i].position.set(m.position.x, 0.014, m.position.z); shadows[i].visible = c.alive;
          if (!bubbles[i]) { bubbles[i] = new THREE.Mesh(new THREE.SphereGeometry(0.78, 18, 12), bubbleMat); scene.add(bubbles[i]); }
          bubbles[i].visible = c.alive && c.shield > 0; bubbles[i].position.set(m.position.x, m.position.y + 0.45, m.position.z); bubbles[i].scale.setScalar(1 + Math.sin(tNow * 0.32) * 0.05);
          bubbleMat.opacity = c.shield > 0 && c.shield < 120 && Math.floor(tNow / 8) % 2 ? 0.08 : 0.28;
          if (!magnetRings[i]) { magnetRings[i] = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 6, 32), magnetMat); magnetRings[i].rotation.x = -Math.PI / 2; scene.add(magnetRings[i]); }
          magnetRings[i].visible = c.alive && c.magnet > 0; magnetRings[i].position.set(m.position.x, 0.05, m.position.z); magnetRings[i].scale.setScalar(1 + ((tNow * 0.03) % 1) * 0.85);
          magnetMat.opacity = c.magnet < 120 && Math.floor(tNow / 8) % 2 ? 0.06 : 0.28;
        }

        const isBoost = !!(c.alive && c.boost);
        const bankRoll = c.alive ? Math.max(-0.24, Math.min(0.24, -steerDelta * 0.32)) : 0.52;
        m.rotation.set(isBoost ? 0.075 : 0, steerDelta * -0.42, bankRoll);
        m.userData.wheels.forEach((w) => { w.rotation.x += dt * (c.alive ? (v * (isBoost ? 1.65 : 1)) / 24 : 0); });
        m.userData.lamp.material.color.set(mood.lights > 0.4 ? '#fffbe0' : '#fff6c0');
        if (m.userData.beam) m.userData.beam.material.opacity = (isBoost ? 0.24 : 0.06) + mood.lights * 0.22;
        if (m.userData.boostFlame) {
          m.userData.boostFlame.visible = isBoost;
          if (isBoost) {
            const flick = 0.85 + Math.sin(tNow * 1.4 + i) * 0.24;
            m.userData.boostFlame.scale.set(1, 1, flick);
          }
        }
        if (isBoost && Math.random() < 0.72) {
          add(m.position.x + (Math.random() - 0.5) * 0.22, 0.22, m.position.z + 0.65, (Math.random() - 0.5) * 0.35, 0.22, 2.4, 0.34, 0.95, Math.random() < 0.5 ? '#38f9d7' : '#fb923c');
        } else if (c.alive && Math.random() < 0.28) {
          add(m.position.x + 0.14, 0.16, m.position.z + 0.48, (Math.random() - 0.5) * 0.2, 0.25, 0.65, 0.5, 0.72, '#d4d4d8');
        }
        if (c.coins > (lastCoins[i] ?? c.coins)) for (let q = 0; q < 10; q++) {
          const a = (q / 10) * TAU; add(m.position.x, m.position.y + 0.55, m.position.z - 0.25, Math.cos(a) * 1.2, Math.sin(a) * 1.2 + 0.5, 0, 0.42, 0.62, '#ffe066');
        }
        if (lastAlive[i] && !c.alive) {
          for (let q = 0; q < 14; q++) add(m.position.x, 0.45, m.position.z - 0.2, (Math.random() - 0.5) * 1.6, 0.7 + Math.random() * 1.1, (Math.random() - 0.5) * 0.9, 1.0, 1.7, q % 3 ? '#52525b' : '#ff7b29');
          if (i === focus) shake = 0.42;
        }
        lastCoins[i] = c.coins; lastAlive[i] = c.alive;
      });
      // Hide any extra cached rickshaws/effects left over from lobby preview or larger prior match!
      for (let i = s.carts.length; i < carts.length; i++) {
        if (carts[i]) carts[i].visible = false;
        if (shadows[i]) shadows[i].visible = false;
        if (bubbles[i]) bubbles[i].visible = false;
        if (magnetRings[i]) magnetRings[i].visible = false;
      }

      if (me) {
        laneGlow.position.x = ease(laneGlow.position.x, laneX(me.l), 1 - Math.exp(-dt * 14));
        laneGlow.position.z = zOf(shownX[focus] ?? me.x) - 5.5;
        laneGlow.visible = me.alive;
      }

      puff.begin();
      for (let q = puffs.length - 1; q >= 0; q--) {
        const p = puffs[q];
        p.life -= dt;
        if (p.life <= 0) { puffs.splice(q, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const m = puff.next(); m.position.set(p.x, p.y, p.z); m.scale.setScalar(p.size * (1.5 - p.life / p.max)); m.material.opacity = 0.65 * (p.life / p.max); m.material.color.set(p.color);
      }
      puff.end();

      // Speed wind lines ramp in smoothly as your speed climbs — supercharged during Nitro Boost!
      const meBoost = !!(me?.alive && me.boost);
      const fast = meBoost ? 1 : Math.min(1, Math.max(0, (v - 340) / 360));
      streakMat.color.set(meBoost ? '#38f9d7' : '#e0f2fe');
      streakMat.opacity = fast * (meBoost ? 0.78 : 0.5);
      streaks.forEach((m) => {
        const u = m.userData;
        u.z += (v / 44) * dt * (meBoost ? 2.6 : 1.5);
        if (u.z > 5) u.z -= 32;
        m.visible = fast > 0.05;
        m.position.set(u.x, u.y, u.z);
      });

      const isPort = camera.aspect < 1;
      camX = ease(camX, me ? laneX((shownY[focus] - 76) / 78) * 0.40 : 0, 1 - Math.exp(-dt * 5));
      const targetCamZ = me ? zOf(shownX[focus] ?? me.x) * 0.42 : 0;
      camZ = ease(camZ, targetCamZ, 1 - Math.exp(-dt * 5));
      shake = Math.max(0, shake - dt);
      camera.position.set(camX + (shake ? Math.sin(tNow * 2.9) * shake * 0.24 : 0), isPort ? 3.85 : 2.75, (isPort ? 5.85 : 4.7) + camZ);
      camera.lookAt(camX * 0.50, isPort ? 0.12 : 0.05, (isPort ? -7.2 : -5.5) + camZ * 0.7);
      const wantFov = (isPort ? 70 : 58) + Math.min(9, fast * 9) + (meBoost ? 7 : 0);
      if (Math.abs(camera.fov - wantFov) > 0.1) { camera.fov = wantFov; camera.updateProjectionMatrix(); }
    },
  };
}

export default roadView;
