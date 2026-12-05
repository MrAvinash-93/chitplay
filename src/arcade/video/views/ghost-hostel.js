/** The 3D picture of ghost-hostel on the TV (src/arcade/video/views.js picks it). */
import * as THREE from '../../../vendor/three.chitplay.min.js';
import { SEAT_COLORS, W as HOOP_W } from '../lib.js?v=20261120-0817';
import { ALTAR as GHOST_ALTAR, CORRIDOR_Y as GHOST_CORRIDOR, DOOR as GHOST_DOOR, NIGHT as GHOST_NIGHT, RAGE as GHOST_RAGE, roomX as GHOST_ROOMX } from '../ghost-hostel.js?v=20261120-0817';
import { TAU, basic, box, canvasTex, pool, std } from './common.js?v=20261120-0817';

/* ─── Ghost Hostel: Crisp Moonlit-to-Sunrise 3D Haunted Dorm, Glowing Hero Room & Ghost Banish Effects ─── */
function ghostView() {
  const scene = new THREE.Scene();
  const night = new THREE.Color('#12102b'), angry = new THREE.Color('#2f0c1e'), dawn = new THREE.Color('#6b414e');
  scene.background = night.clone();
  // Wide horizon fog (16..42) so ALL 4 rooms stay 100% crisp & vivid on portrait phones!
  scene.fog = new THREE.Fog('#12102b', 16, 42);
  const camera = new THREE.PerspectiveCamera(45, 1.6, 0.1, 60);
  camera.position.set(0, 3.2, 3.5);
  camera.lookAt(0, 0.15, -0.75);
  const hemi = new THREE.HemisphereLight('#d6dfff', '#382e5c', 1.85);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight('#e2e8ff', 1.45);
  moon.position.set(-3, 7, 5);
  scene.add(moon);

  const X = (x) => (x - HOOP_W / 2) / 100;
  const Z = (y) => -0.35 + (y - (GHOST_CORRIDOR - 40)) / 100;

  const skyTex = canvasTex(512, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#8a8aa8');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(255,255,255,${0.4 + (k % 3) * 0.2})`; g.fillRect((k * 97) % w, (k * 53) % (h * 0.7), k % 5 ? 1.5 : 3, k % 5 ? 1.5 : 3); }
  });
  const skyMat = basic('#1e1e52', { map: skyTex, fog: false });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(24, 9), skyMat);
  sky.position.set(0, 1.6, -4.5);
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(0.35, 32), basic('#f8f5dc', { fog: false }));
  moonDisc.position.set(2.3, 0.95, -4.4);
  const moonGlow = new THREE.Mesh(new THREE.CircleGeometry(0.76, 32), basic('#cfd8ff', { transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  moonGlow.position.set(2.3, 0.95, -4.42);
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(0.74, 32), basic('#ffb15c', { fog: false }));
  sunDisc.position.set(-2.7, -1, -4.4);
  scene.add(sky, moonGlow, moonDisc, sunDisc);

  const tiles = canvasTex(64, 64, (g, w) => { g.fillStyle = '#312c4a'; g.fillRect(0, 0, w, w); g.fillStyle = '#3d375c'; g.fillRect(0, 0, w / 2, w / 2); g.fillRect(w / 2, w / 2, w / 2, w / 2); }, [14, 3]);
  const corridor = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.4), std('#ffffff', { map: tiles, roughness: 0.55, metalness: 0.12 }));
  corridor.rotation.x = -Math.PI / 2;
  corridor.position.set(0, 0, 0.9);
  scene.add(corridor);

  const lampGlowMat = basic('#ffcf7a', { transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false });
  const lamps = [-4.2, -1.4, 1.4, 4.2].map((x) => {
    const g = new THREE.Group();
    const post = box(0.04, 0.7, 0.04, std('#454060')); post.position.y = 0.35;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), basic('#ffe6a6')); bulb.position.y = 0.74;
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), lampGlowMat); glow.position.y = 0.74;
    g.add(post, bulb, glow); g.position.set(x, 0, 2.05); g.userData = { bulb, glow };
    scene.add(g); return g;
  });

  const dustMat = basic('#cfd8ff', { transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
  const dust = Array.from({ length: 32 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.014, 4, 3), dustMat);
    m.userData = { x: ((i * 37) % 100) / 100 * 9 - 4.5, y: 0.2 + ((i * 53) % 100) / 100 * 1.6, z: -1 + ((i * 71) % 100) / 100 * 3, ph: i };
    scene.add(m); return m;
  });

  // Ghost's candlelit recovery shrine
  const altar = new THREE.Group();
  const top = box(0.55, 0.06, 0.32, std('#543a2e')); top.position.y = 0.3;
  const leg = box(0.06, 0.3, 0.06, std('#543a2e')); leg.position.y = 0.15;
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 8), std('#f4ead2')); candle.position.y = 0.4;
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), basic('#ffb347')); flame.position.y = 0.5;
  const flameGlow = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), basic('#ffb347', { transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); flameGlow.position.y = 0.5;
  const healRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.028, 6, 32), basic('#c084fc', { transparent: true, opacity: 0.78 }));
  healRing.rotation.x = Math.PI / 2; healRing.position.y = 0.04;
  altar.add(top, leg, candle, flame, flameGlow, healRing);
  altar.position.set(X(GHOST_ALTAR.x), 0, Z(GHOST_ALTAR.y) + 0.12);
  scene.add(altar);

  // Expressive glowing 3D Ghost
  const ghostMat = std('#f4f7ff', { emissive: '#818cf8', emissiveIntensity: 0.48, transparent: true, opacity: 0.92, roughness: 0.35 });
  const ghost = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), ghostMat); head.position.y = 0.34;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.62, 20, 1, true), ghostMat); tail.rotation.x = Math.PI; tail.position.y = 0;
  const eyeMat = basic('#14102a');
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), eyeMat), e2 = e1.clone();
  e1.position.set(-0.12, 0.40, 0.28); e2.position.set(0.12, 0.40, 0.28);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), eyeMat); mouth.scale.set(1, 1.4, 0.5); mouth.position.set(0, 0.23, 0.30);
  const armGeo = new THREE.SphereGeometry(0.095, 10, 8);
  const a1 = new THREE.Mesh(armGeo, ghostMat), a2 = new THREE.Mesh(armGeo, ghostMat);
  a1.position.set(-0.35, 0.19, 0.08); a2.position.set(0.35, 0.19, 0.08);
  const haloMat = basic('#a5b4fc', { transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.66, 16, 12), haloMat); halo.position.y = 0.24;
  ghost.add(halo, head, tail, e1, e2, mouth, a1, a2);
  scene.add(ghost);

  const wisp = pool(scene, () => new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), basic('#c9d2ff', { transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false })));
  const wisps = [];

  // Target room floor warning ring + dotted trail
  const targetMat = basic('#ff3b5c', { transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
  const targetRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.038, 6, 36), targetMat);
  targetRing.rotation.x = Math.PI / 2; scene.add(targetRing);
  const beamDots = pool(scene, () => new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 4), targetMat));

  // Expanding 3D Upgrade / Banish Shockwave Ring!
  const pulseWaveMat = basic('#ffd23f', { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const pulseWave = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 32), pulseWaveMat);
  pulseWave.rotation.x = Math.PI / 2; pulseWave.visible = false;
  scene.add(pulseWave);
  let lastUpgradeAt = -99, waveT = 0;

  const coin = pool(scene, () => new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.014, 14), std('#ffd23f', { metalness: 0.78, roughness: 0.22, emissive: '#6e5000' })));
  const windBit = pool(scene, () => box(0.18, 0.012, 0.012, basic('#7df9ff', { transparent: true, opacity: 0.78 })));
  const spark = pool(scene, () => new THREE.Mesh(new THREE.OctahedronGeometry(0.045), basic('#e7ecff', { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  const flying = [];

  const wallMat = std('#695ca8', { roughness: 0.85 }), heroWallMat = std('#7c68c4', { roughness: 0.82, emissive: '#23164d', emissiveIntensity: 0.35 });
  const floorMat = std('#9a6d4e', { roughness: 0.78 }), caughtMat = std('#3a1630', { roughness: 0.9 });
  const doorMat = () => std('#96633a', { roughness: 0.65, emissive: '#000000' });
  const rooms = [];

  const fan = () => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.42, 6), std('#9aa3b5', { metalness: 0.55 })); pole.position.y = 0.21;
    const blades = new THREE.Group();
    for (let k = 0; k < 3; k++) { const b = box(0.25, 0.022, 0.075, std('#7df9ff', { emissive: '#0284c7', emissiveIntensity: 0.35 })); b.position.x = 0.125; const arm = new THREE.Group(); arm.add(b); arm.rotation.z = (k * TAU) / 3; blades.add(arm); }
    blades.position.set(0, 0.44, 0.03);
    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.014, 6, 24), std('#e2e8f0', { metalness: 0.65 })); cage.position.copy(blades.position);
    g.add(pole, blades, cage); g.userData.blades = blades;
    return g;
  };

  const makeRoom = (i) => {
    const isHero = i === 0;
    const g = new THREE.Group();
    const floor = box(1, 0.04, 1, floorMat); floor.position.set(0, 0.02, -1.25);
    const wm = isHero ? heroWallMat : wallMat;
    const back = box(1, 0.82, 0.05, wm); back.position.set(0, 0.41, -1.75);
    const left = box(0.05, 0.82, 1, wm), right = left.clone();
    left.position.set(-0.5, 0.41, -1.25); right.position.set(0.5, 0.41, -1.25);
    const frontL = box(0.3, 0.82, 0.05, wm), frontR = frontL.clone();
    frontL.position.set(-0.35, 0.41, -0.75); frontR.position.set(0.35, 0.41, -0.75);

    const door = box(0.4, 0.64, 0.05, doorMat()); door.position.set(0, 0.32, -0.74);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), std('#ffd23f', { metalness: 0.8 })); knob.position.set(0.13, 0, 0.04); door.add(knob);
    const bands = [0.18, -0.18].map((y) => { const b = box(0.41, 0.042, 0.06, std('#94a3b8', { metalness: 0.78, roughness: 0.25 })); b.position.y = y; door.add(b); return b; });

    // Golden Hero Doorstep Glow Mat + Floating "YOUR ROOM ▼" marker so ANY player spots their room instantly!
    let youTag = null;
    if (isHero) {
      const mat = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.24), basic('#ffd23f', { transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending, depthWrite: false }));
      mat.rotation.x = -Math.PI / 2; mat.position.set(0, 0.02, -0.56);
      const topTrim = box(1.02, 0.05, 0.07, basic('#ffd23f')); topTrim.position.set(0, 0.84, -0.75);
      const tagTex = canvasTex(256, 84, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(18, 12, 34, 0.92)';
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(10, 6, w - 20, 52, 26); else ctx.rect(10, 6, w - 20, 52); ctx.fill();
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.stroke();
        ctx.fillStyle = '#ffd23f'; ctx.font = '900 30px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('YOU', w / 2, 33);
        ctx.beginPath(); ctx.moveTo(w / 2 - 14, 58); ctx.lineTo(w / 2 + 14, 58); ctx.lineTo(w / 2, 78); ctx.closePath(); ctx.fill();
      });
      youTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex, transparent: true, depthTest: false }));
      youTag.scale.set(0.58, 0.28, 1);
      youTag.position.set(0, 1.28, -1.10);
      g.add(mat, topTrim, youTag);
    }

    const bed = new THREE.Group();
    const frame = box(0.42, 0.12, 0.62, std('#5a3a20')); frame.position.y = 0.1;
    const mattress = box(0.38, 0.06, 0.58, std('#f8f5ee')); mattress.position.y = 0.19;
    const blanket = box(0.4, 0.05, 0.38, std(SEAT_COLORS[i] || '#7b3fe4', { emissive: SEAT_COLORS[i] || '#7b3fe4', emissiveIntensity: isHero ? 0.22 : 0.06 })); blanket.position.set(0, 0.23, 0.1);
    const pillow = box(0.26, 0.05, 0.12, std('#ffffff')); pillow.position.set(0, 0.24, -0.2);
    const sleeper = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), std('#e0ac69')); sleeper.position.set(0, 0.3, -0.12);
    const trim = box(0.44, 0.032, 0.64, basic('#ffd23f')); trim.position.y = 0.04;
    bed.add(frame, mattress, blanket, pillow, sleeper, trim);
    bed.position.set(0.18, 0, -1.4);

    const fans = [fan(), fan(), fan()];
    fans.forEach((f, k) => { f.position.set(-0.32 + k * 0.2, 0.04, -0.95 - k * 0.12); f.rotation.y = 0.2; g.add(f); });

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), basic(isHero ? '#fff3b0' : '#ffe9a8')); lamp.position.set(0, 0.76, -1.25);
    const lampGlow = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), basic(isHero ? '#ffd23f' : '#ffe9a8', { transparent: true, opacity: isHero ? 0.26 : 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    lampGlow.position.copy(lamp.position);
    g.add(floor, back, left, right, frontL, frontR, door, bed, lamp, lampGlow);
    scene.add(g);
    return { g, door, bands, bed, trim, fans, sleeper, floor, back, left, right, lamp, lampGlow, frontL, frontR, coins: null, coinAt: 0, isHero, youTag };
  };

  let gx = null, gz = null, shake = 0, wasMode = '', lastBang = [];
  const tmp = new THREE.Color();

  return {
    scene, camera,
    update(s, dt, alpha = 0) {
      const tNow = s.t + alpha;
      const span = Math.min(HOOP_W / s.rooms / 100, 2.4) * 0.92;
      const gh = s.ghost;

      s.players.forEach((p, i) => {
        if (!rooms[i]) rooms[i] = makeRoom(i);
        const R = rooms[i];
        R.g.position.x = X(GHOST_ROOMX(s, i));
        R.g.scale.set(span, 1, 1);
        const share = p.hp / GHOST_DOOR.hp[p.door];
        const attacked = gh.mode === 'attack' && gh.target === i;
        R.door.visible = p.alive;
        R.door.material.color.set(p.door >= 3 ? '#5a3a24' : '#96633a').lerp(tmp.set('#c43232'), Math.max(0, 0.65 - share));
        R.door.material.emissive.set(attacked ? (Math.floor(tNow / 8) % 2 ? '#6e0014' : '#30000a') : '#000000');
        R.bands.forEach((b, k) => { b.visible = p.door >= (k ? 2 : 1); });
        R.door.scale.y = 1 + p.door * 0.04;
        R.door.position.x = p.bang > 0 ? Math.sin(tNow * 2.5) * 0.03 : 0;
        R.door.rotation.y = p.alive ? 0 : 0.9;
        if ((p.bang || 0) > (lastBang[i] || 0) && i === 0) shake = Math.max(shake, 0.16);
        lastBang[i] = p.bang || 0;
        const wm = R.isHero ? heroWallMat : wallMat;
        [R.floor, R.back, R.left, R.right, R.frontL, R.frontR].forEach(m => { m.material = m === R.floor ? floorMat : p.alive ? wm : caughtMat; });
        R.bed.scale.setScalar(1 + p.bed * 0.06);
        R.trim.visible = p.bed >= 2;
        R.sleeper.position.y = 0.3 + Math.sin(tNow / 40 + i) * 0.012;
        R.sleeper.visible = p.alive;
        if (R.youTag) R.youTag.position.y = 1.28 + Math.sin(tNow * 0.12) * 0.06;
        const flicker = p.alive && (attacked || s.t > GHOST_RAGE) ? 0.6 + Math.abs(Math.sin(tNow * 0.7 + i)) * 0.4 : 1;
        R.lamp.material.color.set(p.alive ? (R.isHero ? '#fff3b0' : '#ffe9a8') : '#553344');
        R.lampGlow.material.opacity = p.alive ? (R.isHero ? 0.26 : 0.18) * flicker : 0.05;

        const shownFans = Math.min(3, Math.ceil(p.fan / 2));
        R.fans.forEach((f, k) => {
          f.visible = k < shownFans;
          if (!f.visible) return;
          f.userData.blades.rotation.z += dt * (attacked ? 24 : 6) * (1 + p.fan * 0.12);
          if (attacked && Math.random() < dt * 18) flying.push({ kind: 'wind', x: R.g.position.x + (Math.random() - 0.5) * 0.3, y: 0.3 + Math.random() * 0.3, z: -0.7, vx: (X(gh.x) - R.g.position.x) * 0.6, vy: 0, vz: 1.5, life: 0.52 });
        });
        if (R.coins != null && p.coins > R.coins && p.alive && s.t - R.coinAt > 40) {
          R.coinAt = s.t;
          flying.push({ kind: 'coin', x: R.g.position.x + 0.18 * span, y: 0.38, z: -1.4, vx: 0, vy: 0.75, vz: 0, life: 0.9 });
        }
        R.coins = p.coins;
      });

      // Upgrade Shockwave Ring on room upgrade!
      if (s.upgradeAt != null && s.upgradeAt !== lastUpgradeAt && s.upgradeSeat >= 0) {
        lastUpgradeAt = s.upgradeAt;
        pulseWave.position.set(X(GHOST_ROOMX(s, s.upgradeSeat)), 0.15, -1.05);
        pulseWaveMat.color.set(s.upgradeSeat === 0 ? '#ffd23f' : '#7df9ff');
        waveT = 0.36;
      }
      if (waveT > 0) {
        waveT = Math.max(0, waveT - dt);
        const f = 1 - waveT / 0.36;
        pulseWave.visible = true;
        pulseWave.scale.setScalar(0.8 + f * 2.1);
        pulseWaveMat.opacity = (waveT / 0.36) * 0.82;
      } else pulseWave.visible = false;

      // Ghost motion & glow
      ghost.visible = gh.mode !== 'gone';
      const tx = X(gh.x), tz = Z(gh.y);
      if (gx == null || Math.hypot(tx - gx, tz - gz) > 2) { gx = tx; gz = tz; }
      const kk = 1 - Math.exp(-dt * 12);
      gx += (tx - gx) * kk; gz += (tz - gz) * kk;
      const size = 0.78 + gh.lv * 0.08;
      ghost.scale.setScalar(gh.mode === 'sleep' ? size * 0.85 : size);
      ghost.position.set(gx, 0.56 + Math.sin(tNow / 18) * 0.06 + (gh.mode === 'sleep' ? -0.15 : 0), gz);
      ghost.rotation.y = gh.mode === 'attack' ? Math.PI : 0;
      ghost.rotation.z = gh.mode === 'attack' ? Math.sin(tNow / 3) * 0.13 : Math.sin(tNow / 25) * 0.05;
      tail.scale.set(1 + Math.sin(tNow / 9) * 0.06, 1 + Math.sin(tNow / 7) * 0.08, 1 + Math.cos(tNow / 9) * 0.06);
      const rage = s.t > GHOST_RAGE;
      ghostMat.emissive.set(gh.hitFlash > 0 ? '#ff4d6d' : gh.mode === 'heal' ? '#c084fc' : rage ? '#ff5d7a' : '#818cf8');
      ghostMat.emissiveIntensity = gh.hitFlash > 0 ? 0.9 : 0.45;
      haloMat.color.set(gh.hitFlash > 0 ? '#ff6b80' : gh.mode === 'heal' ? '#d8b4fe' : rage ? '#ff7a8f' : '#a5b4fc');
      haloMat.opacity = 0.22 + Math.sin(tNow / 10) * 0.06 + (gh.hitFlash > 0 ? 0.18 : 0);
      eyeMat.color.set(rage ? '#ff2a2a' : '#14102a');
      a1.position.y = a2.position.y = 0.19 + (gh.mode === 'attack' ? Math.abs(Math.sin(tNow / 4)) * 0.16 : 0);
      healRing.visible = gh.mode === 'heal';
      healRing.rotation.z += dt * 2.2;
      flame.scale.setScalar(1 + Math.sin(tNow / 5) * 0.2);
      flameGlow.scale.setScalar(1 + Math.sin(tNow / 4) * 0.25);

      if (ghost.visible && Math.random() < dt * 20) wisps.push({ x: gx + (Math.random() - 0.5) * 0.22, y: ghost.position.y - 0.1, z: gz, life: 0.8 });
      wisp.begin();
      for (let q = wisps.length - 1; q >= 0; q--) {
        const w = wisps[q]; w.life -= dt;
        if (w.life <= 0) { wisps.splice(q, 1); continue; }
        w.y += dt * 0.15;
        const m = wisp.next(); m.position.set(w.x, w.y, w.z); m.scale.setScalar(size * (1.4 - w.life)); m.material.opacity = 0.24 * w.life;
      }
      wisp.end();

      if (gh.mode === 'gone' && wasMode !== 'gone') {
        for (let q = 0; q < 44; q++) {
          const a = (q / 44) * TAU;
          flying.push({ kind: 'spark', x: gx, y: 0.6, z: gz, vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 1.6 + 0.5, vz: (Math.random() - 0.5), life: 1 });
        }
      }
      wasMode = gh.mode;

      const tgt = gh.target >= 0 && (gh.mode === 'walk' || gh.mode === 'attack') ? s.players[gh.target] : null;
      targetRing.visible = !!tgt && tgt.alive;
      beamDots.begin();
      if (targetRing.visible) {
        const rx = X(GHOST_ROOMX(s, gh.target)), rz = -0.45;
        targetRing.position.set(rx, 0.02, rz);
        targetRing.scale.setScalar(1 + Math.sin(tNow * 0.25) * 0.12);
        targetMat.opacity = gh.mode === 'attack' ? 0.80 : 0.48;
        if (gh.mode === 'walk') for (let q = 1; q < 10; q++) { const f = (q / 10 + (tNow * 0.01) % 0.1); const d = beamDots.next(); d.position.set(gx + (rx - gx) * f, 0.05, gz + (rz - gz) * f); }
      }
      beamDots.end();

      coin.begin(); windBit.begin(); spark.begin();
      for (let q = flying.length - 1; q >= 0; q--) {
        const f = flying[q]; f.life -= dt;
        if (f.life <= 0) { flying.splice(q, 1); continue; }
        f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        if (f.kind === 'coin') { const m = coin.next(); m.position.set(f.x, f.y, f.z); m.rotation.set(Math.PI / 2, 0, tNow * 0.3); m.scale.setScalar(Math.min(1, f.life * 2)); }
        else if (f.kind === 'wind') { const m = windBit.next(); m.position.set(f.x, f.y, f.z); m.rotation.y = Math.atan2(-f.vz, f.vx); m.material.opacity = f.life; }
        else { f.vy -= 2 * dt; const m = spark.next(); m.position.set(f.x, f.y, f.z); m.scale.setScalar(f.life * 2.2); m.material.opacity = f.life; }
      }
      coin.end(); windBit.end(); spark.end();

      dust.forEach((m) => { const u = m.userData; m.position.set(u.x + Math.sin(tNow / 90 + u.ph) * 0.3, u.y + Math.sin(tNow / 60 + u.ph * 2) * 0.1, u.z); });
      lamps.forEach((l, i) => {
        const near = Math.abs(l.position.x - gx) < 1.4 && ghost.visible;
        const f = near || rage ? (Math.sin(tNow * 1.3 + i * 7) > 0.3 ? 1 : 0.25) : 1;
        l.userData.glow.material.opacity = 0.35 * f;
        l.userData.bulb.material.color.set(f > 0.5 ? '#ffe6a6' : '#6a5a40');
      });

      const toDawn = Math.max(0, Math.min(1, (s.t - (GHOST_NIGHT - 60 * 35)) / (60 * 35)));
      scene.background.copy(night).lerp(angry, rage && toDawn < 0.5 ? 0.55 + Math.sin(tNow / 30) * 0.2 : 0).lerp(dawn, toDawn);
      scene.fog.color.copy(scene.background);
      skyMat.color.set('#1e1e52').lerp(tmp.set('#ff9a6a'), toDawn);
      moonDisc.position.y = 0.95 - toDawn * 1.0;
      moonGlow.position.y = moonDisc.position.y;
      sunDisc.visible = toDawn > 0.02;
      sunDisc.position.set(-2.7, -0.1 + toDawn * 1.2, -4.4);
      hemi.intensity = 1.85 + toDawn * 0.6;

      // Full-width portrait framing so ALL 4 rooms + outer walls + ghost fit 100% inside the phone screen!
      shake = Math.max(0, shake - dt);
      const isPort = camera.aspect < 1;
      camera.position.set(shake ? Math.sin(tNow * 3) * shake * 0.2 : 0, isPort ? 6.6 : 3.2, isPort ? 9.2 : 3.5);
      camera.lookAt(0, isPort ? 0.12 : 0.15, isPort ? -0.55 : -0.75);
      const wantFov = isPort ? 66 : 45;
      if (Math.abs(camera.fov - wantFov) > 0.1) { camera.fov = wantFov; camera.updateProjectionMatrix(); }
    },
  };
}

export default ghostView;
