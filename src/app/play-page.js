/**
 * The /play/ page opens every game, each on its own address:
 *  - the table, card and TV games (?game=ludo, ?game=flying-chit …) play in the arcade (src/arcade/table.js);
 *  - Cops and Robbers, by any of its names (?game=cops-and-robbers, ?game=raja-rani-chor-police …),
 *    plays in the 3D room (src/app/bootstrap.js), the same game that used to open on the home page.
 * The home page keeps the list of every game, search, scan and the profile.
 */
import { gameBySlug } from '../arcade/catalog.js?v=20261120-0817';
import { GAME_SLUGS } from '../world/countries.js?v=20261120-0817';

// Native app feel: block accidental text selection & WebView "Define / Copy / Select all" popup outside inputs
(() => {
  const isEditable = (el) => !!(el && el.closest && el.closest('input, textarea, [contenteditable="true"], .cp-selectable'));
  document.addEventListener('contextmenu', (e) => { if (!isEditable(e.target)) e.preventDefault(); });
  document.addEventListener('selectstart', (e) => { if (!isEditable(e.target)) e.preventDefault(); });

  // Step-by-step Android hardware/gesture Back button handler inside /play/ games:
  // 1) Closes topmost open modal (Chat, Profile, Gift, Picker, Confirm, Pause Menu, Rules) one at a time
  // 2) While actively playing: opens Pause Menu instead of kicking user out of the app
  // 3) On lobby / result screen with no pause menu: returns cleanly to the Games tab ('/')
  window.__chitplayHandleBack = () => {
    try {
      const topOverlay = [...document.querySelectorAll('.cp-confirm-backdrop, .hub-picker-sheet, .hub-gift-sheet, .hub-action-sheet, .hub-chat, .hub-sheet, .cp-rematch-modal, .cp-left-modal, .pausemenu, .sheet')].pop();
      if (topOverlay) {
        const closeBtn = topOverlay.querySelector('.hub-chat__back, .hub-sheet__x, .score-sheet__close, .cp-confirm-btn--cancel, .cp-rematch-btn--decline, [aria-label="Back"], [aria-label="Close"]');
        if (closeBtn) { closeBtn.click(); return 'handled'; }
        // Pause menu resume button if present
        const resumeBtn = topOverlay.querySelector('.game__choice--primary');
        if (topOverlay.classList.contains('pausemenu') && resumeBtn) { resumeBtn.click(); return 'handled'; }
        topOverlay.remove();
        return 'handled';
      }

      // If actively in a match and Pause/Menu button is visible, open Pause Menu so back never kicks you out mid-match
      const pauseBtn = document.querySelector('.bar .pausebtn');
      const isInPlay = document.body.classList.contains('in-play') || document.body.classList.contains('app-full');
      const isResult = !!document.querySelector('.panel--result');
      if (pauseBtn && isInPlay && !isResult && pauseBtn.offsetParent !== null) {
        pauseBtn.click();
        return 'handled';
      }

      // Otherwise cleanly navigate back to Games home screen (never exit app from inside /play/)
      try { window.__tvTeardown?.(); } catch {}
      location.href = '/';
      return 'handled';
    } catch {
      location.href = '/';
      return 'handled';
    }
  };
})();

const q = new URLSearchParams(location.search);
const slug = (q.get('game') || '').trim().toLowerCase();
const isCops = !!slug && !gameBySlug(slug) && (Object.values(GAME_SLUGS).includes(slug) || /^[a-z]{2}$/.test(slug));

// only this game's files, asked for at once: the board game's rules and 3D board, or the TV game's
// screen, rules and picture. Nothing from the other 46 games is downloaded.
const game = !isCops && gameBySlug(slug);
if (game) {
  try {
    const cur = JSON.parse(localStorage.getItem('chitplay.web.recent.v1') || '[]');
    const next = [game.slug, ...(Array.isArray(cur) ? cur.filter(s => s !== game.slug) : [])].slice(0, 6);
    localStorage.setItem('chitplay.web.recent.v1', JSON.stringify(next));
  } catch {}
  const files = game.video
    ? ['../arcade/tv.js?v=20261205-2025', `../arcade/video/${game.slug}.js?v=20261120-0817`, '../arcade/video/views.js?v=20261120-0817']
    : ['../arcade/boards.js?v=20261205-1545', `../arcade/games/${game.slug}.js?v=20261120-0817`];
  for (const f of files) {
    const l = document.createElement('link');
    l.rel = 'modulepreload';
    l.href = new URL(f, import.meta.url).href;
    document.head.append(l);
  }
}
// the Android app: the list's banner goes away while a game is played (src/app/native-ads.js)
if (window.Capacitor?.isNativePlatform?.()) import('./native-ads.js?v=20261124-0100').then(m => m.listBanner(false)).catch(() => {});
// ChitPlay Website: always apply the rich ChitPlay App skin (src/app/app-skin.css) inside every game
document.body.classList.add('app');
{
  const skin = document.createElement('link');
  skin.rel = 'stylesheet';
  skin.href = new URL('./app-skin.css?v=20261205-1945', import.meta.url).href;
  document.head.append(skin);
}
// the Android app: all games (TV & Board games) stay strictly locked in portrait mode (src/app/native-screen.js)
if (window.Capacitor?.isNativePlatform?.()) import('./native-screen.js?v=20261120-0817').then(m => m.anyWay()).catch(() => {});

if (isCops) {
  window.__chitplayCopsPage = true;
  document.documentElement.classList.add('cops-page');   // its top bar keeps only Menu, the round and the scores
  // the 3D room's links, pictures and pages are all written from the site's root
  const base = document.createElement('base');
  base.href = new URL('../', location.href).href;
  document.head.prepend(base);
  // its own look: the home page's styles in place of the arcade's
  document.querySelector('link[href*="arcade/arcade.css"]')?.remove();
  for (const f of ['base.css', 'layout.css']) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = new URL(`../styles/${f}?v=20261120-0817`, import.meta.url).href;
    document.head.append(l);
  }
  document.title = 'Cops and Robbers (Raja Rani Chor Police): Play Free in 3D | ChitPlay';
  const app = document.createElement('div');
  app.id = 'app';
  app.setAttribute('role', 'application');
  app.setAttribute('aria-label', 'Cops and Robbers');
  document.getElementById('party')?.replaceWith(app);
  await import('./bootstrap.js?v=20261120-0817');
  requestAnimationFrame(() => window.__hideChitPlaySplash?.());
} else {
  await import('../arcade/table.js?v=20261205-2025');
  // 7+ second AI Champion Matchmaking Radar (with Instagram Follow & YouTube Subscribe links)
  if (game && (game.max > 1 || game.seats > 1)) {
    Promise.all([
      import('./bots-data.js?v=20261124-0040'),
      import('../persistence/profile-store.js?v=20261205-1945'),
    ]).then(([{ AI_BOTS }, { profile }]) => {
      const botPhoto = (p) => String(p || '').replace(/^\.\//, '../');
      const pool = (AI_BOTS || []).filter(b => b?.photo);
      if (!pool.length) return;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      const waitMs = 7000 + Math.floor(Math.random() * 1500); // 7.0s - 8.5s minimum
      const ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;inset:0;z-index:999;background:rgba(8,7,10,0.92);backdrop-filter:blur(10px);display:grid;place-items:center;padding:18px;font-family:system-ui,sans-serif;color:#fff;';
      const myWebAv = (() => { try { return localStorage.getItem('chitplay.web.avatar.v1') || ''; } catch { return ''; } })();
      const myAvHtml = myWebAv
        ? `<img src="${myWebAv}" alt="" style="width:62px;height:62px;border-radius:50%;object-fit:cover;border:2.5px solid #fde047;margin:0 auto 6px;display:block;">`
        : `<div style="width:62px;height:62px;border-radius:50%;background:linear-gradient(135deg,#fde047,#f59e0b);color:#1c1002;display:grid;place-items:center;font-weight:900;font-size:22px;margin:0 auto 6px;">👤</div>`;
      ov.innerHTML = `<div style="width:min(100%,380px);padding:22px;border-radius:24px;background:linear-gradient(165deg,#1b1726,#100e16);border:1.5px solid rgba(253,224,71,0.45);text-align:center;box-shadow:0 24px 60px rgba(0,0,0,0.65);">
        <div style="font-size:12px;font-weight:900;color:#fde047;letter-spacing:.06em;text-transform:uppercase;margin-bottom:12px;">⚔️ AI Champion Matchmaking</div>
        <div style="display:flex;align-items:center;justify-content:center;gap:18px;margin:10px 0 14px;">
          <div style="text-align:center;">${myAvHtml}<strong style="font-size:12.5px;display:block;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${(profile.name || 'ChitPlay Player').replace(/</g, '&lt;')}</strong></div>
          <div style="font-weight:900;font-size:18px;color:#fde047;">VS</div>
          <div style="text-align:center;"><img id="cp-mm-img" src="${botPhoto(pool[0].photo)}" alt="" style="width:62px;height:62px;border-radius:50%;object-fit:cover;border:2.5px solid #38bdf8;margin:0 auto 6px;display:block;"><strong id="cp-mm-name" style="font-size:12.5px;display:block;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Searching…</strong></div>
        </div>
        <div id="cp-mm-status" style="font-size:13px;font-weight:700;color:#d6d3d1;margin-bottom:14px;">Finding AI Champion… (7s)</div>
        <button id="cp-mm-skip" type="button" style="padding:8px 16px;border-radius:999px;border:1px solid rgba(253,224,71,0.4);background:rgba(253,224,71,0.12);color:#fde047;font-weight:800;font-size:12px;cursor:pointer;">⚡ Start Instantly</button>
        <div style="margin-top:16px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.1);display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <a href="https://www.instagram.com/chitplaygame?avpt=MW1najBuZHdhN3hqNg==" target="_blank" rel="noopener noreferrer" style="padding:6px 12px;border-radius:999px;background:rgba(244,63,94,0.16);border:1px solid rgba(244,63,94,0.45);color:#fda4af;font-size:11.5px;font-weight:800;text-decoration:none;">📸 Follow Instagram</a>
          <a href="https://youtube.com/@chitplaygame?si=O-g1re4x0eBXzbeI" target="_blank" rel="noopener noreferrer" style="padding:6px 12px;border-radius:999px;background:rgba(239,68,68,0.18);border:1px solid rgba(239,68,68,0.48);color:#fecaca;font-size:11.5px;font-weight:800;text-decoration:none;">▶️ Subscribe YouTube</a>
        </div>
      </div>`;
      document.body.append(ov);
      const imgEl = ov.querySelector('#cp-mm-img');
      const nameEl = ov.querySelector('#cp-mm-name');
      const stEl = ov.querySelector('#cp-mm-status');
      let idx = 0;
      const startAt = Date.now();
      const iv = setInterval(() => {
        idx = (idx + 1) % pool.length;
        const leftSec = Math.max(1, Math.ceil((waitMs - (Date.now() - startAt)) / 1000));
        imgEl.src = botPhoto(pool[idx].photo);
        nameEl.textContent = pool[idx].name;
        stEl.textContent = `Matching AI Champion… (${leftSec}s)`;
      }, 280);
      const finish = () => { clearInterval(iv); clearTimeout(to); ov.remove(); };
      ov.querySelector('#cp-mm-skip').onclick = finish;
      const to = setTimeout(() => {
        clearInterval(iv);
        imgEl.src = botPhoto(picked.photo);
        nameEl.textContent = picked.name;
        stEl.innerHTML = `<span style="color:#4ade80;">✓ Matched with ${picked.name}!</span>`;
        setTimeout(() => ov.remove(), 650);
      }, waitMs);
    }).catch(() => {});
  }
  // Enhance Pause Menu with 1-click Fullscreen & Quick Switch Game strip (zero overlap during active play)
  const QUICK_SWITCH = [
    ['ludo', '🎲 Ludo'],
    ['chess', '♟️ Chess'],
    ['carrom', '🎯 Carrom'],
    ['bingo', '🎱 Bingo'],
    ['unblock-puzzle', '🛺 Unblock'],
    ['super-over', '🏏 Super Over'],
  ];
  new MutationObserver(() => {
    const box = document.querySelector('.pausemenu .sheet__box');
    if (!box || box.querySelector('.cp-quick-switch')) return;
    const wrap = document.createElement('div');
    wrap.className = 'cp-quick-switch';
    wrap.style.cssText = 'margin-top:12px; padding-top:12px; border-top:1px solid rgba(255,255,255,0.12); display:flex; flex-direction:column; gap:8px;';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; font:800 12px system-ui,sans-serif; color:#fde68a;';
    const fsBtn = document.createElement('button');
    fsBtn.type = 'button';
    fsBtn.textContent = document.fullscreenElement ? '⛶ Exit Fullscreen' : '⛶ Fullscreen';
    fsBtn.style.cssText = 'padding:5px 10px; border-radius:999px; border:1px solid rgba(253,224,71,0.4); background:rgba(253,224,71,0.12); color:#fde047; font:800 11px system-ui,sans-serif; cursor:pointer;';
    fsBtn.onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      else document.documentElement.requestFullscreen?.().catch(() => {});
    };
    head.append('⚡ Quick Switch Game', fsBtn);
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; gap:6px; flex-wrap:wrap;';
    for (const [s, label] of QUICK_SWITCH) {
      if (s === slug) continue;
      const a = document.createElement('a');
      a.href = `./?game=${encodeURIComponent(s)}`;
      a.textContent = label;
      a.style.cssText = 'padding:6px 10px; border-radius:10px; background:rgba(255,255,255,0.07); border:1px solid rgba(255,255,255,0.12); color:#fafaf9; font:700 11.5px system-ui,sans-serif; text-decoration:none;';
      row.append(a);
    }
    wrap.append(head, row);
    box.append(wrap);
  }).observe(document.body, { childList: true, subtree: false });
}
