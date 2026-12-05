/** The 3D picture of spin-duel on the TV (src/arcade/video/views.js picks it). */
import * as THREE from '../../../vendor/three.chitplay.min.js';
import { TAU, basic, box, canvasTex, lights, pool, std } from './common.js?v=20261120-0817';
import { H as HOOP_H, SEAT_COLORS, TICK, W as HOOP_W } from '../lib.js?v=20261120-0817';
import { selectedGameCosmetic } from '../../game-cosmetics.js?v=20261120-0817';

/* ─── Spin Duel: pro 3D Beyblade-style stadium with clash sparks, rush aura & knockouts ─── */
function spinDuelView() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#131e33');
  const camera = new THREE.PerspectiveCamera(44, 1.6, 0.1, 60);
  camera.position.set(0, 5.2, 6.2); camera.lookAt(0, 0, 0);
  lights(scene, { sky: '#f8f8ff', ground: '#2a2a40', sun: 1.9 });

  // Full-screen wooden stadium deck floor (fills tall portrait phones cleanly with zero sky gap!)
  const floorTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#4e3622'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      g.fillStyle = (y / 32) % 2 ? 'rgba(255,220,175,.07)' : 'rgba(20,10,4,.12)';
      g.fillRect(0, y, w, 32);
      g.fillStyle = 'rgba(25,14,6,.28)'; g.fillRect(0, y, w, 2);
    }
  }, [4, 4]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), std('#ffffff', { map: floorTex, roughness: 0.88 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.3; scene.add(floor);

  // Centered 3D Beyblade Stadium Bowl (aligned 100% with physics CX, CY at z = 0!)
  const stage = new THREE.Group(); stage.position.set(0, 0, 0); scene.add(stage);
  const dishTex = canvasTex(512, 512, (g, w) => {
    const r = w / 2;
    const gr = g.createRadialGradient(r, r, 12, r, r, r);
    gr.addColorStop(0, '#c2d1e0'); gr.addColorStop(0.55, '#6d8299'); gr.addColorStop(0.84, '#3b4d63'); gr.addColorStop(1, '#1e293b');
    g.fillStyle = gr; g.beginPath(); g.arc(r, r, r, 0, TAU); g.fill();
    // outer red knockout danger zone ring
    g.strokeStyle = 'rgba(255, 75, 75, .42)'; g.lineWidth = 22;
    g.beginPath(); g.arc(r, r, r - 18, 0, TAU); g.stroke();
    // sleek metallic battle rings & crosshairs
    g.strokeStyle = 'rgba(255, 255, 255, .28)'; g.lineWidth = 3;
    [r * 0.72, r * 0.44, r * 0.20].forEach((rad) => { g.beginPath(); g.arc(r, r, rad, 0, TAU); g.stroke(); });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      g.beginPath(); g.moveTo(r + Math.cos(a) * r * 0.22, r + Math.sin(a) * r * 0.22);
      g.lineTo(r + Math.cos(a) * r * 0.88, r + Math.sin(a) * r * 0.88); g.stroke();
    }
    // center emblem
    g.fillStyle = 'rgba(255, 210, 63, .32)'; g.beginPath(); g.arc(r, r, r * 0.16, 0, TAU); g.fill();
    g.fillStyle = '#fff5cc'; g.font = '900 32px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('CP', r, r + 2);
  });
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.30, 0.26, 64), std('#28384d', { roughness: 0.32, metalness: 0.35 }));
  bowl.position.y = -0.14;
  const arena = new THREE.Mesh(new THREE.CircleGeometry(1.44, 64), std('#ffffff', { map: dishTex, roughness: 0.48, metalness: 0.22 }));
  arena.rotation.x = -Math.PI / 2; arena.position.y = 0.006;
  const arenaRing = new THREE.Mesh(new THREE.TorusGeometry(1.46, 0.08, 12, 64), std('#dce6f2', { roughness: 0.25, metalness: 0.55 }));
  arenaRing.rotation.x = Math.PI / 2; arenaRing.position.y = 0.06;
  const neonTrim = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.024, 8, 64), basic('#38bdf8', { transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }));
  neonTrim.rotation.x = Math.PI / 2; neonTrim.position.y = 0.095;
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.014, 6, 64), basic('#ffffff', { transparent: true, opacity: 0.25 }));
  innerRing.rotation.x = Math.PI / 2; innerRing.position.y = 0.016;
  stage.add(bowl, arena, arenaRing, neonTrim, innerRing);

  // 4 stadium corner floodlight bumpers around the bowl
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const post = box(0.18, 0.16, 0.18, std('#1e293b', { metalness: 0.5, roughness: 0.35 }));
    post.position.set(Math.cos(a) * 1.54, 0.07, Math.sin(a) * 1.54);
    post.rotation.y = -a;
    const led = box(0.14, 0.04, 0.05, basic(k % 2 ? '#ffd23f' : '#38bdf8'));
    led.position.set(Math.cos(a) * 1.46, 0.13, Math.sin(a) * 1.46);
    led.rotation.y = -a;
    stage.add(post, led);
  }

  // Pro 3D Battle Tops with 4-blade metallic attack ring & rush aura
  // Seat 0 (local hero) gleams with royal gold blades; rival uses sleek dark-chrome steel so both look sharp & distinct!
  const makeTop = (seat) => {
    const g = new THREE.Group();
    const isHero = seat === 0;
    const shell = std(SEAT_COLORS[seat], { roughness: 0.22, metalness: 0.58, emissive: SEAT_COLORS[seat], emissiveIntensity: isHero ? 0.28 : 0.16 });
    const edge = std(isHero ? '#fff4d2' : '#cfd9e6', { roughness: 0.18, metalness: 0.85 });
    const bladeMat = isHero
      ? std('#ffd23f', { roughness: 0.20, metalness: 0.82, emissive: '#8a5a00', emissiveIntensity: 0.34 })
      : std('#475569', { roughness: 0.26, metalness: 0.86, emissive: '#0f172a', emissiveIntensity: 0.2 });
    const lower = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.28, 14), shell); lower.position.y = 0.12;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.042, 8, 24), edge); rim.rotation.x = Math.PI / 2; rim.position.y = 0.20;
    // 4 sharp metallic battle blades around the attack ring
    const blades = new THREE.Group();
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * TAU;
      const bl = box(0.12, 0.045, 0.08, bladeMat);
      bl.position.set(Math.cos(a) * 0.24, 0.20, Math.sin(a) * 0.24);
      bl.rotation.y = -a + 0.3;
      blades.add(bl);
    }
    const upper = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.22, 12), shell); upper.position.y = 0.31; upper.rotation.x = Math.PI;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.10, 0.16, 12), edge); hub.position.y = 0.38;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 12), bladeMat); tip.position.y = 0.49;
    const fins = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const fin = box(0.06, 0.14, 0.22, shell);
      fin.position.set(0.14, 0.21, 0); fin.rotation.y = i * TAU / 3; fins.add(fin);
    }
    const facets = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const facet = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.27, 3), shell);
      facet.position.y = 0.22; facet.rotation.y = i * TAU / 6; facets.add(facet);
    }
    const glow = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 32), basic(SEAT_COLORS[seat], { transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.rotation.x = Math.PI / 2; glow.position.y = 0.05;
    g.add(lower, rim, blades, upper, hub, tip, fins, facets, glow);
    g.scale.setScalar(0.76);
    g.userData = { shell, edge, fins, facets, glow, seat };
    scene.add(g);
    return g;
  };
  const tops = [makeTop(0), makeTop(1)];

  // Metal clash sparks + expanding clash shockwave ring + knockout tumble state!
  const spark = pool(scene, () => new THREE.Mesh(new THREE.OctahedronGeometry(0.042), basic('#fff4b8', { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  const sparks = [];
  const clashWaveMat = basic('#ffe88a', { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const clashWave = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 32), clashWaveMat);
  clashWave.rotation.x = Math.PI / 2; clashWave.position.y = 0.16; clashWave.visible = false;
  scene.add(clashWave);

  // Sleek golden ground halo + clean floating "YOU ▼" marker hovering above your top (never clutters the spinning top!)
  const youRingMat = basic('#ffd23f', { transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false });
  const youRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 36), youRingMat);
  youRing.rotation.x = Math.PI / 2; youRing.position.y = 0.03;
  scene.add(youRing);

  const youTagTex = canvasTex(256, 150, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // Crisp dark rounded capsule pill with bright gold border
    const px = 42, py = 14, pw = w - 84, ph = 72, rad = 36;
    g.fillStyle = 'rgba(10, 16, 32, 0.90)';
    g.beginPath();
    if (g.roundRect) g.roundRect(px, py, pw, ph, rad); else g.rect(px, py, pw, ph);
    g.fill();
    g.strokeStyle = '#ffd23f'; g.lineWidth = 7; g.stroke();
    // Bold crisp "YOU" label
    g.fillStyle = '#fff8dc';
    g.font = '900 44px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('YOU', w / 2, py + ph / 2 + 2);
    // Clean downward golden pointer chevron directly beneath pill
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.moveTo(w / 2 - 22, py + ph + 8);
    g.lineTo(w / 2 + 22, py + ph + 8);
    g.lineTo(w / 2, py + ph + 40);
    g.closePath();
    g.fill();
  });
  const youTagMat = new THREE.SpriteMaterial({ map: youTagTex, transparent: true, depthTest: false, depthWrite: false });
  const youTag = new THREE.Sprite(youTagMat);
  youTag.scale.set(0.56, 0.33, 1);
  youTag.renderOrder = 20;
  scene.add(youTag);

  const aimGrp = new THREE.Group();
  const aimMat = basic('#4ade80', { transparent: true, opacity: 0.92 });
  const aimShaft = box(0.065, 0.025, 1.0, aimMat);
  aimShaft.position.set(0, 0.14, 0.5);
  const aimHead = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 12), aimMat);
  aimHead.rotation.x = Math.PI / 2;
  aimHead.position.set(0, 0.14, 1.08);
  aimGrp.add(aimShaft, aimHead);
  aimGrp.visible = false;
  scene.add(aimGrp);

  const koFly = [null, null];
  const prevAlive = [true, true];
  const prevRushCount = [0, 0];
  let lastHitAt = -99, clashT = 0, shake = 0, aimData = null;

  let style = '', arenaStyle = '';
  const topStyle = () => selectedGameCosmetic('spin-duel', 'top')?.style || 'classic';
  const selectedArena = () => selectedGameCosmetic('spin-duel', 'arena')?.style || 'classic';
  return {
    scene, camera,
    setAim(a) { aimData = a || null; },
    update(s, dt, alpha = 0, focus = 0) {
      const tNow = s.t + alpha;
      const nextTopStyle = topStyle(), nextArenaStyle = selectedArena();
      if (nextTopStyle !== style) {
        style = nextTopStyle;
        tops.forEach((top) => {
          const u = top.userData;
          u.fins.visible = style === 'comet' || style === 'inferno';
          u.facets.visible = style === 'prism' || style === 'inferno';
          u.shell.roughness = style === 'prism' || style === 'inferno' ? 0.14 : 0.24;
          u.shell.metalness = style === 'prism' || style === 'inferno' ? 0.88 : 0.55;
        });
      }
      if (nextArenaStyle !== arenaStyle) {
        arenaStyle = nextArenaStyle;
        const colors = arenaStyle === 'cosmic'
          ? ['#181b43', '#a5a2ff', '#a69cff', '#42eaff']
          : arenaStyle === 'sunset'
            ? ['#713c35', '#ffd8b0', '#ffd09a', '#ffe16a']
            : arenaStyle === 'emerald'
              ? ['#0f3d2e', '#a7f3d0', '#6ee7b7', '#34d399']
              : ['#28384d', '#ffffff', '#dce6f2', '#38bdf8'];
        bowl.material.color.set(colors[0]); arena.material.color.set(colors[1]);
        arenaRing.material.color.set(colors[2]); neonTrim.material.color.set(colors[3]);
        scene.background.set(arenaStyle === 'cosmic' ? '#171633' : arenaStyle === 'sunset' ? '#3d201a' : arenaStyle === 'emerald' ? '#07241a' : '#131e33');
      }

      // Metal-on-metal clash spark explosion & shockwave!
      if (s.hitAt != null && s.hitAt !== lastHitAt) {
        lastHitAt = s.hitAt;
        const hx = (s.hitX - HOOP_W / 2) / 100, hz = (s.hitY - HOOP_H / 2) / 100;
        clashWave.position.set(hx, 0.16, hz);
        clashT = 0.35;
        shake = Math.max(shake, 0.22);
        for (let q = 0; q < 22; q++) {
          const a = Math.random() * TAU, v = 1.8 + Math.random() * 2.6;
          sparks.push({ x: hx, y: 0.22, z: hz, vx: Math.cos(a) * v, vy: 1.2 + Math.random() * 2.4, vz: Math.sin(a) * v, life: 0.5 });
        }
      }
      if (clashT > 0) {
        clashT = Math.max(0, clashT - dt);
        const f = 1 - clashT / 0.35;
        clashWave.visible = true;
        clashWave.scale.setScalar(1 + f * 3.2);
        clashWaveMat.opacity = (clashT / 0.35) * 0.85;
      } else clashWave.visible = false;

      s.tops.forEach((p, i) => {
        const m = tops[i];
        const tx = (p.x - HOOP_W / 2) / 100, tz = (p.y - HOOP_H / 2) / 100;
        if (s.phase === 'launch') { koFly[i] = null; prevAlive[i] = true; prevRushCount[i] = p.rushCount || 0; }
        // Rush spark burst when player swipes to smash!
        if (p.alive && (p.rushCount || 0) > prevRushCount[i]) {
          for (let q = 0; q < 16; q++) {
            const a = Math.random() * TAU, v = 1.5 + Math.random() * 2.0;
            sparks.push({ x: tx, y: 0.14, z: tz, vx: Math.cos(a) * v, vy: 0.9 + Math.random() * 1.5, vz: Math.sin(a) * v, life: 0.44 });
          }
        }
        prevRushCount[i] = p.rushCount || 0;

        // Knockout fly-out launch when knocked out of the bowl!
        if (prevAlive[i] && !p.alive) {
          const d = Math.hypot(tx, tz) || 1;
          koFly[i] = { x: tx, y: 0.12, z: tz, vx: (tx / d) * 3.2, vy: 3.4, vz: (tz / d) * 3.2, rx: 0, rz: 0, life: 1.1 };
          shake = Math.max(shake, 0.32);
          for (let q = 0; q < 24; q++) {
            const a = Math.random() * TAU, v = 2.0 + Math.random() * 2.5;
            sparks.push({ x: tx, y: 0.22, z: tz, vx: Math.cos(a) * v, vy: 1.5 + Math.random() * 2.5, vz: Math.sin(a) * v, life: 0.65 });
          }
        }
        prevAlive[i] = p.alive;

        if (koFly[i]) {
          const kf = koFly[i];
          kf.life -= dt;
          kf.vy -= 9.8 * dt;
          kf.x += kf.vx * dt; kf.y += kf.vy * dt; kf.z += kf.vz * dt;
          kf.rx += 10 * dt; kf.rz += 12 * dt;
          m.position.set(kf.x, kf.y, kf.z);
          m.rotation.set(kf.rx, p.angle, kf.rz);
          m.visible = kf.life > 0 && kf.y > -2;
          if (kf.life <= 0) koFly[i] = null;
          return;
        }

        const rushFlare = p.rushCool > 25 ? 0.95 : 0;
        const revving = s.phase === 'launch';
        const revJit = revving ? Math.sin(tNow * 1.9 + i * 3) * (0.012 + p.spin * 0.025) : 0;
        m.position.set(tx + revJit, 0.03 + (p.alive ? Math.abs(Math.sin(tNow * 0.35 + i)) * 0.025 : 0), tz);
        m.rotation.set(0, p.angle + (p.alive ? p.spinDir * p.spin * alpha * TICK * 14 : 0), p.alive ? Math.sin(tNow * 0.14 + i) * Math.min(0.18, Math.hypot(p.vx, p.vy) / 2200) : 0);
        m.visible = p.alive;
        m.userData.glow.material.opacity = Math.min(1, (rushFlare || (revving ? 0.35 + p.spin * 0.5 : style === 'comet' ? 0.55 : 0.35)) + Math.sin(tNow * 0.25 + i) * 0.1);
        m.userData.glow.scale.setScalar(rushFlare ? 1.45 : revving ? (1.05 + p.spin * 0.35) : 1 + Math.sin(tNow * 0.2 + i) * 0.08);
      });

      // Golden ground halo + floating "YOU ▼" badge cleanly tracks your top without cluttering it!
      const myTop = s.tops[focus] || s.tops[0];
      if (myTop?.alive) {
        const mx = (myTop.x - HOOP_W / 2) / 100, mz = (myTop.y - HOOP_H / 2) / 100;
        youRing.visible = true;
        youRing.position.set(mx, 0.028, mz);
        const ready = s.phase === 'launch' ? true : myTop.rushCool <= 0;
        youRingMat.color.set(ready ? '#ffd23f' : '#94a3b8');
        youRingMat.opacity = ready ? (0.68 + Math.sin(tNow * 0.28) * 0.18) : 0.35;
        youRing.scale.setScalar(ready ? (1.02 + Math.sin(tNow * 0.28) * 0.06) : 0.94);
        youTag.visible = true;
        youTag.position.set(mx, 0.60 + Math.sin(tNow * 0.22) * 0.045, mz);
      } else {
        youRing.visible = false;
        youTag.visible = false;
      }

      // Live 3D Steering Direction Arrow right on your top whenever you slide on the touchpad!
      const sm = myTop ? Math.hypot(myTop.steerX || 0, myTop.steerY || 0) : 0;
      if (s.phase === 'spin' && myTop?.alive && sm > 0.12) {
        const mx = (myTop.x - HOOP_W / 2) / 100, mz = (myTop.y - HOOP_H / 2) / 100;
        const foe = s.tops[1 - (focus || 0)];
        let onTarget = false;
        if (foe?.alive) {
          const fx = foe.x - myTop.x, fy = foe.y - myTop.y;
          const proj = (fx * myTop.steerX + fy * myTop.steerY) / sm;
          const perp = Math.abs((fx * myTop.steerY - fy * myTop.steerX) / sm);
          if (proj > 0 && perp < 44) onTarget = true;
        }
        const len = 0.45 + Math.min(1, sm) * 0.72;
        aimGrp.visible = true;
        aimGrp.position.set(mx, 0, mz);
        aimGrp.rotation.y = Math.atan2(myTop.steerX, myTop.steerY);
        aimShaft.scale.z = len;
        aimShaft.position.z = len * 0.5;
        aimHead.position.z = len + 0.10;
        aimMat.color.set(onTarget ? '#4ade80' : '#ffd23f');
        aimMat.opacity = 0.88;
      } else {
        aimGrp.visible = false;
      }

      // Spark particle physics
      spark.begin();
      for (let q = sparks.length - 1; q >= 0; q--) {
        const sp = sparks[q];
        sp.life -= dt;
        if (sp.life <= 0) { sparks.splice(q, 1); continue; }
        sp.vy -= 6.5 * dt; sp.x += sp.vx * dt; sp.y = Math.max(0.02, sp.y + sp.vy * dt); sp.z += sp.vz * dt;
        const sm = spark.next(); sm.position.set(sp.x, sp.y, sp.z);
        sm.scale.setScalar(sp.life * 2.2); sm.material.opacity = Math.min(1, sp.life * 2.4);
      }
      spark.end();

      shake = Math.max(0, shake - dt);
      const sx = shake ? Math.sin(tNow * 2.8) * shake * 0.28 : 0;
      const isPort = camera.aspect < 1;
      if (isPort) {
        const wantFov = 48;
        if (Math.abs(camera.fov - wantFov) > 0.1) { camera.fov = wantFov; camera.updateProjectionMatrix(); }
        // Clean centered-upper stadium framing with plenty of open room below for thumb control!
        const dist = Math.max(7.1, 1.88 / (Math.tan((wantFov * Math.PI) / 360) * Math.max(0.40, camera.aspect)));
        camera.position.set(sx, dist * 0.72, dist * 0.68 + 0.18);
        camera.lookAt(0, -0.05, 0.18);
      } else {
        camera.position.set(sx, 5.0, 5.8);
        camera.lookAt(0, 0, 0);
        if (Math.abs(camera.fov - 42) > 0.1) { camera.fov = 42; camera.updateProjectionMatrix(); }
      }
    },
  };
}

export default spinDuelView;
