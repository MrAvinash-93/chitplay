/* Copyright (c) 2026 ChitPlay (https://www.chitplay.com). All Rights Reserved. */
import { ALL_GAMES as _ARCADE_GAMES, CATEGORIES, HOT_DEFAULT, gameBySlug as _gameBySlug } from './src/arcade/catalog.js';
const COPS_GAME = { slug: 'cops-and-robbers', name: 'Cops and Robbers', icon: '🕵️', min: 4, max: 4, seats: 4, minutes: '3–5', kind: 'Party', accent: '#f59e0b', aka: 'raja rani chor police king queen police thief chit', blurb: 'Pick secret paper chits in a 3D room. Spot the robber as the Police!' };
const ALL_GAMES = [..._ARCADE_GAMES, COPS_GAME];
const gameBySlug = (s) => ALL_GAMES.find(g => g.slug === s) || _gameBySlug(s);
import { logoSvg } from './src/arcade/logo.js';
import { AI_BOTS } from './src/app/bots-data.js';
import { profile, formatCP } from './src/persistence/profile-store.js?v=20261205-1945';
import { PRESETS } from './src/world/character-looks.js?v=20261120-0817';

const INSTAGRAM_URL = 'https://www.instagram.com/chitplaygame?avpt=MW1najBuZHdhN3hqNg==';
const YOUTUBE_URL = 'https://youtube.com/@chitplaygame?si=O-g1re4x0eBXzbeI';

const PLAYSTORE_URL = 'https://play.google.com/store/apps/details?id=com.chitplay.app';
const CP_MIGRATE_KEY = 'chitplay.web.cp.migrated.v1';
const AVATAR_KEY = 'chitplay.web.avatar.v1';
const RECENT_KEY = 'chitplay.web.recent.v1';
const FAVS_KEY = 'chitplay.web.favs.v1';

function getLocalAvatar() {
  try { return localStorage.getItem(AVATAR_KEY) || ''; } catch { return ''; }
}
function saveLocalAvatar(dataUrl) {
  try {
    if (dataUrl) {
      localStorage.setItem(AVATAR_KEY, dataUrl);
      localStorage.setItem('chitplay.photo', dataUrl);
    } else {
      localStorage.removeItem(AVATAR_KEY);
      localStorage.removeItem('chitplay.photo');
    }
  } catch {}
}
function resizePhotoToDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 160;
        const c = document.createElement('canvas');
        c.width = size; c.height = size;
        const g = c.getContext('2d');
        const min = Math.min(img.width, img.height);
        const sx = (img.width - min) / 2, sy = (img.height - min) / 2;
        g.drawImage(img, sx, sy, min, min, 0, 0, size, size);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve('');
      img.src = reader.result;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

try {
  if (!localStorage.getItem(CP_MIGRATE_KEY)) {
    const legacy = parseInt(localStorage.getItem('chitplay.web.cp.v1') || '0', 10) || 0;
    if (legacy > 0 && profile.coins === 0) {
      profile.addCoins(legacy, { source: 'web-wallet-sync', label: 'Synced Web Wallet' });
    }
    localStorage.setItem(CP_MIGRATE_KEY, '1');
  }
} catch {}

function readSlugList(key) {
  try {
    const arr = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(arr) ? arr.filter(s => typeof s === 'string') : [];
  } catch { return []; }
}
function recordRecentGame(slug) {
  if (!slug) return;
  const list = [slug, ...readSlugList(RECENT_KEY).filter(s => s !== slug)].slice(0, 6);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch {}
}
function toggleFavGame(slug) {
  const cur = readSlugList(FAVS_KEY);
  const next = cur.includes(slug) ? cur.filter(s => s !== slug) : [slug, ...cur];
  try { localStorage.setItem(FAVS_KEY, JSON.stringify(next)); } catch {}
  return next.includes(slug);
}

function getLocalCp() {
  try { return Math.max(0, Number(profile.coins) || 0); } catch { return 0; }
}

function canClaimDailyCp() {
  try { return !profile.login?.claimed; } catch { return false; }
}

function claimDailyCp() {
  try {
    const res = profile.claimLogin();
    return res ? profile.coins : getLocalCp();
  } catch {
    return getLocalCp();
  }
}

const el = (tag, attrs = {}, kids = []) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== false && v !== null && v !== undefined) node.setAttribute(k, String(v));
  }
  for (const ch of kids) node.append(typeof ch === 'string' ? document.createTextNode(ch) : ch);
  return node;
};

const KIND_ICON = { Arcade: '🎯', Board: '♟️', Cards: '🃏', Dice: '🎲', Party: '🎉', Puzzle: '🧩' };
const NEW_SLUGS = new Set(['super-over', 'dominoes']);
let activeCategory = 'All';
let searchQuery = '';

function cpCoinSvg(size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="flex:none;display:block;"><defs><radialGradient id="cpweb" cx="35%" cy="28%" r="70%"><stop offset="0%" stop-color="#fff6b7"/><stop offset="46%" stop-color="#facc15"/><stop offset="100%" stop-color="#b45309"/></radialGradient></defs><circle cx="20" cy="20" r="18" fill="url(#cpweb)" stroke="#fef3c7" stroke-width="2"/><circle cx="20" cy="20" r="12.5" fill="none" stroke="#92400e" stroke-width="2"/><text x="20" y="24.5" text-anchor="middle" fill="#713f12" font-family="system-ui,sans-serif" font-weight="900" font-size="11">CP</text></svg>`;
}
const cpfMiniImg = (size = 18) => el('img', { src: './assets/cpf-coin.svg?v=20261205-1510', alt: '', width: String(size), height: String(size), style: `width:${size}px;height:${size}px;display:inline-block;vertical-align:-3px;flex:none;` });

function renderApp() {
  const root = document.getElementById('app');
  if (!root) return;

  const cpIcoEl = el('span', { class: 'cw-cp-ico', html: cpCoinSvg(22) });
  const cpCountEl = el('span', {}, [`${formatCP(getLocalCp())} CP`]);
  const dailyAmt = profile.login?.coins || 50;
  const cpBonusBadge = el('small', {}, [canClaimDailyCp() ? `+${dailyAmt} Daily` : 'Wallet']);
  const syncCpPill = () => {
    cpCountEl.textContent = `${formatCP(getLocalCp())} CP`;
    const can = canClaimDailyCp();
    cpBonusBadge.textContent = can ? `+${profile.login?.coins || 50} Daily` : 'Wallet';
  };
  const openCpModal = () => {
    document.querySelector('.cw-modal-back')?.remove();
    const full = getLocalCp().toLocaleString();
    const can = canClaimDailyCp();
    const claimB = can ? el('button', {
      type: 'button',
      class: 'cw-play-btn',
      style: 'width:100%; justify-content:center;',
      onclick: () => {
        claimDailyCp();
        syncCpPill();
        openCpModal();
      },
    }, [`🎁 Claim +${profile.login?.coins || 50} Daily CP`]) : null;
    const back = el('div', { class: 'cw-modal-back', onclick: (e) => { if (e.target === back) back.remove(); } }, [
      el('div', { class: 'cw-modal', style: 'text-align:center;' }, [
        el('div', { class: 'cw-modal__head' }, [
          el('h3', { style: 'display:inline-flex;align-items:center;gap:8px;' }, [
            el('span', { style: 'display:inline-flex;', html: cpCoinSvg(22) }),
            'ChitPlay CP Balance',
          ]),
          el('button', { type: 'button', class: 'cw-modal__x', onclick: () => back.remove() }, ['✕']),
        ]),
        el('div', { style: 'display:flex; justify-content:center; margin:8px 0;', html: cpCoinSvg(54) }),
        el('div', { style: 'font:900 32px/1.15 system-ui,sans-serif; color:#fff; margin:6px 0;' }, [`${full} CP`]),
        el('p', { style: 'font-size:13px; color:#d6d3d1; margin:0 0 16px;' }, [
          'Your exact CP Coin balance saved locally on this device — synced live with all 46 games.',
        ]),
        ...(claimB ? [claimB] : []),
      ]),
    ]);
    document.body.append(back);
  };
  const cpBtn = el('button', {
    type: 'button',
    class: 'cw-cp-pill',
    title: `${getLocalCp().toLocaleString()} CP — Click for exact balance`,
    onclick: openCpModal,
  }, [cpIcoEl, cpCountEl, cpBonusBadge]);

  const profAvatarWrap = el('span', { style: 'display:contents;' });
  const renderProfAvatar = () => {
    const src = getLocalAvatar();
    if (src) {
      profAvatarWrap.replaceChildren(el('img', { src, alt: profile.name || 'Profile' }));
    } else {
      profAvatarWrap.replaceChildren('👤');
    }
  };
  renderProfAvatar();

  const openProfileModal = () => {
    document.querySelector('.cw-modal-back')?.remove();
    const nameIn = el('input', { type: 'text', maxlength: '18', value: profile.name || 'ChitPlay Player', placeholder: 'ChitPlay Player' });
    const ageIn = el('input', { type: 'number', min: '13', max: '99', value: String(profile.age || 18) });
    const genderSel = el('select', {}, [
      el('option', { value: 'm', ...(profile.gender === 'm' ? { selected: true } : {}) }, ['♂ Male']),
      el('option', { value: 'f', ...(profile.gender === 'f' ? { selected: true } : {}) }, ['♀ Female']),
    ]);
    let pendingAvatar = getLocalAvatar();
    const prevBox = el('div', { style: 'width:68px;height:68px;border-radius:50%;border:2px solid #fde047;overflow:hidden;display:grid;place-items:center;background:#1c1826;font-size:28px;flex:none;' });
    const paintPrev = () => {
      if (pendingAvatar) prevBox.replaceChildren(el('img', { src: pendingAvatar, alt: 'Avatar', style: 'width:100%;height:100%;object-fit:cover;display:block;' }));
      else prevBox.replaceChildren('👤');
    };
    paintPrev();
    const fileIn = el('input', {
      type: 'file',
      accept: 'image/*',
      style: 'display:none;',
      onchange: async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const url = await resizePhotoToDataUrl(f);
        if (url) { pendingAvatar = url; paintPrev(); }
      },
    });
    const st = profile.all || { matches: 0, wins: 0, best: 0 };
    const back = el('div', { class: 'cw-modal-back', onclick: (e) => { if (e.target === back) back.remove(); } }, [
      el('div', { class: 'cw-modal' }, [
        el('div', { class: 'cw-modal__head' }, [
          el('h3', {}, ['👤 Local Player Profile']),
          el('button', { type: 'button', class: 'cw-modal__x', onclick: () => back.remove() }, ['✕']),
        ]),
        el('div', { style: 'display:flex;align-items:center;gap:14px;margin-bottom:14px;' }, [
          prevBox,
          el('div', { style: 'display:flex;flex-direction:column;gap:6px;' }, [
            el('button', { type: 'button', class: 'cw-btn-ghost', style: 'padding:7px 12px;font-size:12px;cursor:pointer;', onclick: () => fileIn.click() }, ['📷 Change Photo']),
            pendingAvatar ? el('button', { type: 'button', class: 'cw-btn-ghost', style: 'padding:5px 10px;font-size:11px;cursor:pointer;', onclick: () => { pendingAvatar = ''; paintPrev(); } }, ['Remove Photo']) : null,
            fileIn,
          ].filter(Boolean)),
        ]),
        el('div', { class: 'cw-field' }, [el('label', {}, ['Player Name']), nameIn]),
        el('div', { style: 'display:grid; grid-template-columns:1fr 1fr; gap:10px;' }, [
          el('div', { class: 'cw-field' }, [el('label', {}, ['Age']), ageIn]),
          el('div', { class: 'cw-field' }, [el('label', {}, ['Gender']), genderSel]),
        ]),
        el('div', { style: 'display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin:8px 0 16px; text-align:center;' }, [
          el('div', { style: 'padding:8px; border-radius:12px; background:rgba(255,255,255,0.05);' }, [el('strong', { style: 'display:block; color:#fde047;' }, [String(st.matches || 0)]), el('small', { style: 'color:#a8a29e;' }, ['Matches'])]),
          el('div', { style: 'padding:8px; border-radius:12px; background:rgba(255,255,255,0.05);' }, [el('strong', { style: 'display:block; color:#4ade80;' }, [String(st.wins || 0)]), el('small', { style: 'color:#a8a29e;' }, ['Wins'])]),
          el('div', { style: 'padding:8px; border-radius:12px; background:rgba(255,255,255,0.05);' }, [el('strong', { style: 'display:block; color:#fff;' }, [formatCP(getLocalCp())]), el('small', { style: 'color:#a8a29e;' }, ['CP Coins'])]),
        ]),
        el('button', {
          type: 'button',
          class: 'cw-play-btn',
          style: 'width:100%; justify-content:center;',
          onclick: () => {
            const nextName = (nameIn.value || '').trim() || 'ChitPlay Player';
            const nextGender = genderSel.value === 'f' ? 'f' : 'm';
            const lookPool = PRESETS.filter(p => p.gender === nextGender && p.age !== 'child');
            if (!profile.setName(nextName)) {
              // Fallback if strict cleanName rejects symbols: save trimmed alphanumeric
              const safe = nextName.replace(/[^a-zA-Z0-9 _.-]/g, '').trim() || 'ChitPlay Player';
              profile.setName(safe);
            }
            profile.setGender(nextGender);
            profile.setAge(ageIn.value);
            if (lookPool[0]) profile.setLook(lookPool[0]);
            saveLocalAvatar(pendingAvatar);
            renderProfAvatar();
            profBtn.title = `${profile.name || 'ChitPlay Player'} — Edit Profile & Photo`;
            back.remove();
          },
        }, ['✓ Save Locally (On Your Device)']),
      ]),
    ]);
    document.body.append(back);
  };
  const profBtn = el('button', {
    type: 'button',
    class: 'cw-prof-pill',
    title: `${profile.name || 'ChitPlay Player'} — Edit Profile & Photo`,
    'aria-label': 'Player Profile',
    onclick: openProfileModal,
  }, [profAvatarWrap]);

  window.addEventListener('pageshow', syncCpPill);
  window.addEventListener('focus', syncCpPill);
  window.addEventListener('storage', syncCpPill);

  const navLinks = el('nav', { id: 'cw-nav-drawer', class: 'cw-nav-links', 'aria-label': 'Sections' }, [
    el('a', { href: '#trending' }, ['🔥 Hot']),
    el('a', { href: '#all-games' }, ['🎮 Games']),
    el('a', { href: './articles/' }, ['📖 Guides']),
    el('a', { href: './android/' }, ['📱 App']),
    el('a', { href: '#cpf-ecosystem', style: 'display:inline-flex;align-items:center;gap:5px;' }, [cpfMiniImg(16), 'CPF']),
    el('a', { href: './about/' }, ['ℹ️ About']),
  ]);

  const menuBtn = el('button', {
    type: 'button',
    class: 'cw-menu-btn',
    'aria-label': 'Open navigation menu',
    'aria-expanded': 'false',
    'aria-controls': 'cw-nav-drawer',
    html: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>',
  });

  const setMenuOpen = (open) => {
    navLinks.classList.toggle('is-open', open);
    menuBtn.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  };

  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setMenuOpen(!navLinks.classList.contains('is-open'));
  });
  navLinks.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenuOpen(false)));

  const top = el('header', { class: 'cw-top' }, [
    el('a', { class: 'cw-brand', href: './' }, [
      el('img', { src: './assets/icon-192.png', alt: 'ChitPlay Logo' }),
      el('div', { class: 'cw-brand__txt' }, [
        el('strong', {}, ['ChitPlay']),
        el('small', {}, [`${ALL_GAMES.length} Free AI Games · PC, Tablet & Mobile`]),
      ]),
    ]),
    navLinks,
    el('div', { class: 'cw-top__right' }, [
      cpBtn,
      el('a', {
        class: 'cw-play-btn',
        href: PLAYSTORE_URL,
        target: '_blank',
        rel: 'noopener noreferrer',
      }, ['📲 App']),
      profBtn,
      menuBtn,
    ]),
  ]);

  document.addEventListener('click', (e) => {
    if (navLinks.classList.contains('is-open') && !top.contains(e.target)) setMenuOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navLinks.classList.contains('is-open')) setMenuOpen(false);
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth >= 900 && navLinks.classList.contains('is-open')) setMenuOpen(false);
  });

  const champions = AI_BOTS.filter(b => b?.photo).slice(0, 5);

  const hero = el('section', { class: 'cw-hero', style: 'grid-template-columns:1fr;' }, [
    el('div', {}, [
      el('span', { class: 'cw-hero__badge' }, ['⚡ Instant Browser Play · Zero Login']),
      el('h1', {}, [el('span', {}, [`${ALL_GAMES.length} Free Games.`]), ' One Instant Arena.']),
      el('p', {}, [
        'Play 3D Ludo, Chess, Carrom, Super Over Cricket, Call Break, Dominoes & more against smart AI Champions — tuned for PC, Tablet & Mobile.',
      ]),
      el('div', { class: 'cw-hero__actions' }, [
        el('a', { class: 'cw-play-btn', href: './play/?game=ludo', onclick: () => recordRecentGame('ludo') }, [
          el('span', { html: logoSvg(gameBySlug('ludo'), 22), style: 'display:inline-grid;place-items:center;width:22px;height:22px;border-radius:6px;overflow:hidden;flex:none;' }),
          'Play Ludo Now',
        ]),
        el('button', {
          type: 'button',
          class: 'cw-btn-ghost',
          style: 'cursor:pointer;',
          onclick: () => {
            const pick = ALL_GAMES[Math.floor(Math.random() * ALL_GAMES.length)];
            if (pick) { recordRecentGame(pick.slug); location.href = `./play/?game=${encodeURIComponent(pick.slug)}`; }
          },
        }, ['✨ Random Game']),
        el('a', { class: 'cw-btn-ghost', href: '#all-games' }, [`🎮 Browse All ${ALL_GAMES.length}`]),
      ]),
      el('div', { class: 'cw-ai-strip', style: 'margin-top:14px;' }, [
        el('div', { class: 'cw-ai-avatars' }, champions.map(bot =>
          el('img', { src: bot.photo, alt: bot.name, loading: 'lazy' })
        )),
        el('span', {}, ['🤖 50+ AI Champions Active 24/7']),
      ]),
    ]),
  ]);

  const statsBar = el('section', { class: 'cw-stats' }, [
    el('div', { class: 'cw-stat' }, [el('b', {}, ['🎮']), el('div', {}, [el('strong', {}, [`${ALL_GAMES.length} Free Games`]), el('small', {}, ['Board, Cards, Arcade & Party'])])]),
    el('div', { class: 'cw-stat' }, [el('b', {}, ['⚡']), el('div', {}, [el('strong', {}, ['Zero Downloads']), el('small', {}, ['Plays directly in browser'])])]),
    el('div', { class: 'cw-stat' }, [el('b', {}, ['🤖']), el('div', {}, [el('strong', {}, ['Smart AI Rivals']), el('small', {}, ['Always ready, no waiting'])])]),
    el('div', { class: 'cw-stat' }, [el('b', {}, ['📱']), el('div', {}, [el('strong', {}, ['Every Device']), el('small', {}, ['PC, Tablet & Mobile tuned'])])]),
  ]);

  const recentWrap = el('section', { id: 'continue-playing' });
  function paintContinue() {
    const favSlugs = readSlugList(FAVS_KEY);
    const recSlugs = readSlugList(RECENT_KEY);
    const combined = [...new Set([...recSlugs, ...favSlugs])].map(gameBySlug).filter(Boolean).slice(0, 6);
    if (!combined.length) {
      recentWrap.replaceChildren();
      return;
    }
    recentWrap.replaceChildren(
      el('div', { class: 'cw-sec-head' }, [
        el('h2', {}, ['🕒 Continue & ⭐ Favorites']),
        el('span', {}, ['1-Click Resume']),
      ]),
      el('div', { class: 'cw-hot-strip' }, combined.map(g =>
        el('a', {
          class: 'cw-hot-card',
          href: `./play/?game=${encodeURIComponent(g.slug)}`,
          onclick: () => recordRecentGame(g.slug),
        }, [
          el('span', { class: 'cw-hot-badge' }, [favSlugs.includes(g.slug) ? '⭐ FAV' : 'RECENT']),
          el('span', { class: 'cw-hot-ico', html: logoSvg(g, 76) }),
          el('strong', {}, [g.name]),
          el('small', {}, ['▶ Play']),
        ])
      ))
    );
  }

  // APK-Style Featured Spotlight Carousel ("🔥 Hot right now")
  const hotGames = HOT_DEFAULT.map(gameBySlug).filter(Boolean);
  const featPalettes = ['#6d28d9', '#c2410c', '#0369a1', '#be123c', '#047857', '#a16207'];
  const hotSection = el('section', { id: 'trending' }, [
    el('div', { class: 'cw-sec-head' }, [
      el('h2', {}, ['🔥 Hot right now']),
      el('span', {}, [`${hotGames.length} Spotlight · Swipe →`]),
    ]),
    el('div', { class: 'cw-feats' }, hotGames.map((g, idx) => {
      const url = `./play/?game=${encodeURIComponent(g.slug)}`;
      const shade = featPalettes[idx % featPalettes.length];
      return el('article', {
        class: 'cw-feat',
        style: `--feat-accent:${g.accent || '#f59e0b'};--feat-shade:${shade};`,
      }, [
        el('div', { class: 'cw-feat__text' }, [
          el('div', { class: 'cw-feat__top' }, [
            el('span', { class: 'cw-feat__tag' }, [idx === 0 ? '⭐ #1 Spotlight' : (idx < 3 ? '🔥 Trending' : `${KIND_ICON[g.kind] || '🎮'} ${g.kind}`)]),
          ]),
          el('strong', { class: 'cw-feat__name' }, [g.name]),
          el('p', { class: 'cw-feat__blurb' }, [g.blurb || 'Play solo vs AI Champions anytime.']),
          el('div', { class: 'cw-feat__go' }, [
            el('a', { class: 'cw-feat__play', href: url, onclick: () => recordRecentGame(g.slug) }, ['▶ Play']),
            el('a', { class: 'cw-feat__more', href: `./games/${encodeURIComponent(g.slug)}/` }, ['Rules']),
          ]),
        ]),
        el('a', {
          class: 'cw-feat__logo',
          href: url,
          'aria-label': `Play ${g.name}`,
          html: logoSvg(g, 96),
          onclick: () => recordRecentGame(g.slug),
        }),
      ]);
    })),
  ]);

  // APK-Style Category Horizontal Swipe Rows (Arcade, Board, Cards, Dice, Party, Puzzle)
  const catRowsWrap = el('div', { id: 'category-rows' });
  function paintCategoryRows() {
    if (activeCategory !== 'All' || searchQuery.trim()) {
      catRowsWrap.replaceChildren();
      return;
    }
    catRowsWrap.replaceChildren(...CATEGORIES.map(kind => {
      const items = ALL_GAMES.filter(g => g.kind === kind);
      return el('section', { class: 'cw-cat-sec' }, [
        el('div', { class: 'cw-sec-head' }, [
          el('h2', {}, [`${KIND_ICON[kind] || '🎮'} ${kind}`]),
          el('button', {
            type: 'button',
            class: 'cw-sec-btn',
            onclick: () => {
              activeCategory = kind;
              paintChips();
              paintCategoryRows();
              paintGames();
              document.getElementById('all-games')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            },
          }, [`See all (${items.length}) ›`]),
        ]),
        el('div', { class: 'cw-hot-strip' }, items.map(g =>
          el('a', {
            class: 'cw-hot-card',
            href: `./play/?game=${encodeURIComponent(g.slug)}`,
            onclick: () => recordRecentGame(g.slug),
          }, [
            g.hot ? el('span', { class: 'cw-hot-badge' }, ['🔥']) : null,
            el('span', { class: 'cw-hot-ico', html: logoSvg(g, 76) }),
            el('strong', {}, [g.name]),
            el('small', {}, ['▶ Play']),
          ].filter(Boolean))
        )),
      ]);
    }));
  }

  const grid = el('div', { class: 'cw-grid' });
  const chipsWrap = el('div', { class: 'cw-chips', role: 'tablist' });

  function paintGames() {
    const q = searchQuery.trim().toLowerCase();
    const favs = readSlugList(FAVS_KEY);
    const list = ALL_GAMES.filter(g => {
      const catOk = activeCategory === 'All' || (activeCategory === 'Favorites' ? favs.includes(g.slug) : g.kind === activeCategory);
      const qOk = !q || `${g.name} ${g.aka || ''} ${g.kind}`.toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (!list.length) {
      grid.replaceChildren(el('p', { style: 'color:#d6d3d1; padding:20px;' }, ['No matching games found. Try another search or category!']));
      return;
    }

    grid.replaceChildren(...list.map(g => {
      const url = `./play/?game=${encodeURIComponent(g.slug)}`;
      const isNew = NEW_SLUGS.has(g.slug);
      const isFav = favs.includes(g.slug);
      const badgeText = isNew ? '✨ NEW' : (g.hot ? '🔥 HOT' : g.kind);
      const favBtn = el('button', {
        type: 'button',
        class: `cw-card__fav${isFav ? ' is-on' : ''}`,
        title: isFav ? 'Remove from Favorites' : 'Add to Favorites',
        'aria-label': isFav ? `Remove ${g.name} from Favorites` : `Add ${g.name} to Favorites`,
        onclick: (e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleFavGame(g.slug);
          paintContinue();
          paintChips();
          paintGames();
        },
      }, [isFav ? '★' : '☆']);

      const thumb = el('div', {
        class: 'cw-card__thumb',
        style: `--accent:${g.accent || '#f59e0b'}`,
      }, [
        el('a', {
          href: url,
          'aria-label': `Play ${g.name}`,
          style: 'display:grid; place-items:center; width:100%; height:100%; text-decoration:none;',
          onclick: () => recordRecentGame(g.slug),
        }, [el('span', { class: 'cw-card__thumb-ico', html: logoSvg(g, 82) })]),
        el('span', { class: 'cw-card__badge' }, [badgeText]),
        favBtn,
      ]);

      return el('article', { class: 'cw-card' }, [
        thumb,
        el('div', { class: 'cw-card__meta' }, [
          el('strong', {}, [g.name]),
          el('div', { class: 'cw-card__tags' }, [
            el('span', {}, [g.kind]),
            el('span', {}, [g.min === g.max ? `${g.min}P` : `${g.min}–${g.max}P`]),
            ...(g.minutes ? [el('span', {}, [`${g.minutes}m`])] : []),
          ]),
        ]),
        el('p', { class: 'cw-card__blurb' }, [g.blurb || 'Play solo vs AI Champions anytime.']),
        el('div', { class: 'cw-card__actions' }, [
          el('a', { class: 'cw-card__cta', href: url, onclick: () => recordRecentGame(g.slug) }, ['▶ Play']),
          el('a', { class: 'cw-card__rules', href: `./games/${encodeURIComponent(g.slug)}/` }, ['Rules']),
        ]),
      ]);
    }));
  }

  function paintChips() {
    const favCount = readSlugList(FAVS_KEY).length;
    const cats = ['All', ...(favCount ? ['Favorites'] : []), ...CATEGORIES];
    chipsWrap.replaceChildren(...cats.map(cat => {
      const count = cat === 'All' ? ALL_GAMES.length : (cat === 'Favorites' ? favCount : ALL_GAMES.filter(g => g.kind === cat).length);
      const label = cat === 'All' ? `✨ All (${count})` : (cat === 'Favorites' ? `⭐ Favorites (${count})` : `${cat} (${count})`);
      return el('button', {
        type: 'button',
        class: `cw-chip${activeCategory === cat ? ' is-on' : ''}`,
        onclick: () => {
          activeCategory = cat;
          paintChips();
          paintCategoryRows();
          paintGames();
        },
      }, [label]);
    }));
  }

  let initialSearch = '';
  try {
    initialSearch = new URLSearchParams(window.location.search).get('q') || '';
  } catch {}
  searchQuery = initialSearch;

  const searchInput = el('input', {
    id: 'cw-game-search',
    name: 'search',
    type: 'search',
    class: 'cw-search',
    value: initialSearch,
    placeholder: `Search ${ALL_GAMES.length} games (Ludo, Chess, Carrom...)`,
    oninput: (e) => {
      searchQuery = e.target.value || '';
      paintCategoryRows();
      paintGames();
    },
  });

  const controls = el('div', { class: 'cw-controls' }, [searchInput, chipsWrap]);

  const platformsSection = el('section', { id: 'android-app', class: 'cw-platforms' }, [
    el('div', { class: 'cw-platforms__head' }, [
      el('div', {}, [
        el('h2', {}, ['🌐 Play Instant on Web · 📱 Full Arena on Android App']),
        el('p', {}, ['Two ways to enjoy ChitPlay: zero-download browser play here, or full live multiplayer & CPF battles on the official Android APK.']),
      ]),
    ]),
    el('div', { class: 'cw-plat-grid' }, [
      el('article', { class: 'cw-plat-card' }, [
        el('span', { class: 'cw-plat-badge' }, ['🌐 ChitPlay Website (Here)']),
        el('h3', {}, ['Instant Browser Arena']),
        el('p', {}, ['Built for fast 1-click gaming on PC, Tablet, and Mobile browsers — just like Poki, with zero friction.']),
        el('ul', { class: 'cw-plat-list' }, [
          el('li', {}, ['⚡ ', el('span', {}, [el('strong', {}, ['Instant Solo vs AI: ']), `${ALL_GAMES.length} games load in seconds with 50+ smart AI Champions.`])]),
          el('li', {}, ['🆓 ', el('span', {}, [el('strong', {}, ['Zero Sign-up & Zero Install: ']), 'No login, no account, no pop-up clutter.'])]),
          el('li', {}, ['⌨️ ', el('span', {}, [el('strong', {}, ['PC, Tablet & Mobile Tuned: ']), 'Keyboard shortcuts (Space / 1–4 / Esc) + responsive touch controls.'])]),
          el('li', {}, [el('span', { style: 'display:inline-flex;vertical-align:middle;flex:none;', html: cpCoinSvg(18) }), el('span', {}, [el('strong', {}, ['Local CP Wallet: ']), 'Earn & track browser CP coins locally with daily bonus.'])]),
        ]),
        el('div', { class: 'cw-plat-foot' }, [
          el('a', { class: 'cw-btn-ghost', href: './play/?game=ludo' }, ['🎲 Try Ludo in Browser']),
        ]),
      ]),
      el('article', { class: 'cw-plat-card cw-plat-card--app' }, [
        el('span', { class: 'cw-plat-badge' }, ['📱 Official Android App (v1.0.0)']),
        el('h3', {}, ['ChitPlay Android APK · Full Social & 1v1']),
        el('p', {}, ['Unlock the complete multiplayer & social universe on Android phones and tablets via Google Play.']),
        el('ul', { class: 'cw-plat-list' }, [
          el('li', {}, ['🌍 ', el('span', {}, [el('strong', {}, ['Live 1v1 & 4P Online Matchmaking: ']), 'Battle real players worldwide in real time.'])]),
          el('li', {}, ['👫 ', el('span', {}, [el('strong', {}, ['Play With Friends: ']), 'Create private rooms with a 6-digit code or QR scan.'])]),
          el('li', {}, ['💎 ', el('span', {}, [el('strong', {}, ['Ludo CPF & ChitPlay Future Coin: ']), 'Compete in CPF arenas, leaderboards & rewards.'])]),
          el('li', {}, ['💬 ', el('span', {}, [el('strong', {}, ['Chat, Friends & Gifting: ']), 'Add friends, send live chat & virtual gifts, plus offline 60fps APK play.'])]),
        ]),
        el('div', { class: 'cw-plat-foot' }, [
          el('a', {
            class: 'cw-play-btn',
            href: PLAYSTORE_URL,
            target: '_blank',
            rel: 'noopener noreferrer',
          }, ['📲 Download on Google Play']),
          el('a', { class: 'cw-btn-ghost', href: './android/' }, ['📱 Android App Details']),
          el('a', { class: 'cw-btn-ghost', href: './android-privacy/' }, ['Android Privacy']),
        ]),
      ]),
    ]),
  ]);

  const cpfSection = el('section', { id: 'cpf-ecosystem', class: 'cw-cpf' }, [
    el('div', { class: 'cw-cpf__top' }, [
      el('img', { class: 'cw-cpf__logo', src: './assets/cpf-coin.svg?v=20261205-1510', alt: 'ChitPlay Future Coin (CPF) Logo', width: '78', height: '78' }),
      el('div', {}, [
        el('span', { class: 'cw-plat-badge', style: 'display:inline-flex;align-items:center;gap:6px;' }, [cpfMiniImg(15), 'ChitPlay Future Coin (CPF) · Ecosystem Utility']),
        el('h2', {}, ['Collect CPF Today — Power Your Entire ChitPlay Experience']),
        el('p', {}, [
          'CPF (ChitPlay Future Coin) is our official virtual in-app coin inside the ChitPlay Android App. Collect it free every 4 hours or through gameplay to use in 1v1 CPF Battles and Smart Matchmaking Filters today — with Voice Rooms & Live Gifting coming next.',
        ]),
      ]),
    ]),
    el('div', { class: 'cw-cpf__grid' }, [
      el('div', { class: 'cw-cpf__box cw-cpf__box--live' }, [
        el('h3', {}, ['✅ Live Today (Active in Android App)']),
        el('ul', {}, [
          el('li', {}, [el('strong', {}, ['⚔️ Battle Games & Ludo CPF: ']), 'Use CPF in Battle Arena & Ludo CPF matches to compete and climb leaderboards.']),
          el('li', {}, [el('strong', {}, ['🎛️ Smart Matchmaking Filters: ']), 'Spend/hold CPF to apply smart opponent filters (preferred region, match tier & quick room filters).']),
          el('li', {}, [el('strong', {}, ['🏆 Early Holder Advantage: ']), 'Players collecting CPF now already benefit from active Battle & Smart Filter perks and carry their balance forward.']),
        ]),
      ]),
      el('div', { class: 'cw-cpf__box' }, [
        el('h3', {}, ['🚀 Future Ecosystem Roadmap (Coming Soon)']),
        el('ul', {}, [
          el('li', {}, [el('strong', {}, ['🎁 Live Virtual Gifting: ']), 'Send animated in-app gifts, badges, and reactions in 1v1 matches and friend rooms.']),
          el('li', {}, [el('strong', {}, ['🎙️ Voice Rooms & Party Tables: ']), 'Unlock Voice Room hosting, custom 3D table themes, and VIP party rooms.']),
          el('li', {}, [el('strong', {}, ['🎪 Community Tournaments: ']), 'Seasonal creator events, special avatar frames, and ecosystem-wide virtual rewards.']),
        ]),
      ]),
    ]),
    el('div', { class: 'cw-cpf__note' }, [
      el('span', {}, ['🛡️ Google Play Safe Virtual Utility: CPF is 100% virtual in-app entertainment & matchmaking utility only — zero real-money value, zero betting, and no cash withdrawal.']),
      el('a', { class: 'cw-btn-ghost', href: './android/' }, ['Read Full Android & CPF Guide →']),
    ]),
  ]);

  const faqSection = el('section', { id: 'faq', class: 'cw-faq' }, [
    el('h2', {}, ['❓ Frequently Asked Questions (Website & Android App)']),
    el('div', { class: 'cw-faq-list' }, [
      el('details', { open: true }, [
        el('summary', {}, ['What is the difference between ChitPlay Website and the ChitPlay Android App?']),
        el('p', {}, [
          'ChitPlay Website is an instant-play browser arcade where all 46+ games launch in 1 click against 50+ smart AI Champions with zero login or download. The official ChitPlay Android App on Google Play adds live 1v1 & 4-player online matchmaking, Play with Friends (6-digit room code & QR), Ludo CPF battles, real-time chat, friend lists, and offline 60fps APK performance.',
        ]),
      ]),
      el('details', {}, [
        el('summary', {}, ['Do I need to sign up or download anything to play on ChitPlay Website?']),
        el('p', {}, [
          'No! Every game on ChitPlay Website runs directly in Chrome, Safari, Edge, or Firefox on PC, Tablet, and Mobile with zero sign-up and zero downloads.',
        ]),
      ]),
      el('details', {}, [
        el('summary', {}, ['Which keyboard & touch controls work on PC, Tablet, and Mobile?']),
        el('p', {}, [
          'On PC, you get widescreen studio sidebars plus keyboard shortcuts (Space to roll/act, 1–4 for quick token/card selection, Esc for menu). On Mobile and Tablet, every board and card table scales cleanly inside the viewport with smooth touch & drag controls.',
        ]),
      ]),
      el('details', {}, [
        el('summary', {}, ['Are there any real-money bets or paywalls on ChitPlay?']),
        el('p', {}, [
          'Never. ChitPlay is 100% free to play with virtual points and local browser CP coins. There is no real-money gambling or betting anywhere on the website or app.',
        ]),
      ]),
    ]),
  ]);

  const footer = el('footer', { class: 'cw-foot' }, [
    el('span', {}, [`© ${new Date().getFullYear()} ChitPlay · All Rights Reserved`]),
    el('div', { class: 'cw-foot__links' }, [
      el('a', { href: './games/' }, ['All Games & Rules']),
      el('a', { href: './android/' }, ['Android App & CPF']),
      el('a', { href: './about/' }, ['About ChitPlay']),
      el('a', { href: './privacy/' }, ['Website Privacy']),
      el('a', { href: './android-privacy/' }, ['Android Privacy Policy']),
      el('a', { href: './app-ads.txt' }, ['app-ads.txt']),
      el('a', { href: PLAYSTORE_URL, target: '_blank', rel: 'noopener noreferrer' }, ['Google Play Store']),
      el('a', { href: YOUTUBE_URL, target: '_blank', rel: 'noopener noreferrer' }, ['▶️ YouTube']),
      el('a', { href: INSTAGRAM_URL, target: '_blank', rel: 'noopener noreferrer' }, ['📸 Instagram']),
    ]),
  ]);

  const topFab = el('button', {
    type: 'button',
    class: 'cw-top-fab',
    title: 'Back to top',
    'aria-label': 'Back to top',
    onclick: () => window.scrollTo({ top: 0, behavior: 'smooth' }),
  }, ['↑']);
  window.addEventListener('scroll', () => {
    topFab.classList.toggle('is-vis', window.scrollY > 420);
  }, { passive: true });

  root.replaceChildren(el('div', { class: 'cw-wrap' }, [
    top,
    hotSection,
    recentWrap,
    hero,
    statsBar,
    el('div', { id: 'all-games', class: 'cw-sec-head' }, [
      el('h2', {}, [`🎮 All ${ALL_GAMES.length} Games`]),
      el('span', {}, ['Instant Solo vs AI Play']),
    ]),
    controls,
    grid,
    platformsSection,
    cpfSection,
    faqSection,
    footer,
  ]), topFab);
  paintContinue();
  paintChips();
  paintGames();
}

renderApp();
if ('serviceWorker' in navigator && !/^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(location.hostname)) {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}), { once: true });
}
