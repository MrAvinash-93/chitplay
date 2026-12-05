/** The 3D picture of flying-chit on the TV (src/arcade/video/views.js picks it). */
import * as THREE from '../../../vendor/three.chitplay.min.js';
import { FLYING_CHIT_PALETTES, TAU, basic, box, canvasTex, ease, pool, std } from './common.js?v=20261120-0817';
import { SEAT_COLORS, TICK } from '../lib.js?v=20261120-0817';
import { selectedGameCosmetic } from '../../game-cosmetics.js?v=20261120-0817';
import { GRAZE as FLY_GRAZE, placeAt, speedAt } from '../flying-chit.js?v=20261120-0817';

/* ─── Flying Chit: Tunnel-Race-grade 3D Origami Winged Chit, CP Coins, Rare Shield/Magnet & Sunlit Classroom ─── */
const FLY_MOODS = [
  { sky: '#a8dcff', fog: '#c8e8ff', hemi: 1.45, sun: 1.75, tubes: 0.25, wall: '#ffffff', shaft: 0.16 },  // 1: Morning class
  { sky: '#bce4ff', fog: '#d4ecfc', hemi: 1.45, sun: 1.70, tubes: 0.30, wall: '#ffffff', shaft: 0.14 },  // 2: Fans on
  { sky: '#ffe0a8', fog: '#f5d8aa', hemi: 1.30, sun: 1.50, tubes: 0.50, wall: '#fff0d8', shaft: 0.18 },  // 3: Swinging bangles (golden afternoon)
  { sky: '#ffad75', fog: '#e6b189', hemi: 1.10, sun: 1.15, tubes: 0.80, wall: '#f2d0b6', shaft: 0.12 },  // 4: Paper storm (sunset)
  { sky: '#141b3d', fog: '#1b2248', hemi: 0.82, sun: 0.45, tubes: 1.80, wall: '#8f9ac2', shaft: 0.03 },  // 5: Night class
];

function flyingView() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(FLY_MOODS[0].sky);
  scene.fog = new THREE.Fog(FLY_MOODS[0].fog, 20, 62);
  const camera = new THREE.PerspectiveCamera(66, 1.6, 0.1, 130);

  const hemi = new THREE.HemisphereLight('#ffffff', '#c9a46b', 1.45);
  const sun = new THREE.DirectionalLight('#fff6e0', 1.75);
  sun.position.set(-4, 7, 4);
  const rimLight = new THREE.DirectionalLight('#bae6fd', 0.65);
  rimLight.position.set(4, -2, -5);
  scene.add(hemi, sun, rimLight);

  // Compact, tight Tunnel-Race-style classroom corridor proportions so BOTH walls & every bangle fit cleanly on portrait phones!
  const X = 1.85, Y = 1.42, LEN = 160;
  const Z = (z) => -(z) * 0.9;

  // Polished warm classroom wooden floor
  const floorTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9e6e3f'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { g.fillStyle = x % 64 ? '#8d6034' : '#ad7949'; g.fillRect(x, 0, 30, h); }
    g.strokeStyle = 'rgba(40,20,5,.42)'; g.lineWidth = 2;
    for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  }, [4, 30]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(5.8, LEN), std('#ffffff', { map: floorTex, roughness: 0.72, metalness: 0.06 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -2.15, -LEN / 2 + 8);

  // Classroom corridor walls with sunlit windows & chalk blackboards
  const wallTex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#f2e8d2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8b5b34'; g.fillRect(0, h - 46, w, 46);
    g.fillStyle = '#6d4525'; g.fillRect(0, h - 50, w, 5);
    g.fillStyle = '#8fd3ff'; g.fillRect(28, 34, 180, 128);
    g.fillStyle = 'rgba(255,255,255,.58)'; g.fillRect(42, 44, 30, 108);
    g.fillStyle = '#ffffff'; g.fillRect(24, 30, 188, 6); g.fillRect(24, 160, 188, 8); g.fillRect(24, 30, 6, 136); g.fillRect(206, 30, 6, 136); g.fillRect(115, 30, 6, 136); g.fillRect(24, 96, 188, 5);
    g.fillStyle = '#5a3a20'; g.fillRect(262, 40, 222, 124);
    g.fillStyle = '#224938'; g.fillRect(268, 46, 210, 112);
    g.strokeStyle = 'rgba(255,255,255,.78)'; g.fillStyle = 'rgba(255,255,255,.82)'; g.lineWidth = 2;
    g.font = '700 20px system-ui, sans-serif'; g.fillText('2 + 2 = 4', 284, 80); g.fillText('CHITPLAY ★', 284, 116);
    g.fillStyle = '#d9cfb8'; g.fillRect(262, 164, 222, 6);
  }, [LEN / 12, 1]);
  const wallTexR = wallTex.clone(); wallTexR.needsUpdate = true;
  const wallMat = std('#ffffff', { map: wallTex, roughness: 0.92 });
  const wallMatR = std('#ffffff', { map: wallTexR, roughness: 0.92 });
  const walls = [-1, 1].map((side) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(LEN, 4.6), side < 0 ? wallMat : wallMatR);
    m.rotation.y = -side * Math.PI / 2;
    m.position.set(side * 2.85, 0.1, -LEN / 2 + 8);
    return m;
  });

  const ceilTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,110,95,.32)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  }, [5, LEN / 2]);
  const ceilMat = std('#ffffff', { map: ceilTex, roughness: 1 });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(5.8, LEN), ceilMat);
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 2.35, -LEN / 2 + 8);
  scene.add(floor, ceil, ...walls);

  // Volumetric sunlit floor light patches streaming from classroom windows!
  const shaftMat = basic('#fff7d6', { transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false });
  const shafts = pool(scene, () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.0), shaftMat);
    m.rotation.x = -Math.PI / 2; m.position.y = -2.13;
    return m;
  });

  const tubeMat = basic('#fffbe8');
  const tubes = pool(scene, () => box(0.16, 0.05, 2.0, tubeMat));
  const deskTop = std('#a8733e'), deskLeg = std('#4a3322'), bench = std('#7c5130');
  const desks = pool(scene, () => {
    const d = new THREE.Group();
    const top = box(1.15, 0.10, 0.78, deskTop); top.position.y = 0.46;
    const l1 = box(0.08, 0.46, 0.08, deskLeg); l1.position.set(-0.5, 0.23, 0);
    const l2 = l1.clone(); l2.position.x = 0.5;
    const seat = box(1.08, 0.06, 0.32, bench); seat.position.set(0, 0.28, 0.55);
    d.add(top, l1, l2, seat); return d;
  });

  // Sculpted 3D Origami Winged Chit (ruled notebook paper + golden wax crest + multi-panel feathered wings + tail thruster!)
  const notePaperTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff9e8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(59, 130, 246, .28)'; g.lineWidth = 3;
    for (let y = 24; y < h; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(239, 68, 68, .38)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(42, 0); g.lineTo(42, h); g.stroke();
    // Crisp folded envelope diagonal crease
    g.strokeStyle = 'rgba(120, 82, 42, .24)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w / 2, h * 0.56); g.lineTo(w, 0); g.stroke();
  });

  const makeHeroChit = (color, style = 'classic') => {
    const grp = new THREE.Group();
    const paperMat = std('#ffffff', { map: notePaperTex, roughness: 0.48, metalness: 0.08 });
    const trimMat = std(color, { roughness: 0.25, metalness: 0.45, emissive: color, emissiveIntensity: 0.25 });
    const goldMat = std('#ffd23f', { roughness: 0.20, metalness: 0.82, emissive: '#8a5a00', emissiveIntensity: 0.32 });
    const wingMat = std('#ffffff', { side: THREE.DoubleSide, roughness: 0.38, metalness: 0.14 });

    // Sculpted aerodynamic folded envelope fuselage (tapered origami nose + sleek body)
    const body = box(0.46, 0.085, 0.44, paperMat);
    const noseGeo = new THREE.BufferGeometry();
    noseGeo.setAttribute('position', new THREE.Float32BufferAttribute([
      -0.23, 0.04, -0.22,  0.23, 0.04, -0.22,  0, 0.0, -0.50,
       0.23, -0.04, -0.22, -0.23, -0.04, -0.22, 0, 0.0, -0.50,
      -0.23, 0.04, -0.22,  0, 0.0, -0.50,     -0.23, -0.04, -0.22,
       0.23, 0.04, -0.22,  0.23, -0.04, -0.22, 0, 0.0, -0.50,
    ], 3));
    noseGeo.computeVertexNormals();
    const nose = new THREE.Mesh(noseGeo, paperMat);
    const keel = box(0.49, 0.042, 0.46, trimMat); keel.position.y = -0.032;
    const stripe = box(0.08, 0.018, 0.48, trimMat); stripe.position.set(0, 0.048, -0.04);
    const waxSeal = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.028, 16), goldMat);
    waxSeal.position.set(0, 0.056, 0.02);

    // Sculpted 2-panel feathered origami wings (main primary wing + swept secondary feather + colored wingtip!)
    const makeWing = () => {
      const wg = new THREE.Group();
      const mainGeo = new THREE.BufferGeometry();
      mainGeo.setAttribute('position', new THREE.Float32BufferAttribute([
        0, 0, -0.18,  0.58, 0.07, 0.04,  0.14, 0.01, 0.12,
        0, 0, -0.18,  0.14, 0.01, 0.12,  0, 0, 0.16,
      ], 3));
      mainGeo.computeVertexNormals();
      const main = new THREE.Mesh(mainGeo, wingMat);
      const secGeo = new THREE.BufferGeometry();
      secGeo.setAttribute('position', new THREE.Float32BufferAttribute([
        0.06, -0.01, 0.08,  0.42, 0.02, 0.22,  0.02, -0.01, 0.22,
      ], 3));
      secGeo.computeVertexNormals();
      const sec = new THREE.Mesh(secGeo, wingMat);
      const tip = box(0.14, 0.018, 0.06, trimMat); tip.position.set(0.50, 0.06, 0.04); tip.rotation.y = -0.35;
      wg.add(main, sec, tip);
      return wg;
    };
    const lw = makeWing(); lw.position.set(0.22, 0.02, -0.02);
    const rw = makeWing(); rw.position.set(-0.22, 0.02, -0.02); rw.scale.x = -1;

    // Swept tail stabilizer fins + glowing tail boost core!
    const tailL = box(0.16, 0.016, 0.16, trimMat); tailL.position.set(0.12, 0.04, 0.26); tailL.rotation.z = 0.45;
    const tailR = box(0.16, 0.016, 0.16, trimMat); tailR.position.set(-0.12, 0.04, 0.26); tailR.rotation.z = -0.45;
    const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 8), basic('#38bdf8', { transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }));
    thruster.rotation.x = Math.PI / 2; thruster.position.set(0, 0.0, 0.34);

    // Cosmetic halo + active Shield Dome & Dual Magnet Rings attached right to the chit!
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.016, 6, 28), basic('#ffd23f', { transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.rotation.x = Math.PI / 2; halo.position.y = -0.08; halo.visible = false;

    const shieldDomeMat = basic('#38bdf8', { transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false });
    const shieldDome = new THREE.Mesh(new THREE.SphereGeometry(0.66, 20, 14), shieldDomeMat);
    const shieldRim = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.032, 8, 32), basic('#7dd3fc', { transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }));
    shieldDome.add(shieldRim); shieldDome.visible = false;

    const magRingMat = basic('#ff5a4a', { transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    const magRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.026, 8, 32), magRingMat);
    const magRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.022, 8, 28), magRingMat);
    magRing1.visible = magRing2.visible = false;

    grp.add(halo, keel, body, nose, stripe, waxSeal, lw, rw, tailL, tailR, thruster, shieldDome, magRing1, magRing2);
    // Compact, nimble Tunnel-Race-style hero scale (~20% of portrait screen width — never giant!)
    grp.scale.setScalar(0.76);

    const applyStyle = (key) => {
      const pal = FLYING_CHIT_PALETTES[key] || FLYING_CHIT_PALETTES.classic;
      paperMat.color.set(key === 'classic' ? '#ffffff' : pal.paper);
      paperMat.emissive.set(pal.emissive);
      paperMat.emissiveIntensity = pal.glow;
      paperMat.metalness = pal.metalness;
      paperMat.roughness = key === 'classic' ? 0.48 : pal.roughness;
      wingMat.color.set(pal.wing);
      wingMat.emissive.set(pal.emissive);
      wingMat.emissiveIntensity = pal.glow * 0.55;
      halo.visible = !!pal.halo;
      halo.material.color.set(pal.halo || color);
    };
    grp.userData = { wings: [lw, rw], thruster, shieldDome, shieldDomeMat, shieldRim, magRing1, magRing2, magRingMat, applyStyle };
    applyStyle(style);
    return grp;
  };

  // Crisp 3D Time-Boost Stopwatch Dial + CP Coin textures
  const cpCoinTex = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w * 0.4, h * 0.36, 6, w / 2, h / 2, w / 2);
    gr.addColorStop(0, '#fff9d6'); gr.addColorStop(0.5, '#ffd23f'); gr.addColorStop(1, '#b87d00');
    g.fillStyle = gr; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, TAU); g.fill();
    g.strokeStyle = '#fff1a6'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 12, 0, TAU); g.stroke();
    g.fillStyle = '#704500'; g.font = '900 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('CP', w / 2, h / 2 + 3);
  });
  const cpEdgeMat = std('#e6a800', { metalness: 0.85, roughness: 0.2 });
  const cpFaceMat = std('#ffffff', { map: cpCoinTex, metalness: 0.68, roughness: 0.22, emissive: '#785000', emissiveIntensity: 0.38 });

  const clockFaceTex = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w * 0.42, h * 0.35, 6, w / 2, h / 2, w / 2);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.75, '#dcfce7'); gr.addColorStop(1, '#86efac');
    g.fillStyle = gr; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, TAU); g.fill();
    g.strokeStyle = '#15803d'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 7, 0, TAU); g.stroke();
    // 12 crisp dial ticks
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      g.strokeStyle = k % 3 === 0 ? '#065f46' : '#16a34a';
      g.lineWidth = k % 3 === 0 ? 5 : 2.5;
      g.beginPath();
      g.moveTo(w / 2 + Math.cos(a) * 38, h / 2 + Math.sin(a) * 38);
      g.lineTo(w / 2 + Math.cos(a) * 48, h / 2 + Math.sin(a) * 48);
      g.stroke();
    }
    // Crisp clock hands pointing to 12:15 (dynamic action pose!) + green center pin
    g.strokeStyle = '#0f172a'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2, h / 2 - 30); g.stroke();
    g.strokeStyle = '#16a34a'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + 24, h / 2 - 12); g.stroke();
    g.fillStyle = '#0f172a'; g.beginPath(); g.arc(w / 2, h / 2, 6, 0, TAU); g.fill();
  });
  const clockRimMat = std('#10b981', { metalness: 0.72, roughness: 0.22, emissive: '#065f46', emissiveIntensity: 0.42 });
  const clockNextRimMat = std('#22c55e', { metalness: 0.65, roughness: 0.18, emissive: '#15803d', emissiveIntensity: 0.65 });
  const clockAlignedRimMat = std('#4ade80', { metalness: 0.55, roughness: 0.16, emissive: '#22c55e', emissiveIntensity: 0.95 });
  const clockFaceMat = std('#ffffff', { map: clockFaceTex, roughness: 0.28, metalness: 0.12, emissive: '#22c55e', emissiveIntensity: 0.18 });
  const clockGoldMat = std('#ffd23f', { metalness: 0.86, roughness: 0.18, emissive: '#8a5a00', emissiveIntensity: 0.3 });

  // Sculpted 3D Pocket Stopwatch Time-Boost Orb (replaces rings — touch to instantly pop & refill time!)
  const timeOrbs = pool(scene, () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 24), [clockRimMat, clockFaceMat, clockFaceMat]);
    body.rotation.x = Math.PI / 2;
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 10, 28), clockRimMat);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 10), clockGoldMat);
    stem.position.y = 0.49;
    const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.028, 8, 16), clockGoldMat);
    topRing.position.y = 0.60;
    const sideBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.10, 8), clockGoldMat);
    sideBtn.position.set(0.35, 0.35, 0); sideBtn.rotation.z = -Math.PI / 4;
    const auraMat = basic('#4ade80', { transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.60, 14, 10), auraMat);
    g.add(body, bezel, stem, topRing, sideBtn, aura);
    g.userData = { body, bezel, aura, auraMat };
    return g;
  });
  const glowMat = basic('#86efac', { transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 8, 32), glowMat);
  scene.add(glow);

  // Level-up Golden 3D Hourglass Super-Time Boost (+TIME +1 CP!)
  const superClocks = pool(scene, () => {
    const g = new THREE.Group();
    const glassMat = std('#fef08a', { metalness: 0.35, roughness: 0.15, emissive: '#ca8a04', emissiveIntensity: 0.55 });
    const topCone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.38, 16), glassMat);
    topCone.rotation.x = Math.PI; topCone.position.y = 0.19;
    const botCone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.38, 16), glassMat);
    botCone.position.y = -0.19;
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.07, 18), clockGoldMat);
    capTop.position.y = 0.40;
    const capBot = capTop.clone(); capBot.position.y = -0.40;
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.80, 8), clockGoldMat); p1.position.x = 0.31;
    const p2 = p1.clone(); p2.position.x = -0.31;
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.66, 14, 10), basic('#ffe680', { transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(topCone, botCone, capTop, capBot, p1, p2, aura);
    for (let k = 0; k < 6; k++) {
      const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), basic('#fffbe0'));
      sp.position.set(Math.cos((k * TAU) / 6) * 0.58, Math.sin((k * TAU) / 6) * 0.58, 0);
      g.add(sp);
    }
    return g;
  });

  // Standalone 3D spinning Gold "CP" Coins floating cleanly along the corridor!
  const cpCoins = pool(scene, () => {
    const g = new THREE.Group();
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 22), [cpEdgeMat, cpFaceMat, cpFaceMat]);
    coin.rotation.x = Math.PI / 2;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), basic('#ffe680', { transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(coin, halo); g.userData.coin = coin; return g;
  });

  // Rare 3D Beveled Heraldic Shield Power-Up (compact & crisp)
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
    const body = new THREE.Mesh(shieldGeo, std('#1d9bf0', { metalness: 0.76, roughness: 0.18, emissive: '#064e8a', emissiveIntensity: 0.5 }));
    const crossV = box(0.06, 0.32, 0.14, std('#ffd23f', { metalness: 0.86, roughness: 0.2 }));
    const crossH = box(0.26, 0.06, 0.14, std('#ffd23f', { metalness: 0.86, roughness: 0.2 }));
    crossH.position.y = 0.05;
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.40, 12, 8), basic('#38bdf8', { transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(body, crossV, crossH, aura); return g;
  });

  // Rare 3D Horseshoe Magnet Power-Up (compact & crisp)
  const magnets = pool(scene, () => {
    const g = new THREE.Group();
    const red = std('#ef4444', { emissive: '#5a0a08', roughness: 0.28, metalness: 0.4 }), tip = std('#e2e8f0', { metalness: 0.88, roughness: 0.2 });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 10, 18, Math.PI), red); arc.rotation.z = Math.PI;
    const l = box(0.11, 0.19, 0.11, red); l.position.set(-0.18, 0.10, 0);
    const r = l.clone(); r.position.x = 0.18;
    const t1 = box(0.12, 0.075, 0.12, tip); t1.position.set(-0.18, 0.21, 0);
    const t2 = t1.clone(); t2.position.x = 0.18;
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), basic('#ff6b5b', { transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(arc, l, r, t1, t2, aura); return g;
  });

  // Expanding shockwave ring for bangle passes & shield smashes!
  const passWaveMat = basic('#ffd23f', { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const passWave = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 8, 32), passWaveMat);
  passWave.visible = false;
  scene.add(passWave);
  let lastRingAt = -99, lastSmashAt = -99, passWaveT = 0;

  // Upgraded Ceiling Fans (with danger rim ONLY when directly in player's flight path!)
  const fanMat = std('#64748b', { metalness: 0.65, roughness: 0.28 });
  const fanHubMat = std('#b45309', { metalness: 0.7, roughness: 0.25 });
  const fans = pool(scene, () => {
    const f = new THREE.Group();
    const spin = new THREE.Group();
    spin.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.14, 14), fanHubMat));
    for (let k = 0; k < 3; k++) {
      const b = box(0.92, 0.035, 0.22, fanMat); b.position.x = 0.50;
      const tip = box(0.12, 0.038, 0.23, basic('#facc15')); tip.position.x = 0.90;
      const arm = new THREE.Group(); arm.rotation.y = (k * TAU) / 3; arm.add(b, tip); spin.add(arm);
    }
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 4.2, 6), fanMat); rod.position.y = 2.1;
    const warn = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.04, 6, 28), basic('#ff3b3b', { transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }));
    warn.rotation.x = Math.PI / 2; warn.visible = false;
    f.add(spin, rod, warn);
    f.userData = { spin, warn };
    return f;
  });

  // Upgraded 3D Textbook Stacks (colorful covers + crisp white pages + danger glow only when in path!)
  const bookCols = ['#dc2626', '#2563eb', '#16a34a', '#9333ea'];
  const pageMat = std('#f8f4e8', { roughness: 0.9 });
  const books = pool(scene, () => {
    const b = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const w = 0.74 - k * 0.06, d = 0.54;
      const bk = new THREE.Group();
      const cover = box(w, 0.16, d, std(bookCols[k], { roughness: 0.45 }));
      const pages = box(w * 0.94, 0.11, d * 0.92, pageMat); pages.position.x = 0.03;
      bk.add(cover, pages);
      bk.position.y = k * 0.18 - 0.18; bk.rotation.y = (k - 1) * 0.14;
      b.add(bk);
    }
    const warn = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.04, 6, 24), basic('#ff3b3b', { transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }));
    warn.visible = false;
    b.add(warn);
    b.userData = { warn };
    return b;
  });

  const streakMat = basic('#ffffff', { transparent: true, opacity: 0, depthWrite: false });
  const streaks = Array.from({ length: 18 }, (_, i) => {
    const m = box(0.02, 0.02, 2.4, streakMat);
    const a = (i / 18) * TAU;
    m.userData = { a, r: 2.6 + (i % 3) * 0.5, z: -(i * 3.3) % 30 };
    scene.add(m); return m;
  });
  const bitMat = std('#fbf6e8', { side: THREE.DoubleSide, roughness: 0.9 });
  const bits = Array.from({ length: 24 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), bitMat);
    m.userData = { x: ((i * 37) % 100) / 100 * 10 - 5, y: ((i * 53) % 100) / 100 * 5 - 2.4, z: -((i * 71) % 60), spin: 1 + (i % 5) };
    m.visible = false; scene.add(m); return m;
  });

  const spark = pool(scene, () => new THREE.Mesh(new THREE.OctahedronGeometry(0.055), basic('#fff6b0', { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  const sparks = [];
  const trailMats = SEAT_COLORS.map(c => basic(c, { transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  const trails = SEAT_COLORS.map((_, i) => pool(scene, () => new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 4), trailMats[i])));
  const chits = [], shown = [];
  let chitStyle = selectedGameCosmetic('flying-chit', 'chit')?.style || 'classic';
  let dShown = null, camX = 0, camY = 0, roll = 0, shake = 0, fov = 62;
  const want = new THREE.Color();

  return {
    scene, camera,
    update(s, dt, alpha = 0, focus = 0) {
      if (!s.chits[focus]) focus = 0;
      const nextChitStyle = selectedGameCosmetic('flying-chit', 'chit')?.style || 'classic';
      if (nextChitStyle !== chitStyle) {
        chitStyle = nextChitStyle;
        chits.forEach((chit) => chit?.userData.applyStyle(chitStyle));
      }
      const sp = speedAt(s.d);
      if (dShown == null || Math.abs(s.d - dShown) > 4) dShown = s.d;
      dShown += sp * dt;
      dShown += (s.d + sp * TICK * alpha - dShown) * (1 - Math.exp(-dt * 10));
      const d = dShown, tNow = s.t + alpha;

      const corStyle = selectedGameCosmetic('flying-chit', 'corridor')?.style;
      const corMood = corStyle === 'starlight'
        ? { sky: '#141236', fog: '#1e1b4b', wall: '#3b3375', hemi: 1.05, sun: 0.9, shaft: 0.24, tubes: 2 }
        : corStyle === 'sunset'
          ? { sky: '#3d1c16', fog: '#6e2f20', wall: '#b86846', hemi: 1.15, sun: 1.35, shaft: 0.28, tubes: 2 }
          : corStyle === 'ice'
            ? { sky: '#0c2740', fog: '#164e63', wall: '#7dd3fc', hemi: 1.25, sun: 1.3, shaft: 0.22, tubes: 1 }
            : null;
      const mood = corMood || FLY_MOODS[Math.min(FLY_MOODS.length, s.level || 1) - 1];
      const k = 1 - Math.exp(-dt * 1.5);
      scene.background.lerp(want.set(mood.sky), k);
      scene.fog.color.lerp(want.set(mood.fog), k);
      wallMat.color.lerp(want.set(mood.wall), k);
      wallMatR.color.copy(wallMat.color);
      ceilMat.color.lerp(want.set(mood.wall), k);
      hemi.intensity = ease(hemi.intensity, mood.hemi, k);
      sun.intensity = ease(sun.intensity, mood.sun, k);
      shaftMat.opacity = ease(shaftMat.opacity, mood.shaft, k);
      tubeMat.color.lerp(want.set(mood.tubes > 1 ? '#fff7d0' : '#e9e4d4'), k);

      floorTex.offset.y = (d * 0.18) % 1;
      wallTex.offset.x = (d * 0.9 / 12) % 1;
      wallTexR.offset.x = -(d * 0.9 / 12) % 1;
      ceilTex.offset.y = -(d * 0.9 / 2) % 1;

      tubes.begin(); shafts.begin();
      for (let i = 0; i < 9; i++) {
        const z = i * 7 - (d % 7);
        [-1.1, 1.1].forEach((x) => { tubes.next().position.set(x, 2.31, Z(z) + 3); });
        if (i % 2 === 0) shafts.next().position.set(-0.9, -2.13, Z(z));
      }
      tubes.end(); shafts.end();

      desks.begin();
      for (let i = 0; i < 12; i++) {
        const z = (i * 9 - (d % 9));
        [-1, 1].forEach((side) => { const m = desks.next(); m.position.set(side * 2.25, -2.15, Z(z)); m.rotation.y = side > 0 ? Math.PI : 0; });
      }
      desks.end();

      // Corridor 3D Time-Boost Stopwatches & Golden Hourglasses (touch to pop & get time!), CP Coins, rare Shield/Magnet & hazards
      const next = s.objs.find(o => o.k === 'hoop' && !o.gone && !o.gold && o.z > s.d);
      const myChit = s.chits[focus] || { x: 0, y: 0 };
      const v0 = shown[focus] || myChit;
      timeOrbs.begin(); superClocks.begin(); cpCoins.begin(); shields.begin(); magnets.begin(); fans.begin(); books.begin();
      glow.visible = false;
      s.objs.forEach((o) => {
        if (o.gone) return;
        const z = o.z - d;
        if (z > 72 || z < -2) return;
        const p = (o.sw || o.bob) ? placeAt(o, tNow) : o;
        const px = p.x * X, py = p.y * Y, pz = Z(z);
        if (o.k === 'hoop' && o.gold) {
          const m = superClocks.next(); m.position.set(px, py + Math.sin(tNow * 0.12) * 0.10, pz);
          m.scale.setScalar(1.0 + Math.sin(tNow * 0.16) * 0.05);
          m.rotation.y = tNow * 0.06;
          m.rotation.z = Math.sin(tNow * 0.08) * 0.14;
        } else if (o.k === 'hoop') {
          const m = timeOrbs.next(); m.position.set(px, py + Math.sin(tNow * 0.14 + o.z) * 0.08, pz);
          const isNext = o === next;
          const aligned = isNext && Math.hypot(v0.x - p.x, v0.y - p.y) < o.r + FLY_GRAZE;
          const rim = aligned ? clockAlignedRimMat : isNext ? clockNextRimMat : clockRimMat;
          m.userData.bezel.material = rim;
          m.userData.body.material[0] = rim;
          m.userData.auraMat.opacity = aligned ? 0.40 : isNext ? 0.28 : 0.18;
          m.rotation.y = Math.sin(tNow * 0.07 + o.z) * 0.35;
          m.rotation.z = Math.sin(tNow * 0.10 + o.z) * 0.10;
          const sc = (0.90 + Math.sin(tNow * 0.18) * (isNext ? 0.06 : 0.02));
          m.scale.setScalar(sc);
          if (isNext) {
            glow.visible = true; glow.position.copy(m.position); glow.scale.setScalar(sc * (aligned ? 1.15 : 1.0));
            glow.rotation.z = tNow * 0.08;
            glowMat.color.set(aligned ? '#4ade80' : '#86efac');
            glowMat.opacity = (aligned ? 0.55 : 0.26) + Math.sin(tNow * 0.22) * 0.10;
          }
        } else if (o.k === 'coin') {
          const m = cpCoins.next(); m.position.set(px, py + Math.sin(tNow * 0.15 + o.z) * 0.08, pz);
          if (m.userData.coin) m.userData.coin.rotation.z = tNow * 0.14;
        } else if (o.k === 'shield') {
          const m = shields.next(); m.position.set(px, py + Math.sin(tNow * 0.12) * 0.10, pz);
          m.rotation.y = tNow * 0.08;
        } else if (o.k === 'magnet') {
          const m = magnets.next(); m.position.set(px, py + Math.sin(tNow * 0.12) * 0.10, pz);
          m.rotation.y = tNow * 0.08;
        } else if (o.k === 'fan') {
          const m = fans.next(); m.position.set(px, py, pz);
          m.userData.spin.rotation.y = tNow * 0.36; m.scale.setScalar(o.r * 1.65);
          const danger = z > 0 && z < 26 && Math.hypot(p.x - myChit.x, p.y - myChit.y) < o.r + 0.16 && (myChit.shield || 0) <= 0;
          m.userData.warn.visible = danger;
        } else if (o.k === 'book') {
          const m = books.next(); m.position.set(px, py, pz); m.scale.setScalar(o.r * 1.65);
          m.rotation.y = o.z + (o.sw ? Math.sin(tNow / 20) * 0.3 : 0);
          m.rotation.z = o.sw ? Math.sin(tNow / 30) * 0.2 : 0;
          const danger = z > 0 && z < 26 && Math.hypot(p.x - myChit.x, p.y - myChit.y) < o.r + 0.14 && (myChit.shield || 0) <= 0;
          m.userData.warn.visible = danger;
        }
      });
      timeOrbs.end(); superClocks.end(); cpCoins.end(); shields.end(); magnets.end(); fans.end(); books.end();

      // Shockwave ring on bangle pass or Shield obstacle smash!
      if (s.smashAt != null && s.smashAt !== lastSmashAt) {
        lastSmashAt = s.smashAt;
        const sx = (s.smashX || 0) * X, sy = (s.smashY || 0) * Y;
        passWave.position.set(sx, sy, -0.4);
        passWaveMat.color.set('#38bdf8');
        passWaveT = 0.38;
        shake = Math.max(shake, 0.35);
        for (let q = 0; q < 24; q++) {
          const a = (q / 24) * TAU, spd = 2.0 + Math.random() * 2.2;
          sparks.push({ x: sx, y: sy, z: -0.5, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, vz: 2.5 + Math.random() * 3, life: 0.65 });
        }
      } else if (s.ringAt != null && s.ringAt !== lastRingAt) {
        lastRingAt = s.ringAt;
        passWave.position.set((s.ringX || 0) * X, (s.ringY || 0) * Y, -0.4);
        passWaveMat.color.set(s.ringGold ? '#fff36b' : '#4ade80');
        passWaveT = 0.32;
      }
      if (passWaveT > 0) {
        passWaveT = Math.max(0, passWaveT - dt);
        const f = 1 - passWaveT / 0.35;
        passWave.visible = true;
        passWave.scale.setScalar(0.9 + f * 2.4);
        passWaveMat.opacity = (passWaveT / 0.35) * 0.85;
      } else passWave.visible = false;

      // Sculpted 3D Hero Origami Winged Chits + active Shield Dome + Dual Magnet Rings!
      const rotK = 1 - Math.exp(-dt * 15);
      const otherK = 1 - Math.exp(-dt * 26);
      s.chits.forEach((c, i) => {
        if (!chits[i]) {
          chits[i] = makeHeroChit(SEAT_COLORS[i], chitStyle);
          scene.add(chits[i]);
          shown[i] = { x: c.x, y: c.y, vx: 0, vy: 0, wingPhase: i * 1.4, score: c.score, hit: c.hit, trail: [] };
        }
        const v = shown[i], m = chits[i];
        const tx = c.alive ? Math.max(-1, Math.min(1, c.x + c.vx * TICK * alpha)) : c.x;
        const ty = c.alive ? Math.max(-0.85, Math.min(0.85, c.y + c.vy * TICK * alpha)) : c.y;
        // Tunnel-Race-style zero-lag direct position for your own chit (already smoothly integrated per tick + alpha),
        // and eased interpolation for remote/bot chits so flight feels 1:1 responsive and silky!
        if (i === focus && c.alive) {
          v.x = tx;
          v.y = ty;
        } else {
          v.x += (tx - v.x) * otherK;
          v.y += (ty - v.y) * otherK;
        }
        // Smooth per-frame velocity easing for zero-jitter banking, pitch, yaw & aerodynamic wing flex
        v.vx = (v.vx ?? 0) + ((c.vx || 0) - (v.vx ?? 0)) * rotK;
        v.vy = (v.vy ?? 0) + ((c.vy || 0) - (v.vy ?? 0)) * rotK;
        const hover = c.alive ? Math.sin(tNow * 0.09 + i) * 0.032 : 0;
        m.position.set(v.x * X, v.y * Y + hover, 0);
        m.rotation.set(
          v.vy * 0.22 - 0.12 + (c.alive ? Math.sin(tNow * 0.07 + i) * 0.025 : 0.8),
          -v.vx * 0.13,
          -v.vx * 0.36
        );
        // Continuous phase-integrated wing glide (eliminates frequency-change phase snap!)
        v.wingPhase = (v.wingPhase ?? 0) + dt * (8.5 + Math.max(0, v.vy) * 2.6 + Math.abs(v.vx) * 0.8);
        const flapAmp = c.alive ? (0.30 + Math.max(0, v.vy) * 0.08 + Math.min(0.10, Math.abs(v.vx) * 0.03)) : 0.08;
        const flap = c.alive ? Math.sin(v.wingPhase) * flapAmp : 0.1;
        m.userData.wings[0].rotation.z = flap;
        m.userData.wings[1].rotation.z = -flap;
        m.userData.thruster.scale.set(1, 0.88 + Math.sin(tNow * 0.65) * 0.18, 1);
        m.userData.thruster.material.color.set(c.shield > 0 ? '#38bdf8' : c.combo >= 3 ? '#ffd23f' : '#7dd3fc');
        // Active Shield Dome (blinks gently in final 2s)
        const sd = m.userData.shieldDome;
        sd.visible = c.alive && c.shield > 0;
        if (sd.visible) {
          m.userData.shieldRim.rotation.z = tNow * 0.09;
          m.userData.shieldRim.rotation.x = tNow * 0.06;
          m.userData.shieldDomeMat.opacity = c.shield < 120 && Math.floor(tNow / 8) % 2 ? 0.08 : 0.26;
        }
        // Dual Pulsing Magnet Rings
        const mr1 = m.userData.magRing1, mr2 = m.userData.magRing2;
        mr1.visible = mr2.visible = c.alive && c.magnet > 0;
        if (mr1.visible) {
          const p1 = (tNow * 0.035) % 1, p2 = (p1 + 0.5) % 1;
          mr1.scale.setScalar(0.75 + p1 * 0.7); mr2.scale.setScalar(0.75 + p2 * 0.7);
          mr1.rotation.z = tNow * 0.06; mr2.rotation.z = -tNow * 0.08;
          m.userData.magRingMat.opacity = c.magnet < 120 && Math.floor(tNow / 8) % 2 ? 0.15 : 0.55;
        }
        m.visible = c.hit <= 0 || Math.floor(tNow / 4) % 2 === 0;

        if (c.score > v.score) {
          const n = c.score - v.score >= 10 ? 24 : 12 + Math.min(5, c.combo) * 2;
          for (let q = 0; q < n; q++) {
            const a = (q / n) * TAU;
            sparks.push({ x: m.position.x, y: m.position.y, z: -0.5, vx: Math.cos(a) * (1.5 + (q % 3) * 0.5), vy: Math.sin(a) * (1.5 + (q % 3) * 0.5), vz: 2 + (q % 4), life: 0.65 });
          }
        }
        if (c.hit > v.hit && i === focus) shake = 0.35;
        v.score = c.score; v.hit = c.hit;

        // Smooth Tunnel-Race-style constant-step light ribbon trail (zero frame-dt accordion flicker!)
        v.trail.unshift([m.position.x, m.position.y - 0.02, 0.30]);
        if (v.trail.length > 20) v.trail.length = 20;
        trails[i].begin();
        if (c.alive) v.trail.forEach(([x, y, z], q) => {
          const t = trails[i].next();
          t.position.set(x, y, z + q * 0.155);
          t.scale.setScalar(Math.max(0.18, 1 - q * 0.046));
        });
        trails[i].end();
        trailMats[i].opacity = 0.24 + Math.min(0.32, sp / 85);
      });
      for (let i = s.chits.length; i < chits.length; i++) {
        if (chits[i]) chits[i].visible = false;
        if (trails[i]) { trails[i].begin(); trails[i].end(); }
      }

      spark.begin();
      for (let q = sparks.length - 1; q >= 0; q--) {
        const p = sparks[q];
        p.life -= dt;
        if (p.life <= 0) { sparks.splice(q, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += (p.vz + sp * 0.5) * dt; p.vy -= 2 * dt;
        const m = spark.next(); m.position.set(p.x, p.y, p.z); m.scale.setScalar(p.life * 1.7); m.material.opacity = Math.min(1, p.life * 2);
      }
      spark.end();

      const fast = Math.max(0, (sp - 15) / 12);
      streakMat.opacity = fast * 0.45;
      streaks.forEach((m) => {
        const u = m.userData;
        u.z += sp * dt * 1.6;
        if (u.z > 4) u.z -= 34;
        m.visible = fast > 0.02;
        m.position.set(Math.cos(u.a) * u.r * 1.4, Math.sin(u.a) * u.r * 0.8, u.z);
      });

      const storm = (s.level || 1) >= 4;
      bits.forEach((m) => {
        const u = m.userData;
        m.visible = storm;
        if (!storm) return;
        u.z += sp * dt * 0.9;
        if (u.z > 4) u.z -= 64;
        m.position.set(u.x + Math.sin(tNow / 40 + u.spin) * 0.4, u.y + Math.sin(tNow / 33 + u.spin * 2) * 0.3, u.z);
        m.rotation.set(tNow * 0.02 * u.spin, tNow * 0.03 * u.spin, 0);
      });

      const me = shown[focus] || { x: 0, y: 0, vx: 0, vy: 0 };
      // Tunnel-Race-style silky chase camera (rock-steady portrait framing + smooth eased roll from smoothed vx!)
      camX = ease(camX, me.x * X * 0.28, 1 - Math.exp(-dt * 6.5));
      camY = ease(camY, me.y * Y * 0.26 + 0.24, 1 - Math.exp(-dt * 6.5));
      roll = ease(roll, -(me.vx || 0) * 0.036, 1 - Math.exp(-dt * 5.5));
      shake = Math.max(0, shake - dt);
      const isPort = camera.aspect < 1;
      const sx = shake ? Math.sin(tNow * 2.1) * shake * 0.22 : 0, sy = shake ? Math.cos(tNow * 2.7) * shake * 0.18 : 0;
      camera.position.set(camX + sx, camY + (isPort ? 0.22 : 0.15) + sy, isPort ? 5.6 : 4.1);
      camera.lookAt(camX * 0.52, camY * 0.42 - 0.14, -12);
      camera.rotation.z += roll;
      const baseFov = isPort ? 78 : 62;
      const wantFov = baseFov + Math.min(9, (sp - 11) * 0.55);
      if (Math.abs(wantFov - fov) > 0.05) { fov = ease(fov, wantFov, 1 - Math.exp(-dt * 2)); camera.fov = fov; camera.updateProjectionMatrix(); }
    },
  };
}

export default flyingView;
