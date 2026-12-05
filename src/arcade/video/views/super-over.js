/**
 * Lightweight Real-Cricket Broadcast 3D Stadium View for Super Over Cricket:
 * - Low behind-the-stumps broadcast camera with detailed foreground 3D Stumps + athletic sculpted 3D Batter (jersey number on back, crouched stance, leg pads, helmet grill, angled bat)
 * - Ultra-lightweight packed multi-thousand-fan procedural crowd textures (zero heavy per-fan meshes -> buttery 60 FPS!)
 * - Curved ribbed steel stadium roof canopy, giant center black LED Jumbotron, perimeter LED ribbon ("CRICKET UNITES US · PLAY BOLD"), floodlight towers & realistic mowed turf
 * - Full action: Bowler run-up + ball-in-hand windmill release, Batter & Non-Striker running between wickets, Umpire signals, 7 fielders chasing & throwing!
 */
import * as THREE from '../../../vendor/three.chitplay.min.js';
import { TAU, basic, box, canvasTex, ease, pool, std } from './common.js?v=20261120-0817';
import { SEAT_COLORS, TICK } from '../lib.js?v=20261120-0817';
import { ballPosAt, DELIVERIES } from '../super-over.js?v=20261120-0817';
import { selectedGameCosmetic } from '../../game-cosmetics.js?v=20261124-0040';

const STADIUM_THEMES = {
  classic: {
    skyTop: '#2480e8', skyBot: '#b6e0ff', fog: '#96ccf8',
    hemiTop: '#ffffff', hemiBot: '#296c34', sunCol: '#fff6da', sunInt: 2.1,
    grassA: '#3d9938', grassB: '#338830', grassRing: '#49a841',
    pitchA: '#e3c48e', pitchB: '#caa46c',
    roof: '#d9d4c7', fascia: '#18345e', board: '#123b82',
    lampOn: false, night: false,
  },
  night: {
    skyTop: '#040a1e', skyBot: '#10244d', fog: '#0d1d40',
    hemiTop: '#cde5ff', hemiBot: '#103b25', sunCol: '#e0f2fe', sunInt: 1.8,
    grassA: '#1d7d3e', grassB: '#166933', grassRing: '#248f48',
    pitchA: '#d4b580', pitchB: '#b89660',
    roof: '#334155', fascia: '#0f172a', board: '#0369a1',
    lampOn: true, night: true,
  },
  gully: {
    skyTop: '#d66926', skyBot: '#fdd49e', fog: '#f5bc82',
    hemiTop: '#ffedd0', hemiBot: '#61462e', sunCol: '#ffd89e', sunInt: 2.0,
    grassA: '#857d6d', grassB: '#756e5f', grassRing: '#8e8675',
    pitchA: '#c2bbb0', pitchB: '#aba496',
    roof: '#92400e', fascia: '#7c2d12', board: '#c2410c',
    lampOn: false, night: false,
  },
  gold: {
    skyTop: '#160b30', skyBot: '#3f1e72', fog: '#2a1650',
    hemiTop: '#ffeda8', hemiBot: '#1a5233', sunCol: '#ffe694', sunInt: 1.95,
    grassA: '#238a45', grassB: '#1b7338', grassRing: '#2ba052',
    pitchA: '#e6c584', pitchB: '#cfa963',
    roof: '#d97706', fascia: '#1e1b4b', board: '#b45309',
    lampOn: true, night: true,
  },
};

const BAT_STYLES = {
  classic: { blade: '#f5dcac', grip: '#1e293b', sticker: '#dc2626' },
  carbon:  { blade: '#1e293b', grip: '#0ea5e9', sticker: '#38f9d7' },
  flame:   { blade: '#ea580c', grip: '#111827', sticker: '#ffd23f' },
  gold:    { blade: '#facc15', grip: '#7c2d12', sticker: '#ffffff' },
};

const PITCH_LEN = 15.5;

function makeSkyTex(topCol, botCol, isNight) {
  return canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, topCol); gr.addColorStop(0.58, botCol); gr.addColorStop(1, botCol);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (isNight) {
      for (let i = 0; i < 120; i++) {
        g.fillStyle = `rgba(255,255,255,${0.3 + (i % 5) * 0.14})`;
        g.fillRect((i * 73) % w, (i * 41) % (h * 0.56), i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
      }
    } else {
      // Soft painted sunlit cloud wisps in upper sky (zero extra meshes!)
      g.fillStyle = 'rgba(255,255,255,.22)';
      for (let i = 0; i < 14; i++) {
        g.beginPath();
        g.ellipse((i * 59) % w, 34 + (i % 4) * 20, 28 + (i % 3) * 14, 7 + (i % 2) * 4, 0, 0, TAU);
        g.fill();
      }
    }
  });
}

function makeTurfTex(cA, cB, cRing) {
  return canvasTex(512, 512, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    g.fillStyle = cA; g.fillRect(0, 0, w, h);
    // Crisp broad horizontal + vertical mowed stadium bands (Real Cricket style!)
    const stripes = 18, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? cA : cB;
      g.fillRect(0, i * sw, w, sw + 1);
    }
    g.globalAlpha = 0.25;
    for (let i = 0; i < stripes; i += 2) {
      g.fillStyle = cRing;
      g.fillRect(i * sw, 0, sw, h);
    }
    g.globalAlpha = 1;
    // Warm sunlit center glow
    const sun = g.createRadialGradient(cx, cy, 18, cx, cy, w * 0.52);
    sun.addColorStop(0, 'rgba(255,248,200,.14)');
    sun.addColorStop(0.75, 'rgba(0,0,0,0)');
    sun.addColorStop(1, 'rgba(0,0,0,.22)');
    g.fillStyle = sun; g.fillRect(0, 0, w, h);
    // Dashed white 30-yard oval circle
    g.strokeStyle = 'rgba(255,255,255,.78)';
    g.lineWidth = 2.5;
    g.setLineDash([7, 6]);
    g.beginPath(); g.arc(cx, cy, w * 0.22, 0, TAU); g.stroke();
    g.setLineDash([]);
    // Fine natural grass blade texture
    for (let k = 0; k < 1600; k++) {
      g.fillStyle = k % 2 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.045)';
      g.fillRect((k * 53) % w, (k * 97) % h, 2, 2);
    }
  });
}

function makePitchTex(cA, cB) {
  return canvasTex(192, 384, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#5a8f3a');
    gr.addColorStop(0.08, cB);
    gr.addColorStop(0.24, cA);
    gr.addColorStop(0.76, cA);
    gr.addColorStop(0.92, cB);
    gr.addColorStop(1, '#5a8f3a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // Realistic worn bowler/batter crease patches & dry clay speckles
    g.fillStyle = 'rgba(120, 82, 38, .22)';
    g.beginPath(); g.ellipse(w * 0.5, 58, 34, 22, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(w * 0.5, h - 58, 34, 22, 0, 0, TAU); g.fill();
    for (let k = 0; k < 700; k++) {
      g.fillStyle = k % 2 ? 'rgba(110,75,35,.12)' : 'rgba(255,248,225,.10)';
      g.fillRect((k * 31) % w, (k * 73) % h, 2, 4);
    }
    // Crisp bright white popping, bowling, return & wide creases!
    g.fillStyle = '#ffffff';
    g.fillRect(10, 36, w - 20, 5);
    g.fillRect(10, h - 41, w - 20, 5);
    g.fillRect(22, 12, 4, 34); g.fillRect(w - 26, 12, 4, 34);
    g.fillRect(22, h - 46, 4, 34); g.fillRect(w - 26, h - 46, 4, 34);
    g.fillStyle = 'rgba(255,255,255,.70)';
    g.fillRect(36, 36, 3, 22); g.fillRect(w - 39, 36, 3, 22);
    g.fillRect(36, h - 58, 3, 22); g.fillRect(w - 39, h - 58, 3, 22);
  });
}

function makePackedCrowdTex(fasciaCol, isNight) {
  return canvasTex(1024, 256, (g, w, h) => {
    // Deep stadium bowl shadow base
    g.fillStyle = isNight ? '#0a1024' : '#1b2438';
    g.fillRect(0, 0, w, h);

    // 14 dense rows of thousands of painted stadium spectators (zero extra draw calls!)
    const cols = ['#2563eb', '#f8fafc', '#ef4444', '#facc15', '#38bdf8', '#f97316', '#22c55e', '#e2e8f0', '#93c5fd', '#fb7185'];
    const skins = ['#e0a878', '#c68642', '#8d5524', '#f1c27d'];
    for (let row = 0; row < 12; row++) {
      const y = 26 + row * 17;
      // Subtle concrete step shadow
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(0, y + 11, w, 4);
      for (let x = 2; x < w; x += 6) {
        if ((x % 128) > 118) continue; // concrete stair aisle gap!
        const hash = (row * 131 + x * 37) >>> 0;
        // Spectator shirt
        g.fillStyle = cols[hash % cols.length];
        g.fillRect(x, y + 4, 5, 7);
        // Spectator head
        g.fillStyle = skins[(hash >> 3) % skins.length];
        g.fillRect(x + 1, y, 3, 4);
      }
    }

    // Concrete stair aisles
    g.fillStyle = isNight ? 'rgba(100,116,139,.42)' : 'rgba(203,213,225,.55)';
    for (let x = 118; x < w; x += 128) g.fillRect(x, 22, 10, h - 22);

    // Mid-tier LED Fascia Banner ("CRICKET UNITES US · PLAY BOLD · CHITPLAY ARENA")
    g.fillStyle = fasciaCol;
    g.fillRect(0, 118, w, 24);
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.fillRect(0, 118, w, 2); g.fillRect(0, 140, w, 2);
    g.font = '900 13px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#f8fafc';
    g.fillText('CRICKET UNITES US     ★     CHITPLAY SUPER OVER     ★     PLAY BOLD     ★     LIVE 3D ARENA', w / 2, 130);

    // Bottom advertising ribbon
    g.fillStyle = '#0f295c';
    g.fillRect(0, h - 22, w, 22);
    g.fillStyle = '#fde047';
    g.font = '900 12px system-ui, sans-serif';
    g.fillText('CHITPLAY CRICKET  •  SUPER OVER  •  CHITPLAY CRICKET  •  SUPER OVER  •  CHITPLAY CRICKET', w / 2, h - 11);
  }, [3, 1]);
}

function makeJerseyBackTex(baseCol, numTxt, nameTxt) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = baseCol; g.fillRect(0, 0, w, h);
    // Sleek athletic side accents
    g.fillStyle = '#f97316';
    g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h);
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.fillRect(8, 0, 3, h); g.fillRect(w - 11, 0, 3, h);
    // Player name & big crisp jersey number on back!
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 17px system-ui, sans-serif';
    g.fillStyle = '#fde68a';
    g.fillText(nameTxt, w / 2, 30);
    g.font = '900 56px system-ui, sans-serif';
    g.fillStyle = '#ffffff';
    g.strokeStyle = 'rgba(0,0,0,.38)'; g.lineWidth = 4;
    g.strokeText(numTxt, w / 2, 82);
    g.fillText(numTxt, w / 2, 82);
  });
}

function makeStumpTex() {
  return canvasTex(32, 128, (g, w, h) => {
    g.fillStyle = '#1e293b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f59e0b'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 18, w, 18);
    g.fillStyle = '#f8fafc'; g.fillRect(4, 24, w - 8, h - 50);
    g.fillStyle = '#ef4444'; g.fillRect(6, 52, w - 12, 18);
  });
}

function makeJumbotronTex(title, sub, col) {
  return canvasTex(512, 192, (g, w, h) => {
    g.fillStyle = '#070b14'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 62px system-ui, sans-serif';
    g.fillStyle = col;
    g.fillText(title, w / 2, 78);
    g.font = '800 28px system-ui, sans-serif';
    g.fillStyle = '#f8fafc';
    g.fillText(sub, w / 2, 142);
  });
}

function makeShadowBlob(r = 0.45) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(r, 18),
    basic('#000000', { transparent: true, opacity: 0.36, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.036;
  return m;
}

/** Smooth athletic Capsule/Cylinder 3D Cricketer (NO boxy Minecraft look!) */
function makeAthleticCricketer(jerseyCol, { withBat = false, withPads = false, withHelmet = false, withBallInHand = false, crouch = false, num = '45', tag = 'CHITPLAY' } = {}) {
  const g = new THREE.Group();
  const jerseyMat = std(jerseyCol, { roughness: 0.48 });
  const backTex = makeJerseyBackTex(jerseyCol, num, tag);
  const torsoMats = [jerseyMat, jerseyMat, jerseyMat, jerseyMat, std('#ffffff', { map: backTex, roughness: 0.48 }), jerseyMat];
  const pantMat = std(jerseyCol, { roughness: 0.56 });
  const padMat = std('#1d4ed8', { roughness: 0.38 });
  const padTrimMat = std('#f8fafc', { roughness: 0.42 });
  const skinMat = std('#d4935e', { roughness: 0.62 });
  const helmMat = std('#172554', { roughness: 0.28, metalness: 0.30 });

  // Articulated athletic legs (Capsule thighs + sculpted knee-roll batting pads!)
  const makeLeg = (sx) => {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.145, 0.72, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.28, 6, 10), pantMat);
    thigh.position.set(0, -0.18, crouch ? -0.05 : 0);
    thigh.rotation.x = crouch ? -0.35 : 0;
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(withPads ? 0.105 : 0.08, 0.28, 6, 10), withPads ? padMat : pantMat);
    shin.position.set(0, -0.48, crouch ? 0.02 : 0);
    shin.rotation.x = crouch ? 0.24 : 0;
    shin.castShadow = true;
    hip.add(thigh, shin);
    if (withPads) {
      // Iconic white knee-roll & pad straps visible from behind-stumps broadcast view!
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.105, 0.10, 10), padTrimMat);
      roll.position.set(0, -0.34, 0.01);
      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.035, 10), padTrimMat);
      strap.position.set(0, -0.52, 0.02);
      hip.add(roll, strap);
    }
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.13, 5, 8), std('#f8fafc', { roughness: 0.45 }));
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.66, -0.04);
    hip.add(shoe);
    return hip;
  };
  const leftHip = makeLeg(-1);
  const rightHip = makeLeg(1);

  // Upper body group (tilts forward naturally in authentic cricket batting crouch!)
  const upper = new THREE.Group();
  upper.position.set(0, 0.74, 0);
  if (crouch) upper.rotation.x = -0.26;

  // Athletic tapered torso + rounded shoulders + back jersey number panel!
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.24), torsoMats);
  torso.position.set(0, 0.30, 0);
  torso.castShadow = true;
  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.34, 6, 10), jerseyMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.set(0, 0.52, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.10, 10), skinMat);
  neck.position.set(0, 0.62, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), skinMat);
  head.position.set(0, 0.76, 0);
  head.castShadow = true;
  upper.add(torso, shoulders, neck, head);

  if (withHelmet) {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12, 0, TAU, 0, Math.PI * 0.66), helmMat);
    helm.position.set(0, 0.78, 0);
    const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.03, 12, 1, false, -0.8, 1.6), helmMat);
    peak.position.set(0, 0.74, -0.10);
    const grill = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.015, 6, 12, Math.PI * 0.8), std('#cbd5e1', { metalness: 0.8, roughness: 0.25 }));
    grill.position.set(0, 0.66, -0.05); grill.rotation.y = Math.PI;
    upper.add(helm, peak, grill);
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, TAU, 0, Math.PI * 0.46), jerseyMat);
    cap.position.set(0, 0.80, 0);
    upper.add(cap);
  }

  // Smooth capsule arms + batting gloves + realistic angled Cricket Bat!
  const rightArm = new THREE.Group();
  rightArm.position.set(0.27, 0.50, -0.02);
  const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.34, 6, 8), jerseyMat);
  rArm.position.set(0, -0.20, 0); rArm.castShadow = true;
  const rGlove = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), withBat ? padTrimMat : skinMat);
  rGlove.position.set(0, -0.42, 0);
  rightArm.add(rArm, rGlove);

  let handBall = null;
  if (withBallInHand) {
    handBall = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), std('#dc2626', { roughness: 0.28, emissive: '#7f1d1d', emissiveIntensity: 0.38 }));
    handBall.position.set(0, -0.48, -0.05);
    rightArm.add(handBall);
  }

  let batParts = null;
  if (withBat) {
    const batGroup = new THREE.Group();
    batGroup.position.set(-0.08, -0.40, -0.08);
    batGroup.rotation.set(0.18, 0.15, 0.42); // Classic ready bat angle like Real Cricket 24!
    const gripMat = std('#1e293b', { roughness: 0.8 });
    const bladeMat = std('#f5dcac', { roughness: 0.36, metalness: 0.06 });
    const stickerMat = std('#dc2626', { roughness: 0.30, emissive: '#991b1b', emissiveIntensity: 0.15 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.32, 8), gripMat);
    handle.position.set(0, 0.04, 0);
    const blade = box(0.165, 0.78, 0.072, bladeMat); blade.position.set(0, -0.46, 0); blade.castShadow = true;
    const ridge = box(0.055, 0.70, 0.090, bladeMat); ridge.position.set(0, -0.46, 0.012);
    const sticker = box(0.170, 0.24, 0.080, stickerMat); sticker.position.set(0, -0.38, 0);
    batGroup.add(handle, blade, ridge, sticker);
    rightArm.add(batGroup);
    batParts = { gripMat, bladeMat, stickerMat, batGroup };
  }

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.27, 0.50, -0.02);
  const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.070, 0.34, 6, 8), jerseyMat);
  lArm.position.set(0, -0.20, 0); lArm.castShadow = true;
  const lGlove = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 8), withBat ? padTrimMat : skinMat);
  lGlove.position.set(0, -0.42, 0);
  leftArm.add(lArm, lGlove);
  upper.add(rightArm, leftArm);

  g.add(makeShadowBlob(0.46), leftHip, rightHip, upper);
  g.userData = { jerseyMat, pantMat, padMat, backMat: torsoMats[4], leftHip, rightHip, upper, rightArm, leftArm, batParts, handBall, num, tag };
  return g;
}

function makeUmpire() {
  const g = new THREE.Group();
  const shirtMat = std('#dc2626', { roughness: 0.52 }); // Crisp international red umpire shirt (pops against pitch!)
  const pantsMat = std('#0f172a', { roughness: 0.72 });
  const skinMat = std('#d4935e', { roughness: 0.65 });
  const hatMat = std('#ffffff', { roughness: 0.48 });

  const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.42, 6, 10), pantsMat); legs.position.set(0, 0.36, 0);
  const coat = new THREE.Mesh(new THREE.CapsuleGeometry(0.20, 0.42, 6, 10), shirtMat); coat.position.set(0, 0.96, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 8), skinMat); head.position.set(0, 1.44, 0);
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.035, 16), hatMat); hatBrim.position.set(0, 1.54, 0);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.14, 12), hatMat); hatTop.position.set(0, 1.62, 0);

  const leftArm = new THREE.Group(); leftArm.position.set(-0.26, 1.20, 0);
  const lUmp = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.32, 5, 8), shirtMat);
  lUmp.position.set(0, -0.20, 0);
  leftArm.add(lUmp);
  const rightArm = new THREE.Group(); rightArm.position.set(0.26, 1.20, 0);
  const rUmp = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.32, 5, 8), shirtMat);
  rUmp.position.set(0, -0.20, 0);
  rightArm.add(rUmp);

  g.add(makeShadowBlob(0.40), legs, coat, head, hatBrim, hatTop, leftArm, rightArm);
  g.userData = { leftArm, rightArm };
  return g;
}

function makeStumps() {
  const g = new THREE.Group();
  const stumpTex = makeStumpTex();
  const stumpMat = std('#ffffff', { map: stumpTex, roughness: 0.28, emissive: '#000000', emissiveIntensity: 0 });
  const bailMat = std('#ffd23f', { roughness: 0.25, emissive: '#ff9f43', emissiveIntensity: 0.30 });
  const sticks = [-0.145, 0, 0.145].map((x) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.027, 0.86, 10), stumpMat);
    s.position.set(x, 0.43, 0); s.castShadow = true; s.userData = { bx: x };
    g.add(s);
    return s;
  });
  const bails = [-0.072, 0.072].map((x) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.13, 8), bailMat);
    b.rotation.z = Math.PI / 2; b.position.set(x, 0.87, 0); b.userData = { bx: x };
    g.add(b);
    return b;
  });
  g.userData = { sticks, bails, stumpMat, bailMat };
  return g;
}

function superOverView() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#b6e0ff');
  scene.fog = new THREE.Fog('#96ccf8', 48, 128);
  const camera = new THREE.PerspectiveCamera(46, 1.6, 0.1, 185);

  // Sky Dome (Zero-overhead gradient sky + clouds / stars!)
  const skyMat = basic('#ffffff', { side: THREE.BackSide, fog: false, depthWrite: false });
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(125, 22, 14), skyMat);
  skyMesh.userData.shaded = true;
  scene.add(skyMesh);

  // Warm Natural Stadium Sunlight + Crisp Fill
  const hemi = new THREE.HemisphereLight('#ffffff', '#296c34', 1.48);
  const sun = new THREE.DirectionalLight('#fff6da', 2.15);
  sun.position.set(-14, 28, 18);
  sun.userData.shaded = true;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 4; sun.shadow.camera.far = 75;
  sun.shadow.camera.left = -20; sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -22;
  const fill = new THREE.DirectionalLight('#dbeafe', 0.72);
  fill.position.set(16, 12, -16);
  fill.userData.shaded = true;
  scene.add(hemi, sun, fill);

  // 1. Lush Sunlit 3D Stadium Oval Outfield
  const fieldMat = std('#ffffff', { roughness: 0.92 });
  const field = new THREE.Mesh(new THREE.CircleGeometry(34, 64), fieldMat);
  field.rotation.x = -Math.PI / 2; field.position.set(0, 0, -8.5);
  field.receiveShadow = true;
  field.userData.shaded = true;
  scene.add(field);

  // 2. Clean 3D Boundary Rope + Glowing Perimeter LED Digital Boards
  const ropeMat = std('#ffffff', { roughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.16 });
  const boundaryRope = new THREE.Mesh(new THREE.TorusGeometry(28.5, 0.14, 8, 96), ropeMat);
  boundaryRope.rotation.x = Math.PI / 2; boundaryRope.position.set(0, 0.08, -8.5);
  boundaryRope.userData.shaded = true;
  scene.add(boundaryRope);

  // 3. ULTRA-LIGHTWEIGHT Packed 2-Tier Stadium Bowl (1 single high-res crowd texture -> looks like 40,000 fans at 60 FPS!)
  const bowlMat = std('#ffffff', { roughness: 0.85 });
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(39.5, 31.0, 12.2, 56, 1, true), bowlMat);
  bowl.material.side = THREE.DoubleSide;
  bowl.position.set(0, 5.8, -8.5);
  bowl.userData.shaded = true;
  scene.add(bowl);

  // 4. Curved Ribbed Steel Stadium Roof Canopy (Exact Real Cricket 24 signature arch roof!)
  const roofMat = std('#d9d4c7', { roughness: 0.55, metalness: 0.15 });
  const roofCanopy = new THREE.Mesh(new THREE.CylinderGeometry(33.5, 41.0, 2.2, 56, 1, true), roofMat);
  roofCanopy.material.side = THREE.DoubleSide;
  roofCanopy.position.set(0, 13.0, -8.5);
  roofCanopy.userData.shaded = true;
  scene.add(roofCanopy);

  // 28 Steel Roof Support Ribs / Pillars framing the stadium skyline
  const steelMat = std('#475569', { metalness: 0.55, roughness: 0.40 });
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * TAU;
    const rib = box(0.32, 3.2, 0.32, steelMat);
    rib.position.set(Math.cos(a) * 35.8, 12.2, -8.5 + Math.sin(a) * 35.8);
    rib.lookAt(0, 12.2, -8.5);
    rib.userData.shaded = true;
    scene.add(rib);
  }
  const roofRim = new THREE.Mesh(new THREE.TorusGeometry(33.6, 0.34, 8, 64), steelMat);
  roofRim.rotation.x = Math.PI / 2; roofRim.position.set(0, 13.9, -8.5);
  roofRim.userData.shaded = true;
  scene.add(roofRim);

  // 5. Dual Giant Center Black LED Jumbotrons (BOTH Batter-End AND Bowler-End so Batting & Bowling Views BOTH look epic!)
  const jumboMat = basic('#ffffff');
  const jumboFrame = box(16.2, 6.2, 0.8, std('#0a0f1c', { metalness: 0.4, roughness: 0.5 }));
  jumboFrame.position.set(0, 8.8, -39.2);
  jumboFrame.userData.shaded = true;
  const jumboScreen = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 5.3), jumboMat);
  jumboScreen.position.set(0, 8.8, -38.75);
  jumboScreen.userData.shaded = true;

  const jumboFrame2 = box(16.2, 6.2, 0.8, std('#0a0f1c', { metalness: 0.4, roughness: 0.5 }));
  jumboFrame2.position.set(0, 8.8, 22.6);
  jumboFrame2.userData.shaded = true;
  const jumboScreen2 = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 5.3), jumboMat);
  jumboScreen2.position.set(0, 8.8, 22.15);
  jumboScreen2.rotation.y = Math.PI;
  jumboScreen2.userData.shaded = true;
  scene.add(jumboFrame, jumboScreen, jumboFrame2, jumboScreen2);

  // 6. 4 Towering Stadium Floodlight Masts rising cleanly above the roof canopy
  const lampMats = [];
  const beamMats = [];
  [-0.78, -2.36, 0.78, 2.36].forEach((a) => {
    const tx = Math.cos(a) * 43.0, tz = -8.5 + Math.sin(a) * 43.0;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.72, 26, 6), steelMat);
    mast.position.set(tx, 13, tz); mast.userData.shaded = true;
    const lMat = basic('#fffdf0');
    lampMats.push(lMat);
    const lamp = box(5.4, 2.8, 0.5, lMat);
    lamp.position.set(tx, 26.2, tz);
    lamp.lookAt(0, 0, -8.5); lamp.userData.shaded = true;
    const bMat = basic('#fffbe8', { transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    beamMats.push(bMat);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(9, 36, 14, 1, true), bMat);
    beam.position.set(tx * 0.62, 14, -8.5 + (tz + 8.5) * 0.62);
    beam.lookAt(0, 0, -8.5);
    beam.rotateX(Math.PI / 2); beam.userData.shaded = true;
    scene.add(mast, lamp, beam);
  });

  // 7. Rolled 3D Clay Cricket Pitch + Branded Pro LED Stumps
  const pitchMat = std('#ffffff', { roughness: 0.88 });
  const pitch = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.05, 19.2), pitchMat);
  pitch.position.set(0, 0.005, -7.7);
  pitch.receiveShadow = true;
  pitch.userData.shaded = true;
  scene.add(pitch);

  const nearStumps = makeStumps(); nearStumps.position.set(0, 0.03, 0.72);
  const farStumps = makeStumps(); farStumps.position.set(0, 0.03, -PITCH_LEN - 0.55);
  scene.add(nearStumps, farStumps);

  // 8. Athletic Sculpted 3D Players (Foreground Close-Up Batter in Iconic Real-Cricket Crouch Stance!)
  const batter = makeAthleticCricketer('#1d4ed8', { withBat: true, withPads: true, withHelmet: true, crouch: true, num: '45', tag: 'STRIKER' });
  batter.position.set(-0.66, 0.03, 0.16);
  batter.rotation.y = -0.48;
  scene.add(batter);
  const fppHands = new THREE.Group();
  const gloveMat = std('#f8fafc', { roughness: 0.34 });
  const sleeveMat = std('#1d4ed8', { roughness: 0.5 });
  const forearmGeo = new THREE.CapsuleGeometry(0.072, 0.38, 6, 10);
  [-1, 1].forEach((side) => {
    const arm = new THREE.Group();
    const sleeve = new THREE.Mesh(forearmGeo, sleeveMat);
    sleeve.rotation.x = -0.72;
    sleeve.rotation.z = side * 0.18;
    sleeve.position.set(side * 0.10, -0.16, 0);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), gloveMat);
    glove.position.set(side * 0.10, -0.38, -0.12);
    arm.add(sleeve, glove);
    arm.position.x = side * 0.18;
    fppHands.add(arm);
  });
  const fppBat = new THREE.Group();
  const fppGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.34, 8), std('#1e293b'));
  const fppBlade = box(0.17, 0.82, 0.075, std('#f5dcac'));
  fppBlade.position.y = -0.48;
  const fppSticker = box(0.176, 0.24, 0.082, std('#dc2626'));
  fppSticker.position.set(0, -0.38, 0);
  fppBat.add(fppGrip, fppBlade, fppSticker);
  fppBat.position.set(0.02, -0.35, -0.08);
  fppBat.rotation.set(0.16, 0.08, 0.38);
  fppHands.add(fppBat);
  fppHands.visible = false;
  camera.add(fppHands);
  scene.add(camera);

  const nonStriker = makeAthleticCricketer('#1d4ed8', { withBat: true, withPads: true, withHelmet: true, num: '18', tag: 'PARTNER' });
  nonStriker.position.set(-1.15, 0.03, -PITCH_LEN + 0.6);
  nonStriker.rotation.y = Math.PI;
  scene.add(nonStriker);

  const bowler = makeAthleticCricketer('#15803d', { withBallInHand: true, num: '10', tag: 'BOWLER' });
  bowler.position.set(0.46, 0.03, -PITCH_LEN - 2.6);
  bowler.rotation.y = Math.PI;
  scene.add(bowler);

  const umpire = makeUmpire();
  umpire.position.set(0, 0.03, -PITCH_LEN - 1.9);
  umpire.rotation.y = Math.PI;
  scene.add(umpire);

  const keeper = makeAthleticCricketer('#15803d', { withPads: true, crouch: true, num: '07', tag: 'KEEPER' });
  keeper.position.set(0.14, 0.03, 3.6);
  keeper.scale.set(0.92, 0.80, 0.92);
  scene.add(keeper);

  const fielderBases = [
    [-9.5, -5.0], [9.5, -5.0], [-14.0, -12.0], [14.0, -12.0],
    [-9.0, -21.0], [9.0, -21.0], [0.6, -24.5],
  ];
  const fielders = fielderBases.map(([fx, fz], idx) => {
    const f = makeAthleticCricketer('#15803d', { num: String(21 + idx), tag: 'FIELDER' });
    f.position.set(fx, 0.02, fz);
    f.lookAt(0, 0.02, 0);
    f.userData.baseX = fx; f.userData.baseZ = fz;
    scene.add(f);
    return f;
  });

  // Glowing 3D Pitch Bounce Marker + Sweet-Spot Ring (using TorusGeometry supported by three.chitplay.min.js!)
  const bounceMat = basic('#ffd23f', { transparent: true, opacity: 0 });
  const bounceRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.055, 6, 28), bounceMat);
  bounceRing.rotation.x = Math.PI / 2; bounceRing.position.set(0, 0.055, -4);
  bounceRing.userData.shaded = true;
  scene.add(bounceRing);

  const sweetMat = basic('#4ade80', { transparent: true, opacity: 0 });
  const sweetRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.055, 6, 28), sweetMat);
  sweetRing.rotation.x = Math.PI / 2; sweetRing.position.set(0, 0.058, -2.2);
  sweetRing.userData.shaded = true;
  scene.add(sweetRing);

  // 3D Cricket Ball + Seam + Shadow + Glowing Trail
  const ballGroup = new THREE.Group();
  const ballCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.135, 14, 12),
    std('#dc2626', { roughness: 0.24, metalness: 0.14, emissive: '#991b1b', emissiveIntensity: 0.30 })
  );
  ballCore.castShadow = true;
  ballGroup.add(ballCore, new THREE.Mesh(new THREE.TorusGeometry(0.137, 0.015, 6, 20), basic('#ffffff')));
  scene.add(ballGroup);
  const ballShadow = makeShadowBlob(0.19);
  scene.add(ballShadow);

  const trailMat = basic('#ffd23f', { transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false });
  const trailPool = pool(scene, () => new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), trailMat));
  const trailPts = [];

  const sparkPool = pool(scene, () => new THREE.Mesh(new THREE.OctahedronGeometry(0.20, 0), basic('#ffd23f', { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  const sparks = [];

  let activeStadium = '', activeBat = '', activeJumboKey = '', lastBatSeat = -1;
  let lastSixAt = -999, lastFourAt = -999, lastWicketAt = -999, lastContactAt = -999;
  // Iconic Low Behind-The-Stumps Batting View <-> Over-The-Bowler Bowling View!
  let shake = 0, camX = -0.10, camY = 1.72, camZ = 3.25, lookX = 0, lookY = 1.02, lookZ = -13.5;

  function setJumbotron(title, sub, col) {
    const key = `${title}|${sub}|${col}`;
    if (key === activeJumboKey) return;
    activeJumboKey = key;
    jumboMat.map = makeJumbotronTex(title, sub, col);
    jumboMat.needsUpdate = true;
  }

  function applyCosmetics() {
    const stKey = selectedGameCosmetic('super-over', 'stadium')?.style || 'classic';
    const batKey = selectedGameCosmetic('super-over', 'bat')?.style || 'classic';
    if (stKey !== activeStadium) {
      activeStadium = stKey;
      const th = STADIUM_THEMES[stKey] || STADIUM_THEMES.classic;
      scene.background.set(th.skyBot);
      scene.fog.color.set(th.fog);
      skyMat.map = makeSkyTex(th.skyTop, th.skyBot, th.night); skyMat.needsUpdate = true;
      hemi.color.set(th.hemiTop); hemi.groundColor.set(th.hemiBot);
      sun.color.set(th.sunCol); sun.intensity = th.sunInt;
      fieldMat.map = makeTurfTex(th.grassA, th.grassB, th.grassRing); fieldMat.needsUpdate = true;
      pitchMat.map = makePitchTex(th.pitchA, th.pitchB); pitchMat.needsUpdate = true;
      bowlMat.map = makePackedCrowdTex(th.fascia, th.night); bowlMat.needsUpdate = true;
      roofMat.color.set(th.roof);
      lampMats.forEach(m => m.color.set(th.lampOn ? '#fffbeb' : '#dbeafe'));
      beamMats.forEach(m => { m.opacity = th.lampOn ? 0.11 : 0.015; });
    }
    if (batKey !== activeBat) {
      activeBat = batKey;
      const bs = BAT_STYLES[batKey] || BAT_STYLES.classic;
      [batter, nonStriker].forEach((pl) => {
        const bp = pl.userData.batParts;
        if (bp) {
          bp.bladeMat.color.set(bs.blade);
          bp.gripMat.color.set(bs.grip);
          bp.stickerMat.color.set(bs.sticker);
          bp.stickerMat.emissive.set(bs.sticker);
        }
      });
      fppGrip.material.color.set(bs.grip);
      fppBlade.material.color.set(bs.blade);
      fppSticker.material.color.set(bs.sticker);
    }
  }
  applyCosmetics();
  setJumbotron('CHITPLAY', 'SUPER OVER 3D', '#f8fafc');

  const animateSprintPose = (pl, phase) => {
    const stride = Math.sin(phase);
    pl.userData.leftHip.rotation.x = stride * 0.76;
    pl.userData.rightHip.rotation.x = -stride * 0.76;
    pl.userData.leftArm.rotation.x = -stride * 0.60;
    pl.userData.rightArm.rotation.x = stride * 0.42 - 0.55;
    pl.userData.rightArm.rotation.z = 0;
    pl.userData.upper.rotation.x = -0.18;
    pl.position.y = 0.03 + Math.abs(stride) * 0.12;
  };
  const resetIdlePose = (pl, crouch = false) => {
    pl.userData.leftHip.rotation.x = 0;
    pl.userData.rightHip.rotation.x = 0;
    pl.userData.leftArm.rotation.x = 0;
    pl.userData.upper.rotation.x = crouch ? -0.26 : 0;
    pl.position.y = 0.03;
  };

  return {
    scene, camera,
    update(s, dt, alpha, focus = 0) {
      applyCosmetics();
      const tNow = s.t + alpha;
      const since = Math.max(0, tNow - s.phaseT);
      const isBowlView = focus === s.bowlSeat;
      const fppBatting = !isBowlView && localStorage.getItem('chitplay.cricket.battingView') !== 'tpp';
      batter.visible = !fppBatting;
      fppHands.visible = fppBatting;
      if (!fppBatting && !isBowlView) {
        batter.traverse(o => { if (o.isMesh) o.visible = true; });
      }

      // Update Team Jersey Colors (Vibrant Royal Blue vs Emerald Green — Iconic Cricket Look!)
      if (s.batSeat !== lastBatSeat) {
        lastBatSeat = s.batSeat;
        const batCol = s.batSeat === 0 ? '#1d4ed8' : '#15803d';
        const bowlCol = s.batSeat === 0 ? '#15803d' : '#1d4ed8';
        [batter, nonStriker].forEach((pl) => {
          pl.userData.jerseyMat.color.set(batCol);
          pl.userData.pantMat.color.set(batCol);
          pl.userData.padMat.color.set(batCol);
          pl.userData.backMat.map = makeJerseyBackTex(batCol, pl.userData.num, pl.userData.tag);
          pl.userData.backMat.needsUpdate = true;
        });
        [bowler, keeper, ...fielders].forEach((pl) => {
          pl.userData.jerseyMat.color.set(bowlCol);
          pl.userData.pantMat.color.set(bowlCol);
          pl.userData.backMat.map = makeJerseyBackTex(bowlCol, pl.userData.num, pl.userData.tag);
          pl.userData.backMat.needsUpdate = true;
        });
      }

      // Live Giant Center Jumbotron Screen!
      if (s.phase === 'flight' && s.shotKind === '6') {
        setJumbotron('SIX! +6', 'MAXIMUM INTO THE STANDS', '#ffd23f');
      } else if (s.phase === 'flight' && s.shotKind === '4') {
        setJumbotron('FOUR! +4', 'CRACKING BOUNDARY', '#38f9d7');
      } else if (s.phase === 'flight' && (s.shotKind === 'bowled' || s.shotKind === 'caught')) {
        setJumbotron(s.shotKind === 'bowled' ? 'BOWLED!' : 'OUT!', 'WICKET DOWN!', '#ff5a5f');
      } else if (s.phase === 'flight' && (s.shotKind === '1' || s.shotKind === '2')) {
        setJumbotron(`${s.shotKind} RUN${s.shotKind === '2' ? 'S' : ''}!`, 'QUICK BETWEEN WICKETS', '#4ade80');
      } else if (s.phase === 'break') {
        setJumbotron(`TARGET ${s.target}`, 'INNINGS BREAK', '#ffd23f');
      } else {
        const b = s.batSeat;
        const ov = `${Math.floor(s.balls[b] / 6)}.${s.balls[b] % 6}`;
        setJumbotron(`CHITPLAY ${s.runs[b]}/${s.wickets[b]}`, `${s.modeLabel} · OVER ${ov}`, '#f8fafc');
      }

      // Golden Bat-Ball Contact Flash Sparks!
      if (s.contactAt !== lastContactAt && s.contactAt > 0) {
        lastContactAt = s.contactAt;
        for (let q = 0; q < 10; q++) {
          const a = (q / 10) * TAU;
          sparks.push({ x: s.hitX, y: 0.72, z: 0.05, vx: Math.cos(a) * 3.2, vy: 1.8 + (q % 3), vz: Math.sin(a) * 3.2, life: 0.42, col: '#fff7b0' });
        }
      }

      // Fireworks / Sparks / Camera Shake
      if (s.sixAt !== lastSixAt && s.sixAt > 0) {
        lastSixAt = s.sixAt; shake = 0.42;
        const cols = ['#ffd23f', '#ff5a5f', '#38f9d7', '#a855f7', '#fb923c'];
        for (let b = 0; b < 3; b++) {
          const fx = (b - 1) * 11, fy = 12 + b * 2, fz = -26;
          for (let q = 0; q < 14; q++) {
            const a1 = (q / 14) * TAU, a2 = (q % 4) * 0.65 - 0.8, spd = 4.6 + (q % 3) * 2.2;
            sparks.push({ x: fx, y: fy, z: fz, vx: Math.cos(a1) * spd, vy: Math.sin(a2) * spd + 3.2, vz: Math.sin(a1) * spd, life: 1.15, col: cols[(b + q) % cols.length] });
          }
        }
      }
      if (s.fourAt !== lastFourAt && s.fourAt > 0) {
        lastFourAt = s.fourAt; shake = 0.24;
        for (let q = 0; q < 16; q++) {
          const a = (q / 16) * TAU;
          sparks.push({ x: s.hitX, y: 0.75, z: 0, vx: Math.cos(a) * 4.5, vy: 2.5 + (q % 3), vz: Math.sin(a) * 4.5 - 3, life: 0.75, col: '#38f9d7' });
        }
      }
      if (s.wicketAt !== lastWicketAt && s.wicketAt > 0) {
        lastWicketAt = s.wicketAt; shake = 0.48;
        for (let q = 0; q < 22; q++) {
          const a = (q / 22) * TAU;
          sparks.push({ x: 0, y: 0.75, z: 0.72, vx: Math.cos(a) * 3.8, vy: 3.2 + (q % 3) * 1.4, vz: Math.sin(a) * 3.8 + 1.5, life: 0.85, col: q % 2 ? '#ef4444' : '#ffd23f' });
        }
        if (s.contactAt !== lastContactAt && s.contactAt > 0 && (s.shotKind === '4' || s.shotKind === '6')) {
          lastContactAt = s.contactAt;
          shake = Math.max(shake, s.shotKind === '6' ? 0.66 : 0.34);
          for (let q = 0; q < (s.shotKind === '6' ? 34 : 18); q++) {
            const a = (q / 24) * TAU;
            sparks.push({ x: s.hitX, y: 0.72, z: 0.12, vx: Math.cos(a) * 5.8, vy: 2.2 + (q % 4) * 0.7, vz: Math.sin(a) * 4.6, life: 0.72, col: s.shotKind === '6' ? '#ffd23f' : '#38f9d7' });
          }
        }
      }
      shake = Math.max(0, shake - dt * 1.4);

      // Official 3D Umpire Signals!
      const uL = umpire.userData.leftArm, uR = umpire.userData.rightArm;
      if (s.phase === 'flight' && s.shotKind === '6') { uL.rotation.set(0, 0, -2.95); uR.rotation.set(0, 0, 2.95); }
      else if (s.phase === 'flight' && s.shotKind === '4') { uL.rotation.set(0, 0, 0); uR.rotation.set(0, 0, 1.35 + Math.sin(tNow * 0.45) * 0.55); }
      else if (s.phase === 'flight' && (s.shotKind === 'bowled' || s.shotKind === 'caught')) { uL.rotation.set(0, 0, 0); uR.rotation.set(0, 0, 3.05); }
      else { uL.rotation.set(0, 0, -0.08); uR.rotation.set(0, 0, 0.08); }

      // Foreground LED Stumps + Flying Bails on BOWLED!
      const stData = nearStumps.userData;
      if (s.stumpsBroken) {
        const age = Math.min(1.2, (tNow - s.bailsAt) * TICK);
        const ledFlash = Math.floor(tNow / 3) % 2 === 0;
        stData.stumpMat.emissive.set('#ef4444'); stData.stumpMat.emissiveIntensity = ledFlash ? 1.2 : 0.45;
        stData.bailMat.emissive.set('#ff3b30'); stData.bailMat.emissiveIntensity = 1.5;
        stData.sticks.forEach((st, idx) => {
          const dir = idx - 1;
          st.rotation.x = Math.min(1.25, age * 4.4);
          st.rotation.z = dir * Math.min(0.65, age * 2.2);
          st.position.z = Math.min(0.85, age * 1.9);
          st.position.y = Math.max(0.14, 0.43 - age * 0.45);
        });
        stData.bails.forEach((bl, idx) => {
          const dir = idx === 0 ? -1 : 1;
          bl.position.set(bl.userData.bx + dir * age * 1.9, Math.max(0.06, 0.87 + age * 2.9 - 4.9 * age * age), age * 3.3);
          bl.rotation.x = age * 16; bl.rotation.y = age * 12 * dir;
        });
      } else {
        stData.stumpMat.emissive.set('#000000'); stData.stumpMat.emissiveIntensity = 0;
        stData.bailMat.emissive.set('#ff9f43'); stData.bailMat.emissiveIntensity = 0.25;
        stData.sticks.forEach((st) => { st.rotation.set(0, 0, 0); st.position.set(st.userData.bx, 0.43, 0); });
        stData.bails.forEach((bl) => { bl.rotation.set(0, 0, Math.PI / 2); bl.position.set(bl.userData.bx, 0.87, 0); });
      }

      // Bowler Run-Up + Leap + 360° Windmill Release!
      if (s.phase === 'runup') {
        const f = Math.max(0, Math.min(1, since / 30));
        const jump = f > 0.78 ? Math.sin(((f - 0.78) / 0.22) * Math.PI) * 0.44 : Math.abs(Math.sin(f * Math.PI * 5)) * 0.14;
        bowler.position.set(0.46, 0.03 + jump, -PITCH_LEN - 4.2 + f * 4.2);
        bowler.rotation.y = Math.PI;
        bowler.userData.leftHip.rotation.x = Math.sin(f * Math.PI * 10) * 0.72;
        bowler.userData.rightHip.rotation.x = -Math.sin(f * Math.PI * 10) * 0.72;
        bowler.userData.leftArm.rotation.x = -Math.sin(f * Math.PI * 10) * 0.55;
        bowler.userData.rightArm.rotation.x = f > 0.45 ? -((f - 0.45) / 0.55) * TAU : Math.sin(f * Math.PI * 10) * 0.5;
        if (bowler.userData.handBall) bowler.userData.handBall.visible = true;
      } else if (s.phase === 'pitch') {
        const followF = Math.min(1, since / 22);
        bowler.position.set(0.48, 0.03, -PITCH_LEN + followF * 2.1);
        bowler.rotation.y = Math.PI;
        bowler.userData.leftHip.rotation.x = Math.sin(followF * Math.PI * 2) * 0.4;
        bowler.userData.rightHip.rotation.x = -Math.sin(followF * Math.PI * 2) * 0.4;
        bowler.userData.rightArm.rotation.x = -0.75 * (1 - followF);
        if (bowler.userData.handBall) bowler.userData.handBall.visible = false;
      } else {
        bowler.position.set(0.46, 0.03, -PITCH_LEN - 4.2);
        bowler.rotation.y = Math.PI;
        resetIdlePose(bowler, false);
        bowler.userData.rightArm.rotation.x = Math.sin(tNow * 0.08) * 0.12;
        if (bowler.userData.handBall) bowler.userData.handBall.visible = true;
      }

      // Batter & Non-Striker: Iconic Batting Stance, Crisp Swing & Running Between Wickets!
      const swingAge = (tNow - s.swingAt) * TICK;
      const isRunning = s.phase === 'flight' && (s.shotKind === '1' || s.shotKind === '2');

      if (isRunning && swingAge > 0.22) {
        const runDur = Math.max(0.6, (s.flightDur * TICK) - 0.22);
        const rf = Math.max(0, Math.min(1, (swingAge - 0.22) / runDur));
        const runDist = PITCH_LEN - 1.1;
        let prog = rf, dirSign = 1;
        if (s.shotKind === '2') {
          if (rf <= 0.5) { prog = rf * 2; dirSign = 1; }
          else { prog = (1 - rf) * 2; dirSign = -1; }
        }
        batter.position.x = -0.72; batter.position.z = 0.16 - prog * runDist;
        batter.rotation.y = dirSign > 0 ? 0 : Math.PI;
        animateSprintPose(batter, tNow * 0.55);

        nonStriker.position.x = 0.72; nonStriker.position.z = (-PITCH_LEN + 0.6) + prog * runDist;
        nonStriker.rotation.y = dirSign > 0 ? Math.PI : 0;
        animateSprintPose(nonStriker, tNow * 0.55 + Math.PI);
      } else {
        const backUp = s.phase === 'pitch' ? Math.min(1.6, s.ballP * 1.6) : 0;
        nonStriker.position.set(-1.15, 0.03, -PITCH_LEN + 0.6 + backUp);
        nonStriker.rotation.y = Math.PI;
        resetIdlePose(nonStriker, false);
        nonStriker.userData.rightArm.rotation.x = 0.22;

        resetIdlePose(batter, true);
        if (s.swung && swingAge >= 0 && swingAge < 0.58) {
          const f = Math.min(1, swingAge / 0.15);
          const follow = Math.max(0, 1 - Math.max(0, swingAge - 0.26) / 0.32);
          batter.userData.rightArm.rotation.x = -2.60 * f * follow;
          batter.userData.rightArm.rotation.z = s.swingDir * 0.80 * f;
          batter.rotation.y = -0.48 + s.swingDir * 0.65 * f;
          batter.position.set(-0.66 + s.swingDir * 0.26 * f, 0.03, 0.16);
        } else if (s.phase === 'flight' && (s.shotKind === '6' || s.shotKind === '4')) {
          batter.position.set(-0.66, 0.03, 0.16);
          batter.rotation.y = -0.25;
          batter.userData.upper.rotation.x = 0;
          batter.userData.rightArm.rotation.x = -2.75;
          batter.userData.rightArm.rotation.z = 0.22;
          batter.userData.leftArm.rotation.x = -2.1;
        } else {
          // Subtle live batting shift when aiming Leg / Straight / Off!
          const aimShift = (s.aimDir || 0) * 0.16;
          batter.position.set(-0.66 + aimShift, 0.03, 0.16);
          batter.rotation.y = -0.48 + (s.aimDir || 0) * 0.14;
          batter.userData.rightArm.rotation.x = 0.22 + Math.sin(tNow * 0.09) * 0.05;
          batter.userData.rightArm.rotation.z = 0;
        }
      }

      fielders.forEach((f) => {
        if (!isRunning && s.shotKind !== 'caught') {
          f.position.x = ease(f.position.x, f.userData.baseX, 1 - Math.exp(-dt * 4));
          f.position.z = ease(f.position.z, f.userData.baseZ, 1 - Math.exp(-dt * 4));
          f.lookAt(0, 0.02, 0);
          resetIdlePose(f, false);
        }
      });

      // Dynamic Dual Perspective Camera:
      // - BATTING VIEW: Low behind-the-stumps broadcast view looking down the pitch at the bowler & Jumbotron!
      // - BOWLING VIEW: Elevated over-the-bowler view looking down the pitch at the opponent batter & stumps!
      // - INNINGS BREAK: Cinematic high stadium aerial sweep between ends!
      const sway = s.phase === 'choose' ? Math.sin(tNow * 0.022) * 0.35 : 0;
      let wantCamX, wantCamY, wantCamZ, wantLookX, wantLookY, wantLookZ;
      if (s.phase === 'break') {
        const bf = Math.min(1, since / 135);
        const ang = bf * Math.PI;
        wantCamX = Math.sin(ang) * 14.0;
        wantCamY = 6.5 + Math.sin(ang) * 3.0;
        wantCamZ = -7.5 + Math.cos(ang) * 14.0;
        wantLookX = 0; wantLookY = 1.0; wantLookZ = -7.5;
      } else if (isBowlView) {
        // Authentic Bowling View: behind bowler & umpire, looking straight down the pitch at batter & stumps!
        const runFollow = s.phase === 'runup' ? Math.min(2.6, (since / 30) * 2.6) : (s.phase === 'pitch' ? 3.2 : 0);
        wantCamX = 0.72 + sway * 0.6;
        wantCamY = 2.65;
        wantCamZ = -PITCH_LEN - 6.2 + runFollow;
        wantLookX = (s.bowlAim || 0) * 0.35;
        wantLookY = 0.95;
        wantLookZ = 2.5;
      } else {
        const fpp = localStorage.getItem('chitplay.cricket.battingView') !== 'tpp';
        // Default FPP: low over the batter's shoulder with bat and gloves in the foreground.
        const swingAge = (tNow - s.swingAt) * TICK;
        const shotFollow = !fpp && s.swung && swingAge >= 0 && swingAge < 0.58;
        wantCamX = fpp ? -0.58 + (s.aimDir || 0) * 0.035 : -1.75 + sway + (shotFollow ? (s.swingDir || 0) * 0.32 : 0);
        wantCamY = fpp ? 1.62 : (shotFollow ? 2.85 : 2.55);
        wantCamZ = fpp ? 1.28 : (shotFollow ? 4.9 : 5.4);
        wantLookX = fpp ? (s.aimDir || 0) * 0.18 : -0.42 + (s.aimDir || 0) * 0.2;
        wantLookY = fpp ? 0.92 : (shotFollow ? 1.02 : 0.72);
        wantLookZ = fpp ? -13.5 : (shotFollow ? -1.8 : -2.2);
      }
      let ballVisible = false;

      if (s.phase === 'choose' && isBowlView) {
        // Live glowing 3D Pitch Aiming Target right in front of the opponent batter while bowler picks line!
        bounceRing.position.set((s.bowlAim || 0) * 0.42, 0.058, -3.4);
        bounceMat.color.set('#38f9d7');
        bounceMat.opacity = 0.85 + Math.sin(tNow * 0.35) * 0.15;
        bounceRing.scale.setScalar(1.25 + Math.sin(tNow * 0.25) * 0.14);
        sweetMat.opacity = 0;
        trailPts.length = 0;
      } else if (s.phase === 'runup' || s.phase === 'pitch') {
        const d = DELIVERIES[s.deliv] || DELIVERIES.fast;
        const bp = ballPosAt(s, d.bounceP);
        bounceRing.position.set(bp.x, 0.055, bp.z);
        bounceMat.color.set(d.col);
        bounceMat.opacity = 0.78 + Math.sin(tNow * 0.4) * 0.18;
        bounceRing.scale.setScalar(1.0 + Math.sin(tNow * 0.35) * 0.15);

        const sp = ballPosAt(s, 0.86);
        sweetRing.position.set(sp.x, 0.058, sp.z);
        const curP = s.phase === 'runup' ? 0 : Math.max(0, Math.min(1.05, since / s.ballDur));
        const nearSweet = Math.abs(curP - 0.86) < 0.12;
        sweetMat.color.set(nearSweet ? '#ffd23f' : '#4ade80');
        sweetMat.opacity = s.phase === 'pitch' ? (nearSweet ? 0.95 : 0.48) : 0.25;
        sweetRing.scale.setScalar(s.phase === 'pitch' ? Math.max(0.65, 1.85 - curP * 1.15) : 1.5);

        if (s.phase === 'pitch') {
          const pos = ballPosAt(s, curP);
          ballGroup.position.set(pos.x, pos.y, pos.z);
          ballGroup.rotation.x += dt * (d.spin || 18);
          ballShadow.position.set(pos.x, 0.042, pos.z);
          ballShadow.scale.setScalar(Math.max(0.45, 1.1 - pos.y * 0.28));
          ballVisible = true;
          trailMat.color.set(d.trail || d.col);
          trailPts.unshift([pos.x, pos.y, pos.z]);
          if (trailPts.length > 14) trailPts.length = 14;
        } else {
          trailPts.length = 0;
        }
      } else if (s.phase === 'flight') {
        bounceMat.opacity = 0; sweetMat.opacity = 0;
        const ft = Math.max(0, since * TICK);
        const totalFt = Math.max(0.5, s.flightDur * TICK);

        let bx = s.hitX + s.hitVx * ft;
        let bz = s.hitZ + s.hitVz * ft;
        let by = s.hitY + s.hitVy * ft - 4.9 * ft * ft;

        if (isRunning) {
          const stopT = totalFt * 0.56;
          const landX = s.hitX + s.hitVx * stopT;
          const landZ = s.hitZ + s.hitVz * stopT;
          let bestF = fielders[0], bestD = 1e9;
          for (const f of fielders) {
            const dd = Math.hypot(f.userData.baseX - landX, f.userData.baseZ - landZ);
            if (dd < bestD) { bestD = dd; bestF = f; }
          }
          const chaseF = Math.min(1, ft / stopT);
          bestF.position.x = bestF.userData.baseX + (landX - bestF.userData.baseX) * chaseF;
          bestF.position.z = bestF.userData.baseZ + (landZ - bestF.userData.baseZ) * chaseF;
          bestF.lookAt(landX, 0.02, landZ);
          if (ft < stopT) {
            animateSprintPose(bestF, tNow * 0.5);
            if (by < 0.14) {
              const over = 0.14 - by;
              by = 0.14 + Math.abs(Math.sin(over * 2.4)) * Math.max(0.10, 0.55 - ft * 0.4);
            }
          } else {
            const retF = Math.min(1, (ft - stopT) / Math.max(0.15, totalFt - stopT));
            bx = landX + (keeper.position.x - landX) * retF;
            bz = landZ + (keeper.position.z - landZ) * retF;
            by = 1.0 + Math.sin(retF * Math.PI) * 2.4;
            bestF.lookAt(0, 0.02, 2.8);
            resetIdlePose(bestF, false);
            bestF.userData.rightArm.rotation.x = -2.2 * (1 - retF);
          }
          wantCamX = 6.0; wantCamY = 4.6; wantCamZ = 3.2;
          wantLookX = 0; wantLookY = 0.9; wantLookZ = -7.8;
        } else if (s.shotKind === 'caught') {
          const catchT = Math.min(totalFt * 0.72, (s.hitVy + Math.sqrt(s.hitVy * s.hitVy + 19.6 * s.hitY)) / 9.8);
          const cx = s.hitX + s.hitVx * catchT, cz = s.hitZ + s.hitVz * catchT;
          let bestF = fielders[0], bestD = 1e9;
          for (const f of fielders) {
            const dd = Math.hypot(f.userData.baseX - cx, f.userData.baseZ - cz);
            if (dd < bestD) { bestD = dd; bestF = f; }
          }
          const cf = Math.min(1, ft / Math.max(0.2, catchT));
          bestF.position.x = bestF.userData.baseX + (cx - bestF.userData.baseX) * cf;
          bestF.position.z = bestF.userData.baseZ + (cz - bestF.userData.baseZ) * cf;
          bestF.lookAt(0, 0.02, 0);
          if (ft < catchT) {
            animateSprintPose(bestF, tNow * 0.5);
            by = Math.max(0.14, by);
          } else {
            bx = cx; bz = cz; by = 1.45;
            resetIdlePose(bestF, false);
            bestF.userData.leftArm.rotation.z = -2.6; bestF.userData.rightArm.rotation.z = 2.6;
          }
          wantCamX = cx * 0.22; wantCamY = 3.6; wantCamZ = 5.4;
          wantLookX = bx * 0.72; wantLookY = Math.max(1.0, by * 0.72); wantLookZ = Math.min(-6, bz * 0.85);
        } else {
          if (by < 0.14 && s.shotKind !== '6') {
            const over = 0.14 - by;
            by = 0.14 + Math.abs(Math.sin(over * 2.4)) * Math.max(0.12, 0.65 - ft * 0.45);
          } else {
            by = Math.max(0.14, by);
          }
          if (s.shotKind === '6' || s.shotKind === '4') {
            wantCamX = bx * 0.22; wantCamY = 3.4 + Math.min(3.8, by * 0.28); wantCamZ = 5.8;
            wantLookX = bx * 0.65; wantLookY = Math.max(1.0, by * 0.72); wantLookZ = Math.min(-6, bz * 0.85);
          }
        }

        ballGroup.position.set(bx, by, bz);
        ballGroup.rotation.x -= dt * 32;
        ballShadow.position.set(bx, 0.042, bz);
        ballShadow.scale.setScalar(Math.max(0.35, 1.15 - by * 0.08));
        ballVisible = true;
        trailMat.color.set(s.shotKind === '6' ? '#ffd23f' : (s.shotKind === '4' ? '#38f9d7' : '#ffffff'));
        trailPts.unshift([bx, by, bz]);
        if (trailPts.length > 18) trailPts.length = 18;
      } else {
        bounceMat.opacity = 0; sweetMat.opacity = 0; trailPts.length = 0;
      }

      ballGroup.visible = ballVisible;
      ballShadow.visible = ballVisible;

      trailPool.begin();
      if (ballVisible) {
        trailPts.forEach(([x, y, z], q) => {
          const m = trailPool.next();
          m.position.set(x, y, z);
          m.scale.setScalar(Math.max(0.22, 1 - q * 0.055));
        });
      }
      trailPool.end();

      sparkPool.begin();
      for (let q = sparks.length - 1; q >= 0; q--) {
        const p = sparks[q];
        p.life -= dt;
        if (p.life <= 0) { sparks.splice(q, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 5.8 * dt;
        const m = sparkPool.next();
        m.position.set(p.x, Math.max(0.08, p.y), p.z);
        m.scale.setScalar(Math.max(0.2, p.life * 1.4));
        m.material.color.set(p.col);
        m.material.opacity = Math.min(1, p.life * 1.5);
      }
      sparkPool.end();

      const isPort = camera.aspect < 1;
      if (fppBatting) {
        const swingAge = (tNow - s.swingAt) * TICK;
        const swing = s.swung && swingAge >= 0 && swingAge < 0.62;
        const f = swing ? Math.min(1, swingAge / 0.13) : 0;
        const follow = swing ? Math.max(0, 1 - Math.max(0, swingAge - 0.24) / 0.38) : 0;
        fppHands.position.set(
          -0.02 + (s.aimDir || 0) * 0.05,
          -0.92,
          isPort ? -1.08 : -1.02,
        );
        fppHands.rotation.set(-0.02, 0, -0.12 + (s.aimDir || 0) * 0.12 + f * s.aimDir * 0.42);
        fppBat.rotation.set(0.16 - f * 1.9 * follow, 0.08 + s.aimDir * 0.28 * follow, 0.38 + s.aimDir * 0.64 * f);
      }
      const kCam = 1 - Math.exp(-dt * (s.phase === 'flight' && (s.shotKind === '4' || s.shotKind === '6') ? 2.2 : 4.8));
      const portZOff = isPort ? (isBowlView && s.phase !== 'break' ? -0.95 : 0.85) : 0;
      camX = ease(camX, wantCamX, kCam);
      camY = ease(camY, wantCamY + (isPort ? 0.34 : 0), kCam);
      camZ = ease(camZ, wantCamZ + portZOff, kCam);
      lookX = ease(lookX, wantLookX, kCam);
      lookY = ease(lookY, wantLookY, kCam);
      lookZ = ease(lookZ, wantLookZ, kCam);

      const sx = shake ? Math.sin(tNow * 2.5) * shake * 0.24 : 0;
      const sy = shake ? Math.cos(tNow * 3.1) * shake * 0.16 : 0;
      camera.position.set(camX + sx, camY + sy, camZ);
      camera.lookAt(lookX, lookY, lookZ);
      const battingFpp = !isBowlView && localStorage.getItem('chitplay.cricket.battingView') !== 'tpp';
      const wantFov = battingFpp ? (isPort ? 64 : 52) : (!isBowlView ? (isPort ? 60 : 49) : (isPort ? 56 : 44));
      if (Math.abs(camera.fov - wantFov) > 0.1) {
        camera.fov = wantFov;
        camera.updateProjectionMatrix();
      }
    },
  };
}

export default superOverView;
