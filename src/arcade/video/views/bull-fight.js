/** The 3D picture of bull-fight on the TV (src/arcade/video/views.js picks it). */
import * as THREE from '../../../vendor/three.chitplay.min.js';
import { TAU, basic, box, canvasTex, ease, pool, std, toX, toZ, turnTo, wrapAngle } from './common.js?v=20261120-0817';
import { SEAT_COLORS, TICK } from '../lib.js?v=20261120-0817';
import { CX as BULL_CX, CY as BULL_CY } from '../bull-fight.js?v=20261120-0817';

/* ─── Bull Fight: Sunlit Golden-Dusk 3D Village Wrestling Arena, Festival Bulls & Shockwave Horn Clashes ─── */
function bullView() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#f4ba74');
  // Clear horizon fog so the wooden stands & cheering village crowd look crisp on portrait phones!
  scene.fog = new THREE.Fog('#f4ba74', 15, 36);
  const camera = new THREE.PerspectiveCamera(45, 1.6, 0.1, 70);
  const hemi = new THREE.HemisphereLight('#fff6e0', '#8f5f30', 1.38);
  const sun = new THREE.DirectionalLight('#ffe6b8', 1.85);
  sun.position.set(-3, 7, 3);
  const rimLight = new THREE.DirectionalLight('#ffd27a', 0.55);
  rimLight.position.set(4, 3, -5);
  scene.add(hemi, sun, rimLight);

  // Warm village ground outside + concentric raked golden sand arena inside
  const groundTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#a7743f'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 400; k++) { g.fillStyle = k % 2 ? 'rgba(80,50,20,.18)' : 'rgba(255,230,180,.12)'; g.fillRect((k * 37) % w, (k * 61) % h, 2, 2); }
  }, [12, 10]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), std('#ffffff', { map: groundTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.01;
  scene.add(ground);

  const sandTex = canvasTex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    gr.addColorStop(0, '#f5e2b5'); gr.addColorStop(0.85, '#e6c585'); gr.addColorStop(1, '#d4aa63');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(150,105,45,.20)'; g.lineWidth = 2;
    for (let r = 14; r < w / 2; r += 11) { g.beginPath(); g.arc(w / 2, h / 2, r, 0, TAU); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3;
    g.beginPath(); g.arc(w / 2, h / 2, 28, 0, TAU); g.stroke();
    for (let k = 0; k < 500; k++) { g.fillStyle = 'rgba(120,80,30,.10)'; g.fillRect((k * 53) % w, (k * 29) % h, 2, 2); }
  });
  const sand = new THREE.Mesh(new THREE.CircleGeometry(1, 64), std('#ffffff', { map: sandTex, roughness: 0.96 }));
  sand.rotation.x = -Math.PI / 2;
  const rimMat = basic('#ffffff');
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.028, 8, 80), rimMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.02;
  const warnMat = basic('#ff3b2f', { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const warn = new THREE.Mesh(new THREE.TorusGeometry(1, 0.065, 8, 80), warnMat);
  warn.rotation.x = Math.PI / 2; warn.position.y = 0.03;
  const ring = new THREE.Group();
  ring.add(sand, rim, warn);
  scene.add(ring);

  // Wooden village fence + festive waving flags on posts (clean open sky — no dangling back bunting!)
  const wood = std('#6b4223', { roughness: 0.8 });
  const FENCE = 2.35;
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * TAU, post = box(0.07, 0.46, 0.07, wood);
    post.position.set(Math.cos(a) * FENCE, 0.23, Math.sin(a) * FENCE);
    scene.add(post);
    if (k % 6 === 0) {
      const pole = box(0.03, 0.92, 0.03, wood); pole.position.set(post.position.x, 0.46, post.position.z);
      const f = box(0.02, 0.18, 0.28, basic(['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#f97316', '#a855f7'][(k / 6) % 6]));
      f.position.set(post.position.x, 0.82, post.position.z + 0.14);
      f.userData.flag = k;
      scene.add(pole, f);
    }
  }
  [0.16, 0.36].forEach((y) => {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(FENCE, 0.024, 6, 96), wood);
    rail.rotation.x = Math.PI / 2; rail.position.set(0, y, 0); scene.add(rail);
  });
  const flags = [];
  scene.traverse((m) => { if (m.userData.flag != null) flags.push(m); });

  // 3-tier village wooden stands + lively cheering crowd
  const standMat = std('#7a5634', { roughness: 0.9 });
  for (let tier = 0; tier < 3; tier++) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(2.9 + tier * 0.45, 2.9 + tier * 0.45, 0.22, 48, 1, true, 0.6, TAU - 1.2), standMat);
    st.position.set(0, 0.11 + tier * 0.25, 0);
    scene.add(st);
  }
  const crowdCols = ['#ef4444', '#2563eb', '#eab308', '#16a34a', '#9333ea', '#ea580c', '#f8fafc', '#0d9488'];
  const crowd = [];
  for (let k = 0; k < 84; k++) {
    const tier = k % 3, a = ((k * 137.5) % 360) * Math.PI / 180;
    if (Math.sin(a) > 0.55) continue;
    const r = 2.95 + tier * 0.45;
    const p = new THREE.Group();
    const body = box(0.13, 0.2, 0.1, std(crowdCols[k % crowdCols.length], { roughness: 0.88 }));
    body.position.y = 0.1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), std(['#f1c27d', '#c68642', '#8d5524', '#e0ac69'][k % 4]));
    head.position.y = 0.26;
    p.add(body, head);
    p.position.set(Math.cos(a) * r, 0.22 + tier * 0.25, Math.sin(a) * r);
    p.lookAt(0, p.position.y, 0);
    p.userData = { base: p.position.y, ph: k * 0.7 };
    scene.add(p);
    crowd.push(p);
  }

  // Sculpted 3D Festival Wrestling Bulls (Royal Golden Horns + Nose Ring + Embroidered Blanket!)
  const bull = (color, band, isHero) => {
    const g = new THREE.Group();
    const hide = std(color, { roughness: 0.68, metalness: 0.08 });
    const goldMat = std('#ffd23f', { metalness: 0.85, roughness: 0.22, emissive: '#785000', emissiveIntensity: 0.25 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.35, 6, 14), hide);
    body.rotation.z = Math.PI / 2; body.position.y = 0.33;
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), hide);
    hump.position.set(0.15, 0.47, 0); hump.scale.set(1.05, 0.82, 1);
    const neck = box(0.17, 0.19, 0.21, hide); neck.position.set(0.30, 0.39, 0);

    const head = new THREE.Group();
    head.position.set(0.41, 0.39, 0);
    const skull = box(0.21, 0.20, 0.21, hide);
    const snout = box(0.085, 0.115, 0.155, std('#d9a38a', { roughness: 0.58 })); snout.position.set(0.125, -0.04, 0);
    const noseRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 6, 16), goldMat);
    noseRing.position.set(0.17, -0.075, 0); noseRing.rotation.y = Math.PI / 2;
    const hornBaseMat = std('#f6ecd5', { roughness: 0.30 });
    const hornTipMat = isHero ? goldMat : std('#e2e8f0', { metalness: 0.7, roughness: 0.25 });
    [-1, 1].forEach((side) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.13, 8), hornBaseMat);
      base.rotation.x = side * 1.2; base.position.set(0.02, 0.105, side * 0.125);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.15, 8), hornTipMat);
      tip.position.set(0.055, 0.20, side * 0.21); tip.rotation.set(side * -0.3, 0, -0.5);
      const ear = box(0.04, 0.05, 0.10, hide); ear.position.set(-0.04, 0.04, side * 0.145); ear.rotation.x = side * 0.5;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.023, 8, 6), basic('#111111')); eye.position.set(0.085, 0.045, side * 0.095);
      head.add(base, tip, ear, eye);
    });
    head.add(skull, snout, noseRing);

    const blanket = box(0.36, 0.055, 0.42, std(band, { roughness: 0.52, emissive: band, emissiveIntensity: isHero ? 0.18 : 0.06 }));
    blanket.position.set(-0.02, 0.51, 0);
    const trim = box(0.38, 0.032, 0.44, isHero ? goldMat : std('#cbd5e1', { metalness: 0.7, roughness: 0.25 }));
    trim.position.set(-0.02, 0.485, 0);

    const legs = [[-0.17, -0.105], [-0.17, 0.105], [0.17, -0.105], [0.17, 0.105]].map(([x, z]) => {
      const pivot = new THREE.Group(); pivot.position.set(x, 0.24, z);
      const l = box(0.078, 0.24, 0.078, hide); l.position.y = -0.12;
      const hoof = box(0.084, 0.045, 0.084, std('#241812')); hoof.position.y = -0.23;
      pivot.add(l, hoof); g.add(pivot);
      return pivot;
    });
    const tail = new THREE.Group(); tail.position.set(-0.37, 0.39, 0);
    const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 5), hide); tl.position.y = -0.13;
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 5), std('#241812')); tuft.position.y = -0.27;
    tail.add(tl, tuft);
    g.add(body, hump, neck, head, blanket, trim, tail);
    g.userData = { legs, tail, head, walk: 0 };
    return g;
  };
  const bulls = [bull('#854d27', SEAT_COLORS[0], true), bull('#29201c', SEAT_COLORS[1], false)];

  // Ground rings & charge-ready directional arrow (bright Gold-Crimson for YOU, subtle Blue for rival!)
  const marks = SEAT_COLORS.slice(0, 2).map((c, idx) => {
    const g = new THREE.Group();
    const mat = basic(idx === 0 ? '#ffd23f' : c, { transparent: true, opacity: idx === 0 ? 0.9 : 0.65, depthWrite: false });
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.32, idx === 0 ? 0.026 : 0.018, 6, 40), mat); r.rotation.x = Math.PI / 2;
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.17, 3), mat); arrow.rotation.set(0, 0, -Math.PI / 2); arrow.position.set(0.45, 0, 0);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.30, 20), basic('#000000', { transparent: true, opacity: 0.28, depthWrite: false })); shadow.rotation.x = -Math.PI / 2;
    g.add(shadow, r, arrow);
    g.userData = { mat, arrow };
    scene.add(g);
    return g;
  });
  scene.add(...bulls);

  // Expanding 3D Horn-Clash Shockwave Ring!
  const clashWaveMat = basic('#ffd23f', { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const clashWave = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.048, 8, 32), clashWaveMat);
  clashWave.rotation.x = Math.PI / 2; clashWave.visible = false;
  scene.add(clashWave);
  let lastClashAt = -99, clashT = 0;

  const puffs = [];
  const puff = pool(scene, () => new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), basic('#e3c48e', { transparent: true, opacity: 0.65, depthWrite: false })));
  const starMat = basic('#ffe066');
  const stars = bulls.map(() => {
    const g = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.038), starMat);
      st.position.set(Math.cos((k * TAU) / 3) * 0.15, 0, Math.sin((k * TAU) / 3) * 0.15);
      g.add(st);
    }
    scene.add(g); return g;
  });

  const shown = [null, null];
  let ringShown = null, shake = 0, jump = 0, camX = 0, camZ = 0;
  const lastStun = [0, 0], lastCharge = [0, 0];
  const addPuff = (x, y, z, vx, vy, vz, life, size, color) => puffs.push({ x, y, z, vx, vy, vz, life, max: life, size, color });

  return {
    scene, camera,
    update(s, dt, alpha = 0) {
      const tNow = s.t + alpha;
      if (ringShown == null) ringShown = s.ring;
      ringShown += (s.ring - ringShown) * (1 - Math.exp(-dt * 8));
      ring.scale.setScalar(ringShown / 100);
      const shrinking = s.clock > 60 * 22 && s.pause <= 0;
      let danger = 0;

      s.bulls.forEach((b, i) => {
        const tx = b.x + (s.pause > 0 ? 0 : b.vx * TICK * alpha), ty = b.y + (s.pause > 0 ? 0 : b.vy * TICK * alpha);
        let v = shown[i];
        if (!v || Math.hypot(tx - v.x, ty - v.y) > 60) v = shown[i] = { x: tx, y: ty, dir: b.dir };
        const k = 1 - Math.exp(-dt * 26);
        v.x += (tx - v.x) * k; v.y += (ty - v.y) * k;
        v.dir = wrapAngle(v.dir + turnTo(b.dir, v.dir) * (1 - Math.exp(-dt * 15)));
        const m = bulls[i], u = m.userData;
        const speed = Math.hypot(b.vx, b.vy);
        const charging = b.charge > 0;
        m.position.set(toX(v.x), charging ? Math.abs(Math.sin(tNow * 0.65)) * 0.045 : 0, toZ(v.y));
        m.rotation.y = -v.dir;
        m.rotation.x = b.stun > 0 ? Math.sin(tNow * 0.85) * 0.14 : 0;
        m.rotation.z = charging ? -0.14 : 0;
        u.walk += dt * Math.min(19, 4 + speed / 17);
        const swing = Math.min(0.75, speed / 250);
        u.legs.forEach((l, q) => { l.rotation.z = Math.sin(u.walk + (q % 2 ? Math.PI : 0) + (q > 1 ? Math.PI / 2 : 0)) * swing; });
        u.head.rotation.z = charging ? -0.48 : b.cool <= 0 ? -0.16 + Math.sin(tNow * 0.12) * 0.05 : 0;
        u.tail.rotation.x = Math.sin(tNow * 0.16 + i) * 0.5;

        const mk = marks[i];
        mk.position.set(toX(v.x), 0.02, toZ(v.y));
        mk.rotation.y = -v.dir;
        mk.userData.arrow.scale.setScalar(b.cool <= 0 ? 1.35 + Math.sin(tNow * 0.32) * 0.18 : 0.78);
        mk.userData.mat.opacity = b.cool <= 0 ? (i === 0 ? 0.96 : 0.75) : 0.45;

        if (charging && Math.random() < 0.85) addPuff(m.position.x - Math.cos(v.dir) * 0.32, 0.06, m.position.z - Math.sin(v.dir) * 0.32, (Math.random() - 0.5) * 0.45, 0.55, (Math.random() - 0.5) * 0.45, 0.6, 1.05, '#e3c48e');
        if (b.cool <= 0 && Math.random() < 0.06) addPuff(m.position.x + Math.cos(v.dir) * 0.52, 0.33, m.position.z + Math.sin(v.dir) * 0.52, Math.cos(v.dir) * 0.32, 0.16, Math.sin(v.dir) * 0.32, 0.5, 0.52, '#ffffff');
        if (charging && !lastCharge[i]) for (let q = 0; q < 10; q++) addPuff(m.position.x, 0.05, m.position.z, (Math.random() - 0.5) * 1.35, 0.45, (Math.random() - 0.5) * 1.35, 0.65, 1.3, '#e3c48e');
        lastCharge[i] = charging ? 1 : 0;

        if (b.stun > lastStun[i] && b.stun >= 20) {
          const o = bulls[1 - i].position;
          const hx = (m.position.x + o.x) / 2, hz = (m.position.z + o.z) / 2;
          for (let q = 0; q < 20; q++) { const a = (q / 20) * TAU; addPuff(hx, 0.36, hz, Math.cos(a) * 1.9, 0.7 + Math.random(), Math.sin(a) * 1.9, 0.48, 0.65, '#ffe066'); }
          shake = 0.36; jump = 1.1;
        }
        lastStun[i] = b.stun;

        const st = stars[i];
        st.visible = b.stun > 0;
        if (st.visible) { st.position.set(m.position.x + Math.cos(v.dir) * 0.36, 0.70, m.position.z + Math.sin(v.dir) * 0.36); st.rotation.y = tNow * 0.32; }
        danger = Math.max(danger, s.pause > 0 ? 0 : 1 - Math.max(0, (s.ring - Math.hypot(b.x - BULL_CX, b.y - BULL_CY))) / 40);
      });

      // Horn Clash 3D Shockwave Ring!
      if (s.clashAt != null && s.clashAt !== lastClashAt) {
        lastClashAt = s.clashAt;
        clashWave.position.set(toX(s.clashX), 0.14, toZ(s.clashY));
        clashT = 0.38;
        shake = Math.max(shake, 0.34);
        jump = Math.max(jump, 1);
      }
      if (clashT > 0) {
        clashT = Math.max(0, clashT - dt);
        const f = 1 - clashT / 0.38;
        clashWave.visible = true;
        clashWave.scale.setScalar(0.8 + f * 3.0);
        clashWaveMat.opacity = (clashT / 0.38) * 0.88;
      } else clashWave.visible = false;

      warnMat.opacity = Math.max(shrinking ? 0.38 + Math.sin(tNow * 0.22) * 0.2 : 0, danger * (0.52 + Math.sin(tNow * 0.4) * 0.3));

      puff.begin();
      for (let q = puffs.length - 1; q >= 0; q--) {
        const p = puffs[q];
        p.life -= dt;
        if (p.life <= 0) { puffs.splice(q, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 0.6 * dt;
        const m = puff.next(); m.position.set(p.x, p.y, p.z);
        m.scale.setScalar(p.size * (1.6 - p.life / p.max));
        m.material.opacity = 0.65 * (p.life / p.max);
        m.material.color.set(p.color);
      }
      puff.end();

      jump = Math.max(0, jump - dt * 1.4);
      crowd.forEach((p) => { p.position.y = p.userData.base + Math.abs(Math.sin(tNow * 0.08 + p.userData.ph)) * 0.025 + jump * Math.abs(Math.sin(tNow * 0.5 + p.userData.ph)) * 0.14; });
      flags.forEach((f, q) => { f.rotation.y = Math.sin(tNow * 0.12 + q) * 0.42; });

      // Crisp centered portrait framing cleanly between top HUD (y = 250) and bottom Charge bar!
      const mx = (toX(shown[0]?.x ?? 320) + toX(shown[1]?.x ?? 320)) / 2, mz = (toZ(shown[0]?.y ?? 221) + toZ(shown[1]?.y ?? 221)) / 2;
      camX = ease(camX, mx * 0.22, 1 - Math.exp(-dt * 2.5));
      camZ = ease(camZ, mz * 0.18, 1 - Math.exp(-dt * 2.5));
      shake = Math.max(0, shake - dt);
      const sx = shake ? Math.sin(tNow * 2.3) * shake * 0.22 : 0;
      const isPort = camera.aspect < 1;
      if (isPort) {
        camera.fov = 56;
        camera.position.set(camX + sx, 5.8, 5.0 + camZ);
      } else {
        camera.fov = 45;
        camera.position.set(camX + sx, 3.25, 2.75 + camZ);
      }
      camera.updateProjectionMatrix();
      camera.lookAt(camX * 0.65, 0, -0.05 + camZ * 0.65);
    },
  };
}

export default bullView;
