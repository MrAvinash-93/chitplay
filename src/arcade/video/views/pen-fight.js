/** The 3D picture of pen-fight on the TV (src/arcade/video/views.js picks it). */
import * as THREE from '../../../vendor/three.chitplay.min.js';
import { TAU, basic, box, canvasTex, lights, pool, std } from './common.js?v=20261120-0817';
import { H as HOOP_H, SEAT_COLORS, W as HOOP_W } from '../lib.js?v=20261120-0817';
import { selectedGameCosmetic } from '../../game-cosmetics.js?v=20261120-0817';

/* ─── Pen Fight: polished school classroom desk with detailed pens, impact sparks & shockwaves ─── */
function penFightView() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#231b15');
  scene.fog = new THREE.Fog('#231b15', 13, 28);
  const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 50);
  camera.position.set(0, 5.3, 6.4); camera.lookAt(0, 0, 0.15);
  lights(scene, { sky: '#fff9ef', ground: '#3e2b1b', sun: 1.9 });

  // Warm classroom mosaic tile floor far below the wooden desk
  const floorTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#2d221a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(15,8,4,.36)'; g.lineWidth = 3;
    for (let i = 0; i <= w; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke();
    }
    g.fillStyle = 'rgba(255,220,175,.03)';
    g.fillRect(0, 0, 64, 64); g.fillRect(128, 64, 64, 64); g.fillRect(64, 128, 64, 64); g.fillRect(192, 192, 64, 64);
  }, [10, 14]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 42), std('#ffffff', { map: floorTex, roughness: 0.94 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.68; scene.add(floor);

  // Drop shadow right beneath the elevated classroom desk so edge drop-offs feel super crisp!
  const deskShadow = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 2.85), basic('#080503', { transparent: true, opacity: 0.45 }));
  deskShadow.rotation.x = -Math.PI / 2; deskShadow.position.set(0.1, -0.66, 0.22); scene.add(deskShadow);

  // Rich varnished school desk surface with grain, subtle chalk center emblem & clean edge border
  const texture = canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#ae8054'); gr.addColorStop(0.5, '#966b43'); gr.addColorStop(1, '#a6774c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 26) {
      g.fillStyle = y % 52 ? 'rgba(255,228,186,.10)' : 'rgba(48,26,12,.11)';
      g.fillRect(0, y, w, 2);
      g.strokeStyle = 'rgba(56,31,14,.14)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(0, y + 8); g.bezierCurveTo(w * 0.3, y - 4, w * 0.7, y + 16, w, y + 4); g.stroke();
    }
    // Crisp subtle danger border around drop-off edges
    g.strokeStyle = 'rgba(255, 105, 85, .42)'; g.lineWidth = 8;
    g.strokeRect(5, 5, w - 10, h - 10);
    // Faint classroom chalk center circle & emblem
    g.strokeStyle = 'rgba(255, 245, 224, .28)'; g.lineWidth = 3;
    g.beginPath(); g.arc(w / 2, h / 2, 34, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(255, 245, 224, .24)';
    g.font = '900 18px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('CP', w / 2, h / 2 + 1);
  });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.18, 2.42), std('#ffffff', { map: texture, roughness: 0.48, metalness: 0.06 }));
  desk.position.set(0, -0.09, 0.15); scene.add(desk);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(6.22, 0.10, 2.54), std('#5e3b1f', { roughness: 0.65 }));
  edge.position.set(0, -0.21, 0.15); scene.add(edge);
  // 4 steel school-desk legs underneath
  const legMat = std('#3b4656', { roughness: 0.45, metalness: 0.6 });
  [[-2.8, -0.92], [2.8, -0.92], [-2.8, 1.22], [2.8, 1.22]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.50, 10), legMat);
    leg.position.set(lx, -0.44, lz); scene.add(leg);
  });
  const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.006, 2.28), basic('#fff4dc', { transparent: true, opacity: 0.32 }));
  centerLine.position.set(0, 0.008, 0.15); scene.add(centerLine);
  const makerMark = new THREE.Mesh(
    new THREE.PlaneGeometry(1.02, 0.30),
    new THREE.MeshBasicMaterial({
      map: canvasTex(256, 76, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.beginPath();
        if (g.roundRect) g.roundRect(6, 8, w - 12, h - 16, 30); else g.rect(6, 8, w - 12, h - 16);
        g.fillStyle = 'rgba(54, 29, 13, .14)'; g.fill();
        g.strokeStyle = 'rgba(44, 24, 11, .42)'; g.lineWidth = 4; g.stroke();
        g.font = '900 31px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = 'rgba(53, 27, 12, .68)'; g.fillText('CHITPLAY', w / 2, h / 2 + 3);
        g.fillStyle = 'rgba(255, 232, 190, .24)'; g.fillText('CHITPLAY', w / 2, h / 2 + 1);
      }),
      transparent: true,
      depthWrite: false,
    }),
  );
  makerMark.rotation.x = -Math.PI / 2;
  makerMark.position.y = 0.012;
  makerMark.renderOrder = 3;
  scene.add(makerMark);

  // Detailed 3D schoolyard ballpoint pens (clean, crisp metallic trim — no floating text!)
  const makePen = (seat) => {
    const group = new THREE.Group();
    const isHero = seat === 0;
    const shaftMat = std(SEAT_COLORS[seat], { roughness: 0.24, metalness: 0.35, emissive: SEAT_COLORS[seat], emissiveIntensity: 0.15 });
    const dark = std('#141c26', { roughness: 0.34, metalness: 0.42 });
    const trimMat = isHero
      ? std('#ffd23f', { metalness: 0.82, roughness: 0.22, emissive: '#784c00', emissiveIntensity: 0.25 })
      : std('#dce4ee', { metalness: 0.85, roughness: 0.20 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.66, 14), shaftMat);
    shaft.rotation.z = Math.PI / 2;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.060, 0.16, 14), dark);
    grip.rotation.z = Math.PI / 2; grip.position.x = 0.14;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.032, 14), trimMat);
    band.rotation.z = Math.PI / 2; band.position.x = 0.03;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.050, 0.16, 12), trimMat);
    tip.rotation.z = -Math.PI / 2; tip.position.x = 0.40;
    const nib = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), std('#1e293b', { metalness: 0.9, roughness: 0.15 }));
    nib.position.x = 0.48;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.044, 0.10, 14), dark);
    cap.rotation.z = Math.PI / 2; cap.position.x = -0.37;
    const clicker = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.07, 10), trimMat);
    clicker.rotation.z = Math.PI / 2; clicker.position.x = -0.44;
    const clip = box(0.24, 0.020, 0.032, trimMat);
    clip.position.set(-0.20, 0.060, 0);
    group.scale.setScalar(0.864);
    group.add(shaft, grip, band, tip, nib, cap, clicker, clip);
    scene.add(group);
    group.userData = { shaftMat, dark, seat };
    return group;
  };
  const pens = [makePen(0), makePen(1)];

  // Turn halo on the desk round the active pen
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.024, 8, 40), basic('#ffd23f', { transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.rotation.x = Math.PI / 2; scene.add(halo);

  // Clack impact sparks & expanding shockwave ring!
  const spark = pool(scene, () => new THREE.Mesh(new THREE.OctahedronGeometry(0.036), basic('#fff4b8', { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  const sparks = [];
  const waveMat = basic('#ffd23f', { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const wave = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 32), waveMat);
  wave.rotation.x = Math.PI / 2; wave.position.y = 0.06; wave.visible = false;
  scene.add(wave);
  let lastHitAt = -99, waveT = 0, shake = 0;
  const prevAlive = [true, true];

  const selectedPen = () => selectedGameCosmetic('pen-fight', 'pen')?.style || 'classic';
  const selectedDesk = () => selectedGameCosmetic('pen-fight', 'desk')?.style || 'classic';
  let penStyle = '', deskStyle = '';

  // Live pull-back aim line: bright dots + target ring (gold = enemy hit, red = off desk, white = safe stop)
  const aimDotGeo = new THREE.CircleGeometry(0.042, 12);
  const aimMat = basic('#ffffff', { transparent: true, opacity: 0.92, depthWrite: false });
  const aimDots = Array.from({ length: 48 }, () => { const d = new THREE.Mesh(aimDotGeo, aimMat); d.rotation.x = -Math.PI / 2; d.visible = false; scene.add(d); return d; });
  const aimRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 32), aimMat);
  aimRing.rotation.x = Math.PI / 2; aimRing.visible = false; scene.add(aimRing);
  const at = (x, y) => [(x - HOOP_W / 2) / 100, (y - HOOP_H / 2) / 100];

  return {
    scene, camera,
    setAim(a) {
      aimDots.forEach(d => { d.visible = false; });
      aimRing.visible = !!a;
      if (!a) return;
      aimMat.color.set(a.end === 'off' ? '#ff4d4d' : a.end === 'hit' ? '#ffd23f' : '#ffffff');
      const step = Math.max(1, Math.ceil(a.path.length / aimDots.length));
      for (let k = 1, j = 0; k < a.path.length && j < aimDots.length; k += step, j++) {
        const [x, z] = at(a.path[k][0], a.path[k][1]);
        aimDots[j].position.set(x, 0.018, z);
        aimDots[j].visible = true;
      }
      const [x, z] = at(a.x1, a.y1);
      aimRing.position.set(x, 0.022, z);
      aimRing.scale.setScalar(a.end === 'hit' ? 1.38 : 1.05);
    },
    update(s, dt = 0.016, alpha = 0, mine = 0) {
      const fromSecondSeat = mine === 1;
      makerMark.position.set(fromSecondSeat ? 2.30 : -2.30, 0.012, fromSecondSeat ? -0.62 : 0.92);
      makerMark.rotation.z = fromSecondSeat ? Math.PI : 0;
      const nextPen = selectedPen(), nextDesk = selectedDesk();
      if (nextPen !== penStyle) {
        penStyle = nextPen;
        pens.forEach((pen) => {
          pen.userData.shaftMat.metalness = penStyle === 'gold' ? 0.92 : penStyle === 'metal' ? 0.86 : penStyle === 'gel' ? 0.14 : 0.35;
          pen.userData.shaftMat.roughness = penStyle === 'gold' ? 0.14 : penStyle === 'metal' ? 0.18 : 0.24;
          pen.userData.dark.color.set(penStyle === 'gold' ? '#eab308' : penStyle === 'gel' ? '#263c9b' : '#141c26');
        });
      }
      if (nextDesk !== deskStyle) {
        deskStyle = nextDesk;
        const color = deskStyle === 'green' ? '#4a7d5e' : deskStyle === 'walnut' ? '#704b31' : deskStyle === 'slate' ? '#334155' : '#ffffff';
        desk.material.color.set(color); edge.material.color.set(deskStyle === 'green' ? '#254634' : deskStyle === 'walnut' ? '#3d281b' : deskStyle === 'slate' ? '#0f172a' : '#5e3b1f');
      }

      // Hit spark burst & shockwave when pens clack together!
      if (s.hitAt != null && s.hitAt !== lastHitAt) {
        lastHitAt = s.hitAt;
        const [hx, hz] = at(s.hitX, s.hitY);
        wave.position.set(hx, 0.07, hz);
        waveT = 0.34;
        shake = Math.max(shake, 0.20);
        for (let q = 0; q < 18; q++) {
          const a = Math.random() * TAU, v = 1.6 + Math.random() * 2.4;
          sparks.push({ x: hx, y: 0.10, z: hz, vx: Math.cos(a) * v, vy: 1.0 + Math.random() * 2.0, vz: Math.sin(a) * v, life: 0.45 });
        }
      }
      if (waveT > 0) {
        waveT = Math.max(0, waveT - dt);
        const f = 1 - waveT / 0.34;
        wave.visible = true;
        wave.scale.setScalar(1 + f * 3.0);
        waveMat.opacity = (waveT / 0.34) * 0.85;
      } else wave.visible = false;

      s.pens.forEach((p, i) => {
        const m = pens[i];
        if (s.phase === 'launch' && p.alive) prevAlive[i] = true;
        const tip = p.alive ? 0 : Math.min(1, (p.fell || 0) / 14);
        const bx = (p.x - HOOP_W / 2) / 100;
        const bz = (p.y - HOOP_H / 2) / 100;
        const by = 0.058 + (p.alive ? 0 : (p.fallY || 0) / 100);
        if (prevAlive[i] && !p.alive) {
          shake = Math.max(shake, 0.26);
          for (let q = 0; q < 16; q++) {
            const a = Math.random() * TAU, v = 1.2 + Math.random() * 1.8;
            sparks.push({ x: bx, y: 0.06, z: bz, vx: Math.cos(a) * v, vy: 1.0 + Math.random() * 1.8, vz: Math.sin(a) * v, life: 0.5 });
          }
        }
        prevAlive[i] = p.alive;
        const outX = bx < -3.05 ? -1 : bx > 3.05 ? 1 : 0;
        const outZ = bz < -1.06 ? -1 : bz > 1.36 ? 1 : 0;
        m.position.set(bx, by, bz);
        m.rotation.order = 'YXZ';
        m.rotation.y = -p.angle;
        m.rotation.z = outX ? -outX * tip * 0.95 : (tip ? tip * 0.45 : 0);
        m.rotation.x = outZ ? outZ * tip * 0.95 : 0;
        m.visible = true;
      });

      const turnPen = s.phase === 'launch' ? s.pens[s.turn] : null;
      halo.visible = !!turnPen?.alive;
      if (halo.visible) {
        halo.position.set((turnPen.x - HOOP_W / 2) / 100, 0.014, (turnPen.y - HOOP_H / 2) / 100);
        halo.material.color.set(s.turn === 0 ? '#ffd23f' : SEAT_COLORS[s.turn]);
        halo.material.opacity = 0.52 + 0.35 * Math.sin(s.t * 0.16);
        halo.scale.setScalar(1 + 0.08 * Math.sin(s.t * 0.16));
      }

      // Spark particle physics
      spark.begin();
      for (let q = sparks.length - 1; q >= 0; q--) {
        const sp = sparks[q];
        sp.life -= dt;
        if (sp.life <= 0) { sparks.splice(q, 1); continue; }
        sp.vy -= 6.5 * dt; sp.x += sp.vx * dt; sp.y = Math.max(-0.6, sp.y + sp.vy * dt); sp.z += sp.vz * dt;
        const sm = spark.next(); sm.position.set(sp.x, sp.y, sp.z);
        sm.scale.setScalar(sp.life * 2.2); sm.material.opacity = Math.min(1, sp.life * 2.4);
      }
      spark.end();

      shake = Math.max(0, shake - dt);
      const sx = shake ? Math.sin((s.t + alpha) * 2.6) * shake * 0.22 : 0;
      const isPort = camera.aspect < 1;
      const wantFov = isPort ? 48 : 40;
      if (Math.abs(camera.fov - wantFov) > 0.1) { camera.fov = wantFov; camera.updateProjectionMatrix(); }
      if (isPort) {
        const halfFov = (wantFov * Math.PI) / 360;
        // Fit full 6.22-unit desk height strictly between top HUD (~24%) and bottom pill/icons (~90%) on all portrait phones!
        const dForH = 6.22 / (2 * Math.tan(halfFov) * 0.65);
        const dForW = 2.65 / (2 * Math.tan(halfFov) * Math.max(0.40, camera.aspect) * 0.76);
        const d = Math.max(dForH, dForW);
        camera.up.set(fromSecondSeat ? -1 : 1, 0, 0);
        camera.position.set(fromSecondSeat ? 0.35 : -0.35, d, 0.15 + sx);
        camera.lookAt(fromSecondSeat ? -0.68 : 0.68, 0, 0.15);
      } else {
        camera.up.set(0, 1, 0);
        camera.position.set(sx, 5.3, mine === 1 ? -6.4 : 6.4);
        camera.lookAt(0, 0, 0.15);
      }
    },
  };
}

export default penFightView;
