/**
 * The Android app's home: a world-class social gaming & chatting hub.
 * 5 Core Tabs:
 *  1. 🎮 Games: featured catalog, quick search, categories, daily rewards, weekly league.
 *  2. ⚔️ Arena: 1v1 matchmaking radar, live public tables, custom room codes for parties.
 *  3. 💬 Chats: active direct messaging, recent opponents, unread badges, telegram-style bubbles.
 *  4. 👥 Friends: live online presence, 1-tap game challenges, ID lookup, request manager.
 *  5. 👑 Profile: Discord/Plato gamer card, XP & level progress, 4-KPI battle matrix, trophies.
 */
import { ALL_GAMES, CATEGORIES, HOT_DEFAULT, gameSummaryMeta } from '../arcade/catalog.js?v=20261124-0040';
import { gameDisabledReason, isGameEnabled, watchGameAvailability } from './game-availability.js?v=20261124-0040';

// Native app feel: block accidental text selection & WebView "Define / Copy / Select all" popup outside inputs
(() => {
  const isEditable = (el) => !!(el && el.closest && el.closest('input, textarea, [contenteditable="true"], .cp-selectable'));
  document.addEventListener('contextmenu', (e) => { if (!isEditable(e.target)) e.preventDefault(); });
  document.addEventListener('selectstart', (e) => { if (!isEditable(e.target)) e.preventDefault(); });
})();
import { logoSvg, gameIconSvg } from '../arcade/logo.js?v=20261124-0040';
import { achievementList, bestOf, myLevel, playStats, rankProgress, TIERS } from '../arcade/achievements.js?v=20261124-0040';
import { profile, BADGES, formatCP } from '../persistence/profile-store.js?v=20261124-0040';
import { portraitSvg } from '../world/character-looks.js?v=20261124-0040';
import { faceHtml, cropPhotoFromFile } from '../arcade/photo.js?v=20261124-0040';
import { audioManager } from '../audio/audio-manager.js';
import { settingsStore } from '../persistence/settings-store.js?v=20261124-0040';
import { loadSaved } from '../arcade/resume.js?v=20261124-0040';
import { account, ADULT_AGE, calcAgeFromDob, canChangeDobThisMonth, canChat, countryList, createGuest, flagOf, genderMark, forgetAccount, isBirthdayToday, MIN_AGE, newId, updateAccount, validateGamerName } from './account.js?v=20261124-0040';
import { GIFTS, buildGiftShowcaseSection, creditIncomingGift, getReceivedGifts, openUserProfileModal } from './profile-modal.js?v=20261124-0040';
import { showChitPlayConfirm } from './dialog-confirm.js';
import {
  chitGemSvg,
  getGemsBalance,
  spendGems,
  openChitGemsStoreModal,
  FILTER_PRICES,
  DAILY_CPF_FILTER_LIMIT,
  getDailyCpfFilterUsed,
  canUseCpfFilterToday,
  recordCpfFilterUse,
  getAdFreeDaysRemaining,
} from './chitgems.js';
import {
  initPeerSocial, onPeerEvent, sendPeerFriendRequest, acceptPeerFriendRequest, declinePeerFriendRequest,
  getLocalFriends, getReceivedRequests, getSentRequests, clearSentRequest, saveLocalFriends,
  getChatUnread, incChatUnread, getBlockedUsers, unblockUser, getHiddenConversations, hideConversation, unhideConversation
} from './peer-social.js?v=20261124-0040';
import { AI_BOTS, findBot, getBotsForCountry } from './bots-data.js?v=20261124-0040';
import {
  MESSAGE_SOUNDS, getMsgSoundPref, setMsgSoundPref, getNotifyPrefs, setNotifyPrefs,
  checkNotifyPermission, requestNotifyPermission, playMessageSound, playCpfEarnSound, playFriendEventSound,
  notifyIncomingChat, notifyFriendEvent, notifyCpfMiningReady,
  scheduleCpfReminder as scheduleNativeCpfReminder, cancelCpfReminder, isCurrentlyInGame,
  getNotificationFeed, getUnreadNotificationCount, markAllNotificationsRead, clearNotificationFeed,
  pushNotificationItem, syncFiredBackgroundAlerts
} from './notify.js?v=20261124-0040';

const verifiedBadgeSvg = (size = 16) => `<img src="${_cpfBadgeImgUri}" alt="CPF" style="width:${size}px;height:${size}px;display:block;">`;

function openCpfBadgeInfoModal(onBecomeInfluencer = null) {
  tap();
  const bModal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'CPF Badge Information', style: 'z-index:220;' }, [
    h('div', { class: 'hub-sheet__box hub-cpf-modal', style: 'max-width:390px;' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', { style: 'display:flex; align-items:center; gap:9px;' }, [
          h('span', { class: 'hub-cpf-gem', html: verifiedBadgeSvg(34) }),
          h('div', {}, [
            h('strong', { class: 'hub-league__title' }, ['Shining CPF Badge']),
            h('small', { style: 'display:block; color:#7dd3fc; font:700 11.5px system-ui,sans-serif;' }, ['Official Creator & Promoter Badge']),
          ]),
        ]),
        h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => bModal.remove() }, ['✕']),
      ]),
      h('div', { style: 'margin-top:12px; padding:12px; border-radius:14px; background:rgba(255,255,255,0.06); border:1px solid rgba(56,189,248,0.38); font:600 12.5px/1.5 system-ui,sans-serif; color:#f1f5f9; display:flex; flex-direction:column; gap:8px;' }, [
        h('div', {}, ['💎 ', h('strong', { style: 'color:#fde047;' }, ['Who gets the CPF Badge?']), ' This shining CPF Badge is awarded to creators who upload self-made videos or shorts about ChitPlay on social media (YouTube Shorts/Long, Instagram, X) and earn ', h('strong', { style: 'color:#7dd3fc;' }, ['100 CPF']), ' from Influence!']),
        h('div', {}, ['✨ ', h('strong', { style: 'color:#f9a8d4;' }, ['Want this badge too?']), ' If you want this shining CPF Badge on your profile and in-game for opponents to see, ', h('strong', { style: 'color:#fde047;' }, ['become an Influencer and promote ChitPlay!'])]),
        h('div', { style: 'font-size:11.5px; color:#cbd5e1;' }, ['Rule: Upload a self-made video with #CPF #CHITPLAY and your CP ID. The badge unlocks automatically once you reach 100 Influence CPF!']),
      ]),
      h('button', {
        type: 'button',
        class: 'hub-claim',
        style: 'margin-top:12px; width:100%; display:flex; align-items:center; justify-content:center; gap:7px; background:linear-gradient(135deg,#0284c7,#7c3aed);',
        onclick: () => {
          bModal.remove();
          if (onBecomeInfluencer) onBecomeInfluencer();
          else openCpfModal();
        }
      }, [h('span', { html: verifiedBadgeSvg(17), style: 'display:inline-flex;' }), 'Become Influencer & Promote']),
    ])
  ]);
  document.body.append(bModal);
}

const _cpfBadgeImgUri = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><polygon points="32,3 55,18 55,46 32,61 9,46 9,18" fill="#0ea5e9" stroke="#fde047" stroke-width="4"/><polygon points="32,10 47,21 47,43 32,54 17,43 17,21" fill="#4c1d95"/><text x="32" y="38" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="900" font-size="16">CPF</text></svg>');
const _infBadgeHubCache = new Map();
function attachHubInfBadge(avWrap, nameEl, person) {
  if (!person || person.isBot || person.bot) return;
  const apply = () => {
    person.isInfluencer = true;
    if (!avWrap.querySelector('.ingame-vs-cpf-badge')) {
      avWrap.append(h('span', {
        class: 'ingame-vs-cpf-badge',
        style: 'top:-4px; right:-4px; width:20px; height:20px;',
        title: 'Shining CPF Badge',
        onclick: (e) => { e.stopPropagation(); openCpfBadgeInfoModal(); }
      }, [h('img', { src: _cpfBadgeImgUri, alt: 'CPF', style: 'width:15px; height:15px; display:block;' })]));
    }
  };
  if (person.isInfluencer) { apply(); return; }
  const uid = person.uid && !/^CP\d{8}$/i.test(String(person.uid)) ? person.uid : '';
  const cpid = person.cpid ? String(person.cpid).toUpperCase() : '';
  if ((cpid && localStorage.getItem(`chitplay.badge.cache.${cpid}`) === '1') || (uid && localStorage.getItem(`chitplay.badge.cache.${uid}`) === '1')) {
    apply();
    return;
  }
  const key = uid || cpid;
  if (!key) return;
  if (_infBadgeHubCache.has(key)) {
    if (_infBadgeHubCache.get(key)) apply();
    return;
  }
  import('./firebase.js?v=20261124-0040').then(async fb => {
    const u = uid ? await fb.userById?.(uid).catch(() => null) : await fb.findByCpid?.(cpid).catch(() => null);
    const isInf = !!u?.isInfluencer;
    _infBadgeHubCache.set(key, isInf);
    if (isInf) {
      try {
        if (cpid) localStorage.setItem(`chitplay.badge.cache.${cpid}`, '1');
        if (uid) localStorage.setItem(`chitplay.badge.cache.${uid}`, '1');
      } catch {}
      apply();
    }
  }).catch(() => {});
}

const _uidByCpidHubCache = new Map();
const _livePresenceHubCache = new Map();

function isBotPerson(person) {
  if (!person) return false;
  if (person.isBot || person.bot) return true;
  const id = String(person.cpid || person.uid || '');
  if (id.startsWith('bot_') || id.startsWith('sample_') || id.startsWith('BOT')) return true;
  if (person.cpid && findBot(person.cpid)) return true;
  if (person.uid && findBot(person.uid)) return true;
  return false;
}

function watchPersonOnlineState(person, onState, isAlive) {
  if (!person || isBotPerson(person)) {
    onState?.('offline');
    return () => {};
  }
  const rawUid = person.uid && !/^CP\d{8}$/i.test(String(person.uid)) ? String(person.uid) : '';
  const cpid = person.cpid && /^CP\d{8}$/i.test(String(person.cpid))
    ? String(person.cpid).toUpperCase()
    : (person.uid && /^CP\d{8}$/i.test(String(person.uid)) ? String(person.uid).toUpperCase() : '');

  if (!rawUid && !cpid) {
    onState?.('offline');
    return () => {};
  }

  let fbState = null;
  let peerOnline = false;
  let stopFb = null;
  let stopPeer = null;
  let disposed = false;

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    try { stopFb?.(); } catch {}
    try { stopPeer?.(); } catch {}
    stopFb = null;
    stopPeer = null;
  };

  const sync = () => {
    if (disposed || (isAlive && !isAlive())) { cleanup(); return; }
    let finalState = 'offline';
    if (fbState === 'playing') finalState = 'playing';
    else if (fbState === 'online' || peerOnline) finalState = 'online';
    onState?.(finalState);
  };

  if (cpid) {
    import('./peer-social.js?v=20261124-0040').then(ps => {
      if (disposed || (isAlive && !isAlive())) { cleanup(); return; }
      if (ps.isPeerOnline?.(cpid)) {
        peerOnline = true;
        sync();
      }
      stopPeer = ps.onPeerEvent?.((ev, data) => {
        if (disposed || (isAlive && !isAlive())) { cleanup(); return; }
        if (ev === 'peer-presence' && data?.cpid === cpid) {
          peerOnline = !!data.online;
          sync();
        }
      });
    }).catch(() => {});
  }

  import('./firebase.js?v=20261124-0040').then(async fb => {
    if (disposed || (isAlive && !isAlive())) { cleanup(); return; }
    if (!fb.currentUser()) await fb.ready?.().catch(() => {});
    if (disposed || (isAlive && !isAlive())) { cleanup(); return; }

    let uid = rawUid;
    if (!uid && cpid) {
      if (_uidByCpidHubCache.has(cpid)) {
        uid = _uidByCpidHubCache.get(cpid) || '';
      } else {
        const storedUid = localStorage.getItem(`chitplay.uid.cache.${cpid}`) || '';
        if (storedUid && !/^CP\d{8}$/i.test(storedUid)) {
          uid = storedUid;
          _uidByCpidHubCache.set(cpid, uid);
        } else {
          const u = await fb.findByCpid?.(cpid).catch(() => null);
          uid = u?.uid || '';
          _uidByCpidHubCache.set(cpid, uid);
          if (uid) {
            try { localStorage.setItem(`chitplay.uid.cache.${cpid}`, uid); } catch {}
          }
        }
      }
      if (uid) person.uid = uid;
    }

    if (!uid || disposed || (isAlive && !isAlive())) {
      if (!disposed && (!isAlive || isAlive())) sync();
      cleanup();
      return;
    }
    stopFb = fb.watchPresence?.(uid, (s) => {
      if (disposed || (isAlive && !isAlive())) { cleanup(); return; }
      if (s && s.state === 'playing' && s.game) fbState = 'playing';
      else if (s && s.state === 'online') fbState = 'online';
      else fbState = 'offline';
      sync();
    });
  }).catch(() => {
    if (!disposed && (!isAlive || isAlive())) sync();
  });

  return cleanup;
}

// Seed AI character bot avatars & names into local cache for instantaneous lookup
try {
  AI_BOTS.forEach(b => {
    if (b.photo) {
      localStorage.setItem(`chitplay.avatar.cache.${b.cpid}`, b.photo);
      localStorage.setItem(`chitplay.avatar.cache.${b.uid}`, b.photo);
      localStorage.setItem(`chitplay.name.cache.${b.cpid}`, b.name);
      localStorage.setItem(`chitplay.name.cache.${b.uid}`, b.name);
    }
  });
} catch {}

const GAMES = ALL_GAMES.filter(g => isGameEnabled(g.slug));
const bySlug = (s) => GAMES.find(g => g.slug === s);
const RECENT = 'chitplay.recent';
const KIND_ICON = { Arcade: '🕹️', Board: '♟️', Cards: '🃏', Dice: '🎲', Party: '🎉', Puzzle: '🧩' };

const h = (tag, props = {}, kids = []) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of [].concat(kids)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
};
const tap = () => { try { audioManager.unlock(); audioManager.play('select'); audioManager.haptic?.(10); } catch { /* sound */ } };
let _lastSearchTickAt = 0;
function wrapProSearch(inputEl, { cls = 'cp-searchbar', icon = '🔍', style = '', onInput = null } = {}) {
  const clearBtn = h('button', {
    type: 'button',
    class: 'cp-searchbar__clear',
    'aria-label': 'Clear search',
    hidden: !inputEl.value,
    onclick: (e) => {
      e.preventDefault();
      e.stopPropagation();
      try { audioManager.unlock(); audioManager.play('button'); audioManager.haptic?.('tap'); } catch {}
      inputEl.value = '';
      clearBtn.hidden = true;
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      inputEl.focus();
    }
  }, ['✕']);
  inputEl.addEventListener('focus', () => {
    try { audioManager.unlock(); audioManager.play('select'); audioManager.haptic?.('tap'); } catch {}
  });
  inputEl.addEventListener('input', () => {
    clearBtn.hidden = !inputEl.value;
    const now = performance.now();
    if (now - _lastSearchTickAt > 85) {
      _lastSearchTickAt = now;
      try { audioManager.unlock(); audioManager.play('tap'); } catch {}
    }
    onInput?.();
  });
  return h('label', { class: cls, style }, [
    h('span', { class: 'cp-searchbar__ico', 'aria-hidden': 'true' }, [icon]),
    inputEl,
    clearBtn,
  ]);
}
const recentIds = () => { try { const r = JSON.parse(localStorage.getItem(RECENT)); return Array.isArray(r) ? r : []; } catch { return []; } };
const num = (n) => Number(n || 0).toLocaleString('en');
const face = () => { try { return faceHtml(portraitSvg(profile.look)); } catch { return ''; } };

const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* lasts */ } },
};
const CHESS_RATINGS = [['beginner', 'Beginner', '0–400'], ['novice', 'Novice', '400–800'], ['intermediate', 'Intermediate', '800–1200'], ['good', 'Good', '1200–1600'], ['advanced', 'Advanced', '1600–1900'], ['expert', 'Expert', '1900–2200'], ['master', 'Master', '2200–2500'], ['grandmaster', 'Grandmaster', '2500+']];
const CHESS_CLOCKS = [['', '∞ No clock'], ['180', '3 min'], ['300', '5 min'], ['600', '10 min']];
const LEVELS = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']];
const ROUNDS = [3, 5, 7, 10, 20];
// One-time default reset so existing phones start with Ludo Normal + 2 Players
try {
  if (!store.get('chitplay.ludo_defaults_v3')) {
    store.set('chitplay.style.ludo', 'normal');
    store.set('chitplay.seats.ludo', '2');
    store.set('chitplay.ludo_defaults_v3', '1');
  }
} catch {}
const opt = {
  seats: (g) => Math.min(g.max, Math.max(g.min, Number(store.get(`chitplay.seats.${g.slug}`)) || g.seats)),
  style: (g) => { const s = store.get(`chitplay.style.${g.slug}`); return g.modes?.some(m => m[0] === s) ? s : g.modes?.[0]?.[0]; },
  level: () => { const s = store.get('chitplay.level'); return LEVELS.some(l => l[0] === s) ? s : 'normal'; },
  myChess: () => { const r = store.get('chitplay.chessLevel'); return CHESS_RATINGS.some(x => x[0] === r) ? r : 'beginner'; },
  rating: () => { const r = store.get('chitplay.chessRating'); return CHESS_RATINGS.some(x => x[0] === r) ? r : opt.myChess(); },
  clock: () => { const c = store.get('chitplay.chessClock') || ''; return CHESS_CLOCKS.some(x => x[0] === c) ? c : ''; },
  rules: (g) => { try { const r = JSON.parse(store.get(`chitplay.rules.${g.slug}`)); return Array.isArray(r) ? r.filter(k => g.rules?.some(x => x[0] === k)) : []; } catch { return []; } },
  rounds: () => { const n = settingsStore.get('matchRounds'); return ROUNDS.includes(n) ? n : 7; },
};

function gameUrl(g, mode) {
  let url = `/play/?game=${encodeURIComponent(g.slug)}&mode=${mode}`;
  url += `&n=${opt.seats(g)}`;
  if (g.modes) url += `&style=${opt.style(g)}`;
  if (g.skill) url += `&level=${opt.level()}`;
  if (g.slug === 'chess') { url += `&rating=${opt.rating()}`; if (opt.clock()) url += `&clock=${opt.clock()}`; }
  if (g.rules && opt.rules(g).length) url += `&rules=${opt.rules(g).join(',')}`;
  return url;
}

function chitSaved() {
  try { const s = JSON.parse(localStorage.getItem('chitplay.match3d.v1')); return !!(s && s.v === 1 && s.match && Date.now() - s.at < 7 * 24 * 3600 * 1000); } catch { return false; }
}
const CHESS_CLOCK_INFO = {
  '': 'No time limit — take as long as you need on every move.',
  '180': 'Blitz 3 min — 3 minutes total per player for fast matches.',
  '300': 'Blitz 5 min — 5 minutes per player. Fast and exciting!',
  '600': 'Rapid 10 min — 10 minutes per player. Balanced strategy pace.',
};

function summaryFor(g, overrides = {}) {
  return gameSummaryMeta(g, {
    seats: overrides.seats ?? opt.seats(g),
    style: overrides.style ?? opt.style(g),
    clock: overrides.clock ?? opt.clock(),
    level: overrides.level ?? opt.level(),
    rating: overrides.rating ?? opt.rating(),
    rules: overrides.rules ?? opt.rules(g),
  });
}

function openModePickerModal(g, onStart, opts = {}) {
  tap();
  let curStyle = opt.style(g);
  let curClock = opt.clock();
  let curSeats = opts?.isArena ? 2 : (g.min <= 2 && g.max >= 2 ? 2 : opt.seats(g));
  let expandedInfo = null;

  const liveTags = h('div', { class: 'hub-hero__tags hub-hero__tags--modal' });
  const listBox = h('div', { style: 'display:flex; flex-direction:column; gap:8px; margin-top:10px;' });
  const seatsRow = h('div', { style: 'display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:12px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.1);' });

  function renderOptions() {
    const curMeta = summaryFor(g, { seats: curSeats, style: curStyle, clock: curClock });
    liveTags.replaceChildren(
      h('span', { class: 'hub-hero__tag hub-hero__tag--pop' }, [`${KIND_ICON[g.kind] || '🎮'} ${curMeta.kindText}`]),
      h('span', { class: 'hub-hero__tag hub-hero__tag--pop' }, [`${curMeta.playersIcon} ${curMeta.playersText}`]),
      h('span', { class: 'hub-hero__tag hub-hero__tag--pop' }, [`⏱ ${curMeta.minutesText}`]),
    );

    const items = g.slug === 'chess'
      ? CHESS_CLOCKS.map(([id, name]) => ({ id, name, desc: CHESS_CLOCK_INFO[id] || '', time: summaryFor(g, { seats: curSeats, clock: id }).minutesText }))
      : (g.modes || []).map(([id, name, desc]) => ({ id, name, desc: desc || '', time: summaryFor(g, { seats: curSeats, style: id }).minutesText }));

    listBox.replaceChildren(...items.map(item => {
      const isSelected = g.slug === 'chess' ? (curClock === item.id) : (curStyle === item.id);
      const isInfoOpen = expandedInfo === item.id;
      return h('div', {
        style: `border-radius:14px; border:1.5px solid ${isSelected ? '#fbbf24' : 'rgba(255,255,255,0.14)'}; background:${isSelected ? 'rgba(251,191,36,0.12)' : 'rgba(255,255,255,0.04)'}; padding:10px 12px; cursor:pointer;`,
        onclick: () => {
          tap();
          if (g.slug === 'chess') {
            curClock = item.id;
            store.set('chitplay.chessClock', item.id);
          } else {
            curStyle = item.id;
            store.set(`chitplay.style.${g.slug}`, item.id);
          }
          renderOptions();
        }
      }, [
        h('div', { style: 'display:flex; align-items:center; justify-content:space-between; gap:8px;' }, [
          h('div', { style: 'display:flex; align-items:center; gap:8px; min-width:0;' }, [
            h('span', { style: `width:18px; height:18px; border-radius:50%; border:2px solid ${isSelected ? '#fbbf24' : '#94a3b8'}; display:inline-grid; place-items:center; font-size:11px; color:#fbbf24; flex:none;` }, [isSelected ? '●' : '']),
            h('strong', { style: 'font:800 14.5px system-ui,sans-serif; color:#fff;' }, [item.name]),
            h('span', { style: 'padding:2px 7px; border-radius:999px; background:rgba(255,255,255,0.09); color:#fde68a; font:700 11px system-ui,sans-serif; white-space:nowrap;' }, [`⏱ ${item.time}`]),
          ]),
          item.desc ? h('button', {
            type: 'button',
            title: `About ${item.name}`,
            style: `width:26px; height:26px; border-radius:50%; border:1px solid rgba(125,211,252,0.45); background:${isInfoOpen ? 'rgba(56,189,248,0.28)' : 'rgba(56,189,248,0.12)'}; color:#bae6fd; font:800 13px system-ui,sans-serif; cursor:pointer; flex:none;`,
            onclick: (e) => {
              e.stopPropagation();
              tap();
              expandedInfo = isInfoOpen ? null : item.id;
              renderOptions();
            }
          }, ['i']) : null,
        ]),
        isInfoOpen && item.desc ? h('p', { style: 'margin:7px 0 0 26px; font:600 12.5px/1.45 system-ui,sans-serif; color:#bae6fd;' }, [item.desc]) : null,
      ]);
    }));

    if (!opts?.isArena && g.max > g.min) {
      const seatBtns = [];
      for (let n = g.min; n <= g.max; n++) {
        const on = curSeats === n;
        seatBtns.push(h('button', {
          type: 'button',
          class: `hub-pill${on ? ' on' : ''}`,
          style: 'min-width:42px;',
          onclick: () => {
            tap();
            curSeats = n;
            store.set(`chitplay.seats.${g.slug}`, String(n));
            renderOptions();
          }
        }, [String(n)]));
      }
      seatsRow.replaceChildren(
        h('span', { style: 'font:800 13px system-ui,sans-serif; color:#e2e8f0;' }, ['👥 Players']),
        h('div', { style: 'display:flex; gap:6px;' }, seatBtns)
      );
      seatsRow.hidden = false;
    } else {
      seatsRow.hidden = true;
    }
  }
  renderOptions();

  const modal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Choose ${g.name} mode` }, [
    h('div', { class: 'hub-sheet__box', style: 'max-height:85vh; overflow-y:auto;' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', { class: 'hub-sheet__who' }, [
          h('strong', { class: 'hub-league__title' }, [`${g.icon} ${g.name}`]),
          h('small', { class: 'hub-sheet__note' }, [g.slug === 'chess' ? 'Choose a clock & tap (i) for details' : 'Choose a mode & tap (i) for details']),
        ]),
        h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
      ]),
      liveTags,
      listBox,
      seatsRow,
      h('button', {
        type: 'button',
        class: 'hub-onb__guest',
        style: 'width:100%; margin-top:14px; font-weight:900;',
        onclick: () => {
          if (g.slug === 'chess') store.set('chitplay.chessClock', curClock);
          else if (g.modes && curStyle) store.set(`chitplay.style.${g.slug}`, curStyle);
          if (!opts?.isArena && g.max > g.min) store.set(`chitplay.seats.${g.slug}`, String(curSeats));
          modal.remove();
          onStart();
        }
      }, [`▶ Start ${g.name}`]),
    ]),
  ]);
  document.body.append(modal);
}

function play(g, mode = 'play', resume = false) {
  if (!isGameEnabled(g.slug)) {
    showChitPlayConfirm({ title: 'Game Temporarily Unavailable', text: gameDisabledReason(g.slug), icon: '🛠️', confirmText: 'OK', cancelText: 'Close' });
    return;
  }
  tap();
  try { localStorage.setItem(RECENT, JSON.stringify([g.slug, ...recentIds().filter(id => id !== g.slug)].slice(0, 8))); } catch { /* fine */ }
  location.href = `${gameUrl(g, mode)}${mode === 'play' ? (resume ? '&resume=1' : '&fresh=1') : ''}`;
}

function settingsFor(g, onChange = null) {
  const box = h('section', { class: 'hub-set' });
  const pills = (label, list, isOn, choose, cls = '') => h('div', { class: 'hub-set__row' }, [
    h('span', { class: 'hub-set__label' }, [label]),
    h('div', { class: `hub-set__pills ${cls}` }, list.map(([id, text, sub]) => h('button', {
      type: 'button', class: `hub-pill${isOn(id) ? ' on' : ''}`, 'aria-pressed': String(isOn(id)),
      onclick: () => { tap(); choose(id); paint(); onChange?.(); },
    }, [text, sub ? h('small', {}, [sub]) : null]))),
  ]);
  function paint() {
    const rows = [h('h3', { class: 'hub-set__title' }, ['⚙️ Game settings'])];
    if (g.max > g.min) {
      const seats = [];
      for (let n = g.min; n <= g.max; n++) seats.push([n, String(n)]);
      rows.push(pills('👥 Players', seats, id => id === opt.seats(g), id => store.set(`chitplay.seats.${g.slug}`, String(id))));
    }
    if (g.modes) {
      rows.push(pills('🎯 Mode', g.modes.map(([id, name]) => [id, name]), id => id === opt.style(g), id => store.set(`chitplay.style.${g.slug}`, id)));
      const m = g.modes.find(x => x[0] === opt.style(g));
      if (m?.[2]) rows.push(h('p', { class: 'hub-set__help' }, [m[2]]));
    }
    if (g.slug === 'chess') {
      const own = CHESS_RATINGS.find(x => x[0] === opt.myChess());
      rows.push(h('p', { class: 'hub-set__help' }, [`♟️ Your level: ${own[1]} (${own[2]}). Climb by beating a higher level, or three wins at your own.`]));
      rows.push(pills('🤖 Computer', CHESS_RATINGS, id => id === opt.rating(), id => store.set('chitplay.chessRating', id), 'hub-set__pills--wrap'));
      rows.push(pills('⏱ Clock', CHESS_CLOCKS, id => id === opt.clock(), id => store.set('chitplay.chessClock', id), 'hub-set__pills--wrap'));
    } else if (g.skill) {
      rows.push(pills('🤖 Level', LEVELS, id => id === opt.level(), id => store.set('chitplay.level', id)));
    }
    if (g.rules) {
      const on = opt.rules(g);
      rows.push(h('div', { class: 'hub-set__row' }, [
        h('span', { class: 'hub-set__label' }, ['📜 House rules']),
        h('div', { class: 'hub-rules' }, g.rules.map(([k, label, help]) => h('button', {
          type: 'button', class: `hub-rule${on.includes(k) ? ' on' : ''}`, 'aria-pressed': String(on.includes(k)),
          onclick: () => {
            tap();
            const next = new Set(opt.rules(g));
            if (next.has(k)) next.delete(k); else next.add(k);
            store.set(`chitplay.rules.${g.slug}`, JSON.stringify([...next]));
            paint();
            onChange?.();
          },
        }, [h('span', { class: 'hub-rule__tick', 'aria-hidden': 'true' }, [on.includes(k) ? '✓' : '']), h('span', {}, [h('b', {}, [label]), h('small', {}, [help])])]))),
      ]));
    }
    box.hidden = rows.length === 1;
    box.replaceChildren(...rows);
  }
  paint();
  return box;
}

function luckyCard(leave) {
  const today = new Date().toLocaleDateString('en-CA');
  let used = false;
  try { used = localStorage.getItem('chitplay.lucky.carrom') === today; } catch { /* fine */ }
  return h('button', {
    type: 'button', class: `hub-lucky${used ? ' hub-lucky--used' : ''}`, disabled: used,
    onclick: () => { leave(); tap(); location.href = '/play/?game=carrom&mode=play&n=2&lucky=1'; },
  }, [
    h('span', { class: 'hub-lucky__ico', 'aria-hidden': 'true' }, ['🍀']),
    h('span', { class: 'hub-lucky__text' }, [
      h('strong', {}, [used ? 'Lucky Shot: done for today' : 'Lucky Shot: free today!']),
      h('small', {}, [used ? 'A new one is ready tomorrow' : '3 shots · ⚪ 10 · ⚫ 5 · 👑 25 coins']),
    ]),
    used ? null : h('span', { class: 'hub-lucky__go', 'aria-hidden': 'true' }, ['›']),
  ]);
}

async function openGameHowToModal(g) {
  tap();
  let r = null;
  try {
    const sheet = (await import(`../arcade/howto/${g.slug}.js`)).default;
    const a = account() || {};
    const isIndia = (a.country || profile.country || 'IN') === 'IN';
    r = isIndia && sheet.hinglish ? { ...sheet.en, ...sheet.hinglish } : (sheet.en || Object.values(sheet)[0]);
  } catch (err) {
    console.warn('[howto] load error', err);
  }

  const steps = r?.steps || [g.blurb || 'Play and compete to win the match.'];
  const win = r?.win || 'Complete the game objective before your opponent to achieve victory!';
  const scoring = r?.scoring || '';
  const house = Array.isArray(r?.house) ? r.house : [];

  const modal = h('div', { class: 'hub-sheet hub-howto-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${g.name}: How to play`, style: 'z-index:170;' }, [
    h('div', { class: 'hub-sheet__box hub-howto-modal__box' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', { class: 'hub-sheet__who' }, [
          h('strong', { class: 'hub-league__title' }, [`📖 How to play ${g.name}`]),
          h('small', { class: 'hub-sheet__note' }, [`${KIND_ICON[g.kind] || '🎮'} ${g.kind} · Rules & Quick Guide`]),
        ]),
        h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
      ]),
      h('div', { class: 'hub-howto-content' }, [
        h('div', { class: 'hub-howto-section' }, [
          h('h3', { class: 'hub-howto-subhead' }, ['📋 Game Rules & Steps:']),
          h('ol', { class: 'hub-howto-steps' }, steps.map(s => h('li', {}, [s]))),
        ]),
        win ? h('div', { class: 'hub-howto-card hub-howto-card--win' }, [
          h('strong', {}, ['🏆 To Win:']),
          h('p', {}, [win]),
        ]) : null,
        scoring ? h('div', { class: 'hub-howto-card hub-howto-card--score' }, [
          h('strong', {}, ['🎯 Scoring & Modes:']),
          h('p', {}, [scoring]),
        ]) : null,
        house.length ? h('div', { class: 'hub-howto-card' }, [
          h('strong', { style: 'color:#7dd3fc;' }, ['✨ Extra Modes & Rules:']),
          ...house.map(([title, desc]) => h('p', { style: 'margin-top:4px;' }, [
            h('b', { style: 'color:#fff;' }, [`${title}: `]), desc
          ])),
        ]) : null,
      ]),
      h('button', {
        type: 'button',
        class: 'hub-onb__guest',
        style: 'width:100%; margin-top:14px; font-weight:800; font-size:15px; padding:12px; box-shadow:0 4px 14px rgba(255, 154, 61, 0.4);',
        onclick: () => modal.remove()
      }, ['✓ Got it! Let’s Play']),
    ]),
  ]);
  document.body.append(modal);
}

let openRadarMatchmaking = null;

function openGame(g) {
  if (!isGameEnabled(g.slug)) {
    showChitPlayConfirm({ title: 'Game Temporarily Unavailable', text: gameDisabledReason(g.slug), icon: '🛠️', confirmText: 'OK', cancelText: 'Close' });
    return;
  }
  tap();
  const st = playStats();
  const best = bestOf(g.slug), plays = st.plays?.[g.slug] || 0, wins = st.wins?.[g.slug] || 0;
  const many = (g.max || 1) >= 2;
  const halfway = !!loadSaved(g.slug);
  document.body.classList.add('has-hub-page');
  const close = () => { document.body.classList.remove('has-hub-page'); page.classList.add('hub-page--out'); setTimeout(() => page.remove(), 180); removeEventListener('popstate', onBack); };
  const onBack = () => close();
  const go = async (mode, resume = false) => {
    if ((mode === 'online' || mode === 'nearby') && !navigator.onLine) {
      const ok = await showChitPlayConfirm({
        title: 'No Internet Connection',
        text: 'You are currently offline. Multiplayer online features require an active internet connection. Would you like to play vs Computer instead?',
        icon: '📡',
        confirmText: 'Play vs Computer',
        cancelText: 'Cancel'
      });
      if (ok) go('play');
      return;
    }
    if (mode === 'online' && openRadarMatchmaking) {
      close();
      openRadarMatchmaking(g.slug, { seats: opt.seats(g), fromGamesOnline: true });
      return;
    }
    document.body.classList.remove('has-hub-page');
    removeEventListener('popstate', onBack);
    play(g, mode, resume);
  };
  const stat = (big, small) => h('div', { class: 'hub-gstat' }, [h('strong', {}, [big]), h('small', {}, [small])]);
  const tagsBox = h('div', { class: 'hub-hero__tags' });
  const playSubEl = h('small', {}, ['vs computer']);
  let prevTagTexts = ['', '', ''];
  function updateHeroMeta(animate = false) {
    const meta = summaryFor(g);
    const nextTexts = [
      `${KIND_ICON[g.kind] || '🎮'} ${meta.kindText}`,
      `${meta.playersIcon} ${meta.playersText}`,
      `⏱ ${meta.minutesText}`,
    ];
    tagsBox.replaceChildren(...nextTexts.map((txt, idx) => h('span', {
      class: animate && prevTagTexts[idx] && prevTagTexts[idx] !== txt ? 'hub-hero__tag hub-hero__tag--pop' : 'hub-hero__tag',
    }, [txt])));
    prevTagTexts = nextTexts;
    const bots = Math.max(0, meta.seats - 1);
    playSubEl.textContent = bots === 0
      ? 'Solo run'
      : (meta.modeLabel && g.modes ? `${meta.modeLabel} · vs ${bots} bot${bots > 1 ? 's' : ''}` : `vs ${bots} bot${bots > 1 ? 's' : ''}`);
  }
  updateHeroMeta(false);
  const page = h('div', { class: 'hub-page', role: 'dialog', 'aria-modal': 'true', 'aria-label': g.name, style: `--accent:${g.accent}` }, [
    h('div', { class: 'hub-page__scroll' }, [
      h('header', { class: 'hub-hero' }, [
        h('button', { type: 'button', class: 'hub-back', 'aria-label': 'Back to all games', onclick: () => { tap(); history.back(); } }, ['‹']),
        h('span', { class: 'hub-hero__logo', 'aria-hidden': 'true', html: logoSvg(g, 150) }),
        h('h1', { class: 'hub-hero__name' }, [g.name]),
        tagsBox,
        h('p', { class: 'hub-hero__blurb' }, [g.blurb || '']),
      ]),
      h('div', { class: 'hub-gstats' }, [stat(best ? `🏅 ${num(best)}` : '—', 'Your best'), stat(num(plays), 'Played'), stat(num(wins), 'Won')]),
      g.slug === 'carrom' ? luckyCard(() => removeEventListener('popstate', onBack)) : null,
      settingsFor(g, () => updateHeroMeta(true)),
      many ? buildSmartMatchFilterBar({ compact: true }) : null,
      h('button', { type: 'button', class: 'hub-howto', onclick: () => openGameHowToModal(g) }, ['📖 How to play ', g.name, h('span', { 'aria-hidden': 'true' }, ['›'])]),
    ]),
    h('footer', { class: 'hub-dock' }, [
      halfway ? h('button', { type: 'button', class: 'hub-dock__resume', onclick: () => go('play', true) }, [
        h('span', { class: 'hub-dock__resume-ico', 'aria-hidden': 'true' }, ['⏯']),
        h('span', {}, [h('strong', {}, ['Carry on your game']), h('small', {}, ['Just as you left it'])]),
        h('span', { class: 'hub-dock__resume-go', 'aria-hidden': 'true' }, ['›']),
      ]) : null,
      h('div', { class: 'hub-dock__row' }, [
        h('button', { type: 'button', class: 'hub-dock__play', onclick: () => go('play') }, [
          h('span', { class: 'hub-dock__ico', 'aria-hidden': 'true' }, ['▶']),
          h('span', {}, [h('strong', {}, [halfway ? 'New game' : 'Play']), playSubEl]),
        ]),
        many ? h('button', { type: 'button', class: 'hub-dock__side hub-dock__side--online', 'aria-label': 'Play online', onclick: () => go('online') }, [h('span', { 'aria-hidden': 'true' }, ['🌐']), h('small', {}, ['Online'])]) : null,
        many ? h('button', { type: 'button', class: 'hub-dock__side hub-dock__side--friends', 'aria-label': 'Play with friends', onclick: () => go('nearby') }, [h('span', { 'aria-hidden': 'true' }, ['👫']), h('small', {}, ['Friends'])]) : null,
      ]),
    ]),
  ]);
  document.body.append(page);
  history.pushState({ hubGame: g.slug }, '');
  addEventListener('popstate', onBack, { once: true });
}

function card(g, cls = '') {
  const best = bestOf(g.slug);
  const saved = !cls && !!loadSaved(g.slug);
  const isHot = !cls && !saved && HOT_DEFAULT.slice(0, 6).includes(g.slug);
  const pill = saved ? '⏯' : (isHot ? '🔥' : '');
  return h('button', { type: 'button', class: `hub-card ${cls}`, style: `--accent:${g.accent}`, 'aria-label': g.name, onclick: () => openGame(g) }, [
    pill ? h('span', { class: `hub-card__pill${saved ? ' is-save' : ''}`, 'aria-hidden': 'true' }, [pill]) : null,
    h('span', { class: 'hub-card__icon-well', 'aria-hidden': 'true' }, [
      h('span', { class: 'hub-card__logo', html: logoSvg(g, 84) }),
    ]),
    h('strong', { class: 'hub-card__name' }, [g.name]),
    h('small', { class: `hub-card__sub${best ? ' is-best' : ''}` }, [best ? `🏅 ${num(best)}` : `${KIND_ICON[g.kind] || ''} ${g.kind}`]),
  ]);
}

function jumpRow(games) {
  if (!games.length) return null;
  return h('section', { class: 'hub-row hub-row--jump' }, [
    h('div', { class: 'hub-row__head' }, [h('h2', { class: 'hub-title' }, ['⏯️ Jump back in'])]),
    h('div', { class: 'hub-strip' }, games.map((g) => {
      const halfway = !!loadSaved(g.slug);
      return h('button', { type: 'button', class: `hub-card hub-card--jump${halfway ? ' hub-card--resume' : ''}`, style: `--accent:${g.accent}`, 'aria-label': `${halfway ? 'Carry on' : 'Play again'}: ${g.name}`, onclick: () => play(g, 'play', halfway) }, [
        h('span', { class: 'hub-card__badge' }, [halfway ? '⏯ Carry on' : '▶ Again']),
        h('span', { class: 'hub-card__logo', 'aria-hidden': 'true', html: logoSvg(g, 84) }),
        h('strong', { class: 'hub-card__name' }, [g.name]),
      ]);
    })),
  ]);
}

function feature(g, i) {
  const palettes = [
    ['#6d28d9', '#3b1d72'], ['#c2410c', '#7c2d12'], ['#0369a1', '#0c4a6e'],
    ['#be123c', '#881337'], ['#047857', '#064e3b'], ['#a16207', '#713f12'],
  ];
  const accent = g.accent;
  const shade = palettes[i % palettes.length][1];
  return h('article', { class: 'hub-feat', style: `--accent:${g.accent};--feat-accent:${accent};--feat-shade:${shade}` }, [
    h('div', { class: 'hub-feat__text' }, [
      h('div', { class: 'hub-feat__top' }, [
        h('span', { class: 'hub-feat__tag' }, [i === 0 ? '⭐ #1 Spotlight' : (i < 3 ? '🔥 Trending' : `${KIND_ICON[g.kind] || '🎮'} ${g.kind}`)]),
        h('span', { class: 'hub-feat__pill' }, [g.modes || g.slug === 'chess' ? '👥 Multi-mode' : '⚡ Instant']),
      ]),
      h('strong', { class: 'hub-feat__name' }, [g.name]),
      h('p', { class: 'hub-feat__blurb' }, [g.blurb || '']),
      h('div', { class: 'hub-feat__go' }, [
        h('button', { type: 'button', class: 'hub-feat__play', onclick: () => {
          if (g.modes || g.slug === 'chess') openModePickerModal(g, () => play(g));
          else play(g);
        } }, ['▶ Play']),
        h('button', { type: 'button', class: 'hub-feat__more', onclick: () => openGame(g) }, ['Details']),
      ]),
    ]),
    h('span', { class: 'hub-feat__logo', 'aria-hidden': 'true', html: logoSvg(g, 128) }),
  ]);
}

const featuredRows = (games) => {
  const rowGames = games;
  const row = h('div', {
    class: 'hub-feats__row hub-feats__row--left',
    'data-direction': 'left',
  }, rowGames.map((g, col) => feature(g, col)));
  return h('div', { class: 'hub-feats' }, [row]);
};

function animateFeaturedRows(box) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const states = new Map();
  [...box.children].forEach(row => {
    const state = { row, pausedUntil: 0, interacting: false, direction: 1, last: performance.now() };
    states.set(row, state);
    const begin = () => { state.interacting = true; state.last = performance.now(); };
    const resume = () => { state.interacting = false; state.pausedUntil = performance.now() + 3000; state.last = performance.now(); };
    row.addEventListener('pointerdown', begin, { passive: true });
    row.addEventListener('pointerup', resume, { passive: true });
    row.addEventListener('pointercancel', resume, { passive: true });
    row.addEventListener('wheel', resume, { passive: true });
    row.scrollLeft = 0;
  });
  const tick = (now) => {
    if (!box.isConnected) return;
    states.forEach(state => {
      const row = state.row;
      const max = Math.max(0, row.scrollWidth - row.clientWidth);
      if (!max || state.interacting || now < state.pausedUntil) { state.last = now; return; }
      const speed = 0.045;
      row.scrollLeft += state.direction * Math.max(0, now - state.last) * speed;
      if (row.scrollLeft >= max - 1) row.scrollLeft = 0;
      else if (row.scrollLeft <= 0 && state.direction < 0) row.scrollLeft = max;
      state.last = now;
    });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function row(title, games, more) {
  if (!games.length) return null;
  return h('section', { class: 'hub-row' }, [
    h('div', { class: 'hub-row__head' }, [
      h('div', { class: 'hub-row__title-wrap' }, [
        h('h2', { class: 'hub-title' }, [title]),
        h('span', { class: 'hub-row__count' }, [String(games.length)]),
      ]),
      more ? h('button', { type: 'button', class: 'hub-row__more', onclick: more }, ['See all ›']) : null,
    ]),
    h('div', { class: 'hub-strip' }, games.map(g => card(g))),
  ]);
}

const MISSION_TEXT = {
  winLudo: 'Win 1 Ludo match', playCarrom: 'Play 1 Carrom game',
  playChess: 'Play 1 Chess game', winCallBreak: 'Win 1 Call Break match',
  win1: 'Win a game', win2: 'Win 2 games', play2: 'Play 2 games', play3: 'Play 3 games',
  online1: 'Play a game online', emoji3: 'Send 3 emojis in a game',
  challenge1: 'Challenge a friend to a 1v1 match', gift1: 'Send a gift to a player',
};
function hoursLeft(ms) { const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000); return h ? `${h}h ${m}m` : `${m}m`; }

function claimToday(after) {
  const got = profile.claimLogin();
  if (!got) return;
  tap();
  try { audioManager.play('victory'); navigator.vibrate?.([30, 40, 60]); } catch { /* fine */ }
  import('./confetti.js?v=20261124-0040').then(m => m.confetti({ pieces: 140, ms: 2400 })).catch(() => {});
  after?.(got);
}

function cpfGemSvg(size = 44) {
  const id = `cg${Math.random().toString(36).slice(2, 7)}`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="${id}a" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef08a"/>
        <stop offset="45%" stop-color="#f59e0b"/>
        <stop offset="100%" stop-color="#b45309"/>
      </linearGradient>
      <linearGradient id="${id}b" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#38bdf8"/>
        <stop offset="48%" stop-color="#6366f1"/>
        <stop offset="100%" stop-color="#c026d3"/>
      </linearGradient>
      <linearGradient id="${id}c" x1="16" y1="10" x2="48" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff" stop-opacity=".68"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <polygon points="32,2.5 56.5,16.5 56.5,47.5 32,61.5 7.5,47.5 7.5,16.5" fill="url(#${id}a)"/>
    <polygon points="32,6 53,18.5 53,45.5 32,58 11,45.5 11,18.5" fill="url(#${id}b)"/>
    <polygon points="32,6 53,18.5 32,27 11,18.5" fill="url(#${id}c)"/>
    <polygon points="32,58 53,45.5 43,39 32,48 21,39 11,45.5" fill="#1e1b4b" opacity=".38"/>
    <polygon points="32,12 47.5,21.5 47.5,42.5 32,52 16.5,42.5 16.5,21.5" fill="#0f172a" fill-opacity=".46" stroke="#fde68a" stroke-opacity=".75" stroke-width="1.4"/>
    <text x="32" y="36.5" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="13.5" letter-spacing=".8">CPF</text>
    <path d="M51 9l1.4 3.4 3.4 1.4-3.4 1.4L51 18.6l-1.4-3.4-3.4-1.4 3.4-1.4z" fill="#fef08a"/>
  </svg>`;
}

function cpCoinSvg(size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs><radialGradient id="cp${size}" cx="35%" cy="28%" r="70%"><stop offset="0%" stop-color="#fff6b7"/><stop offset="46%" stop-color="#facc15"/><stop offset="100%" stop-color="#b45309"/></radialGradient></defs>
    <circle cx="20" cy="20" r="18" fill="url(#cp${size})" stroke="#fef3c7" stroke-width="2"/>
    <circle cx="20" cy="20" r="12.5" fill="none" stroke="#92400e" stroke-width="2"/>
    <text x="20" y="24.5" text-anchor="middle" fill="#713f12" font-family="system-ui,sans-serif" font-weight="900" font-size="11">CP</text>
    <path d="M10 8.5c5-4.2 13-4.8 19 0" fill="none" stroke="#fff8d6" stroke-width="2" stroke-linecap="round" opacity=".72"/>
  </svg>`;
}

function cpfLeaderboardSvg(size = 24) {
  const id = `lb${Math.random().toString(36).slice(2, 7)}`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="${id}g" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef08a"/>
        <stop offset="50%" stop-color="#f59e0b"/>
        <stop offset="100%" stop-color="#b45309"/>
      </linearGradient>
      <linearGradient id="${id}c" x1="22" y1="14" x2="42" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#38bdf8"/>
        <stop offset="100%" stop-color="#8b5cf6"/>
      </linearGradient>
    </defs>
    <path d="M18 14H10a6 6 0 0 0 0 12c0 6 4 10 10 11" stroke="url(#${id}g)" stroke-width="4" stroke-linecap="round"/>
    <path d="M46 14h8a6 6 0 0 1 0 12c0 6-4 10-10 11" stroke="url(#${id}g)" stroke-width="4" stroke-linecap="round"/>
    <path d="M18 10h28v18a14 14 0 0 1-28 0V10z" fill="url(#${id}g)" stroke="#fef9c3" stroke-width="1.6"/>
    <polygon points="32,14 40,19 40,29 32,34 24,29 24,19" fill="url(#${id}c)" stroke="#fef08a" stroke-width="1.5"/>
    <text x="32" y="26.5" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-weight="900" font-size="7.2">CPF</text>
    <rect x="28" y="40" width="8" height="9" rx="2" fill="url(#${id}g)"/>
    <rect x="19" y="48" width="26" height="7" rx="3.5" fill="url(#${id}g)" stroke="#fef9c3" stroke-width="1.2"/>
    <path d="M51 6l1.3 3 3 1.3-3 1.3-1.3 3-1.3-3-3-1.3 3-1.3z" fill="#fef08a"/>
  </svg>`;
}

function notifyBellSvg(size = 21) {
  const id = `nb${Math.random().toString(36).slice(2, 7)}`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="5" y1="4" x2="19" y2="19" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#f59e0b"/></linearGradient></defs>
    <path d="M12 2.8a1.4 1.4 0 0 0-1.4 1.4v.6A6.2 6.2 0 0 0 5.8 11v4.2L4.1 17a1 1 0 0 0 .73 1.68h14.34a1 1 0 0 0 .73-1.68l-1.7-1.8V11a6.2 6.2 0 0 0-4.8-6.2v-.6A1.4 1.4 0 0 0 12 2.8z" fill="url(#${id})" stroke="#fef08a" stroke-width="1.3"/>
    <path d="M9.6 19.6a2.6 2.6 0 0 0 4.8 0" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`;
}

function getLocalCpfVault() {
  try { return JSON.parse(localStorage.getItem('chitplay.cpf.vault') || 'null') || { balance: 0, lastMineMs: 0, lastSlotKey: '', dailyDate: '', dailyCount: 0, dailySlots: [], invitedBy: null, totalMined: 0, totalInviteCpf: 0 }; }
  catch { return { balance: 0, lastMineMs: 0, lastSlotKey: '', dailyDate: '', dailyCount: 0, dailySlots: [], invitedBy: null, totalMined: 0, totalInviteCpf: 0 }; }
}
function saveLocalCpfVault(v) {
  try {
    localStorage.setItem('chitplay.cpf.vault', JSON.stringify(v));
    if (Number(v?.totalInfluenceCpf || 0) >= 100) localStorage.setItem('chitplay.my.cpfBadge', '1');
    window.dispatchEvent(new CustomEvent('chitplay:cpf-changed', { detail: v }));
  } catch {}
}

const LOCAL_CPF_ACTIVITY_KEY = 'chitplay.cpf.localActivity.v1';
function getLocalCpfActivity() {
  try {
    const arr = JSON.parse(localStorage.getItem(LOCAL_CPF_ACTIVITY_KEY) || '[]');
    return Array.isArray(arr) ? arr.slice(0, 10) : [];
  } catch {
    return [];
  }
}
function recordLocalCpfActivity({ kind = 'credit', amount = 0, title = 'CPF Activity', sub = '' } = {}) {
  try {
    const prev = getLocalCpfActivity();
    const item = {
      kind,
      amount: Math.max(0, Number(amount || 0)),
      title: String(title || 'CPF Activity'),
      sub: sub || new Date().toLocaleString(),
      at: Date.now(),
    };
    const next = [item, ...prev].slice(0, 10);
    localStorage.setItem(LOCAL_CPF_ACTIVITY_KEY, JSON.stringify(next));
  } catch {}
  try {
    const amtText = amount > 0 ? `${kind === 'spend' ? '−' : '+'}${amount} CPF` : 'Free';
    pushNotificationItem({
      type: 'cpf',
      title: `${title} (${amtText})`,
      body: sub || new Date().toLocaleString(),
      unread: false,
    });
  } catch {}
}

async function creditCpfReward(amount, reason) {
  const fb = await import('./firebase.js?v=20261124-0040');
  const user = fb.currentUser?.() || await fb.ready?.().catch(() => null);
  if (!user) return { ok: false, reason: 'not-signed-in' };
  const a = account();
  const res = await fb.creditRewardCpf?.(user.uid, amount, reason, {
    cpid: a?.id || '',
    name: profile.name || 'Player',
    photo: profile.photo || localStorage.getItem('chitplay.photo') || '',
  });
  if (res?.vault) saveLocalCpfVault(res.vault);
  if (res?.ok) {
    recordLocalCpfActivity({ kind: 'credit', amount, title: reason || '🎁 CPF Bonus Credit' });
  }
  return res;
}

function showRewardCelebration(amount, type, title = 'Congratulations!') {
  const node = h('div', {
    class: 'hub-reward-celebration',
    role: 'status',
    style: 'position:fixed; inset:0; z-index:10000; display:grid; place-items:center; padding:20px; pointer-events:none; background:rgba(8,4,20,.22);',
  }, [
    h('div', {
      style: 'display:flex; flex-direction:column; align-items:center; gap:8px; width:min(330px,90vw); padding:22px 18px; border-radius:24px; border:1.5px solid rgba(253,224,71,.72); background:linear-gradient(145deg,rgba(25,14,51,.98),rgba(64,24,93,.98)); box-shadow:0 18px 50px rgba(0,0,0,.65),0 0 36px rgba(56,189,248,.28); color:#fff; text-align:center;'
    }, [
      h('span', { html: type === 'CPF' ? cpfGemSvg(46) : cpCoinSvg(46), style: 'display:inline-flex; filter:drop-shadow(0 0 14px rgba(253,224,71,.65));' }),
      h('strong', { style: 'font:900 24px system-ui,sans-serif; color:#fde68a;' }, [title]),
      h('b', { style: 'font:900 18px system-ui,sans-serif; color:#7dd3fc;' }, [`+${amount} ${type} credited!`]),
      h('small', { style: 'color:#e0f2fe; font:700 12.5px system-ui,sans-serif;' }, [type === 'CPF' ? 'Your bonus was added to the CPF Vault.' : 'Your CP balance has been updated.']),
    ])
  ]);
  document.body.append(node);
  setTimeout(() => node.remove(), 2800);
}

const SMART_FILTER_KEY = 'chitplay.arena.match_filter';
function getSmartMatchFilter() {
  try {
    const v = String(localStorage.getItem(SMART_FILTER_KEY) || 'any');
    if (['any', 'same_country', 'female', 'male'].includes(v)) {
      if ((v === 'female' || v === 'male') && !canChat(account())) return 'any';
      return v;
    }
  } catch {}
  return 'any';
}
function setSmartMatchFilter(val) {
  const clean = ['any', 'same_country', 'female', 'male'].includes(val) ? val : 'any';
  try { localStorage.setItem(SMART_FILTER_KEY, clean); } catch {}
  try { window.dispatchEvent(new CustomEvent('chitplay:smart-filter-changed', { detail: clean })); } catch {}
  return clean;
}
function smartFilterLabel(flt) {
  if (flt === 'female') return '♀️ Female';
  if (flt === 'male') return '♂️ Male';
  if (flt === 'same_country') return '🌍 Same Country';
  if (flt === 'combo_female') return '🌍+♀️ Country + Female';
  if (flt === 'combo_male') return '🌍+♂️ Country + Male';
  return '🎲 Any Player';
}
function smartFilterCost(flt) {
  if (flt === 'same_country') return FILTER_PRICES.country;
  if (flt === 'female') return FILTER_PRICES.female;
  if (flt === 'male') return FILTER_PRICES.male;
  if (flt === 'combo_female' || flt === 'combo_male') return FILTER_PRICES.combo;
  return 0;
}
function filterMatchesOpponent(flt, myCountry, oppData) {
  if (!flt || flt === 'any') return true;
  const isF = String(oppData?.gender || 'm').toLowerCase() === 'f';
  const isM = String(oppData?.gender || 'm').toLowerCase() === 'm';
  const sameC = String(oppData?.country || '').toUpperCase() === String(myCountry || '').toUpperCase();
  if (flt === 'female') return isF;
  if (flt === 'male') return isM;
  if (flt === 'same_country') return sameC;
  if (flt === 'combo_female') return sameC && isF;
  if (flt === 'combo_male') return sameC && isM;
  return true;
}

function isGemsOnlyFilter(flt) {
  return flt === 'female' || flt === 'male' || flt === 'combo_female' || flt === 'combo_male';
}

function buildSmartMatchFilterBar({ compact = false } = {}) {
  const isAdult = canChat(account());
  const opts = isAdult
    ? [
        { id: 'any', label: '🎲 Any', cost: 'FREE', free: true },
        { id: 'same_country', label: '🌍 Country', cost: '2 CPF / Gems', free: false },
        { id: 'female', label: '♀️ Girls', cost: '💎 4 Gems · VIP', free: false, gemsOnly: true },
        { id: 'male', label: '♂️ Boys', cost: '💎 4 Gems · VIP', free: false, gemsOnly: true },
        { id: 'combo_female', label: '🌍+♀️ VIP', cost: '💎 5 Gems · Priority', free: false, gemsOnly: true },
        { id: 'combo_male', label: '🌍+♂️ VIP', cost: '💎 5 Gems · Priority', free: false, gemsOnly: true },
      ]
    : [
        { id: 'any', label: '🎲 Any', cost: 'FREE', free: true },
        { id: 'same_country', label: '🌍 Country', cost: '2 CPF / Gems', free: false },
      ];

  const balBtn = h('button', {
    type: 'button',
    class: 'cp-smf-bal',
    title: 'Buy ChitGems & View CPF',
    onclick: () => {
      tap();
      openChitGemsStoreModal(h);
    }
  });
  const pillsRow = h('div', { class: `cp-smf-pills${isAdult ? '' : ' cp-smf-pills--2'}` });
  const noteEl = h('small', { class: 'cp-smf-note' });

  const paint = () => {
    const cur = getSmartMatchFilter();
    const cpfBal = Math.max(0, Number(getLocalCpfVault().balance || 0));
    const gemsBal = getGemsBalance();
    const usedToday = getDailyCpfFilterUsed();
    balBtn.replaceChildren(
      h('span', { html: chitGemSvg(13), style: 'display:inline-flex;' }),
      `${gemsBal} · `,
      h('span', { html: cpfGemSvg(13), style: 'display:inline-flex;' }),
      `${cpfBal}`
    );
    pillsRow.replaceChildren(...opts.map(o => h('button', {
      type: 'button',
      class: `cp-smf-pill${o.free ? ' is-free' : ''}${o.gemsOnly ? ' is-gems-only' : ''}${cur === o.id ? ' is-on' : ''}`,
      'aria-pressed': String(cur === o.id),
      onclick: () => {
        tap();
        const cost = smartFilterCost(o.id);
        if (cost > 0) {
          const gemsOnly = isGemsOnlyFilter(o.id);
          const gemsOk = gemsBal >= cost;
          const cpfOk = !gemsOnly && canUseCpfFilterToday() && cpfBal >= cost;
          if (gemsOnly && !gemsOk) {
            openChitGemsStoreModal(h, {
              reasonText: `💎 VIP Gender Filter (${smartFilterLabel(o.id)}) requires ${cost} ChitGems! Buy ChitGems for Priority Matching with Girls/Boys + 30–90 Days Ad-Free Games.`,
              onUpdated: () => paint(),
            });
            return;
          }
          if (!gemsOnly && !cpfOk && !gemsOk) {
            openChitGemsStoreModal(h, {
              reasonText: !canUseCpfFilterToday()
                ? `Daily 4/4 CPF Country filter limit reached! Buy ChitGems for unlimited Country & VIP Gender filters.`
                : `Need ${cost} ChitGems (or ${cost} CPF) for ${smartFilterLabel(o.id)}.`,
              onUpdated: () => paint(),
            });
            return;
          }
        }
        setSmartMatchFilter(o.id);
      }
    }, [
      h('strong', {}, [o.label]),
      h('small', {}, [o.cost]),
    ])));
    if (cur === 'any') {
      noteEl.className = 'cp-smf-note';
      noteEl.textContent = `🎲 Free random 1v1 · 💎 Gender Filters = Priority VIP Match · CPF Country: ${usedToday}/${DAILY_CPF_FILTER_LIMIT} today`;
    } else if (isGemsOnlyFilter(cur)) {
      noteEl.className = 'cp-smf-note is-safe';
      noteEl.textContent = `💎 VIP Priority ${smartFilterLabel(cur)} · ${smartFilterCost(cur)} ChitGems (0 cut if no match!)`;
    } else {
      noteEl.className = 'cp-smf-note is-safe';
      noteEl.textContent = `🎯 ${smartFilterLabel(cur)} · ${smartFilterCost(cur)} CPF or Gems (CPF today: ${usedToday}/${DAILY_CPF_FILTER_LIMIT})`;
    }
  };

  paint();
  const box = h('div', { class: `cp-smf-box${compact ? ' cp-smf-box--compact' : ''}` }, [
    h('div', { class: 'cp-smf-head' }, [
      h('span', { class: 'cp-smf-title' }, ['🎯 Smart Match Filter']),
      balBtn,
    ]),
    pillsRow,
    noteEl,
  ]);

  const onSync = () => {
    if (!document.body.contains(box)) {
      window.removeEventListener('chitplay:smart-filter-changed', onSync);
      window.removeEventListener('chitplay:cpf-changed', onSync);
      window.removeEventListener('chitplay:gems-changed', onSync);
      return;
    }
    paint();
  };
  window.addEventListener('chitplay:smart-filter-changed', onSync);
  window.addEventListener('chitplay:cpf-changed', onSync);
  window.addEventListener('chitplay:gems-changed', onSync);
  return box;
}

function getClientSlotInfo() {
  const COOLDOWN = 4 * 60 * 60 * 1000;
  const now = Date.now();
  const localMs = now - new Date().getTimezoneOffset() * 60000;
  const dayMs = ((localMs % 86400000) + 86400000) % 86400000;
  const slot = Math.floor(dayMs / COOLDOWN);
  const slotEndsInMs = COOLDOWN - (dayMs % COOLDOWN);
  const dayStr = new Date(localMs).toISOString().slice(0, 10);
  return { dayStr, slot, slotKey: `${dayStr}_s${slot}`, slotEndsInMs };
}

function playCpfReadyChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [587.33, 880, 1174.66, 1567.98].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.09);
      gain.gain.setValueAtTime(0.14, ctx.currentTime + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.09 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.09);
      osc.stop(ctx.currentTime + i * 0.09 + 0.36);
    });
  } catch {}
}

let _cpfRemTimer = null;
async function scheduleCpfReminder(delayMs) {
  if (_cpfRemTimer) { clearTimeout(_cpfRemTimer); _cpfRemTimer = null; }
  const prefs = getNotifyPrefs();
  if (!prefs.cpfMiningOn || !Number.isFinite(delayMs) || delayMs <= 0) return;
  _cpfRemTimer = setTimeout(() => {
    notifyCpfMiningReady();
    scheduleCpfReminder(4 * 60 * 60 * 1000);
  }, delayMs);
  await scheduleNativeCpfReminder(Date.now() + delayMs, 4 * 60 * 60 * 1000);
}

export async function syncGuestWithGoogle(onStatus) {
  const setStatus = (msg) => { if (onStatus) onStatus(msg); };
  setStatus('Connecting with Google…');
  const fb = await import('./firebase.js?v=20261124-0040');
  await fb.ready().catch(() => {});
  const { user, nativeUser, linked } = await fb.googleSignIn();
  const syncedEmail = user.email || nativeUser?.email || user.providerData?.[0]?.email || null;
  const cur = account() || {};
  if (cur.provider === 'google' && cur.email && syncedEmail && cur.email.toLowerCase() !== syncedEmail.toLowerCase()) {
    setStatus(`⚠️ Already synced with ${cur.email}. Synced email cannot be changed.`);
    return { ok: false };
  }
  const lockRes = await fb.claimEmailLock?.(syncedEmail, user.uid, cur.id || '');
  if (lockRes && !lockRes.ok) {
    setStatus(`⚠️ ${syncedEmail} is already linked to ID ${lockRes.lockedCpid}. One email = one CPID.`);
    await showChitPlayConfirm({
      title: 'Email Already Linked',
      text: `${syncedEmail} is already permanently synced with ChitPlay ID ${lockRes.lockedCpid}. You cannot link the same email to another ID.`,
      icon: '🔒',
      confirmText: 'OK',
    });
    return { ok: false };
  }
  const photo = localStorage.getItem('chitplay.photo') || '';
  if (linked || !(await fb.loadProfile(user.uid))?.cpid) {
    const id = await fb.registerProfile({
      cpid: cur.id || newId(),
      name: cur.name || user.displayName || 'Player',
      gender: cur.gender || 'm',
      country: cur.country || 'IN',
      age: cur.age || 18,
      isGuest: false,
    }, newId);
    updateAccount({ id, uid: user.uid, provider: 'google', email: syncedEmail, synced: true });
    const gifts = JSON.parse(localStorage.getItem('chitplay.gifts.received.me') || '{}');
    await fb.saveCloudAccountState?.(user.uid, {
      email: syncedEmail, cpid: id, name: cur.name || user.displayName || 'Player',
      age: cur.age || 18, dob: cur.dob || null, dobEditMonth: cur.dobEditMonth || '', dobEditCount: cur.dobEditCount || 0,
      gender: cur.gender || 'm', country: cur.country || 'IN',
      level: profile.level || 1, giftShowcase: gifts, photo, setActiveSession: true
    });
  } else {
    const p = await fb.loadProfile(user.uid);
    const cloud = await fb.loadCloudAccountState?.(user.uid);
    updateAccount({
      id: p.cpid, name: p.name, country: p.country, gender: p.gender,
      age: cloud?.age || p.age || 18, dob: cloud?.dob || null,
      dobEditMonth: cloud?.dobEditMonth || '', dobEditCount: cloud?.dobEditCount || 0,
      uid: user.uid, provider: 'google', email: syncedEmail, synced: true
    });
    if (cloud?.giftShowcase) localStorage.setItem('chitplay.gifts.received.me', JSON.stringify(cloud.giftShowcase));
    if (cloud?.photo) localStorage.setItem('chitplay.photo', cloud.photo);
    await fb.saveCloudAccountState?.(user.uid, {
      email: syncedEmail, cpid: p.cpid, name: p.name, age: cloud?.age || p.age || 18,
      dob: cloud?.dob || null, dobEditMonth: cloud?.dobEditMonth || '', dobEditCount: cloud?.dobEditCount || 0,
      gender: p.gender, country: p.country,
      level: profile.level || 1, giftShowcase: JSON.parse(localStorage.getItem('chitplay.gifts.received.me') || '{}'),
      photo: localStorage.getItem('chitplay.photo') || '', setActiveSession: true
    });
  }
  setStatus(`✓ Profile permanently synced with ${syncedEmail || 'Google'}!`);
  setTimeout(() => location.reload(), 700);
  return { ok: true, email: syncedEmail };
}

export async function requireGoogleSyncFor(reasonText) {
  const a = account();
  if (a?.provider === 'google') return true;
  const goSync = await showChitPlayConfirm({
    title: 'Sync with Google Required',
    text: reasonText || 'Guest accounts must sync with Gmail/Google to unlock this feature.',
    icon: '🔒',
    confirmText: 'Sync with Google',
  });
  if (!goSync) return false;
  try {
    const res = await syncGuestWithGoogle(() => {});
    return !!res?.ok;
  } catch {
    return false;
  }
}

export async function openFollowListModal(targetUid, kind = 'followers', title = 'Followers') {
  tap();
  const listBox = h('div', { class: 'hub-fr__list', style: 'margin-top:8px;' }, [
    h('p', { class: 'hub-sheet__note', style: 'text-align:center;' }, ['Loading 10 recent profiles…']),
  ]);
  const moreBtn = h('button', { type: 'button', class: 'hub-more', style: 'margin-top:10px; display:none;' }, ['Load 10 more']);
  const box = h('div', { class: 'hub-sheet__box', style: 'max-height:82vh; overflow-y:auto;' }, [
    h('div', { class: 'hub-sheet__head' }, [
      h('div', { class: 'hub-sheet__who' }, [
        h('strong', { class: 'hub-league__title' }, [title]),
        h('small', { class: 'hub-sheet__note' }, ['10 profiles per scroll · Tap ID to view profile']),
      ]),
      h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
    ]),
    listBox,
    moreBtn,
  ]);
  const modal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', style: 'z-index:165;' }, [box]);
  document.body.append(modal);

  let cursor = null;
  let hasMore = false;
  let loading = false;
  let allItems = [];

  async function loadNext() {
    if (loading || (cursor && !hasMore)) return;
    loading = true;
    moreBtn.disabled = true;
    moreBtn.textContent = 'Loading…';
    try {
      const fb = await import('./firebase.js?v=20261124-0040');
      const res = await fb.fetchFollowPage?.(targetUid, kind, cursor);
      const items = res?.items || [];
      cursor = res?.cursor || null;
      hasMore = !!res?.hasMore;
      allItems = allItems.concat(items);
      if (!allItems.length) {
        listBox.replaceChildren(h('p', { class: 'hub-sheet__note', style: 'text-align:center; padding:12px;' }, [`No ${kind} yet.`]));
      } else {
        const rowEls = allItems.map(it => {
          const cName = (it.cpid && localStorage.getItem(`chitplay.name.cache.${it.cpid}`)) || (it.uid && localStorage.getItem(`chitplay.name.cache.${it.uid}`)) || it.name || it.cpid || 'Player';
          const itemPhoto = (it.cpid && localStorage.getItem(`chitplay.avatar.cache.${it.cpid}`)) || (it.uid && localStorage.getItem(`chitplay.avatar.cache.${it.uid}`)) || it.photo || '';
          const avBox = h('div', { class: 'hub-fr-avatar' }, [
            itemPhoto ? h('img', { src: itemPhoto, alt: '' }) : h('span', {}, [(cName || '?')[0].toUpperCase()])
          ]);
          const nameEl = h('strong', {}, [cName]);
          const rowBtn = h('button', {
            type: 'button',
            class: 'hub-fr-item',
            style: 'width:100%; text-align:left; cursor:pointer;',
            onclick: async () => {
              modal.remove();
              try {
                const fb2 = await import('./firebase.js?v=20261124-0040');
                const full = (it.uid ? await fb2.userById?.(it.uid).catch(() => null) : null) || it;
                openUserProfileModal({ ...full, uid: it.uid || full.uid, cpid: it.cpid || full.cpid, name: full.name || cName, photo: full.photo !== undefined ? full.photo : itemPhoto });
              } catch {
                openUserProfileModal({ ...it, name: cName, photo: itemPhoto });
              }
            }
          }, [
            h('div', { class: 'hub-fr-avatar-wrap' }, [avBox]),
            h('div', { class: 'hub-fr__who', style: 'flex:1; min-width:0;' }, [
              nameEl,
              h('small', { style: 'color:#ffd27a; font:800 11.5px monospace;' }, [it.cpid || it.uid || '']),
            ]),
            h('span', { style: 'font:800 11px system-ui; color:#7dd3fc;' }, ['View ›']),
          ]);
          return { it, avBox, nameEl, rowBtn };
        });
        listBox.replaceChildren(...rowEls.map(x => x.rowBtn));
        // Fetch latest name & photo from Firebase for these items so Followers/Following stay fresh
        Promise.all(items.map(async (it) => {
          if (!it.uid) return;
          const fresh = await fb.userById?.(it.uid).catch(() => null);
          if (!fresh || !document.body.contains(listBox)) return;
          const match = rowEls.find(x => x.it.uid === it.uid);
          if (!match) return;
          const fn = fresh.name || it.name || 'Player';
          const fp = fresh.photo !== undefined ? fresh.photo : (it.photo || '');
          match.nameEl.textContent = fn;
          if (fp) match.avBox.replaceChildren(h('img', { src: fp, alt: '' }));
          else match.avBox.replaceChildren(h('span', {}, [(fn || '?')[0].toUpperCase()]));
          try {
            if (it.cpid || fresh.cpid) {
              const cid = it.cpid || fresh.cpid;
              localStorage.setItem(`chitplay.name.cache.${cid}`, fn);
              if (fp) localStorage.setItem(`chitplay.avatar.cache.${cid}`, fp);
            }
            localStorage.setItem(`chitplay.name.cache.${it.uid}`, fn);
            if (fp) localStorage.setItem(`chitplay.avatar.cache.${it.uid}`, fp);
          } catch {}
        })).catch(() => {});
      }
      moreBtn.style.display = hasMore ? 'block' : 'none';
      moreBtn.disabled = false;
      moreBtn.textContent = 'Load 10 more';
    } catch {
      moreBtn.disabled = false;
      moreBtn.textContent = 'Retry';
    } finally {
      loading = false;
    }
  }

  moreBtn.addEventListener('click', loadNext);
  box.addEventListener('scroll', () => {
    if (hasMore && !loading && box.scrollTop + box.clientHeight >= box.scrollHeight - 60) loadNext();
  });
  loadNext();
}

function openLeaderboardModal() {
  tap();
  let mode = 'weekly';
  const noteEl = h('small', { style: 'display:block; margin-top:8px; text-align:center; color:#bae6fd; font:700 11.5px system-ui,sans-serif;' }, ['Loading Top 10…']);
  const listEl = h('div', { class: 'hub-lb-list' });
  const wTab = h('button', { type: 'button', class: 'hub-lb-tab on' }, ['📅 Weekly (Mon)']);
  const mTab = h('button', { type: 'button', class: 'hub-lb-tab' }, ['🗓️ Monthly (1st)']);

  const modal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'CPF Leaderboard', style: 'z-index:165;' }, [
    h('div', { class: 'hub-sheet__box hub-cpf-modal', style: 'max-height:86vh; overflow-y:auto;' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', { style: 'display:flex; align-items:center; gap:10px;' }, [
          h('span', { class: 'hub-cpf-gem', html: cpfLeaderboardSvg(36) }),
          h('div', {}, [
            h('strong', { class: 'hub-league__title' }, ['CPF Leaderboard']),
            h('small', { class: 'hub-sheet__note', style: 'display:block;' }, ['Top 10 CPF Coin Earners']),
          ]),
        ]),
        h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
      ]),
      h('div', { class: 'hub-lb-tabs' }, [wTab, mTab]),
      noteEl,
      listEl,
    ]),
  ]);
  document.body.append(modal);

  async function loadTab(nextMode) {
    mode = nextMode;
    wTab.classList.toggle('on', mode === 'weekly');
    mTab.classList.toggle('on', mode === 'monthly');
    listEl.replaceChildren();
    noteEl.textContent = 'Checking leaderboard…';

    try {
      const fb = await import('./firebase.js?v=20261124-0040');
      const keys = fb.getCpfPeriodKeys ? fb.getCpfPeriodKeys(Date.now()) : { curWeekKey: '', curMonthKey: '' };
      const cacheKey = mode === 'weekly'
        ? `chitplay.lb.weekly.${keys.curWeekKey}`
        : `chitplay.lb.monthly.${keys.curMonthKey}`;

      let data = null;
      try {
        const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
        if (cached && Array.isArray(cached.rows)) data = cached;
      } catch {}

      if (!data) {
        data = await fb.fetchCpfLeaderboard(mode);
        try { localStorage.setItem(cacheKey, JSON.stringify({ ...data, savedAt: Date.now() })); } catch {}
      }

      const realRows = (data?.rows || []).slice(0, 10);
      const needBots = Math.max(0, 10 - realRows.length);
      const botScores = mode === 'weekly' ? [18, 15, 12, 10, 8, 7, 5, 4, 3, 2] : [72, 61, 54, 48, 41, 35, 29, 24, 18, 12];
      const botRows = needBots > 0 ? AI_BOTS.slice(0, needBots).map((b, i) => ({
        uid: b.uid,
        cpid: b.cpid,
        name: b.name,
        photo: b.photo || '',
        country: b.country || 'IN',
        gender: b.gender || 'f',
        lv: b.lv || 6,
        cpf: botScores[i] || 1,
        isBot: true,
      })) : [];
      const rows = [...realRows, ...botRows]
        .sort((a, b) => (Number(b.cpf) || 0) - (Number(a.cpf) || 0))
        .slice(0, 10);

      if (mode === 'weekly') {
        noteEl.textContent = data?.isLiveFallback
          ? `This Week Live (${data.periodKey}) · Updates every Monday (cached locally)`
          : `Last Week Winners (${data.periodKey}) · Updates every Monday`;
      } else {
        noteEl.textContent = data?.isLiveFallback
          ? `This Month Live (${data.periodKey}) · Updates 1st of month (cached locally)`
          : `Last Month Winners (${data.periodKey}) · Updates 1st of month`;
      }

      if (!rows.length) {
        listEl.replaceChildren(h('p', { class: 'hub-sheet__note', style: 'text-align:center; padding:18px 8px;' }, ['No CPF earners recorded yet for this period. Collect CPF to claim #1!']));
        return;
      }

      const myUid = fb.currentUser()?.uid || account()?.uid || '';
      const myAcct = account();
      const myInfo = { cpid: myAcct?.id || '', name: profile.name || 'Player', photo: profile.photo || '' };

      listEl.replaceChildren(...rows.map((r, idx) => {
        const rank = idx + 1;
        const rankText = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
        const rankCls = rank <= 3 ? `hub-lb-rank hub-lb-rank--${rank}` : 'hub-lb-rank';
        const avatarUrl = r.photo || localStorage.getItem(`chitplay.avatar.cache.${r.cpid}`) || localStorage.getItem(`chitplay.avatar.cache.${r.uid}`) || '';
        const isMe = !!(myUid && r.uid === myUid);
        const isBotRow = !!r.isBot;

        const avNode = h('div', { class: 'hub-lb-avatar' }, [
          avatarUrl ? h('img', { src: avatarUrl, alt: r.name || 'Player' }) : '👤'
        ]);
        const userBtn = h('button', {
          type: 'button',
          class: 'hub-lb-user',
          onclick: async () => {
            if (isBotRow) {
              openUserProfileModal({ ...r, photo: avatarUrl, isBot: true });
              return;
            }
            try {
              const full = (r.uid ? await fb.userById?.(r.uid).catch(() => null) : null) || r;
              openUserProfileModal({ ...full, uid: r.uid || full.uid, cpid: r.cpid || full.cpid, name: full.name || r.name || 'Player', photo: avatarUrl || full.photo || '' });
            } catch {
              openUserProfileModal({ ...r, photo: avatarUrl });
            }
          }
        }, [
          avNode,
          h('div', { class: 'hub-lb-info' }, [
            h('strong', {}, [`${r.name || 'Player'}${isMe ? ' (You)' : ''}`]),
            h('small', {}, [isBotRow ? `🤖 AI Companion · ${r.cpid || ''}` : (r.cpid || 'ChitPlay Player')]),
          ]),
        ]);

        let followBtn = null;
        if (!isMe && !isBotRow && r.uid) {
          followBtn = h('button', { type: 'button', class: 'hub-lb-follow' }, ['+ Follow']);
          fb.isFollowingPlayer?.(r.uid).then(isF => {
            if (!document.body.contains(followBtn)) return;
            followBtn.dataset.on = isF ? '1' : '0';
            followBtn.classList.toggle('on', isF);
            followBtn.textContent = isF ? '✓ Following' : '+ Follow';
          }).catch(() => {});
          followBtn.onclick = async () => {
            tap();
            const isF = followBtn.dataset.on === '1';
            followBtn.disabled = true;
            try {
              if (isF) {
                await fb.unfollowPlayer?.(r.uid);
                followBtn.dataset.on = '0';
                followBtn.classList.remove('on');
                followBtn.textContent = '+ Follow';
              } else {
                await fb.followPlayer?.({ uid: r.uid, cpid: r.cpid || '', name: r.name || 'Player', photo: avatarUrl }, myInfo);
                followBtn.dataset.on = '1';
                followBtn.classList.add('on');
                followBtn.textContent = '✓ Following';
              }
            } catch {}
            followBtn.disabled = false;
          };
        }

        return h('div', { class: 'hub-lb-row' }, [
          h('span', { class: rankCls }, [rankText]),
          userBtn,
          h('div', { class: 'hub-lb-right' }, [
            h('span', { class: 'hub-lb-cpf', style: 'display:inline-flex; align-items:center; gap:4px;' }, [
              h('span', { html: cpfGemSvg(14), style: 'display:inline-flex; align-items:center;' }),
              `${num(r.cpf)} CPF`
            ]),
            followBtn,
          ]),
        ]);
      }));
    } catch {
      noteEl.textContent = 'Could not load leaderboard. Check connection.';
    }
  }

  wTab.onclick = () => { tap(); loadTab('weekly'); };
  mTab.onclick = () => { tap(); loadTab('monthly'); };
  loadTab('weekly');
}

function openCpfModal(opts = {}) {
  tap();
  const a = account();
  const fmtWait = (ms) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  };

  const balEl = h('strong', { style: 'display:inline-flex; align-items:center; justify-content:center; gap:7px; font:900 28px/1.1 system-ui,sans-serif; color:#ffffff; text-shadow:0 0 18px rgba(56,189,248,0.65);' });
  const totalInEl = h('strong', { style: 'display:inline-flex; align-items:center; justify-content:center; gap:4px; font:900 17px system-ui,sans-serif; color:#86efac;' });
  const spentEl = h('strong', { style: 'display:inline-flex; align-items:center; justify-content:center; gap:4px; font:900 17px system-ui,sans-serif; color:#fda4af;' });
  const minedEl = h('strong', { style: 'display:inline-flex; align-items:center; justify-content:center; gap:3px; font:800 14.5px system-ui,sans-serif; color:#7dd3fc;' });
  const refEl = h('strong', { style: 'display:inline-flex; align-items:center; justify-content:center; gap:3px; font:800 14.5px system-ui,sans-serif; color:#fde047;' });
  const infEl = h('strong', { style: 'display:inline-flex; align-items:center; justify-content:center; gap:3px; font:800 14.5px system-ui,sans-serif; color:#f9a8d4;' });
  const bonusEl = h('strong', { style: 'display:inline-flex; align-items:center; justify-content:center; gap:3px; font:800 14.5px system-ui,sans-serif; color:#c4b5fd;' });
  const infBadgeEl = h('small', { style: 'display:none; margin-top:4px; padding:2px 8px; border-radius:999px; background:linear-gradient(135deg,rgba(236,72,153,.28),rgba(139,92,246,.28)); border:1px solid rgba(244,114,182,.65); color:#fbcfe8; font:800 10.5px system-ui,sans-serif; width:fit-content; align-items:center; gap:4px;' });
  const subEl = h('small', { style: 'display:block; color:#bae6fd; font:700 12px system-ui,sans-serif; margin-top:2px;' });
  const noteEl = h('small', { style: 'display:block; margin-top:8px; color:#fde68a; font:700 12px system-ui,sans-serif; text-align:center;' });
  const actionArea = h('div', { style: 'margin-top:12px;' });
  const inviteWrap = h('div', { class: 'hub-cpf-invite' });

  const computeCpfReport = (v) => {
    const balance = Math.max(0, Number(v?.balance || 0));
    const spent = Math.max(0, Number(v?.totalSpent || 0));
    const mined = Math.max(0, Number(v?.totalMined || 0));
    const refTotal = Math.max(0, Number(v?.totalInviteCpf || 0) + (v?.invitedBy ? 1 : 0));
    const infTotal = Math.max(0, Number(v?.totalInfluenceCpf || 0));
    const totalEarned = Math.max(balance + spent, mined + refTotal + infTotal);
    const bonusOther = Math.max(0, totalEarned - (mined + refTotal + infTotal));
    return { balance, spent, mined, refTotal, infTotal, totalEarned, bonusOther };
  };

  const refreshStats = () => {
    const v = getLocalCpfVault();
    const { dayStr, slotKey, slotEndsInMs } = getClientSlotInfo();
    const tCnt = v.dailyDate === dayStr ? Number(v.dailyCount || 0) : 0;
    const rep = computeCpfReport(v);
    totalInEl.replaceChildren(h('span', { html: cpfGemSvg(14), style: 'display:inline-flex;' }), `${rep.totalEarned} CPF`);
    spentEl.replaceChildren(h('span', { html: cpfGemSvg(14), style: 'display:inline-flex;' }), `${rep.spent} CPF`);
    balEl.replaceChildren(h('span', { class: 'hub-cpf-gem', html: cpfGemSvg(26) }), `${rep.balance} CPF`);
    minedEl.replaceChildren(`${rep.mined} CPF`);
    refEl.replaceChildren(`${rep.refTotal} CPF`);
    infEl.replaceChildren(`${rep.infTotal} CPF`);
    bonusEl.replaceChildren(`${rep.bonusOther} CPF`);
    if (rep.infTotal >= 100) {
      infBadgeEl.style.display = 'inline-flex';
      infBadgeEl.style.cursor = 'pointer';
      infBadgeEl.onclick = () => openCpfBadgeInfoModal(openInfluencerPromoModal);
      infBadgeEl.replaceChildren(h('span', { html: cpfGemSvg(12), style: 'display:inline-flex;' }), 'CPF Badge Unlocked');
    } else {
      infBadgeEl.style.display = 'inline-flex';
      infBadgeEl.style.cursor = 'pointer';
      infBadgeEl.onclick = () => openCpfBadgeInfoModal(openInfluencerPromoModal);
      infBadgeEl.replaceChildren(h('span', { html: cpfGemSvg(12), style: 'display:inline-flex;' }), `CPF Badge: ${rep.infTotal}/100 CPF`);
    }
    subEl.textContent = `Today: ${tCnt}/6 CPF · Next drop in ${fmtWait(slotEndsInMs)}`;
    return { v, slotKey, tCnt, slotEndsInMs, rep };
  };

  const openCollectPopup = () => {
    const popGem = h('div', { class: 'hub-cpf-gem', html: cpfGemSvg(76), style: 'margin:4px auto 10px;' });
    const popMsg = h('small', { style: 'display:block; margin-top:8px; color:#fde68a; font:700 12px system-ui,sans-serif;' });
    const playFlyAndBlast = (onArrive) => {
      const fromRect = popGem.getBoundingClientRect();
      const toRect = balEl.getBoundingClientRect();
      const sx = fromRect.left + fromRect.width / 2;
      const sy = fromRect.top + fromRect.height / 2;
      const tx = toRect.left + toRect.width / 2;
      const ty = toRect.top + toRect.height / 2;

      const fly = h('div', {
        html: cpfGemSvg(54),
        style: `position:fixed; left:${sx}px; top:${sy}px; transform:translate(-50%,-50%) scale(1); z-index:260; pointer-events:none; filter:drop-shadow(0 0 18px rgba(56,189,248,.95)); transition:left 640ms cubic-bezier(.22,1,.36,1), top 640ms cubic-bezier(.22,1,.36,1), transform 640ms cubic-bezier(.22,1,.36,1);`
      });
      document.body.append(fly);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          fly.style.left = `${tx}px`;
          fly.style.top = `${ty}px`;
          fly.style.transform = 'translate(-50%,-50%) scale(0.55) rotate(24deg)';
        });
      });

      setTimeout(() => {
        fly.remove();
        const ring = h('div', {
          style: `position:fixed; left:${tx}px; top:${ty}px; width:54px; height:54px; border-radius:50%; border:3px solid #7dd3fc; box-shadow:0 0 24px #38bdf8, inset 0 0 14px #fde047; z-index:260; pointer-events:none; animation:cpfBlastRing 620ms ease-out forwards;`
        });
        const plus = h('div', {
          style: `position:fixed; left:${tx}px; top:${ty - 6}px; z-index:261; pointer-events:none; font:900 18px system-ui,sans-serif; color:#fde047; text-shadow:0 2px 10px rgba(0,0,0,.85), 0 0 14px rgba(56,189,248,.9); animation:cpfPlusOne 950ms ease-out forwards;`
        }, ['+1 CPF!']);
        document.body.append(ring, plus);
        setTimeout(() => { ring.remove(); plus.remove(); }, 1000);

        const statBox = balEl.closest('.hub-cpf-stat--total');
        if (statBox) {
          statBox.classList.remove('hub-cpf-stat--pop');
          void statBox.offsetWidth;
          statBox.classList.add('hub-cpf-stat--pop');
        }
        playCpfReadyChime();
        import('./confetti.js?v=20261124-0040').then(m => m.confetti?.({ pieces: 130, ms: 2000 })).catch(() => {});
        onArrive?.();
      }, 650);
    };

    const collectBtn = h('button', {
      type: 'button',
      class: 'hub-claim hub-cpf-collect',
      style: 'margin-top:14px;',
      onclick: async () => {
        collectBtn.disabled = true;
        collectBtn.textContent = 'Securing in Vault…';
        try {
          const fb = await import('./firebase.js?v=20261124-0040');
          const u = fb.currentUser() || await fb.ready();
          if (!u) { popMsg.textContent = 'Connect to internet to claim CPF.'; collectBtn.disabled = false; collectBtn.textContent = 'Collect +1 CPF Coin'; return; }
          const prevBal = Number(getLocalCpfVault().balance || 0);
          const res = await fb.mineCpfCoin(u.uid, new Date().getTimezoneOffset(), { cpid: a?.id || '', name: profile.name || 'Player', photo: profile.photo || '' });
          if (res?.ok && res.vault) {
            saveLocalCpfVault(res.vault);
            recordLocalCpfActivity({ kind: 'credit', amount: 1, title: '✨ +1 CPF Bonus Collected' });
            const info = getClientSlotInfo();
            scheduleCpfReminder(info.slotEndsInMs);
            playFlyAndBlast(() => {
              noteEl.textContent = '✓ +1 CPF Coin added to your Vault!';
              renderMineBtn();
            });
            pop.remove();
            balEl.replaceChildren(h('span', { class: 'hub-cpf-gem', html: cpfGemSvg(20) }), `${prevBal} CPF`);
          } else {
            if (res?.vault) saveLocalCpfVault(res.vault);
            pop.remove();
            noteEl.textContent = res?.reason === 'cooldown' ? `⏳ Already collected! Next CPF in ${fmtWait(res.waitMs)}.` : res?.reason === 'daily-cap' ? 'Daily 6/6 CPF limit reached!' : 'Could not claim right now.';
            renderMineBtn();
          }
        } catch {
          popMsg.textContent = 'Connection error. Try again.';
          collectBtn.disabled = false;
          collectBtn.textContent = 'Collect +1 CPF Coin';
        }
      }
    }, ['Collect +1 CPF Coin']);

    const pop = h('div', { class: 'hub-sheet hub-cpf-collect-modal', role: 'dialog', 'aria-modal': 'true', style: 'z-index:180;' }, [
      h('div', { class: 'hub-sheet__box hub-cpf-collect-box' }, [
        popGem,
        h('h2', { style: 'margin:0 0 6px; font:900 22px system-ui,sans-serif; color:#e0f2fe;' }, ['+1 CPF Coin Ready!']),
        h('p', { style: 'margin:0; font:600 12.5px/1.4 system-ui,sans-serif; color:#bae6fd;' }, ['Tap below to secure this ChitPlay Future Coin in your Vault.']),
        collectBtn,
        popMsg,
        h('button', { type: 'button', class: 'hub-onb__link', style: 'margin-top:8px;', onclick: () => { pop.remove(); renderMineBtn(); } }, ['Cancel']),
      ]),
    ]);
    document.body.append(pop);
  };

  const renderMineBtn = () => {
    const { v, slotKey, tCnt } = refreshStats();
    if (tCnt >= 6) {
      actionArea.replaceChildren(h('button', { type: 'button', class: 'hub-claim', disabled: true, style: 'opacity:0.6;' }, ['✓ All 6/6 CPF Collected Today']));
      return;
    }
    if (v.lastSlotKey === slotKey) {
      const cdBtn = h('button', { type: 'button', class: 'hub-claim', disabled: true, style: 'opacity:0.86; background:rgba(56,189,248,0.16); border:1px solid rgba(56,189,248,0.4);' });
      const tick = () => {
        const info = getClientSlotInfo();
        if (info.slotKey !== v.lastSlotKey) { renderMineBtn(); return false; }
        cdBtn.textContent = `⏳ Next CPF Ready in ${fmtWait(info.slotEndsInMs)}`;
        subEl.textContent = `Today: ${tCnt}/6 CPF · Next drop in ${fmtWait(info.slotEndsInMs)}`;
        return true;
      };
      tick();
      actionArea.replaceChildren(cdBtn);
      const iv = setInterval(() => { if (!document.body.contains(cdBtn) || !tick()) clearInterval(iv); }, 1000);
      return;
    }

    const mineBtn = h('button', {
      type: 'button',
      class: 'hub-claim',
      style: 'background:linear-gradient(135deg,#0284c7,#7c3aed); box-shadow:0 4px 18px rgba(56,189,248,.38);',
      onclick: async () => {
        if (!a?.id) {
          const goSync = await showChitPlayConfirm({
            title: 'Sync with Google to Collect CPF',
            text: 'Guest accounts cannot earn or collect ChitPlay Future Coins (CPF). Sync your profile with Gmail/Google right now to unlock CPF rewards!',
            icon: '🔒',
            confirmText: 'Sync with Google',
          });
          if (goSync) {
            try { await syncGuestWithGoogle((msg) => { noteEl.textContent = msg; }); }
            catch (err) { noteEl.textContent = 'Google sync failed or cancelled. Please try again.'; }
          }
          return;
        }
        mineBtn.disabled = true;
        try {
          const fb = await import('./firebase.js?v=20261124-0040');
          const cfg = await fb.adminGetConfig?.().catch(() => null);
          if (cfg?.cpfMiningPaused) {
            noteEl.textContent = '⏸️ CPF 4-hour claim is temporarily paused by Admin.';
            mineBtn.disabled = false;
            return;
          }
        } catch {}
        let sec = 5;
        mineBtn.textContent = `✨ Preparing CPF Coin… ${sec}s`;
        const cdIv = setInterval(() => {
          sec = Math.max(0, sec - 1);
          if (sec > 0) mineBtn.textContent = `✨ Preparing CPF Coin… ${sec}s`;
        }, 1000);
        try {
          const ads = await import('./native-ads.js?v=20261124-0100');
          if (navigator.onLine && ads.appRewardWithTimeout) {
            await ads.appRewardWithTimeout(5000);
          } else {
            await new Promise(r => setTimeout(r, 5000));
          }
        } catch {}
        clearInterval(cdIv);
        mineBtn.disabled = false;
        mineBtn.textContent = '✨ Collect +1 CPF Bonus';
        playCpfEarnSound();
        if (getNotifyPrefs().cpfMiningOn) {
          scheduleCpfReminder(getClientSlotInfo().slotEndsInMs);
        }
        openCollectPopup();
      }
    }, ['✨ Collect +1 CPF Bonus']);
    actionArea.replaceChildren(mineBtn);
  };

  const renderInvite = () => {
    const cur = getLocalCpfVault();
    const myCode = a?.id || 'CP00000000';
    const copyBtn = h('button', {
      type: 'button',
      class: 'hub-cpf-copybtn',
      onclick: async () => {
        tap();
        try {
          await navigator.clipboard?.writeText(myCode);
          copyBtn.textContent = '✓ Copied';
          noteEl.textContent = `✓ Invite Code ${myCode} copied!`;
          setTimeout(() => { copyBtn.textContent = '📋 Copy'; }, 1600);
        } catch {
          noteEl.textContent = `Your Invite Code: ${myCode}`;
        }
      }
    }, ['📋 Copy']);
    const shareBtn = h('button', {
      type: 'button',
      class: 'hub-cpf-sharebtn',
      onclick: async () => {
        tap();
        const msg = `Join me on ChitPlay! Enter my Invite Code ${myCode} to get +1 CPF Coin & I get +2 CPF!`;
        try {
          if (navigator.share) await navigator.share({ title: 'ChitPlay Invite (+1 CPF)', text: msg });
          else { await navigator.clipboard?.writeText(msg); noteEl.textContent = `✓ Invite message copied!`; }
        } catch {}
      }
    }, ['🚀 Share']);

    const kids = [
      h('div', { class: 'hub-cpf-invite__hdr' }, [
        h('span', { class: 'hub-cpf-invite__title' }, ['🎁 Invite Friends']),
        h('div', { class: 'hub-cpf-invite__pills' }, [
          h('span', { class: 'hub-cpf-invite__pill' }, ['You +2 CPF']),
          h('span', { class: 'hub-cpf-invite__pill hub-cpf-invite__pill--fr' }, ['Friend +1 CPF']),
        ]),
      ]),
      h('div', { class: 'hub-cpf-codebox' }, [
        h('div', { class: 'hub-cpf-codebox__val' }, [
          h('small', {}, ['Your Referral Code']),
          h('strong', {}, [myCode]),
        ]),
        h('div', { class: 'hub-cpf-codebox__acts' }, [copyBtn, shareBtn]),
      ]),
    ];
    if (!cur.invitedBy) {
      if (a?.provider !== 'google') {
        const lockBtn = h('button', {
          type: 'button',
          class: 'hub-cpf-invite__btn',
          style: 'width:100%; margin-top:10px; background:linear-gradient(135deg,#0284c7,#7c3aed); color:#fff;',
          onclick: async () => {
            const goSync = await showChitPlayConfirm({
              title: 'Create an Account to Claim +1 CPF',
              text: 'Create or link your ChitPlay account to securely save the +1 CPF reward.',
              icon: '🔒',
              confirmText: 'Sync with Google',
            });
            if (goSync) {
              try { await syncGuestWithGoogle((msg) => { noteEl.textContent = msg; }); }
              catch { noteEl.textContent = 'Google sync failed or cancelled.'; }
            }
          }
        }, ['🔒 Create Account to Claim +1 CPF']);
        kids.push(lockBtn);
      } else {
        const codeInp = h('input', { class: 'hub-cpf-invite__input', maxlength: '14', placeholder: 'e.g. CP12345678' });
        const claimBtn = h('button', {
          type: 'button',
          class: 'hub-cpf-invite__btn',
          onclick: async () => {
            const val = codeInp.value.trim().toUpperCase();
            if (!val) { noteEl.textContent = 'Enter a friend’s CP code first.'; codeInp.focus(); return; }
            claimBtn.disabled = true;
            claimBtn.textContent = 'Claiming…';
            try {
              const fb = await import('./firebase.js?v=20261124-0040');
              const u = fb.currentUser() || await fb.ready();
              const friend = await fb.findByCpid?.(val);
              if (!friend) {
                noteEl.textContent = 'Invite code not found.';
                claimBtn.disabled = false;
                claimBtn.textContent = '🎁 +1 CPF';
                return;
              }
              claimBtn.textContent = '🎬 Loading optional ad…';
              try {
                const ads = await import('./native-ads.js?v=20261124-0100');
                if (ads.rewardOn?.()) {
                  const attempt = await ads.appRewardWithTimeout?.(4500);
                  if (attempt?.played && !attempt.earned) {
                    noteEl.textContent = 'Watch the full ad to redeem this invite reward.';
                    claimBtn.disabled = false;
                    claimBtn.textContent = '🎁 +1 CPF';
                    return;
                  }
                }
              } catch {}
              claimBtn.textContent = 'Claiming…';
              const res = await fb.redeemCpfInvite(u?.uid, a?.id, val, { name: profile.name || 'Player', photo: profile.photo || '' });
              if (res?.ok && res.vault) {
                saveLocalCpfVault(res.vault);
                refreshStats();
                playCpfEarnSound();
                noteEl.textContent = `🎉 +1 CPF credited to you & +2 CPF to ${res.inviter?.name || val}!`;
                showRewardCelebration(1, 'CPF', 'Invite Reward!');
                renderInvite();
              } else {
                if (res?.vault) saveLocalCpfVault(res.vault);
                noteEl.textContent = res?.reason === 'self-code' ? 'You cannot enter your own code.' : res?.reason === 'already-redeemed' ? 'Invite code already redeemed.' : res?.reason === 'not-found' ? 'Invite code not found.' : 'Invalid invite code.';
                claimBtn.disabled = false;
                claimBtn.textContent = '🎁 +1 CPF';
                if (res?.reason === 'already-redeemed') renderInvite();
              }
            } catch {
              noteEl.textContent = 'Check internet connection and try again.';
              claimBtn.disabled = false;
              claimBtn.textContent = '🎁 +1 CPF';
            }
          }
        }, ['🎁 +1 CPF']);
        kids.push(
          h('span', { class: 'hub-cpf-redeem-lbl' }, ['🎟️ Have a friend’s code? Redeem for +1 CPF:']),
          h('div', { class: 'hub-cpf-invite__row' }, [codeInp, claimBtn]),
        );
      }
    } else {
      kids.push(h('div', { style: 'margin-top:10px; padding:8px 10px; border-radius:11px; background:rgba(16,185,129,.15); border:1px solid rgba(52,211,153,.4); color:#86efac; font:700 11.5px system-ui,sans-serif;' }, [`✓ Invite Bonus Claimed (${cur.invitedBy}) · Share your code above to earn +2 CPF per friend!`]));
    }
    inviteWrap.replaceChildren(...kids);
  };

  renderMineBtn();
  renderInvite();

  // Sync latest vault from cloud so any +2 CPF referral rewards appear immediately
  import('./firebase.js?v=20261124-0040').then(async (fb) => {
    const u = fb.currentUser() || await fb.ready();
    if (!u) return;
    const cloud = await fb.loadCpfVault?.(u.uid);
    if (cloud) {
      saveLocalCpfVault(cloud);
      if (document.body.contains(balEl)) { renderMineBtn(); renderInvite(); }
    }
  }).catch(() => {});

  const openInfluenceHistoryModal = () => {
    tap();
    const v = getLocalCpfVault();
    const hist = Array.isArray(v.influenceHistory) ? v.influenceHistory : [];
    const rows = hist.length
      ? hist.map(item => h('div', { style: 'padding:10px 12px; border-radius:12px; background:rgba(255,255,255,0.06); border:1px solid rgba(244,114,182,0.32); display:flex; justify-content:space-between; align-items:center; gap:8px;' }, [
          h('div', { style: 'min-width:0;' }, [
            h('strong', { style: 'display:block; color:#fbcfe8; font-size:12.5px;' }, [item.note || 'Official ChitPlay Influence Reward']),
            h('small', { style: 'display:block; color:#cbd5e1; font-size:11px; margin-top:2px;' }, [item.at ? new Date(item.at).toLocaleString() : '—']),
          ]),
          h('strong', { style: 'display:inline-flex; align-items:center; gap:4px; color:#86efac; font-size:13.5px; flex:none;' }, [
            h('span', { html: cpfGemSvg(14), style: 'display:inline-flex;' }),
            `+${item.amount} CPF`
          ]),
        ]))
      : [h('p', { class: 'hub-sheet__note', style: 'text-align:center; padding:14px 6px;' }, [
          Number(v.totalInfluenceCpf || 0) > 0
            ? `Total received from Influence: +${v.totalInfluenceCpf} CPF${v.lastInfluenceAt ? ' (Last: ' + new Date(v.lastInfluenceAt).toLocaleString() + ')' : ''}`
            : 'No Influence CPF gifts received yet. Create a video and open Creator Program to get started!'
        ])];
    const hModal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Influence CPF History', style: 'z-index:195;' }, [
      h('div', { class: 'hub-sheet__box hub-cpf-modal', style: 'max-width:400px; max-height:80vh; overflow-y:auto;' }, [
        h('div', { class: 'hub-sheet__head' }, [
          h('div', { style: 'display:flex; align-items:center; gap:8px;' }, [
            h('span', { class: 'hub-cpf-gem', html: cpfGemSvg(28) }),
            h('div', {}, [
              h('strong', { class: 'hub-league__title' }, ['Influence CPF Received']),
              h('small', { style: 'display:block; color:#f9a8d4; font:700 11.5px system-ui,sans-serif;' }, [`Total: ${v.totalInfluenceCpf || 0} CPF`]),
            ]),
          ]),
          h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => hModal.remove() }, ['✕']),
        ]),
        h('div', { style: 'margin-top:10px; display:flex; flex-direction:column; gap:8px;' }, rows),
      ])
    ]);
    document.body.append(hModal);
  };

  const openInfluencerPromoModal = () => {
    tap();
    const cpid = a?.id || 'CP00000000';
    const copyMsg = h('small', { style: 'display:block; color:#86efac; font:700 11.5px system-ui,sans-serif; margin-top:6px; text-align:center;' });
    const pModal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Creator Program · CPF Badge', style: 'z-index:190;' }, [
      h('div', { class: 'hub-sheet__box hub-cpf-modal', style: 'max-width:420px; max-height:86vh; overflow-y:auto;' }, [
        h('div', { class: 'hub-sheet__head' }, [
          h('div', { style: 'display:flex; align-items:center; gap:8px;' }, [
            h('span', { class: 'hub-cpf-gem', html: cpfGemSvg(30) }),
            h('div', {}, [
              h('strong', { class: 'hub-league__title' }, ['Creator Program · CPF Badge']),
              h('small', { style: 'display:block; color:#f9a8d4; font:700 11.5px system-ui,sans-serif;' }, ['Collect 10–100 Virtual CPF Points per Original Video!']),
            ]),
          ]),
          h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => pModal.remove() }, ['✕']),
        ]),
        h('div', { style: 'margin-top:10px; padding:12px; border-radius:14px; background:rgba(255,255,255,0.06); border:1px solid rgba(244,114,182,0.35); display:flex; flex-direction:column; gap:8px; font:600 12.5px/1.45 system-ui,sans-serif; color:#f1f5f9;' }, [
          h('div', {}, ['🎥 ', h('strong', { style: 'color:#fde047;' }, ['Create a Video on YouTube (Shorts/Long), Instagram, or X:']), ' Share your ChitPlay gameplay, tips, or fun moments!']),
          h('div', {}, ['🏷️ ', h('strong', { style: 'color:#7dd3fc;' }, ['Required Hashtags:']), ' Always use ', h('code', { style: 'color:#fde047;' }, ['#CPF']), ' and ', h('code', { style: 'color:#fde047;' }, ['#CHITPLAY']), ' in your video title/caption/description.']),
          h('div', {}, ['🆔 ', h('strong', { style: 'color:#86efac;' }, ['Add Your CP ID:']), ' Show or write your CP ID (', h('strong', { style: 'color:#fde047; font-family:monospace;' }, [cpid]), ') inside the video OR in the description/caption.']),
          h('div', { style: 'padding:8px 10px; border-radius:10px; background:rgba(239,68,68,0.14); border:1px solid rgba(248,113,113,0.4); color:#fecaca;' }, [
            '⚠️ ', h('strong', {}, ['Self-Made Videos Only:']), ' Your video must be 100% original and self-made. AI-generated videos or someone else’s copied video will not be accepted!'
          ]),
          h('div', {}, ['✅ ', h('strong', { style: 'color:#f9a8d4;' }, ['Daily Team Verification & Gift:']), ' Our team verifies videos daily. On eligible videos, we will comment from our ', h('strong', {}, ['Official ChitPlay ID']), ' with your reward amount (10 to 100 CPF) and send the CPF directly to your CP ID (max 100 CPF/month).']),
          h('div', {}, ['🏅 ', h('strong', { style: 'color:#fbcfe8;' }, ['Shining CPF Badge (100 CPF):']), ' Once you reach ', h('strong', { style: 'color:#fde047;' }, ['100 CPF']), ' total from Influence, the shining ', h('strong', {}, ['CPF Badge']), ' unlocks on your profile and in-game!']),
          h('small', { style: 'color:rgba(226,216,255,0.68); font:600 10.5px/1.35 system-ui,sans-serif;' }, ['ℹ️ Virtual in-app badge & loyalty points only — no real money or paid app reviews.']),
        ]),
        h('div', { style: 'display:flex; gap:8px; margin-top:12px;' }, [
          h('button', {
            type: 'button',
            class: 'hub-claim',
            style: 'flex:1; background:linear-gradient(135deg,#ec4899,#8b5cf6);',
            onclick: async () => {
              const txt = `${cpid} #CPF #CHITPLAY`;
              try { await navigator.clipboard?.writeText(txt); copyMsg.textContent = `✓ Copied: ${txt}`; }
              catch { copyMsg.textContent = `Your tag: ${txt}`; }
            }
          }, [`📋 Copy ${cpid} #CPF #CHITPLAY`]),
        ]),
        copyMsg,
      ])
    ]);
    document.body.append(pModal);
  };

  const openCpfStatementModal = () => {
    tap();
    const v = getLocalCpfVault();
    const rep = computeCpfReport(v);
    const spendList = Array.isArray(v.spendHistory) ? v.spendHistory.map(it => ({
      kind: 'spend',
      amount: Number(it.amount || 1),
      title: `${it.reason || 'Smart Match Filter'}${it.oppName ? ` · vs ${it.oppName}` : ''}`,
      sub: `${it.game ? `${it.game} · ` : ''}${it.at ? new Date(it.at).toLocaleString() : ''}`,
      at: Number(it.at || 0),
    })) : [];
    const infList = Array.isArray(v.influenceHistory) ? v.influenceHistory.map(it => ({
      kind: 'credit',
      amount: Number(it.amount || 0),
      title: it.note || 'Official ChitPlay Influence Reward',
      sub: it.at ? new Date(it.at).toLocaleString() : '',
      at: Number(it.at || 0),
    })) : [];
    const localList = getLocalCpfActivity();
    const txFeed = [...localList, ...spendList, ...infList]
      .sort((a, b) => (b.at || 0) - (a.at || 0))
      .slice(0, 10);

    const row = (lbl, val, cls = '') => h('div', { class: `cp-cpf-rep__row${cls ? ` ${cls}` : ''}` }, [
      h('span', {}, [lbl]),
      h('strong', {}, [val]),
    ]);

    const sModal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'CPF Full Report & Statement', style: 'z-index:196;' }, [
      h('div', { class: 'hub-sheet__box hub-cpf-modal', style: 'max-width:420px; max-height:86vh; overflow-y:auto;' }, [
        h('div', { class: 'hub-sheet__head' }, [
          h('div', { style: 'display:flex; align-items:center; gap:8px;' }, [
            h('span', { class: 'hub-cpf-gem', html: cpfGemSvg(30) }),
            h('div', {}, [
              h('strong', { class: 'hub-league__title' }, ['📊 CPF Full Report']),
              h('small', { style: 'display:block; color:#7dd3fc; font:700 11.5px system-ui,sans-serif;' }, ['ChitPlay Future Coin Account Summary']),
            ]),
          ]),
          h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => sModal.remove() }, ['✕']),
        ]),
        h('div', { class: 'cp-cpf-rep__formula' }, [
          h('span', {}, [`Total Earned: ${rep.totalEarned}`]),
          h('span', { style: 'opacity:.55;' }, ['−']),
          h('span', { style: 'color:#fda4af;' }, [`Spent: ${rep.spent}`]),
          h('span', { style: 'opacity:.55;' }, ['=']),
          h('strong', { style: 'color:#7dd3fc;' }, [`${rep.balance} CPF Left`]),
        ]),
        h('div', { class: 'cp-cpf-rep__card' }, [
          h('strong', { class: 'cp-cpf-rep__sec' }, ['📥 Earned Breakdown (Where CPF Came From)']),
          row('⏱️ 4-Hour Claims', `+${rep.mined} CPF`, 'is-in'),
          row('🤝 Referral Rewards', `+${rep.refTotal} CPF`, 'is-ref'),
          row('🎥 Influence Creator Program', `+${rep.infTotal} CPF`, 'is-inf'),
          row('🎁 Promo Codes & Bonus', `+${rep.bonusOther} CPF`, 'is-bon'),
          h('div', { class: 'cp-cpf-rep__sep' }),
          row('📥 Total Lifetime Earned', `${rep.totalEarned} CPF`, 'is-bold'),
          row('🎯 Total Spent (Smart Filters)', `−${rep.spent} CPF`, 'is-out'),
          row('💎 Current Available Balance', `${rep.balance} CPF`, 'is-bal'),
        ]),
        h('div', { class: 'cp-cpf-rep__card', style: 'margin-top:10px;' }, [
          h('strong', { class: 'cp-cpf-rep__sec' }, ['🧾 Recent Activity Log']),
          txFeed.length
            ? h('div', { class: 'cp-cpf-rep__feed' }, txFeed.map(tx => h('div', { class: `cp-cpf-rep__tx ${tx.kind === 'spend' ? 'is-spend' : 'is-credit'}` }, [
                h('div', { style: 'min-width:0;' }, [
                  h('strong', {}, [tx.title]),
                  h('small', {}, [tx.sub || '—']),
                ]),
                h('span', { class: 'cp-cpf-rep__amt' }, [tx.kind === 'spend' ? `−${tx.amount} CPF` : `+${tx.amount} CPF`]),
              ])))
            : h('p', { class: 'hub-sheet__note', style: 'text-align:center; padding:10px 4px; margin:0;' }, [
                'No spend or Influence entries yet. Use 1 CPF in Arena / Online Smart Match Filter to see live history here!'
              ]),
        ]),
      ]),
    ]);
    document.body.append(sModal);
  };
  if (opts?.openStatement) setTimeout(() => { try { openCpfStatementModal(); } catch {} }, 80);

  const modal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'ChitPlay Future Coin (CPF)', style: 'z-index:150;' }, [
    h('div', { class: 'hub-sheet__box hub-cpf-modal', style: 'max-height:88vh; overflow-y:auto;' }, [
      h('div', { class: 'hub-sheet__head hub-cpf-hero' }, [
        h('div', { style: 'display:flex; align-items:center; gap:10px;' }, [
          h('span', { class: 'hub-cpf-gem', html: cpfGemSvg(42) }),
          h('div', {}, [
            h('strong', { class: 'hub-league__title' }, ['ChitPlay Future Coin (CPF)']),
            subEl,
            infBadgeEl,
          ]),
        ]),
        h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
      ]),
      h('div', { class: 'cp-cpf-collect-hero' }, [
        actionArea,
        h('p', { style: 'margin:7px 0 0; color:rgba(226,216,255,0.82); font:600 11.5px/1.35 system-ui,sans-serif; text-align:center;' }, [
          'Collect 1 CPF anytime in every 4-hour gap (up to 6 CPF/day).'
        ]),
        noteEl,
      ]),
      (() => {
        let remOn = getNotifyPrefs().cpfMiningOn;
        const remBtn = h('button', {
          type: 'button',
          class: `hub-cpf-rem-btn${remOn ? ' on' : ''}`,
          onclick: async () => {
            tap();
            remOn = !remOn;
            if (remOn) {
              await requestNotifyPermission();
              setNotifyPrefs({ cpfMiningOn: true });
              playCpfEarnSound();
              scheduleCpfReminder(getClientSlotInfo().slotEndsInMs);
              noteEl.textContent = '🪙 4-Hour CPF Coin Alert ON! Coin chime + popup even when locked.';
            } else {
              setNotifyPrefs({ cpfMiningOn: false });
              if (_cpfRemTimer) { clearTimeout(_cpfRemTimer); _cpfRemTimer = null; }
              cancelCpfReminder();
              noteEl.textContent = 'CPF 4-Hour reminder turned off.';
            }
            remBtn.classList.toggle('on', remOn);
            remBtn.textContent = remOn ? '🔔 Reminder: ON ✓' : '🔔 Reminder: OFF';
          }
        }, [remOn ? '🔔 Reminder: ON ✓' : '🔔 Reminder: OFF']);

        const lbBtn = h('button', {
          type: 'button',
          class: 'hub-cpf-lb-btn',
          onclick: () => openLeaderboardModal(),
        }, [
          h('span', { html: cpfLeaderboardSvg(20), style: 'display:inline-flex; align-items:center;' }),
          'CPF Leaderboard',
        ]);

        return h('div', { class: 'hub-cpf-quickrow' }, [remBtn, lbBtn]);
      })(),
      h('div', { class: 'cp-cpf-ledger' }, [
        h('div', { class: 'cp-cpf-ledger__box is-in' }, [h('small', {}, ['📥 Total Earned']), totalInEl]),
        h('div', { class: 'cp-cpf-ledger__box is-out', style: 'cursor:pointer;', onclick: openCpfStatementModal, title: 'Tap for Full Report' }, [h('small', {}, ['🎯 Spent']), spentEl]),
      ]),
      h('div', { class: 'cp-cpf-balance-hero', style: 'cursor:pointer;', onclick: openCpfStatementModal, title: 'Tap for Full CPF Report' }, [
        h('span', { class: 'cp-cpf-balance-hero__lbl' }, ['💎 BALANCE LEFT']),
        balEl,
        h('small', { class: 'cp-cpf-balance-hero__sub' }, ['Ready for Arena & Online Smart Match Filters']),
      ]),
      h('div', { class: 'cp-cpf-sources' }, [
        h('div', { class: 'cp-cpf-src' }, [h('small', {}, ['⏱️ 4h Claims']), minedEl]),
        h('div', { class: 'cp-cpf-src is-ref' }, [h('small', {}, ['🤝 Referral']), refEl]),
        h('div', { class: 'cp-cpf-src is-inf', style: 'cursor:pointer;', title: 'Tap for Influence History', onclick: openInfluenceHistoryModal }, [h('small', {}, ['🎥 Influence ▾']), infEl]),
        h('div', { class: 'cp-cpf-src is-bon' }, [h('small', {}, ['🎁 Bonus']), bonusEl]),
      ]),
      h('button', {
        type: 'button',
        class: 'cp-cpf-rep-btn',
        onclick: openCpfStatementModal,
      }, ['📊 View Full CPF Report (Earned · Spent · Balance) ›']),
      h('div', { class: 'hub-cpf-vision' }, [
        h('strong', {}, ['✨ ChitPlay Future Coin (CPF)']),
        h('p', {}, [
          'ChitPlay Future Coin (CPF) is ChitPlay\'s main virtual in-app coin. Collect it free every 4 hours — currently, you can use 1 CPF to filter 1v1 opponents by Country or Gender in the Arena, or enter 1v1 CPF Battles where winning grows your CPF Vault and losing costs your entry!'
        ]),
      ]),
      inviteWrap,
      h('button', {
        type: 'button',
        class: 'hub-cpf-creator',
        onclick: openInfluencerPromoModal,
      }, [
        h('div', { class: 'hub-cpf-creator__orb', html: cpfGemSvg(38) }),
        h('div', { class: 'hub-cpf-creator__mid' }, [
          h('span', { class: 'hub-cpf-creator__badge' }, ['🎥 Creator Program · 10–100 CPF']),
          h('strong', {}, ['Become a ChitPlay Influencer']),
          h('small', {}, ['YouTube · Instagram Reels · X · Shining CPF Badge']),
        ]),
        h('span', { class: 'hub-cpf-creator__go', 'aria-hidden': 'true' }, ['›']),
      ]),
    ]),
  ]);
  document.body.append(modal);
}

function renderDaysTrack(l, onClaimNow) {
  return h('div', { class: 'hub-days hub-days--pro' }, l.rewards.map((c, i) => {
    const day = i + 1;
    const isGrand = day === 7;
    const past = day < l.day || (day === l.day && l.claimed);
    const now = day === l.day && !l.claimed;
    const cls = `hub-day${isGrand ? ' hub-day--grand' : ''}${past ? ' got' : ''}${now ? ' now' : ''}`;
    if (isGrand) {
      return h('div', {
        class: cls,
        role: now ? 'button' : undefined,
        tabindex: now ? '0' : undefined,
        onclick: now && onClaimNow ? () => onClaimNow() : undefined,
      }, [
        h('div', { class: 'hub-day__grand-ico', 'aria-hidden': 'true' }, [past ? '✅' : '👑']),
        h('div', { class: 'hub-day__grand-body' }, [
          h('div', { class: 'hub-day__grand-top' }, [
            h('span', { class: 'hub-day__tag' }, [now ? 'TODAY · GRAND' : 'DAY 7 · GRAND']),
          ]),
          h('strong', { class: 'hub-day__grand-amt' }, [`+${c} 🪙 CP Coins`]),
          h('small', { class: 'hub-day__grand-sub' }, [past ? 'Weekly Grand Bonus Claimed!' : '7-Day Streak Grand Chest']),
        ]),
      ]);
    }
    return h('div', {
      class: cls,
      role: now ? 'button' : undefined,
      tabindex: now ? '0' : undefined,
      onclick: now && onClaimNow ? () => onClaimNow() : undefined,
    }, [
      h('span', { class: 'hub-day__tag' }, [now ? 'TODAY' : `Day ${day}`]),
      h('strong', { class: 'hub-day__ico', 'aria-hidden': 'true' }, [past ? '✓' : '🪙']),
      h('span', { class: 'hub-day__amt' }, [`+${c}`]),
    ]);
  }));
}

function dailyCard(repaint) {
  const l = profile.login, d = profile.daily;
  const done = d.items.filter(x => x.done).length;
  const nextDay = l.day >= 7 ? 1 : l.day + 1;
  const isNative = !!window.Capacitor?.isNativePlatform?.();

  const reminderBtn = (() => {
    const reminderOn = (() => { try { return localStorage.getItem('chitplay.reminder.enabled') === '1'; } catch { return false; } })();
    const remBtn = h('button', {
      type: 'button',
      class: `hub-daily-reminder-btn${reminderOn ? ' on' : ''}`,
      title: 'Toggle Daily Gaming Reminder',
      onclick: async () => {
        tap();
        const next = !remBtn.classList.contains('on');
        remBtn.classList.toggle('on', next);
        remBtn.textContent = next ? '🔔 Reminder: ON ✓' : '🔔 Reminder: OFF';
        try {
          localStorage.setItem('chitplay.reminder.enabled', next ? '1' : '0');
          const rem = await import('../arcade/reminder.js?v=20261124-0040');
          await rem.setReminder(next, 'en', '18:00');
        } catch {}
      }
    }, [reminderOn ? '🔔 Reminder: ON ✓' : '🔔 Reminder: OFF']);
    return remBtn;
  })();
  try {
    if (isNative) {
      localStorage.setItem('chitplay.reminder.enabled', '1');
      import('../arcade/reminder.js?v=20261124-0040').then(rem => rem.setReminder(true, 'en', '18:00')).catch(() => {});
    }
  } catch {}

  const buildBonusGrid = () => {
    if (!isNative) return null;

    // 1) Free Lucky Spin Spotlight Card + Showstopper Wheel Modal
    const SPIN_CD_MS = 2 * 60 * 60 * 1000;
    const getRemMs = () => {
      const last = (() => { try { return Number(localStorage.getItem('chitplay.luckySpin.lastAt') || 0); } catch { return 0; } })();
      return Math.max(0, SPIN_CD_MS - (Date.now() - last));
    };
    const fmtCd = (ms) => {
      const s = Math.ceil(ms / 1000);
      const hh = String(Math.floor(s / 3600)).padStart(2, '0');
      const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
      const ss = String(s % 60).padStart(2, '0');
      return `${hh}:${mm}:${ss}`;
    };
    const remMs = getRemMs();
    const spinSub = h('small', { class: 'hub-bonus-card__sub' }, [
      remMs > 0 ? `Next spin in ${fmtCd(remMs)}` : 'Win up to 1,000 CP!'
    ]);
    const spinCta = h('span', { class: `hub-bonus-card__cta${remMs > 0 ? ' is-cd' : ''}` }, [
      remMs > 0 ? `⏳ ${fmtCd(remMs)}` : '✨ SPIN NOW'
    ]);

    const cardTimer = setInterval(() => {
      if (!document.body.contains(spinCta)) { clearInterval(cardTimer); return; }
      const r = getRemMs();
      if (r > 0) {
        spinSub.textContent = `Next spin in ${fmtCd(r)}`;
        spinCta.textContent = `⏳ ${fmtCd(r)}`;
        spinCta.classList.add('is-cd');
      } else {
        spinSub.textContent = 'Win up to 1,000 CP!';
        spinCta.textContent = '✨ SPIN NOW';
        spinCta.classList.remove('is-cd');
      }
    }, 1000);

    function openLuckySpinModal() {
      tap();
      const prizes = [
        { amount: 150, type: 'CP', weight: 0.30, tag: 'CP' },
        { amount: 200, type: 'CP', weight: 0.25, tag: 'CP' },
        { amount: 300, type: 'CP', weight: 0.20, tag: 'CP' },
        { amount: 500, type: 'CP', weight: 0.12, tag: 'CP' },
        { amount: 750, type: 'CP', weight: 0.06, tag: 'CP' },
        { amount: 1000, type: 'CP', weight: 0.0194, tag: 'MAX' },
        { amount: 1, type: 'CPF', weight: 0.05, tag: 'CPF' },
        { amount: 5, type: 'CPF', weight: 0.0005, tag: 'CPF' },
        { amount: 10, type: 'CPF', weight: 0.0001, tag: 'RARE CPF' },
      ];
      const sliceMeta = [
        { c1: '#38bdf8', c2: '#0369a1', label: '150', tag: 'CP' },
        { c1: '#a78bfa', c2: '#5b21b6', label: '200', tag: 'CP' },
        { c1: '#f472b6', c2: '#be185d', label: '300', tag: 'CP' },
        { c1: '#fb923c', c2: '#c2410c', label: '500', tag: 'CP' },
        { c1: '#34d399', c2: '#047857', label: '750', tag: 'CP' },
        { c1: '#fef08a', c2: '#b45309', label: '1000', tag: '👑 MAX', jackpot: true },
        { c1: '#7dd3fc', c2: '#2563eb', label: '1', tag: 'CPF' },
        { c1: '#c084fc', c2: '#7e22ce', label: '5', tag: 'CPF' },
        { c1: '#fde047', c2: '#dc2626', label: '10', tag: 'RARE CPF', jackpot: true },
      ];
      const uid = `sw${Math.random().toString(36).slice(2, 6)}`;
      const cx = 132, cy = 132, r = 114;
      const sliceAngle = 360 / prizes.length;

      const defsSvg = sliceMeta.map((m, i) => `
        <linearGradient id="${uid}g${i}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${m.c1}"/>
          <stop offset="100%" stop-color="${m.c2}"/>
        </linearGradient>`).join('');

      const slicesSvg = sliceMeta.map((m, i) => {
        const a0 = (i * sliceAngle - 90) * Math.PI / 180;
        const a1 = ((i + 1) * sliceAngle - 90) * Math.PI / 180;
        const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
        const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
        const mid = ((i * sliceAngle + sliceAngle / 2) - 90) * Math.PI / 180;
        const tx = cx + 80 * Math.cos(mid), ty = cy + 80 * Math.sin(mid);
        const sx = cx + 52 * Math.cos(mid), sy = cy + 52 * Math.sin(mid);
        const rot = i * sliceAngle + sliceAngle / 2;
        const textFill = m.jackpot ? '#2b1304' : '#ffffff';
        const isCpf = prizes[i]?.type === 'CPF';
        const badgeSvg = isCpf
          ? `<g transform="translate(${sx.toFixed(1)},${sy.toFixed(1)}) rotate(${rot}) scale(0.92)">
               <polygon points="0,-10 8.5,-4.5 8.5,4.5 0,10 -8.5,4.5 -8.5,-4.5" fill="#0ea5e9" stroke="#fef08a" stroke-width="1.6"/>
               <polygon points="0,-6.5 5.5,-3 5.5,3 0,6.5 -5.5,3 -5.5,-3" fill="#4c1d95"/>
               <text x="0" y="2.2" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="5.6">CPF</text>
             </g>`
          : `<g transform="translate(${sx.toFixed(1)},${sy.toFixed(1)}) rotate(${rot}) scale(0.92)">
               <circle cx="0" cy="0" r="8.5" fill="#fbbf24" stroke="#fff7d6" stroke-width="1.5"/>
               <circle cx="0" cy="0" r="5.8" fill="#d97706"/>
               <text x="0" y="2.3" text-anchor="middle" fill="#fffbeb" font-family="system-ui,sans-serif" font-weight="900" font-size="6.4">CP</text>
             </g>`;
        return `<path d="M${cx},${cy} L${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0,1 ${x1.toFixed(1)},${y1.toFixed(1)} Z" fill="url(#${uid}g${i})" stroke="#fde68a" stroke-width="2"/>` +
          `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="${textFill}" font-family="system-ui,sans-serif" font-weight="900" font-size="${m.jackpot ? '15.5' : '15'}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${rot}, ${tx.toFixed(1)}, ${ty.toFixed(1)})">${m.label}</text>` +
          badgeSvg;
      }).join('');

      const pegsSvg = Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 - 90) * Math.PI / 180;
        const px = cx + (r - 4) * Math.cos(a), py = cy + (r - 4) * Math.sin(a);
        return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.4" fill="#fef08a" stroke="#78350f" stroke-width="1"/>`;
      }).join('');

      const wheelEl = h('div', {
        class: 'hub-spin-wheel',
        html: `<svg width="264" height="264" viewBox="0 0 264 264" aria-hidden="true">
          <defs>
            ${defsSvg}
            <radialGradient id="${uid}gloss" cx="35%" cy="25%" r="70%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.24"/>
              <stop offset="60%" stop-color="#ffffff" stop-opacity="0.03"/>
              <stop offset="100%" stop-color="#000000" stop-opacity="0.24"/>
            </radialGradient>
            <linearGradient id="${uid}rim" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="45%" stop-color="#f59e0b"/>
              <stop offset="100%" stop-color="#92400e"/>
            </linearGradient>
          </defs>
          <circle cx="${cx}" cy="${cy}" r="127" fill="#180d33" stroke="url(#${uid}rim)" stroke-width="6"/>
          <circle cx="${cx}" cy="${cy}" r="118" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
          ${slicesSvg}
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${uid}gloss)" pointer-events="none"/>
          ${pegsSvg}
        </svg>`
      });

      const pointerEl = h('div', {
        class: 'hub-spin-pointer',
        'aria-hidden': 'true',
        html: `<svg width="34" height="40" viewBox="0 0 34 40" fill="none">
          <defs>
            <linearGradient id="${uid}pt" x1="0" y1="0" x2="34" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="50%" stop-color="#f59e0b"/>
              <stop offset="100%" stop-color="#b45309"/>
            </linearGradient>
          </defs>
          <path d="M17 38L4.5 14.5C2.8 11.2 4 6.8 7.2 4.7C10.1 2.8 13.5 2 17 2C20.5 2 23.9 2.8 26.8 4.7C30 6.8 31.2 11.2 29.5 14.5L17 38Z" fill="url(#${uid}pt)" stroke="#fff7d6" stroke-width="2"/>
          <circle cx="17" cy="13.5" r="5.2" fill="#e11d48" stroke="#fef08a" stroke-width="1.6"/>
          <circle cx="15.3" cy="11.8" r="1.6" fill="#fff" opacity="0.8"/>
        </svg>`
      });

      const bulbsWrap = h('div', { class: 'hub-spin-bulbs', 'aria-hidden': 'true' },
        Array.from({ length: 18 }, (_, i) => {
          const ang = (i * 20 - 90) * Math.PI / 180;
          const bx = 50 + 46.35 * Math.cos(ang);
          const by = 50 + 46.35 * Math.sin(ang);
          return h('span', {
            class: `hub-spin-bulb ${i % 2 === 0 ? 'is-a' : 'is-b'}`,
            style: `left:${bx.toFixed(2)}%; top:${by.toFixed(2)}%;`
          });
        })
      );

      const balPill = h('div', { class: 'hub-spin-wallet' }, [h('span', { html: cpCoinSvg(17), style: 'display:inline-flex;' }), `${num(profile.coins)} CP`]);
      const msgEl = h('div', { class: 'hub-spin-status' }, ['Tap SPIN to watch a short ad & win CP or rare CPF!']);
      const prizeChips = prizes.map((p) => h('span', {
        class: `hub-spin-pchip${p.amount >= 750 || p.type === 'CPF' ? ' is-jackpot' : ''}`
      }, [h('span', { html: p.type === 'CPF' ? cpfGemSvg(14) : cpCoinSvg(14), style: 'display:inline-flex;' }), String(p.amount)]));

      let spinning = false;
      let curDeg = 0;
      const tickTimers = [];
      const clearTicks = () => { while (tickTimers.length) clearTimeout(tickTimers.pop()); };

      const stageEl = h('div', { class: 'hub-spin-stage' });
      const centerBtn = h('button', {
        type: 'button',
        class: 'hub-spin-hub',
        'aria-label': 'Spin the wheel',
        onclick: () => triggerSpin(),
      }, [
        h('span', { class: 'hub-spin-hub__txt' }, ['SPIN']),
      ]);

      stageEl.append(
        h('div', { class: 'hub-spin-aura', 'aria-hidden': 'true' }),
        pointerEl,
        bulbsWrap,
        wheelEl,
        centerBtn,
      );

      const spinNowBtn = h('button', {
        type: 'button',
        class: 'hub-claim hub-claim--spin',
        onclick: () => triggerSpin(),
      });

      const refreshModalBtn = () => {
        if (spinning) return;
        const r = getRemMs();
        if (r > 0) {
          spinNowBtn.disabled = true;
          centerBtn.disabled = true;
          spinNowBtn.textContent = `⏳ Next Spin in ${fmtCd(r)}`;
        } else {
          spinNowBtn.disabled = false;
          centerBtn.disabled = false;
          spinNowBtn.textContent = '🎡 Watch Ad & SPIN NOW';
        }
      };

      async function triggerSpin() {
        if (spinning || getRemMs() > 0) return;
        tap();
        spinning = true;
        spinNowBtn.disabled = true;
        centerBtn.disabled = true;
        prizeChips.forEach(c => c.classList.remove('is-winner'));
        stageEl.classList.remove('is-won');
        spinNowBtn.textContent = '🎬 Loading Reward Video…';
        msgEl.className = 'hub-spin-status';
        msgEl.textContent = 'Watch the short video to unlock your Lucky Spin!';
        try {
          try {
            const fb = await import('./firebase.js?v=20261124-0040');
            const cfg = await fb.adminGetConfig?.().catch(() => null);
            if (cfg?.luckySpinDisabled) {
              spinning = false;
              refreshModalBtn();
              msgEl.textContent = '⏸️ Lucky Spin is temporarily paused by Admin. Please check back soon!';
              return;
            }
          } catch {}
          const ads = await import('./native-ads.js?v=20261124-0100');
          const earned = ads.rewardOn() ? await ads.appReward() : false;
          if (!earned) {
            spinning = false;
            refreshModalBtn();
            msgEl.textContent = 'Finish the full ad to spin the wheel!';
            return;
          }
          const roll = Math.random();
          let total = 0;
          let winIdx = prizes.length - 1;
          for (let i = 0; i < prizes.length; i++) {
            total += prizes[i].weight;
            if (roll < total) { winIdx = i; break; }
          }
          const won = prizes[winIdx];
          const jitter = (Math.random() * (sliceAngle - 18)) - (sliceAngle - 18) / 2;
          const targetMod = (360 - (winIdx * sliceAngle + sliceAngle / 2) + jitter + 360) % 360;
          const curMod = ((curDeg % 360) + 360) % 360;
          const delta = (targetMod - curMod + 360) % 360;
          curDeg += 6 * 360 + delta;

          stageEl.classList.add('is-spinning');
          msgEl.className = 'hub-spin-status is-live';
          msgEl.textContent = '🎡 Wheel is spinning… Good luck!';
          spinNowBtn.textContent = '🎡 Spinning…';
          wheelEl.style.transform = `rotate(${curDeg.toFixed(1)}deg)`;

          // Synchronized decelerating peg clicks + pointer wobble across 4.1s
          clearTicks();
          const totalTicks = 32;
          for (let t = 0; t < totalTicks; t++) {
            const p = t / totalTicks;
            const ms = Math.round(60 + Math.pow(p, 2.35) * 3820);
            tickTimers.push(setTimeout(() => {
              if (!document.body.contains(sModal)) return;
              try { audioManager.play('step'); } catch {}
              pointerEl.classList.remove('is-tick');
              void pointerEl.offsetWidth;
              pointerEl.classList.add('is-tick');
              if (t >= totalTicks - 6) {
                try { navigator.vibrate?.(8); } catch {}
              }
            }, ms));
          }

          tickTimers.push(setTimeout(() => {
            if (!document.body.contains(sModal)) return;
            stageEl.classList.remove('is-spinning');
            stageEl.classList.add('is-won');
            if (won.type === 'CPF') {
              creditCpfReward(won.amount, 'Lucky Spin').then((res) => {
                if (!res?.ok) {
                  const local = getLocalCpfVault();
                  saveLocalCpfVault({ ...local, balance: Number(local.balance || 0) + won.amount });
                }
              });
            } else {
              profile.addCoins(won.amount, { reason: 'Free Lucky Spin' });
            }
            try { localStorage.setItem('chitplay.luckySpin.lastAt', String(Date.now())); } catch {}
            balPill.replaceChildren(
              h('span', { html: won.type === 'CPF' ? cpfGemSvg(17) : cpCoinSvg(17), style: 'display:inline-flex;' }),
              won.type === 'CPF' ? `+${num(won.amount)} CPF reward` : `${num(profile.coins)} CP`
            );
            balPill.classList.remove('is-bump');
            void balPill.offsetWidth;
            balPill.classList.add('is-bump');
            prizeChips[winIdx]?.classList.add('is-winner');
            const isJackpot = won.amount >= 750 || won.type === 'CPF';
            msgEl.className = `hub-spin-status is-win${isJackpot ? ' is-jackpot' : ''}`;
            msgEl.textContent = isJackpot
              ? `🎉 Congratulations! +${num(won.amount)} ${won.type} added to your ${won.type === 'CPF' ? 'Vault' : 'wallet'}!`
              : `🎉 Awesome! You won +${num(won.amount)} CP Coins!`;
            showRewardCelebration(won.amount, won.type, won.type === 'CPF' ? 'CPF Jackpot!' : 'Congratulations!');
            try {
              audioManager.play('victory');
              playCpfEarnSound?.();
              navigator.vibrate?.(isJackpot ? [40, 40, 60, 40, 90] : [30, 40, 60]);
            } catch {}
            import('./confetti.js?v=20261124-0040').then(m => m.confetti?.({ pieces: isJackpot ? 180 : 120, ms: isJackpot ? 2500 : 1900 })).catch(() => {});
            spinning = false;
            refreshModalBtn();
            paintTop();
          }, 4200));
        } catch {
          spinning = false;
          stageEl.classList.remove('is-spinning');
          refreshModalBtn();
          msgEl.textContent = 'Could not load video ad right now. Try again shortly.';
        }
      }

      refreshModalBtn();
      const mTimer = setInterval(() => {
        if (!document.body.contains(spinNowBtn)) { clearInterval(mTimer); clearTicks(); return; }
        refreshModalBtn();
      }, 1000);

      const closeSpinModal = () => {
        if (spinning) return;
        clearInterval(mTimer);
        clearTicks();
        sModal.remove();
        repaint();
      };

      const sModal = h('div', {
        class: 'hub-sheet',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'Free Lucky Spin',
        style: 'z-index:175;',
        onclick: (e) => { if (e.target === sModal) closeSpinModal(); }
      }, [
        h('div', { class: 'hub-sheet__box hub-spin-modal' }, [
          h('div', { class: 'hub-spin-modal__head' }, [
            h('div', { class: 'hub-spin-modal__title-wrap' }, [
              h('span', { class: 'hub-spin-modal__badge' }, ['🎡 LUCKY WHEEL · 2H FREE']),
              h('strong', { class: 'hub-spin-modal__title' }, ['Spin & Win CP / Rare CPF']),
            ]),
            h('button', { type: 'button', class: 'hub-sheet__x', onclick: closeSpinModal }, ['✕']),
          ]),
          h('div', { class: 'hub-spin-modal__bar' }, [
            balPill,
            h('span', { class: 'hub-spin-jackpot-pill' }, ['👑 TOP PRIZE: 1,000 CP']),
          ]),
          stageEl,
          h('div', { class: 'hub-spin-prizes' }, prizeChips),
          msgEl,
          spinNowBtn,
        ])
      ]);
      document.body.append(sModal);
    }

    const spinCard = h('button', {
      type: 'button',
      class: 'hub-bonus-card hub-bonus-card--spin',
      onclick: () => openLuckySpinModal(),
    }, [
      h('div', { class: 'hub-bonus-card__top' }, [
        h('span', { class: 'hub-bonus-card__orb hub-bonus-card__orb--spin', 'aria-hidden': 'true' }, ['🎡']),
        h('span', { class: 'hub-bonus-card__pill hub-bonus-card__pill--spin' }, ['UP TO 1K']),
      ]),
      h('strong', { class: 'hub-bonus-card__title' }, ['Free Lucky Spin']),
      spinSub,
      spinCta,
    ]);

    // 2) Watch Video Ad +300 CP Spotlight Card
    const WATCH_CD_MS = 2 * 60 * 60 * 1000;
    const getWatchRemMs = () => {
      try { return Math.max(0, WATCH_CD_MS - (Date.now() - Number(localStorage.getItem('chitplay.watchEarn.lastAt') || 0))); }
      catch { return 0; }
    };
    const watchRem = getWatchRemMs();
    const vidCta = h('span', { class: 'hub-bonus-card__cta hub-bonus-card__cta--video' });
    const setWatchCtaReady = () => {
      vidCta.replaceChildren(
        document.createTextNode('▶ Watch +300 '),
        h('span', { html: cpCoinSvg(13), style: 'display:inline-flex;' }),
        h('span', { html: cpfGemSvg(13), style: 'display:inline-flex;' }),
      );
    };
    if (watchRem > 0) vidCta.textContent = `⏳ ${fmtCd(watchRem)}`;
    else setWatchCtaReady();
    const vidSub = h('small', { class: 'hub-bonus-card__sub' }, [
      watchRem > 0 ? `Next reward in ${fmtCd(watchRem)}` : 'Short video · 90% CP · 10% CPF'
    ]);
    let vidBusy = false;
    const watchTimer = setInterval(() => {
      if (!document.body.contains(vidCta)) { clearInterval(watchTimer); return; }
      const left = getWatchRemMs();
      if (vidBusy) return;
      if (left > 0) {
        vidCta.textContent = `⏳ ${fmtCd(left)}`;
        vidSub.textContent = `Next reward in ${fmtCd(left)}`;
      } else {
        if (!vidCta.querySelector('svg')) setWatchCtaReady();
        vidSub.textContent = 'Short video · 90% CP · 10% CPF';
      }
    }, 1000);
    const vidCard = h('button', {
      type: 'button',
      class: 'hub-bonus-card hub-bonus-card--video',
      onclick: async () => {
        const waitMs = getWatchRemMs();
        if (vidBusy || waitMs > 0) {
          if (waitMs > 0) vidSub.textContent = `Come back in ${fmtCd(waitMs)}`;
          return;
        }
        tap();
        vidBusy = true;
        vidCard.disabled = true;
        vidCta.textContent = '🎬 Loading…';
        try {
          const ads = await import('./native-ads.js?v=20261124-0100');
          const earned = ads.rewardOn() ? await ads.appReward() : false;
          if (earned) {
            const cpfReward = Math.random() < 0.10;
            if (cpfReward) {
              const res = await creditCpfReward(1, 'Watch & Earn');
              if (!res?.ok) {
                const local = getLocalCpfVault();
                saveLocalCpfVault({ ...local, balance: Number(local.balance || 0) + 1 });
              }
              vidSub.textContent = '🎉 +1 CPF added to your Vault!';
              showRewardCelebration(1, 'CPF', 'Congratulations!');
            } else {
              profile.addCoins(300, { reason: 'Watch Video Ad' });
              vidSub.textContent = '🎉 +300 CP added!';
              showRewardCelebration(300, 'CP');
            }
            try { localStorage.setItem('chitplay.watchEarn.lastAt', String(Date.now())); } catch {}
            try { audioManager.play('victory'); playCpfEarnSound?.(); navigator.vibrate?.([25, 35, 55]); } catch {}
            import('./confetti.js?v=20261124-0040').then(m => m.confetti?.({ pieces: 85, ms: 1500 })).catch(() => {});
            vidCta.textContent = `⏳ ${fmtCd(WATCH_CD_MS)}`;
            repaint();
          } else {
            setWatchCtaReady();
            vidCard.disabled = false;
            vidBusy = false;
          }
        } catch {
          setWatchCtaReady();
          vidCard.disabled = false;
          vidBusy = false;
        }
      }
    }, [
      h('div', { class: 'hub-bonus-card__top' }, [
        h('span', { class: 'hub-bonus-card__orb hub-bonus-card__orb--video', 'aria-hidden': 'true' }, ['🎬']),
        h('span', { class: 'hub-bonus-card__pill hub-bonus-card__pill--video' }, [
          h('span', { html: cpCoinSvg(13), style: 'display:inline-flex;' }),
          h('span', { html: cpfGemSvg(13), style: 'display:inline-flex;' }),
        ]),
      ]),
      h('strong', { class: 'hub-bonus-card__title' }, ['Watch & Earn']),
      vidSub,
      vidCta,
    ]);

    return h('div', { class: 'hub-bonus-grid' }, [spinCard, vidCard]);
  };

  return h('section', { class: 'hub-daily' }, [
    buildBonusGrid(),
  ].filter(Boolean));
}

function buildPromoRedeemCard(onRedeemed = null) {
  const inp = h('input', {
    type: 'text',
    class: 'hub-promo-box__input',
    placeholder: 'Enter Promo Code · e.g. CHITPLAY',
    maxlength: '24',
    autocomplete: 'off',
    autocapitalize: 'characters',
  });
  const note = h('div', { class: 'hub-promo-box__note', role: 'status' });
  const btn = h('button', {
    type: 'button',
    class: 'hub-promo-box__btn',
    onclick: async () => {
      tap();
      const raw = inp.value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (!raw || raw.length < 3) {
        note.className = 'hub-promo-box__note is-err';
        note.textContent = 'Enter a valid promo code first.';
        inp.focus();
        return;
      }
      const localKey = `chitplay.promo.used.${raw}`;
      try {
        if (localStorage.getItem(localKey) === '1') {
          note.className = 'hub-promo-box__note is-err';
          note.textContent = 'You already redeemed this promo code!';
          return;
        }
      } catch {}
      btn.disabled = true;
      btn.textContent = 'Checking…';
      note.className = 'hub-promo-box__note';
      note.textContent = '';
      try {
        const fb = await import('./firebase.js?v=20261124-0040');
        const u = fb.currentUser?.() || await fb.ready?.().catch(() => null);
        const a = account();
        const uid = u?.uid || a?.uid || '';
        const precheck = await fb.canRedeemPromoCode?.(uid, raw);
        if (!precheck?.ok) {
          note.className = 'hub-promo-box__note is-err';
          note.textContent = `⚠️ ${precheck?.error || 'Invalid or expired promo code.'}`;
          btn.disabled = false;
          btn.textContent = '🎁 Redeem';
          return;
        }
        btn.textContent = '🎬 Loading optional ad…';
        try {
          const ads = await import('./native-ads.js?v=20261124-0100');
          if (ads.rewardOn?.()) {
            const attempt = await ads.appRewardWithTimeout?.(4500);
            if (attempt?.played && !attempt.earned) {
              note.className = 'hub-promo-box__note is-err';
              note.textContent = 'Watch the full ad to redeem this promo code.';
              btn.disabled = false;
              btn.textContent = '🎁 Redeem';
              return;
            }
          }
        } catch {}
        btn.textContent = 'Redeeming…';
        const res = await fb.redeemPromoCode?.(uid, raw);
        if (!res?.ok) {
          note.className = 'hub-promo-box__note is-err';
          note.textContent = `⚠️ ${res?.error || 'Invalid or expired promo code.'}`;
          btn.disabled = false;
          btn.textContent = '🎁 Redeem';
          return;
        }
        try { localStorage.setItem(localKey, '1'); } catch {}
        if (res.type === 'cpf') {
          const v = getLocalCpfVault();
          saveLocalCpfVault({ ...v, balance: res.newCpfBalance ?? (Number(v.balance || 0) + res.amount) });
          window.dispatchEvent(new CustomEvent('chitplay:cpf-changed'));
          note.className = 'hub-promo-box__note is-ok';
          note.textContent = `🎉 Code ${res.code} redeemed! +${num(res.amount)} CPF added to your Vault!`;
          showRewardCelebration(res.amount, 'CPF', 'Congratulations!');
        } else {
          profile.addCoins(res.amount, { reason: `Promo Code ${res.code}` });
          window.dispatchEvent(new CustomEvent('chitplay:coins-changed'));
          note.className = 'hub-promo-box__note is-ok';
          note.textContent = `🎉 Code ${res.code} redeemed! +${num(res.amount)} CP Coins added!`;
          showRewardCelebration(res.amount, 'CP');
        }
        inp.value = '';
        try { audioManager.play('victory'); playCpfEarnSound?.(); navigator.vibrate?.([30, 40, 70]); } catch {}
        import('./confetti.js?v=20261124-0040').then(m => m.confetti?.({ pieces: 140, ms: 2100 })).catch(() => {});
        btn.disabled = false;
        btn.textContent = '🎁 Redeem';
        setTimeout(() => onRedeemed?.(res), 1800);
      } catch {
        note.className = 'hub-promo-box__note is-err';
        note.textContent = 'Network error. Please try again.';
        btn.disabled = false;
        btn.textContent = '🎁 Redeem';
      }
    }
  }, ['🎁 Redeem']);

  return h('div', { class: 'hub-promo-box' }, [
    h('div', { class: 'hub-promo-box__head' }, [
      h('strong', {}, ['🎟️ Redeem Promo Code']),
    ]),
    h('div', { class: 'hub-promo-box__row' }, [inp, btn]),
    note,
  ]);
}

function dailyPopup(repaint) {
  const l = profile.login;
  if (l.claimed) return;
  const close = () => { sheet.remove(); repaint(); };
  const sheet = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Daily reward', onclick: (e) => { if (e.target === sheet) close(); } }, [
    h('div', { class: 'hub-sheet__box hub-sheet__box--daily' }, [
      h('button', { type: 'button', class: 'hub-sheet__x hub-daily-pop__x', 'aria-label': 'Close', onclick: close }, ['✕']),
      h('div', { class: 'hub-gift-wrap', 'aria-hidden': 'true' }, [
        h('div', { class: 'hub-gift-glow' }),
        h('div', { class: 'hub-gift' }, [l.day === 7 ? '👑' : '🎁']),
      ]),
      h('span', { class: 'hub-daily-pop__pill' }, [`🔥 DAY ${l.day} OF 7 STREAK`]),
      h('h2', { class: 'hub-gift__title' }, [l.day === 7 ? 'Grand Day 7 Bonus!' : `Day ${l.day} Daily Reward`]),
      h('p', { class: 'hub-gift__sub' }, [l.day === 7 ? 'A full 7-day streak! Claim your biggest coin chest.' : 'Log in daily to climb the streak and unlock the Day 7 Grand Bonus!']),
      renderDaysTrack(l, () => claimToday(() => close())),
      h('button', { type: 'button', class: 'hub-claim hub-claim--big hub-claim--shimmer', onclick: () => claimToday(() => close()) }, [`🎁 Claim +${l.coins} 🪙`]),
    ]),
  ]);
  document.body.append(sheet);
}

function meChip(onOpen) {
  const rp = rankProgress();
  return h('button', { type: 'button', class: 'hub-me', 'aria-label': `Your profile: ${profile.name}, level ${myLevel()}, ${profile.coins} coins`, onclick: onOpen }, [
    h('span', { class: 'hub-me__face', html: face() }),
    h('span', { class: 'hub-me__text' }, [
      h('strong', {}, [profile.name]),
      h('small', {}, [`${rp.icon} Lv ${myLevel()}`]),
    ]),
  ]);
}

function idLine() {
  const a = account();
  if (!a) return null;
  const m = genderMark(a.gender);
  const b = h('button', { type: 'button', class: 'hub-idline', 'aria-label': `Your ChitPlay ID ${a.id}, tap to copy`, onclick: async () => { tap(); try { await navigator.clipboard.writeText(a.id); b.lastChild.textContent = ' ✓ copied'; } catch { /* fine */ } } }, [
    `${flagOf(a.country)} `, h('span', { style: `color:${m.color}` }, [m.icon]), ` ID ${a.id}`, h('small', {}, [' · copy']),
  ]);
  return b;
}

const LEAGUE_KEY = 'chitplay.league.v1';
const LEAGUE_PLAYERS_POOL = [
  { name: 'Aarav Sharma', cpid: 'CP39102941', country: 'IN', gender: 'm', level: 8 },
  { name: 'Diya Patel', cpid: 'CP84920194', country: 'IN', gender: 'f', level: 12 },
  { name: 'Kabir Verma', cpid: 'CP10293847', country: 'IN', gender: 'm', level: 6 },
  { name: 'Meera Sen', cpid: 'CP58291038', country: 'IN', gender: 'f', level: 9 },
  { name: 'Rohan Gupta', cpid: 'CP29103847', country: 'IN', gender: 'm', level: 11 },
  { name: 'Isha Nair', cpid: 'CP94820193', country: 'IN', gender: 'f', level: 5 },
  { name: 'Arjun Rao', cpid: 'CP49201948', country: 'IN', gender: 'm', level: 14 },
  { name: 'Sana Khan', cpid: 'CP84019284', country: 'IN', gender: 'f', level: 7 },
  { name: 'Vihaan Joshi', cpid: 'CP19382019', country: 'IN', gender: 'm', level: 10 },
  { name: 'Anaya Roy', cpid: 'CP74920193', country: 'IN', gender: 'f', level: 4 },
  { name: 'Elena Petrova', cpid: 'CP59382014', country: 'RU', gender: 'f', level: 13 },
  { name: 'Mateo Garcia', cpid: 'CP72019483', country: 'ES', gender: 'm', level: 9 },
  { name: 'Lucas Silva', cpid: 'CP61029482', country: 'BR', gender: 'm', level: 7 },
  { name: 'Chloe Martin', cpid: 'CP84029183', country: 'FR', gender: 'f', level: 8 },
];
const LEAGUE_PRIZE = [150, 90, 50];
const WEEK = 7 * 24 * 3600 * 1000;
function weekStart(t = Date.now()) {
  const d = new Date(t); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
function leagueRivals(week, share, scale = 1) {
  // Hourly score progression bucket (updates realistic rival points each hour)
  const hourBucket = Math.floor(Date.now() / (3600 * 1000));
  let n = (Math.floor(week / 1000) % 2147483646) + 1 + (hourBucket % 7919);
  const rnd = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  const pool = LEAGUE_PLAYERS_POOL.slice();
  return Array.from({ length: 9 }, (_, i) => {
    const p = pool.splice(Math.floor(rnd() * pool.length), 1)[0] || { name: `Player ${i+1}`, cpid: `CP${10000000 + i}`, country: 'IN', gender: 'm', level: 5 };
    const goal = Math.round(150 + rnd() * rnd() * 2600 + i * 20);
    const pace = 0.7 + rnd() * 0.6;
    return { ...p, pts: Math.round(goal * scale * Math.min(1, share ** pace)) };
  });
}
function leagueNow() {
  const week = weekStart();
  let s = null;
  try { s = JSON.parse(localStorage.getItem(LEAGUE_KEY)); } catch { /* new */ }
  const points = rankProgress().points;
  let reward = null;
  if (!s || s.week !== week) {
    if (s && s.week < week) {
      const was = leagueTable(s.week, 1, Math.max(0, (s.end ?? points) - s.start), leagueScale(s));
      const place = was.findIndex(x => x.me) + 1;
      if (place >= 1 && place <= 3 && !s.paid) { reward = { place, coins: LEAGUE_PRIZE[place - 1] }; try { profile.addCoins(reward.coins); } catch { /* fine */ } }
    }
    s = { week, start: points, startAt: Date.now(), paid: false, last: reward };
  }
  s.end = points;
  try { localStorage.setItem(LEAGUE_KEY, JSON.stringify(s)); } catch { /* fine */ }
  const from = Math.max(week, s.startAt || week), span = Math.max(1, week + WEEK - from);
  const share = Math.min(1, Math.max(0, (Date.now() - from) / span));
  const weekShare = Math.min(1, Math.max(0, (Date.now() - week) / WEEK));
  return { table: leagueTable(week, share, Math.max(0, points - s.start), leagueScale(s)), share: weekShare, last: s.last, reward, week };
}
const leagueScale = (s) => Math.max(0.15, Math.min(1, (s.week + WEEK - Math.max(s.week, s.startAt || s.week)) / WEEK));
function leagueTable(week, share, mine, scale = 1) {
  return [...leagueRivals(week, share, scale), { name: profile.name || 'You', me: true, pts: mine }].sort((a, b) => b.pts - a.pts || (a.me ? -1 : 1));
}
function leagueCard(repaint) {
  const L = leagueNow();
  const place = L.table.findIndex(x => x.me) + 1;
  const daysLeft = Math.max(1, Math.ceil((1 - L.share) * 7));
  if (L.reward) setTimeout(() => { import('./confetti.js?v=20261124-0040').then(m => m.confetti({ pieces: 140, ms: 2400 })).catch(() => {}); }, 300);
  const won = L.reward || L.last;
  return h('button', { type: 'button', class: 'hub-league', onclick: () => { tap(); openLeague(repaint); } }, [
    h('span', { class: 'hub-league__medal', 'aria-hidden': 'true' }, [place <= 3 ? ['🥇', '🥈', '🥉'][place - 1] : '🏆']),
    h('span', { class: 'hub-league__text' }, [
      h('strong', {}, [`Weekly league: #${place} of 10`]),
      h('small', {}, [won ? `Last week #${won.place}: +${won.coins} coins!` : place <= 3 ? `In the prizes · ${daysLeft} day${daysLeft > 1 ? 's' : ''} left` : `${num(L.table[2].pts - L.table[place - 1].pts + 1)} points to the top 3 · ${daysLeft}d left`]),
    ]),
    h('span', { class: 'hub-league__go', 'aria-hidden': 'true' }, ['›']),
  ]);
}
function openLeague(repaint) {
  const L = leagueNow();
  const close = () => { sheet.remove(); repaint(); };
  const sheet = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Weekly league', onclick: (e) => { if (e.target === sheet) close(); } }, [
    h('div', { class: 'hub-sheet__box' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', { class: 'hub-sheet__who' }, [
          h('strong', { class: 'hub-league__title' }, ['🏆 Weekly League']),
          h('small', { class: 'hub-sheet__note' }, ['Compete with real ChitPlay players · points you earn this week'])
        ]),
        h('button', { type: 'button', class: 'hub-sheet__x', 'aria-label': 'Close', onclick: close }, ['✕']),
      ]),
      h('p', { class: 'hub-league__prizes' }, ['Top 3 at the end of the week win coins: 🥇 150 · 🥈 90 · 🥉 50']),
      h('ol', { class: 'hub-league__list' }, L.table.map((p, i) => {
        const photo = p.me
          ? (profile.photo || localStorage.getItem('chitplay.photo'))
          : (p.cpid ? localStorage.getItem(`chitplay.avatar.cache.${p.cpid}`) : null);

        const avatarEl = h('div', { class: 'hub-league-avatar-wrap' }, [
          photo
            ? h('img', { class: 'hub-league-avatar-img', src: photo, alt: '' })
            : h('span', { class: 'hub-league-avatar-init' }, [(p.name || '?')[0].toUpperCase()])
        ]);

        const item = h('li', {
          class: `${p.me ? 'me' : ''}${i < 3 ? ' top' : ''} hub-league-item`,
          style: p.me ? '' : 'cursor: pointer;',
          onclick: () => {
            if (p.me) return;
            import('./profile-modal.js?v=20261124-0040').then(m => m.openUserProfileModal(p));
          }
        }, [
          h('span', { class: 'hub-league__pos' }, [i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1)]),
          avatarEl,
          h('div', { class: 'hub-league-player-info' }, [
            h('span', { class: 'hub-league__name' }, [
              p.me ? `${p.name} (You)` : `${flagOf(p.country || 'IN')} ${p.name}`
            ]),
            !p.me && p.cpid ? h('small', { class: 'hub-league-cpid' }, [p.cpid]) : null,
          ]),
          h('span', { class: 'hub-league__pts' }, [num(p.pts)]),
        ]);
        return item;
      })),
      h('p', { class: 'hub-sheet__note' }, ['Tap any player to view their profile. A new league starts every Monday.']),
    ]),
  ]);
  document.body.append(sheet);
}

function gamesBlock(st, open) {
  const list = GAMES.filter(g => (st.plays?.[g.slug] || 0) > 0).sort((a, b) => (st.plays[b.slug] || 0) - (st.plays[a.slug] || 0));
  if (!list.length) return null;
  return h('section', { class: 'hub-pblock' }, [
    h('h3', { class: 'hub-pblock__title' }, [`🎮 Your games`, h('small', {}, [`${list.length} played`])]),
    h('div', { class: 'hub-mygames' }, list.map((g) => {
      const plays = st.plays[g.slug] || 0, wins = st.wins?.[g.slug] || 0, best = bestOf(g.slug);
      return h('button', { type: 'button', class: 'hub-mygame', style: `--accent:${g.accent}`, onclick: () => { tap(); open(g); } }, [
        h('span', { class: 'hub-mygame__logo', 'aria-hidden': 'true', html: logoSvg(g, 40) }),
        h('span', { class: 'hub-mygame__name' }, [g.name, h('small', {}, [`${num(plays)} played · ${num(wins)} won${best ? ` · best ${num(best)}` : ''}`])]),
        h('span', { class: 'hub-mygame__rate', 'aria-label': `${Math.round((wins / plays) * 100)}% won` }, [`${Math.round((wins / plays) * 100)}%`]),
      ]);
    })),
  ]);
}
function trophiesBlock() {
  const all = achievementList();
  if (!all.length) return null;
  const done = all.filter(a => a.done).length;
  const sorted = [...all.filter(a => a.done), ...all.filter(a => !a.done)];
  const tile = (a) => h('div', { class: `hub-trophy${a.done ? ' hub-trophy--done' : ''}`, style: `--tier:${TIERS[a.tier]?.color || '#888'}`, title: a.hint }, [
    h('span', { class: 'hub-trophy__icon', 'aria-hidden': 'true' }, [a.done ? a.icon : '🔒']),
    h('strong', {}, [a.name]),
    h('small', {}, [a.done ? `${TIERS[a.tier]?.name || ''} ✓` : a.hint]),
  ]);
  const first = sorted.slice(0, done + 9);
  const grid = h('div', { class: 'hub-trophies' }, first.map(tile));
  const more = sorted.length > first.length ? h('button', { type: 'button', class: 'hub-more', onclick: (e) => { tap(); grid.replaceChildren(...sorted.map(tile)); e.currentTarget.remove(); } }, [`Show all ${sorted.length}`]) : null;
  return h('section', { class: 'hub-pblock' }, [
    h('h3', { class: 'hub-pblock__title' }, ['🏅 Trophies', h('small', {}, [`${done}/${all.length}`])]),
    grid,
    more,
  ]);
}

function safetyBlock() {
  const list = h('div', { class: 'hub-fr__list' }, [h('p', { class: 'hub-sheet__note' }, ['Loading blocked players…'])]);
  (async () => {
    try {
      const fb = await import('./firebase.js?v=20261124-0040');
      if (!fb.currentUser()) await fb.ready();
      const ids = await fb.blockedIds();
      const people = (await Promise.all(ids.map(uid => fb.userById(uid).catch(() => null)))).filter(Boolean);
      if (!people.length) { list.replaceChildren(h('p', { class: 'hub-sheet__note' }, ['No blocked players.'])); return; }
      list.replaceChildren(...people.map(p => {
        const mark = genderMark(p.gender);
        const btn = h('button', { type: 'button', class: 'hub-fr__yes' }, ['Unblock']);
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            await fb.unblock(p.uid);
            if (p.cpid) unblockUser(p.cpid);
            if (p.uid) unblockUser(p.uid);
            btn.closest('.hub-fr__item')?.remove();
          } catch { btn.disabled = false; }
        });
        return h('div', { class: 'hub-fr__item' }, [
          h('span', { class: 'hub-fr__who' }, [
            h('strong', {}, [`${flagOf(p.country)} ${p.name} `, h('span', { style: `color:${mark.color}` }, [mark.icon])]),
            h('small', {}, [p.cpid]),
          ]),
          btn,
        ]);
      }));
    } catch {
      list.replaceChildren(h('p', { class: 'hub-sheet__note' }, ['Blocked players are unavailable while offline.']));
    }
  })();
  return h('section', { class: 'hub-pblock' }, [
    h('h3', { class: 'hub-pblock__title' }, ['🛡️ Safety']),
    h('p', { class: 'hub-sheet__note' }, ['Blocked players cannot send requests or messages to you.']),
    list,
  ]);
}

export function showLegalModal(title, text) {
  tap();
  const items = Array.isArray(text) ? text : [text];
  const content = items.map(item => {
    const str = String(item || '');
    const idx = str.indexOf(':');
    if (idx > 0 && idx < 42) {
      return h('div', { class: 'hub-legal-card' }, [
        h('strong', { class: 'hub-legal-card__title' }, [str.slice(0, idx).trim()]),
        h('p', { class: 'hub-legal-card__body' }, [str.slice(idx + 1).trim()]),
      ]);
    }
    return h('div', { class: 'hub-legal-card' }, [
      h('p', { class: 'hub-legal-card__body' }, [str]),
    ]);
  });
  const modal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, style: 'z-index: 160;' }, [
    h('div', { class: 'hub-sheet__box', style: 'max-height:85vh; overflow-y:auto;' }, [
      h('div', { class: 'hub-sheet__head', style: 'margin-bottom:10px;' }, [
        h('strong', { class: 'hub-league__title' }, [title]),
        h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
      ]),
      ...content,
      h('button', { type: 'button', class: 'hub-onb__guest', style: 'width:100%; margin-top:14px; padding:12px;', onclick: () => modal.remove() }, ['✓ Close']),
    ]),
  ]);
  document.body.append(modal);
}

export function showAboutModal() {
  tap();
  const modal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'About ChitPlay' }, [
    h('div', { class: 'hub-sheet__box', style: 'max-height:88vh; overflow-y:auto; text-align:center; padding:22px 18px;' }, [
      h('div', { class: 'hub-sheet__head', style: 'margin-bottom:12px;' }, [
        h('strong', { class: 'hub-league__title', style: 'font-size:19px; display:flex; align-items:center; gap:8px;' }, ['✨ About ChitPlay']),
        h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
      ]),
      h('div', { style: 'font-size:38px; margin:8px 0;' }, ['🎮']),
      h('h2', { style: 'font-size:20px; font-weight:900; margin:0 0 4px; color:#fff;' }, ['ChitPlay Android Edition']),
      h('p', { style: 'font-size:12px; color:rgba(255,255,255,0.7); margin:0 0 10px; font-weight:600;' }, ['Android Version 1.0.0 (First Android Release) · 45 Games · 1v1 Arena Battles · Real-Time Chat & Gifting']),
      h('div', { style: 'display:flex; flex-wrap:wrap; gap:6px; justify-content:center; margin-bottom:14px;' }, [
        h('span', { style: 'font:700 11px system-ui; padding:3px 8px; border-radius:999px; background:rgba(255,210,122,0.15); color:#ffd27a;' }, ['🕹️ 15 3D Arcade']),
        h('span', { style: 'font:700 11px system-ui; padding:3px 8px; border-radius:999px; background:rgba(56,189,248,0.15); color:#38bdf8;' }, ['♟️ 10 Board Classics']),
        h('span', { style: 'font:700 11px system-ui; padding:3px 8px; border-radius:999px; background:rgba(244,114,182,0.15); color:#f472b6;' }, ['♠️ 3 Card Games']),
        h('span', { style: 'font:700 11px system-ui; padding:3px 8px; border-radius:999px; background:rgba(74,222,128,0.15); color:#4ade80;' }, ['🎲 2 Dice Games']),
        h('span', { style: 'font:700 11px system-ui; padding:3px 8px; border-radius:999px; background:rgba(168,85,247,0.15); color:#c084fc;' }, ['🎉 6 Party Games']),
        h('span', { style: 'font:700 11px system-ui; padding:3px 8px; border-radius:999px; background:rgba(251,146,60,0.15); color:#fb923c;' }, ['🧩 9 Brain Puzzles']),
      ]),

      // Founder & Developer Card
      h('div', { style: 'background:rgba(255,255,255,0.06); border:1px solid rgba(255,210,122,0.3); border-radius:14px; padding:12px; margin-bottom:14px; text-align:left;' }, [
        h('div', { style: 'display:flex; align-items:center; gap:10px;' }, [
          h('span', { style: 'font-size:26px;' }, ['👨‍💻']),
          h('div', {}, [
            h('strong', { style: 'display:block; font-size:14px; color:#ffd27a;' }, ['Founder & Lead Developer']),
            h('span', { style: 'font-size:15px; font-weight:800; color:#fff;' }, ['Mr. Avinash']),
          ])
        ]),
        h('p', { style: 'font-size:11.5px; color:rgba(255,255,255,0.8); margin:8px 0 0; line-height:1.4;' }, [
          'Dedicated to crafting lightning-fast, lightweight, and engaging mobile entertainment without intrusive subscriptions.'
        ]),
      ]),

      // Social Links & Community Support
      h('div', { style: 'display:flex; flex-direction:column; gap:8px; margin-bottom:16px;' }, [
        h('a', {
          href: 'https://www.instagram.com/chitplaygame?avpt=MW1najBuZHdhN3hqNg==',
          target: '_blank',
          class: 'hub-onb__guest',
          style: 'text-decoration:none; display:flex; align-items:center; justify-content:center; gap:8px; font-weight:800; background:linear-gradient(135deg, #833ab4, #fd1d1d, #fcb045); color:#fff; border:none; padding:12px; border-radius:12px;'
        }, ['📸 Follow on Instagram: @chitplaygame']),
        h('a', {
          href: 'https://youtube.com/@chitplaygame?si=O-g1re4x0eBXzbeI',
          target: '_blank',
          class: 'hub-onb__guest',
          style: 'text-decoration:none; display:flex; align-items:center; justify-content:center; gap:8px; font-weight:800; background:linear-gradient(135deg, #e50914, #b20710); color:#fff; border:none; padding:12px; border-radius:12px;'
        }, ['▶️ Subscribe on YouTube: @chitplaygame']),
        h('a', {
          href: 'mailto:finedge360official@gmail.com?subject=ChitPlay%20Support%20%26%20Feedback',
          class: 'hub-onb__guest',
          style: 'text-decoration:none; display:flex; align-items:center; justify-content:center; gap:8px; font-weight:700; background:rgba(255,255,255,0.1); color:#fff; border:1px solid rgba(255,255,255,0.2); padding:10px; border-radius:12px;'
        }, ['✉️ Support: finedge360official@gmail.com']),
      ]),

      // Google Play Store Compliance & Policy Highlights
      h('div', { style: 'background:rgba(0,0,0,0.28); border:1px solid rgba(123,241,168,0.22); border-radius:14px; padding:12px 13px; text-align:left; font-size:12px; line-height:1.55; color:rgba(255,255,255,0.88);' }, [
        h('strong', { style: 'color:#7bf1a8; display:block; margin-bottom:6px; font-size:13px;' }, ['🛡️ Trust, Privacy & Policy Standards']),
        h('p', { style: 'margin:4px 0;' }, ['• 🔒 Guest-First & Local CP Coins: CP Coins & casual chats stay on your phone; Google Sync safely backs up your CP ID, Showcase & CPF Vault.']),
        h('p', { style: 'margin:4px 0;' }, ['• 💎 ChitPlay Future Coin (CPF): ChitPlay\'s main virtual in-app coin — currently used for 1v1 CPF Battles and Smart Match Filters (Country or Gender) in the Arena.']),
        h('p', { style: 'margin:4px 0;' }, ['• 🤖 Transparent AI Rivals: AI companions are clearly labeled and 18+ for instant casual 1v1 matching.']),
        h('p', { style: 'margin:4px 0;' }, ['• 🚫 Zero-Tolerance Safety & AdMob: Instant block/report tools and full compliance with Google Advertising & Families Policies.']),
      ]),

      h('button', { type: 'button', class: 'hub-onb__guest', style: 'width:100%; margin-top:14px; padding:12px;', onclick: () => modal.remove() }, ['✓ Close'])
    ])
  ]);
  document.body.append(modal);
}

function accountBlock() {
  const a = account();
  const note = h('p', { class: 'hub-sheet__note', role: 'status' });
  const isGoogle = a?.provider === 'google';

  const syncCard = isGoogle
    ? h('div', { style: 'display:flex; flex-direction:column; gap:8px; padding:12px 14px; border-radius:14px; background:rgba(74,222,128,0.12); border:1px solid rgba(74,222,128,0.35); margin-bottom:12px;' }, [
        h('div', { style: 'display:flex; align-items:center; justify-content:space-between; gap:10px;' }, [
          h('div', { style: 'min-width:0;' }, [
            h('strong', { style: 'display:block; color:#86efac; font:800 13.5px system-ui,sans-serif;' }, ['✓ Profile Synced with Google']),
            h('small', { style: 'display:block; color:#fff; font:700 12px system-ui,sans-serif; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; margin-top:2px;' }, [`📧 ${a?.email || 'Google Account'}`]),
          ]),
          h('button', {
            type: 'button',
            class: 'hub-acct__link',
            style: 'flex:none; padding:7px 12px; border-radius:10px; background:rgba(255,255,255,0.12); font-weight:800;',
            onclick: async () => {
              note.textContent = 'Syncing with Google Cloud…';
              try {
                const fb = await import('./firebase.js?v=20261124-0040');
                const u = fb.currentUser() || await fb.ready();
                if (u) {
                  const syncedEmail = a?.email || u.email || u.providerData?.[0]?.email || null;
                  const gifts = JSON.parse(localStorage.getItem('chitplay.gifts.received.me') || '{}');
                  const photo = localStorage.getItem('chitplay.photo') || '';
                  const res = await fb.saveCloudAccountState?.(u.uid, {
                    email: syncedEmail, cpid: a?.id, name: a?.name, age: a?.age, gender: a?.gender, country: a?.country,
                    level: myLevel().level, coins: profile.coins, giftShowcase: gifts, photo
                  });
                  if (res?.reason === 'email-locked') {
                    note.textContent = `⚠️ Already permanently synced with ${res.existingEmail}.`;
                  } else {
                    note.textContent = `✓ Synced to ${syncedEmail || 'Google'} (ID: ${a?.id || ''})`;
                  }
                }
              } catch { note.textContent = 'Sync failed. Check internet connection.'; }
            }
          }, ['🔄 Sync'])
        ]),
        h('p', { style: 'margin:0; color:rgba(255,255,255,0.78); font:600 11.5px/1.35 system-ui,sans-serif;' }, [
          `🔒 Permanently locked to ${a?.email || 'your Google email'} (${a?.id || ''}). Email cannot be changed once synced. Only 1 phone can stay logged in at a time.`
        ]),
      ])
    : h('div', { style: 'padding:12px 14px; border-radius:14px; background:rgba(255,210,122,0.1); border:1px solid rgba(255,210,122,0.35); margin-bottom:12px;' }, [
        h('strong', { style: 'display:block; color:#ffe082; font:800 13.5px system-ui,sans-serif; margin-bottom:4px;' }, ['☁️ Sync Guest Profile with Google']),
        h('p', { style: 'margin:0 0 10px; color:rgba(255,255,255,0.78); font:600 12px/1.35 system-ui,sans-serif;' }, ['Link your Guest ID, CP Coins & Gift Showcase with Google to open this exact profile on any phone.']),
        h('button', {
          type: 'button',
          style: 'width:100%; display:flex; align-items:center; justify-content:center; gap:8px; padding:10px 14px; border-radius:12px; border:0; background:#fff; color:#18181b; font:800 13.5px system-ui,sans-serif; cursor:pointer;',
          onclick: async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            try {
              const res = await syncGuestWithGoogle((msg) => { note.textContent = msg; });
              if (!res?.ok) btn.disabled = false;
            } catch (err) {
              btn.disabled = false;
              try {
                const fb = await import('./firebase.js?v=20261124-0040');
                note.textContent = fb.authError(err);
              } catch { note.textContent = 'Could not link Google right now.'; }
            }
          }
        }, [
          h('span', { style: 'display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; border-radius:50%; background:linear-gradient(135deg,#ea4335,#fbbc05,#34a853,#4285f4); color:#fff; font:900 11px system-ui,sans-serif;' }, ['G']),
          'Sync Guest Profile with Google'
        ])
      ]);

  const logout = h('button', { type: 'button', class: 'hub-acct__logout' }, ['Log out']);
  logout.addEventListener('click', async () => {
    const ok = await showChitPlayConfirm({
      title: 'Log out of ChitPlay?',
      text: 'Log out on this phone? Local chat history and cached data on this phone will be cleared; your server profile stays saved.',
      icon: '🚪',
      confirmText: 'Log Out',
    });
    if (!ok) return;
    logout.disabled = true; note.textContent = 'Logging out…';
    try {
      const fb = await import('./firebase.js?v=20261124-0040');
      await fb.fullLogOut();
      forgetAccount();
      location.reload();
    } catch {
      logout.disabled = false;
      note.textContent = 'Could not log out. Check your connection and try again.';
    }
  });
  const type = h('input', { class: 'hub-onb__input hub-acct__confirm', maxlength: '20', autocomplete: 'off', placeholder: a ? `Type DELETE ${a.id}` : 'Type DELETE', 'aria-label': 'Account deletion confirmation' });
  const del = h('button', { type: 'button', class: 'hub-acct__del', disabled: true }, ['Delete account permanently']);
  type.addEventListener('input', () => { del.disabled = type.value.trim().toUpperCase() !== (a ? `DELETE ${a.id}` : 'DELETE'); });
  del.addEventListener('click', async () => {
    tap();
    const ok = await showChitPlayConfirm({
      title: 'Permanently Delete Account?',
      text: 'Final warning: this permanently removes your profile, ID, friends and sent messages from our servers. This cannot be undone.',
      icon: '⚠️',
      confirmText: 'Delete Forever',
      danger: true,
    });
    if (del.disabled || !ok || !a?.id || type.value.trim().toUpperCase() !== `DELETE ${a.id}`) return;
    del.disabled = true; note.textContent = 'Deleting…';
    try {
      const fb = await import('./firebase.js?v=20261124-0040');
      const u = fb.currentUser() || await fb.ready();
      if (u) await fb.deleteAccount();
      await fb.fullLogOut?.().catch(() => {});
    } catch (e) {
      del.disabled = false;
      note.textContent = 'Could not delete: check your internet and try again.';
      return;
    }
    forgetAccount();
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('chitplay.')) keys.push(k);
      }
      keys.forEach(k => localStorage.removeItem(k));
      sessionStorage.clear();
    } catch {}
    note.textContent = '✓ Account permanently deleted. Returning to registration…';
    setTimeout(() => location.reload(), 700);
  });
  const adminSlot = h('div', { style: 'margin-bottom:8px;' });
  import('./admin.js').then(async m => {
    const acc = await m.getAdminAccess(a?.email);
    if (acc?.isAdmin && document.body.contains(adminSlot)) {
      adminSlot.replaceChildren(h('button', {
        type: 'button',
        class: 'hub-claim',
        style: 'width:100%; background:linear-gradient(135deg,#0284c7,#7c3aed);',
        onclick: () => m.openAdminDashboard(),
      }, [`🛡️ ${acc.role} Control Panel`]));
    }
  }).catch(() => {});

  return h('section', { class: 'hub-pblock hub-acct' }, [
    h('h3', { class: 'hub-pblock__title' }, ['⚙️ Account']),
    adminSlot,
    syncCard,
    h('div', { class: 'hub-acct__links' }, [
      h('button', { type: 'button', class: 'hub-acct__link', onclick: () => showLegalModal('🛡️ Privacy Policy', [
        '🔒 Privacy First: ChitPlay is guest-first. Your CP Coins, profile preferences, and casual chat history stay locally on your phone.',
        '☁️ Google Profile Sync: If you link Google, your unique CP ID, Gift Showcase, and ChitPlay Future Coin (CPF) Vault are synced safely so you can recover them across devices.',
        '📢 Google Mobile Ads (AdMob): ChitPlay shows banner, interstitial, and rewarded video ads via Google AdMob in line with Google Advertising Policies.',
        '💬 Real-Time Multiplayer & P2P Chat: 1v1 Arena matches and casual chats are delivered directly peer-to-peer without central chat harvesting.',
        '🚫 Safety & Blocking: You can mute, block, or report any player anytime. Blocked users are immediately prevented from messaging or inviting you.'
      ]) }, ['Privacy Policy']),
      h('button', { type: 'button', class: 'hub-acct__link', onclick: () => showLegalModal('📜 Terms of Service', [
        '✨ Welcome to ChitPlay: By using ChitPlay, you agree to play fairly and follow our community standards.',
        '🎮 Fair Play: All games are for casual multiplayer entertainment. Exploiting bugs, automation, or third-party modding is prohibited.',
        '🪙 CP & CPF Virtual Coins: CP Coins, Gifts, and ChitPlay Future Coins (CPF) are in-app virtual items for ChitPlay features and have no cash withdrawal value.',
        '👥 Community Guidelines: Harassment, hate speech, or abusive messages in chatrooms or 1v1 lobbies are strictly prohibited and may result in bans.'
      ]) }, ['Terms of Service']),
      h('button', { type: 'button', class: 'hub-acct__link', onclick: () => showAboutModal() }, ['About ChitPlay']),
    ]),
    a ? logout : null,
    a ? h('details', { class: 'hub-acct__danger' }, [
      h('summary', { style: 'cursor:pointer; color:#ff8a8a; font:800 13px system-ui,sans-serif; margin-top:10px;' }, ['🗑️ Delete Account']),
      h('p', { class: 'hub-sheet__note', style: 'margin:8px 0;' }, [
        `Permanently removes your profile, ChitPlay ID (${a.id}), friends, and server data. Type `,
        h('strong', { style: 'color:#fff;' }, [`DELETE ${a.id}`]),
        ' below to confirm.'
      ]),
      type,
      del,
    ]) : null,
    note,
  ]);
}

/** 5-Tab Application Mount */
export function mountHub() {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./hub.css?v=20261124-0040', import.meta.url).href;
  document.head.append(css);
  document.body.classList.add('app-hub', 'app');

  initPeerSocial().catch(() => {});

  import('./onboarding.js?v=20261124-0040').then((m) => {
    if (!m.maybeOnboard(() => location.reload())) {
      m.syncAccount().then(() => import('./friends.js?v=20261124-0040')).then(f => f.friendsOnHub(document.querySelector('.hub-friends-badge'))).catch(() => {});
    }
  }).catch(e => console.error('[onboarding]', e));

  const root = h('main', { class: 'hub', 'aria-label': 'ChitPlay' });
  document.body.append(h('div', { class: 'hub-bg', 'aria-hidden': 'true' }, [h('span'), h('span'), h('span')]), root);

  // Top header (always present across all tabs)
  const top = h('header', { class: 'hub-top' });

  // Views: Arena, Games, Chats, Friends, Profile, Battle
  const viewArena = h('div', { class: 'hub-view hub-view--arena', hidden: true });
  const viewGames = h('div', { class: 'hub-view hub-view--games active' });
  const viewChats = h('div', { class: 'hub-view hub-view--chats', hidden: true });
  const viewFriends = h('div', { class: 'hub-view hub-view--friends', hidden: true });
  const viewProfile = h('div', { class: 'hub-view hub-view--profile', hidden: true });
  const viewBattle = h('div', { class: 'hub-view hub-view--battle', hidden: true });

  let currentTab = 'games';
  let onlineServicesEnabled = true;
  try { onlineServicesEnabled = localStorage.getItem('chitplay.firebase.online') !== 'false'; } catch {}

  const onlineBanner = h('div', {
    class: 'hub-online-mode-banner',
    role: 'status',
    style: 'display:none; margin:0 0 10px; padding:10px 12px; border-radius:12px; background:rgba(251,191,36,.16); border:1px solid rgba(251,191,36,.45); color:#fef3c7; font:800 12px/1.4 system-ui; text-align:center;',
  }, ['☁️ Online services are temporarily paused. Offline games and ads are still available.']);
  root.prepend(onlineBanner);

  const applyOnlineMode = (enabled) => {
    onlineServicesEnabled = enabled !== false;
    onlineBanner.style.display = onlineServicesEnabled ? 'none' : 'block';
    if (!onlineServicesEnabled && ['arena', 'chats', 'friends'].includes(currentTab)) {
      switchTab('games');
    }
  };
  applyOnlineMode(onlineServicesEnabled);
  window.addEventListener('chitplay:online-services', (event) => {
    applyOnlineMode(event?.detail?.enabled);
  });
  import('./firebase.js?v=20261124-0040')
    .then((fb) => fb.watchOnlineServicesControl?.(applyOnlineMode))
    .catch(() => {});

  function switchTab(tab) {
    if (!onlineServicesEnabled && ['arena', 'chats', 'friends'].includes(tab)) {
      const notice = h('div', {
        class: 'hub-online-mode-toast',
        role: 'status',
        style: 'position:fixed; left:16px; right:16px; bottom:88px; z-index:9998; padding:12px 14px; border-radius:12px; background:rgba(15,23,42,.96); border:1px solid rgba(251,191,36,.5); color:#fef3c7; font:800 12.5px system-ui; text-align:center;',
      }, ['Online services are temporarily paused. You can still play offline games.']);
      document.querySelector('.hub-online-mode-toast')?.remove();
      document.body.append(notice);
      setTimeout(() => notice.remove(), 3200);
      return;
    }
    tap();
    if (tab === 'friends') {
      try { localStorage.setItem('chitplay.chats.subtab', 'friends'); } catch {}
      tab = 'chats';
    }
    if (tab !== 'chats') {
      try { viewChats.__chitplayCleanup?.(); } catch {}
      try { stopFriendsReqs?.(); stopFriendsReqs = null; } catch {}
      try { stopFriendsCloud?.(); stopFriendsCloud = null; } catch {}
    }
    currentTab = tab;
    document.body.dataset.hubTab = tab;
    // Hide open game sheets immediately
    document.querySelectorAll('.hub-page').forEach(p => { p.classList.add('hub-page--out'); setTimeout(() => p.remove(), 180); });
    document.body.classList.remove('has-hub-page');

    // Update nav active classes
    nav.querySelectorAll('.hub-nav__item').forEach(b => {
      b.classList.toggle('on', b.dataset.tab === tab);
    });

    // Update views synchronously so no stale tab or fixed bar remains visible
    [viewArena, viewGames, viewChats, viewFriends, viewProfile, viewBattle].forEach(v => {
      v.classList.remove('active');
      v.hidden = true;
    });
    if (tab === 'arena') { viewArena.classList.add('active'); viewArena.hidden = false; paintArena(); window.scrollTo(0, 0); }
    else if (tab === 'games') { viewGames.classList.add('active'); viewGames.hidden = false; window.scrollTo(0, 0); }
    else if (tab === 'chats') {
      try { localStorage.removeItem('chitplay.chat.alert'); } catch {}
      const alertDot = nav.querySelector('.hub-chat-alert');
      if (alertDot) alertDot.hidden = true;
      viewChats.classList.add('active'); viewChats.hidden = false; paintChats(); window.scrollTo(0, 0);
    }
    else if (tab === 'profile') { viewProfile.classList.add('active'); viewProfile.hidden = false; paintProfile(); window.scrollTo(0, 0); }
    else if (tab === 'battle') { viewBattle.classList.add('active'); viewBattle.hidden = false; paintBattle(); window.scrollTo(0, 0); }
    paintTop();
  }

  // Step-by-step Android hardware/gesture Back button handler:
  // 1) Closes topmost overlay/modal/chat/sheet/details page one at a time
  // 2) Returns from non-Games tabs (Arena / Chats / Profile) back to Games tab
  // 3) Clears active search/category filter on Games tab
  // 4) On Games home with nothing open: double-back within 2.2s exits cleanly
  let _lastExitBackAt = 0;
  function showBackExitToast() {
    try {
      document.querySelectorAll('.cp-exit-toast').forEach(el => el.remove());
      const t = document.createElement('div');
      t.className = 'cp-exit-toast';
      t.textContent = 'Press back again to exit ChitPlay';
      t.style.cssText = 'position:fixed; bottom:calc(var(--app-banner,0px) + 84px); left:50%; transform:translateX(-50%); z-index:999999; padding:9px 18px; border-radius:999px; background:rgba(16,10,34,0.96); border:1.5px solid rgba(255,210,122,0.55); color:#fff; font:700 13px/1.3 system-ui,sans-serif; box-shadow:0 10px 28px rgba(0,0,0,0.65); white-space:nowrap; pointer-events:none;';
      document.body.append(t);
      setTimeout(() => { if (document.body.contains(t)) t.remove(); }, 2100);
    } catch {}
  }

  window.__chitplayHandleBack = () => {
    try {
      // 1. Topmost confirmation / invite / crop / zoomed photo modal
      const topPop = [...document.querySelectorAll('.cp-confirm-backdrop, .cp-rematch-modal, .cp-left-modal, .crop')].pop();
      if (topPop) {
        const cancelBtn = topPop.querySelector('.cp-confirm-btn--cancel, .cp-rematch-btn--decline, .hub-sheet__x');
        if (cancelBtn) cancelBtn.click();
        else topPop.remove();
        return 'handled';
      }

      // 2. Onboarding screen
      const onb = document.querySelector('.hub-onb');
      if (onb) {
        const backOnb = onb.querySelector('.hub-onb__back');
        if (backOnb) { backOnb.click(); return 'handled'; }
        const now = Date.now();
        if (now - _lastExitBackAt < 2200) return 'exit';
        _lastExitBackAt = now;
        showBackExitToast();
        return 'handled';
      }

      // 3. Matchmaking Radar modal (click cancel so Firestore queue cleans up!)
      const radar = document.querySelector('.hub-radar-modal');
      if (radar) {
        const cancelRadar = radar.querySelector('.hub-radar-cancel, .hub-sheet__x, button');
        if (cancelRadar) cancelRadar.click();
        else radar.remove();
        return 'handled';
      }

      // 4. Topmost sheet / chat / profile / gift / game picker / leaderboard / CPF Vault / notifications
      const sheets = [...document.querySelectorAll('.hub-picker-sheet, .hub-gift-sheet, .hub-action-sheet, .hub-chat, .hub-sheet, .hub-bday-overlay')];
      if (sheets.length) {
        const topSheet = sheets[sheets.length - 1];
        const focusedInput = document.activeElement;
        if (topSheet.classList.contains('hub-chat') && focusedInput?.matches('input, textarea, [contenteditable="true"]')) {
          focusedInput.blur();
          return 'handled';
        }
        const closeBtn = topSheet.querySelector('.hub-chat__back, .hub-sheet__x, [aria-label="Back"], [aria-label="Close"]');
        if (closeBtn) closeBtn.click();
        else topSheet.remove();
        return 'handled';
      }

      // 5. Open Game Details page overlay
      const gamePages = [...document.querySelectorAll('.hub-page')];
      if (gamePages.length) {
        const gp = gamePages[gamePages.length - 1];
        gp.classList.add('hub-page--out');
        setTimeout(() => gp.remove(), 180);
        if (gamePages.length <= 1) document.body.classList.remove('has-hub-page');
        return 'handled';
      }

      // 6. On Chats tab sub-views (Find Friends / Recent Rivals) -> return to Chats list first
      if (currentTab === 'chats') {
        const sub = localStorage.getItem('chitplay.chats.subtab') || 'chats';
        if (sub !== 'chats') {
          localStorage.setItem('chitplay.chats.subtab', 'chats');
          paintChats();
          window.scrollTo(0, 0);
          return 'handled';
        }
      }

      // 7. Any non-Games tab (Arena, Chats, Profile, etc.) -> step back to Games home tab!
      if (currentTab !== 'games') {
        switchTab('games');
        return 'handled';
      }

      // 8. On Games tab: clear active search or category filter back to All Games
      if (typeof search !== 'undefined' && search && search.value.trim()) {
        search.value = '';
        search.dispatchEvent(new Event('input'));
        return 'handled';
      }
      if (typeof kind !== 'undefined' && kind) {
        kind = '';
        if (typeof paintGames === 'function') paintGames();
        return 'handled';
      }

      // 9. Already on Games home tab with no overlays -> require double-back within 2.2s to exit
      const now = Date.now();
      if (now - _lastExitBackAt < 2200) return 'exit';
      _lastExitBackAt = now;
      showBackExitToast();
      return 'handled';
    } catch {
      return 'handled';
    }
  };

  function openNotificationsModal() {
    tap();
    const PAGE_SIZE = 10;
    let activeFilter = 'all'; // 'all' | 'msg' | 'cpf' | 'friend'
    let curPage = 1;

    const statusToast = h('div', { class: 'cp-form-toast', role: 'status', style: 'margin-top:8px;' });
    const showStatus = (msg, ok = true) => {
      statusToast.textContent = msg;
      statusToast.className = `cp-form-toast is-show ${ok ? 'cp-form-toast--ok' : 'cp-form-toast--err'}`;
    };

    const bulletsWrap = h('div', { class: 'cp-notif-bullets' });
    const tabsWrap = h('div', { class: 'cp-notif-tabs', role: 'tablist' });
    const feedWrap = h('div', { class: 'cp-notif-feed' });
    const pagerWrap = h('div', { class: 'cp-notif-pager' });

    const fmtAgo = (ts) => {
      const s = Math.max(1, Math.floor((Date.now() - (Number(ts) || Date.now())) / 1000));
      if (s < 60) return 'Just now';
      if (s < 3600) return `${Math.floor(s / 60)}m ago`;
      if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
      return `${Math.floor(s / 86400)}d ago`;
    };

    const paintBullets = () => {
      const p = getNotifyPrefs();
      const defs = [
        {
          key: 'cpfMiningOn',
          icoHtml: cpfGemSvg(24),
          title: 'CPF 4-Hour Bonus Alert',
          sub: 'Heads-up popup + golden coin chime every 4 hours when ready',
          on: p.cpfMiningOn,
          onToggle: async (next) => {
            if (next) {
              const ok = await requestNotifyPermission();
              setNotifyPrefs({ cpfMiningOn: true });
              playCpfEarnSound();
              scheduleCpfReminder(getClientSlotInfo().slotEndsInMs);
              showStatus(ok
                ? '🪙 CPF 4-Hour Coin Alerts ON! Coin sound + popup every 4 hours.'
                : '🪙 CPF 4-Hour Alert ON! Allow Notifications in Android popup/settings.', true);
            } else {
              setNotifyPrefs({ cpfMiningOn: false });
              if (_cpfRemTimer) { clearTimeout(_cpfRemTimer); _cpfRemTimer = null; }
              cancelCpfReminder();
              showStatus('CPF 4-hour coin alert turned off.', true);
            }
          }
        },
        {
          key: 'realMsgOn',
          ico: '💬',
          title: 'Real Player Messages',
          sub: 'Popup alert + distinct chat pop sound for real player messages',
          on: p.realMsgOn,
          onToggle: async (next) => {
            if (next) {
              const ok = await requestNotifyPermission();
              setNotifyPrefs({ realMsgOn: true });
              playMessageSound();
              showStatus(ok
                ? '💬 Real Player Message Alerts ON! Distinct chat pop sound active.'
                : '💬 Message Alerts ON! Allow Notifications in Android popup/settings.', true);
            } else {
              setNotifyPrefs({ realMsgOn: false });
              showStatus('Real player message popups turned off.', true);
            }
          }
        },
        {
          key: 'friendEventsOn',
          ico: '🤝',
          title: 'Friend Requests & Accepts',
          sub: 'Instant popup + warm bell chord when requests arrive or accept',
          on: p.friendEventsOn,
          onToggle: async (next) => {
            if (next) {
              const ok = await requestNotifyPermission();
              setNotifyPrefs({ friendEventsOn: true });
              playFriendEventSound();
              showStatus(ok
                ? '🤝 Friend Alerts ON! Distinct bell chord active.'
                : '🤝 Friend Alerts ON! Allow Notifications in Android popup/settings.', true);
            } else {
              setNotifyPrefs({ friendEventsOn: false });
              showStatus('Friend request alerts turned off.', true);
            }
          }
        },
      ];

      bulletsWrap.replaceChildren(...defs.map(d => {
        const sw = h('button', {
          type: 'button',
          class: `cp-switch${d.on ? ' is-on' : ''}`,
          role: 'switch',
          'aria-checked': String(d.on),
          'aria-label': d.title,
          onclick: async () => {
            tap();
            await d.onToggle(!d.on);
            paintBullets();
          }
        });
        const icoEl = d.icoHtml
          ? h('span', { class: 'cp-notif-row__ico', 'aria-hidden': 'true', html: d.icoHtml })
          : h('span', { class: 'cp-notif-row__ico', 'aria-hidden': 'true' }, [d.ico]);
        return h('div', { class: `cp-notif-row${d.on ? ' is-on' : ''}` }, [
          h('div', { class: 'cp-notif-row__left' }, [
            icoEl,
            h('div', { class: 'cp-notif-row__txt' }, [
              h('strong', {}, [d.title]),
              h('small', {}, [d.sub]),
            ]),
          ]),
          sw,
        ]);
      }));
    };

    const paintFeed = () => {
      const allItems = getNotificationFeed();
      const cntAll = allItems.length;
      const cntMsg = allItems.filter(x => x.type === 'msg').length;
      const cntCpf = allItems.filter(x => x.type === 'cpf').length;
      const cntFri = allItems.filter(x => x.type === 'friend').length;

      const tabDefs = [
        { id: 'all', label: 'All', ico: '🔔', cnt: cntAll },
        { id: 'msg', label: 'Messages', ico: '💬', cnt: cntMsg },
        { id: 'cpf', label: 'CPF', icoHtml: cpfGemSvg(13), cnt: cntCpf },
        { id: 'friend', label: 'Friends', ico: '🤝', cnt: cntFri },
      ];
      tabsWrap.replaceChildren(...tabDefs.map(t => h('button', {
        type: 'button',
        role: 'tab',
        'aria-selected': String(activeFilter === t.id),
        class: `cp-notif-tab${activeFilter === t.id ? ' is-on' : ''}`,
        onclick: () => {
          tap();
          activeFilter = t.id;
          curPage = 1;
          paintFeed();
        }
      }, [
        h('span', { class: 'cp-notif-tab__top' }, [
          t.icoHtml ? h('span', { html: t.icoHtml, style: 'display:inline-flex;' }) : t.ico,
          t.label,
        ]),
        h('span', { class: 'cp-notif-tab__cnt' }, [`${t.cnt}`]),
      ])));

      const filtered = activeFilter === 'all' ? allItems : allItems.filter(x => x.type === activeFilter);
      const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      if (curPage > totalPages) curPage = totalPages;
      const start = (curPage - 1) * PAGE_SIZE;
      const slice = filtered.slice(start, start + PAGE_SIZE);

      if (!slice.length) {
        const emptyMsg = activeFilter === 'msg'
          ? '💬 No real player message alerts yet.'
          : activeFilter === 'cpf'
            ? '🪙 No CPF bonus alerts yet.'
            : activeFilter === 'friend'
              ? '🤝 No friend request or accept alerts yet.'
              : '🔕 No notifications yet.\nTurn ON the switches above to get CPF Coin (every 4h), Real Player Messages & Friend Alerts!';
        feedWrap.replaceChildren(
          h('div', { style: 'padding:20px 12px; text-align:center; border-radius:16px; background:rgba(255,255,255,.04); border:1px dashed rgba(255,255,255,.15); color:rgba(255,255,255,.65); font:600 12.5px/1.45 system-ui,sans-serif; white-space:pre-line;' }, [
            emptyMsg
          ])
        );
        pagerWrap.hidden = true;
        return;
      }

      feedWrap.replaceChildren(...slice.map(it => {
        const ico = it.type === 'cpf'
          ? h('span', { class: 'cp-notif-item__ico', html: cpfGemSvg(22) })
          : h('span', { class: 'cp-notif-item__ico' }, [it.type === 'friend' ? '🤝' : '💬']);
        return h('button', {
          type: 'button',
          class: `cp-notif-item${it.unread ? ' is-unread' : ''}`,
          onclick: () => {
            tap();
            modal.remove();
            if (it.route === 'cpf') openCpfModal();
            else if (it.route === 'friends') switchTab('friends');
            else if (it.route === 'chats') {
              if (it.sender?.cpid) openChat(it.sender);
              else switchTab('chats');
            }
          }
        }, [
          ico,
          h('div', { class: 'cp-notif-item__body' }, [
            h('div', { class: 'cp-notif-item__top' }, [
              h('strong', {}, [it.title]),
              h('span', {}, [fmtAgo(it.ts)]),
            ]),
            h('p', {}, [it.body]),
          ]),
        ]);
      }));

      if (filtered.length > PAGE_SIZE) {
        pagerWrap.hidden = false;
        pagerWrap.replaceChildren(
          h('button', {
            type: 'button',
            class: 'cp-notif-pager__btn',
            disabled: curPage <= 1,
            onclick: () => { tap(); curPage = Math.max(1, curPage - 1); paintFeed(); feedWrap.scrollTop = 0; }
          }, ['‹ Prev']),
          h('span', { class: 'cp-notif-pager__info' }, [`Page ${curPage} / ${totalPages} · ${filtered.length} alerts`]),
          h('button', {
            type: 'button',
            class: 'cp-notif-pager__btn',
            disabled: curPage >= totalPages,
            onclick: () => { tap(); curPage = Math.min(totalPages, curPage + 1); paintFeed(); feedWrap.scrollTop = 0; }
          }, ['Next ›']),
        );
      } else {
        pagerWrap.hidden = true;
      }
    };

    paintBullets();
    paintFeed();
    markAllNotificationsRead();
    paintTop();

    const modal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Notifications', style: 'z-index:165;' }, [
      h('div', { class: 'hub-sheet__box hub-cpf-modal', style: 'max-height:89vh; overflow-y:auto;' }, [
        h('div', { class: 'hub-sheet__head' }, [
          h('div', { style: 'display:flex; align-items:center; gap:9px;' }, [
            h('span', { class: 'hub-cpf-gem', html: notifyBellSvg(28) }),
            h('div', {}, [
              h('strong', { class: 'hub-league__title' }, ['Notifications']),
              h('small', { class: 'hub-sheet__note', style: 'display:block;' }, ['Distinct sounds for CPF Coins, Messages & Friends']),
            ]),
          ]),
          h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
        ]),
        bulletsWrap,
        statusToast,
        h('div', { class: 'cp-notif-feed-head' }, [
          h('span', { class: 'cp-field__label' }, ['📬 Recent Activity']),
          h('button', {
            type: 'button',
            class: 'cp-mini-pill',
            onclick: () => {
              tap();
              clearNotificationFeed(activeFilter);
              curPage = 1;
              paintFeed();
              paintTop();
            }
          }, ['Clear']),
        ]),
        tabsWrap,
        feedWrap,
        pagerWrap,
      ]),
    ]);
    document.body.append(modal);
  }

  let cpSearchPill = null;
  let cpfHomePill = null;
  let gemsHomePill = null;
  function updateSearchCpPill() {
    if (cpSearchPill) {
      cpSearchPill.title = `${num(profile.coins)} CP Coins — Game Rewards`;
      cpSearchPill.replaceChildren(
        h('span', { html: cpCoinSvg(18), style: 'display:inline-flex;' }),
        h('span', { style: 'display:flex; flex-direction:column; align-items:flex-start; line-height:1.15;' }, [
          h('strong', { style: 'font:800 12.5px system-ui,sans-serif; color:#fef08a;' }, [`${formatCP(profile.coins)} CP`]),
          h('small', { style: 'font:600 9.5px system-ui,sans-serif; color:rgba(254,240,138,.72);' }, ['Games']),
        ])
      );
    }
    if (cpfHomePill) {
      const cpfBal = Math.max(0, Number(getLocalCpfVault().balance || 0));
      cpfHomePill.title = `${cpfBal} CPF Coins — Chat Unlock, Country Filter & Gifts`;
      cpfHomePill.replaceChildren(
        h('span', { html: cpfGemSvg(18), style: 'display:inline-flex;' }),
        h('span', { style: 'display:flex; flex-direction:column; align-items:flex-start; line-height:1.15;' }, [
          h('strong', { style: 'font:800 12.5px system-ui,sans-serif; color:#fde68a;' }, [`${cpfBal} CPF`]),
          h('small', { style: 'font:600 9.5px system-ui,sans-serif; color:rgba(253,230,138,.72);' }, ['Chat · Free']),
        ])
      );
    }
    if (gemsHomePill) {
      const gBal = getGemsBalance();
      const adDays = getAdFreeDaysRemaining();
      gemsHomePill.title = adDays > 0 ? `${gBal} ChitGems · ${adDays}d Ad-Free` : `${gBal} ChitGems — VIP Gender Filter & Ad-Free`;
      gemsHomePill.replaceChildren(
        h('span', { html: chitGemSvg(19), style: 'display:inline-flex;' }),
        h('span', { style: 'display:flex; flex-direction:column; align-items:flex-start; line-height:1.15;' }, [
          h('strong', { style: 'font:800 12.5px system-ui,sans-serif; color:#e0f2fe;' }, [`${gBal} Gems`]),
          h('small', { style: `font:700 9.5px system-ui,sans-serif; color:${adDays > 0 ? '#86efac' : '#7dd3fc'};` }, [adDays > 0 ? `${adDays}d Ad-Free` : 'VIP · Buy']),
        ])
      );
    }
  }

  function pickSmartChampions({ country = 'IN', gender = 'any', limit = 24, strictCountry = false } = {}) {
    const cc = String(country || 'IN').toUpperCase();
    const localPool = (typeof getBotsForCountry === 'function' ? getBotsForCountry(cc) : AI_BOTS) || AI_BOTS;
    const priorityFallbacks = AI_BOTS.filter(b => b.country === 'IN' || b.country === 'RU' || b.country === 'US');
    const matchGender = (b) => gender === 'any' || (gender === 'female' || gender === 'f' ? b.gender === 'f' : b.gender === 'm');
    const localMatched = localPool.filter(b => b?.photo && matchGender(b));
    let pool = [...localMatched];
    if (!strictCountry || pool.length < 3) {
      const rest = [...priorityFallbacks, ...AI_BOTS].filter(b => b?.photo && matchGender(b));
      for (const b of rest) {
        if (pool.length >= limit) break;
        if (!pool.some(x => x.cpid === b.cpid)) pool.push(b);
      }
    }
    return pool.slice(0, limit);
  }

  function paintTop() {
    const unreadNotifs = getUnreadNotificationCount();
    const badge = h('span', { class: 'hub-top__notif-badge', hidden: unreadNotifs <= 0 }, [unreadNotifs > 9 ? '9+' : String(unreadNotifs)]);
    const topCc = (typeof getUserCountry === 'function' ? getUserCountry() : 'IN') || 'IN';
    const topBoy = pickSmartChampions({ country: topCc, gender: 'male', limit: 4 })[0];
    const topGirl = pickSmartChampions({ country: topCc, gender: 'female', limit: 4 })[0];
    top.replaceChildren(
      h('div', { class: 'hub-wallet' }, [
        h('button', {
          type: 'button',
          class: `hub-wallet__pill hub-top__profile${currentTab === 'profile' ? ' is-on' : ''}`,
          'aria-label': 'Profile',
          title: 'Your Profile & Settings',
          onclick: () => switchTab('profile'),
        }, [
          h('span', { class: 'hub-top__profile-av', html: face() }),
        ]),
      ]),
      h('button', {
        type: 'button',
        class: 'hub-wallet__pill hub-top__arena',
        'aria-label': 'Instant 1v1 Auto Match',
        title: 'Tap for Instant 1v1 Auto Match',
        onclick: () => {
          tap();
          if (openRadarMatchmaking) openRadarMatchmaking('__any__');
          else startRadarMatch('__any__');
        }
      }, [
        h('span', { class: 'hub-top__arena-av hub-top__arena-av--boy' }, [
          h('img', { src: topBoy?.photo || './assets/bots/male_bot_1.jpg', alt: '' })
        ]),
        h('span', { class: 'hub-top__arena-mid' }, [
          h('span', { class: 'hub-top__arena-sword' }, ['⚔️']),
          h('strong', { class: 'hub-top__arena-lbl' }, ['1v1']),
        ]),
        h('span', { class: 'hub-top__arena-av hub-top__arena-av--girl' }, [
          h('img', { src: topGirl?.photo || './assets/bots/female_bot_1.jpg', alt: '' })
        ]),
        h('i', { class: 'hub-top__arena-dot', 'aria-hidden': 'true' }),
      ]),
      h('button', { type: 'button', class: 'hub-wallet__pill hub-top__notif', 'aria-label': 'Notifications', title: 'Notifications & Alerts', onclick: () => openNotificationsModal() }, [
        h('span', { html: notifyBellSvg(21), style: 'display:inline-flex; align-items:center;' }),
        badge,
      ]),
    );
    updateSearchCpPill();
  }
  window.addEventListener('chitplay:coins-changed', () => { try { paintTop(); } catch {} });
  window.addEventListener('chitplay:cpf-changed', () => { try { paintTop(); } catch {} });
  window.addEventListener('chitplay:gems-changed', () => { try { updateSearchCpPill(); } catch {} });
  window.addEventListener('chitplay:notif-changed', () => { try { paintTop(); } catch {} });
  syncFiredBackgroundAlerts().then(() => { try { paintTop(); } catch {} }).catch(() => {});
  if (getNotifyPrefs().cpfMiningOn) {
    scheduleCpfReminder(getClientSlotInfo().slotEndsInMs);
  }
  // On first app open (when alerts are ON by default), request Android notification permission once so 4h CPF, Messages & Friend alerts fire cleanly
  setTimeout(async () => {
    try {
      const prefs = getNotifyPrefs();
      if (!(prefs.cpfMiningOn || prefs.realMsgOn || prefs.friendEventsOn)) return;
      if (localStorage.getItem('chitplay.notif.prompted.v1') === '1') return;
      localStorage.setItem('chitplay.notif.prompted.v1', '1');
      const already = await checkNotifyPermission();
      const ok = already || await requestNotifyPermission();
      if (ok && prefs.cpfMiningOn) {
        scheduleCpfReminder(getClientSlotInfo().slotEndsInMs);
      }
    } catch {}
  }, 1400);
  window.addEventListener('chitplay:gift-received', () => { try { paintTop(); if (currentTab === 'profile') paintProfile(); } catch {} });
  window.addEventListener('chitplay:friends-changed', () => { try { if (currentTab === 'chats' && localStorage.getItem('chitplay.chats.subtab') === 'friends') paintFriends(); } catch {} });
  window.addEventListener('chitplay:profile-refreshed', () => { try { if (currentTab === 'chats') paintChats(); } catch {} });

  /* ────────── 1. GAMES TAB ────────── */
  let kind = '';
  const search = h('input', { type: 'search', class: 'hub-search__input', placeholder: `Search ${GAMES.length} games`, 'aria-label': 'Search games', enterkeyhint: 'search', autocomplete: 'off' });
  const chips = h('div', { class: 'hub-chips', role: 'tablist' });
  const body = h('div', { class: 'hub-body' });
  const hot = () => HOT_DEFAULT.map(bySlug).filter(Boolean);

  function liveSocialHero() {
    const heroPicks = ['ludo', 'pen-fight', 'bingo', 'carrom', 'chess', 'bull-fight', 'tunnel-race', 'dots-and-boxes', 'tic-tac-toe'].map(bySlug).filter(Boolean);
    if (!heroPicks.length) return null;
    const myCountry = (typeof getUserCountry === 'function' ? getUserCountry() : 'IN') || 'IN';
    const localFemales = pickSmartChampions({ country: myCountry, gender: 'female', limit: 8 });
    const localMales = pickSmartChampions({ country: myCountry, gender: 'male', limit: 8 });
    const localMixed = [];
    for (let i = 0; i < 6; i++) {
      if (localFemales[i]) localMixed.push(localFemales[i]);
      if (localMales[i]) localMixed.push(localMales[i]);
    }
    const globalRest = [];
    const seenCountries = new Set([myCountry]);
    for (const p of AI_BOTS) {
      if (!p?.photo) continue;
      const key = `${p.country}_${p.gender}`;
      if (!seenCountries.has(key) && p.country !== myCountry) { seenCountries.add(key); globalRest.push(p); }
    }
    const drawerFriends = [...localMixed, ...globalRest]
      .filter((p, idx, arr) => p?.photo && arr.findIndex(x => x.cpid === p.cpid) === idx)
      .slice(0, 20);
    const launchLive1v1 = (g) => {
      if (!isGameEnabled(g.slug)) {
        showChitPlayConfirm({ title: 'Game Temporarily Unavailable', text: gameDisabledReason(g.slug), icon: '🛠️', confirmText: 'OK', cancelText: 'Close' });
        return;
      }
      tap();
      const startMatch = () => {
        if (openRadarMatchmaking) openRadarMatchmaking(g.slug, { seats: opt.seats(g), fromGamesOnline: true });
        else play(g, 'online');
      };
      if (g.modes || g.slug === 'chess') {
        openModePickerModal(g, startMatch, { isArena: true });
      } else {
        startMatch();
      }
    };
    const dots = heroPicks.map((_, i) => h('span', { class: `hub-live-dot${i === 0 ? ' is-on' : ''}` }));
    const carousel = h('div', { class: 'hub-live-carousel', 'aria-label': 'Swipe games to play 1v1 online' }, heroPicks.map((g, idx) => h('button', {
      type: 'button',
      class: 'hub-live-slide',
      style: `--accent:${g.accent}`,
      onclick: () => launchLive1v1(g),
    }, [
      h('span', { class: 'hub-live-slide__glow', 'aria-hidden': 'true' }),
      h('div', { class: 'hub-live-slide__info' }, [
        h('span', { class: 'hub-live-slide__tag' }, [`🔥 ${idx + 1}/${heroPicks.length} · 1v1 ONLINE`]),
        h('strong', { class: 'hub-live-slide__name' }, [g.name]),
        h('span', { class: 'hub-live-slide__blurb' }, [g.blurb || 'Instant match with real players']),
        h('span', { class: 'hub-live-slide__cta' }, ['▶ Play 1v1 Online']),
      ]),
      h('span', { class: 'hub-live-slide__ico', 'aria-hidden': 'true', html: logoSvg(g, 92) }),
    ])));
    carousel.addEventListener('scroll', () => {
      const w = carousel.clientWidth || 1;
      const active = Math.max(0, Math.min(heroPicks.length - 1, Math.round(carousel.scrollLeft / w)));
      dots.forEach((d, i) => d.classList.toggle('is-on', i === active));
    }, { passive: true });
    return h('section', { class: 'hub-live-hero' }, [
      h('div', { class: 'hub-live-hero__head' }, [
        h('div', { class: 'hub-live-hero__copy' }, [
          h('span', { class: 'hub-live-hero__badge' }, [
            h('span', { class: 'hub-live-hero__dot', 'aria-hidden': 'true' }),
            'PLAY WITH NEW FRIENDS',
          ]),
          h('h2', { class: 'hub-live-hero__title' }, ['Meet & Play Live 1v1']),
          h('p', { class: 'hub-live-hero__sub' }, ['Tap any friend or swipe game to play online']),
        ]),
        h('button', { type: 'button', class: 'hub-live-hero__arena', onclick: () => { tap(); switchTab('arena'); } }, ['⚔️ Arena ›']),
      ]),
      drawerFriends.length ? h('div', { class: 'hub-friends-drawer', role: 'list', 'aria-label': 'Online players to play with' }, drawerFriends.map(p => h('button', {
        type: 'button',
        role: 'listitem',
        class: 'hub-friend-av',
        onclick: () => { tap(); openUserProfileModal(p); },
      }, [
        h('span', { class: 'hub-friend-av__ring' }, [
          h('img', { src: p.photo, alt: p.name || 'Player', loading: 'lazy', decoding: 'async' }),
          h('span', { class: 'hub-friend-av__dot', 'aria-hidden': 'true' }),
        ]),
        h('span', { class: 'hub-friend-av__name' }, [`${flagOf(p.country)} ${(p.name || 'Player').split(' ')[0]}`]),
      ]))) : null,
      carousel,
      h('div', { class: 'hub-live-dots', 'aria-hidden': 'true' }, [
        ...dots,
        h('span', { class: 'hub-live-swipe-hint' }, ['Swipe for next game ›']),
      ]),
    ].filter(Boolean));
  }

  function paintGames() {
    const q = search.value.trim().toLowerCase();
    chips.replaceChildren(...['', ...CATEGORIES].map(k => h('button', { type: 'button', role: 'tab', class: `hub-chip${k === kind ? ' on' : ''}`, 'aria-selected': String(k === kind), onclick: () => { tap(); kind = k; paintGames(); } }, [k ? `${KIND_ICON[k]} ${k}` : '✨ All'])));
    if (q || kind) {
      const found = GAMES.filter(g => (!kind || g.kind === kind) && (!q || `${g.name} ${g.aka || ''} ${g.kind}`.toLowerCase().includes(q)));
      body.replaceChildren(
        h('div', { class: 'hub-row__head' }, [
          h('div', { class: 'hub-row__title-wrap' }, [
            h('h2', { class: 'hub-title' }, [q ? `Search results` : `${KIND_ICON[kind]} ${kind} games`]),
            h('span', { class: 'hub-row__count' }, [String(found.length)]),
          ]),
          h('button', { type: 'button', class: 'hub-row__more', onclick: () => { tap(); kind = ''; search.value = ''; paintGames(); } }, ['Clear ✕']),
        ]),
        found.length ? h('div', { class: 'hub-grid' }, found.map(g => card(g))) : h('p', { class: 'hub-empty' }, ['No game by that name. Try another word.']),
      );
      return;
    }
    const recent = recentIds().map(bySlug).filter(Boolean).slice(0, 8);
    const hotGames = hot().slice(0, 9);
    body.replaceChildren(...[
      liveSocialHero(),
      h('button', {
        type: 'button',
        class: 'hub-offline-banner',
        onclick: () => {
          tap();
          const target = body.querySelector('.hub-row, .hub-grid');
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },
      }, [
        h('span', { class: 'hub-offline-banner__pill' }, ['OFFLINE READY']),
        h('span', { class: 'hub-offline-banner__txt' }, ['Offline Games Available Below']),
        h('span', { class: 'hub-offline-banner__arr', 'aria-hidden': 'true' }, ['↓']),
      ]),
      dailyCard(() => { paintTop(); paintGames(); }),
      jumpRow(recent),
      hotGames.length ? h('section', { class: 'hub-row' }, [
        h('div', { class: 'hub-row__head' }, [
          h('div', { class: 'hub-row__title-wrap' }, [
            h('h2', { class: 'hub-title' }, ['🔥 Hot right now']),
            h('span', { class: 'hub-row__count' }, [String(hotGames.length)]),
          ]),
        ]),
        featuredRows(hotGames),
      ]) : null,
      ...CATEGORIES.map(k => row(`${KIND_ICON[k]} ${k}`, GAMES.filter(g => g.kind === k), () => { tap(); kind = k; paintGames(); scrollTo({ top: 0 }); })),
      h('div', { class: 'hub-row__head hub-row__head--all' }, [
        h('div', { class: 'hub-row__title-wrap' }, [
          h('h2', { class: 'hub-title' }, ['🎮 All games']),
          h('span', { class: 'hub-row__count' }, [String(GAMES.length)]),
        ]),
      ]),
      h('div', { class: 'hub-grid' }, GAMES.map(g => card(g))),
    ].filter(Boolean));
  }
  search.addEventListener('input', paintGames);
  gemsHomePill = h('button', {
    type: 'button',
    class: 'hub-search-cp',
    style: 'flex:1; min-width:0; justify-content:center; cursor:pointer; display:inline-flex; align-items:center; gap:7px; padding:7px 10px; border-radius:14px; border:1.5px solid rgba(56,189,248,.62); background:linear-gradient(135deg,rgba(14,165,233,.24),rgba(59,130,246,.18)); box-shadow:0 2px 10px rgba(14,165,233,.2); color:#e0f2fe;',
    onclick: () => { tap(); openChitGemsStoreModal(h, { onUpdated: () => updateSearchCpPill() }); }
  });
  cpfHomePill = h('button', {
    type: 'button',
    class: 'hub-search-cp',
    style: 'flex:1; min-width:0; justify-content:center; cursor:pointer; display:inline-flex; align-items:center; gap:7px; padding:7px 10px; border-radius:14px; border:1.5px solid rgba(251,191,36,.45); background:linear-gradient(135deg,rgba(251,191,36,.16),rgba(124,58,237,.14)); color:#fde68a;',
    onclick: () => { tap(); openCpfModal(); }
  });
  cpSearchPill = h('button', {
    type: 'button',
    class: 'hub-search-cp',
    style: 'flex:1; min-width:0; justify-content:center; cursor:pointer; display:inline-flex; align-items:center; gap:7px; padding:7px 10px; border-radius:14px; border:1px solid rgba(255,215,115,.28); background:rgba(255,255,255,.06);',
    onclick: () => { tap(); switchTab('profile'); }
  });
  updateSearchCpPill();
  viewGames.append(
    h('div', { class: 'hub-search-row' }, [
      wrapProSearch(search, { cls: 'hub-search' }),
    ]),
    h('div', {
      class: 'hub-wallet-bar',
      style: 'display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; margin:0 0 10px;'
    }, [gemsHomePill, cpfHomePill, cpSearchPill]),
    chips,
    body,
  );

  /* ────────── 2. ARENA (MATCHMAKING & RADAR) TAB ────────── */
  const ARENA_FEATURED = [
    { slug: 'ludo', name: 'Ludo', icon: '🎲', kind: 'Board', hot: true, online: 340 },
    { slug: 'chess', name: 'Chess 3D', icon: '♟️', kind: 'Board', hot: true, online: 280 },
    { slug: 'carrom', name: 'Carrom 3D', icon: '🎯', kind: 'Board', hot: true, online: 310 },
    { slug: 'tunnel-race', name: 'Tunnel Race', icon: '✈️', kind: 'Arcade', hot: true, online: 220 },
    { slug: 'dots-and-boxes', name: 'Dots & Boxes', icon: '🔳', kind: 'Puzzle', hot: true, online: 195 },
    { slug: 'bull-fight', name: 'Bull Fight', icon: '🐂', kind: 'Arcade', hot: true, online: 260 },
    { slug: 'crazy-eights', name: 'Crazy Eights', icon: '🃏', kind: 'Cards', hot: false, online: 180 },
    { slug: 'four-in-a-row', name: '4 in a Row', icon: '🔴', kind: 'Board', hot: false, online: 190 },
    { slug: 'mancala', name: 'Mancala', icon: '🌰', kind: 'Board', hot: false, online: 145 },
    { slug: 'call-break', name: 'Call Break', icon: '♠️', kind: 'Cards', hot: false, online: 290 },
    { slug: 'checkers', name: 'Checkers', icon: '⛀', kind: 'Board', hot: false, online: 160 },
    { slug: 'tic-tac-toe', name: 'Tic-Tac-Toe', icon: '⭕', kind: 'Puzzle', hot: false, online: 175 },
    { slug: 'memory-match', name: 'Memory Match', icon: '🧠', kind: 'Puzzle', hot: false, online: 130 },
    { slug: 'snakes-and-ladders', name: 'Snakes & Ladders', icon: '🎢', kind: 'Board', hot: false, online: 205 },
    { slug: 'flying-chit', name: 'Flying Chit', icon: '📨', kind: 'Arcade', hot: false, online: 170 },
    { slug: 'reversi', name: 'Reversi', icon: '⚫', kind: 'Board', hot: false, online: 120 },
    { slug: 'nine-mens-morris', name: 'Nine Men’s Morris', icon: '🧿', kind: 'Board', hot: false, online: 110 },
    { slug: 'dominoes', name: '3D Dominoes', icon: '🎲', kind: 'Board', hot: false, online: 185 },
    { slug: 'super-over', name: 'Super Over Cricket', icon: '🏏', kind: 'Arcade', hot: false, online: 165 },
  ];
  const ARENA_GAMES = (() => {
    const seen = new Set();
    const list = [];
    for (const fg of ARENA_FEATURED) {
      const full = bySlug(fg.slug);
      seen.add(fg.slug);
      list.push({
        ...fg,
        aka: full?.aka || '',
        min: full?.min || 2,
        max: full?.max || 2,
      });
    }
    let idx = 0;
    for (const full of GAMES) {
      if (seen.has(full.slug)) continue;
      if ((full.max || 1) < 2) continue;
      seen.add(full.slug);
      list.push({
        slug: full.slug,
        name: full.name,
        icon: full.icon || '🎮',
        kind: full.kind || 'Arcade',
        aka: full.aka || '',
        min: full.min || 2,
        max: full.max || 2,
        hot: false,
        online: 95 + ((idx * 37) % 145),
      });
      idx++;
    }
    return list;
  })();
  const availableArenaGames = () => ARENA_GAMES.filter(g => isGameEnabled(g.slug));
  let selectedArenaGame = availableArenaGames()[0]?.slug || '';

  function openCreateRoomPicker(roomCode) {
    let searchStr = '';
    const allGames = availableArenaGames();
    let activeGame = allGames.find(g => g.slug === selectedArenaGame) || allGames[0];
    const searchInput = h('input', {
      class: 'hub-onb__input hub-game-picker-search',
      placeholder: '🔍 Search party game (Ludo, Chess, Carrom, Snake…)',
      maxlength: '30'
    });

    const grid = h('div', { class: 'hub-game-picker-grid' });

    function renderGames() {
      const filtered = allGames.filter(g => !searchStr || g.name.toLowerCase().includes(searchStr.toLowerCase()) || g.slug.includes(searchStr.toLowerCase()));
      grid.replaceChildren(...(filtered.length ? filtered.map(g => h('div', {
        class: 'hub-game-picker-card',
        style: g.slug === activeGame.slug ? 'border-color:rgba(255,210,122,0.75); background:rgba(255,210,122,0.1);' : '',
        onclick: () => { activeGame = g; renderGames(); }
      }, [
        gameIconSvg(g.slug, 28) ? h('span', { class: 'hub-game-picker-icon', html: gameIconSvg(g.slug, 28) }) : h('span', { class: 'hub-game-picker-icon' }, [g.icon]),
        h('div', { class: 'hub-game-picker-info' }, [
          h('strong', {}, [g.name]),
          h('small', {}, [`⚔️ 1v1 Arena · ${g.online}`]),
        ]),
        h('button', {
          type: 'button',
          class: 'hub-game-picker-btn',
          onclick: (e) => {
            e.stopPropagation();
            tap();
            modal.remove();
            location.href = `/play/?game=${encodeURIComponent(g.slug)}&mode=nearby&party=1&room=${roomCode}`;
          }
        }, ['👑 Create'])
      ])) : [h('p', { class: 'hub-sheet__note' }, ['No games found matching your search.'])]));
    }

    searchInput.addEventListener('input', () => {
      searchStr = searchInput.value.trim();
      renderGames();
    });

    renderGames();

    const modal = h('div', { class: 'hub-sheet hub-game-picker-modal', role: 'dialog', 'aria-modal': 'true' }, [
      h('div', { class: 'hub-sheet__box', style: 'max-height:86vh; overflow-y:auto;' }, [
        h('div', { class: 'hub-sheet__head' }, [
          h('div', { class: 'hub-sheet__who' }, [
            h('strong', { class: 'hub-league__title' }, ['👑 Create Game Room']),
            h('small', { class: 'hub-sheet__note' }, [`Room #${roomCode} · Tap game & invite online real players (30s)`]),
          ]),
          h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
        ]),
        (() => {
          const isRealPlayer = (id, obj) => {
            const s = String(id || '');
            return s && !s.startsWith('bot_') && !s.startsWith('sample_') && !s.startsWith('BOT') && !isBotPerson(obj) && !findBot(s);
          };
          const recentPeers = [];
          const seen = new Set();
          const addPeer = (obj) => {
            if (recentPeers.length >= 10) return;
            const cpid = obj?.cpid && /^CP\d{8}$/i.test(String(obj.cpid)) ? String(obj.cpid).toUpperCase() : '';
            const uid = obj?.uid && !/^CP\d{8}$/i.test(String(obj.uid)) ? String(obj.uid) : '';
            const key = cpid || uid || String(obj?.cpid || obj?.uid || '');
            if (!key || seen.has(key) || !isRealPlayer(key, obj)) return;
            seen.add(key);
            const profC = (() => { try { return JSON.parse(localStorage.getItem(`chitplay.profile.cache.${key}`) || 'null'); } catch { return null; } })();
            const name = profC?.name || (cpid && localStorage.getItem(`chitplay.name.cache.${cpid}`)) || (uid && localStorage.getItem(`chitplay.name.cache.${uid}`)) || obj?.name || (cpid ? `Player ${cpid.slice(-4)}` : 'Player');
            const photo = profC?.photo || (cpid && localStorage.getItem(`chitplay.avatar.cache.${cpid}`)) || (uid && localStorage.getItem(`chitplay.avatar.cache.${uid}`)) || obj?.photo || '';
            recentPeers.push({
              cpid,
              uid,
              key,
              name,
              photo,
              country: profC?.country || obj?.country || 'IN',
            });
          };
          try {
            const friends = getLocalFriends() || [];
            const rivals = profile.recentRivals(15) || [];
            const touches = [];
            for (let i = 0; i < localStorage.length; i++) {
              const k = localStorage.key(i);
              if (k && k.startsWith('chitplay.chat.touch.')) {
                const peerId = k.slice('chitplay.chat.touch.'.length);
                touches.push({ id: peerId, ts: Number(localStorage.getItem(k) || 0) });
              } else if (k && k.startsWith('chitplay.chat.cache.')) {
                const peerId = k.slice('chitplay.chat.cache.'.length);
                if (!localStorage.getItem(`chitplay.chat.touch.${peerId}`)) {
                  touches.push({ id: peerId, ts: 1 });
                }
              }
            }
            touches.sort((a, b) => b.ts - a.ts);
            for (const t of touches) {
              const f = friends.find(x => (x.cpid === t.id || x.uid === t.id))
                || rivals.find(x => (x.cpid === t.id || x.uid === t.id))
                || (/^CP\d{8}$/i.test(t.id) ? { cpid: t.id } : { uid: t.id });
              addPeer(f);
            }
            for (const r of rivals) addPeer(r);
            for (const f of friends) addPeer(f);
          } catch {}
          if (!recentPeers.length) return null;

          const titleEl = h('strong', { style: 'display:block; font:800 12px system-ui,sans-serif; color:#7dd3fc; margin-bottom:6px;' }, [
            `🟢 Online Recent Players (checking ${recentPeers.length}/10…)`
          ]);
          const listEl = h('div', { style: 'display:flex; flex-direction:column; gap:6px;' }, [
            h('small', { style: 'color:rgba(255,255,255,0.62); font:600 11.5px system-ui,sans-serif;' }, ['Checking who is online right now…'])
          ]);
          const boxEl = h('div', { class: 'hub-room-invites' }, [titleEl, listEl]);

          const peerStates = new Map(); // key -> 'online' | 'playing' | 'offline'
          let settled = false;
          const renderOnlinePeers = () => {
            if (!boxEl.isConnected) return;
            const onlinePeers = recentPeers.filter(p => {
              const st = peerStates.get(p.key);
              return st === 'online' || st === 'playing';
            });
            titleEl.textContent = `🟢 Online Recent Players (${onlinePeers.length}/${recentPeers.length} online · 30s)`;
            if (!onlinePeers.length) {
              listEl.replaceChildren(
                h('small', { style: 'color:rgba(255,255,255,0.6); font:600 11.5px system-ui,sans-serif;' }, [
                  settled
                    ? `No one from your ${recentPeers.length} recent profiles is online right now · Share Room #${roomCode}`
                    : 'Checking who is online right now…'
                ])
              );
              return;
            }
            listEl.replaceChildren(...onlinePeers.map(p => {
              const peerId = p.cpid || p.uid;
              const st = peerStates.get(p.key);
              const invBtn = h('button', {
                type: 'button',
                class: 'hub-room-invite-btn',
                onclick: async () => {
                  invBtn.disabled = true;
                  invBtn.textContent = '✓ Sent (30s)';
                  const payload = JSON.stringify({
                    roomCode,
                    gameSlug: activeGame.slug,
                    gameName: activeGame.name,
                    gameIcon: activeGame.icon || '🎮',
                    expiresAt: Date.now() + 30000
                  });
                  const msg = `[ROOM_INVITE:${payload}]`;
                  let peerSent = false;
                  try {
                    const ps = await import('./peer-social.js?v=20261124-0040');
                    peerSent = !!await ps.sendPeerChatMessage?.(peerId, msg, { id: 'room_' + Date.now(), text: msg, ts: Date.now() });
                  } catch {}
                  if (!peerSent) try {
                    const fb = await import('./firebase.js?v=20261124-0040');
                    let targetUid = p.uid;
                    if (!targetUid && /^CP\d{8}$/.test(String(peerId || ''))) {
                      const found = await fb.findByCpid?.(peerId);
                      targetUid = found?.uid || null;
                    }
                    if (targetUid && !String(targetUid).startsWith('bot_')) {
                      await fb.sendMessage?.(targetUid, msg);
                    }
                  } catch {}
                }
              }, ['Invite ⚔️']);
              return h('div', { class: 'hub-room-invite-row' }, [
                h('div', { style: 'display:flex; align-items:center; gap:8px; min-width:0; flex:1;' }, [
                  h('div', { class: 'hub-fr-avatar', style: 'width:30px; height:30px; font-size:13px; flex:none;' }, [
                    p.photo ? h('img', { src: p.photo, alt: '' }) : h('span', {}, [(p.name || '?')[0].toUpperCase()])
                  ]),
                  h('div', { style: 'min-width:0; flex:1;' }, [
                    h('span', { style: 'display:block; font:700 12.5px system-ui,sans-serif; color:#fff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;' }, [
                      `${st === 'playing' ? '🟡' : '🟢'} ${p.name}`
                    ]),
                    p.cpid ? h('small', { style: 'display:block; font:700 10px monospace; color:rgba(255,210,122,0.82);' }, [p.cpid]) : null,
                  ]),
                ]),
                invBtn,
              ]);
            }));
          };

          requestAnimationFrame(() => {
            if (!boxEl.isConnected) return;
            const stops = recentPeers.map(p => watchPersonOnlineState(p, (st) => {
              peerStates.set(p.key, st);
              if (peerStates.size >= recentPeers.length) settled = true;
              renderOnlinePeers();
            }, () => boxEl.isConnected));
            setTimeout(() => {
              if (!settled && boxEl.isConnected) {
                settled = true;
                renderOnlinePeers();
              }
            }, 2200);
            boxEl._stopWatchers = () => stops.forEach(fn => { try { fn?.(); } catch {} });
          });

          return boxEl;
        })(),
        searchInput,
        grid,
      ])
    ]);

    document.body.append(modal);
    const _origModalRemove = modal.remove.bind(modal);
    modal.remove = () => {
      try { modal.querySelector('.hub-room-invites')?._stopWatchers?.(); } catch {}
      _origModalRemove();
    };
    setTimeout(() => searchInput.focus(), 120);

    // Auto-start room when an invited online player accepts the [ROOM_INVITE]
    const stopRoomAcceptWatch = onPeerEvent((ev, detail) => {
      if (!document.body.contains(modal)) { stopRoomAcceptWatch?.(); return; }
      if (ev !== 'chat-message') return;
      const txt = String(detail?.msg?.text || '');
      if (txt.startsWith('[ROOM_ACCEPT:') && txt.endsWith(']')) {
        try {
          const acc = JSON.parse(txt.slice('[ROOM_ACCEPT:'.length, -1));
          if (acc.roomCode === roomCode) {
            stopRoomAcceptWatch?.();
            modal.remove();
            const slug = acc.gameSlug || activeGame.slug;
            location.href = `/play/?game=${encodeURIComponent(slug)}&room=${encodeURIComponent(roomCode)}&arena=1`;
          }
        } catch {}
      }
    });
  }

  function paintArena() {
    const myAcct = account() || {};
    const userCountry = myAcct.country || profile.country || 'IN';
    const countryObj = countryList().find(c => c.code === userCountry) || { code: 'IN', name: 'India', flag: '🇮🇳' };
    const userCountryName = countryObj.name;
    const userCountryFlag = countryObj.flag;
    const totalOnline = availableArenaGames().reduce((s, x) => s + (Number(x.online) || 120), 0);

    const vsArt = h('div', { class: 'hub-arena__vs-art' }, [
      h('div', { class: 'hub-arena__hero-bar' }, [
        h('span', { class: 'hub-arena__live-pill' }, [
          h('i', { class: 'hub-arena__pulse-dot' }),
          'LIVE 1v1 ARENA',
        ]),
        h('span', { class: 'hub-arena__region-pill' }, [
          `${userCountryFlag} ${userCountryName} · ${totalOnline.toLocaleString()} Online`,
        ]),
      ]),
      h('div', { class: 'hub-arena__vs-row' }, [
        h('div', { class: 'hub-arena__vs-side hub-arena__vs-side--boy' }, [
          h('div', { class: 'hub-arena__vs-badge-avatar', html: face() }),
          h('strong', { class: 'hub-arena__vs-tag' }, [profile.name || 'You']),
          h('small', { class: 'hub-arena__vs-sub' }, [`Lv ${myLevel()} · Ready`]),
        ]),
        h('div', { class: 'hub-arena__vs-center' }, [
          h('div', { class: 'hub-arena__vs-shield' }, [
            h('span', { class: 'hub-arena__vs-emblem' }, ['VS']),
          ]),
          h('span', { class: 'hub-arena__vs-label' }, ['1v1 DUEL']),
        ]),
        h('div', { class: 'hub-arena__vs-side hub-arena__vs-side--girl' }, [
          h('div', { class: 'hub-arena__vs-badge-avatar hub-arena__vs-badge-avatar--rival' }, [
            h('img', { src: './assets/bots/female_bot_1.jpg', alt: 'Live Rival', style: 'width:100%; height:100%; object-fit:cover; border-radius:50%; display:block;' })
          ]),
          h('strong', { class: 'hub-arena__vs-tag' }, ['Live Rival']),
          h('small', { class: 'hub-arena__vs-sub' }, ['Global Match']),
        ]),
      ]),
      buildSmartMatchFilterBar(),
      h('button', {
        type: 'button',
        class: 'hub-arena__auto-btn',
        onclick: () => {
          tap();
          startRadarMatch('__any__');
        }
      }, ['⚡ AUTO MATCH NOW']),
      h('small', { class: 'hub-arena__hero-hint' }, ['Instant 1v1 matchmaking · Win CP Coins & XP every battle']),
    ]);

    const arenaSection = h('section', { class: 'hub-arena' }, [
      vsArt,
      // Quick Match Grid Card with Category Chips + Live Search
      (() => {
        let arenaKind = 'all';
        const arenaSearchInput = h('input', {
          type: 'search',
          class: 'hub-arena__search-input',
          placeholder: `Search ${availableArenaGames().length} arena games (Ludo, Chess, Cricket…)`,
          autocomplete: 'off',
          'aria-label': 'Search Arena games',
        });
        const filterStrip = h('div', { class: 'hub-arena__filters', role: 'tablist' });
        const arenaGrid = h('div', { class: 'hub-arena__grid' });
        const filterDefs = [
          ['all', '✨ All'],
          ['hot', '🔥 Hot'],
          ['Board', '🎲 Board'],
          ['Cards', '🃏 Cards'],
          ['Arcade', '🕹️ Arcade'],
          ['Puzzle', '🧩 Puzzle'],
        ];
        const renderFilters = () => {
          filterStrip.replaceChildren(...filterDefs.map(([k, lbl]) => h('button', {
            type: 'button',
            role: 'tab',
            'aria-selected': String(arenaKind === k),
            class: `hub-arena__fchip${arenaKind === k ? ' is-on' : ''}`,
            onclick: () => {
              tap();
              arenaKind = k;
              renderFilters();
              renderArenaGrid();
            }
          }, [lbl])));
        };
        const renderArenaGrid = () => {
          const q = arenaSearchInput.value.trim().toLowerCase();
          let list = availableArenaGames();
          if (arenaKind === 'hot') list = list.filter(g => g.hot);
          else if (arenaKind !== 'all') list = list.filter(g => g.kind === arenaKind);
          if (q) {
            list = list.filter(g => `${g.name} ${g.aka || ''} ${g.kind || ''} ${g.slug}`.toLowerCase().includes(q));
          }
          if (!list.length) {
            arenaGrid.replaceChildren(
              h('p', { class: 'hub-sheet__note', style: 'grid-column:1 / -1; text-align:center; padding:18px 0;' }, ['No arena games match this filter.'])
            );
            return;
          }
          arenaGrid.replaceChildren(...list.map(g => h('button', {
            type: 'button',
            class: `hub-arena__item${g.slug === selectedArenaGame ? ' on' : ''}${g.hot ? ' hot' : ''}`,
            onclick: () => {
              tap();
              selectedArenaGame = g.slug;
              const fullG = bySlug(g.slug) || g;
              if (fullG.modes || fullG.slug === 'chess') {
                openModePickerModal(fullG, () => startRadarMatch(g.slug), { isArena: true });
              } else {
                startRadarMatch(g.slug);
              }
            }
          }, [
            g.hot ? h('span', { class: 'hub-arena__item-tag' }, ['🔥 HOT']) : null,
            gameIconSvg(g.slug, 32)
              ? h('span', { class: 'hub-arena__icon-orb', html: gameIconSvg(g.slug, 32) })
              : h('span', { class: 'hub-arena__icon-orb' }, [g.icon]),
            h('strong', { class: 'hub-arena__item-name' }, [g.name]),
            h('span', { class: 'hub-arena__item-info' }, [
              h('i', { class: 'hub-arena__online-dot' }),
              `${g.online} live`,
            ]),
            h('span', { class: 'hub-arena__item-play' }, ['▶ PLAY']),
          ])));
        };
        arenaSearchInput.addEventListener('input', renderArenaGrid);
        renderFilters();
        renderArenaGrid();

        return h('div', { class: 'hub-arena__card' }, [
          h('div', { class: 'hub-arena__card-head' }, [
            h('h2', { class: 'hub-arena__card-title' }, ['⚔️ Quick 1v1 Battles']),
            h('span', { class: 'hub-arena__count-pill' }, [`${availableArenaGames().length} Games`]),
          ]),
          wrapProSearch(arenaSearchInput, { cls: 'hub-arena__search' }),
          filterStrip,
          arenaGrid,
        ]);
      })(),
      // Live Public Tables
      h('div', { class: 'hub-arena__card' }, [
        h('div', { class: 'hub-arena__card-head' }, [
          h('h2', { class: 'hub-arena__card-title' }, [
            h('i', { class: 'hub-arena__pulse-dot' }),
            'Live Tables Radar',
          ]),
          h('span', { class: 'hub-arena__count-pill hub-arena__count-pill--live' }, ['Open Lobbies']),
        ]),
        h('div', { class: 'hub-arena__tables' }, [
          { slug: 'ludo', name: 'Ludo Express #1', icon: '🎲', cur: 2, max: 4, flag: '🇮🇳' },
          { slug: 'carrom', name: 'Carrom 3D #1', icon: '🎯', cur: 1, max: 2, flag: '🇮🇳' },
          { slug: 'chess', name: 'Chess Arena #1', icon: '♟️', cur: 1, max: 2, flag: '🇬🇧' },
          { slug: 'call-break', name: 'Call Break Spades #1', icon: '♠️', cur: 2, max: 4, flag: '🇮🇳' },
          { slug: 'four-in-a-row', name: '4 in a Row Duel #1', icon: '🔴', cur: 1, max: 2, flag: '🇩🇪' },
          { slug: 'bull-fight', name: 'Bull Fight Arena #1', icon: '🐂', cur: 1, max: 2, flag: '🇪🇸' },
          { slug: 'dots-and-boxes', name: 'Dots & Boxes #1', icon: '🔳', cur: 1, max: 2, flag: '🇯🇵' },
          { slug: 'nine-mens-morris', name: 'Nine Men’s Morris #1', icon: '🧿', cur: 1, max: 2, flag: '🇬🇷' },
          { slug: 'dominoes', name: '3D Dominoes #1', icon: '🎲', cur: 1, max: 2, flag: '🇮🇳' },
          { slug: 'super-over', name: 'Super Over Cricket #1', icon: '🏏', cur: 1, max: 2, flag: '🇮🇳' },
        ].map(table => h('div', { class: 'hub-arena__table' }, [
          h('div', { class: 'hub-arena__table-info' }, [
            gameIconSvg(table.slug, 26)
              ? h('span', { class: 'hub-arena__table-orb', html: gameIconSvg(table.slug, 26) })
              : h('span', { class: 'hub-arena__table-orb' }, [table.icon]),
            h('div', { class: 'hub-arena__table-text' }, [
              h('strong', {}, [`${table.flag} ${table.name}`]),
              h('div', { class: 'hub-arena__table-meta' }, [
                h('span', { class: 'hub-arena__seat-pill' }, [`🟢 ${table.cur}/${table.max} Seated`]),
                h('span', { class: 'hub-arena__seat-bar' }, [
                  h('i', { style: `width:${Math.round((table.cur / table.max) * 100)}%;` }),
                ]),
              ]),
            ]),
          ]),
          h('button', { type: 'button', class: 'hub-arena__table-join', onclick: () => {
            tap();
            startRadarMatch(table.slug);
          } }, ['⚔️ Join']),
        ]))),
      ]),
    ]);

    viewArena.replaceChildren(arenaSection);
  }

  function openSmartMatchFilterPopup(slug, onGo) {
    document.querySelectorAll('.hub-smf-popup').forEach(e => e.remove());
    const gObj = slug === '__any__' ? null : bySlug(slug);
    const titleTxt = gObj ? `${gObj.name} · Online Match` : 'Instant 1v1 Online Match';
    const close = () => { modal.remove(); };
    const modal = h('div', {
      class: 'hub-sheet hub-smf-popup',
      role: 'dialog',
      'aria-modal': 'true',
      onclick: (e) => { if (e.target === modal) close(); },
    }, [
      h('div', { class: 'hub-sheet__box', style: 'padding-bottom:calc(18px + env(safe-area-inset-bottom));' }, [
        h('div', { class: 'hub-sheet__head', style: 'margin-bottom:10px;' }, [
          h('div', { class: 'hub-sheet__who' }, [
            h('strong', { style: 'display:block; font:900 18px system-ui,sans-serif; color:#fff;' }, [titleTxt]),
            h('small', { class: 'hub-sheet__note', style: 'margin-top:2px;' }, ['Choose who you want to match with']),
          ]),
          h('button', { type: 'button', class: 'hub-sheet__x', 'aria-label': 'Close', onclick: close }, ['✕']),
        ]),
        buildSmartMatchFilterBar(),
        h('div', { style: 'display:flex; gap:10px; margin-top:14px;' }, [
          h('button', {
            type: 'button',
            class: 'hub-claim hub-claim--big',
            style: 'flex:1; margin:0;',
            onclick: () => {
              tap();
              close();
              onGo?.();
            },
          }, ['⚔️ Find Match Now']),
        ]),
      ]),
    ]);
    document.body.append(modal);
  }

  async function startRadarMatch(slug, radarOpts = {}) {
    tap();
    if (!radarOpts?._afterFilter) {
      openSmartMatchFilterPopup(slug, () => startRadarMatch(slug, { ...radarOpts, _afterFilter: true }));
      return;
    }
    const myAcctCheck = account() || {};
    let activeFilter = radarOpts.matchFilter || getSmartMatchFilter();
    if ((activeFilter === 'female' || activeFilter === 'male') && !canChat(myAcctCheck)) {
      activeFilter = 'any';
    }
    if (activeFilter !== 'any' && navigator.onLine) {
      const localBal = Math.max(0, Number(getLocalCpfVault().balance || 0));
      const isGoogle = myAcctCheck?.provider === 'google';
      if (!isGoogle || localBal < 1) {
        const goCpf = await showChitPlayConfirm({
          title: `Smart Match (${smartFilterLabel(activeFilter)}) Needs 1 CPF`,
          text: !isGoogle
            ? 'Sync with Google & collect +1 Free CPF to use Smart Match Filters — or play a Free Random 1v1 match right now!'
            : 'You have 0 CPF right now. Collect +1 Free CPF in your CPF Vault, or play Free Random 1v1!',
          icon: '🎯',
          confirmText: '💎 Open CPF Vault',
          cancelText: '🎲 Play Free Random',
        });
        if (goCpf) {
          openCpfModal();
          return;
        }
        activeFilter = 'any';
      }
    }
    const isAutoAny = slug === '__any__';
    const pickRandomArenaGame = () => {
      const arenaLive = availableArenaGames();
      const pool = arenaLive.filter(x => x.hot || ['super-over', 'ludo', 'chess', 'carrom', 'bull-fight', 'tunnel-race', 'dots-and-boxes', 'flying-chit'].includes(x.slug));
      const chosen = pool[Math.floor(Math.random() * pool.length)] || arenaLive[0];
        return chosen ? (bySlug(chosen.slug) || chosen) : null;
    };
    let g = isAutoAny ? null : (bySlug(slug) || availableArenaGames()[0]);
    if (!g && !isAutoAny) {
      return;
    }
    // Every online match is 1v1 (2 humans or 1 human + 1 AI Champion); if a game's rules require 3+ seats, AI Champions fill seats 3+
    const targetSeats = g ? Math.max(g.min || 2, 2) : 2;
    if (g) {
      try { localStorage.setItem(RECENT, JSON.stringify([g.slug, ...recentIds().filter(id => id !== g.slug)].slice(0, 8))); } catch {}
    }

    // Web Audio Sound Generators (zero external asset dependency)
    function playRollerTick() {
      try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(650, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(180, audioCtx.currentTime + 0.035);
        gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + 0.035);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.035);
      } catch {}
    }

    function playMatchFoundSound() {
      try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, audioCtx.currentTime + i * 0.08);
          gain.gain.setValueAtTime(0.09, audioCtx.currentTime + i * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + i * 0.08 + 0.28);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(audioCtx.currentTime + i * 0.08);
          osc.stop(audioCtx.currentTime + i * 0.08 + 0.3);
        });
      } catch {}
    }

    // OFFLINE HANDLING:
    if (!navigator.onLine) {
      const offlineGame = g || pickRandomArenaGame();
      showLegalModal('📡 Offline Play Mode', [
        '⚠️ No active internet connection detected.',
        `Connecting you directly to offline practice match against AI Bot in ${offlineGame.name}!`,
        'Enjoy 100% free gameplay anytime offline!'
      ]);
      setTimeout(() => {
        const m = document.querySelector('.hub-sheet[aria-label="📡 Offline Play Mode"]');
        if (m) m.remove();
        location.href = `/play/?game=${encodeURIComponent(offlineGame.slug)}&mode=bot`;
      }, 1400);
      return;
    }

    const myAcct = account() || {};
    const userCountry = myAcct.country || profile.country || 'IN';
    const countryObj = countryList().find(c => c.code === userCountry) || { code: 'IN', name: 'India', flag: '🇮🇳' };
    const userCountryName = countryObj.name;
    const userCountryFlag = countryObj.flag;
    const userGender = myAcct.gender || 'm';
    const userGenderMark = userGender === 'f' ? '♀' : '♂';
    const userPhoto = localStorage.getItem('chitplay.photo') || profile.photo || localStorage.getItem(`chitplay.avatar.cache.${myAcct.id}`) || '';
    const userName = profile.name || myAcct.name || 'You';

    const strictCountry = activeFilter === 'country';
    const filterGender = (activeFilter === 'female' || activeFilter === 'male') ? activeFilter : 'any';
    let rollerPool = pickSmartChampions({
      country: userCountry,
      gender: filterGender,
      limit: strictCountry ? 20 : 32,
      strictCountry,
    });
    if (!rollerPool.length) rollerPool = [...AI_BOTS.slice(0, 20)];
    for (let i = rollerPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rollerPool[i], rollerPool[j]] = [rollerPool[j], rollerPool[i]];
    }
    const opp = rollerPool[Math.floor(Math.random() * rollerPool.length)] || AI_BOTS[0];

    let timer = null;
    let cdInterval = null;
    let rollerInterval = null;
    const isRealOnly = Boolean(radarOpts?.realOnly);
    const cpfStake = Math.max(0, Math.floor(Number(radarOpts?.cpfStake || 0)));
    const cpfWin = Math.max(0, Math.floor(Number(radarOpts?.cpfWin || 0)));
    let remainingSec = Math.max(10, Math.floor(Number(radarOpts?.waitSec || 15)));
    let matchFound = false;

    // Remove any stale modals
    document.querySelectorAll('.hub-radar-modal').forEach(e => e.remove());

    const initBadgeSvg = !isAutoAny && g ? gameIconSvg(g.slug, 24) : '';
    const gameBadgeIco = initBadgeSvg
      ? h('span', { style: 'font-size:20px;display:inline-flex;align-items:center;', html: initBadgeSvg })
      : h('span', { style: 'font-size:20px;' }, [isAutoAny ? '⚡' : (g.icon || '🎮')]);
    const gameBadgeTxt = h('strong', {}, [isAutoAny ? 'AUTO MATCH · Any Waiting Game' : `${g.name} · ${targetSeats > 2 ? '1v1 + AI Champions' : '1v1 Online Battle'}`]);
    const gameBadge = h('div', { class: 'hub-radar__game-badge' }, [gameBadgeIco, gameBadgeTxt]);
    const filterBadge = activeFilter !== 'any'
      ? h('div', { class: 'cp-smf-radar-badge' }, [`🎯 ${smartFilterLabel(activeFilter)} Filter`])
      : null;

    const statusTitle = h('h3', { class: 'hub-radar__status' }, [isAutoAny ? '⚡ Auto Matching…' : '🔍 Finding Opponent…']);
    const statusSub = h('p', { class: 'hub-radar__sub' }, [
      isAutoAny
        ? `Finding any waiting player across all games · ⏳ ${remainingSec}s`
        : `Scanning ${userCountryName} & world lobby · ⏳ ${remainingSec}s`
    ]);

    // YOU Slot (Left)
    const myFace = userPhoto
      ? h('img', { src: userPhoto, alt: userName })
      : h('span', { style: 'font-size:26px; font-weight:900; color:#ffd27a;' }, [userName[0].toUpperCase()]);

    const mySlot = h('div', { class: 'hub-match-slot' }, [
      h('div', { class: 'hub-match-avatar' }, [myFace]),
      h('strong', { class: 'hub-match-name' }, [`${userCountryFlag} ${userName} `, h('span', { style: `color:${userGender === 'f' ? '#ff6b9d' : '#38bdf8'}` }, [userGenderMark])]),
      h('span', { class: 'hub-match-sub' }, ['YOU (Pro)']),
    ]);

    // VS Emblem (Center)
    const vsEmblem = h('div', { class: 'hub-match-vs' }, [
      h('div', { class: 'hub-match-vs__emblem' }, ['VS']),
    ]);

    // OPPONENT Roller Slot (Right)
    const oppImg = h('img', { src: opp.photo || './assets/bots/female_bot_1.jpg', alt: 'Opponent' });
    const oppAvatar = h('div', { class: 'hub-match-avatar rolling' }, [oppImg]);
    const oppName = h('strong', { class: 'hub-match-name' }, ['Searching…']);
    const oppSub = h('span', { class: 'hub-match-sub rolling-tag' }, ['? SEARCHING…']);

    const oppSlot = h('div', { class: 'hub-match-slot hub-match-slot--opponent' }, [
      oppAvatar,
      oppName,
      oppSub
    ]);

    // Roulette Roller Stage
    const matchStage = h('div', { class: 'hub-match-stage' }, [
      mySlot,
      vsEmblem,
      oppSlot
    ]);

    const cancelBtn = h('button', {
      type: 'button',
      class: 'hub-radar__cancel',
      onclick: () => {
        matchFound = true;
        if (timer) clearTimeout(timer);
        if (cdInterval) clearInterval(cdInterval);
        if (rollerInterval) clearInterval(rollerInterval);
        cleanQueue(true);
        modal.remove();
      }
    }, ['✕ Cancel']);

    const skipBtn = h('button', {
      type: 'button',
      class: 'hub-radar__skip-btn',
      onclick: () => triggerMatchFound(false)
    }, ['⚡ Match AI Champion Now ›']);

    const actionRow = h('div', { class: 'hub-radar__actions' }, isRealOnly ? [cancelBtn] : [cancelBtn, skipBtn]);

    // ChitPlay Official Community Promo (Instagram & YouTube)
    const igLogoSvg = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="igG" x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f58529"/><stop offset="0.5" stop-color="#dd2a7b"/><stop offset="1" stop-color="#8134af"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#igG)"/><circle cx="12" cy="12" r="4.5" stroke="#fff" stroke-width="2"/><circle cx="17.3" cy="6.7" r="1.3" fill="#fff"/></svg>';
    const ytLogoSvg = '<svg viewBox="0 0 24 24" width="18" height="18" xmlns="http://www.w3.org/2000/svg"><rect x="1.5" y="4.5" width="21" height="15" rx="4.2" fill="#FF0000"/><polygon points="10,8.8 16,12 10,15.2" fill="#FFFFFF"/></svg>';
    const adBanner = h('div', { class: 'hub-radar__social-banner' }, [
      h('div', { class: 'hub-radar__social-head' }, [
        h('span', { class: 'hub-radar__social-title' }, ['🌟 Follow & Share Feedback']),
        h('span', { class: 'hub-radar__social-sub' }, ['Official ChitPlay'])
      ]),
      h('div', { class: 'hub-radar__social-links' }, [
        h('a', {
          class: 'hub-radar__social-btn hub-radar__social-btn--ig',
          href: 'https://www.instagram.com/chitplaygame?avpt=MW1najBuZHdhN3hqNg==',
          target: '_blank',
          rel: 'noopener noreferrer'
        }, [
          h('span', { class: 'hub-radar__social-ico', html: igLogoSvg }),
          h('span', {}, ['Follow Instagram'])
        ]),
        h('a', {
          class: 'hub-radar__social-btn hub-radar__social-btn--yt',
          href: 'https://youtube.com/@chitplaygame?si=O-g1re4x0eBXzbeI',
          target: '_blank',
          rel: 'noopener noreferrer'
        }, [
          h('span', { class: 'hub-radar__social-ico', html: ytLogoSvg }),
          h('span', {}, ['Subscribe YouTube'])
        ])
      ])
    ]);

    const modal = h('div', { class: 'hub-sheet hub-radar-modal' }, [
      h('div', { class: 'hub-radar-box' }, [
        gameBadge,
        filterBadge,
        statusTitle,
        statusSub,
        matchStage,
        actionRow,
        adBanner
      ])
    ]);
    document.body.append(modal);

    // Active Roulette Roller Loop (every 130ms cycles through rich pool of online profiles & AI Champions)
    let rollerIdx = 0;
    rollerInterval = setInterval(() => {
      if (matchFound) return;
      rollerIdx = (rollerIdx + 1) % rollerPool.length;
      const b = rollerPool[rollerIdx];
      if (b && b.photo) {
        oppImg.src = b.photo;
        const bFlag = flagOf(b.country);
        const bGender = b.gender === 'f' ? '♀' : '♂';
        const bColor = b.gender === 'f' ? '#ff6b9d' : '#38bdf8';
        oppName.replaceChildren(
          document.createTextNode(`${bFlag} ${b.name} `),
          h('span', { style: `color:${bColor}` }, [bGender]),
        );
      }
      playRollerTick();
    }, 130);

    const modeVariant = radarOpts?.forceStyle
      ? String(radarOpts.forceStyle)
      : ((!isAutoAny && g)
        ? (g.slug === 'chess' ? (opt.clock() || 'noclock') : (g.modes ? opt.style(g) : ''))
        : '');
    const matchQueueKey = radarOpts?.customQueueKey
      ? String(radarOpts.customQueueKey)
      : (isAutoAny ? '__any__' : (modeVariant ? `${g.slug}__${modeVariant}` : g.slug));

    // All players can join real 1v1 matchmaking (text chat stays strictly 18+ protected!)
    const allowRealRandom = true;
    let queueUnsub = null;
    if (allowRealRandom) {
      import('./firebase.js?v=20261124-0040').then(fb => {
        const myCpfVault = getLocalCpfVault();
        const amInfluencer = Boolean(myCpfVault?.isInfluencer || Number(myCpfVault?.totalInfluenceCpf || 0) >= 100 || fb.currentUser?.()?.isInfluencer);
        fb.joinMatchmakingQueue(matchQueueKey, {
          cpid: myAcct.id,
          name: profile.name || 'Player',
          photo: userPhoto,
          country: userCountry,
          gender: myAcct.gender || 'm',
          age: Number(myAcct.age || 0) || null,
          isInfluencer: amInfluencer,
          matchFilter: activeFilter,
        }).catch(() => {});

        queueUnsub = fb.listenToMatchmakingQueue(matchQueueKey, (data) => {
          if (matchFound) return;
          triggerMatchFound(true, {
            name: data.oppName || 'Pro Player',
            country: data.oppCountry || userCountry,
            gender: data.oppGender || 'm',
            photo: data.oppPhoto || '',
            cpid: data.oppCpid || '',
            uid: data.oppUid || '',
            isInfluencer: !!data.oppIsInfluencer,
            code: data.roomCode,
            matchedGameKey: data.matchedGameKey || '',
            isHost: data.role === 'host'
          });
        });
      }).catch(() => {});
    }

    const cleanQueue = (leaveNow = true) => {
      if (realCheckInterval) clearInterval(realCheckInterval);
      if (queueUnsub) { try { queueUnsub(); } catch {} queueUnsub = null; }
      if (leaveNow && allowRealRandom) import('./firebase.js?v=20261124-0040').then(fb => fb.leaveMatchmakingQueue(matchQueueKey)).catch(() => {});
    };

    // Look for real waiting players in Firestore queue & pair up immediately (18+ only)
    async function checkRealPlayers() {
      if (matchFound || !allowRealRandom) return;
      try {
        const fb = await import('./firebase.js?v=20261124-0040');
        const paired = await fb.findAndPairMatchmakingOpponent(matchQueueKey, {
          name: profile.name || 'Player',
          cpid: myAcct.id || '',
          gender: myAcct.gender || 'm',
          photo: userPhoto,
          matchFilter: activeFilter,
        }, userCountry);

        if (paired && !matchFound) {
          triggerMatchFound(true, paired);
          return;
        }
      } catch (e) {}

      if (!isAutoAny && activeFilter === 'any') {
        try {
          const { peekTables, tableCode } = await import('../net/nearby.js?v=20261120-0817');
          const testCodes = [tableCode(matchQueueKey, 1), tableCode(matchQueueKey, 2)];
          const tables = await peekTables(testCodes, 2200);
          const waitingReal = tables.find(t => !t.locked && t.seats > 0);
          if (waitingReal && !matchFound) {
            triggerMatchFound(true, {
              name: waitingReal.waiting || 'Pro Player',
              country: waitingReal.country || userCountry,
              lv: waitingReal.lv || 9,
              code: waitingReal.code,
              isHost: false
            });
          }
        } catch (e) {}
      }
    }
    const realCheckInterval = setInterval(checkRealPlayers, 3000);
    setTimeout(checkRealPlayers, 500);

    function triggerMatchFound(isReal = false, realData = null) {
      if (matchFound) return;
      matchFound = true;
      if (timer) clearTimeout(timer);
      if (cdInterval) clearInterval(cdInterval);
      if (rollerInterval) clearInterval(rollerInterval);
      cleanQueue(!isReal);

      playMatchFoundSound();

      actionRow.style.display = 'none';

      const oppData = isReal ? {
        name: realData.name || 'Pro Player',
        country: realData.country || userCountry,
        lv: realData.lv || 9,
        gender: realData.gender || 'm',
        photo: realData.photo || '',
        cpid: realData.cpid || '',
        uid: realData.uid || '',
        isInfluencer: !!realData.isInfluencer,
        isReal: true,
        code: realData.code,
        isHost: !!realData.isHost
      } : {
        ...opp,
        isReal: false
      };

      // Lock Opponent Avatar
      oppAvatar.classList.remove('rolling');
      oppAvatar.classList.add('matched');
      if (oppData.photo) {
        oppImg.src = oppData.photo;
      } else if (isReal) {
        oppAvatar.replaceChildren(h('span', { style: 'font-size:26px; font-weight:900; color:#ffd27a;' }, [(oppData.name || 'P')[0].toUpperCase()]));
      }
      const oppFlag = flagOf(oppData.country);
      const oppGender = oppData.gender === 'f' ? '♀' : '♂';
      const oppColor = oppData.gender === 'f' ? '#ff6b9d' : '#38bdf8';
      oppName.replaceChildren(
        document.createTextNode(`${oppFlag} ${oppData.name || 'Player'} `),
        h('span', { style: `color:${oppColor}` }, [oppGender]),
        ...(oppData.isInfluencer ? [h('span', { class: 'cp-inf-verified-inline', title: 'Verified Influencer', html: verifiedBadgeSvg(15) })] : []),
      );
      oppSub.className = 'hub-match-sub matched-tag';
      oppSub.textContent = isReal ? 'LIVE RIVAL ✓' : 'AI CHAMPION ✓';

      // Resolve final game: if Auto Match found a waiting player in a specific game, switch straight to THEIR game!
      let matchedStyleOverride = '';
      let matchedClockOverride = '';
      if (isReal && realData?.matchedGameKey && realData.matchedGameKey !== '__any__') {
        const [mSlug, mVar] = String(realData.matchedGameKey).split('__');
        const foundG = bySlug(mSlug);
        if (foundG) {
          g = foundG;
          if (mVar) {
            if (foundG.slug === 'chess' && mVar !== 'noclock') matchedClockOverride = mVar;
            else if (foundG.modes?.some(m => m[0] === mVar)) matchedStyleOverride = mVar;
          }
        }
      }
      if (!g) g = pickRandomArenaGame();
      selectedArenaGame = g.slug;
      try { localStorage.setItem(RECENT, JSON.stringify([g.slug, ...recentIds().filter(id => id !== g.slug)].slice(0, 8))); } catch {}
      const foundBadgeSvg = gameIconSvg(g.slug, 24);
      if (foundBadgeSvg) gameBadgeIco.innerHTML = foundBadgeSvg;
      else gameBadgeIco.textContent = g.icon || '🎮';
      gameBadgeTxt.textContent = `${g.name} · ${isReal ? 'Real 1v1 Match' : '1v1 Battle'}`;

      // ZERO-LOSS SMART FILTER RULE: Deduct ONLY when a REAL online opponent matches the exact filter!
      if (activeFilter !== 'any') {
        const isExactRealMatch = Boolean(isReal && filterMatchesOpponent(activeFilter, userCountry, oppData));
        const fCost = smartFilterCost(activeFilter) || 2;
        if (isExactRealMatch) {
          const gemsOnly = isGemsOnlyFilter(activeFilter);
          const useCpf = !gemsOnly && canUseCpfFilterToday() && Number(getLocalCpfVault().balance || 0) >= fCost;
          if (useCpf) {
            recordCpfFilterUse();
            if (filterBadge) {
              filterBadge.className = 'cp-smf-radar-badge is-charged';
              filterBadge.textContent = `✨ Exact ${smartFilterLabel(activeFilter)} Match! -${fCost} CPF`;
            }
            import('./firebase.js?v=20261124-0040').then(async fb => {
              const u = fb.currentUser?.() || await fb.ready?.();
              if (!u?.uid) return;
              const res = await fb.spendCpfPoints?.(u.uid, fCost, `Smart Match: ${smartFilterLabel(activeFilter)}`, {
                oppName: oppData.name || 'Opponent',
                game: g?.name || '',
              });
              if (res?.ok && res.vault) saveLocalCpfVault(res.vault);
            }).catch(() => {});
          } else if (spendGems(fCost)) {
            if (filterBadge) {
              filterBadge.className = 'cp-smf-radar-badge is-charged';
              filterBadge.textContent = `✨ Exact ${smartFilterLabel(activeFilter)} Match! -${fCost} Gems`;
            }
          }
        } else {
          if (filterBadge) {
            filterBadge.className = 'cp-smf-radar-badge is-free';
            filterBadge.textContent = '🤖 AI Champion Joined';
          }
        }
      }

      // Lock Status Titles
      const launchDelayMs = (isReal && oppData.code) ? (oppData.isHost ? 250 : 650) : 350;
      statusTitle.className = 'hub-radar__status matched-text';
      statusTitle.textContent = isReal ? '🎉 Real Opponent Found!' : '⚔️ MATCH FOUND!';
      statusSub.textContent = `Starting ${g.name} with ${oppData.name}…`;

      try {
        localStorage.setItem('chitplay.arena.opponent', JSON.stringify(oppData));
        if (oppData.photo) {
          if (oppData.cpid) localStorage.setItem(`chitplay.avatar.cache.${oppData.cpid}`, oppData.photo);
          if (oppData.uid) localStorage.setItem(`chitplay.avatar.cache.${oppData.uid}`, oppData.photo);
          if (oppData.name) localStorage.setItem(`chitplay.avatar.cache.${oppData.name}`, oppData.photo);
        }
        if (oppData.isInfluencer) {
          if (oppData.cpid) localStorage.setItem(`chitplay.badge.cache.${String(oppData.cpid).toUpperCase()}`, '1');
          if (oppData.uid) localStorage.setItem(`chitplay.badge.cache.${oppData.uid}`, '1');
        }
        profile.noteRivals([{
          name: oppData.name,
          weekly: 0,
          cpid: oppData.cpid || '',
          uid: oppData.uid || '',
          country: oppData.country || userCountry,
          gender: oppData.gender || 'm',
          photo: oppData.photo || ''
        }]);
      } catch (e) {}

      setTimeout(async () => {
        if (isRealOnly && isReal && cpfStake > 0) {
          try {
            const fb = await import('./firebase.js?v=20261124-0040');
            const u = fb.currentUser?.() || await fb.ready?.();
            if (u?.uid && fb.spendCpfPoints) {
              const sp = await fb.spendCpfPoints(u.uid, cpfStake, `CPF Battle Entry (${g.name})`, { oppName: oppData.name || 'Opponent' });
              if (sp?.ok && sp.vault) saveLocalCpfVault(sp.vault);
            }
          } catch {}
          recordLocalCpfActivity({ kind: 'spend', amount: cpfStake, title: `⚔️ Ludo Battle Entry`, sub: `vs ${oppData.name || 'Opponent'} · ${new Date().toLocaleString()}` });
        } else if (isRealOnly && isReal && cpfWin > 0) {
          recordLocalCpfActivity({ kind: 'credit', amount: 0, title: `🎬 Free Ludo Battle Entry`, sub: `vs ${oppData.name || 'Opponent'} · ${new Date().toLocaleString()}` });
        }
        modal.remove();
        const finalSeats = isAutoAny ? Math.max(g.min || 2, 2) : targetSeats;
        const finalStyle = radarOpts?.forceStyle || matchedStyleOverride || (g.modes ? opt.style(g) : '');
        const finalClock = matchedClockOverride || (g.slug === 'chess' ? opt.clock() : '');
        const battleParams = (isRealOnly && cpfWin > 0 && oppData.code)
          ? `&cpfBattle=${encodeURIComponent(oppData.code)}&cpfWin=${cpfWin}&cpfFree=${cpfStake === 0 ? 1 : 0}`
          : '';
        const extraParams = [
          `&n=${finalSeats}`,
          finalStyle ? `&style=${encodeURIComponent(finalStyle)}` : '',
          g.skill ? `&level=${encodeURIComponent(opt.level())}` : '',
          g.slug === 'chess' ? `&rating=${encodeURIComponent(opt.rating())}` : '',
          finalClock ? `&clock=${encodeURIComponent(finalClock)}` : '',
          g.rules && opt.rules(g).length ? `&rules=${encodeURIComponent(opt.rules(g).join(','))}` : '',
          battleParams,
        ].join('');
        if (isReal && oppData.code) {
          if (oppData.isHost) {
            location.href = `/play/?game=${encodeURIComponent(g.slug)}&mode=nearby&room=${encodeURIComponent(oppData.code)}&party=1&arena=1&auto=1${extraParams}`;
          } else {
            location.href = `/play/?game=${encodeURIComponent(g.slug)}&join=${encodeURIComponent(oppData.code)}&arena=1&auto=1${extraParams}`;
          }
        } else {
          location.href = `/play/?game=${encodeURIComponent(g.slug)}&mode=arena&fresh=1&botId=${encodeURIComponent(oppData.uid || oppData.cpid)}${extraParams}`;
        }
      }, launchDelayMs);
    }

    cdInterval = setInterval(() => {
      remainingSec--;
      if (remainingSec > 0) {
        statusSub.textContent = isRealOnly
          ? `Waiting for real player in ${g.name} Battle · ⏳ ${remainingSec}s`
          : isAutoAny
            ? `Finding any waiting player across all games · ⏳ ${remainingSec}s`
            : `Scanning ${userCountryName} & world lobby · ⏳ ${remainingSec}s`;
      } else {
        clearInterval(cdInterval);
        if (isRealOnly) {
          matchFound = true;
          if (rollerInterval) clearInterval(rollerInterval);
          cleanQueue(true);
          statusTitle.textContent = '⏳ No Real Player Found';
          statusSub.textContent = '0 CPF deducted · Please try again in a moment!';
          setTimeout(() => modal.remove(), 1700);
        } else {
          triggerMatchFound(false);
        }
      }
    }, 1000);
  }
  openRadarMatchmaking = startRadarMatch;

  /* ────────── CPF BATTLE TAB (REAL 1v1 LUDO NORMAL ONLY) ────────── */
  function paintBattle() {
    const myAcct = account() || {};
    const bal = Math.max(0, Number(getLocalCpfVault().balance || 0));
    const balEl = h('button', {
      type: 'button',
      class: 'hub-battle__bal',
      onclick: () => { tap(); openCpfModal(); },
    }, [
      h('span', { html: cpfGemSvg(15), style: 'display:inline-flex;' }),
      h('strong', {}, [`${bal} CPF`]),
    ]);

    const tiers = [
      { id: 'free', entry: 0, win: 1, adRequired: true, queueKey: 'cpf_battle_ludo_free', badge: 'WATCH AD · FREE', useCpfLogo: false, title: 'Free Battle', sub: 'Watch 1 Rewarded Ad to enter · Win +1 CPF', cta: '▶ Watch Ad & Play', accent: '#22c55e' },
      { id: 'c1', entry: 1, win: 2, adRequired: false, queueKey: 'cpf_battle_ludo_1', badge: '1 CPF ENTRY', useCpfLogo: true, title: '1 CPF Battle', sub: 'Real 1v1 Ludo Classic · Winner gets +2 CPF', cta: '⚔️ Play 1 CPF', accent: '#38bdf8' },
      { id: 'c3', entry: 3, win: 6, adRequired: false, queueKey: 'cpf_battle_ludo_3', badge: '3 CPF ENTRY', useCpfLogo: true, title: '3 CPF Battle', sub: 'Real 1v1 Ludo Classic · Winner gets +6 CPF', cta: '⚔️ Play 3 CPF', accent: '#a855f7' },
      { id: 'c5', entry: 5, win: 10, adRequired: false, queueKey: 'cpf_battle_ludo_5', badge: '5 CPF ENTRY', useCpfLogo: true, title: '5 CPF Battle', sub: 'Real 1v1 Ludo Classic · Winner gets +10 CPF', cta: '⚔️ Play 5 CPF', accent: '#f59e0b' },
    ];

    async function handleBattlePlay(tier, btnEl) {
      tap();
      // 1. Local verification: user MUST have collected the latest 4-hour CPF bonus first!
      const slotInfo = getClientSlotInfo();
      const v = getLocalCpfVault();
      const todayCnt = v.todayDate === slotInfo.dayStr ? Number(v.todayCount || 0) : 0;
      if (todayCnt < 6 && v.lastSlotKey !== slotInfo.slotKey) {
        const goCollect = await showChitPlayConfirm({
          title: 'Collect Latest CPF First',
          text: 'You have not collected your latest 4-hour CPF bonus yet. Please collect it first!',
          icon: '✨',
          confirmText: 'Collect CPF',
          cancelText: 'Cancel',
        });
        if (goCollect) openCpfModal();
        return;
      }
      // 2. Real player battle requires online + Google account (or sufficient CPF)
      if (!navigator.onLine) {
        await showChitPlayConfirm({ title: 'Internet Required', text: 'CPF Battle is played online with real players only.', icon: '📡', confirmText: 'OK', cancelText: 'Close' });
        return;
      }
      const acctNow = account() || {};
      if (tier.entry > 0) {
        const curBal = Math.max(0, Number(getLocalCpfVault().balance || 0));
        if (acctNow.provider !== 'google' || curBal < tier.entry) {
          const goCpf = await showChitPlayConfirm({
            title: acctNow.provider !== 'google' ? 'Google Login Required' : `Need ${tier.entry} CPF`,
            text: acctNow.provider !== 'google'
              ? 'Sign in with Google and collect CPF to join a CPF Battle.'
              : `You need ${tier.entry} CPF for this battle (current balance: ${curBal} CPF).`,
            icon: '✨',
            confirmText: 'Open CPF Vault',
            cancelText: 'Cancel',
          });
          if (goCpf) openCpfModal();
          return;
        }
      }
      // 3. Free Entry requires watching a Rewarded Ad first
      if (tier.adRequired) {
        const origTxt = btnEl.textContent;
        btnEl.disabled = true;
        btnEl.textContent = '🎬 Loading Ad…';
        let earned = false;
        try {
          const ads = await import('./native-ads.js?v=20261124-0100');
          earned = ads.rewardOn() ? await ads.appReward() : false;
        } catch {}
        btnEl.disabled = false;
        btnEl.textContent = origTxt;
        if (!earned) {
          await showChitPlayConfirm({ title: 'Ad Required', text: 'Please watch the full Rewarded Ad to enter the Free CPF Battle.', icon: '🎬', confirmText: 'OK', cancelText: 'Close' });
          return;
        }
      }
      // 4. Launch 60-second REAL-PLAYER-ONLY Ludo Classic matchmaking!
      startRadarMatch('ludo', {
        _afterFilter: true,
        matchFilter: 'any',
        realOnly: true,
        waitSec: 60,
        customQueueKey: tier.queueKey,
        forceStyle: 'classic',
        cpfStake: tier.entry,
        cpfWin: tier.win,
      });
    }

    const ludoGame = bySlug('ludo') || { slug: 'ludo', name: 'Ludo', accent: '#e11d48', icon: '🎲' };
    const wrap = h('div', { class: 'hub-battle' }, [
      h('div', { class: 'hub-battle__topbar' }, [
        h('button', {
          type: 'button',
          class: 'hub-battle__lb',
          onclick: () => { tap(); openLeaderboardModal(); },
        }, ['🏆 Leaderboard']),
        balEl,
      ]),
      h('section', { class: 'hub-battle__hero' }, [
        h('div', { class: 'hub-battle__hero-copy' }, [
          h('span', { class: 'hub-battle__pill' }, ['⚔️ REAL 1v1 · LUDO CLASSIC']),
          h('h1', { class: 'hub-battle__title' }, ['CPF Battle Arena']),
          h('p', { class: 'hub-battle__sub' }, ['Play real 1v1 Ludo & win CPF directly to your Vault']),
          h('div', { class: 'hub-battle__chips' }, [
            h('span', {}, ['👥 Real Players']),
            h('span', {}, ['⏳ 60s Match']),
            h('span', {}, ['💎 Instant Win']),
          ]),
        ]),
        h('span', { class: 'hub-battle__hero-logo', 'aria-hidden': 'true', html: logoSvg(ludoGame, 88) }),
      ]),
      h('div', { class: 'hub-battle__list' }, tiers.map(tier => {
        const btn = h('button', {
          type: 'button',
          class: `hub-battle__cta${tier.entry === 0 ? ' is-free' : ''}`,
          onclick: () => handleBattlePlay(tier, btn),
        }, [tier.cta]);
        return h('article', { class: 'hub-battle__card', style: `--b-accent:${tier.accent}` }, [
          h('div', { class: 'hub-battle__card-main' }, [
            h('span', { class: 'hub-battle__ludo-ico', 'aria-hidden': 'true', html: logoSvg(ludoGame, 58) }),
            h('div', { class: 'hub-battle__card-copy' }, [
              h('div', { class: 'hub-battle__card-badges' }, [
                h('span', { class: 'hub-battle__tier', style: 'display:inline-flex; align-items:center; gap:5px;' }, [
                  ...(tier.useCpfLogo ? [h('span', { html: cpfGemSvg(12), style: 'display:inline-flex;' })] : []),
                  tier.badge,
                ]),
                h('span', { class: 'hub-battle__win' }, [
                  'Win ',
                  h('span', { html: cpfGemSvg(12), style: 'display:inline-flex;' }),
                  ` +${tier.win} CPF`,
                ]),
              ]),
              h('strong', {}, [tier.title]),
              h('small', {}, [tier.sub]),
            ]),
          ]),
          btn,
        ]);
      })),
    ]);
    viewBattle.replaceChildren(wrap);
  }
  window.addEventListener('chitplay:cpf-changed', () => { if (currentTab === 'battle') try { paintBattle(); } catch {} });

  function openJoinModal() {
    const pinInput = h('input', {
      class: 'cp-field__input cp-field__input--noico',
      placeholder: '0 0 0 0 0 0',
      maxlength: '6',
      type: 'tel',
      inputmode: 'numeric',
      pattern: '[0-9]*',
      enterkeyhint: 'go',
      style: 'text-align:center; font:900 24px ui-monospace,monospace; letter-spacing:8px; height:56px;'
    });
    const pinCount = h('span', { class: 'cp-field__count' }, ['0/6']);
    const pinField = h('div', { class: 'cp-field', style: 'text-align:left; margin-top:10px;' }, [
      h('div', { class: 'cp-field__head' }, [
        h('label', { class: 'cp-field__label' }, ['🔑 6-Digit Room Code']),
        pinCount,
      ]),
      pinInput,
    ]);
    const errorNote = h('div', { class: 'cp-form-toast cp-form-toast--err', role: 'alert', style: 'margin-top:8px;' });
    const tryJoin = () => {
      const code = pinInput.value.replace(/\D/g, '').slice(0, 6);
      if (/^\d{6}$/.test(code)) {
        modal.remove();
        location.href = `/play/?join=${code}&auto=1`;
      } else {
        pinField.classList.add('cp-field--err');
        errorNote.textContent = 'Enter all 6 numeric digits of your friend’s room code.';
        errorNote.classList.add('is-show');
        pinInput.focus();
      }
    };
    pinInput.addEventListener('input', () => {
      const clean = pinInput.value.replace(/\D/g, '').slice(0, 6);
      if (pinInput.value !== clean) pinInput.value = clean;
      pinCount.textContent = `${clean.length}/6`;
      pinField.classList.toggle('cp-field--ok', clean.length === 6);
      pinField.classList.remove('cp-field--err');
      errorNote.classList.remove('is-show');
    });
    pinInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryJoin(); });
    const modal = h('div', { class: 'hub-sheet hub-join-modal', role: 'dialog', 'aria-modal': 'true' }, [
      h('div', { class: 'hub-sheet__box', style: 'text-align:center;' }, [
        h('div', { class: 'hub-sheet__head' }, [
          h('div', { class: 'hub-sheet__who' }, [
            h('strong', { class: 'hub-league__title' }, ['🔑 Join Game Room']),
            h('small', { class: 'hub-sheet__note' }, ['Enter the 6-digit code shared by your friend']),
          ]),
          h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
        ]),
        pinField,
        errorNote,
        h('div', { class: 'cp-form-actions', style: 'margin-top:14px;' }, [
          h('button', { type: 'button', class: 'cp-btn-ghost', onclick: () => modal.remove() }, ['Cancel']),
          h('button', { type: 'button', class: 'cp-btn-primary', onclick: tryJoin }, ['🚀 Join Room']),
        ]),
      ]),
    ]);
    document.body.append(modal);
    setTimeout(() => pinInput.focus(), 140);
  }

  function renderPersonRow(person, mode = 'challenge_chat', onAccept = null, onDecline = null) {
    const mark = genderMark(person.gender);
    const displayName = (person.cpid && localStorage.getItem(`chitplay.name.cache.${person.cpid}`)) || (person.uid && localStorage.getItem(`chitplay.name.cache.${person.uid}`)) || person.name || 'Player';
    const letter = (displayName || '?')[0].toUpperCase();
    const cachedPhoto = person.photo || localStorage.getItem(`chitplay.avatar.cache.${person.cpid}`) || (person.uid ? localStorage.getItem(`chitplay.avatar.cache.${person.uid}`) : '');
    const avatarEl = h('div', { class: 'hub-fr-avatar-wrap', onclick: () => openUserProfileModal({ ...person, name: displayName, photo: cachedPhoto || person.photo || '' }), style: 'cursor:pointer;', title: 'View Gamer Profile' }, [
      h('div', { class: 'hub-fr-avatar' }, [
        cachedPhoto ? h('img', { src: cachedPhoto, alt: '' }) : h('span', {}, [letter])
      ]),
      ...(person.isInfluencer ? [h('span', { class: 'ingame-vs-cpf-badge', style: 'top:-3px; right:-3px; width:16px; height:16px;', title: 'Shining CPF Badge', html: verifiedBadgeSvg(11) })] : []),
    ]);

    const subText = person.isBot
      ? `🤖 AI Companion · ${person.status || 'Online'}`
      : (person.cpid ? `ID: ${person.cpid}` : (person.status || 'ChitPlay Player'));

    const nameStrong = h('strong', { style: 'display:flex; align-items:center; gap:6px;' }, [
      `${flagOf(person.country)} ${displayName}`,
      h('span', { style: `color:${mark.color}; font-size:12px;` }, [mark.icon]),
      ...(person.isInfluencer ? [h('span', { class: 'cp-inf-verified-inline', style: 'margin-left:2px; padding:1px 4px;', title: 'Shining CPF Badge', html: verifiedBadgeSvg(12) })] : []),
    ]);
    if (!person.isInfluencer && !person.isBot && (person.uid || person.cpid)) {
      import('./firebase.js?v=20261124-0040').then(async fb => {
        const u = person.uid ? await fb.userById?.(person.uid).catch(() => null) : await fb.findByCpid?.(person.cpid).catch(() => null);
        if (u?.isInfluencer && document.body.contains(avatarEl)) {
          person.isInfluencer = true;
          if (!avatarEl.querySelector('.ingame-vs-cpf-badge')) {
            avatarEl.append(h('span', { class: 'ingame-vs-cpf-badge', style: 'top:-3px; right:-3px; width:16px; height:16px;', title: 'Shining CPF Badge', html: verifiedBadgeSvg(11) }));
          }
          if (!nameStrong.querySelector('.cp-inf-verified-inline')) {
            nameStrong.append(h('span', { class: 'cp-inf-verified-inline', style: 'margin-left:2px; padding:1px 4px;', title: 'Shining CPF Badge', html: verifiedBadgeSvg(12) }));
          }
        }
      }).catch(() => {});
    }

    const infoEl = h('div', { class: 'hub-fr__who', onclick: () => openUserProfileModal({ ...person, name: displayName, photo: cachedPhoto || person.photo || '' }), style: 'cursor:pointer; flex:1; min-width:0;' }, [
      nameStrong,
      h('small', { style: 'color:rgba(255,210,122,.85); font:800 11.5px monospace; margin-top:2px; display:block;' }, [subText]),
    ]);

    const actionsEl = h('div', { class: 'hub-fr-item__actions' });
    if (mode === 'challenge_chat') {
      actionsEl.append(
        h('button', { type: 'button', class: 'hub-fr-btn-challenge', onclick: () => {
          import('./chat.js?v=20261124-0040').then(m => m.openGamePicker(person));
        } }, ['⚔️ Challenge']),
        h('button', { type: 'button', class: 'hub-fr-btn-chat', onclick: () => {
          import('./chat.js?v=20261124-0040').then(m => m.openChat(person));
        } }, ['💬 Chat'])
      );
    } else if (mode === 'request') {
      actionsEl.append(
        h('button', { type: 'button', class: 'hub-fr__yes', onclick: onAccept }, ['✓ Accept']),
        h('button', { type: 'button', class: 'hub-fr__no', onclick: onDecline }, ['✕'])
      );
    }
    return h('div', { class: 'hub-fr-item' }, [avatarEl, infoEl, actionsEl]);
  }

  /* ────────── 3. CHATS TAB ────────── */
  function paintChats() {
    try { viewChats.__chitplayCleanup?.(); } catch {}
    const chatCleanups = [];
    const a = account();
    let currentSubtab = localStorage.getItem('chitplay.chats.subtab') || 'rivals';

    const subtabConvosBtn = h('button', {
      type: 'button',
      class: `hub-subtab${currentSubtab === 'convos' ? ' active' : ''}`,
      onclick: () => switchSubtab('convos')
    }, ['💬 Chats']);

    const findFriendsSubBtn = h('button', {
      type: 'button',
      class: `hub-subtab${currentSubtab === 'friends' ? ' active' : ''}`,
      style: 'position:relative;',
      onclick: () => switchSubtab('friends')
    }, [
      '🔍 Find Friends',
      h('b', { class: 'hub-friends-badge hub-nav__badge', hidden: true }),
    ]);

    const subtabRivalsBtn = h('button', {
      type: 'button',
      class: `hub-subtab hub-subtab--rivals${currentSubtab === 'rivals' ? ' active' : ''}`,
      onclick: () => switchSubtab('rivals')
    }, ['⚔️ Recent Rivals']);

    const subtabsBar = h('div', { class: 'hub-subtabs hub-subtabs--two-over-one' }, [
      subtabConvosBtn,
      findFriendsSubBtn,
      subtabRivalsBtn,
    ]);

    const rivalsSection = h('section', { class: 'hub-pblock', style: currentSubtab === 'rivals' ? '' : 'display:none;' });
    const convosSection = h('section', { class: 'hub-pblock', style: currentSubtab === 'convos' ? '' : 'display:none;' });
    const friendsHost = h('div', { style: currentSubtab === 'friends' ? '' : 'display:none;' });

    const recentBox = h('div', { class: 'hub-fr__list' });
    rivalsSection.append(
      h('div', { class: 'hub-sheet__head', style: 'margin-bottom:12px;' }, [
        h('div', { class: 'hub-sheet__who' }, [
          h('h2', { class: 'hub-pblock__title' }, ['⚡ Recently Played Rivals']),
          h('small', { class: 'hub-sheet__note' }, ['Tap player profile to view details or start 1-tap Chat / Challenge']),
        ]),
      ]),
      recentBox
    );

    const container = h('div', { class: 'hub-fr__list hub-chats-container' }, [
      h('p', { class: 'hub-sheet__note' }, ['Loading chats…']),
    ]);
    const hiddenSection = h('div', { class: 'hub-hidden-chats' });

    let convoFilter = 'all'; // 'all' | 'friends' | 'non_friends'
    const filterAllBtn = h('button', {
      type: 'button',
      class: 'hub-convo-filter-btn active',
      onclick: () => setConvoFilter('all')
    }, ['💬 All']);

    const filterFriendsBtn = h('button', {
      type: 'button',
      class: 'hub-convo-filter-btn',
      onclick: () => setConvoFilter('friends')
    }, ['👥 Friends']);

    const filterNonFriendsBtn = canChat(a) ? h('button', {
      type: 'button',
      class: 'hub-convo-filter-btn',
      onclick: () => setConvoFilter('non_friends')
    }, ['🌐 Others']) : null;

    const filterBar = h('div', { class: 'hub-convo-filters' }, [
      filterAllBtn, filterFriendsBtn, filterNonFriendsBtn
    ].filter(Boolean));

    function setConvoFilter(f) {
      convoFilter = (!canChat(a) && f === 'non_friends') ? 'friends' : f;
      filterAllBtn.classList.toggle('active', convoFilter === 'all');
      filterFriendsBtn.classList.toggle('active', convoFilter === 'friends');
      if (filterNonFriendsBtn) filterNonFriendsBtn.classList.toggle('active', convoFilter === 'non_friends');
      loadConversations();
    }

    let stopCloudInbox = null;
    let cloudInboxStarting = false;
    const stopCloudInboxWatch = () => {
      if (!stopCloudInbox) return;
      try { stopCloudInbox(); } catch {}
      stopCloudInbox = null;
    };
    async function startCloudInbox() {
      if (stopCloudInbox || cloudInboxStarting || document.visibilityState !== 'visible' || currentTab !== 'chats' || currentSubtab !== 'convos') return;
      cloudInboxStarting = true;
      try {
        const fb = await import('./firebase.js?v=20261124-0040');
        if (!fb.currentUser?.()) await fb.ready?.();
        const meUid = fb.currentUser?.()?.uid || '';
        if (!meUid || !fb.watchChatInbox) return;
        stopCloudInbox = fb.watchChatInbox(async (threads) => {
          if (!Array.isArray(threads) || !document.body.contains(viewChats) || currentTab !== 'chats' || currentSubtab !== 'convos') return;
          for (const thread of threads) {
            const peerUid = String(thread.peerUid || '');
            if (!peerUid || peerUid === meUid) continue;
            const localFriends = getLocalFriends();
            let person = localFriends.find(f => f.uid === peerUid)
              || profile.recentRivals(50).find(f => f.uid === peerUid)
              || null;
            if (!person) {
              person = await fb.userById?.(peerUid).catch(() => null);
            }
            if (!person) continue;
            const canonicalId = person.cpid || peerUid;
            const cacheKey = `chitplay.chat.cache.${canonicalId}`;
            let cached = [];
            try { cached = JSON.parse(localStorage.getItem(cacheKey) || '[]'); } catch {}
            const at = thread.at?.toMillis ? thread.at.toMillis() : (thread.at?.seconds ? thread.at.seconds * 1000 : Date.now());
            const message = {
              id: thread.messageId || `cloud_${peerUid}_${at}`,
              from: thread.from || peerUid,
              text: String(thread.text || ''),
              at,
            };
            const isNew = !!message.id && !cached.some(m => m.id === message.id);
            if (isNew) {
              cached.push(message);
              localStorage.setItem(cacheKey, JSON.stringify(cached.slice(-60)));
              try {
                localStorage.setItem(`chitplay.chat.touch.${canonicalId}`, String(at || Date.now()));
                if (person.name) localStorage.setItem(`chitplay.name.cache.${canonicalId}`, person.name);
                if (person.photo) localStorage.setItem(`chitplay.avatar.cache.${canonicalId}`, person.photo);
              } catch {}
              unhideConversation(canonicalId);
              unhideConversation(peerUid);
              const isIncoming = thread.from === peerUid && window.__chitplay_active_chat !== canonicalId && window.__chitplay_active_chat !== peerUid;
              if (isIncoming) {
                incChatUnread(canonicalId);
                try {
                  localStorage.setItem('chitplay.chat.alert', '1');
                  const dot = document.querySelector('.hub-chat-alert');
                  if (dot) dot.hidden = false;
                } catch {}
              }
            }
          }
          loadConversations();
        });
        if (document.visibilityState !== 'visible' || currentTab !== 'chats' || currentSubtab !== 'convos') {
          stopCloudInboxWatch();
        }
      } finally {
        cloudInboxStarting = false;
      }
    }

    convosSection.append(
      h('div', { class: 'hub-sheet__head', style: 'margin-bottom:8px;' }, [
        h('div', { class: 'hub-sheet__who' }, [
          h('h1', { class: 'hub-league__title' }, ['💬 Conversations']),
          h('small', { class: 'hub-sheet__note' }, ['Your active messages (newest on top · stored locally)']),
        ]),
      ]),
      filterBar,
      container,
      hiddenSection
    );

    viewChats.replaceChildren(subtabsBar, rivalsSection, convosSection, friendsHost);

    const unbindChatRefresh = onPeerEvent((ev) => {
      if (!document.body.contains(viewChats)) { unbindChatRefresh?.(); return; }
      if (ev === 'chat-message' && currentTab === 'chats') {
        loadConversations();
      }
    });
    chatCleanups.push(unbindChatRefresh);

    function switchSubtab(tab) {
      tap();
      currentSubtab = tab;
      try { localStorage.setItem('chitplay.chats.subtab', tab); } catch {}
      subtabRivalsBtn.classList.toggle('active', tab === 'rivals');
      subtabConvosBtn.classList.toggle('active', tab === 'convos');
      findFriendsSubBtn.classList.toggle('active', tab === 'friends');
      rivalsSection.style.display = tab === 'rivals' ? '' : 'none';
      convosSection.style.display = tab === 'convos' ? '' : 'none';
      friendsHost.style.display = tab === 'friends' ? '' : 'none';
      if (tab !== 'friends') {
        try { stopFriendsReqs?.(); stopFriendsReqs = null; } catch {}
        try { stopFriendsCloud?.(); stopFriendsCloud = null; } catch {}
      }
      if (tab === 'convos') {
        startCloudInbox();
        loadConversations();
      } else {
        stopCloudInboxWatch();
        if (tab === 'friends') paintFriends(false, friendsHost);
        else {
          try { stopFriendsReqs?.(); stopFriendsReqs = null; } catch {}
        }
      }
    }
    if (currentSubtab === 'friends') {
      paintFriends(false, friendsHost);
    }

    // Priority of Real Players:
    // 1. Show real human rivals first
    const realRivals = profile.recentRivals(10).map(r => ({
      name: r.name,
      cpid: r.cpid || '',
      country: r.country || a?.country || 'IN',
      gender: r.gender || 'm',
      photo: r.photo || '',
      isBot: false
    }));

    // 2. Real rivals take top priority. Show fewer AI champions when real rivals exist
    const userCountry = a?.country || profile.country || 'IN';
    const botsPool = getBotsForCountry(userCountry);
    const displayList = [...realRivals];
    const maxBotsToAppend = realRivals.length > 0 ? Math.max(1, 4 - realRivals.length) : 6;
    let botsAdded = 0;
    for (const bot of botsPool) {
      if (botsAdded >= maxBotsToAppend) break;
      if (!displayList.some(p => (p.cpid && p.cpid === bot.cpid) || (p.uid && p.uid === bot.uid) || (p.name && p.name.toLowerCase() === bot.name.toLowerCase()))) {
        displayList.push({ ...bot });
        botsAdded++;
      }
    }
    recentBox.replaceChildren(...displayList.map(person => renderPersonRow(person, 'challenge_chat')));

    let visibleConvoLimit = 7;
    async function loadConversations() {
      const convos = new Map();
      const hiddenList = getHiddenConversations();

      // Scan local storage for all active cached conversations
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('chitplay.chat.cache.')) {
          const targetId = k.replace('chitplay.chat.cache.', '');
          if (hiddenList.includes(targetId)) continue;
          try {
            const msgs = JSON.parse(localStorage.getItem(k) || '[]');
            if (msgs && msgs.length) {
              const last = msgs[msgs.length - 1];
              convos.set(targetId, { targetId, last, count: msgs.length, msgs });
            }
          } catch {}
        }
      }

      if (!convos.size) {
        container.replaceChildren(
          h('p', { class: 'hub-sheet__note' }, ['No messages yet. Message recent rivals below or find friends!']),
          h('button', { type: 'button', class: 'hub-more', onclick: () => switchTab('friends') }, ['👥 Find Friends'])
        );
        return;
      }

      const localFriends = JSON.parse(localStorage.getItem('chitplay.friends.local') || '[]');
      const list = [];

      function isLocalFriend(p) {
        const lf = JSON.parse(localStorage.getItem('chitplay.friends.local') || '[]');
        return lf.some(f => (f.cpid && p.cpid && f.cpid === p.cpid) || (f.uid && p.uid && f.uid === p.uid));
      }

      for (const [targetId, { last, count, msgs }] of convos.entries()) {
        let p = displayList.find(r => (r.cpid && r.cpid === targetId) || (r.uid && r.uid === targetId));
        if (!p) p = localFriends.find(f => (f.cpid && f.cpid === targetId) || (f.uid && f.uid === targetId));
        if (!p) {
          const rivals = profile.recentRivals(50);
          const rMatch = rivals.find(r => (r.cpid && r.cpid === targetId) || (r.uid && r.uid === targetId) || (r.id && r.id === targetId));
          if (rMatch) p = { ...rMatch };
        }
        if (!p) {
          const bMatch = findBot(targetId);
          if (bMatch) {
            p = { ...bMatch };
          } else if (targetId === 'CP78884418' || targetId === 'ZvdWWWWTnTWjH7MnOZ0atj0yTT83' || targetId.toLowerCase() === 'mravinash' || targetId.toLowerCase() === 'avinashbhl' || targetId.toLowerCase() === 'ddklavinash') {
            p = { name: 'MrAvinash', cpid: 'CP78884418', uid: 'ZvdWWWWTnTWjH7MnOZ0atj0yTT83', country: 'IN', gender: 'm' };
          } else if (targetId === 'CP99883148' || targetId === '3xXq0aaqU5Z3JBmfwV5pm2YD0tz2' || targetId.toLowerCase() === 'anil') {
            p = { name: 'Anil', cpid: 'CP99883148', uid: '3xXq0aaqU5Z3JBmfwV5pm2YD0tz2', country: 'IN', gender: 'm' };
          } else {
            const cachedName = localStorage.getItem(`chitplay.name.cache.${targetId}`) || '';
            const cpid = targetId.startsWith('CP') ? targetId : null;
            p = {
              name: cachedName || (cpid ? `Player ${cpid.slice(-4)}` : 'Player'),
              cpid: cpid || targetId,
              uid: cpid ? '' : targetId,
              country: 'IN',
              gender: 'm'
            };
          }
        }
        if (hiddenList.includes(p.cpid) || (p.uid && hiddenList.includes(p.uid))) continue;

        let timeVal = 0;
        if (typeof last?.time === 'number') timeVal = last.time;
        else if (last?.at?.toMillis) timeVal = last.at.toMillis();
        else if (last?.at?.toDate) timeVal = last.at.toDate().getTime();
        else if (typeof last?.at === 'number') timeVal = last.at;
        else if (typeof last?.at === 'string') timeVal = new Date(last.at).getTime() || 0;

        const photo = p.photo || localStorage.getItem(`chitplay.avatar.cache.${p.cpid}`) || (p.uid ? localStorage.getItem(`chitplay.avatar.cache.${p.uid}`) : '') || (targetId ? localStorage.getItem(`chitplay.avatar.cache.${targetId}`) : '') || '';
        p.photo = photo;
        const cachedName = (p.cpid ? localStorage.getItem(`chitplay.name.cache.${p.cpid}`) : '') || (p.uid ? localStorage.getItem(`chitplay.name.cache.${p.uid}`) : '') || (targetId ? localStorage.getItem(`chitplay.name.cache.${targetId}`) : '');
        if ((!p.name || p.name === 'Player') && cachedName) p.name = cachedName;

        // Match existing conversation strictly by CPID (or UID if CPID missing) — never merge two different CP IDs by name
        const existing = list.find(item => {
          if (p.cpid && item.person.cpid) return p.cpid === item.person.cpid;
          if (p.uid && item.person.uid) return p.uid === item.person.uid;
          if (!p.cpid && !item.person.cpid && !p.uid && !item.person.uid && p.name !== 'Player' && item.person.name !== 'Player' && p.name.toLowerCase() === item.person.name.toLowerCase()) return true;
          return false;
        });

        if (existing) {
          if (timeVal > existing.timeVal) {
            existing.last = last;
            existing.timeVal = timeVal;
            existing.targetId = p.cpid || p.uid || targetId;
          }
          if (existing.person.name === 'Player' && p.name !== 'Player') {
            existing.person.name = p.name;
          }
          if (!existing.person.photo && photo) existing.person.photo = photo;
          if (!existing.person.cpid && p.cpid) existing.person.cpid = p.cpid;
          if (!existing.person.uid && p.uid) existing.person.uid = p.uid;

          // Merge and purge redundant duplicate key from localStorage
          if (targetId && targetId !== existing.targetId) {
            try {
              const canonKey = `chitplay.chat.cache.${existing.targetId}`;
              const canonMsgs = JSON.parse(localStorage.getItem(canonKey) || '[]');
              const extraMsgs = JSON.parse(localStorage.getItem(`chitplay.chat.cache.${targetId}`) || '[]');
              for (const m of extraMsgs) {
                if (!canonMsgs.some(x => x.id === m.id || (x.from === m.from && x.text === m.text))) {
                  canonMsgs.push(m);
                }
              }
              localStorage.setItem(canonKey, JSON.stringify(canonMsgs.slice(-60)));
              localStorage.removeItem(`chitplay.chat.cache.${targetId}`);
            } catch {}
          }
        } else {
          list.push({ person: p, last, timeVal, targetId: p.cpid || p.uid || targetId, isFriend: isLocalFriend(p) });
        }
      }

      list.sort((a, b) => b.timeVal - a.timeVal);

      function openChatRowActions(p, targetId) {
        tap();
        const cPhoto = p.photo || localStorage.getItem(`chitplay.avatar.cache.${p.cpid}`) || (p.uid ? localStorage.getItem(`chitplay.avatar.cache.${p.uid}`) : '') || (targetId ? localStorage.getItem(`chitplay.avatar.cache.${targetId}`) : '');
        const modal = h('div', { class: 'hub-sheet hub-action-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Manage chat with ${p.name}` }, [
          h('div', { class: 'hub-sheet__box' }, [
            h('div', { class: 'hub-sheet__head' }, [
              h('div', { class: 'hub-fr-avatar', style: 'width:42px; height:42px; flex-shrink:0;' }, [
                cPhoto ? h('img', { src: cPhoto, alt: '' }) : h('span', {}, [(p.name || '?')[0].toUpperCase()])
              ]),
              h('div', { class: 'hub-sheet__who' }, [
                h('strong', { class: 'hub-league__title' }, [`${flagOf(p.country)} ${p.name}`]),
                h('small', { class: 'hub-sheet__note' }, [p.cpid ? `ID: ${p.cpid}` : 'Conversation Options']),
              ]),
              h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
            ]),
            h('button', {
              type: 'button',
              class: 'hub-msg-action-btn',
              style: 'margin-bottom:10px; display:flex; align-items:center; gap:12px; font-weight:700;',
              onclick: () => {
                modal.remove();
                hideConversation(targetId);
                if (p.cpid) hideConversation(p.cpid);
                if (p.uid) hideConversation(p.uid);
                loadConversations();
              }
            }, [
              h('span', { style: 'font-size:22px;' }, ['🙈']),
              h('div', { style: 'text-align:left;' }, [
                h('strong', { style: 'display:block; font-size:14px; color:#fff;' }, ['Hide Chat (Chhupayein)']),
                h('small', { style: 'color:rgba(255,255,255,0.7); font-size:11.5px;' }, ['Hide conversation from inbox. Returns when a new message arrives.']),
              ])
            ]),
            h('button', {
              type: 'button',
              class: 'hub-msg-action-btn hub-msg-action-btn--danger',
              style: 'display:flex; align-items:center; gap:12px; font-weight:700;',
              onclick: async () => {
                modal.remove();
                const ok = await showChitPlayConfirm({
                  title: `Delete Chat with ${p.name}?`,
                  text: `Permanently delete this entire conversation and all messages with ${p.name}? This cannot be undone.`,
                  icon: '🗑️',
                  confirmText: 'Delete Chat',
                  danger: true,
                });
                if (!ok) return;
                localStorage.removeItem(`chitplay.chat.cache.${targetId}`);
                if (p.cpid) localStorage.removeItem(`chitplay.chat.cache.${p.cpid}`);
                if (p.uid) localStorage.removeItem(`chitplay.chat.cache.${p.uid}`);
                localStorage.removeItem(`chitplay.chat.touch.${targetId}`);
                if (p.cpid) localStorage.removeItem(`chitplay.chat.touch.${p.cpid}`);
                clearChatUnread(targetId);
                if (p.cpid) clearChatUnread(p.cpid);
                loadConversations();
              }
            }, [
              h('span', { style: 'font-size:22px;' }, ['🗑️']),
              h('div', { style: 'text-align:left;' }, [
                h('strong', { style: 'display:block; font-size:14px; color:#ff8a8a;' }, ['Delete Chat (Hataayein)']),
                h('small', { style: 'color:rgba(255,140,140,0.85); font-size:11.5px;' }, ['Permanently delete conversation and chat history from this phone.']),
              ])
            ]),
          ]),
        ]);
        document.body.append(modal);
      }

      function renderListSlice() {
        const filteredList = list.filter(({ isFriend }) => {
          if (convoFilter === 'friends') return !!isFriend;
          if (convoFilter === 'non_friends') return !isFriend;
          return true;
        });

        if (!filteredList.length) {
          container.replaceChildren(
            h('p', { class: 'hub-sheet__note', style: 'text-align:center; padding:18px 0;' }, [
              convoFilter === 'friends'
                ? 'No chats with friends yet. Add friends from Rivals or Friends tab!'
                : (convoFilter === 'non_friends' ? 'No chats with non-friends yet.' : 'No messages yet.')
            ])
          );
          return;
        }

        const visibleSlice = filteredList.slice(0, visibleConvoLimit);
        const rows = visibleSlice.map(({ person: p, last, timeVal, targetId }) => {
          const timeStr = new Date(timeVal).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          let preview = last?.text || 'Start conversation';
          if (preview.startsWith('🗑️')) preview = '🗑️ Message deleted';
          else if (preview.includes('[GIFT:')) {
            const gm = preview.match(/\[GIFT:[^:]+:([^:]+):([^:]+):/);
            preview = gm ? `🎁 ${gm[2]} Gift` : '🎁 Sent a Gift';
          } else if (preview.includes('[CHALLENGE:')) {
            const cm = preview.match(/\[CHALLENGE:[^:]+:\d+:([^:\]]+)/);
            preview = cm ? `⚔️ ${cm[1]} Challenge` : '⚔️ Game Challenge';
          } else if (preview.includes('[POKE]')) {
            preview = '🔔 Priority Poke!';
          } else if (preview.includes('[CHAT_REQUEST_ACCEPTED]')) {
            preview = '✓ Chat request accepted!';
          }

          const unreadCount = getChatUnread(targetId) || getChatUnread(p.cpid) || 0;
          const profC = (() => { try { return JSON.parse(localStorage.getItem(`chitplay.profile.cache.${p.cpid || p.uid}`) || 'null'); } catch { return null; } })();
          const cName = profC?.name || (p.cpid && localStorage.getItem(`chitplay.name.cache.${p.cpid}`)) || (p.uid && localStorage.getItem(`chitplay.name.cache.${p.uid}`)) || p.name || 'Player';
          const cCountry = profC?.country || p.country || 'IN';
          const cPhoto = profC?.photo || (p.cpid && localStorage.getItem(`chitplay.avatar.cache.${p.cpid}`)) || (p.uid && localStorage.getItem(`chitplay.avatar.cache.${p.uid}`)) || p.photo || '';
          const avInner = h('div', { class: 'hub-fr-avatar' }, [
            cPhoto ? h('img', { src: cPhoto, alt: '' }) : h('span', {}, [(cName || '?')[0].toUpperCase()])
          ]);
          const rowNameEl = h('strong', {}, [`${flagOf(cCountry)} ${cName}`]);

          let pressTimer = null;
          let hasLongPressed = false;
          let startX = 0, startY = 0;

          const rowAvWrap = h('div', { class: 'hub-fr-avatar-wrap', title: 'View Profile', onclick: (e) => {
            e.stopPropagation();
            tap();
            openUserProfileModal({ ...p, name: cName, photo: cPhoto });
          } }, [
            avInner,
          ]);
          attachHubInfBadge(rowAvWrap, rowNameEl, p);

          return h('div', { class: 'hub-chatrow-wrap' }, [
            h('button', {
              type: 'button',
              class: 'hub-chatrow',
              onpointerdown: (e) => {
                hasLongPressed = false;
                startX = e.clientX;
                startY = e.clientY;
                pressTimer = setTimeout(() => {
                  hasLongPressed = true;
                  openChatRowActions(p, targetId);
                }, 650);
              },
              onpointermove: (e) => {
                if (pressTimer && Math.hypot(e.clientX - startX, e.clientY - startY) > 10) {
                  clearTimeout(pressTimer);
                  pressTimer = null;
                }
              },
              onpointerup: () => {
                if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
              },
              onpointercancel: () => {
                if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
              },
              onclick: (e) => {
                if (hasLongPressed) {
                  e.preventDefault();
                  e.stopPropagation();
                  hasLongPressed = false;
                  return;
                }
                import('./chat.js?v=20261124-0040').then(c => c.openChat(p));
              }
            }, [
              rowAvWrap,
              h('div', { class: 'hub-chatrow__center' }, [
                h('div', { class: 'hub-chatrow__top' }, [
                  rowNameEl,
                  h('div', { style: 'display:flex; align-items:center; gap:6px;' }, [
                    unreadCount > 0 ? h('span', { class: 'hub-chatrow__badge' }, [String(unreadCount)]) : null,
                    h('small', { class: 'hub-chatrow__time' }, [timeStr]),
                  ]),
                ]),
                p.cpid ? h('small', { style: 'display:block; font:800 10.5px monospace; color:rgba(255,210,122,.82); margin-bottom:1px;' }, [`ID: ${p.cpid}`]) : null,
                h('span', { class: 'hub-chatrow__preview' }, [preview]),
              ]),
            ]),
            h('button', {
              type: 'button',
              class: 'hub-chatrow__hide-btn',
              title: 'Options: Hide or Delete chat',
              'aria-label': `Options for chat with ${p.name}`,
              onclick: (e) => {
                e.stopPropagation();
                openChatRowActions(p, targetId);
              }
            }, ['✕']),
          ]);
        });

        if (filteredList.length > visibleConvoLimit) {
          rows.push(h('button', {
            type: 'button',
            class: 'hub-chatrow-more-btn',
            onclick: () => {
              visibleConvoLimit += 10;
              renderListSlice();
            }
          }, [`▼ Load More Chats (${filteredList.length - visibleConvoLimit} remaining)`]));
        }

        container.replaceChildren(...rows);

        // Render hidden conversations section if any are hidden
        if (hiddenList.length) {
          let hiddenDrawer;
          let hiddenArrow;
          hiddenSection.replaceChildren(
            h('div', { class: 'hub-hidden-wrap' }, [
              h('button', {
                type: 'button', class: 'hub-hidden-chats__toggle',
                onclick: () => {
                  hiddenDrawer.hidden = !hiddenDrawer.hidden;
                  hiddenArrow.textContent = hiddenDrawer.hidden ? '›' : '▼';
                }
              }, [
                h('span', {}, [`🔒 Hidden Conversations (${hiddenList.length})`]),
                hiddenArrow = h('span', { class: 'hub-hidden-chats__arrow' }, ['›']),
              ]),
              hiddenDrawer = h('div', { class: 'hub-hidden-chats__drawer', hidden: true },
                hiddenList.map(hid => {
                  let p = displayList.find(r => r.cpid === hid || r.uid === hid) ||
                          localFriends.find(f => f.cpid === hid || f.uid === hid) ||
                          { name: 'Hidden Player', cpid: hid };
                  return h('div', { class: 'hub-hidden-item' }, [
                    h('div', { class: 'hub-hidden-info' }, [
                      h('strong', {}, [p.name]),
                      h('small', {}, [p.cpid || hid]),
                    ]),
                    h('button', {
                      type: 'button', class: 'hub-unhide-btn',
                      onclick: () => {
                        unhideConversation(hid);
                        loadConversations();
                      }
                    }, ['👁️ Unhide']),
                  ]);
                })
              ),
            ])
          );
        } else {
          hiddenSection.replaceChildren();
        }
      }

      renderListSlice();
    }

    loadConversations();
    if (currentSubtab === 'convos') startCloudInbox();
    chatCleanups.push(onPeerEvent((ev) => {
      if (ev === 'chat-message' || ev === 'chat-delete' || ev === 'gift-received' || ev === 'chat-unread-updated' || ev === 'conversation-hidden') {
        loadConversations();
      }
    }));
    const onChatVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (currentTab === 'chats' && currentSubtab === 'convos') startCloudInbox();
      } else {
        stopCloudInboxWatch();
      }
    };
    document.addEventListener('visibilitychange', onChatVisibility);
    chatCleanups.push(() => document.removeEventListener('visibilitychange', onChatVisibility));
    viewChats.__chitplayCleanup = () => {
      stopCloudInboxWatch();
      while (chatCleanups.length) {
        try { chatCleanups.pop()?.(); } catch {}
      }
    };
  }

  /* ────────── 4. FRIENDS TAB ────────── */
  const FRIENDS_CLOUD_TS_KEY = 'chitplay.friends.cloud.ts';
  let stopFriendsReqs = null;
  let stopFriendsCloud = null;
  let friendsPeerBound = false;
  let suppressFriendPeerPaint = false;
  let activeFriendsHost = null;
  let friendsCloudSyncBusy = false;

  /** Merge cloud friendship records into local friends reliably for BOTH phones without ever losing valid friends. */
  async function syncCloudFriendEntries(fb, entries, { notifyNew = false } = {}) {
    if (!Array.isArray(entries) || friendsCloudSyncBusy) return getLocalFriends();
    friendsCloudSyncBusy = true;
    try {
      const prevLocal = getLocalFriends();
      const prevIds = new Set(prevLocal.flatMap(f => [f.uid, f.cpid].filter(Boolean)));
      const resolved = await Promise.all(entries.map(async (entry) => {
        const uid = entry.uid || '';
        const localMatch = prevLocal.find(lf => (uid && lf.uid === uid) || (entry.cpid && lf.cpid === entry.cpid));
        let prof = null;
        if (!entry.cpid || !entry.name || !entry.photo) {
          prof = uid ? await fb.userById?.(uid).catch(() => null) : null;
        }
        const cpid = prof?.cpid || entry.cpid || localMatch?.cpid || '';
        const name = prof?.name || entry.name || localMatch?.name || (cpid ? localStorage.getItem(`chitplay.name.cache.${cpid}`) : '') || (uid ? localStorage.getItem(`chitplay.name.cache.${uid}`) : '') || (cpid ? `Player ${cpid.slice(-4)}` : 'Player');
        const photo = prof?.photo || entry.photo || localMatch?.photo || (cpid ? localStorage.getItem(`chitplay.avatar.cache.${cpid}`) : '') || (uid ? localStorage.getItem(`chitplay.avatar.cache.${uid}`) : '') || '';
        const gender = prof?.gender || entry.gender || localMatch?.gender || 'm';
        const country = prof?.country || entry.country || localMatch?.country || 'IN';
        try {
          if (cpid && name) localStorage.setItem(`chitplay.name.cache.${cpid}`, name);
          if (uid && name) localStorage.setItem(`chitplay.name.cache.${uid}`, name);
          if (cpid && photo) localStorage.setItem(`chitplay.avatar.cache.${cpid}`, photo);
          if (uid && photo) localStorage.setItem(`chitplay.avatar.cache.${uid}`, photo);
        } catch {}
        return { uid, cpid: cpid || uid, name, photo, gender, country, status: localMatch?.status || 'Online' };
      }));

      for (const lf of prevLocal) {
        if (!resolved.some(f => (f.uid && lf.uid && f.uid === lf.uid) || (f.cpid && lf.cpid && f.cpid === lf.cpid))) {
          if (!lf.uid || String(lf.uid).startsWith('CP')) resolved.push(lf);
        }
      }

      const seen = new Set();
      const clean = [];
      for (const f of resolved) {
        const key = String(f.cpid || f.uid || f.name || '').toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        clean.push(f);
        clearSentRequest(f.cpid, f.uid);
      }

      try {
        const curRec = getReceivedRequests();
        const prunedRec = curRec.filter(r => !clean.some(f => (f.cpid && r.cpid === f.cpid) || (f.uid && (r.uid === f.uid || r.from === f.uid))));
        if (prunedRec.length !== curRec.length) localStorage.setItem('chitplay.requests.received', JSON.stringify(prunedRec));
      } catch {}

      const changed = clean.length !== prevLocal.length || clean.some((f, idx) => {
        const o = prevLocal[idx];
        return !o || o.uid !== f.uid || o.cpid !== f.cpid || o.name !== f.name || o.photo !== f.photo;
      });

      saveLocalFriends(clean);
      try { localStorage.setItem(FRIENDS_CLOUD_TS_KEY, String(Date.now())); } catch {}
      fb.syncMyFriendsCount?.(clean.length).catch(() => {});

      if (notifyNew) {
        for (const f of clean) {
          const wasKnown = (f.uid && prevIds.has(f.uid)) || (f.cpid && prevIds.has(f.cpid));
          if (!wasKnown) {
            notifyFriendEvent({ kind: 'accepted', name: f.name || 'Friend', sender: f });
          }
        }
      }

      if (changed) {
        window.dispatchEvent(new CustomEvent('chitplay:friends-changed', { detail: clean }));
      }
      return clean;
    } finally {
      friendsCloudSyncBusy = false;
    }
  }

  function paintFriends(forceCloud = false, targetEl = null) {
    if (targetEl) activeFriendsHost = targetEl;
    const hostEl = targetEl || (activeFriendsHost && document.body.contains(activeFriendsHost) ? activeFriendsHost : viewFriends);
    const a = account();
    const search = h('input', { class: 'cp-searchbar__input', placeholder: 'Friend’s CP ID (e.g. CP12345678)', maxlength: '12', autocomplete: 'off' });
    const foundBox = h('div', { class: 'hub-fr__found' });
    const status = h('p', { class: 'hub-sheet__note' });
    const incomingBox = h('div', { class: 'hub-fr__list' });
    const friendsBox = h('div', { class: 'hub-fr__list' });
    let allLoadedFriends = [];

    const friendSearch = h('input', {
      type: 'search',
      class: 'cp-searchbar__input hub-fr-search-name',
      placeholder: 'Search friends by name or CP ID…',
      autocomplete: 'off',
    });
    const friendSearchWrap = wrapProSearch(friendSearch, { cls: 'cp-searchbar', style: 'margin-bottom:10px;' });
    friendSearch.addEventListener('input', () => {
      const q = friendSearch.value.trim().toLowerCase();
      const filtered = q ? allLoadedFriends.filter(f => (f.name && f.name.toLowerCase().includes(q)) || (f.cpid && f.cpid.toLowerCase().includes(q))) : allLoadedFriends;
      displayFilteredFriends(filtered);
    });

    hostEl.replaceChildren(
      h('section', { class: 'hub-pblock' }, [
        h('div', { class: 'hub-sheet__head' }, [
          h('div', { class: 'hub-sheet__who' }, [
            h('h1', { class: 'hub-league__title' }, ['👥 Friends & Presence']),
            h('small', { class: 'hub-sheet__note' }, [`Your ID: ${a?.id || '—'}`]),
          ]),
        ]),
        h('div', { class: 'hub-fr__row' }, [
          h('button', { type: 'button', class: 'hub-onb__email', onclick: async () => {
            if (!a) return;
            try { await navigator.clipboard.writeText(a.id); status.textContent = '✓ ID copied to clipboard!'; } catch {}
          } }, ['📋 Copy My ID']),
          h('button', { type: 'button', class: 'hub-onb__guest', onclick: async () => {
            if (!a) return;
            const text = `Play with me on ChitPlay App! 🎮 46 Multiplayer Games & 1v1 Battles. Add my Gamer ID: ${a.id}`;
            try { if (navigator.share) await navigator.share({ title: 'ChitPlay Challenge', text }); else { await navigator.clipboard.writeText(text); status.textContent = '✓ Invite link & ID copied!'; } } catch {}
          } }, ['📨 Share Invite']),
        ]),
        h('div', { class: 'hub-fr__row', style: 'margin-top:8px;' }, [
          wrapProSearch(search, { cls: 'cp-searchbar', icon: '🆔', style: 'flex:1; min-width:0;' }),
          h('button', { type: 'button', class: 'hub-onb__guest hub-fr__find', onclick: () => { tap(); doFind(); } }, ['🔍 Find']),
        ]),
        foundBox,
        status,
        h('section', { class: 'hub-pblock' }, [h('h3', { class: 'hub-pblock__title' }, ['📥 Pending Requests']), incomingBox]),
        h('section', { class: 'hub-pblock' }, [
          h('div', { style: 'display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px;' }, [
            h('h3', { class: 'hub-pblock__title', style: 'margin:0;' }, ['⭐ Your Friends']),
            h('button', {
              type: 'button',
              class: 'cp-mini-pill',
              onclick: () => { tap(); status.textContent = 'Syncing friends…'; paintFriends(true, hostEl); }
            }, ['🔄 Sync']),
          ]),
          friendSearchWrap,
          friendsBox
        ]),
      ])
    );

    async function doFind() {
      const id = search.value.trim().toUpperCase();
      foundBox.replaceChildren();
      if (!/^CP\d{8}$/.test(id)) { status.textContent = 'Enter a valid ID (CP followed by 8 digits).'; return; }
      status.textContent = 'Searching…';
      try {
        const fb = await import('./firebase.js?v=20261124-0040');
        if (!fb.currentUser()) await fb.ready().catch(() => {});
        let p = await fb.findByCpid(id).catch(() => null);
        if (!p) {
          if (id === 'CP78884418' && a?.id !== 'CP78884418') {
            p = { uid: 'ZvdWWWWTnTWjH7MnOZ0atj0yTT83', name: 'MrAvinash', cpid: 'CP78884418', country: 'IN', gender: 'm' };
          } else if (id === 'CP99883148' && a?.id !== 'CP99883148') {
            p = { uid: '3xXq0aaqU5Z3JBmfwV5pm2YD0tz2', name: 'Anil', cpid: 'CP99883148', country: 'IN', gender: 'm' };
          }
        }
        if (!p) { status.textContent = 'No player found with that ID.'; return; }
        status.textContent = '';
        let flist = getLocalFriends();
        const meNow = fb.currentUser()?.uid;
        const isMe = (p.uid && p.uid === meNow) || (p.cpid && p.cpid === a?.id);
        let isAlreadyFriend = flist.some(f => (p.cpid && f.cpid === p.cpid) || (p.uid && f.uid === p.uid));
        let isAlreadySent = getSentRequests().some(r => (p.cpid && r.cpid === p.cpid) || (p.uid && r.uid === p.uid));

        // Verify live Firestore friendship & request status so unfriended/accepted state is never stale
        if (!isMe && p.uid && !/^CP\d{8}$/i.test(String(p.uid))) {
          const rel = await fb.checkRelationStatus?.(p.uid).catch(() => null);
          if (rel) {
            if (rel.isFriend) {
              isAlreadyFriend = true;
              isAlreadySent = false;
              clearSentRequest(p.cpid, p.uid);
              if (!flist.some(f => (p.cpid && f.cpid === p.cpid) || (p.uid && f.uid === p.uid))) {
                flist.unshift({ cpid: p.cpid, uid: p.uid, name: p.name, photo: p.photo || '', gender: p.gender || 'm', country: p.country || 'IN', status: 'Online' });
                saveLocalFriends(flist);
              }
            } else {
              if (isAlreadyFriend) {
                isAlreadyFriend = false;
                flist = flist.filter(f => !((p.cpid && f.cpid === p.cpid) || (p.uid && f.uid === p.uid)));
                saveLocalFriends(flist);
              }
              if (!rel.hasSent) {
                isAlreadySent = false;
                clearSentRequest(p.cpid, p.uid);
              } else {
                isAlreadySent = true;
              }
            }
          }
        }

        let actionBtn;
        if (isMe) {
          actionBtn = h('button', { type: 'button', class: 'hub-fr__yes', disabled: true }, ['That’s You']);
        } else if (isAlreadyFriend) {
          actionBtn = h('div', { style: 'display:flex; gap:6px; align-items:center; flex-wrap:wrap;' }, [
            h('button', { type: 'button', class: 'hub-fr__yes hub-fr__already', disabled: true }, ['✓ Friends']),
            h('button', { type: 'button', class: 'hub-fr-btn-chat', onclick: () => {
              import('./chat.js?v=20261124-0040').then(m => m.openChat(p));
            } }, ['💬 Chat']),
            h('button', { type: 'button', class: 'hub-fr__no', style: 'padding:5px 9px; font-size:11px;', title: 'Unfriend', onclick: async (ev) => {
              const btn = ev.currentTarget;
              const ok = await showChitPlayConfirm({
                title: `Unfriend ${p.name}?`,
                text: `Remove ${p.name} from your friends list?`,
                icon: '💔',
                confirmText: 'Unfriend',
                danger: true,
              });
              if (!ok) return;
              btn.disabled = true;
              try {
                const updated = getLocalFriends().filter(f => !((p.cpid && f.cpid === p.cpid) || (p.uid && f.uid === p.uid)));
                localStorage.setItem('chitplay.friends.local', JSON.stringify(updated));
                clearSentRequest(p.cpid, p.uid);
                if (p.uid) await fb.unfriend?.(p.uid).catch(() => {});
              } catch {}
              paintFriends();
              doFind();
            } }, ['💔 Unfriend']),
          ]);
        } else if (isAlreadySent) {
          actionBtn = h('button', { type: 'button', class: 'hub-fr__yes', disabled: true }, ['✓ Sent']);
        } else {
          actionBtn = h('button', { type: 'button', class: 'hub-fr__yes', onclick: async () => {
            actionBtn.disabled = true;
            actionBtn.textContent = '✓ Sent';
            status.textContent = `Friend request sent to ${p.name}!`;
            try {
              const sent = JSON.parse(localStorage.getItem('chitplay.requests.sent') || '[]');
              if (!sent.some(r => (p.cpid && r.cpid === p.cpid) || (p.uid && r.uid === p.uid))) {
                sent.push({ cpid: p.cpid || '', uid: p.uid || '', at: Date.now() });
                localStorage.setItem('chitplay.requests.sent', JSON.stringify(sent));
              }
            } catch {}
            try {
              await sendPeerFriendRequest(p.cpid, p.uid);
            } catch {}
            try {
              await fb.sendRequest(p.uid, { name: profile.name, cpid: a.id, gender: a.gender, country: a.country, photo: localStorage.getItem('chitplay.photo') || '' });
            } catch {}
          } }, ['➕ Add Friend']);
        }

        let followFindBtn = null;
        if (!isMe && p.uid) {
          followFindBtn = h('button', { type: 'button', class: 'hub-lb-follow' }, ['➕ Follow']);
          fb.isFollowingPlayer?.(p.uid).then(isF => {
            if (!document.body.contains(followFindBtn)) return;
            followFindBtn.dataset.on = isF ? '1' : '0';
            followFindBtn.classList.toggle('on', isF);
            followFindBtn.textContent = isF ? '✓ Following' : '➕ Follow';
          }).catch(() => {});
          followFindBtn.onclick = async () => {
            tap();
            const isF = followFindBtn.dataset.on === '1';
            followFindBtn.disabled = true;
            try {
              const myInfo = { cpid: a?.id || '', name: profile.name || 'Player', photo: localStorage.getItem('chitplay.photo') || '' };
              if (isF) {
                await fb.unfollowPlayer?.(p.uid);
                followFindBtn.dataset.on = '0';
                followFindBtn.classList.remove('on');
                followFindBtn.textContent = '➕ Follow';
              } else {
                await fb.followPlayer?.({ uid: p.uid, cpid: p.cpid || '', name: p.name || 'Player', photo: p.photo || '' }, myInfo);
                followFindBtn.dataset.on = '1';
                followFindBtn.classList.add('on');
                followFindBtn.textContent = '✓ Following';
              }
            } catch {}
            followFindBtn.disabled = false;
          };
        }

        foundBox.replaceChildren(h('div', { class: 'hub-fr-item' }, [
          h('div', { class: 'hub-fr-avatar-wrap', onclick: () => openUserProfileModal(p), style: 'cursor:pointer;' }, [
            h('div', { class: 'hub-fr-avatar' }, [
              p.photo ? h('img', { src: p.photo, alt: '' }) : h('span', {}, [(p.name || '?')[0].toUpperCase()])
            ]),
          ]),
          h('div', { class: 'hub-fr__who', onclick: () => openUserProfileModal(p), style: 'cursor:pointer; flex:1; min-width:0;' }, [
            h('strong', {}, [`${flagOf(p.country)} ${p.name}`]),
            h('small', { style: 'color:rgba(255,210,122,.85); font:800 11.5px monospace;' }, [p.cpid]),
          ]),
          h('div', { class: 'hub-fr-item__actions', style: 'display:flex; gap:6px; align-items:center; flex-wrap:wrap; justify-content:flex-end;' }, [actionBtn, followFindBtn].filter(Boolean)),
        ]));
      } catch {
        status.textContent = 'Connection error. Try again.';
      }
    }

    let incomingLimit = 10;
    let friendsLimit = 10;
    let allIncomingReqs = [];

    function paintIncomingRequests(reqs) {
      allIncomingReqs = reqs || [];
      if (!allIncomingReqs.length) {
        incomingBox.replaceChildren(h('p', { class: 'hub-sheet__note' }, ['No pending friend requests.']));
        return;
      }
      const slice = allIncomingReqs.slice(0, incomingLimit);
      const nodes = slice.map(q => {
        const senderUid = q.uid || q.from || '';
        const senderCpid = q.cpid || '';
        const qNorm = { ...q, uid: senderUid, cpid: senderCpid };
        const mark = genderMark(q.gender);
        return h('div', { class: 'hub-fr-item' }, [
          h('div', { class: 'hub-fr-avatar-wrap', onclick: () => openUserProfileModal(qNorm), style: 'cursor:pointer;' }, [
            h('div', { class: 'hub-fr-avatar' }, [
              q.photo ? h('img', { src: q.photo, alt: '' }) : h('span', {}, [(q.name || '?')[0].toUpperCase()])
            ]),
          ]),
          h('div', { class: 'hub-fr__who', onclick: () => openUserProfileModal(qNorm), style: 'cursor:pointer; flex:1; min-width:0;' }, [
            h('strong', { style: 'display:flex; align-items:center; gap:5px;' }, [
              `${flagOf(q.country)} ${q.name}`,
              h('span', { style: `color:${mark.color}; font-size:12px;` }, [mark.icon])
            ]),
            h('small', { style: 'color:rgba(255,210,122,.85); font:800 11.5px monospace;' }, [senderCpid || 'ChitPlay Player']),
          ]),
          h('div', { class: 'hub-fr-item__actions' }, [
            h('button', { type: 'button', class: 'hub-fr__yes', onclick: async (ev) => {
              const btn = ev.currentTarget;
              if (btn.disabled) return;
              btn.disabled = true;
              btn.textContent = '✓ Accepted';
              btn.style.opacity = '0.85';
              const actionsWrap = btn.parentElement;
              const noBtn = actionsWrap?.querySelector('.hub-fr__no');
              if (noBtn) noBtn.style.display = 'none';
              suppressFriendPeerPaint = true;
              try {
                if (senderCpid) {
                  acceptPeerFriendRequest(senderCpid, qNorm);
                } else {
                  const flist = getLocalFriends();
                  if (!flist.some(f => (senderUid && f.uid === senderUid))) {
                    flist.unshift({
                      cpid: senderCpid || senderUid,
                      uid: senderUid,
                      name: qNorm.name || 'Friend',
                      photo: qNorm.photo || '',
                      gender: qNorm.gender || 'm',
                      country: qNorm.country || 'IN',
                      status: 'Online',
                    });
                    saveLocalFriends(flist);
                  }
                }
              } finally {
                suppressFriendPeerPaint = false;
              }
              allIncomingReqs = allIncomingReqs.filter(r => !((senderCpid && r.cpid === senderCpid) || (senderUid && (r.uid === senderUid || r.from === senderUid))));
              renderFriendsList(getLocalFriends());
              setTimeout(() => {
                if (incomingBox.isConnected) paintIncomingRequests(allIncomingReqs);
              }, 900);
              (async () => {
                try {
                  const fb = await import('./firebase.js?v=20261124-0040');
                  if (!fb.currentUser()) await fb.ready().catch(() => {});
                  let realSenderUid = (senderUid && !/^CP\d{8}$/i.test(String(senderUid))) ? senderUid : '';
                  if (!realSenderUid && senderCpid) {
                    const resolved = await fb.findByCpid?.(senderCpid).catch(() => null);
                    if (resolved?.uid) realSenderUid = resolved.uid;
                  }
                  if (realSenderUid) {
                    const myInfo = {
                      cpid: a?.id || '',
                      name: profile.name || 'Player',
                      gender: a?.gender || 'm',
                      country: a?.country || 'IN',
                      photo: localStorage.getItem('chitplay.photo') || '',
                    };
                    await fb.accept(realSenderUid, { ...qNorm, uid: realSenderUid, cpid: senderCpid }, myInfo);
                    // Ensure local friend record has the true Firebase UID too
                    const curFl = getLocalFriends();
                    const hit = curFl.find(f => (senderCpid && f.cpid === senderCpid) || (f.uid === senderUid));
                    if (hit && hit.uid !== realSenderUid) {
                      hit.uid = realSenderUid;
                      saveLocalFriends(curFl);
                    }
                  }
                } catch {}
              })();
            } }, ['✓ Accept']),
            h('button', { type: 'button', class: 'hub-fr__no', onclick: async (ev) => {
              const btn = ev.currentTarget;
              btn.disabled = true;
              if (senderCpid) declinePeerFriendRequest(senderCpid);
              allIncomingReqs = allIncomingReqs.filter(r => !((senderCpid && r.cpid === senderCpid) || (senderUid && (r.uid === senderUid || r.from === senderUid))));
              paintIncomingRequests(allIncomingReqs);
              try {
                const fb = await import('./firebase.js?v=20261124-0040');
                if (senderUid) await fb.decline(senderUid);
              } catch {}
            } }, ['✕']),
          ]),
        ]);
      });
      if (allIncomingReqs.length > incomingLimit) {
        nodes.push(h('button', { type: 'button', class: 'hub-more', onclick: () => { incomingLimit += 10; paintIncomingRequests(allIncomingReqs); } }, [`Show 10 more (${allIncomingReqs.length - incomingLimit} left)`]));
      }
      incomingBox.replaceChildren(...nodes);
    }

    function displayFilteredFriends(list) {
      if (!list.length) {
        friendsBox.replaceChildren(
          h('p', { class: 'hub-sheet__note' }, ['No matching friends found.'])
        );
        return;
      }
      const slice = list.slice(0, friendsLimit);
      const nodes = slice.map(p => renderPersonRow(p, 'challenge_chat'));
      if (list.length > friendsLimit) {
        nodes.push(h('button', { type: 'button', class: 'hub-more', onclick: () => { friendsLimit += 10; displayFilteredFriends(list); } }, [`Show 10 more (${list.length - friendsLimit} left)`]));
      }
      friendsBox.replaceChildren(...nodes);
    }

    function renderFriendsList(list) {
      allLoadedFriends = list || [];
      if (!list.length) {
        const userCountry = a?.country || profile.country || 'IN';
        const suggested = getBotsForCountry(userCountry).slice(0, 6);
        friendsBox.replaceChildren(
          h('p', { class: 'hub-sheet__note' }, ['No friends added yet. Share your ID or challenge active players & companions below:']),
          ...suggested.map(p => renderPersonRow(p, 'challenge_chat'))
        );
        return;
      }
      displayFilteredFriends(list);
    }

    // Instant local rendering
    const localFriends = getLocalFriends();
    paintIncomingRequests(getReceivedRequests());
    renderFriendsList(localFriends);

    if (!friendsPeerBound) {
      friendsPeerBound = true;
      onPeerEvent((ev) => {
        if (suppressFriendPeerPaint) return;
        if (currentTab === 'chats' && localStorage.getItem('chitplay.chats.subtab') === 'friends' && (ev === 'friend-request-received' || ev === 'friend-request-accepted')) {
          paintFriends(false);
        }
      });
    }

    (async () => {
      try {
        const fb = await import('./firebase.js?v=20261124-0040');
        if (!fb.currentUser()) await fb.ready().catch(() => {});

        // Unsubscribe previous watchRequests listener before attaching a new one
        if (stopFriendsReqs) {
          try { stopFriendsReqs(); } catch {}
          stopFriendsReqs = null;
        }
        stopFriendsReqs = fb.watchRequests((reqs) => {
          if (!reqs || !incomingBox.isConnected) return;
          let incoming = [...(reqs.incoming || [])];
          try {
            const peerReqs = JSON.parse(localStorage.getItem('chitplay.requests.received') || '[]');
            for (const pr of peerReqs) { if (!incoming.some(r => r.cpid === pr.cpid)) incoming.push(pr); }
          } catch {}
          paintIncomingRequests(incoming);
        });
        if (stopFriendsCloud) {
          try { stopFriendsCloud(); } catch {}
          stopFriendsCloud = null;
        }
        let initialFriendsLoaded = false;
        stopFriendsCloud = fb.watchFriendsRich?.((entries) => {
          if (!Array.isArray(entries) || !friendsBox.isConnected) return;
          const notifyNew = initialFriendsLoaded;
          initialFriendsLoaded = true;
          syncCloudFriendEntries(fb, entries, { notifyNew }).then(clean => {
            if (friendsBox.isConnected) renderFriendsList(clean);
            if (forceCloud && status.isConnected) status.textContent = `✓ Synced ${clean.length} friend${clean.length === 1 ? '' : 's'}.`;
          }).catch(() => {});
        }) || null;
      } catch (e) {
        console.warn('Friends load fallback:', e);
      }
    })();
  }

  /* ────────── 5. PROFILE TAB (DISCORD / PLATO STYLE) ────────── */
  function paintProfile() {
    const a = account();
    const rp = rankProgress();
    const st = playStats();
    const plays = Object.values(st.plays || {}).reduce((x, y) => x + y, 0);
    const wins = Object.values(st.wins || {}).reduce((x, y) => x + y, 0);
    const winRate = plays ? Math.round((wins / plays) * 100) : 0;
    const countries = countryList();
    const countryName = countries.find(c => c.code === a?.country)?.name || a?.country || 'Earth';
    const mark = genderMark(a?.gender);

    const nameInput = h('input', { class: 'hub-sheet__name', value: profile.name, maxlength: '20' });
    const note = h('small', { class: 'hub-sheet__note' });

    const saveName = async () => {
      const check = validateGamerName(nameInput.value);
      if (!check.ok) { note.textContent = check.reason; nameInput.value = profile.name; return; }
      const clean = check.name;
      profile.setName(clean);
      try {
        const fb = await import('./firebase.js?v=20261124-0040');
        const u = fb.currentUser() || await fb.ready();
        if (u) await fb.updatePublicProfile({ name: clean, country: a.country, gender: a.gender, age: a.age || profile.age, photo: localStorage.getItem('chitplay.photo') || '' });
        note.textContent = '✓ Name saved';
      } catch { note.textContent = 'Saved locally.'; }
      paintTop();
    };
    nameInput.addEventListener('change', saveName);

    function openEditProfileModal() {
      const curAcct = account() || {};
      let selectedGender = curAcct.gender || profile.gender || 'm';
      const countries = countryList();
      let selectedCountry = curAcct.country || 'IN';
      let curAge = Number(curAcct.age || profile.age || 20);
      if (isNaN(curAge) || curAge < MIN_AGE) curAge = MIN_AGE;
      const origDob = curAcct.dob || `${new Date().getFullYear() - curAge}-01-01`;
      const dobQuota = canChangeDobThisMonth(curAcct);
      const maxDob = new Date(new Date().getFullYear() - MIN_AGE, new Date().getMonth(), new Date().getDate()).toISOString().slice(0, 10);
      const minDob = new Date(new Date().getFullYear() - 99, 0, 1).toISOString().slice(0, 10);

      // Live Mini Profile Preview Banner (tap avatar to jump straight to Photo / Avatar Upload!)
      const previewAv = h('div', { class: 'cp-live-card__av', html: face() });
      const previewName = h('strong', { class: 'cp-live-card__name' }, [profile.name]);
      const previewMeta = h('div', { class: 'cp-live-card__meta' });

      const editInput = h('input', {
        class: 'cp-field__input',
        value: profile.name,
        maxlength: '20',
        placeholder: 'Your Gamer Name',
        enterkeyhint: 'done'
      });
      const editDobInput = h('input', {
        type: 'date',
        class: 'cp-field__input',
        min: minDob,
        max: maxDob,
        value: origDob
      });

      const refreshLivePreview = () => {
        const cObj = countries.find(c => c.code === selectedCountry) || { flag: '🇮🇳', name: 'India' };
        const mk = genderMark(selectedGender);
        const aCalc = calcAgeFromDob(editDobInput.value) ?? curAge;
        previewAv.innerHTML = face();
        previewName.textContent = editInput.value.trim() || profile.name;
        previewMeta.replaceChildren(
          h('span', { class: 'cp-live-chip' }, [`${cObj.flag} ${cObj.name}`]),
          h('span', { class: 'cp-live-chip', style: `color:${mk.color};` }, [`${mk.icon} ${mk.label}`]),
          h('span', { class: 'cp-live-chip' }, [`🎂 ${aCalc} yrs`]),
        );
      };

      const openPhotoFromEdit = () => {
        tap();
        openAvatarSheet(() => { refreshLivePreview(); });
      };

      const liveCard = h('div', { class: 'cp-live-card', style: 'margin-top:6px;' }, [
        h('div', { class: 'cp-live-card__av-wrap', title: 'Change avatar or upload photo', onclick: openPhotoFromEdit }, [
          previewAv,
          h('span', { class: 'cp-live-card__cam', 'aria-hidden': 'true' }, ['📷']),
        ]),
        h('div', { class: 'cp-live-card__info' }, [previewName, previewMeta]),
        h('button', { type: 'button', class: 'cp-mini-pill', onclick: openPhotoFromEdit }, ['📷 Change Photo']),
      ]);

      // Name Field with live counter + validation tick
      const nameCount = h('span', { class: 'cp-field__count' }, [`${profile.name.length}/20`]);
      const nameState = h('span', { class: 'cp-field__state' });
      const nameHint = h('div', { class: 'cp-field__hint' }, ['Visible on leaderboard, chat & 1v1 matches']);
      const nameField = h('div', { class: 'cp-field' }, [
        h('div', { class: 'cp-field__head' }, [
          h('label', { class: 'cp-field__label' }, ['🎮 Gamer Name']),
          nameCount,
        ]),
        h('div', { class: 'cp-field__wrap' }, [
          h('span', { class: 'cp-field__ico', 'aria-hidden': 'true' }, ['✏️']),
          editInput,
          nameState,
        ]),
        nameHint,
      ]);
      const syncNameUi = () => {
        const val = editInput.value;
        nameCount.textContent = `${val.length}/20`;
        const chk = validateGamerName(val);
        nameField.classList.toggle('cp-field--ok', chk.ok);
        nameField.classList.toggle('cp-field--err', !chk.ok);
        nameState.textContent = chk.ok ? '✓' : '!';
        nameState.style.color = chk.ok ? '#34d399' : '#f87171';
        nameHint.className = `cp-field__hint ${chk.ok ? 'cp-field__hint--ok' : 'cp-field__hint--err'}`;
        nameHint.textContent = chk.ok ? '✓ Valid gamer name' : chk.reason;
        refreshLivePreview();
      };
      editInput.addEventListener('input', syncNameUi);

      // Gender Field
      const gRow = h('div', { class: 'hub-onb__genders' });
      const makeGenderBtn = (g) => {
        const mk = genderMark(g);
        return h('button', {
          type: 'button',
          class: `hub-onb__gender${selectedGender === g ? ' on' : ''}`,
          style: `--g:${mk.color}`,
          'aria-pressed': String(selectedGender === g),
          onclick: () => {
            tap();
            selectedGender = g;
            paintGenders();
            refreshLivePreview();
          }
        }, [h('span', { 'aria-hidden': 'true' }, [mk.icon]), mk.label]);
      };
      const paintGenders = () => gRow.replaceChildren(makeGenderBtn('m'), makeGenderBtn('f'));
      paintGenders();
      const genderField = h('div', { class: 'cp-field' }, [
        h('div', { class: 'cp-field__head' }, [h('label', { class: 'cp-field__label' }, ['✨ Gender'])]),
        gRow,
      ]);

      // Searchable Country Picker (replaces clunky <select size="5">)
      const cValSpan = h('span', { class: 'cp-country__val' });
      const cBtn = h('button', { type: 'button', class: 'cp-country__btn', 'aria-expanded': 'false' }, [
        cValSpan,
        h('span', { class: 'cp-country__chev' }, ['▾']),
      ]);
      const cSearch = h('input', {
        type: 'search',
        class: 'cp-country__search',
        placeholder: '🔍 Search country (e.g. India, USA, UK)…',
        'aria-label': 'Search country'
      });
      const cList = h('div', { class: 'cp-country__list' });
      const cPanel = h('div', { class: 'cp-country__panel', hidden: true }, [cSearch, cList]);
      const paintCountryBtn = () => {
        const cur = countries.find(c => c.code === selectedCountry) || countries[0];
        cValSpan.textContent = `${cur.flag} ${cur.name} (${cur.code})`;
        refreshLivePreview();
      };
      const paintCountryList = (q = '') => {
        const s = q.trim().toLowerCase();
        const filtered = countries.filter(c => !s || c.name.toLowerCase().includes(s) || c.code.toLowerCase().includes(s));
        cList.replaceChildren(...(filtered.length ? filtered.map(c => h('button', {
          type: 'button',
          class: `cp-country__opt${c.code === selectedCountry ? ' is-selected' : ''}`,
          onclick: () => {
            tap();
            selectedCountry = c.code;
            cPanel.hidden = true;
            cBtn.classList.remove('is-open');
            cBtn.setAttribute('aria-expanded', 'false');
            paintCountryBtn();
          }
        }, [
          h('span', {}, [`${c.flag} ${c.name}`]),
          h('span', { class: 'cp-country__code' }, [c.code]),
        ])) : [h('small', { style: 'padding:10px; text-align:center; color:rgba(255,255,255,.55);' }, ['No country found'])]));
      };
      cBtn.addEventListener('click', () => {
        tap();
        const opening = cPanel.hidden;
        cPanel.hidden = !opening;
        cBtn.classList.toggle('is-open', opening);
        cBtn.setAttribute('aria-expanded', String(opening));
        if (opening) {
          cSearch.value = '';
          paintCountryList('');
          setTimeout(() => cSearch.focus(), 60);
        }
      });
      cSearch.addEventListener('input', () => paintCountryList(cSearch.value));

      const countryField = h('div', { class: 'cp-field' }, [
        h('div', { class: 'cp-field__head' }, [
          h('label', { class: 'cp-field__label' }, ['🌍 Country']),
          h('span', { class: 'cp-field__count' }, ['Tap to search']),
        ]),
        h('div', { class: 'cp-country' }, [cBtn, cPanel]),
      ]);

      // DOB & Age Field
      const dobHintRow = h('div', { class: 'cp-field__hint' });
      const dobField = h('div', { class: 'cp-field' }, [
        h('div', { class: 'cp-field__head' }, [
          h('label', { class: 'cp-field__label' }, ['🎂 Date of Birth']),
          h('span', { class: 'cp-field__count' }, ['Auto-updates age']),
        ]),
        h('div', { class: 'cp-field__wrap' }, [
          h('span', { class: 'cp-field__ico', 'aria-hidden': 'true' }, ['📅']),
          editDobInput,
        ]),
        dobHintRow,
      ]);
      const syncDobUi = (rem = dobQuota.remaining) => {
        const aCalc = calcAgeFromDob(editDobInput.value);
        const ok = aCalc != null && aCalc >= MIN_AGE && aCalc <= 99;
        dobField.classList.toggle('cp-field--ok', ok);
        dobField.classList.toggle('cp-field--err', !ok);
        dobHintRow.replaceChildren(
          ok
            ? h('span', { class: `cp-age-pill${aCalc < ADULT_AGE ? ' cp-age-pill--safe' : ''}` }, [
                aCalc < ADULT_AGE ? `🛡️ ${aCalc} yrs · Safe Mode` : `🎂 ${aCalc} yrs`
              ])
            : h('span', { class: 'cp-field__hint--err' }, [`Age must be ${MIN_AGE}–99`]),
          h('span', { class: 'cp-quota-pill' }, [`${rem}/3 edits left this month`]),
        );
        refreshLivePreview();
      };
      editDobInput.addEventListener('change', () => syncDobUi());

      const toastEl = h('div', { class: 'cp-form-toast', role: 'status' });
      const showToast = (msg, ok = true) => {
        toastEl.textContent = msg;
        toastEl.className = `cp-form-toast is-show ${ok ? 'cp-form-toast--ok' : 'cp-form-toast--err'}`;
      };

      const saveAllBtn = h('button', {
        type: 'button',
        class: 'cp-btn-primary',
        onclick: async () => {
          tap();
          const nameCheck = validateGamerName(editInput.value);
          if (!nameCheck.ok) {
            nameField.classList.add('cp-field--err');
            showToast(nameCheck.reason, false);
            editInput.focus();
            return;
          }
          const dobVal = editDobInput.value;
          const ageVal = calcAgeFromDob(dobVal);
          if (ageVal == null || ageVal < MIN_AGE || ageVal > 99) {
            dobField.classList.add('cp-field--err');
            showToast(`Age must be between ${MIN_AGE} and 99.`, false);
            editDobInput.focus();
            return;
          }
          const latestAcct = account() || curAcct;
          const dobChanged = dobVal !== origDob && dobVal !== (latestAcct.dob || '');
          let nextMonth = latestAcct.dobEditMonth || '';
          let nextCount = Number(latestAcct.dobEditCount || 0);
          if (dobChanged) {
            const qCheck = canChangeDobThisMonth(latestAcct);
            if (!qCheck.allowed) {
              dobField.classList.add('cp-field--err');
              showToast('DOB/Age can only be changed 3 times per month.', false);
              return;
            }
            nextMonth = qCheck.ym;
            nextCount = qCheck.used + 1;
          }

          saveAllBtn.disabled = true;
          saveAllBtn.textContent = 'Saving…';

          const clean = nameCheck.name;
          profile.setName(clean);
          profile.setGender(selectedGender);
          profile.age = ageVal;
          try {
            if (latestAcct.id) localStorage.setItem(`chitplay.name.cache.${latestAcct.id}`, clean);
            localStorage.setItem('chitplay.profile.age', String(ageVal));
          } catch {}

          const acctPatch = {
            name: clean,
            gender: selectedGender,
            country: selectedCountry,
            age: ageVal,
            ...(dobChanged || !latestAcct.dob ? { dob: dobVal, dobEditMonth: nextMonth, dobEditCount: nextCount } : {}),
          };
          const updated = updateAccount(acctPatch);

          try {
            const fb = await import('./firebase.js?v=20261124-0040');
            const u = fb.currentUser() || await fb.ready();
            if (u) {
              await fb.updatePublicProfile({ name: clean, gender: selectedGender, country: selectedCountry, age: ageVal });
              await fb.saveCloudAccountState?.(u.uid, {
                name: clean,
                gender: selectedGender,
                country: selectedCountry,
                age: ageVal,
                dob: dobVal,
                dobEditMonth: nextMonth,
                dobEditCount: nextCount,
              });
            }
          } catch {}

          paintTop();
          paintProfile();
          const qNow = canChangeDobThisMonth(updated || latestAcct);
          syncDobUi(qNow.remaining);
          showToast('✓ Profile updated & synced!', true);
          saveAllBtn.textContent = '✓ Saved!';
          setTimeout(() => modal.remove(), 550);
        }
      }, ['💾 Save Changes']);

      paintCountryBtn();
      syncNameUi();
      syncDobUi();

      const modal = h('div', { class: 'hub-sheet hub-edit-profile-modal', role: 'dialog', 'aria-modal': 'true' }, [
        h('div', { class: 'hub-sheet__box', style: 'max-height:89vh; overflow-y:auto;' }, [
          h('div', { class: 'hub-sheet__head' }, [
            h('div', { class: 'hub-sheet__who' }, [
              h('strong', { class: 'hub-league__title' }, ['✏️ Edit Gamer Profile']),
              h('small', { class: 'hub-sheet__note' }, ['Update your identity — syncs across devices']),
            ]),
            h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
          ]),
          liveCard,
          h('div', { class: 'cp-form-stack', style: 'margin-top:12px;' }, [
            nameField,
            genderField,
            countryField,
            dobField,
          ]),
          h('div', { style: 'margin-top:10px;' }, [toastEl]),
          h('div', { class: 'cp-form-actions', style: 'margin-top:12px;' }, [
            h('button', { type: 'button', class: 'cp-btn-ghost', onclick: () => modal.remove() }, ['Cancel']),
            saveAllBtn,
          ]),
        ]),
      ]);
      document.body.append(modal);
    }

    const PRESET_AVATARS = [
      { emoji: '🥷', name: 'Ninja', bg1: '#3a1c71', bg2: '#0f0c29' },
      { emoji: '👑', name: 'Queen', bg1: '#f12711', bg2: '#f5af19' },
      { emoji: '🦁', name: 'Lion', bg1: '#f7971e', bg2: '#ffd200' },
      { emoji: '🧙', name: 'Wizard', bg1: '#8a2387', bg2: '#e94057' },
      { emoji: '🚀', name: 'Astronaut', bg1: '#0052d4', bg2: '#4364f7' },
      { emoji: '🤖', name: 'Mecha', bg1: '#11998e', bg2: '#38ef7d' },
      { emoji: '🕶️', name: 'Gamer', bg1: '#fc4a1a', bg2: '#f7b733' },
      { emoji: '🦊', name: 'Fox', bg1: '#ff416c', bg2: '#ff4b2b' },
      // +16 Extra 3D Gamer Presets revealed via More button
      { emoji: '🐯', name: 'Tiger', bg1: '#ff512f', bg2: '#dd2476' },
      { emoji: '🐼', name: 'Panda', bg1: '#232526', bg2: '#414345' },
      { emoji: '🐉', name: 'Dragon', bg1: '#0f9b0f', bg2: '#000000' },
      { emoji: '🦅', name: 'Eagle', bg1: '#1e3c72', bg2: '#2a5298' },
      { emoji: '👾', name: 'Pixel', bg1: '#654ea3', bg2: '#eaafc8' },
      { emoji: '🎧', name: 'DJ Pro', bg1: '#4776e6', bg2: '#8e54e9' },
      { emoji: '⚡', name: 'Flash', bg1: '#f7971e', bg2: '#e52d27' },
      { emoji: '🔥', name: 'Blaze', bg1: '#cb2d3e', bg2: '#ef473a' },
      { emoji: '🐺', name: 'Wolf', bg1: '#373b44', bg2: '#4286f4' },
      { emoji: '🦄', name: 'Mythic', bg1: '#c471ed', bg2: '#f64f59' },
      { emoji: '🦈', name: 'Shark', bg1: '#00b4db', bg2: '#0083b0' },
      { emoji: '🦸', name: 'Hero', bg1: '#1a2980', bg2: '#26d0ce' },
      { emoji: '🏴‍☠️', name: 'Pirate', bg1: '#200122', bg2: '#6f0000' },
      { emoji: '🎯', name: 'Sniper', bg1: '#eb3349', bg2: '#f45c43' },
      { emoji: '💎', name: 'Diamond', bg1: '#4facfe', bg2: '#00f2fe' },
      { emoji: '🛸', name: 'Alien', bg1: '#4b134f', bg2: '#c94b4b' },
    ];

    function openAvatarSheet(onChanged = null) {
      const notifyChanged = typeof onChanged === 'function' ? onChanged : null;
      tap();
      const syncPhotoToCloud = (photoData) => {
        import('./firebase.js?v=20261124-0040').then(async fb => {
          const u = fb.currentUser() || await fb.ready();
          if (!u) return;
          await fb.updatePublicProfile({ photo: photoData || '' }).catch(() => {});
          await fb.saveCloudAccountState?.(u.uid, { photo: photoData || '' }).catch(() => {});
        }).catch(() => {});
      };
      const handleFilePick = async (file) => {
        if (!file) return;
        modal.remove();
        try {
          const croppedData = await cropPhotoFromFile(file);
          if (croppedData) {
            syncPhotoToCloud(croppedData);
            paintTop();
            paintProfile();
            notifyChanged?.(croppedData);
          }
        } catch {
          alert('Could not process photo. Please choose a valid image.');
        }
      };
      const fileInput = h('input', { type: 'file', accept: 'image/*', style: 'display:none;' });
      const camInput = h('input', { type: 'file', accept: 'image/*', capture: 'user', style: 'display:none;' });
      fileInput.addEventListener('change', (e) => handleFilePick(e.target.files?.[0]));
      camInput.addEventListener('change', (e) => handleFilePick(e.target.files?.[0]));

      const modal = h('div', { class: 'hub-sheet hub-avatar-sheet', role: 'dialog', 'aria-modal': 'true' }, [
        h('div', { class: 'hub-sheet__box', style: 'max-height:89vh; overflow-y:auto;' }, [
          h('div', { class: 'hub-sheet__head' }, [
            h('div', { class: 'hub-sheet__who' }, [
              h('strong', { class: 'hub-league__title' }, ['📷 Profile Photo & Avatar']),
              h('small', { class: 'hub-sheet__note' }, ['Upload your photo or pick a 3D gamer avatar']),
            ]),
            h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
          ]),
          h('div', { class: 'cp-upload-hero' }, [
            h('div', { class: 'cp-upload-hero__preview', html: face() }),
            h('div', { class: 'cp-upload-hero__txt' }, [
              h('strong', {}, [profile.name]),
              h('small', {}, ['Auto-cropped circular HD · Compressed locally for instant sync']),
            ]),
            h('button', {
              type: 'button',
              class: 'cp-mini-pill',
              onclick: () => {
                tap();
                try { localStorage.removeItem('chitplay.photo'); } catch {}
                syncPhotoToCloud('');
                modal.remove();
                paintTop();
                paintProfile();
                notifyChanged?.('');
              }
            }, ['↺ Reset']),
          ]),
          fileInput,
          camInput,
          h('div', { class: 'cp-upload-cards' }, [
            h('button', { type: 'button', class: 'cp-upload-card', onclick: () => { tap(); fileInput.click(); } }, [
              h('span', { class: 'cp-upload-card__ico', 'aria-hidden': 'true' }, ['🖼️']),
              h('strong', {}, ['Upload Gallery']),
              h('small', {}, ['Pick & crop photo']),
            ]),
            h('button', { type: 'button', class: 'cp-upload-card', onclick: () => { tap(); camInput.click(); } }, [
              h('span', { class: 'cp-upload-card__ico', 'aria-hidden': 'true' }, ['📸']),
              h('strong', {}, ['Take Selfie']),
              h('small', {}, ['Open phone camera']),
            ]),
          ]),
          h('div', { class: 'cp-field__head', style: 'margin:4px 0 8px;' }, [
            h('span', { class: 'cp-field__label' }, ['✨ 3D Gamer Avatars']),
            h('span', { class: 'cp-field__count' }, [`${PRESET_AVATARS.length} styles`]),
          ]),
          (() => {
            let showAllPresets = false;
            const grid = h('div', { class: 'cp-preset-grid' });
            const moreBtn = h('button', {
              type: 'button',
              class: 'cp-btn-ghost',
              style: 'width:100%; height:40px; margin-bottom:10px; font-size:12.5px;',
              onclick: () => {
                tap();
                showAllPresets = !showAllPresets;
                renderPresets();
              }
            }, ['✨ Show All 24 Avatars ▾']);

            const applyPreset = (item) => {
              tap();
              const c = document.createElement('canvas');
              c.width = c.height = 128;
              const ctx = c.getContext('2d');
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
              localStorage.setItem('chitplay.photo', dataUrl);
              syncPhotoToCloud(dataUrl);
              modal.remove();
              paintTop();
              paintProfile();
              notifyChanged?.(dataUrl);
            };

            function renderPresets() {
              const list = showAllPresets ? PRESET_AVATARS : PRESET_AVATARS.slice(0, 8);
              grid.replaceChildren(...list.map(item => h('button', {
                type: 'button',
                class: 'cp-preset-btn',
                title: item.name,
                onclick: () => applyPreset(item)
              }, [
                h('div', {
                  class: 'cp-preset-orb',
                  style: `background:radial-gradient(circle at 35% 30%, ${item.bg1}, ${item.bg2});`
                }, [item.emoji]),
                h('span', {}, [item.name]),
              ])));
              moreBtn.textContent = showAllPresets ? '▲ Show Fewer Avatars' : `✨ Show All ${PRESET_AVATARS.length} Avatars ▾`;
            }
            renderPresets();
            return h('div', {}, [grid, moreBtn]);
          })(),
          h('div', { class: 'hub-avatar-safety', style: 'margin-bottom:0;' }, [
            '🛡️ Family-Friendly Policy: Keep profile photos clean & respectful. Images are auto-compressed locally (<5KB) for fast loading.'
          ]),
        ])
      ]);
      document.body.append(modal);
    }

    const isBday = isBirthdayToday(a?.dob);
    const bdayAge = a?.age || profile.age || 20;
    const isGoogleAcct = a?.provider === 'google';
    const localCpf = getLocalCpfVault();
    const myIsInf = (localStorage.getItem('chitplay.my.cpfBadge') === '1') || Number(localCpf.totalInfluenceCpf || 0) >= 100;
    const cpfBalText = h('strong', {}, [`${num(Number(localCpf.balance || 0))} CPF`]);
    const profAvWrap = h('div', { class: 'hub-prof-avatar-wrap', onclick: openAvatarSheet, style: 'cursor:pointer;', title: 'Change Photo or Avatar' }, [
      h('div', { class: 'hub-prof-avatar-ring', 'aria-hidden': 'true' }),
      h('div', { class: 'hub-prof-avatar', html: face() }),
      h('span', { class: 'hub-prof-lvl-badge' }, [`Lv ${myLevel()}`]),
      h('span', { class: 'hub-prof-cam-badge', title: 'Change Photo or Avatar' }, ['📷']),
      ...(myIsInf ? [h('span', {
        class: 'cp-inf-verified-av',
        title: 'Shining CPF Badge (Tap for info)',
        html: verifiedBadgeSvg(17),
        onclick: (e) => { e.stopPropagation(); openCpfBadgeInfoModal(); }
      })] : []),
    ]);
    const profNameEl = h('h1', { class: 'hub-prof-name' }, [
      profile.name,
      ...(myIsInf ? [h('span', {
        class: 'cp-inf-verified-inline',
        title: 'Shining CPF Badge (Tap for info)',
        html: verifiedBadgeSvg(16),
        onclick: () => openCpfBadgeInfoModal()
      })] : []),
    ]);
    if (a?.uid) {
      import('./firebase.js?v=20261124-0040').then(async fb => {
        const cloud = await fb.loadCpfVault?.(a.uid).catch(() => null);
        if (!cloud) return;
        saveLocalCpfVault(cloud);
        if (document.body.contains(cpfBalText)) {
          cpfBalText.textContent = `${num(Number(cloud.balance || 0))} CPF`;
        }
        if (!myIsInf && Number(cloud.totalInfluenceCpf || 0) >= 100 && document.body.contains(profAvWrap)) {
          if (!profAvWrap.querySelector('.cp-inf-verified-av')) {
            profAvWrap.append(h('span', {
              class: 'cp-inf-verified-av',
              title: 'Shining CPF Badge (Tap for info)',
              html: verifiedBadgeSvg(17),
              onclick: (e) => { e.stopPropagation(); openCpfBadgeInfoModal(); }
            }));
          }
          if (!profNameEl.querySelector('.cp-inf-verified-inline')) {
            profNameEl.append(h('span', {
              class: 'cp-inf-verified-inline',
              title: 'Shining CPF Badge (Tap for info)',
              html: verifiedBadgeSvg(16),
              onclick: () => openCpfBadgeInfoModal()
            }));
          }
        }
      }).catch(() => {});
    }
    const profNameRow = h('div', { class: 'hub-prof-name-row' }, [
      profNameEl,
      h('button', { type: 'button', class: 'hub-prof-edit-pen', title: 'Edit profile', onclick: () => {
        tap();
        openEditProfileModal();
      } }, ['✏️']),
    ]);

    const idCopyLabel = h('span', {}, [a ? `🆔 ${a.id}` : '🆔 Guest']);
    const idBar = a ? h('div', { class: 'hub-prof-id-bar' }, [
      h('button', {
        type: 'button',
        class: 'hub-prof-id-copy',
        title: 'Tap to copy your ChitPlay ID',
        onclick: async () => {
          tap();
          try {
            await navigator.clipboard.writeText(a.id);
            idCopyLabel.textContent = `✓ Copied ${a.id}`;
            setTimeout(() => { if (document.body.contains(idCopyLabel)) idCopyLabel.textContent = `🆔 ${a.id}`; }, 1800);
          } catch {}
        }
      }, [idCopyLabel, h('small', {}, ['📋 Copy'])]),
      h('button', {
        type: 'button',
        class: 'hub-prof-id-share',
        onclick: async () => {
          tap();
          const shareText = `Play with me on ChitPlay App! 🎮 46 Multiplayer Games & 1v1 Battles. Add my Gamer ID: ${a.id}`;
          try {
            if (navigator.share) await navigator.share({ title: 'ChitPlay Challenge', text: shareText });
            else {
              await navigator.clipboard.writeText(shareText);
              idCopyLabel.textContent = '✓ Invite Copied!';
              setTimeout(() => { if (document.body.contains(idCopyLabel)) idCopyLabel.textContent = `🆔 ${a.id}`; }, 1800);
            }
          } catch {}
        }
      }, ['📤 Share ID']),
    ]) : null;

    const socialStrip = (() => {
      const totalFriends = getLocalFriends().length;
      const ferCount = h('strong', {}, ['0']);
      const fingCount = h('strong', {}, ['0']);
      const ferBtn = h('button', {
        type: 'button',
        class: 'hub-prof-social-cell is-cyan',
        onclick: () => { tap(); if (a?.uid) openFollowListModal(a.uid, 'followers', '👥 Followers'); }
      }, [ferCount, h('small', {}, ['Followers'])]);
      const fingBtn = h('button', {
        type: 'button',
        class: 'hub-prof-social-cell is-violet',
        onclick: () => { tap(); if (a?.uid) openFollowListModal(a.uid, 'following', '➡️ Following'); }
      }, [fingCount, h('small', {}, ['Following'])]);
      const friendsBtn = h('button', {
        type: 'button',
        class: 'hub-prof-social-cell is-emerald',
        onclick: () => {
          tap();
          try { localStorage.setItem('chitplay.chats.subtab', 'friends'); } catch {}
          switchTab('chats');
        }
      }, [h('strong', {}, [String(totalFriends)]), h('small', {}, ['Friends'])]);

      if (a?.uid) {
        import('./firebase.js?v=20261124-0040').then(async fb => {
          const cached = await fb.getFollowMeta?.(a.uid, false).catch(() => null);
          if (cached) {
            ferCount.textContent = String(cached.followersCount || 0);
            fingCount.textContent = String(cached.followingCount || 0);
          }
          const live = await fb.getFollowMeta?.(a.uid, true).catch(() => null);
          if (live && document.body.contains(ferCount)) {
            ferCount.textContent = String(live.followersCount || 0);
            fingCount.textContent = String(live.followingCount || 0);
          }
        }).catch(() => {});
      }
      return h('div', { class: 'hub-prof-social-row' }, [ferBtn, fingBtn, friendsBtn]);
    })();

    const walletStrip = h('div', { class: 'hub-prof-wallets' }, [
      h('div', { class: 'hub-prof-wallet hub-prof-wallet--cp' }, [
        h('span', { class: 'hub-prof-wallet__ico', 'aria-hidden': 'true' }, ['🪙']),
        h('div', { class: 'hub-prof-wallet__txt' }, [
          h('strong', {}, [`${num(profile.coins)} CP`]),
          h('small', {}, ['ChitPlay Coins']),
        ]),
      ]),
      h('button', {
        type: 'button',
        class: 'hub-prof-wallet hub-prof-wallet--cpf',
        onclick: () => openCpfModal(),
      }, [
        h('span', { class: 'hub-prof-wallet__ico hub-prof-wallet__ico--cpf', 'aria-hidden': 'true', html: cpfGemSvg(24) }),
        h('div', { class: 'hub-prof-wallet__txt' }, [
          cpfBalText,
          h('small', {}, ['Filter Coin · Open ›']),
        ]),
      ]),
    ]);

    const xpPct = Math.max(2, Math.min(100, Math.round(rp.share * 100)));

    viewProfile.replaceChildren(
      h('div', { class: 'hub-profile-view' }, [
        // Esports VIP Gamer Card Hero Banner
        h('div', { class: `hub-prof-hero hub-prof-hero--vip${isBday ? ' hub-prof-hero--bday' : ''}` }, [
          h('div', { class: 'hub-prof-cover' }, [
            h('span', { class: `hub-prof-status-pill${isGoogleAcct ? ' is-synced' : ''}` }, [
              isGoogleAcct ? '☁️ Cloud Synced' : '👤 Guest Mode'
            ]),
            h('button', {
              type: 'button',
              class: 'hub-prof-edit-btn',
              onclick: () => { tap(); openEditProfileModal(); }
            }, ['✏️ Edit']),
          ]),
          h('div', { class: 'hub-prof-hero-body' }, [
            profAvWrap,
            profNameRow,
            isBday ? h('div', { class: 'hub-prof-bday-banner' }, [`🎂 Happy ${bdayAge}th Birthday, ${profile.name}! 🎉`]) : null,
            h('div', { class: 'hub-prof-facts' }, [
              h('span', { class: 'hub-prof-fact-chip' }, [`${flagOf(a?.country)} ${countryName}`]),
              h('span', { class: 'hub-prof-fact-chip', style: `color:${mark.color};` }, [mark.icon, ` ${mark.label}`]),
              h('span', { class: 'hub-prof-fact-chip hub-prof-age' }, [`🎂 ${bdayAge} yrs`]),
            ]),
            idBar,
            socialStrip,
            walletStrip,
          ]),
        ]),
        // Rank & Tier Progress Card
        h('div', { class: 'hub-rank hub-rank--pro' }, [
          h('div', { class: 'hub-rank__head' }, [
            h('span', { class: 'hub-rank__orb', 'aria-hidden': 'true' }, [rp.icon]),
            h('div', { class: 'hub-rank__info' }, [
              h('div', { class: 'hub-rank__row' }, [
                h('strong', {}, [rp.title]),
                h('span', { class: 'hub-rank__lvl-pill' }, [`Lv ${myLevel()} · ${xpPct}%`]),
              ]),
              h('div', { class: 'hub-rank__bar' }, [h('span', { style: `width:${xpPct}%` })]),
              h('small', {}, [rp.next ? `${num(rp.points)} XP · ${num(rp.next.at - rp.points)} XP to ${rp.next.icon} ${rp.next.title}` : `${num(rp.points)} XP · Max Grand Rank!`]),
            ]),
          ]),
        ]),
        // 4-Card Battle KPI Matrix
        h('div', { class: 'hub-prof-matrix' }, [
          h('div', { class: 'hub-prof-kpi hub-prof-kpi--rate' }, [
            h('span', { class: 'hub-prof-kpi__ico', 'aria-hidden': 'true' }, ['🏆']),
            h('strong', {}, [`${winRate}%`]),
            h('small', {}, ['Win Rate']),
          ]),
          h('div', { class: 'hub-prof-kpi hub-prof-kpi--wins' }, [
            h('span', { class: 'hub-prof-kpi__ico', 'aria-hidden': 'true' }, ['⚔️']),
            h('strong', {}, [num(wins)]),
            h('small', {}, ['Wins']),
          ]),
          h('div', { class: 'hub-prof-kpi hub-prof-kpi--plays' }, [
            h('span', { class: 'hub-prof-kpi__ico', 'aria-hidden': 'true' }, ['🎮']),
            h('strong', {}, [num(plays)]),
            h('small', {}, ['Matches']),
          ]),
          h('div', { class: 'hub-prof-kpi hub-prof-kpi--streak' }, [
            h('span', { class: 'hub-prof-kpi__ico', 'aria-hidden': 'true' }, ['🔥']),
            h('strong', {}, [`${profile.streak || 0}d`]),
            h('small', {}, ['Streak']),
          ]),
        ]),
        // Received Gifts Showcase (Click to View + Refresh with 10-min cooldown)
        buildPromoRedeemCard(() => { paintTop(); paintProfile(); }),
        h('section', { class: 'hub-pblock', style: 'margin-top:0; padding:0; background:transparent; border:0;' }, [
          buildGiftShowcaseSection({
            targetUid: a?.uid || '',
            targetCpid: a?.id || '',
            storageKey: 'me',
            isMe: true,
            isBot: false,
          }),
        ]),
        gamesBlock(st, (g) => openGame(g)),
        trophiesBlock(),
        // Sleek Audio & Notification Settings Card
        (() => {
          const prefs = getNotifyPrefs();
          const curSound = getMsgSoundPref();
          const makeToggleRow = ({ icon, title, sub, isOn, accent, onToggle }) => {
            let on = !!isOn;
            const sw = h('button', {
              type: 'button',
              role: 'switch',
              'aria-checked': String(on),
              class: `hub-prof-switch${on ? ' is-on' : ''}`,
              style: `--sw:${accent}`,
              onclick: async () => {
                const next = await onToggle(!on);
                if (typeof next === 'boolean') on = next;
                else on = !on;
                sw.classList.toggle('is-on', on);
                sw.setAttribute('aria-checked', String(on));
              }
            }, [h('span', { class: 'hub-prof-switch__knob' })]);
            return h('div', { class: 'hub-prof-set-row' }, [
              h('span', { class: 'hub-prof-set-row__ico', style: `--sw:${accent}`, 'aria-hidden': 'true' }, [icon]),
              h('div', { class: 'hub-prof-set-row__txt' }, [
                h('strong', {}, [title]),
                h('small', {}, [sub]),
              ]),
              sw,
            ]);
          };

          const sel = h('select', {
            class: 'hub-prof-tone-sel',
            'aria-label': 'Chat message tone',
            onchange: () => {
              setMsgSoundPref(sel.value);
              playMessageSound(sel.value);
            }
          }, MESSAGE_SOUNDS.map(s => h('option', { value: s.id, selected: s.id === curSound }, [s.label])));

          return h('section', { class: 'hub-pblock hub-pblock--card' }, [
            h('div', { class: 'hub-pblock__head' }, [
              h('h2', { class: 'hub-pblock__title' }, ['🎛️ Audio & Alerts']),
              h('button', {
                type: 'button',
                class: 'hub-prof-mini-action',
                onclick: () => openNotificationsModal(),
              }, ['🔔 Inbox ›']),
            ]),
            h('div', { class: 'hub-prof-set-list' }, [
              makeToggleRow({
                icon: '🔊',
                title: 'Game Sound Effects',
                sub: 'Dice, board clicks & win fanfare',
                isOn: settingsStore.get('soundEnabled') !== false,
                accent: '#22c55e',
                onToggle: (next) => {
                  settingsStore.set('soundEnabled', next);
                  audioManager.setEnabled(next);
                  if (next) audioManager.play('select');
                  return next;
                }
              }),
              makeToggleRow({
                icon: '🎵',
                title: 'Game Music',
                sub: 'Soft background soundtrack in games',
                isOn: settingsStore.get('musicEnabled') === true,
                accent: '#a855f7',
                onToggle: (next) => {
                  audioManager.setMusic(next);
                  return next;
                }
              }),
              makeToggleRow({
                icon: '🔔',
                title: 'Mobile Alert Sound',
                sub: 'Play custom chimes for push alerts',
                isOn: !!prefs.systemWithSound,
                accent: '#f59e0b',
                onToggle: async (next) => {
                  if (next) await requestNotifyPermission();
                  setNotifyPrefs({ systemWithSound: next });
                  return next;
                }
              }),
              makeToggleRow({
                icon: '🪙',
                title: 'CPF 4-Hour Coin Alert',
                sub: 'Notify every 4h when +1 CPF is ready',
                isOn: !!prefs.cpfMiningOn,
                accent: '#38bdf8',
                onToggle: async (next) => {
                  if (next) await requestNotifyPermission();
                  setNotifyPrefs({ cpfMiningOn: next });
                  if (next) {
                    playCpfEarnSound();
                    scheduleCpfReminder(getClientSlotInfo().slotEndsInMs);
                  } else {
                    if (_cpfRemTimer) { clearTimeout(_cpfRemTimer); _cpfRemTimer = null; }
                    cancelCpfReminder();
                  }
                  return next;
                }
              }),
            ]),
            h('div', { class: 'hub-prof-tone-box' }, [
              h('div', { class: 'hub-prof-tone-box__top' }, [
                h('strong', {}, ['💬 Chat Message Tone']),
                h('small', {}, ['CPF Earn uses its own coin chime']),
              ]),
              h('div', { class: 'hub-prof-tone-row' }, [
                sel,
                h('button', {
                  type: 'button',
                  class: 'hub-prof-tone-play',
                  title: 'Preview tone',
                  onclick: () => playMessageSound(sel.value)
                }, ['▶ Test']),
              ]),
            ]),
          ]);
        })(),
        // Privacy, Safety & Blocked Players Card
        (() => {
          const blocked = getBlockedUsers();
          function openBlockedModal() {
            tap();
            const listBox = h('div', { class: 'hub-fr__list' });
            const renderBlockedRows = () => {
              const cur = getBlockedUsers();
              if (!cur.length) {
                listBox.replaceChildren(h('p', { class: 'hub-sheet__note', style: 'text-align:center; padding:16px;' }, ['No blocked players.']));
                return;
              }
              listBox.replaceChildren(...cur.map(u => h('div', { class: 'hub-fr-item' }, [
                h('div', { class: 'hub-fr-avatar-wrap' }, [
                  h('div', { class: 'hub-fr-avatar' }, [h('span', {}, [(u.name || '?')[0].toUpperCase()])]),
                ]),
                h('div', { class: 'hub-fr__who', style: 'flex:1; min-width:0;' }, [
                  h('strong', {}, [u.name]),
                  h('small', { style: 'color:rgba(255,210,122,.85); font:800 11.5px monospace;' }, [u.cpid]),
                ]),
                h('button', {
                  type: 'button', class: 'hub-fr-btn-chat',
                  style: 'background:#ff4757; border-color:#ff6b81; color:#fff;',
                  onclick: async () => {
                    unblockUser(u.cpid);
                    if (u.uid) {
                      try { const fb = await import('./firebase.js?v=20261124-0040'); await fb.unblock(u.uid); } catch {}
                    }
                    renderBlockedRows();
                    paintProfile();
                  }
                }, ['🔓 Unblock'])
              ])));
            };
            renderBlockedRows();

            const modal = h('div', { class: 'hub-sheet hub-blocked-modal', role: 'dialog', 'aria-modal': 'true' }, [
              h('div', { class: 'hub-sheet__box' }, [
                h('div', { class: 'hub-sheet__head' }, [
                  h('div', { class: 'hub-sheet__who' }, [
                    h('strong', { class: 'hub-league__title' }, ['🚫 Blocked Players']),
                    h('small', { class: 'hub-sheet__note' }, ['Manage players you have blocked']),
                  ]),
                  h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
                ]),
                listBox,
              ]),
            ]);
            document.body.append(modal);
          }

          return h('section', { class: 'hub-pblock hub-pblock--card' }, [
            h('div', { class: 'hub-pblock__head' }, [
              h('h3', { class: 'hub-pblock__title' }, ['🛡️ Safety & Privacy']),
              h('span', { class: 'hub-prof-count-pill' }, [`${blocked.length} Blocked`]),
            ]),
            h('button', {
              type: 'button',
              class: 'hub-prof-blocked-btn',
              onclick: openBlockedModal
            }, [
              h('span', {}, [`🚫 Manage Blocked Players (${blocked.length})`]),
              h('span', { class: 'hub-prof-blocked-btn__go' }, ['›']),
            ]),
            safetyBlock(),
          ]);
        })(),
        accountBlock(),
      ].filter(Boolean))
    );
  }

  /* ────────── 5-TAB DOCK NAVIGATION ────────── */
  // Order: 1. Games, 2. Arena, 3. CPF (Center), 4. Chats, 5. Profile (Friends moved to top-right)
  const nav = h('nav', { class: 'hub-nav', 'aria-label': 'Navigation' }, [
    h('button', { type: 'button', class: 'hub-nav__item on', 'data-tab': 'games', onclick: () => switchTab('games') }, [
      h('span', { 'aria-hidden': 'true' }, ['🎮']), h('small', {}, ['Games']),
    ]),
    h('button', { type: 'button', class: 'hub-nav__item', 'data-tab': 'arena', onclick: () => switchTab('arena') }, [
      h('span', { 'aria-hidden': 'true' }, ['⚔️']), h('small', {}, ['Arena']),
    ]),
    h('button', { type: 'button', class: 'hub-nav__item hub-nav__cpf', 'aria-label': 'ChitPlay Future Coin (CPF)', onclick: () => openCpfModal() }, [
      h('span', { class: 'hub-nav__cpf-orb', 'aria-hidden': 'true', html: cpfGemSvg(24) }), h('small', { style: 'color:#7dd3fc;' }, ['CPF']),
    ]),
    h('button', { type: 'button', class: 'hub-nav__item', 'data-tab': 'chats', onclick: () => switchTab('chats') }, [
      h('span', { 'aria-hidden': 'true' }, ['💬']), h('small', {}, ['Chats']),
      h('b', { class: 'hub-chat-alert', hidden: (() => { try { return localStorage.getItem('chitplay.chat.alert') !== '1'; } catch { return true; } })() }),
    ]),
    h('button', { type: 'button', class: 'hub-nav__item', 'data-tab': 'battle', onclick: () => switchTab('battle') }, [
      h('span', { class: 'hub-nav__battle-ico', 'aria-hidden': 'true' }, ['🏆']), h('small', { style: 'color:#fde68a;' }, ['Battle']),
    ]),
  ]);

  const footerBrand = h('div', { class: 'hub-footer-brand', 'aria-label': 'ChitPlay' }, [
    h('img', { class: 'hub-footer-brand__logo', src: '/assets/chitplay-footer.webp', alt: 'ChitPlay' }),
  ]);

  root.append(top, viewGames, viewArena, viewChats, viewFriends, viewProfile, viewBattle);
  document.body.append(footerBrand);
  document.body.append(nav);

  // Incoming chat & friend notifications: smart sound + Notification Center inbox + Android heads-up popup
  onPeerEvent((ev, detail) => {
    if (ev === 'friend-request-received') {
      const senderName = detail?.name || 'A player';
      notifyFriendEvent({ kind: 'request', name: senderName, sender: detail || null });
      const fbBadge = document.querySelector('.hub-friends-badge');
      if (fbBadge) {
        const curN = Number(fbBadge.textContent || 0) + 1;
        fbBadge.textContent = String(curN);
        fbBadge.hidden = false;
      }
      return;
    }
    if (ev === 'friend-request-accepted') {
      const name = detail?.name || 'Your friend';
      notifyFriendEvent({ kind: 'accepted', name, sender: detail || null });
      return;
    }
    if (ev !== 'chat-message') return;
    const senderCpid = detail?.sender?.cpid || detail?.msg?.from || '';
    const senderUid = detail?.sender?.uid || '';
    const isBotSender = !!(detail?.sender?.isBot || detail?.sender?.bot || String(senderCpid).startsWith('BOT') || String(senderUid).startsWith('bot_'));
    const txt = String(detail?.msg?.text || '');
    if (txt.startsWith('[ROOM_ACCEPT:')) return;
    const isSameChatOpen = !!(window.__chitplay_active_chat && senderCpid && window.__chitplay_active_chat === senderCpid);
    if (isSameChatOpen) return;

    try { localStorage.setItem('chitplay.chat.alert', '1'); } catch {}
    const dot = nav.querySelector('.hub-chat-alert');
    if (dot) dot.hidden = false;

    const senderName = detail?.sender?.name || detail?.msg?.fromName || 'Player';
    const isChallenge = txt.includes('[CHALLENGE:') || txt.includes('[ROOM_INVITE:');
    const preview = isChallenge ? 'Invited you to play a 1v1 game!' : txt.slice(0, 60);
    const senderObj = senderCpid ? { cpid: senderCpid, uid: senderUid, name: senderName, photo: detail?.sender?.photo || '' } : null;

    // Log real-person messages in Notification Center & fire heads-up popup if enabled (never bots)
    notifyIncomingChat({ senderName, preview, isGameInvite: isChallenge, sender: senderObj, isBot: isBotSender });

    if (document.visibilityState !== 'visible') return;
    if (isCurrentlyInGame() || currentTab === 'chats') return;

    playMessageSound();
    document.querySelectorAll('.hub-chat-toast').forEach(el => el.remove());
    const toast = h('button', {
      type: 'button',
      class: 'hub-chat-toast',
      onclick: () => {
        toast.remove();
        if (senderCpid) openChat({ cpid: senderCpid, uid: detail?.sender?.uid, name: senderName, photo: detail?.sender?.photo });
        else switchTab('chats');
      }
    }, [
      h('span', { class: 'hub-chat-toast__dot' }),
      h('span', {}, [`${isChallenge ? '⚔️' : '💬'} ${senderName}: ${preview}`]),
    ]);
    document.body.append(toast);
    setTimeout(() => { if (document.body.contains(toast)) toast.remove(); }, 4000);
  });

  window.addEventListener('chitplay:notify-route', (e) => {
    const r = e?.detail;
    if (r === 'cpf') openCpfModal();
    else if (r === 'chats') switchTab('chats');
    else if (r === 'friends') switchTab('friends');
  });

  import('./friends.js?v=20261124-0040').then(m => m.friendsOnHub(document.querySelector('.hub-friends-badge'))).catch(() => {});
  import('./firebase.js?v=20261124-0040').then(async fb => {
    await fb.ready();
    const uid = fb.currentUser?.()?.uid;
    const acctNow = account();
    const emailNow = fb.currentUser?.()?.email || fb.currentUser?.()?.providerData?.[0]?.email || acctNow?.email || '';
    import('./admin.js').then(m => m.checkAndShowBanScreen(uid, emailNow, acctNow?.id || '')).catch(() => {});
    fb.getAdminBroadcast?.().then(b => {
      if (b?.text && viewGames) {
        const banner = h('div', { style: 'margin:0 0 10px; padding:10px 12px; border-radius:12px; background:linear-gradient(135deg,rgba(56,189,248,0.18),rgba(124,58,237,0.18)); border:1px solid rgba(125,211,252,0.45); color:#e0f2fe; font:700 12.5px system-ui; display:flex; justify-content:space-between; align-items:center; gap:8px;' }, [
          h('span', {}, [`📢 ${b.text}`]),
          h('button', { type: 'button', style: 'background:none; border:0; color:#bae6fd; font-weight:900; cursor:pointer;', onclick: () => banner.remove() }, ['✕']),
        ]);
        viewGames.prepend(banner);
      }
    }).catch(() => {});
    if (uid) {
      // Backfill & verify CPID index + public age in Firestore ONLY when uid/cpid/age changed (0 wasted writes on repeat opens)
      if (acctNow && acctNow.id) {
        const idxSyncKey = 'chitplay.cpid.verified.v4';
        const idxSig = `${uid}:${acctNow.id}:${Number(acctNow.age || 0)}`;
        if (localStorage.getItem(idxSyncKey) !== idxSig) {
          Promise.all([
            fb.ensureCpidIndexed?.({
              cpid: acctNow.id,
              name: profile.name || acctNow.name || 'Player',
              gender: acctNow.gender || 'm',
              country: acctNow.country || 'IN',
              age: Number(acctNow.age || 18),
              photo: (() => { try { return localStorage.getItem('chitplay.photo') || ''; } catch { return ''; } })(),
              isGuest: acctNow.provider !== 'google',
            }),
            Number(acctNow.age) > 0 ? fb.saveCloudAccountState?.(uid, { cpid: acctNow.id, age: Number(acctNow.age) }) : Promise.resolve(),
          ]).then(() => {
            try { localStorage.setItem(idxSyncKey, idxSig); } catch {}
          }).catch(() => {});
        }
      }
      fb.watchIncomingGifts?.(uid, (item) => creditIncomingGift(item));
      const mySid = fb.deviceSessionId?.();
      let kicked = false;
      fb.watchCloudAccountState?.(uid, async (cloud) => {
        if (kicked || !cloud?.activeSessionId || !mySid) return;
        if (cloud.activeSessionId !== mySid) {
          kicked = true;
          await showChitPlayConfirm({
            title: 'Logged in on Another Phone',
            text: 'This ChitPlay account was signed in on another phone. Only 1 phone can stay logged in at a time.',
            icon: '📱',
            confirmText: 'OK',
          });
          try { await fb.fullLogOut(); } catch {}
          forgetAccount();
          location.reload();
        }
      });
    }
  }).catch(() => {});
  addEventListener('pageshow', (e) => { if (e.persisted) { paintTop(); paintGames(); } });

  watchGameAvailability(() => {
    GAMES.splice(0, GAMES.length, ...ALL_GAMES.filter(g => isGameEnabled(g.slug)));
    search.placeholder = `Search ${GAMES.length} games`;
    if (!isGameEnabled(selectedArenaGame)) selectedArenaGame = availableArenaGames()[0]?.slug || '';
    paintGames();
    if (currentTab === 'arena') paintArena();
  }).catch((e) => console.warn('[games] live controls unavailable', e));

  paintTop();
  paintGames();
  paintArena();

  // Default landing tab: Games (1st Tab)
  const q0 = new URLSearchParams(location.search);
  const defaultLandingTab = 'games';
  if (!q0.has('pick') && !q0.has('profile')) {
    switchTab(defaultLandingTab);
  }
  function playBalloonPopSound() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.16, 0.34].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, ctx.currentTime + offset);
        osc.frequency.exponentialRampToValueAtTime(65, ctx.currentTime + offset + 0.08);
        gain.gain.setValueAtTime(0.28, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.1);
      });
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + 0.45 + i * 0.11);
        gain.gain.setValueAtTime(0.14, ctx.currentTime + 0.45 + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45 + i * 0.11 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + 0.45 + i * 0.11);
        osc.stop(ctx.currentTime + 0.45 + i * 0.11 + 0.3);
      });
    } catch {}
  }

  function maybeShowBirthdayOverlay(onContinue) {
    const a = account();
    if (!a?.dob || !isBirthdayToday(a.dob)) return false;
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    try {
      if (localStorage.getItem('chitplay.bday.shown') === todayKey) return false;
      localStorage.setItem('chitplay.bday.shown', todayKey);
    } catch {}

    playBalloonPopSound();
    import('./confetti.js?v=20261124-0040').then(m => m.confetti?.({ pieces: 140, ms: 3200 })).catch(() => {});

    const ageNow = a.age || profile.age || 18;
    const overlay = h('div', { class: 'hub-bday-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Happy Birthday' }, [
      h('div', { class: 'hub-bday-card' }, [
        h('div', { class: 'hub-bday-balloons' }, [h('span', {}, ['🎈']), h('span', {}, ['🎂']), h('span', {}, ['🎈'])]),
        h('h1', { style: 'margin:0 0 6px; font:900 24px system-ui,sans-serif; color:#ffd27a;' }, [`Happy Birthday, ${profile.name}!`]),
        h('p', { style: 'margin:0; font:700 14px system-ui,sans-serif; color:#bae6fd;' }, [`🎉 Turning ${ageNow} Today!`]),
        h('div', { class: 'hub-bday-wish' }, [
          '✨ Wishing you a joyful year ahead filled with big wins, great health, happiness, and awesome friends on ChitPlay!'
        ]),
        h('button', {
          type: 'button',
          class: 'hub-onb__guest',
          style: 'width:100%; font-weight:900;',
          onclick: () => {
            overlay.remove();
            onContinue?.();
          }
        }, ['🎊 Enter ChitPlay Home']),
      ]),
    ]);
    document.body.append(overlay);
    return true;
  }

  if (!q0.has('pick') && !q0.has('profile') && account()) {
    maybeShowBirthdayOverlay();
  }
  if (q0.has('pick') || q0.has('profile') || q0.has('openCpfReport')) {
    try { history.replaceState(null, '', location.pathname); } catch {}
    if (q0.has('profile')) switchTab('profile');
    else if (q0.has('openCpfReport')) {
      openCpfModal({ openStatement: true });
      import('./native-ads.js?v=20261124-0040').then(m => m.appBreak?.()).catch(() => {});
    }
    else { switchTab(defaultLandingTab); const g = bySlug(q0.get('pick')); if (g) openGame(g); }
  }
}
