/** The 3D picture of tag-game on the TV (src/arcade/video/views.js picks it). */
import * as THREE from '../../../vendor/three.chitplay.min.js';
import { basic, box, lights, std } from './common.js?v=20261120-0817';
import { FURNITURE, LAPA_COVER, LAPA_DEN, TAG_COVER } from '../tag-game-core.js?v=20261120-0817';
import { H as HOOP_H, SEAT_COLORS, W as HOOP_W } from '../lib.js?v=20261120-0817';

/*
 * The tag games in 3D: hide and seek in a big house (rooms with their own floors, low walls with wide
 * doorways, furniture to hide behind), the two chase games in a hall (polished stone, a long carpet,
 * pillars). Same places as the rules: every hiding spot is a piece of furniture or a pillar.
 */
function floorTexture(kind) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  if (kind === 'wood') {
    g.fillStyle = '#b98a5a'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      g.fillStyle = (y / 32) % 2 ? '#b07f4f' : '#c19463'; g.fillRect(0, y, 256, 31);
      g.fillStyle = 'rgba(60,35,12,.35)'; g.fillRect(0, y + 31, 256, 1); g.fillRect(((y * 7) % 200) + 20, y, 1, 32);
    }
  } else if (kind === 'tile') {
    for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { g.fillStyle = ((x + y) / 64) % 2 ? '#ece4d2' : '#ddd2bb'; g.fillRect(x, y, 64, 64); }
    g.strokeStyle = 'rgba(120,105,80,.45)'; g.lineWidth = 2;
    for (let k = 0; k <= 256; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); }
  } else if (kind === 'carpet') {
    g.fillStyle = '#8a3b3b'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#e2b35d'; g.lineWidth = 8; g.strokeRect(20, 20, 216, 216); g.lineWidth = 3; g.strokeRect(38, 38, 180, 180);
    g.fillStyle = '#e2b35d'; g.beginPath(); g.arc(128, 128, 30, 0, Math.PI * 2); g.fill();
  } else {
    const ice = kind === 'ice';
    for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { g.fillStyle = ((x + y) / 64) % 2 ? (ice ? '#e8f4f8' : '#efe2c8') : (ice ? '#cfe4ee' : '#dfcca8'); g.fillRect(x, y, 64, 64); }
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1;
    for (let k = 0; k <= 256; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function tagGameView(mode) {
  const scene = new THREE.Scene();
  const icy = mode === 'baraf-pani';
  const house = mode === 'lapa-chupi';
  scene.background = new THREE.Color(house ? '#2c211a' : icy ? '#1d2a33' : '#2a2018');
  const camera = new THREE.PerspectiveCamera(38, 1.6, 0.1, 50);
  // close enough that the house (or the hall) fills the picture
  camera.position.set(0, 6.3, 4.5); camera.lookAt(0, 0, 0.25);
  lights(scene, { sky: icy ? '#eef8ff' : '#fff4e0', ground: '#3a2c20', sun: 1.7 });
  const halfX = house ? 4.6 : 3.85, halfZ = house ? 2.95 : 2.4, midZ = house ? 0.25 : 0.18;
  const plane = (w, d, mat, x, z, y = -0.07) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); return m; };
  const texMat = (kind, rx, ry) => { const t = floorTexture(kind); t.repeat.set(rx, ry); return std('#ffffff', { map: t, roughness: kind === 'carpet' ? 0.95 : 0.45 }); };
  const wallMat = std('#efe6d6', { roughness: 0.8 });
  const wall = (w, h, d, x, z) => { const m = box(w, h, d, wallMat); m.position.set(x, h / 2 - 0.07, z); scene.add(m); return m; };
  if (house) {
    // four rooms: two bedrooms at the back, the kitchen and the living room at the front
    plane(halfX, midZ + halfZ, texMat('wood', 3, 2), -halfX / 2, (midZ - halfZ) / 2);
    plane(halfX, midZ + halfZ, texMat('wood', 3, 2), halfX / 2, (midZ - halfZ) / 2);
    plane(halfX, halfZ - midZ, texMat('tile', 4, 2), -halfX / 2, (halfZ + midZ) / 2);
    plane(halfX, halfZ - midZ, texMat('carpet', 1, 1), halfX / 2, (halfZ + midZ) / 2);
    // the outer walls (the front is left open, like a doll's house, so the camera sees in)
    wall(halfX * 2 + 0.1, 0.5, 0.08, 0, -halfZ - 0.04);
    wall(0.08, 0.5, halfZ * 2, -halfX - 0.04, 0);
    wall(0.08, 0.5, halfZ * 2, halfX + 0.04, 0);
    // windows on the back wall
    [-1.6, 1.4].forEach((wx) => { const win = box(0.62, 0.22, 0.02, std('#9fd3ff', { emissive: '#4a7fa8', emissiveIntensity: 0.4 })); win.position.set(wx, 0.24, -halfZ + 0.01); scene.add(win); });
    // low inside walls with wide doorways
    const gap = 0.7, h = 0.24;
    wall(0.06, h, (midZ + halfZ) / 2 - gap / 2, 0, -halfZ + ((midZ + halfZ) / 2 - gap / 2) / 2);
    wall(0.06, h, (midZ + halfZ) / 2 - gap / 2, 0, midZ - ((midZ + halfZ) / 2 - gap / 2) / 2);
    wall(halfX * 0.44, h, 0.06, -halfX + halfX * 0.22, midZ);
    wall(halfX * 0.64 - gap, h, 0.06, -halfX * 0.56 + gap + (halfX * 0.64 - gap) / 2, midZ);
    wall(halfX * 0.72 - gap, h, 0.06, halfX * 0.28 + (halfX * 0.72 - gap) / 2, midZ);
    // a ceiling lamp's warm glow in each room
    [[-1.5, -0.8], [1.5, -0.8], [-1.5, 1], [1.5, 1]].forEach(([lx, lz]) => { const l = new THREE.PointLight('#ffd9a0', 0.6, 3.2); l.position.set(lx, 1.4, lz); scene.add(l); });
  } else {
    plane(halfX * 2, halfZ * 2, texMat(icy ? 'ice' : 'stone', 9, 5.5), 0, 0);
    const runner = plane(halfX * 1.2, halfZ * 0.48, std(icy ? '#5d93b8' : '#9a3a36', { roughness: 0.95 }), 0, 0, -0.065);
    const trim = plane(halfX * 1.2 - 0.12, halfZ * 0.48 - 0.12, std(icy ? '#e8f6ff' : '#e2b35d', { roughness: 0.6 }), 0, 0, -0.064);
    trim.scale.set(1, 1, 1); runner.renderOrder = 0;
    const inner = plane(halfX * 1.2 - 0.2, halfZ * 0.48 - 0.2, std(icy ? '#5d93b8' : '#9a3a36', { roughness: 0.95 }), 0, 0, -0.063); inner.renderOrder = 1;
    wall(halfX * 2 + 0.1, 0.6, 0.08, 0, -halfZ - 0.04);
    wall(0.08, 0.6, halfZ * 2, -halfX - 0.04, 0);
    wall(0.08, 0.6, halfZ * 2, halfX + 0.04, 0);
    // tall windows down the back wall and a chandelier's light over the middle
    for (let k = 0; k < 5; k++) { const win = box(0.42, 0.34, 0.02, std(icy ? '#cfefff' : '#ffe2a6', { emissive: icy ? '#5aa0c8' : '#b8833a', emissiveIntensity: 0.35 })); win.position.set(-2.2 + k * 1.1, 0.3, -halfZ + 0.01); scene.add(win); }
    const chand = new THREE.PointLight(icy ? '#e6f6ff' : '#ffe2b0', 1.1, 6); chand.position.set(0, 2.2, 0); scene.add(chand);
    // Bright visible arena boundary curb on ALL 4 sides (icy cyan for Freeze Tag, warm gold for Tag) so court walls are unmistakable!
    const curbMat = std(icy ? '#7be0ff' : '#ffd27a', { emissive: icy ? '#38bdf8' : '#d97706', emissiveIntensity: 0.45, roughness: 0.3 });
    const bLeft = box(0.08, 0.12, halfZ * 2, curbMat); bLeft.position.set(-halfX + 0.04, 0.0, 0); scene.add(bLeft);
    const bRight = box(0.08, 0.12, halfZ * 2, curbMat); bRight.position.set(halfX - 0.04, 0.0, 0); scene.add(bRight);
    const bBack = box(halfX * 2, 0.12, 0.08, curbMat); bBack.position.set(0, 0.0, -halfZ + 0.04); scene.add(bBack);
    const bFront = box(halfX * 2, 0.10, 0.08, curbMat); bFront.position.set(0, -0.01, halfZ - 0.04); scene.add(bFront);
  }
  const wood = (c) => std(c, { roughness: 0.7 });
  const coverList = house ? LAPA_COVER : TAG_COVER;
  const covers = coverList.map(([px, py], i) => {
    const x = (px - HOOP_W / 2) / 100, z = (py - HOOP_H / 2) / 100;
    const g = new THREE.Group();
    const add = (m, mx, my, mz) => { m.position.set(mx, my, mz); g.add(m); return m; };
    if (house) {
      const kind = FURNITURE[i % FURNITURE.length];
      if (kind === 'bed' || kind === 'bed2') {
        add(box(0.62, 0.16, 0.46, wood('#5a3a22')), 0, 0.08, 0);
        add(box(0.58, 0.08, 0.42, std('#f4efe4', { roughness: 0.9 })), 0, 0.2, 0);
        add(box(0.58, 0.04, 0.24, std(kind === 'bed' ? '#3f7fbf' : '#c0563f', { roughness: 0.9 })), 0, 0.25, 0.09);
        add(box(0.2, 0.06, 0.12, std('#ffffff')), -0.14, 0.27, -0.13); add(box(0.2, 0.06, 0.12, std('#ffffff')), 0.14, 0.27, -0.13);
        add(box(0.62, 0.3, 0.04, wood('#4a2f1b')), 0, 0.23, -0.23);
      } else if (kind === 'table') {
        add(box(0.62, 0.04, 0.4, wood('#8a5a32')), 0, 0.3, 0);
        [[-0.27, -0.16], [0.27, -0.16], [-0.27, 0.16], [0.27, 0.16]].forEach(([lx, lz]) => add(box(0.04, 0.3, 0.04, wood('#6b4524')), lx, 0.15, lz));
        [[-0.42, 0], [0.42, 0]].forEach(([cx]) => { add(box(0.16, 0.03, 0.16, wood('#7a4b2a')), cx, 0.18, 0); add(box(0.16, 0.18, 0.03, wood('#7a4b2a')), cx + Math.sign(cx) * 0.07, 0.27, 0); });
      } else if (kind === 'tv') {
        add(box(0.7, 0.22, 0.24, wood('#3b2a1e')), 0, 0.11, 0);
        add(box(0.56, 0.32, 0.03, std('#111111', { roughness: 0.3 })), 0, 0.4, -0.04);
        add(box(0.5, 0.26, 0.01, basic('#4ab3ff')), 0, 0.4, -0.02);
      } else if (kind === 'sofa') {
        add(box(0.7, 0.16, 0.36, std('#6b3fa0', { roughness: 0.9 })), 0, 0.12, 0.02);
        add(box(0.7, 0.26, 0.1, std('#5a3489', { roughness: 0.9 })), 0, 0.25, -0.15);
        add(box(0.1, 0.22, 0.36, std('#5a3489', { roughness: 0.9 })), -0.34, 0.17, 0.02); add(box(0.1, 0.22, 0.36, std('#5a3489', { roughness: 0.9 })), 0.34, 0.17, 0.02);
      } else if (kind === 'plant') {
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.2, 14), std('#b0643a')), 0, 0.1, 0);
        [[0, 0.36, 0, 0.2], [-0.12, 0.3, 0.05, 0.14], [0.12, 0.32, -0.04, 0.15], [0, 0.5, 0, 0.13]].forEach(([lx, ly, lz, r]) => add(new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), std('#3f8f3a', { roughness: 0.9 })), lx, ly, lz));
      } else if (kind === 'curtain') {
        for (let k = 0; k < 5; k++) add(box(0.07, 0.62, 0.05, std(k % 2 ? '#d98c3a' : '#c2752a', { roughness: 0.95 })), 0, 0.31, -0.18 + k * 0.09);
        add(box(0.04, 0.03, 0.5, wood('#7a4b25')), 0, 0.63, 0.0);
      } else {
        add(box(0.34, 0.66, 0.3, std('#e9eef2', { roughness: 0.35 })), 0, 0.33, 0);
        add(box(0.35, 0.01, 0.31, std('#b8c3cc')), 0, 0.46, 0);
        add(box(0.02, 0.12, 0.02, std('#8a96a0', { metalness: 0.6 })), 0.12, 0.55, 0.16);
      }
    } else {
      // a stone pillar (frosted for freeze tag), with a base and a capital
      const stone = std(icy ? '#e6f4fb' : '#efe2c8', { roughness: icy ? 0.25 : 0.5, metalness: icy ? 0.1 : 0 });
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.08, 18), stone), 0, 0.04, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.6, 18), stone), 0, 0.38, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.08, 18), stone), 0, 0.72, 0);
    }
    g.position.set(x, -0.07, z); scene.add(g); return g;
  });
  const makeBadgeTex = (txt, bg, border, fg) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 84;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(12, 6, 232, 52, 26); else ctx.rect(12, 6, 232, 52); ctx.fill();
    ctx.strokeStyle = border; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = fg; ctx.font = '900 28px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, 128, 33);
    ctx.beginPath(); ctx.moveTo(116, 58); ctx.lineTo(140, 58); ctx.lineTo(128, 78); ctx.closePath(); ctx.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const youTex = makeBadgeTex('YOU', 'rgba(18,14,32,.92)', '#ffd23f', '#ffd23f');
  const hidTex = makeBadgeTex('🙈 HIDDEN', 'rgba(10,54,34,.94)', '#4ade80', '#bbf7d0');
  const itTex = makeBadgeTex(house ? '🔦 SEEKER' : '👑 IT', 'rgba(160,20,36,.94)', '#ffd23f', '#fff3b0');
  const helpTex = makeBadgeTex('❄️ HELP!', 'rgba(12,74,110,.94)', '#7df9ff', '#e0f2fe');
  const safeTex = makeBadgeTex('🏠 SAFE!', 'rgba(120,66,12,.94)', '#ffd23f', '#fef08a');

  // Hide & Seek special 3D features: Glowing Green Hide-Spot Rings, Golden DHAPPA Safe Den & 3D Flashlight Cone!
  let hideSpotRings = [], denGroup = null, denRingMat = null, flashCone = null, flashMat = null;
  if (house) {
    hideSpotRings = coverList.map(([px, py]) => {
      const mat = basic('#4ade80', { transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 6, 28), mat);
      r.rotation.x = Math.PI / 2;
      r.position.set((px - HOOP_W / 2) / 100, -0.04, (py - HOOP_H / 2) / 100);
      scene.add(r);
      return { r, mat, px, py };
    });
    // Classic Lapa Chupi "🏠 DHAPPA" Safe Den circle!
    denGroup = new THREE.Group();
    denRingMat = basic('#ffd23f', { transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
    const denRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 36), denRingMat);
    denRing.rotation.x = Math.PI / 2;
    const denDisc = new THREE.Mesh(new THREE.CircleGeometry(0.40, 32), basic('#ffd23f', { transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    denDisc.rotation.x = -Math.PI / 2;
    const denTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeBadgeTex('🏠 DHAPPA', 'rgba(42,26,8,.92)', '#ffd23f', '#fef08a'), transparent: true, depthTest: false }));
    denTag.scale.set(0.86, 0.28, 1); denTag.position.y = 0.65;
    denGroup.add(denRing, denDisc, denTag);
    denGroup.position.set((LAPA_DEN[0] - HOOP_W / 2) / 100, -0.03, (LAPA_DEN[1] - HOOP_H / 2) / 100);
    scene.add(denGroup);

    // Real 3D Seeker Flashlight Vision Cone projected across the house floor!
    const coneGeo = new THREE.CircleGeometry(1.78, 22, -0.62, 1.24);
    flashMat = basic('#ffe89a', { transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    flashCone = new THREE.Mesh(coneGeo, flashMat);
    flashCone.rotation.x = -Math.PI / 2;
    flashCone.position.y = 0.02;
    flashCone.visible = false;
    scene.add(flashCone);
  }

  const makePlayer = (seat) => {
    const g = new THREE.Group();
    const shirt = std(SEAT_COLORS[seat], { roughness: 0.65 });
    const skin = std(['#e0ac69', '#c68642', '#8d5524', '#f1c27d'][seat % 4], { roughness: 0.78 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.21, 4, 8), shirt); body.position.y = 0.29;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 8), skin); head.position.y = 0.52;
    const legMat = std('#28313a', { roughness: 0.84 });
    const legs = [-0.055, 0.055].map((lx) => {
      const piv = new THREE.Group(); piv.position.set(lx, 0.18, 0);
      const l = box(0.055, 0.18, 0.072, legMat); l.position.set(0, -0.09, 0.01);
      piv.add(l); return piv;
    });
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.18, 8), basic('#ffd23f')); hat.position.y = 0.70;
    const badge = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 6, 24), basic(SEAT_COLORS[seat]));
    badge.rotation.x = Math.PI / 2; badge.position.y = 0.02;
    const ice = new THREE.Mesh(new THREE.SphereGeometry(0.31, 10, 8), std('#a7f2ff', { transparent: true, opacity: 0.52, roughness: 0.14, metalness: 0.15 }));
    ice.position.y = 0.32;
    const tagSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: youTex, transparent: true, depthTest: false }));
    tagSpr.scale.set(0.68, 0.22, 1); tagSpr.position.y = 1.02; tagSpr.visible = false;
    g.add(body, head, ...legs, hat, badge, ice, tagSpr); scene.add(g);
    g.userData = { body, shirt, hat, badge, ice, legs, tagSpr, seat, walk: 0 };
    return g;
  };
  const people = Array.from({ length: 4 }, (_, i) => makePlayer(i));

  // Expanding 3D Tag / Freeze / Rescue Shockwave Ring!
  const waveMat = basic('#ffd23f', { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const wave = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.045, 8, 32), waveMat);
  wave.rotation.x = Math.PI / 2; wave.visible = false; scene.add(wave);
  let lastBurstAt = -99, waveT = 0;

  const cam = { x: 0, z: 0.25, ready: false };
  return {
    scene, camera,
    update(s, dt, _alpha, mine = 0) {
      const me = s.players[mine] || s.players[0];
      const tx = me && Number.isFinite(me.x) ? (me.x - HOOP_W / 2) / 100 * 0.78 : 0;
      const tz = me && Number.isFinite(me.y) ? (me.y - HOOP_H / 2) / 100 * 0.78 : 0.25;
      const k = cam.ready ? 1 - Math.exp(-(Number(dt) || 0.016) * 3.8) : 1;
      cam.x += (tx - cam.x) * k; cam.z += (tz - cam.z) * k; cam.ready = true;
      const isPort = camera.aspect < 1;
      camera.position.set(cam.x, isPort ? (icy ? 7.6 : 7.2) : 4.3, cam.z + (isPort ? (icy ? 6.0 : 5.6) : 3.3));
      camera.lookAt(cam.x, 0, cam.z - 0.15);
      const wantFov = isPort ? (icy ? 58 : 56) : 38;
      if (Math.abs(camera.fov - wantFov) > 0.1) { camera.fov = wantFov; camera.updateProjectionMatrix(); }

      const seeker = s.players[s.it];
      // Hide & Seek 3D Flashlight Cone, Glowing Hide-Spot Rings & Golden DHAPPA Safe Den!
      if (house) {
        const isMeHider = mine !== s.it;
        const showRings = isMeHider && me?.alive && !me.safe && (s.phase === 'hide' || !me.hidden);
        hideSpotRings.forEach((h) => {
          h.r.visible = showRings || (isMeHider && me?.hidden && Math.hypot(me.x - h.px, me.y - h.py) < 52);
          if (!h.r.visible) return;
          const inside = me && Math.hypot(me.x - h.px, me.y - h.py) < 48;
          h.mat.color.set(inside ? '#22c55e' : '#4ade80');
          h.mat.opacity = inside ? 0.85 : (0.28 + Math.sin(s.t * 0.14) * 0.14);
          h.r.scale.setScalar(inside ? 1.08 + Math.sin(s.t * 0.2) * 0.05 : 1);
        });
        if (denGroup) {
          const denOpen = s.phase === 'seek' && s.phaseTicks >= 60 * 5;
          denGroup.visible = s.phase === 'seek';
          denRingMat.opacity = denOpen ? (0.58 + Math.sin(s.t * 0.18) * 0.28) : 0.18;
          denGroup.scale.setScalar(denOpen ? 1.05 + Math.sin(s.t * 0.16) * 0.06 : 0.85);
        }
        if (flashCone && seeker && Number.isFinite(seeker.x)) {
          flashCone.visible = s.phase === 'seek';
          flashCone.position.set((seeker.x - HOOP_W / 2) / 100, 0.015, (seeker.y - HOOP_H / 2) / 100);
          flashCone.rotation.z = -(seeker.dir ?? -Math.PI / 2);
          const spottedNow = s.players.some((p, idx) => idx !== s.it && p.alive && !p.safe && s.t - (p.spotAt || -999) < 25);
          flashMat.color.set(spottedNow ? '#ff5a5f' : '#ffe89a');
          flashMat.opacity = spottedNow ? 0.42 : 0.24;
        }
      }

      // Furniture rustles when seeker nears ANY hidden player (fixed LAPA_COVER index bug!)
      covers.forEach((c) => { c.rotation.z = 0; });
      if (house && seeker && s.phase === 'seek') s.players.forEach((p, i) => {
        if (i === s.it || !p.hidden || !p.alive || !Number.isFinite(p.x)) return;
        const near = Math.hypot(seeker.x - p.x, seeker.y - p.y);
        if (near > 175) return;
        let best = null, bd = Infinity;
        coverList.forEach(([cx, cy], j) => { const d = Math.hypot(cx - p.x, cy - p.y); if (d < bd) { bd = d; best = j; } });
        if (best != null && covers[best]) covers[best].rotation.z = Math.sin(s.t * 0.9 + i) * (near < 100 ? 0.08 : 0.04);
      });

      // Tag / Freeze / Rescue 3D Shockwave Ring!
      if (s.burstAt != null && s.burstAt !== lastBurstAt) {
        lastBurstAt = s.burstAt;
        wave.position.set((s.burstX - HOOP_W / 2) / 100, 0.12, (s.burstY - HOOP_H / 2) / 100);
        waveMat.color.set(s.burstCol || '#ffd23f');
        waveT = 0.42;
      }
      if (waveT > 0) {
        waveT = Math.max(0, waveT - dt);
        const f = 1 - waveT / 0.42;
        wave.visible = true;
        wave.scale.setScalar(0.8 + f * 3.4);
        waveMat.opacity = (waveT / 0.42) * 0.88;
      } else wave.visible = false;

      s.players.forEach((p, i) => {
        const m = people[i], u = m.userData;
        const isMine = i === mine;
        // Let YOU see your own semi-transparent silhouette while hidden so you never lose track of yourself!
        const concealed = (mode === 'lapa-chupi' && p.hidden && !isMine) || !p.alive
          || !Number.isFinite(p.x) || !Number.isFinite(p.y);
        m.visible = !concealed;
        if (concealed) return;
        const x = (p.x - HOOP_W / 2) / 100, z = (p.y - HOOP_H / 2) / 100;
        m.position.set(x, 0, z);
        const speed = Math.hypot(p.vx || 0, p.vy || 0);
        if (speed > 1) m.rotation.y = Math.atan2(p.vx, p.vy);
        m.position.y = speed > 1 ? Math.abs(Math.sin(s.t * 0.45 + i)) * 0.04 : 0;
        // Animated running legs!
        u.walk += dt * Math.min(18, speed / 12);
        const legSwing = speed > 4 ? Math.sin(u.walk) * 0.65 : 0;
        u.legs[0].rotation.x = legSwing; u.legs[1].rotation.x = -legSwing;

        u.hat.visible = i === s.it;
        u.badge.material.color.set(i === s.it ? '#ffd23f' : isMine ? '#ffffff' : SEAT_COLORS[i]);
        u.ice.visible = !!p.frozen;
        u.shirt.color.set(p.frozen ? '#75d9f0' : SEAT_COLORS[i]);
        u.shirt.transparent = !!(isMine && p.hidden);
        u.shirt.opacity = isMine && p.hidden ? 0.45 : 1;

        // Crisp floating 3D role marker: 🔦 SEEKER / 👑 IT / ❄️ HELP! / 🏠 SAFE! / 🙈 HIDDEN / YOU
        if (i === s.it) {
          u.tagSpr.visible = true; u.tagSpr.material.map = itTex;
          u.tagSpr.position.y = 1.04 + Math.sin(s.t * 0.14) * 0.05;
        } else if (p.safe) {
          u.tagSpr.visible = true; u.tagSpr.material.map = safeTex;
          u.tagSpr.position.y = 1.02 + Math.sin(s.t * 0.16) * 0.05;
        } else if (p.frozen) {
          u.tagSpr.visible = true; u.tagSpr.material.map = helpTex;
          u.tagSpr.position.y = 0.98 + Math.sin(s.t * 0.18) * 0.06;
        } else if (isMine && p.hidden) {
          u.tagSpr.visible = true; u.tagSpr.material.map = hidTex;
          u.tagSpr.position.y = 0.98 + Math.sin(s.t * 0.12) * 0.04;
        } else if (isMine) {
          u.tagSpr.visible = true; u.tagSpr.material.map = youTex;
          u.tagSpr.position.y = 0.98 + Math.sin(s.t * 0.12) * 0.04;
        } else {
          u.tagSpr.visible = false;
        }
      });
      for (let i = s.players.length; i < people.length; i++) people[i].visible = false;
    },
  };
}

export default tagGameView;
