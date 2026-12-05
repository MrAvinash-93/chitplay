/**
 * The player's own photo as their profile picture. It is shrunk to a small square on this device and
 * kept only here: it is never sent to other players or to any server. Online, others see the character.
 */
const KEY = 'chitplay.photo';

export function generateDefaultAvatar(seed = '') {
  try {
    if (typeof document === 'undefined') return '';
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const presets = [
      { emoji: '🕶️', bg1: '#fc4a1a', bg2: '#f7b733' },
      { emoji: '🥷', bg1: '#3a1c71', bg2: '#0f0c29' },
      { emoji: '🦁', bg1: '#f7971e', bg2: '#ffd200' },
      { emoji: '🚀', bg1: '#0052d4', bg2: '#4364f7' },
      { emoji: '👑', bg1: '#f12711', bg2: '#f5af19' },
      { emoji: '🦊', bg1: '#ff416c', bg2: '#ff4b2b' },
      { emoji: '🧙', bg1: '#8a2387', bg2: '#e94057' },
      { emoji: '🤖', bg1: '#11998e', bg2: '#38ef7d' },
      { emoji: '🐯', bg1: '#ff512f', bg2: '#dd2476' },
      { emoji: '🐼', bg1: '#232526', bg2: '#414345' },
      { emoji: '🐉', bg1: '#0f9b0f', bg2: '#000000' },
      { emoji: '🦅', bg1: '#1e3c72', bg2: '#2a5298' },
      { emoji: '👾', bg1: '#654ea3', bg2: '#eaafc8' },
      { emoji: '🎧', bg1: '#4776e6', bg2: '#8e54e9' },
      { emoji: '⚡', bg1: '#f7971e', bg2: '#e52d27' },
      { emoji: '🔥', bg1: '#cb2d3e', bg2: '#ef473a' },
      { emoji: '🐺', bg1: '#373b44', bg2: '#4286f4' },
      { emoji: '🦄', bg1: '#c471ed', bg2: '#f64f59' },
      { emoji: '🦈', bg1: '#00b4db', bg2: '#0083b0' },
      { emoji: '🦸', bg1: '#1a2980', bg2: '#26d0ce' },
      { emoji: '🏴‍☠️', bg1: '#200122', bg2: '#6f0000' },
      { emoji: '🎯', bg1: '#eb3349', bg2: '#f45c43' },
      { emoji: '💎', bg1: '#4facfe', bg2: '#00f2fe' },
      { emoji: '🛸', bg1: '#4b134f', bg2: '#c94b4b' },
    ];
    let idx = 0;
    if (seed) {
      let hash = 0;
      const s = String(seed);
      for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
      idx = Math.abs(hash) % presets.length;
    } else {
      idx = Math.floor(Math.random() * presets.length);
    }
    const item = presets[idx];
    const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
    grad.addColorStop(0, item.bg1);
    grad.addColorStop(1, item.bg2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(64, 64, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.font = '68px system-ui, Apple Color Emoji, Segoe UI Emoji';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.emoji, 64, 70);
    const dataUrl = c.toDataURL('image/jpeg', 0.82);
    localStorage.setItem(KEY, dataUrl);
    return dataUrl;
  } catch {
    return '';
  }
}

export const getPhoto = () => {
  try {
    let p = localStorage.getItem(KEY);
    if (!p) {
      p = generateDefaultAvatar();
    }
    return p || '';
  } catch {
    return '';
  }
};
export const clearPhoto = () => { try { localStorage.removeItem(KEY); } catch {} };
const SIZE = 256;
const save = (canvas) => {
  const data = canvas.toDataURL('image/jpeg', 0.85);
  localStorage.setItem(KEY, data);
  return data;
};
const loadImage = (file) => new Promise((resolve, reject) => {
  if (!file || !/^image\//.test(file.type)) { reject(new Error('not an image')); return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => resolve(Object.assign(img, { _url: url }));
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('unreadable')); };
  img.src = url;
});
/** Crop the middle square, without asking: small enough for local storage. */
export async function setPhotoFromFile(file) {
  const img = await loadImage(file);
  const s = Math.min(img.naturalWidth, img.naturalHeight);
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, SIZE, SIZE);
  URL.revokeObjectURL(img._url);
  return save(c);
}
/**
 * Let the player frame their own face: drag to move, pinch, wheel or slide to zoom, then save.
 * Resolves with the saved picture, or null if they cancel.
 */
export async function cropPhotoFromFile(file) {
  const img = await loadImage(file);
  let srcCanvas = null;
  let rot = 0; // 0, 90, 180, 270
  let iw = img.naturalWidth, ih = img.naturalHeight;

  const make = (tag, cls, props = {}) => Object.assign(document.createElement(tag), { className: cls }, props);
  const shade = make('div', 'hub-sheet crop');
  shade.setAttribute('role', 'dialog');
  shade.setAttribute('aria-modal', 'true');
  shade.setAttribute('aria-label', 'Frame your photo');
  const box = make('div', 'crop__box');
  const view = make('div', 'crop__view');
  const pic = make('img', 'crop__img', { src: img.src, alt: '', draggable: false });
  const zoomOutBtn = make('button', 'crop__zbtn', { type: 'button', textContent: '−', title: 'Zoom out' });
  const zoom = make('input', 'crop__zoom', { type: 'range', min: '1', max: '4', step: '0.01', value: '1' });
  zoom.setAttribute('aria-label', 'Zoom');
  const zoomInBtn = make('button', 'crop__zbtn', { type: 'button', textContent: '+', title: 'Zoom in' });
  const zoomVal = make('span', 'crop__zval', { textContent: '1.0×' });
  const zoomBar = make('div', 'crop__zoombar');
  zoomBar.append(zoomOutBtn, zoom, zoomInBtn, zoomVal);

  const rotateBtn = make('button', 'crop__tool', { type: 'button', textContent: '↻ Rotate 90°' });
  const resetBtn = make('button', 'crop__tool', { type: 'button', textContent: '↺ Reset' });
  const tools = make('div', 'crop__tools');
  tools.append(rotateBtn, resetBtn);

  const cancel = make('button', 'crop__btn', { type: 'button', textContent: 'Cancel' });
  const ok = make('button', 'crop__btn crop__btn--go', { type: 'button', textContent: '✓ Save Photo' });
  const row = make('div', 'crop__row');
  row.append(cancel, ok);
  view.append(pic);
  box.append(
    make('strong', 'crop__title', { textContent: '📷 Adjust Profile Photo' }),
    make('small', 'crop__sub', { textContent: 'Drag to move · Pinch or slide to zoom' }),
    view,
    zoomBar,
    tools,
    row
  );
  shade.append(box);
  document.body.append(shade);

  // the picture's zoom, and where its centre sits relative to the centre of the frame
  let V = view.clientWidth || 228;
  const base = () => V / Math.min(iw, ih);
  let z = 1, x = 0, y = 0;
  const clamp = () => {
    const s = base() * z;
    const mx = Math.max(0, (iw * s - V) / 2), my = Math.max(0, (ih * s - V) / 2);
    x = Math.min(mx, Math.max(-mx, x));
    y = Math.min(my, Math.max(-my, y));
  };
  const draw = () => {
    clamp();
    const s = base() * z;
    pic.style.width = `${iw * s}px`;
    pic.style.height = `${ih * s}px`;
    pic.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
    zoomVal.textContent = `${z.toFixed(1)}×`;
  };
  const setZoom = (nz) => { const k = Math.min(4, Math.max(1, nz)) / z; x *= k; y *= k; z *= k; zoom.value = String(z); draw(); };

  const rebuildRotated = () => {
    const rad = (rot * Math.PI) / 180;
    const swap = rot === 90 || rot === 270;
    const rw = swap ? img.naturalHeight : img.naturalWidth;
    const rh = swap ? img.naturalWidth : img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = rw;
    c.height = rh;
    const ctx = c.getContext('2d');
    ctx.translate(rw / 2, rh / 2);
    ctx.rotate(rad);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    srcCanvas = c;
    iw = rw;
    ih = rh;
    pic.src = c.toDataURL('image/jpeg', 0.92);
    z = 1; x = 0; y = 0;
    zoom.value = '1';
    draw();
  };

  draw();
  const onResize = () => { const nv = view.clientWidth || V; x *= nv / V; y *= nv / V; V = nv; draw(); };
  addEventListener('resize', onResize);

  const pts = new Map();
  let pinch = 0;
  view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
  view.addEventListener('pointermove', (e) => {
    const prev = pts.get(e.pointerId);
    if (!prev) return;
    const now = [e.clientX, e.clientY];
    pts.set(e.pointerId, now);
    if (pts.size === 1) { x += now[0] - prev[0]; y += now[1] - prev[1]; draw(); return; }
    const [a, b] = [...pts.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) setZoom(z * d / pinch);
    pinch = d;
  });
  const lift = (e) => { pts.delete(e.pointerId); pinch = 0; };
  view.addEventListener('pointerup', lift);
  view.addEventListener('pointercancel', lift);
  view.addEventListener('wheel', (e) => { e.preventDefault(); setZoom(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
  zoom.addEventListener('input', () => setZoom(Number(zoom.value)));
  zoomOutBtn.addEventListener('click', () => setZoom(z - 0.25));
  zoomInBtn.addEventListener('click', () => setZoom(z + 0.25));
  rotateBtn.addEventListener('click', () => { rot = (rot + 90) % 360; rebuildRotated(); });
  resetBtn.addEventListener('click', () => {
    rot = 0;
    srcCanvas = null;
    iw = img.naturalWidth;
    ih = img.naturalHeight;
    pic.src = img.src;
    z = 1; x = 0; y = 0;
    zoom.value = '1';
    draw();
  });

  return new Promise((resolve, reject) => {
    const finish = () => { removeEventListener('resize', onResize); removeEventListener('keydown', onKey); shade.remove(); URL.revokeObjectURL(img._url); };
    const onKey = (e) => { if (e.key === 'Escape') { finish(); resolve(null); } };
    addEventListener('keydown', onKey);
    cancel.addEventListener('click', () => { finish(); resolve(null); });
    ok.addEventListener('click', () => {
      const s = base() * z;
      const side = V / s;
      const sx = iw / 2 - x / s - side / 2, sy = ih / 2 - y / s - side / 2;
      const c = document.createElement('canvas');
      c.width = c.height = SIZE;
      c.getContext('2d').drawImage(srcCanvas || img, sx, sy, side, side, 0, 0, SIZE, SIZE);
      finish();
      try { resolve(save(c)); } catch (err) { reject(err); }
    });
    ok.focus({ preventScroll: true });
  });
}
export function resolvePhotoUrl(photo) {
  if (!photo || typeof photo !== 'string') return null;
  const p = photo.trim();
  if (p.startsWith('data:') || p.startsWith('http://') || p.startsWith('https://')) return p;
  const isPlayDir = typeof location !== 'undefined' && (location.pathname.includes('/play/') || location.pathname.endsWith('/play'));
  if (p.startsWith('./assets/')) {
    return isPlayDir ? p.replace(/^\.\//, '../') : p;
  }
  if (p.startsWith('assets/')) {
    return isPlayDir ? '../' + p : './' + p;
  }
  return p;
}

/** The face to show: the photo if there is one, otherwise the drawn character. */
export function faceHtml(fallbackSvg, specificPhoto = null, isMe = true) {
  let customWeb = '';
  if (isMe) {
    try { customWeb = localStorage.getItem('chitplay.web.avatar.v1') || ''; } catch {}
  }
  let photo = customWeb || specificPhoto;
  if (!photo && isMe) {
    photo = getPhoto();
  }
  if (photo) {
    const resolved = resolvePhotoUrl(photo);
    if (resolved && (resolved.startsWith('data:image/') || resolved.includes('assets/') || resolved.startsWith('http') || /\.(jpg|jpeg|png|webp|svg)$/i.test(resolved))) {
      return `<img class="face-photo" src="${resolved}" alt="" style="width:100%; height:100%; object-fit:cover; border-radius:50%; display:block;">`;
    }
  }
  return fallbackSvg;
}
