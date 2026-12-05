/** The 3D picture of pin-spin on the TV (src/arcade/video/views.js picks it). */
import * as THREE from '../../../vendor/three.chitplay.min.js';
import { TAU, basic, canvasTex, ease, pool, std } from './common.js?v=20261120-0817';
import { SEAT_COLORS, TICK } from '../lib.js?v=20261120-0817';
import { FLY as PIN_FLY, GAP as PIN_GAP, LEVEL_TICKS as PIN_LEVEL_TICKS, isBigBoard as isPinBig, spinAt as pinSpinAt } from '../pin-spin.js?v=20261120-0817';

/* ─── Pin Spin: round corkboards spinning on a classroom wall ─── */
// the classroom's light at each level: morning green board, afternoon, evening, and the big-board spotlight
const PIN_MOODS = [
  { bg: '#20352a', light: 1.4, spot: 0.18 },
  { bg: '#1f3340', light: 1.3, spot: 0.22 },
  { bg: '#2c2235', light: 1.15, spot: 0.28 },
  { bg: '#161616', light: 0.95, spot: 0.4 },
];
function pinView() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PIN_MOODS[0].bg);
  const camera = new THREE.PerspectiveCamera(45, 1.6, 0.1, 60);
  camera.position.set(0, -0.2, 7.2);
  camera.lookAt(0, -0.2, 0);
  const hemi = new THREE.HemisphereLight('#fff6e6', '#1d2b22', 1.4);
  scene.add(hemi);
  const key = new THREE.DirectionalLight('#ffffff', 1.6);
  key.position.set(2, 3, 6);
  scene.add(key);
  // the classroom wall: a framed chalkboard with chalk sums, a ledge with chalk, a window's light
  const wall = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#8a6a48'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5a3d24'; g.fillRect(40, 30, w - 80, h - 80);
    g.fillStyle = '#ffffff'; g.fillRect(56, 46, w - 112, h - 112);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(255,255,255,.08)'; g.font = '26px "Comic Sans MS", system-ui, sans-serif';
    ['2 + 3 = 5', 'A B C', '7 × 8 = 56', '★', '3.14', 'x + y', '🙂', 'ChitPlay'].forEach((t, k) => g.fillText(t, 100 + (k % 4) * 220, 110 + Math.floor(k / 4) * 230));
    g.fillStyle = '#6b4a2b'; g.fillRect(40, h - 50, w - 80, 16);
    ['#ffffff', '#ffd23f', '#ff9aa8', '#9fd3ff'].forEach((c, k) => { g.fillStyle = c; g.fillRect(120 + k * 46, h - 58, 30, 8); });
  });
  const boardMat = new THREE.MeshBasicMaterial({ map: wall, color: PIN_MOODS[0].bg });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), boardMat);
  back.position.z = -2;
  scene.add(back);
  // window light falling across the wall, and a spotlight behind the boards
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 18), basic('#fff6d0', { transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false }));
  shaft.position.set(-4.5, 0, -1.9); shaft.rotation.z = 0.35;
  const spotMat = basic('#fff3c4', { transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false });
  const spot = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), spotMat);
  spot.position.set(0, 0.35, -1.95);
  scene.add(shaft, spot);
  // 6 distinct 3D Spinning Wheel designs — EVERY level gets its own fresh wheel look & color palette!
  const WHEEL_THEMES = [
    { a: '#cfa166', b: '#b58246', r1: '#7c4a1d', r2: '#ff7b29', r3: '#fff4d6', segs: 12, label: 'CP' },    // Lv 1: Classic Wood
    { a: '#0ea5e9', b: '#172554', r1: '#38bdf8', r2: '#38f9d7', r3: '#e0f2fe', segs: 10, label: 'CP' },    // Lv 2: Cyber Neon Blue
    { a: '#10b981', b: '#064e3b', r1: '#34d399', r2: '#fde047', r3: '#ecfdf5', segs: 14, label: 'CP' },    // Lv 3: Emerald Jade
    { a: '#8b5cf6', b: '#2e1065', r1: '#c4b5fd', r2: '#f472b6', r3: '#fdf4ff', segs: 16, label: 'CP' },    // Lv 4: Amethyst Vortex
    { a: '#b91c1c', b: '#1f0a0e', r1: '#ffd23f', r2: '#ff4d4d', r3: '#fde047', segs: 12, label: '👑' },     // Lv 5 / Boss: Crimson Obsidian
    { a: '#f59e0b', b: '#78350f', r1: '#fef08a', r2: '#fb923c', r3: '#fffbeb', segs: 12, label: 'CP' },    // Lv 6: Golden Sunburst
  ];
  const makeWheelTex = (th, boss) => canvasTex(512, 512, (g, w) => {
    const r = w / 2, segs = th.segs || 12;
    for (let k = 0; k < segs; k++) {
      const a0 = (k / segs) * TAU, a1 = ((k + 1) / segs) * TAU;
      g.beginPath(); g.moveTo(r, r); g.arc(r, r, r, a0, a1); g.closePath();
      g.fillStyle = k % 2 ? th.a : th.b;
      g.fill();
    }
    // subtle texture speckles
    for (let k = 0; k < 500; k++) {
      const a = k * 2.399, d = Math.sqrt(k / 500) * (r - 14);
      g.fillStyle = k % 2 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.14)';
      g.fillRect(r + Math.cos(a) * d, r + Math.sin(a) * d, 3, 3);
    }
    // concentric target rings
    [[r * 0.91, th.r1, 10], [r * 0.68, th.r2, 12], [r * 0.44, th.r3, 8]].forEach(([rad, col, lw]) => {
      g.strokeStyle = col; g.lineWidth = lw;
      g.beginPath(); g.arc(r, r, rad, 0, TAU); g.stroke();
    });
    // center metallic gold medallion
    const med = g.createRadialGradient(r - 14, r - 14, 8, r, r, r * 0.28);
    med.addColorStop(0, '#fff7c2'); med.addColorStop(0.55, '#ffd23f'); med.addColorStop(1, '#b45309');
    g.fillStyle = med; g.beginPath(); g.arc(r, r, r * 0.27, 0, TAU); g.fill();
    g.strokeStyle = boss ? '#ff3b30' : '#78350f'; g.lineWidth = 6; g.stroke();
    g.fillStyle = boss ? '#7f1d1d' : '#5a2500';
    g.font = '900 50px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(th.label, r, r + 3);
  });
  const wheelFaces = WHEEL_THEMES.map((th, idx) => makeWheelTex(th, idx === 4));
  const faceForLevel = (lv) => isPinBig(lv) ? wheelFaces[4] : wheelFaces[((lv - 1) % 5 === 4 ? 5 : (lv - 1) % 6)];
  const rim = std('#5c3a1e', { roughness: 0.72, metalness: 0.2 });
  const brass = std('#f5c542', { metalness: 0.82, roughness: 0.22, emissive: '#784c00', emissiveIntensity: 0.3 });
  const steel = std('#eef4fa', { metalness: 0.92, roughness: 0.14 });
  const heads = SEAT_COLORS.map(c => std(c, { roughness: 0.2, metalness: 0.28, emissive: c, emissiveIntensity: 0.18 }));
  const pin = (seat) => {
    const k = new THREE.Group();
    const hMat = heads[seat % heads.length];
    // razor-sharp chrome tip + brushed steel needle shaft
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.16, 10), steel); tip.position.y = 0.36;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.32, 10), steel); shaft.position.y = 0.14;
    // gleaming gold collar ferrule
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, 0.07, 14), brass); collar.position.y = -0.02;
    // sleek sculpted dart/pin handle
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.105, 0.18, 18), hMat); grip.position.y = -0.14;
    // glossy domed crown cap + gold accent band
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 12), hMat); cap.scale.set(1, 0.58, 1); cap.position.y = -0.24;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.014, 8, 20), brass); band.rotation.x = Math.PI / 2; band.position.y = -0.22;
    k.add(tip, shaft, collar, grip, cap, band);
    return k;
  };
  // Golden 3D-shaded CP Coin target badge (replaces the old star sticker!)
  const cpCoinTex = canvasTex(128, 128, (g, w) => {
    const r = w / 2;
    const gr = g.createRadialGradient(r - 14, r - 16, 6, r, r, r - 2);
    gr.addColorStop(0, '#fff9c4'); gr.addColorStop(0.48, '#ffd54f'); gr.addColorStop(0.84, '#f59e0b'); gr.addColorStop(1, '#b45309');
    g.beginPath(); g.arc(r, r, r - 4, 0, TAU); g.fillStyle = gr; g.fill();
    g.lineWidth = 6; g.strokeStyle = '#fff3b0'; g.stroke();
    g.beginPath(); g.arc(r, r, r - 14, 0, TAU); g.lineWidth = 3; g.strokeStyle = 'rgba(138, 68, 0, .65)'; g.stroke();
    g.fillStyle = '#7c2d00'; g.font = '900 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('CP', r, r + 3);
    g.fillStyle = '#fff9d6'; g.fillText('CP', r - 1.5, r + 1);
  });
  const cpCoinMat = new THREE.MeshBasicMaterial({ map: cpCoinTex, transparent: true });
  const cpCoinGlowMat = basic('#ffd23f', { transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false });
  const targets = [];
  const slots = (n) => ({ 1: [0], 2: [-1.7, 1.7], 3: [-2.4, 0, 2.4], 4: [-2.7, -0.9, 0.9, 2.7] })[n] || [0];
  const TICKS = 48;
  const make = (i) => {
    const grp = new THREE.Group();
    const faceMat = std('#ffffff', { map: wheelFaces[0], roughness: 0.78, metalness: 0.08, emissive: '#000000' });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.28, 48), [rim, faceMat, faceMat]);
    disc.rotation.x = Math.PI / 2;
    // gleaming 3D metallic brass rim around the spinning wheel + 12 rim studs
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(1.01, 0.055, 10, 48), brass);
    bezel.position.z = 0.09;
    const spin = new THREE.Group();
    spin.add(disc, bezel);
    for (let s0 = 0; s0 < 12; s0++) {
      const a = (s0 / 12) * TAU;
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), brass);
      stud.position.set(Math.cos(a) * 1.01, Math.sin(a) * 1.01, 0.14);
      spin.add(stud);
    }
    grp.add(spin);
    // expanding impact shockwave ring on every pin stick!
    const waveMat = basic('#ffd23f', { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const wave = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.035, 8, 48), waveMat);
    wave.position.z = 0.16;
    grp.add(wave);
    // subtle glowing aim guide line from waiting pin up to landing zone
    const aimMat = basic('#7dff9a', { transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false });
    const aimLine = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 1.32), aimMat);
    aimLine.position.set(0, -1.96, 0.02);
    grp.add(aimLine);
    const flying = pin(i);
    grp.add(flying);
    const waiting = pin(i);
    grp.add(waiting);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.03, 6, 48), basic(SEAT_COLORS[i]));
    grp.add(ring);
    // the time left for this level: a ring of dots round the board, green to red
    const clock = Array.from({ length: TICKS }, (_, k) => { const a = Math.PI / 2 - (k / TICKS) * TAU; const d = new THREE.Mesh(new THREE.CircleGeometry(0.034, 8), basic('#7dff9a')); d.position.set(Math.cos(a) * 1.66, Math.sin(a) * 1.66, 0); grp.add(d); return d; });
    // where the next pin will land: glowing green arc when clear, pulsing red when blocked
    const landMat = basic('#5dff8a', { transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const land = new THREE.Mesh(new THREE.TorusGeometry(1.20, 0.085, 6, 20, PIN_GAP * 2), landMat);
    land.rotation.z = -Math.PI / 2 - PIN_GAP;
    land.position.z = 0.14;
    grp.add(land);
    scene.add(grp);
    return { grp, spin, faceMat, wave, waveMat, waveT: 0, aimLine, aimMat, flying, waiting, ring, clock, land, landMat, pins: [], stars: [], level: 0, shake: 0, seat: i, count: 0, starsN: 0, alive: true, flash: 0, fall: null, rot: 0 };
  };
  const bits = pool(scene, () => new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), basic('#ffffff', { side: THREE.DoubleSide, transparent: true })));
  const parts = [];
  const burst = (x, y, n, colors, speed = 2) => { for (let q = 0; q < n; q++) { const a = Math.random() * TAU, v = speed * (0.4 + Math.random()); parts.push({ x, y, z: 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + Math.random() * 0.4, c: colors[q % colors.length], r: Math.random() * 6 }); } };
  let shake = 0;
  const want = new THREE.Color();
  return {
    scene, camera,
    update(s, dt, alpha = 0) {
      const isPort = camera.aspect < 1;
      const xs = slots(s.n);
      const scale = s.n > 2 ? 0.62 : s.n === 2 ? 0.85 : (isPort ? 1.06 : 1);
      const boardY = isPort ? 0.10 : 0.35;
      const tNow = s.t + alpha;
      const lv = s.players[0]?.level || 1;
      const mood = PIN_MOODS[isPinBig(lv) ? 3 : Math.min(2, Math.floor((lv - 1) / 2) % 3)];
      const k = 1 - Math.exp(-dt * 1.5);
      scene.background.lerp(want.set(mood.bg), k);
      boardMat.color.lerp(want.set(mood.bg).offsetHSL(0, 0, 0.12), k);
      hemi.intensity = ease(hemi.intensity, mood.light, k);
      spotMat.opacity = ease(spotMat.opacity, mood.spot * 0.35, k);
      spot.position.y = boardY;
      s.players.forEach((p, i) => {
        if (!targets[i]) targets[i] = make(i);
        const T = targets[i];
        T.grp.position.set(xs[i], boardY, 0);
        T.grp.scale.setScalar(scale);
        const big = isPinBig(p.level);
        // a new level: a brand-new themed wheel pops in with confetti!
        if (T.level !== p.level) {
          if (T.level) burst(xs[i], boardY, 32, ['#ff5a4f', '#ffd23f', '#39b6ff', '#5be37d', '#ffffff'], 3);
          T.level = p.level; T.shake = 0.38; T.faceMat.map = faceForLevel(p.level); T.faceMat.needsUpdate = true;
        }
        if (T.shake > 0) { T.shake -= dt; T.spin.scale.setScalar((big ? 1.08 : 1) + Math.sin(T.shake * 40) * 0.04); } else T.spin.scale.setScalar(big ? 1.08 : 1);
        // smooth: the board keeps turning between ticks
        const rot = p.alive ? p.rot + pinSpinAt(p.level, p.lt) * TICK * alpha : p.rot;
        T.spin.rotation.z = rot;
        // a pin went in: board recoils + expanding shockwave ring + colored sparks; gold star -> golden fountain!
        if (p.stuck.length > T.count && T.count) {
          T.shake = Math.max(T.shake, 0.16);
          T.waveT = 0.42;
          T.waveMat.color.set(SEAT_COLORS[i]);
          burst(xs[i], boardY - 1.24 * scale, 12, [SEAT_COLORS[i], '#ffd23f', '#ffffff'], 1.9);
        }
        if (p.stars.length < T.starsN) {
          T.waveT = 0.55;
          T.waveMat.color.set('#ffd23f');
          burst(xs[i], boardY - 0.9 * scale, 26, ['#ffd23f', '#fff3a0', '#ffffff'], 2.8);
        }
        if (T.waveT > 0) {
          T.waveT = Math.max(0, T.waveT - dt);
          const pW = 1 - T.waveT / 0.55;
          T.wave.visible = true;
          T.wave.scale.setScalar(1 + pW * 0.55);
          T.waveMat.opacity = (T.waveT / 0.55) * 0.75;
        } else T.wave.visible = false;
        T.count = p.stuck.length; T.starsN = p.stars.length;
        // knocked another pin: it bounces off, the board flashes red, the camera jolts
        if (T.alive && !p.alive && p.hitAt != null) { T.fall = { y: -1.2, vy: 2.4, r: 0 }; T.flash = 0.6; if (i === 0) shake = 0.35; }
        T.alive = p.alive;
        T.flash = Math.max(0, T.flash - dt);
        T.faceMat.emissive.set(T.flash > 0 ? '#7a0000' : '#000000');
        while (T.pins.length < p.stuck.length) { const kk = pin(i); T.spin.add(kk); T.pins.push(kk); }
        T.pins.forEach((kk, n) => {
          const a = p.stuck[n];
          kk.visible = a != null;
          if (a == null) return;
          kk.position.set(Math.cos(a) * 1.26, Math.sin(a) * 1.26, 0.07);
          kk.rotation.z = a + Math.PI / 2;
        });
        while (T.stars.length < p.stars.length) {
          const sg = new THREE.Group();
          const st = new THREE.Mesh(new THREE.CircleGeometry(0.24, 24), cpCoinMat);
          const gl = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), cpCoinGlowMat);
          gl.position.z = -0.01;
          sg.add(gl, st);
          T.spin.add(sg); T.stars.push(sg);
        }
        T.stars.forEach((st, n) => { const a = p.stars[n]; st.visible = a != null; if (a != null) { st.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0.16); st.rotation.z = -rot; st.scale.setScalar(1.0 + Math.sin(tNow * 0.18 + n) * 0.10); } });
        // the pin in the air (smooth), the next one waiting, or the one bouncing off
        const flyLeft = Math.max(0, p.fly - (p.fly > 0 ? alpha : 0));
        T.flying.visible = (p.alive && p.fly > 0) || !!T.fall;
        if (T.fall) {
          T.fall.vy -= 9 * dt; T.fall.y += T.fall.vy * dt; T.fall.r += dt * 9;
          T.flying.position.set(0.4 * (1 - T.fall.vy / 2.4), T.fall.y, 0.3); T.flying.rotation.z = T.fall.r;
          if (T.fall.y < -4) T.fall = null;
        } else { T.flying.position.set(0, -1.3 - (flyLeft / PIN_FLY) * 1.55, 0.08); T.flying.rotation.z = 0; }
        T.waiting.visible = p.alive && p.fly === 0 && p.pins > 0;
        T.waiting.position.set(0, -2.82 + Math.sin(tNow * 0.15) * 0.04, 0.08);
        T.ring.visible = s.n > 1;
        T.grp.rotation.z = p.alive ? 0 : Math.sin(tNow * 0.5) * 0.04;
        // the landing spot + subtle guide beam: green when clear, red when blocked
        const ahead = -Math.PI / 2 - (p.rot + pinSpinAt(p.level, p.lt) * TICK * PIN_FLY);
        const clear = p.stuck.every((x) => { let d = ((x - ahead) % TAU + TAU) % TAU; if (d > Math.PI) d -= TAU; return Math.abs(d) > PIN_GAP; });
        T.land.visible = p.alive && p.pins > 0;
        T.landMat.color.set(clear ? '#5dff8a' : '#ff3b3b');
        T.landMat.opacity = clear ? 0.78 : 0.78 + Math.sin(tNow * 0.8) * 0.2;
        T.aimLine.visible = p.alive && p.pins > 0 && p.fly === 0;
        T.aimMat.color.set(clear ? '#5dff8a' : '#ff4d4d');
        T.aimMat.opacity = clear ? 0.22 : 0.32;
        // the level's clock
        const left = Math.max(0, 1 - p.lt / PIN_LEVEL_TICKS), lit = Math.ceil(left * TICKS);
        T.clock.forEach((d, n) => { d.visible = p.alive && n < lit; d.material.color.set(left > 0.3 ? '#7dff9a' : left > 0.15 ? '#ffd23f' : '#ff5a4f'); });
      });
      // flying bits
      bits.begin();
      for (let q = parts.length - 1; q >= 0; q--) {
        const b = parts[q];
        b.life -= dt;
        if (b.life <= 0) { parts.splice(q, 1); continue; }
        b.vy -= 4 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += dt * 8;
        const m = bits.next(); m.position.set(b.x, b.y, b.z); m.rotation.set(b.r, b.r * 0.6, 0); m.material.color.set(b.c); m.material.opacity = Math.min(1, b.life * 2);
      }
      bits.end();
      shake = Math.max(0, shake - dt);
      const wantFov = isPort ? 50 : 45;
      if (Math.abs(camera.fov - wantFov) > 0.1) { camera.fov = wantFov; camera.updateProjectionMatrix(); }
      const halfNeed = s.n === 1 ? 2.15 : s.n === 2 ? 3.25 : 3.7;
      const portZ = Math.max(9.0, halfNeed / (Math.tan((wantFov * Math.PI) / 360) * Math.max(0.40, camera.aspect)));
      camera.position.set(shake ? Math.sin(tNow * 2.7) * shake * 0.3 : 0, isPort ? -0.35 : -0.2, isPort ? portZ : 7.2);
      camera.lookAt(0, isPort ? -0.35 : -0.2, 0);
    },
  };
}

export default pinView;
