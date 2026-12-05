/* Copyright (c) 2026 ChitPlay (https://www.chitplay.com). All Rights Reserved. */
/**
 * Playing a table game: this page runs any game in src/arcade/games, in the 3D room, on one phone
 * or several.
 *
 * Whoever opens the table is the host, and only the host's phone runs the rules. Every other phone
 * gets its own view of the state (with other players' secrets taken out), shows it, and sends back
 * the moves its player chooses; the host checks each one against the legal moves. Computer players
 * fill the empty seats, and take over a seat whose phone has gone or stopped answering.
 *
 * Modes: play (you and bots), online (strangers at a public table, bots fill up), nearby (friends
 * with a code or QR), pass (one phone handed round), watch (bots only).
 */
import { ALL_GAMES, gameBySlug, gameSummaryMeta, localName as gameNameIn } from './catalog.js?v=20261124-0040';
import { gameDisabledReason, isGameEnabled, refreshGameControls } from '../app/game-availability.js?v=20261124-0040';
// the 3D boards and a game's own rules load with the game (loadGame): a TV game never fetches them,
// and Ludo's corners are read from Ludo's own file once it is here
let Boards = null, GameMod = null;
const createBoard = (...a) => (Boards ? Boards.createBoard(...a) : null);
const setTurnLight = (t) => Boards?.setTurnLight(t);
const stepSeconds = () => Boards?.STEP_SECONDS ?? 0.19;
const ludoQuarterOf = (s, seat) => GameMod.quarter(s, seat);
import { loadWorld } from '../world/world-loader.js?v=20261204-1932';
import { PRESETS, lookOf, portraitSvg, randomLook } from '../world/character-looks.js?v=20261124-0040';
import { asOneGame, COUNTRIES, detectCountryInfo, editionFor, EDITION_FOR } from '../world/countries.js?v=20261124-0040';
import { detectNameRegion, NAME_REGION_FOR, pickOpponents } from '../world/names.js?v=20261124-0040';
import { isLanguage, LANGUAGES } from '../i18n/index.js?v=20261124-0040';
import { COINS, profile } from '../persistence/profile-store.js?v=20261124-0040';
import { audioManager } from '../audio/audio-manager.js';
/** Vibrate only for what happens to the person holding this phone. */
const buzz = (kind) => audioManager.haptic(kind);
import { iconSvg } from '../ui/icons.js?v=20261124-0040';
import { faceHtml, resolvePhotoUrl } from './photo.js?v=20261205-2025';
import { findBot, getBotsForCountry } from '../app/bots-data.js?v=20261124-0040';
import { NearbyHost, NearbyGuest, nearbyError, isCode, newToken, PUBLIC_TABLES, tableCode, peekTables, cleanAcct } from '../net/nearby.js?v=20261124-0040';
import { account as appAccount, flagOf, genderMark } from '../app/account.js?v=20261124-0040';
import { showChitPlayConfirm } from '../app/dialog-confirm.js';
import { buildOpponentSocialCard, showRichRematchModal, showOpponentLeftModal } from '../app/match-social.js?v=20261124-0040';

import { settingsStore } from '../persistence/settings-store.js?v=20261124-0040';

import { fill, shellText } from './shell-text.js?v=20261124-0040';
import { MORE, RULE_WORDS, RULES_IN } from './shell-text-more.js?v=20261124-0040';
import { bestOf, bump, gameFinished, holdPopups, myLevel, onPopup, playStats, popup, rankProgress } from './achievements.js?v=20261124-0040';
import { SPECIAL_EMOJIS } from '../world/table-talk.js?v=20261124-0040';
import { hotPrompt, resultImage, shareResult, suggestionRow } from './share.js?v=20261124-0040';
import { hideHint, hintsLeft, showHint } from './hint.js?v=20261124-0040';
import { clearSaved, isReload, loadSaved, saveGame } from './resume.js?v=20261124-0040';
import { ask, confirmSpend, notice } from './dialog.js?v=20261124-0040';
import { activeGameThemeMeta, buyGameCosmetic, clearPreviewCosmetics, equipGameCosmetic, equippedGameCosmetic, gameCosmeticOwned, gameCosmeticsFor, gameStyleSlots, previewedGameCosmetic, selectedGameCosmetic, setPreviewCosmetic } from './game-cosmetics.js?v=20261124-0040';
import { startReminder } from './reminder.js?v=20261124-0040';
import { lineCount, linesFor, MOMENT } from './talk.js?v=20261124-0040';
import { applyOfferReply, normalizeOfferRequest } from './postgame-offers.js?v=20261124-0040';
import { roomLevel } from './decor.js?v=20261124-0040';

import { is2d, setView, canChooseView } from './view-mode.js?v=20261124-0040';
import { adBreak } from './ad-breaks.js?v=20261124-0040';
import { resultAd, sideAd } from './ads.js?v=20261124-0040';
import { gameStrip } from './game-strip.js?v=20261124-0040';
import { gameIconSvg } from './logo.js?v=20261124-0040';
import { mountParty, partyChip, offerParty, inParty, joinParty, myTableSize } from '../net/party.js?v=20261124-0040';
const V = '?v=20261124-0040';
const $ = (sel) => document.querySelector(sel);
const app = $('#party');
const params = new URLSearchParams(location.search);
const COLORS = ['#d4a017', '#e91e63', '#2196f3', '#43a047'];
const EMOJIS = ['😂', '🤡', '😜', '😈', '🤫', '🙄', '💀', '🐔', '🍌', '🔥', '🤣', '🤪', '👀', '🥶', '🧂'];
/** The trolling emojis, plus the special ones this player has earned. */
const myEmojis = () => [...SPECIAL_EMOJIS.filter(e => profile.owns(e.id)).map(e => e.symbol), ...EMOJIS];
const CHAT_EMOJIS = [...EMOJIS, ...SPECIAL_EMOJIS.map(e => e.symbol), '👍', '😮', '😎', '🙏', '😱', '🤔', '👏', '💪'];
const BOT_MS = [650, 1500];
const TURN_TIMEOUT_MS = 30000; // every game mode lets a bot make one move after 30 seconds of inactivity
// Ludo: 20 seconds a turn (roll and move), then the computer moves for you (a lifeline gone)
const turnMs = () => (G?.slug === 'ludo' ? 20000 : G?.slug === 'carrom' && APP_CARDS ? 25000 : TURN_TIMEOUT_MS);
/** Ludo: one turn is the roll and the move together, so the 20 seconds run on from one to the other. */
const ludoTurnKey = (v) => (v?.die == null ? (v?.rollId ?? 0) + 1 : (v?.rollId ?? 0));
/** Ludo: every turn has 20 seconds in every game (with the computer too); then the computer plays your best move. */
const timedTurns = () => !!(room || guest) || G?.slug === 'ludo' || (G?.slug === 'carrom' && APP_CARDS && !luckyRun());
/** Carrom's daily Lucky Shot in the app (?lucky=1): three free shots for coins, once a day. */
const luckyRun = () => G?.slug === 'carrom' && APP_CARDS && params.get('lucky') === '1';
const luckyDay = () => new Date().toLocaleDateString('en-CA');   // YYYY-MM-DD, the phone's own day
const luckyMark = () => { try { localStorage.setItem('chitplay.lucky.carrom', luckyDay()); } catch { /* fine */ } };
const luckyUsed = () => { try { return localStorage.getItem('chitplay.lucky.carrom') === luckyDay(); } catch { return false; } };
/** Carrom in the app: every shot has 25 seconds, shown on the player's card (as Carrom Pool does); then the computer takes the shot. */
const PUBLIC_WAIT_MS = 20000;
/** This player's ChitPlay account (the app): ID, country, gender, shared with the people at the table. */
const myAcct = () => {
  if (!window.Capacitor?.isNativePlatform?.()) return null;
  const a = appAccount();
  if (!a) return null;
  let photo = '';
  try {
    const p = localStorage.getItem('chitplay.photo') || '';
    if (p && p.length < 48000) photo = p;
  } catch {}
  return { cpid: a.id, uid: a.uid || '', country: a.country, gender: a.gender, age: a.age || 18, ...(photo ? { photo } : {}) };
};

/** Resolve any player's best available photo (own local photo, P2P payload, local cache, or arena opponent). */
function resolveSeatPhoto(pl, isThisMe) {
  if (isThisMe) return localStorage.getItem('chitplay.photo') || profile.photo || '';
  if (!pl) return '';
  const cp = pl.acct?.cpid || pl.cpid || '';
  const uid = pl.acct?.uid || pl.uid || '';
  let arenaOpp = null;
  try { arenaOpp = JSON.parse(localStorage.getItem('chitplay.arena.opponent') || 'null'); } catch {}
  const direct = pl.photo || pl.acct?.photo || '';
  if (direct) return direct;
  try {
    if (cp) {
      const c = localStorage.getItem(`chitplay.avatar.cache.${cp}`);
      if (c) return c;
      const pc = JSON.parse(localStorage.getItem(`chitplay.profile.cache.${cp}`) || 'null');
      if (pc?.photo) return pc.photo;
    }
    if (uid) {
      const c = localStorage.getItem(`chitplay.avatar.cache.${uid}`);
      if (c) return c;
      const pc = JSON.parse(localStorage.getItem(`chitplay.profile.cache.${uid}`) || 'null');
      if (pc?.photo) return pc.photo;
    }
    if (pl.name) {
      const c = localStorage.getItem(`chitplay.avatar.cache.${pl.name}`);
      if (c) return c;
    }
  } catch {}
  if (arenaOpp?.photo && (!pl.name || arenaOpp.name === pl.name || (cp && arenaOpp.cpid === cp))) {
    return arenaOpp.photo;
  }
  return '';
}

const _hydratedPhotoKeys = new Set();
/** If a real online opponent didn't carry a photo in P2P handshake, hydrate once from Firestore and refresh visible faces. */
function hydrateOpponentPhotos(players) {
  if (!Array.isArray(players) || !players.length) return;
  const me = appAccount();
  players.forEach((p, seat) => {
    if (!p || p.kind === 'bot' || p.isBot) return;
    const acct = p.acct || {};
    const cp = acct.cpid || p.cpid || '';
    const uid = acct.uid || p.uid || '';
    if ((me?.id && cp === me.id) || (me?.uid && uid === me.uid)) return;
    if (String(uid).startsWith('bot_') || String(cp).startsWith('BOT')) return;
    const existing = resolveSeatPhoto(p, false);
    if (existing) {
      p.photo = existing;
      if (p.acct && !p.acct.photo) p.acct.photo = existing;
      return;
    }
    const key = uid || cp;
    if (!key || _hydratedPhotoKeys.has(key)) return;
    _hydratedPhotoKeys.add(key);
    import('../app/firebase.js?v=20261124-0040').then(async fb => {
      const cleanUid = (uid && !/^CP\d{8}$/i.test(String(uid))) ? uid : '';
      const u = cleanUid
        ? await fb.userById?.(cleanUid).catch(() => null)
        : (cp ? await fb.findByCpid?.(cp).catch(() => null) : null);
      if (!u?.photo) return;
      p.photo = u.photo;
      if (p.acct) p.acct.photo = u.photo;
      try {
        if (cp) localStorage.setItem(`chitplay.avatar.cache.${cp}`, u.photo);
        if (u.uid) localStorage.setItem(`chitplay.avatar.cache.${u.uid}`, u.photo);
        if (p.name) localStorage.setItem(`chitplay.avatar.cache.${p.name}`, u.photo);
      } catch {}
      paintStatus();
      document.querySelectorAll(`.cbar__face[data-seat="${seat}"], .strip-avatar[data-seat="${seat}"]`).forEach(el => {
        try { el.innerHTML = faceHtml(portraitSvg(p.look || lookFor(p.name)), u.photo, false); } catch {}
      });
    }).catch(() => {});
  });
}

/** Cache P2P/Arena opponent profile locally for 10 minutes so opening their Chat/Profile skips Firestore reads. */
function cacheMatchPlayersProfiles(players) {
  if (!Array.isArray(players)) return;
  const me = appAccount();
  const now = Date.now();
  for (const p of players) {
    if (!p || p.kind === 'bot' || p.isBot) continue;
    const acct = p.acct;
    if (!acct || (!acct.cpid && !acct.uid)) continue;
    if ((me?.id && acct.cpid === me.id) || (me?.uid && acct.uid === me.uid)) continue;
    if (String(acct.uid || '').startsWith('bot_') || String(acct.cpid || '').startsWith('BOT')) continue;
    try {
      const payload = {
        name: p.name || 'Player',
        photo: acct.photo || '',
        country: acct.country || 'IN',
        gender: acct.gender || 'm',
        age: acct.age || 18,
        uid: acct.uid || '',
        cpid: acct.cpid || '',
        fetchedAt: now,
      };
      if (acct.cpid) {
        localStorage.setItem(`chitplay.profile.cache.${acct.cpid}`, JSON.stringify(payload));
        if (payload.name) localStorage.setItem(`chitplay.name.cache.${acct.cpid}`, payload.name);
        if (payload.photo) localStorage.setItem(`chitplay.avatar.cache.${acct.cpid}`, payload.photo);
      }
      if (acct.uid) {
        localStorage.setItem(`chitplay.profile.cache.${acct.uid}`, JSON.stringify(payload));
        if (payload.name) localStorage.setItem(`chitplay.name.cache.${acct.uid}`, payload.name);
        if (payload.photo) localStorage.setItem(`chitplay.avatar.cache.${acct.uid}`, payload.photo);
      }
    } catch {}
  }
}
const TOUCH_INPUT = typeof navigator !== 'undefined' && ((navigator.maxTouchPoints || 0) > 0
  || (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches));

/* ─── small DOM helpers: everything from the game or the network goes in as text, never HTML ─── */
function h(tag, props = {}, kids = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;   // only our own icons and portraits, never anything a player typed
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of [].concat(kids)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
const btn = (label, onclick, cls = '') => h('button', { type: 'button', class: `btn ${cls}`, onclick: (e) => { audioManager.unlock(); audioManager.play('button'); onclick(e); } }, [label]);
/** A name at this table: letters, marks and numbers ("Player 2"), short enough for a name tag. */
const cleanName = (s) => String(s || '').replace(/[^\p{L}\p{M}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const homeCountry = () => detectCountryInfo().id;
const keepKey = (m) => JSON.stringify(m, Object.keys(m || {}).sort());
const myName = () => cleanName(profile.name) || 'Player';
const myLook = () => profile.look;
const rand = (a, b) => a + Math.random() * (b - a);
const SLIP = { easy: 0.45, normal: 0.12, hard: 0 };
const LEVEL = SLIP[params.get('level')] != null ? params.get('level') : 'normal';
/* the language you play in decides whose names and faces sit at your table; English follows your device */
/* English only throughout ChitPlay as per app policy */
const LANG = 'en';
const userCountry = appAccount()?.country;
const REGION = (userCountry && COUNTRIES[userCountry]) ? userCountry : detectNameRegion();
const EDITION = (userCountry && COUNTRIES[userCountry]) ? COUNTRIES[userCountry] : (COUNTRIES[detectCountryInfo().id] || editionFor('en'));
const say = { ...shellText(LANG), ...(MORE[LANG] || {}) };
const localName = (taken) => pickOpponents(1, taken, REGION, profile.gender)[0];
const localLook = (gender) => {
  const skins = EDITION.theme?.skins || [];
  return randomLook(gender, skins.length ? skins[Math.floor(Math.random() * skins.length)] : undefined);
};

function show(...kids) {
  // a new screen (not the next move of the same game) slides in; repainting the same screen never jumps
  const fresh = kids.find(k => k?.classList?.contains('panel'));
  const before = app.querySelector('.panel h1')?.textContent;
  if (fresh && !fresh.classList.contains('panel--play') && !fresh.classList.contains('panel--tight') && fresh.querySelector('h1')?.textContent !== before) fresh.classList.add('panel--enter');
  app.replaceChildren(...kids.filter(Boolean));
  // while a game is being played: one slim bar on top, a short tray at the bottom, the game in between
  document.body.classList.toggle('in-play', !!fresh && (fresh.classList.contains('panel--play') || fresh.classList.contains('tvpanel')));
  fitBoard();
}
// 2D ⇄ 3D: the board is drawn again (chess swaps its pieces for flat tokens) and the camera re-frames
addEventListener('chitplay:view', () => {
  if (board && shown) { try { board.draw(shown.view, shown.ctx, Logic); } catch { /* the next move redraws it */ } }
  fitBoard();
});
function panelOf() { return app.querySelector('.panel'); }
// while playing there is one button up here: it pauses the game and holds everything else (rules, profile, sound, quit)
const topBar = (game) => {
  const rp = rankProgress();
  return h('header', { class: 'bar' }, [
    h('button', { type: 'button', class: 'back pausebtn', 'aria-label': 'Pause and menu', title: 'Pause and menu (Esc)', onclick: () => openPauseMenu() }, [h('span', { class: 'pausebtn__ico', html: iconSvg('pause') }), h('span', { class: 'pausebtn__word' }, [' Menu'])]),
    h('strong', { class: 'bartitle' }, [game ? `${game.icon} ${game.name}` : 'ChitPlay']),
    h('button', { type: 'button', class: 'back rank-chip', title: `Level ${myLevel()} · ${rp.title} · ${rp.points.toLocaleString('en')} points`, 'aria-label': `Level ${myLevel()}, ${rp.title}, ${rp.points.toLocaleString('en')} points`, onclick: openStatusDetails }, [`${rp.icon} Lv ${myLevel()}`]),
    // the compact record and score line opens a fuller room scoreboard
    h('span', { class: 'barstatus', 'aria-live': 'polite' }, statusKids()),
    // the party, if this phone is in one: in the bar with the other buttons, never over the game
    inParty() ? partyChip() : null,
    // 3D / 2D and the language live in the menu: the bar keeps only what is needed while playing
  ]);
};
let statusNow = '';
let bestNow = '';          // the record to beat, shown at the top of every game
let statusRound = '';
let statusRows = [];
/** The record to beat in this game, in a few words: a best score, a win streak, or a first-game nudge. */
function refreshBest() {
  if (!G) { bestNow = ''; return bestNow; }
  if (G.video) { const b = bestOf(G.slug); bestNow = b ? fill(say.best, { n: b }) : say.firstBest; return bestNow; }
  const rec = recordOf(G.slug);
  if (!rec.played) { bestNow = say.firstGame; return bestNow; }
  const parts = [];
  if (SCORED.has(G.slug) && rec.bestScore) parts.push(fill(say.best, { n: rec.bestScore }));
  else parts.push(fill(say.won, { n: rec.won }));
  if (rec.bestStreak > 1 || rec.streak > 0) parts.push(`${fill(say.inRow, { n: rec.streak })}${rec.bestStreak > rec.streak ? ` ${fill(say.bestOf, { n: rec.bestStreak })}` : ''}`);
  bestNow = parts.join(' ');
  return bestNow;
}
/**
 * Every game in its own colours: the panel, the buttons, the headings and the glow all take the
 * game's accent (Ludo red, Chess walnut, Tunnel Race violet…), worked out so text stays readable:
 * a light accent gets dark writing on its buttons, a dark one gets light.
 */
function applyTheme(game) {
  const meta = game?.slug ? activeGameThemeMeta(game.slug) : {};
  const effectiveAccent = meta.accent || game?.accent || '';
  const hex = /^#?([0-9a-f]{6})$/i.exec(effectiveAccent)?.[1] || 'c94c14';
  if (effectiveAccent) document.body.style.setProperty('--game-accent', effectiveAccent);
  const tvCanvas = document.querySelector('canvas.tvcanvas');
  if (tvCanvas) tvCanvas.style.filter = meta.canvasFilter || '';
  const rgb = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => Math.round(v * (1 - t) + b[i] * t));
  const css = (c) => `rgb(${c.join(', ')})`;
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ink = [18, 10, 6], white = [255, 250, 240];
  const hi = mix(rgb, white, 0.12), deep = mix(rgb, ink, 0.38);
  const v = {
    '--accent': css(rgb),
    '--accent-rgb': rgb.join(', '),
    '--acc-hi': css(hi),
    '--acc-deep': css(deep),
    '--acc-shadow': css(mix(rgb, ink, 0.62)),
    '--acc-light': css(mix(rgb, white, 0.55)),
    // whichever of light or dark writing stands out more on the button (WCAG contrast)
    '--on-accent': ((L) => (1.05 / (L + 0.05) >= (L + 0.05) / (lum([29, 18, 6]) + 0.05) ? '#fffaf0' : '#1d1206'))(lum(mix(hi, deep, 0.5))),
    '--panel-rgb': mix(rgb, [22, 12, 7], 0.86).join(', '),
    '--panel-rgb2': mix(rgb, [14, 8, 5], 0.92).join(', '),
    '--tile': css(mix(rgb, [42, 26, 16], 0.84)),
    '--line': `rgba(${mix(rgb, white, 0.5).join(', ')}, .2)`,
    '--hot': `linear-gradient(180deg, ${css(hi)}, ${css(deep)})`,
  };
  const root = document.documentElement.style;
  Object.entries(v).forEach(([k, val]) => root.setProperty(k, val));
  document.documentElement.dataset.kind = String(game?.kind || '').toLowerCase();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', css(mix(rgb, [14, 8, 5], 0.9)));
}
/** Games where your own points are the thing to beat (in the others, it's wins in a row). */
const SCORED = new Set(['yacht', 'color-clash', 'dots-and-boxes', 'memory-match', 'mancala', 'reversi', 'dominoes']);
const recordOf = (slug) => { try { return { played: 0, won: 0, streak: 0, bestStreak: 0, bestScore: 0, ...JSON.parse(localStorage.getItem(`chitplay.record.${slug}`)) }; } catch { return { played: 0, won: 0, streak: 0, bestStreak: 0, bestScore: 0 }; } };
const watching = () => params.get('mode') === 'watch' || (!!match && !match.players.some(p => p.kind === 'me' || p.kind === 'pass'));
function compactBest() {
  if (!G || watching()) return '';
  if (G.video) return `🏆${bestOf(G.slug) || '—'}`;
  const rec = recordOf(G.slug);
  if (!rec.played) return '🏆—';
  return `🏆${SCORED.has(G.slug) ? rec.bestScore : `${rec.bestStreak || rec.won}W`}`;
}
function compactStatus() {
  const scores = statusRows.map(row => `${row.mine ? say.you : row.name.slice(0, 5)} ${row.score}`).join(' · ');
  return scores || statusRound.replace(/^Round /, 'R').replace(/^Question /, 'Q');
}
const _infUidCache = new Map();
const _cpfBadgeImgUri = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><polygon points="32,3 55,18 55,46 32,61 9,46 9,18" fill="#0ea5e9" stroke="#fde047" stroke-width="4"/><polygon points="32,10 47,21 47,43 32,54 17,43 17,21" fill="#4c1d95"/><text x="32" y="38" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="900" font-size="16">CPF</text></svg>');
const _cpfGemBadgeSvg = (size = 13) => `<img src="${_cpfBadgeImgUri}" alt="CPF" style="width:${size}px;height:${size}px;display:block;">`;
function hasLocalCpfBadge() {
  try {
    if (localStorage.getItem('chitplay.my.cpfBadge') === '1') return true;
    const v = JSON.parse(localStorage.getItem('chitplay.cpf.vault') || '{}');
    if (Number(v.totalInfluenceCpf || 0) >= 100) {
      localStorage.setItem('chitplay.my.cpfBadge', '1');
      return true;
    }
    return false;
  } catch { return false; }
}
function checkPlayerCpfBadge(pl, isThisMe, arenaOpp) {
  if (isThisMe) {
    if (hasLocalCpfBadge()) return true;
    if (_infUidCache.has('__me__')) return _infUidCache.get('__me__');
    _infUidCache.set('__me__', false);
    import('../app/firebase.js?v=20261124-0040').then(async fb => {
      const u = fb.currentUser?.() || await fb.ready?.().catch(() => null);
      if (!u?.uid) return;
      const v = await fb.loadCpfVault?.(u.uid).catch(() => null);
      if (v && Number(v.totalInfluenceCpf || 0) >= 100) {
        try {
          localStorage.setItem('chitplay.cpf.vault', JSON.stringify(v));
          localStorage.setItem('chitplay.my.cpfBadge', '1');
        } catch {}
        _infUidCache.set('__me__', true);
        paintStatus();
      }
    }).catch(() => {});
    return false;
  }
  const uid = pl?.acct?.uid || pl?.uid;
  const cpid = pl?.acct?.cpid || pl?.cpid;
  const cleanCpid = cpid ? String(cpid).toUpperCase() : '';
  const cleanUid = (uid && !/^CP\d{8}$/i.test(String(uid))) ? uid : '';
  const cachedLocally = (cleanCpid && localStorage.getItem(`chitplay.badge.cache.${cleanCpid}`) === '1') || (cleanUid && localStorage.getItem(`chitplay.badge.cache.${cleanUid}`) === '1');
  if (cachedLocally || pl?.isInfluencer || pl?.acct?.isInfluencer || (arenaOpp && (!pl?.name || arenaOpp.name === pl.name) && arenaOpp.isInfluencer)) {
    try {
      if (cleanCpid) localStorage.setItem(`chitplay.badge.cache.${cleanCpid}`, '1');
      if (cleanUid) localStorage.setItem(`chitplay.badge.cache.${cleanUid}`, '1');
    } catch {}
    return true;
  }
  const key = cleanUid || cleanCpid;
  if (key) {
    if (_infUidCache.has(key)) return _infUidCache.get(key);
    _infUidCache.set(key, false);
    import('../app/firebase.js?v=20261124-0040').then(async fb => {
      const u = cleanUid
        ? await fb.userById?.(cleanUid).catch(() => null)
        : await fb.findByCpid?.(cleanCpid).catch(() => null);
      if (u?.isInfluencer) {
        _infUidCache.set(key, true);
        try {
          if (cleanCpid) localStorage.setItem(`chitplay.badge.cache.${cleanCpid}`, '1');
          if (cleanUid) localStorage.setItem(`chitplay.badge.cache.${cleanUid}`, '1');
        } catch {}
        paintStatus();
      }
    }).catch(() => {});
  }
  return false;
}

const inGameVersusHeader = () => {
  const players = match?.players || guestState?.players || [];
  if (players.length !== 2) return null;
  const p0 = players[0];
  const p1 = players[1];
  const isMe0 = typeof isMe === 'function' ? isMe(0) : (p0?.kind === 'me');
  const isMe1 = typeof isMe === 'function' ? isMe(1) : (p1?.kind === 'me');
  let arenaOpp = null;
  try { arenaOpp = JSON.parse(localStorage.getItem('chitplay.arena.opponent') || 'null'); } catch {}
  const photo0 = resolveSeatPhoto(p0, isMe0);
  const photo1 = resolveSeatPhoto(p1, isMe1);
  
  const g0 = p0.gender || p0.acct?.gender || (!isMe0 && arenaOpp?.gender) || (p0.look?.gender === 'f' ? 'f' : 'm');
  const g1 = p1.gender || p1.acct?.gender || (!isMe1 && arenaOpp?.gender) || (p1.look?.gender === 'f' ? 'f' : 'm');

  const face0 = faceHtml(portraitSvg(isMe0 ? profile.look : p0.look || (typeof lookFor === 'function' ? lookFor(p0.name) : null)), photo0, isMe0);
  const face1 = faceHtml(portraitSvg(isMe1 ? profile.look : p1.look || (typeof lookFor === 'function' ? lookFor(p1.name) : null)), photo1, isMe1);

  const inf0 = checkPlayerCpfBadge(p0, isMe0, arenaOpp);
  const inf1 = checkPlayerCpfBadge(p1, isMe1, arenaOpp);
  const infBadge = () => h('span', {
    class: 'ingame-vs-cpf-badge',
    title: 'Shining CPF Badge',
    html: _cpfGemBadgeSvg(12)
  });

  return h('div', { class: 'ingame-vs-bar' }, [
    h('div', { class: 'ingame-vs-avatar-wrap' }, [
      h('span', { html: face0, style: 'width:100%; height:100%; display:block;' }),
      h('span', { class: `ingame-vs-gender-badge ingame-vs-gender-badge--${g0}` }, [g0 === 'f' ? '♀' : '♂']),
      ...(inf0 ? [infBadge()] : []),
    ]),
    h('span', { class: 'ingame-vs-badge' }, ['VS']),
    h('div', { class: 'ingame-vs-avatar-wrap' }, [
      h('span', { html: face1, style: 'width:100%; height:100%; display:block;' }),
      h('span', { class: `ingame-vs-gender-badge ingame-vs-gender-badge--${g1}` }, [g1 === 'f' ? '♀' : '♂']),
      ...(inf1 ? [infBadge()] : []),
    ])
  ]);
};
const statusKids = () => {
  const vsEl = inGameVersusHeader();
  const best = compactBest();
  const scores = compactStatus();
  const bestEl = best ? h('b', { class: 'barbest', title: bestNow }, [best]) : null;
  const scoreEl = scores ? h('span', { class: 'barstatus__summary' }, [scores]) : null;
  return [
    ...(vsEl ? [vsEl] : []),
    // a TV game: your score now, then your best beside it
    ...(G?.video ? [scoreEl, bestEl] : [bestEl, scoreEl]),
    h('button', { type: 'button', class: 'barstatus__more', title: say.more, 'aria-label': say.more, onclick: openStatusDetails }, [say.more]),
  ];
};
function paintStatus() {
  document.querySelectorAll('.barstatus').forEach((el) => {
    el.replaceChildren(...statusKids().filter(Boolean));
    el.title = [bestNow, statusNow].filter(Boolean).join(' · ');
  });
}
/** A TV game's score, live: the chip at the top shows it beside your best (racing, flying, every scored run). */
let liveScoreNow = null;
function liveScore(score) {
  if (!Number.isFinite(score) || score === liveScoreNow) return;
  liveScoreNow = score;
  statusRows = [{ name: say.you, score: String(score), active: true, mine: true }];
  paintStatus();
}
/** A TV game's score going past your best, live: the chip at the top says so. */
function liveBest(score) {
  const was = bestOf(G?.slug);
  if (score > was && was > 0) { bestNow = fill(say.newBest, { n: score }); paintStatus(); }
}
/** Round 3/15 · You 120 · Riya 90: from the game's view and the players' strip. */
function setStatus(view, strip) {
  statusRound = '';
  if (view && Logic?.rounds && Number.isInteger(view.round) && (G.slug !== 'ludo' || (view.style === 'score' && !view.limitMs))) statusRound = `Round ${Math.min(view.round, Logic.rounds)}/${Logic.rounds}`;
  else if (view && Number.isInteger(view.at) && Number.isInteger(view.total)) statusRound = `Question ${Math.min(view.at + 1, view.total)}/${view.total}`;
  statusRows = (strip || []).map((x, i) => ({
    name: String(x.name || '').trim(),
    score: String(x.text ?? ''),
    active: !!x.on,
    mine: i === shown?.ctx?.me && !shown?.ctx?.pass,
  }));
  // no strip of players: the points from the game itself (penalty points where lower is better)
  const pts = view && [view.scores, view.pts, view.points, view.pen].find(a => Array.isArray(a) && a.every(Number.isFinite));
  if (!statusRows.length && pts && shown?.ctx?.names) {
    const me = shown.ctx.me;
    statusRows = pts.map((v, i) => ({
      name: i === me ? say.you : String(shown.ctx.names[i] || '').trim(),
      score: `${Math.round(v * 10) / 10}${view.pen === pts ? ' (penalty)' : ''}`,
      active: false,
      mine: i === me && !shown.ctx.pass,
    }));
  }
  const scores = statusRows.map(row => `${row.name.slice(0, 10)} ${row.score}`).join(' · ');
  statusNow = [statusRound, scores].filter(Boolean).join(' · ');
  paintStatus();
}
function openStatusDetails() {
  if (!G || document.querySelector('.score-sheet')) return;
  const rp = rankProgress();
  const room = roomLevel();
  let sheet;
  const close = () => {
    sheet.remove();
    removeEventListener('keydown', onKey, true);
  };
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  const rows = statusRows.map(row => h('li', { class: row.active ? 'score-sheet__active' : '' }, [
    h('span', {}, [row.name]),
    h('strong', {}, [row.score]),
  ]));
  sheet = h('div', { class: 'sheet score-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${G.name} scores`, onclick: e => { if (e.target === sheet) close(); } }, [
    h('div', { class: 'sheet__box' }, [
      h('div', { class: 'score-sheet__head' }, [
        h('h1', {}, [`${G.icon} ${G.name}`]),
        h('button', { type: 'button', class: 'score-sheet__close', 'aria-label': say.close, onclick: close }, ['×']),
      ]),
      statusRound ? h('p', { class: 'lead' }, [statusRound]) : null,
      rows.length ? h('ol', { class: 'score-sheet__rows' }, rows) : null,
      !watching() ? h('section', { class: 'score-sheet__rank' }, [
        h('strong', {}, [`${rp.icon} Lv ${rp.index + 1} · ${rp.title}`]),
        h('div', { class: 'rankbar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(rp.share * 100)) }, [h('i', { style: `width:${Math.round(rp.share * 100)}%` })]),
        h('p', {}, [rp.next ? `${rp.next.at - rp.points} points to ${rp.next.title}` : 'Top rank']),
        h('small', {}, [`Rank-up: +${COINS.rankUp} coins; some ranks unlock hats.`]),
        h('strong', { class: 'score-sheet__room' }, [`🏠 Room Lv ${room.level} · ${room.title}`]),
        h('div', { class: 'rankbar', role: 'progressbar', 'aria-label': 'Room level progress', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(room.share * 100)) }, [h('i', { style: `width:${Math.round(room.share * 100)}%` })]),
        h('p', {}, [room.next ? `${room.next.at - room.points} room points to ${room.next.title}` : 'All room levels reached.']),
        h('small', { class: 'score-sheet__room' }, ['Bigger room at Lv 3 + 800 coins · Gaming hall at Lv 5 + 10 wins + 2500 coins.']),
      ]) : null,
      bestNow ? h('p', { class: 'score-sheet__best' }, [bestNow]) : null,
    ]),
  ]);
  document.body.append(sheet);
  addEventListener('keydown', onKey, true);
  sheet.querySelector('.score-sheet__close').focus({ preventScroll: true });
}
/** Change the language in the middle of a game: the page reloads and the game carries on where it was. */
function openLanguages() {
  document.querySelector('.sheet')?.remove();
  const close = () => sheet.remove();
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Language', onclick: (e) => { if (e.target === sheet) close(); } }, [
    h('div', { class: 'sheet__box' }, [
      h('h1', {}, ['🌐 Language']),
      h('div', { class: 'langlist' }, LANGUAGES.map(l => h('button', { type: 'button', class: `btn${l.id === LANG ? ' primary' : ''}`, onclick: () => {
        if (l.id === LANG) { close(); return; }
        if ((room || guest) && !window.confirm('Changing the language reloads the page and leaves this room. Continue?')) return;
        settingsStore.set('chatLang', l.id);
        try { const u = new URL(location.href); u.searchParams.delete('lang'); history.replaceState(null, '', u); } catch {}
        location.reload();
      } }, [l.label]))),
      btn(say.close, close),
    ]),
  ]);
  document.body.append(sheet);
}

/* ─── the pause menu ─── */
// alone (with or without computer players) the game really stops; with people online or nearby it can't, and says so
const playingWithPeople = () => !!(room || guest || match?.opts?.public || window.__tvOnline);
let partyAutoStart = 0;   // a party table starts by itself once everyone is in
let paused = false;
function setPaused(on) {
  if (paused === on) return;
  if (on && match) Logic.active(match.s).forEach(chargeClock);
  paused = on;
  if (match?.turnEnd) {
    if (on) { match.turnEnd.left = match.turnEnd.at - Date.now(); setTurnLight(null); }
    else if (match.turnEnd.left != null) { match.turnEnd.at = Date.now() + match.turnEnd.left; match.turnEnd.left = null; }
  }
  if (match?.s?.deadline) {
    if (on) match.pausedAt = Date.now();
    else if (match.pausedAt) { match.s.deadline += Date.now() - match.pausedAt; match.pausedAt = 0; }
  }
  audioManager.musicPause(on);
  if (match) {
    if (on) clearMatchTimers();
    else if (!Logic.result(match.s)) scheduleActive(Logic.active(match.s));
  }
  dispatchEvent(new CustomEvent('chitplay:pause', { detail: { on } }));
}
/**
 * The game menu, in the order people reach for things: who you are, Resume (alone, opening the menu
 * already holds the game), Restart, How to play, Sound and Voices, Your profile, and Quit last.
 */
function openPauseMenu() {
  if (document.querySelector('.pausemenu')) return;
  audioManager.unlock();
  audioManager.play('select');
  const solo = !playingWithPeople();
  if (solo) setPaused(true);
  const sheet = h('div', { class: 'sheet pausemenu', role: 'dialog', 'aria-modal': 'true', 'aria-label': say.menu || 'Game Menu' });
  const refreshLiveVisuals = () => {
    applyTheme(G);
    if (!G?.video) {
      if (match) {
        try {
          board?.dispose?.();
          board = createBoard(G.slug, world, { seatOf });
          if (board && shown) board.draw(shown.view, shown.ctx, Logic);
          fitBoard();
          if (G.slug === 'carrom') {
            const knob = document.querySelector('.crail__knob');
            if (knob) knob.dataset.striker = selectedGameCosmetic('carrom', 'striker')?.style || 'classic';
          }
        } catch (e) { console.warn('[game cosmetics] live board refresh failed', e); }
      } else {
        board?.dispose?.();
        previewBoard();
      }
    }
  };
  let activePreview = null; // { slot, item }
  const clearPreview = () => {
    if (!activePreview && !G?.slug) return;
    activePreview = null;
    if (G?.slug) clearPreviewCosmetics(G.slug);
    refreshLiveVisuals();
  };
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  const close = () => { clearPreview(); audioManager.play('button'); sheet.remove(); removeEventListener('keydown', onKey, true); if (solo) setPaused(false); };
  const leave = () => { clearPreview(); sheet.remove(); removeEventListener('keydown', onKey, true); };
  // Tap darkened backdrop outside the sheet to cleanly close/resume
  sheet.addEventListener('click', (e) => { if (e.target === sheet) close(); });

  const tile = ({ label, sub = '', emoji = '', icon = null, accent = '#ffd27a', swatch = null, cls = '', onclick }) => h('button', {
    type: 'button',
    class: `game__choice game__choice--row pm-tile ${cls}`,
    style: `--tile-col:${accent};`,
    onclick: () => { audioManager.unlock(); audioManager.play('button'); onclick(); },
  }, [
    h('span', { class: 'game__choice-ico pm-tile__ico', ...(icon ? { html: iconSvg(icon) } : {}) }, icon ? [] : [emoji]),
    h('span', { class: 'pm-tile__body' }, [
      h('strong', {}, [label]),
      sub ? h('small', {}, [sub]) : null,
    ]),
    swatch ? h('span', {
      class: 'pm-swatch',
      'aria-hidden': 'true',
      style: `background:linear-gradient(135deg, ${swatch[0]} 0%, ${swatch[0]} 50%, ${swatch[1] || swatch[0]} 50%, ${swatch[1] || swatch[0]} 100%);`,
    }) : null,
  ]);

  const toggleCard = ({ label, on, emojiOn, emojiOff, accent, onclick }) => h('button', {
    type: 'button',
    class: `pm-audio-card${on ? ' is-on' : ''}`,
    style: `--sw-col:${accent};`,
    role: 'switch',
    'aria-checked': String(!!on),
    onclick: () => { audioManager.unlock(); onclick(); audioManager.play('select'); },
  }, [
    h('span', { class: 'pm-audio-card__ico', 'aria-hidden': 'true' }, [on ? emojiOn : emojiOff]),
    h('span', { class: 'pm-audio-card__info' }, [
      h('strong', {}, [label]),
      h('small', {}, [on ? 'Active' : 'Muted']),
    ]),
    h('span', { class: `pm-switch${on ? ' is-on' : ''}`, 'aria-hidden': 'true' }, [h('i', {})]),
  ]);

  const card = () => {
    const rp = rankProgress();
    const myPhoto = localStorage.getItem('chitplay.photo') || '';
    const pct = Math.max(4, Math.min(100, Math.round((rp.share || 0) * 100)));
    return h('div', { class: 'game__card pm-profile' }, [
      h('span', { class: 'pm-profile__av-wrap' }, [
        h('span', { class: 'game__avatar pm-profile__av', html: faceHtml(portraitSvg(profile.look), myPhoto, true) }),
        h('span', { class: 'pm-profile__lv' }, [`Lv ${myLevel()}`]),
      ]),
      h('div', { class: 'game__card-text pm-profile__info' }, [
        h('strong', {}, [myName()]),
        h('span', { class: 'pm-profile__rank' }, [`${rp.icon} ${rp.title}`]),
        h('div', { class: 'pm-profile__xp' }, [h('i', { style: `width:${pct}%;` })]),
      ]),
      h('div', { class: 'pm-profile__coins', title: 'CP Coins' }, [
        h('span', { class: 'pm-profile__coin-dot' }, ['CP']),
        h('strong', {}, [Number(profile.coins || 0).toLocaleString('en')]),
      ]),
    ]);
  };

  const soundOn = () => audioManager.enabled !== false;
  const paint = (kids) => {
    sheet.replaceChildren(h('div', { class: 'game__panel pm-panel' }, [
      h('div', { class: 'pm-handle', 'aria-hidden': 'true' }),
      ...kids.filter(Boolean),
    ]));
    sheet.querySelector('.game__choice--primary, .game__choice--row')?.focus({ preventScroll: true });
  };
  const styleSlots = gameStyleSlots(G?.slug);
  const renderStyles = () => {
    sheet.classList.add('pausemenu--styles');
    const previewBanner = activePreview ? h('div', { class: 'pm-preview-bar' }, [
      h('div', { class: 'pm-preview-bar__info' }, [
        h('span', { class: 'pm-preview-bar__tag' }, ['👁️ LIVE PREVIEW']),
        h('strong', {}, [`${activePreview.item.icon || '🎨'} ${activePreview.item.name}`]),
      ]),
      h('button', {
        type: 'button',
        class: 'pm-preview-bar__buy',
        onclick: () => confirmBuyPreview(activePreview.slot, activePreview.item),
      }, [`🪙 Buy · ${activePreview.item.price} CP`]),
      h('button', {
        type: 'button',
        class: 'pm-preview-bar__x',
        'aria-label': 'Cancel preview',
        onclick: () => { audioManager.play('button'); clearPreview(); renderStyles(); },
      }, ['✕']),
    ]) : null;

    const kids = [
      h('div', { class: 'pm-head' }, [
        h('button', { type: 'button', class: 'pm-back-chip', onclick: () => { audioManager.play('button'); clearPreview(); menu(); } }, ['← Back']),
        h('div', { class: 'pm-head__titles' }, [
          h('h2', { class: 'game__title' }, [`🎨 ${say.styles || 'Styles'}`]),
          h('span', { class: 'pm-status is-paused' }, [`🪙 ${Number(profile.coins || 0).toLocaleString('en')} CP`]),
        ]),
        h('button', { type: 'button', class: 'pm-close', 'aria-label': 'Close menu', onclick: close }, ['✕']),
      ]),
      previewBanner || h('p', { class: 'game__sub' }, ['Tap any theme or skin to preview live above!']),
    ];
    styleSlots.forEach((slot) => {
      const equipped = equippedGameCosmetic(G.slug, slot.id);
      const previewed = previewedGameCosmetic(G.slug, slot.id);
      kids.push(h('div', { class: 'pm-sec-lbl' }, [slot.label]));
      const slotTiles = [
        tile({
          label: slot.defaultName,
          sub: (!equipped && !previewed) ? '✓ Equipped' : 'Tap to equip',
          emoji: '✨',
          accent: (!equipped && !previewed) ? '#22c55e' : '#94a3b8',
          swatch: slot.defaultSwatch || ['#e2e8f0', '#475569'],
          cls: (!equipped && !previewed) ? 'pm-tile--active' : '',
          onclick: () => chooseStyle(slot, null),
        }),
        ...gameCosmeticsFor(G.slug, slot.id).map((item) => {
          const owned = gameCosmeticOwned(item.id);
          const isPrev = previewed?.id === item.id;
          const active = !isPrev && equipped?.id === item.id;
          return tile({
            label: item.name,
            sub: isPrev ? '👁️ Previewing' : active ? '✓ Equipped' : owned ? 'Owned · Tap' : `🪙 ${item.price} CP`,
            emoji: item.icon || '🎨',
            accent: isPrev ? '#38bdf8' : active ? '#22c55e' : owned ? '#38bdf8' : '#f59e0b',
            swatch: item.swatch || null,
            cls: isPrev ? 'pm-tile--preview' : active ? 'pm-tile--active' : '',
            onclick: () => chooseStyle(slot, item),
          });
        }),
      ];
      kids.push(h('div', { class: 'pm-actions' }, slotTiles));
    });
    paint(kids);
  };
  const confirmBuyPreview = async (slot, item) => {
    try {
      const yes = await confirmSpend({ what: item.name, price: item.price, coins: profile.coins, icon: item.icon });
      if (!yes) return;
      if (!buyGameCosmetic(item.id)) {
        await notice({ icon: '⚠️', tone: 'warn', title: 'Could not unlock style', body: 'Coins were not spent. Please try again.' });
        return;
      }
      activePreview = null;
      clearPreviewCosmetics(G.slug);
      refreshLiveVisuals();
      audioManager.play('confirm');
      renderStyles();
    } catch (error) {
      console.error('[game cosmetics] purchase failed', error);
      await notice({ icon: '⚠️', tone: 'warn', title: 'Style could not be saved', body: 'Check your device storage and try again.' });
    }
  };
  const chooseStyle = async (slot, item) => {
    try {
      // Unowned style: immediately show LIVE 3D PREVIEW above the drawer (tap Buy button or tap again to purchase!)
      if (item && !gameCosmeticOwned(item.id)) {
        if (activePreview?.item?.id === item.id) {
          await confirmBuyPreview(slot, item);
          return;
        }
        activePreview = { slot, item };
        setPreviewCosmetic(G.slug, slot.id, item);
        refreshLiveVisuals();
        audioManager.play('select');
        renderStyles();
        return;
      }
      // Owned or Default: equip immediately and apply live!
      activePreview = null;
      clearPreviewCosmetics(G.slug);
      if (!equipGameCosmetic(G.slug, slot.id, item?.id ?? null)) {
        await notice({ icon: '⚠️', tone: 'warn', title: 'Could not equip style', body: 'This style is not available for this game.' });
        return;
      }
      refreshLiveVisuals();
      audioManager.play('confirm');
      renderStyles();
    } catch (error) {
      console.error('[game cosmetics] equip failed', error);
      await notice({ icon: '⚠️', tone: 'warn', title: 'Style could not be saved', body: 'Check your device storage and try again.' });
    }
  };
  const menu = () => {
    sheet.classList.remove('pausemenu--styles');
    const actionItems = [
      // Chess resign / draw
      G?.slug === 'chess' && APP_CARDS && match && !guest && !Logic?.result?.(match.s) && match.s.san?.length ? tile({
        label: 'Resign', sub: 'Forfeit match', emoji: '🏳️', accent: '#f43f5e',
        onclick: async () => {
          leave();
          const yes = await ask({ icon: '🏳️', title: 'Resign this game?', body: 'The other player wins. You can look at your game review afterwards.', ok: 'Resign', cancel: 'Keep playing' });
          if (solo) setPaused(false);
          const me = match.players.findIndex(p => isHere(p));
          if (!yes || me < 0 || Logic.result(match.s)) return;
          match.s.end = { winner: 1 - me, why: `${me ? 'Black' : 'White'} resigned.` };
          pump([]);
        },
      }) : null,
      G?.slug === 'chess' && APP_CARDS && match && !room && !guest && !Logic?.result?.(match.s) && LogicMod?.acceptsDraw ? tile({
        label: 'Offer Draw', sub: 'Ask opponent', emoji: '🤝', accent: '#38bdf8',
        onclick: async () => {
          leave();
          const me = match.players.findIndex(p => isHere(p)), bot = 1 - me;
          const name = match.players[bot]?.name || 'The computer';
          if (me < 0 || match.players[bot]?.kind !== 'bot') { if (solo) setPaused(false); return; }
          const early = (match.s.san?.length || 0) < 20;
          const yes = !early && LogicMod.acceptsDraw(match.s, bot);
          await notice(yes
            ? { icon: '🤝', title: `${name} accepts`, body: 'The game is a draw.' }
            : { icon: '🙅', title: `${name} says no`, body: early ? 'Too early for a draw: play at least ten moves first.' : `${name} thinks the position is better for them. Play on!` });
          if (solo) setPaused(false);
          if (!yes || Logic.result(match.s)) return;
          match.s.end = { winner: -1, why: 'Draw agreed.' };
          pump([]);
        },
      }) : null,
      solo && match ? tile({
        label: say.restart || 'Restart', sub: 'Fresh round', icon: 'restart', accent: '#f59e0b',
        onclick: async () => {
          const ok = await showChitPlayConfirm({
            title: 'Restart Match?',
            text: 'Restart this match from the beginning?',
            icon: '↺',
            confirmText: 'Restart',
            cancelText: 'Cancel'
          });
          if (!ok) return;
          leaveAll(); clearSaved(G.slug); location.reload();
        },
      }) : null,
      G ? tile({
        label: say.howTo || 'How to Play', sub: 'Rules & tips', icon: 'book', accent: '#38bdf8',
        onclick: async () => { leave(); await openRules(G); if (solo) setPaused(false); },
      }) : null,
      G && canChooseView ? tile({
        label: is2d() ? '2D View' : '3D View', sub: is2d() ? 'Switch to 3D' : 'Switch to 2D',
        emoji: is2d() ? '🗺️' : '🧊', accent: '#6366f1',
        onclick: () => { setView(is2d() ? '3d' : '2d'); menu(); },
      }) : null,
      styleSlots.length ? tile({
        label: say.styles || 'Styles', sub: 'Themes & skins', emoji: '🎨', accent: '#ec4899',
        onclick: renderStyles,
      }) : null,
    ].filter(Boolean);

    paint([
      // Premium Header: Game Emblem + Title + Status Badge + Close X
      h('div', { class: 'pm-head' }, [
        gameIconSvg(G?.slug, 28) ? h('span', { class: 'pm-game-ico', 'aria-hidden': 'true', html: gameIconSvg(G?.slug, 28) }) : h('span', { class: 'pm-game-ico', 'aria-hidden': 'true' }, [G?.icon || '🎮']),
        h('div', { class: 'pm-head__titles' }, [
          h('h2', { class: 'game__title' }, [G?.name || say.menu || 'Menu']),
          h('span', { class: `pm-status ${solo ? 'is-paused' : 'is-live'}` }, [solo ? '⏸ PAUSED' : '● LIVE MATCH']),
        ]),
        h('button', { type: 'button', class: 'pm-close', 'aria-label': 'Resume game', title: 'Close (Esc)', onclick: close }, ['✕']),
      ]),
      card(),
      // Hero Primary Resume Button
      h('button', {
        type: 'button',
        class: 'game__choice game__choice--row game__choice--primary pm-resume',
        onclick: close,
      }, [
        h('span', { class: 'game__choice-ico pm-resume__ico', html: iconSvg('play') }),
        h('strong', {}, [solo ? (say.resume || 'Resume Game') : (say.backToGame || 'Back to Game')]),
      ]),
      // Audio Controls Section with Live Toggle Switches
      h('div', { class: 'pm-sec-lbl' }, ['AUDIO']),
      h('div', { class: 'pm-audio-grid' }, [
        toggleCard({
          label: 'Sound',
          on: soundOn(),
          emojiOn: '🔊',
          emojiOff: '🔇',
          accent: '#22c55e',
          onclick: () => { const next = !soundOn(); audioManager.setEnabled(next); settingsStore.set('soundEnabled', next); menu(); },
        }),
        toggleCard({
          label: 'Music',
          on: !!audioManager.musicOn,
          emojiOn: '🎵',
          emojiOff: '🔇',
          accent: '#38bdf8',
          onclick: () => { audioManager.setMusic(!audioManager.musicOn); if (solo && paused) audioManager.musicPause(true); menu(); },
        }),
      ]),
      // Quick Actions 2-Column Grid
      actionItems.length ? h('div', { class: 'pm-sec-lbl' }, ['GAME OPTIONS']) : null,
      actionItems.length ? h('div', { class: 'pm-actions' }, actionItems) : null,
      // Curated More Games Strip
      h('div', { class: 'pm-more-wrap' }, [
        gameStrip({ current: G?.slug || null, root: '../', title: say.moreGames || 'More games', leave: (targetHref) => {
          if (match && !Logic?.result?.(match.s)) {
            showChitPlayConfirm({
              title: 'Switch Game?',
              text: 'Leave this game and open another? Current match will end.',
              icon: '🎮',
              confirmText: 'Switch Game',
              cancelText: 'Keep Playing'
            }).then(ok => { if (ok) { leaveAll(); location.href = targetHref; } });
            return false;
          }
          leaveAll(); return true;
        } }),
      ]),
      // Destructive Quit Button at Bottom
      h('button', {
        type: 'button',
        class: 'game__choice game__choice--row game__choice--danger pm-quit',
        onclick: async () => {
          audioManager.unlock(); audioManager.play('button');
          if (match && !Logic?.result?.(match.s)) {
            const ok = await showChitPlayConfirm({
              title: 'Quit Game?',
              text: 'Are you sure you want to quit this game?',
              icon: '🚪',
              confirmText: 'Quit Game',
              cancelText: 'Keep Playing',
              danger: true
            });
            if (!ok) return;
          }
          leaveAll(); location.href = '../';
        },
      }, [
        h('span', { class: 'game__choice-ico', html: iconSvg('exit') }),
        h('strong', {}, [say.quit || 'Quit to Home']),
      ]),
    ]);
  };
  menu();
  addEventListener('keydown', onKey, true);
  document.body.append(sheet);
}
// Esc opens it on a computer
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('.sheet')) { e.preventDefault(); openPauseMenu(); } });
function message(title, lead, ...buttons) {
  show(topBar(G), h('section', { class: 'panel' }, [h('h1', {}, [title]), lead ? h('p', { class: 'lead' }, [lead]) : null, ...buttons]));
}

/* ─── how to play, on a sheet over the game ─── */
async function openRules(game) {
  // just this game's sheet (src/arcade/howto/, made by tools/make-howto.mjs): in the player's language
  // where it has been written, anything missing in English
  let r = null;
  try { const sheet = (await import(`./howto/${game.slug}.js${V}`)).default; r = { ...sheet.en, ...(RULES_IN.includes(LANG) ? sheet[LANG] : null) }; } catch {}
  if (!r?.steps) return;
  // the app: a TV game is played by touch only, so a step about sticks, keys or gamepads says how the
  // phone plays it instead (the game's own hint, without the keyboard part)
  if (APP_CARDS && game.video) {
    let hint = '';
    try { hint = String((await import(`./video/${game.slug}.js${V}`)).default.hint || ''); } catch { /* no hint */ }
    hint = hint.replace(/[,;]?\s*(or\s+)?(use\s+)?(the\s+)?(arrow keys|keyboard|space ?bar|keys)\b.*$/i, '').trim();
    const CONTROLS = /\b(stick|joystick|arrow keys|gamepad|keyboard|WASD|A and D|W and S|space ?bar|press (Space|Enter))\b/i;
    if (hint) r = { ...r, steps: r.steps.map(s => (CONTROLS.test(s) ? `On your phone: ${hint.charAt(0).toLowerCase()}${hint.slice(1)}.` : s)) };
  }
  // the app moves a Ludo token by itself when only one can go (games/ludo.js appAuto); the sheet says so
  if (APP_CARDS && game.slug === 'ludo') r = { ...r, steps: r.steps.map(s => s.replace(/Even when only one token can move, you tap it yourself;/, 'When only one token can move, it moves by itself;')) };
  const words = { ...RULE_WORDS.en, ...(RULE_WORDS[LANG] || {}) };
  document.querySelector('.sheet')?.remove();
  await new Promise((done) => {
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${game.name}: how to play` }, [
      h('div', { class: 'sheet__box' }, [
        h('h1', {}, [`${game.icon} ${say.howTo}: ${game.name}`]),
        h('ol', { class: 'steps' }, r.steps.map(s => h('li', {}, [s]))),
        h('h2', {}, [words.whoWins]), h('p', {}, [r.win]),
        r.levels ? h('h2', {}, [words.levels]) : null,
        r.levels ? h('ol', {}, r.levels.map(([k, d]) => h('li', {}, [h('strong', {}, [`${k}:`]), ` ${d}`]))) : null,
        r.house ? h('h2', {}, [words.house]) : null,
        r.house ? h('ul', {}, r.house.map(([k, d]) => h('li', {}, [h('strong', {}, [k]), ` ${d}`]))) : null,
        h('h2', {}, [words.scoring]), h('p', {}, [r.scoring]),
        h('div', { class: 'sheet__go' }, [btn(say.gotIt, () => { sheet.remove(); done(); }, 'primary')]),
      ]),
    ]);
    document.body.append(sheet);
    sheet.querySelector('button').focus({ preventScroll: true });
  });
}
/** The first time you open a game, it tells you how to play before anything starts. */
function howToFirstTime(game) {
  const key = `chitplay.howto.${game.slug}`;
  try {
    if (localStorage.getItem(key)) return Promise.resolve();
    localStorage.setItem(key, '1');
  } catch { return Promise.resolve(); }
  return openRules(game);
}

// World-class PC keyboard shortcuts for Board/Dice/Card games: Space/Enter = Primary Action / Roll, 1-4 = Quick Choice
addEventListener('keydown', (e) => {
  if (document.body.classList.contains('app-full')) return; // TV/Arcade games manage their own WASD/Space controls
  if (document.querySelector('.sheet, .pausemenu, .cp-confirm-backdrop')) return;
  if (e.target && e.target.closest && e.target.closest('input, textarea, select')) return;
  if (e.code === 'Space' || e.key === 'Enter') {
    const primary = document.querySelector('.panel--play .btn.primary:not([disabled]), .panel--play .footer-dice:not([disabled])');
    const single = !primary && document.querySelectorAll('.panel--play .grid .btn:not([disabled])').length === 1
      ? document.querySelector('.panel--play .grid .btn:not([disabled])')
      : null;
    const target = primary || single;
    if (target) { e.preventDefault(); target.click(); }
  } else if (/^[1-4]$/.test(e.key)) {
    const btns = document.querySelectorAll('.panel--play .grid .btn:not([disabled])');
    const idx = Number(e.key) - 1;
    if (btns[idx]) { e.preventDefault(); btns[idx].click(); }
  }
});

/* ─── the room ─── */
let world = null;
let board = null;
let G = null;              // this game's catalog entry
let Logic = null;          // this game's rules
let LogicMod = null;       // the rules' whole module (Chess: gradeMove and accuracyOf for the review)
let seats4 = [];           // which player sits at each of the 4 places in the room
const seatOf = (i) => seats4.indexOf(i);

function fitBoard() {
  if (!world?.story || !board) return;
  const isLudo = G?.slug === 'ludo';
  const isChess = G?.slug === 'chess';
  const isDots = G?.slug === 'dots-and-boxes';
  const isTicTacToe = G?.slug === 'tic-tac-toe';
  const isCarrom = G?.slug === 'carrom';
  const isColorClash = G?.slug === 'color-clash';
  document.body.classList.toggle('game-ludo', isLudo);
  document.body.classList.toggle('game-chess', isChess);
  document.body.classList.toggle('game-color-clash', isColorClash);
  world.story.boardMode(true, {
    span: board.span,
    panel: panelOf(),
    half: board.half,
    fixedPanel: isLudo || isChess || isDots || isTicTacToe || isCarrom || isColorClash,
    tilt: isDots || isTicTacToe || isColorClash ? 0.04 : isCarrom ? 0.08 : isChess ? 0.44 : null,
    fixedBottom: isColorClash ? 258 : isChess ? 154 : 148,
  });
}
function lookFor(name) {
  let n = 0;
  for (const ch of String(name).toLowerCase()) n = (n * 31 + ch.codePointAt(0)) >>> 0;
  const adults = PRESETS.filter(p => p.age !== 'child');
  return lookOf(adults[n % adults.length].id);
}
/**
 * Where everyone sits round the table. The room has four places: 0 back-left, 1 back-right, 2 front-right,
 * 3 front-left (the camera looks in from the front). The first player (you, usually) sits at the front,
 * and the others face you across the table, the way people really sit for a game:
 *  - two players sit opposite each other, corner to corner, so in Chess, Checkers, Carrom and Mancala
 *    each sits on the side of their own pieces (the first player's side of every board is the front);
 *  - three: you at the front, the other two across from you;
 *  - four: round the table in turn order.
 * A game can ask for something else (Ludo puts each player by their own coloured corner).
 */
let seatsFlipped = false;
let ludoTurnNow = 0;   // how many quarter turns the Ludo board makes on this phone
const PLACES = { 1: [-1, -1, 0, -1], 2: [1, -1, 0, -1], 3: [1, 2, 0, -1], 4: [2, 3, 0, 1] };
/** Sit the players down: all of them at four or fewer, otherwise the current player and the next three. */
function sitDown(players, current = 0) {
  const n = players.length;
  seats4 = Logic?.places?.(n) || (n <= 4 ? PLACES[n].slice() : [0, 1, 2, 3].map(k => (current + k) % n));
  // Ludo seen from a friend's phone: the board turns to put their corner bottom left, so the people
  // round the table move with it (each still sits by their own corner)
  if (G?.slug === 'ludo' && ludoTurnNow) seats4 = [0, 1, 2, 3].map(place => [...Array(n).keys()].find(seat => (ludoQuarterOf({ n }, seat) - ludoTurnNow + 4) % 4 === place) ?? -1);
  // a board that turns round for the second player (Chess): on their phone they sit at the front too
  seatsFlipped = !!(board?.def?.faces && n === 2 && shown?.ctx?.me === 1);
  if (seatsFlipped) seats4 = [0, -1, 1, -1];
  if (!world?.story) return;
  world.story.begin(seats4.map((p, k) => (p < 0
    ? { name: '', look: lookOf(PRESETS[(k * 7) % PRESETS.length].id), color: COLORS[k], isHuman: false, label: '', hidden: true }
    : { name: players[p].name, look: players[p].look || lookFor(players[p].name), color: COLORS[k], isHuman: false, label: players[p].name })));
  world.story.hideCast?.();
  fitBoard();
}
let _infAnnounced = false;
function announceInfluencerJoin(players = []) {
  if (_infAnnounced) return;
  let arenaOpp = null;
  try { arenaOpp = JSON.parse(localStorage.getItem('chitplay.arena.opponent') || 'null'); } catch {}
  const showToast = (name) => {
    if (_infAnnounced) return;
    _infAnnounced = true;
    const t = h('div', { class: 'cp-inf-join-toast' }, [
      h('span', {
        style: 'display:inline-grid; place-items:center; width:20px; height:20px; border-radius:50%; background:linear-gradient(135deg,#0ea5e9,#7c3aed); border:1.5px solid #fde047; flex:none;',
        html: _cpfGemBadgeSvg(13)
      }),
      `CPF Badge Influencer Joined! ${name || 'Creator'}`,
    ]);
    document.body.append(t);
    setTimeout(() => t.remove(), 4500);
  };
  const directInf = players.find(p => p?.isInfluencer || p?.acct?.isInfluencer);
  if (directInf) { showToast(directInf.name); return; }
  if (arenaOpp?.isInfluencer) { showToast(arenaOpp.name); return; }
  const remoteKeys = players
    .filter(p => p?.kind !== 'me')
    .map(p => ({ uid: p?.uid || p?.acct?.uid, cpid: p?.cpid || p?.acct?.cpid, name: p?.name }))
    .filter(x => (x.uid && !/^CP\d{8}$/i.test(String(x.uid))) || x.cpid);
  if (remoteKeys.length) {
    import('../app/firebase.js?v=20261124-0040').then(async fb => {
      for (const rk of remoteKeys) {
        const u = (rk.uid && !/^CP\d{8}$/i.test(String(rk.uid)))
          ? await fb.userById?.(rk.uid).catch(() => null)
          : await fb.findByCpid?.(rk.cpid).catch(() => null);
        if (u?.isInfluencer) { showToast(u.name || rk.name || 'Creator'); break; }
      }
    }).catch(() => {});
  }
}

function startBoard(players) {
  ludoTurnNow = 0;
  calmTable();
  board?.dispose();
  board = createBoard(G.slug, world, { seatOf });
  sitDown(players);
  announceInfluencerJoin(players);
}
const poseTimers = new Map();
/**
 * Somebody at the table reacts: a pose, maybe an emoji over their head. A reaction lasts a moment and
 * then they settle back (into thinking, if it is still their move). `hold` 0 keeps the pose.
 */
const act = (seat, pose, emoji, hold = 1900) => {
  if (!world?.story) return;
  const k = seatOf(seat);
  if (k < 0) return;
  if (pose) {
    world.story.pose(k, pose);
    clearTimeout(poseTimers.get(k));
    poseTimers.delete(k);
    if (hold) poseTimers.set(k, setTimeout(() => { poseTimers.delete(k); world?.story?.pose(k, k === thinking ? 'think' : 'idle'); }, hold));
  }
  if (emoji) world.story.emote(k, emoji, 2.2);
};
const calmTable = () => { poseTimers.forEach(t => clearTimeout(t)); poseTimers.clear(); clearInterval(fidgetTimer); fidgetTimer = 0; lookTurn = -2; };

/* the table's director: who looks where, who's nervous, who's restless, as the game goes */
let lookTurn = -2, fidgetTimer = 0, lookBack = 0;
/** Seats one good move from winning: the last card, the last token, the last few squares. */
function nearWin(view) {
  if (!view || typeof view !== 'object') return [];
  const out = [];
  // the last card only matters where emptying your hand wins (not in Call Break, where hands run down together)
  if (Array.isArray(view.counts) && ['color-clash', 'crazy-eights'].includes(G?.slug)) view.counts.forEach((c, p) => { if (c === 1) out.push(p); });
  if (Array.isArray(view.t) && Array.isArray(view.t[0])) view.t.forEach((tok, p) => { if (tok.filter(x => x === 56).length === 3) out.push(p); });
  if (Array.isArray(view.at)) view.at.forEach((sq, p) => { if (sq >= 90) out.push(p); });
  return out;
}
function direct(ctx, view, players, result) {
  const st = world?.story;
  if (!st) return;
  clearInterval(fidgetTimer);
  fidgetTimer = 0;
  if (result) { lookTurn = -2; return; }
  const seated = players.map((_, i) => seatOf(i)).filter(k => k >= 0);
  const turn = ctx.active.length === 1 ? seatOf(ctx.active[0]) : -1;
  if (turn !== lookTurn) {
    lookTurn = turn;
    clearTimeout(lookBack);
    if (turn >= 0) {
      // the player whose move it is looks at the board; the others glance at them, then back at the board
      st.look(turn, 'center');
      seated.forEach((k) => { if (k !== turn) st.look(k, turn); });
      lookBack = setTimeout(() => seated.forEach((k) => { if (k !== lookTurn) world?.story?.look(k, 'center'); }), 1300);
    } else seated.forEach(k => st.look(k, 'center'));
  }
  // one move from winning: a sly smile for them, worried faces round the table
  const near = nearWin(view);
  if (near.length) {
    near.forEach((p) => { const k = seatOf(p); if (k >= 0) st.mood?.(k, 'sly', 4); });
    players.forEach((_, p) => { const k = seatOf(p); if (k >= 0 && !near.includes(p)) st.mood?.(k, 'worried', 3); });
  }
  // a long wait: the others get restless, one small thing at a time
  if (turn >= 0) {
    fidgetTimer = setInterval(() => {
      const idle = players.map((_, p) => p).filter(p => seatOf(p) >= 0 && seatOf(p) !== lookTurn && !isMe(p) && !poseTimers.has(seatOf(p)));
      if (!idle.length || document.hidden) return;
      const p = idle[Math.floor(Math.random() * idle.length)];
      const k = seatOf(p);
      const r = Math.random();
      if (r < 0.3) act(p, 'shrug', null, 1500);
      else if (r < 0.55) act(p, 'think', null, 1800);
      else if (r < 0.75) { world?.story?.look(k, lookTurn); setTimeout(() => world?.story?.look(k, 'center'), 1600); }
      else if (r < 0.88) act(p, 'nervous', null, 1400);
      else world?.story?.look(k, 'camera');
    }, 5200 + Math.random() * 1800);
  }
}
/** The end of a match: the winner jumps for joy and dances, the rest are surprised, then clap. */
function cheerTable(winners, players) {
  calmTable();
  const st = world?.story;
  if (!st) return;
  if (!winners?.length) { players.forEach((_, p) => act(p, 'shrug', '🤝', 2600)); return; }
  const w0 = seatOf(winners[0]);
  winners.forEach((w) => { act(w, 'jump', '👑', 0); setTimeout(() => act(w, 'dance', null, 0), 1400); });
  players.forEach((_, p) => {
    if (winners.includes(p)) return;
    act(p, isMe(p) ? 'facepalm' : 'surprised', null, 0);
    if (w0 >= 0 && seatOf(p) >= 0) st.look(seatOf(p), w0);
    setTimeout(() => act(p, 'clap', null, 0), 900);
  });
  st.effect('confetti');
}
/** Is this seat the person holding this phone? */
function isMe(seat) {
  return match ? match.players[seat]?.kind === 'me' : !!(guest && shown?.ctx?.me === seat);
}
/** What the people in the room do when something happens in the game. */
/*
 * Streaks: boxes closed one after another (Dots and Boxes), pairs found in a row (Memory Match), tricks
 * won in a row (Call Break). The table cheers a run, louder the longer it goes.
 */
let hotRun = { seat: -1, n: 0 };
const STREAKS = { 'dots-and-boxes': ['capture', 3, 'boxes'], 'memory-match': ['capture', 2, 'pairs'], 'call-break': ['trick', 3, 'tricks'] };
function streaks(events, players) {
  const rule = STREAKS[G?.slug];
  if (!rule) return;
  const [kind, need, word] = rule;
  // a turn that scored nothing ends the run (a line drawn without a box, two cards that don't match)
  if ((G.slug === 'dots-and-boxes' && events.some(e => e?.k === 'place') && !events.some(e => e?.k === 'capture')) || events.some(e => e?.k === 'miss')) { hotRun = { seat: -1, n: 0 }; return; }
  for (const ev of events) {
    if (ev?.k !== kind || !Number.isInteger(ev.seat) || !players[ev.seat]) continue;
    hotRun = hotRun.seat === ev.seat ? { seat: ev.seat, n: hotRun.n + 1 } : { seat: ev.seat, n: 1 };
    if (hotRun.n < need) continue;
    const fire = hotRun.n >= need + 3 ? '🔥🔥🔥' : hotRun.n >= need + 1 ? '🔥🔥' : '🔥';
    world?.story?.emojiPop(fire, `${isMe(ev.seat) ? 'You' : players[ev.seat].name}: ${hotRun.n} ${word} in a row!`);
    if (isMe(ev.seat)) { buzz('turn'); audioManager.play('reveal'); }
    if (seatOf(ev.seat) >= 0) act(ev.seat, 'cheer', null, 1200);
  }
}
/*
 * Moments worth a cheer, read from how the game changed: a Yacht or a straight in Yacht, a big bank or
 * a bust in Pig, a long ladder or a long slide in Snakes and Ladders, a corner or a big flip in Reversi.
 */
let lastView = null;
const SUIT_SIGN = { S: '♠', H: '♥', D: '♦', C: '♣' }, SUIT_WORD = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };
/** Four in a Row: does the disc at cell i make four in a line? (7 x 6, cell = col + row * 7) */
function fourAt(b, i) {
  const C = 7, R = 6, c = i % C, r = Math.floor(i / C), p = b[i];
  const at = (x, y) => (x >= 0 && x < C && y >= 0 && y < R ? b[x + y * C] : -2);
  return [[1, 0], [0, 1], [1, 1], [1, -1]].some(([dx, dy]) => {
    let n = 1;
    for (let k = 1; at(c + dx * k, r + dy * k) === p; k++) n++;
    for (let k = 1; at(c - dx * k, r - dy * k) === p; k++) n++;
    return n >= 4;
  });
}
let quiz = { at: -1, snap: null, run: [] };   // Riddle Chits and Majority Vote: right answers in a row
function moments(events, players, view) {
  const prev = lastView;
  lastView = view ? JSON.parse(JSON.stringify(view)) : null;
  if (!view || !prev || !Array.isArray(events)) return;
  const name = (p) => (isMe(p) ? 'You' : players[p]?.name || '');
  const pop = (icon, text, seat) => { world?.story?.emojiPop(icon, text); if (isMe(seat)) buzz('turn'); };
  const ev = (k) => events.find(e => e?.k === k);
  if (G.slug === 'yacht' && ev('roll') && Array.isArray(view.dice)) {
    const seat = ev('roll').seat, d = view.dice, n = [0, 0, 0, 0, 0, 0, 0];
    d.forEach((v) => { n[v] += 1; });
    const run = [1, 2, 3, 4, 5, 6].map(v => (n[v] ? '1' : '0')).join('');
    if (n.includes(5)) pop('🎲', `${name(seat)}: YACHT! Five of a kind`, seat);
    else if (run.includes('11111')) pop('📏', `${name(seat)}: a large straight!`, seat);
    else if (n.includes(4)) pop('🔥', `${name(seat)}: four of a kind`, seat);
    else if (n.includes(3) && n.includes(2)) pop('🏠', `${name(seat)}: full house!`, seat);
  }
  if (G.slug === 'pig') {
    const b = ev('bank'), x = ev('bust');
    if (b && Array.isArray(view.bank) && Array.isArray(prev.bank)) { const got = view.bank[b.seat] - prev.bank[b.seat]; if (got >= 20) pop('💰', `${name(b.seat)}: banked ${got}!`, b.seat); }
    if (x && prev.run >= 15) pop('💥', `${name(x.seat)}: lost ${prev.run} points to a 1`, x.seat);
  }
  if (G.slug === 'snakes-and-ladders' && APP_CARDS) {
    // the app: said the moment the token reaches the ladder's foot or the snake's head, with where it goes
    const hit = ev('ladder') || ev('snake');
    if (hit && Number.isInteger(hit.from)) {
      const walk = ev('roll')?.steps || 0;
      const wait = (board?.throwDie ? 1500 : 0) + walk * stepSeconds() * 1000;
      const up = hit.k === 'ladder';
      setTimeout(() => {
        audioManager.play(up ? 'climb' : 'slide');
        if (isMe(hit.seat)) buzz(up ? 'turn' : 'hit');
        world?.story?.emojiPop(up ? '🪜' : '🐍', `${name(hit.seat)}: ${up ? 'up' : 'down'} ${hit.from} → ${hit.to}`);
        // the snake bites where it waits; a ladder's top sparkles as the token gets there
        if (!up) board?.effect?.('bite', hit.from);
        else setTimeout(() => board?.effect?.('climb', hit.to), 5 * 0.4 * stepSeconds() * 1000);
      }, wait);
    }
  } else if (G.slug === 'snakes-and-ladders' && Array.isArray(view.at) && Array.isArray(prev.at)) {
    const l = ev('ladder'), sn = ev('snake');
    if (l) { const up = view.at[l.seat] - prev.at[l.seat]; if (up >= 15) pop('⬆️', `${name(l.seat)}: up ${up} squares!`, l.seat); }
    if (sn) { const down = prev.at[sn.seat] - view.at[sn.seat]; if (down >= 15) pop('🐍', `${name(sn.seat)}: down ${down} squares`, sn.seat); }
  }
  if ((G.slug === 'riddle-chits' || G.slug === 'majority-vote') && Array.isArray(view.scores)) {
    // each new question: who scored on the last one keeps their run going, the rest start again
    if (quiz.snap && view.at !== quiz.at) {
      view.scores.forEach((v, p) => {
        quiz.run[p] = v > (quiz.snap[p] ?? 0) ? (quiz.run[p] || 0) + 1 : 0;
        if (isMe(p) && quiz.run[p] >= 3) pop(G.slug === 'riddle-chits' ? '🧠' : '👥', G.slug === 'riddle-chits' ? `${quiz.run[p]} riddles right in a row!` : `${quiz.run[p]} in a row with the majority!`, p);
      });
    }
    if (view.at !== quiz.at) quiz = { ...quiz, at: view.at, snap: view.scores.slice() };
  }
  if (G.slug === 'call-break' && Array.isArray(view.bids) && Array.isArray(view.won)) {
    // the hand is over (the game waits between rounds, or the match ends): did you make your call?
    const over = (view.between && !prev.between) || (view.done && !prev.done);
    if (over) view.bids.forEach((b, p) => {
      if (!isMe(p) || b == null) return;
      const got = view.won[p];
      if (got >= b) pop('✅', `You made your call: ${got} of ${b} tricks`, p);
      else pop('❌', `Missed the call: ${got} of ${b} tricks`, p);
    });
  }
  if ((G.slug === 'color-clash' || G.slug === 'crazy-eights') && Array.isArray(view.counts) && Array.isArray(prev.counts)) {
    const one = view.counts.findIndex((c, i) => c === 1 && prev.counts[i] > 1);
    if (one >= 0) pop('☝️', `${name(one)}: 1 card left!`, one);
    else if (view.owe >= 4 && view.owe > (prev.owe || 0)) pop('⚡', `Stack at +${view.owe}!`, view.by ?? prev.p);
    else if (view.dir !== prev.dir) pop('🔁', 'Direction reversed!', view.by ?? prev.p);
  }
  if ((G.slug === 'crazy-eights' || G.slug === 'color-clash') && Array.isArray(view.counts) && Array.isArray(prev.counts)) {
    const card = ev('card');
    // down to one card: everyone should know
    view.counts.forEach((c, p) => {
      if (c === 1 && prev.counts[p] > 1 && !view.between && !view.done) pop('☝️', isMe(p) ? 'One card left: almost out!' : `${name(p)} has ONE card left!`, p);
    });
    // a wild changes the suit or the colour
    if (card && G.slug === 'crazy-eights' && view.suit && prev.suit && view.suit !== prev.suit && /^8/.test(String(view.top || ''))) pop('🎱', `${name(card.seat)}: an 8! ${SUIT_SIGN[view.suit] || ''} ${SUIT_WORD[view.suit] || ''} now`, card.seat);
    if (card && G.slug === 'color-clash' && /^W/.test(String(view.top || '')) && view.colour && view.colour !== prev.colour) pop('🌈', `${name(card.seat)}: colour is now ${{ R: 'Red', G: 'Green', B: 'Blue', Y: 'Yellow' }[view.colour] || view.colour}`, card.seat);
    // made to pick up a pile
    const stuck = events.find(e => e?.k === 'stuck' && e.n >= 4);
    if (stuck) { pop('😵', `${name(stuck.seat)} picked up ${stuck.n} cards!`, stuck.seat); audioManager.play('whoosh'); }
  }
  if (G.slug === 'four-in-a-row' && Array.isArray(view.b) && Array.isArray(prev.b) && !view.line) {
    // a disc that stopped the other player's four: a block worth a cheer
    const put = ev('place');
    const i = put ? view.b.findIndex((x, k) => x !== prev.b[k]) : -1;
    if (i >= 0) {
      const rival = 1 - view.b[i];
      const b = prev.b.slice(); b[i] = rival;
      if (fourAt(b, i)) { pop('🛡️', `${name(put.seat)} blocked a four!`, put.seat); audioManager.play('select'); }
    }
  }
  if (G.slug === 'nine-mens-morris' && ev('line')) {
    const seat = ev('line').seat;
    pop('⚡', isMe(seat) ? 'A mill! Take one of their pieces' : `${name(seat)} made a mill!`, seat);
    audioManager.play('correct');
  }
  if (G.slug === 'ludo' && Array.isArray(view.t) && Array.isArray(prev.t)) {
    // Ludo's sounds, timed to the token's walk: out of the yard, onto a safe square, home, a capture
    const mv = ev('move');
    const walk = mv ? (mv.steps || 1) * stepSeconds() * 1000 + 120 : 0;
    const later = (ms, sound) => setTimeout(() => audioManager.play(sound), ms);
    const r = ev('roll');
    if (r && r.n === 6) later(1250, 'correct');
    if (mv) {
      const seat = mv.seat, before = prev.t[seat] || [], after = view.t[seat] || [];
      const out = before.filter(x => x < 0).length - after.filter(x => x < 0).length;
      if (out > 0) later(120, 'pop');
      const moved = after.findIndex((x, k) => x !== before[k] && x >= 0);
      if (moved >= 0 && !ev('capture') && !ev('home')) {
        const to = after[moved];
        if (to <= 50 && GameMod.SAFE.includes((GameMod.STARTS[ludoQuarterOf(view, seat)] + to) % 52)) later(walk, 'select');
      }
      if (ev('capture')) later(walk + 150, 'whoosh');
      if (ev('home')) later(walk, 'achieve');
    }
    if (ev('stuck') || ev('forfeit')) later(900, 'tick');
  }
  if (G.slug === 'chess' && Array.isArray(view.b) && Array.isArray(prev.b)) {
    const count = (b, c) => b.filter(x => x === c).length;
    const mover = prev.p;
    const lostQ = (mover === 0 ? count(prev.b, 'q') - count(view.b, 'q') : count(prev.b, 'Q') - count(view.b, 'Q'));
    const promo = (mover === 0 ? count(view.b, 'Q') - count(prev.b, 'Q') : count(view.b, 'q') - count(prev.b, 'q'));
    if (lostQ > 0) pop('♛', `${name(mover)} captured the queen!`, mover);
    else if (promo > 0) pop('👑', `${name(mover)} promoted a pawn to a queen!`, mover);
    else if (view.check && !prev.check) pop('♚', `${name(mover)} gave check!`, mover);
  }
  if (G.slug === 'checkers' && Array.isArray(view.b) && Array.isArray(prev.b)) {
    const mover = prev.p, foe = 1 - mover;
    const isFoe = (c) => c >= 0 && (c & 1) === foe;
    const gone = prev.b.filter(isFoe).length - view.b.filter(isFoe).length;
    if (gone >= 2) pop('⚡', `${name(mover)}: ${gone === 2 ? 'double' : gone === 3 ? 'triple' : `${gone}×`} jump!`, mover);
    else if (ev('crown')) pop('👑', `${name(mover)} crowned a king!`, mover);
  }
  if (G.slug === 'mancala' && Array.isArray(view.b) && Array.isArray(prev.b)) {
    const c = ev('capture'), again = ev('again');
    if (c) { const store = c.seat === 0 ? 6 : 13, got = view.b[store] - prev.b[store]; if (got >= 5) pop('🌰', `${name(c.seat)} captured ${got} seeds!`, c.seat); }
    if (again && isMe(again.seat)) pop('🔁', 'Last seed in your store: go again!', again.seat);
  }
  if (G.slug === 'carrom' && ev('capture') && view.queen >= 0 && prev.queen < 0) pop('👑', `${name(view.queen)}: the queen is pocketed and covered!`, view.queen);
  if (G.slug === 'reversi' && ev('place') && Array.isArray(view.b) && Array.isArray(prev.b)) {
    const seat = ev('place').seat;
    const flipped = view.b.filter((c, i) => prev.b[i] !== -1 && prev.b[i] !== c).length;
    const corner = [0, 7, 56, 63].some(i => prev.b[i] === -1 && view.b[i] === seat);
    if (corner) pop('📐', `${name(seat)} took a corner: it can never be flipped`, seat);
    else if (flipped >= 6) pop('🔄', `${name(seat)} flipped ${flipped} discs!`, seat);
  }
}
function react(events, players, view = null) {
  if (!Array.isArray(events)) return;
  streaks(events, players);
  try { moments(events, players, view); } catch { /* a moment missed never stops the game */ }
  for (const ev of events) {
    const seat = Number.isInteger(ev?.seat) && players[ev.seat] ? ev.seat : -1;
    switch (ev?.k) {
      case 'roll':
        if (G.slug === 'ludo') {
          if (isMe(seat)) { try { navigator.vibrate?.(ev.n === 6 ? [22, 26, 40] : 16); } catch {} }
          if (ev.n === 6) {
            if (isMe(seat)) bump('ludo', 'sixes');
            world?.story?.emojiPop('🎲', match?.s?.sixes === 2 ? `${players[seat]?.name || ''}: 🔥 Two Sixes!` : `${players[seat]?.name || ''}: SIX! Bonus Roll!`);
            setTimeout(() => { try { audioManager.play('coin'); } catch {} }, 420);
          }
        }
        if (board?.throwDie) { if (ev.n === 6) setTimeout(() => act(seat, 'cheer', '🎉'), 900); break; }
        // several dice at once (Yacht): the arm still throws them
        audioManager.play('dice-throw'); setTimeout(() => audioManager.play('dice-land'), 650); if (seatOf(seat) >= 0) world?.story?.rollGesture(seatOf(seat)); break;
      case 'block': if (seatOf(seat) >= 0) { act(seat, 'cheer', '🧱'); world?.story?.emojiPop('🧱', `${players[seat]?.name || ''}: blockade!`); } break;
      case 'capture': audioManager.play('capture');
        if (seatOf(seat) >= 0) players.forEach((_, p) => { if (p !== seat && p !== ev.victim && seatOf(p) >= 0) { world?.story?.look(seatOf(p), seatOf(seat)); act(p, 'surprised', null, 900); } });
        if (isMe(seat) || (Number.isInteger(ev.victim) && isMe(ev.victim))) buzz('capture');
        if (G.slug === 'ludo') { world?.story?.emojiPop('⚔️', `${players[seat]?.name || ''} captured ${players[ev.victim]?.name || ''}!`); if (isMe(seat)) bump('ludo', 'caps'); } act(seat, 'cheer', '😎'); if (seatOf(seat) >= 0) world?.story?.effect('royal', seatOf(seat)); if (Number.isInteger(ev.victim)) act(ev.victim, 'facepalm', '😱'); break;
      case 'line': audioManager.play('confirm'); act(seat, 'cheer', '🔥'); break;
      case 'crown': audioManager.play('reveal'); act(seat, 'cheer', '👑'); break;
      case 'check': audioManager.play('alert'); if (isMe(ev.victim ?? -1) || !isMe(seat)) buzz('wrong'); act(seat, 'point', '⚠️'); break;
      case 'home': if (G.slug === 'ludo') { world?.story?.emojiPop('🏆', `${players[seat]?.name || ''}: Token Home! +Bonus Roll`); if (isMe(seat)) { bump('ludo', 'home'); try { navigator.vibrate?.([24, 30, 55]); } catch {} } if (seatOf(seat) >= 0) world?.story?.effect('royal', seatOf(seat)); }
        // falls through
      // Snakes and Ladders in the app: the climb and the bite are heard when they happen (moments above)
      case 'ladder': case 'bank': if (ev.k === 'ladder' && APP_CARDS && Number.isInteger(ev.from)) break; audioManager.play(ev.k === 'ladder' ? 'climb' : ev.k === 'bank' ? 'coin' : 'score'); act(seat, 'clap', '🎉'); break;
      case 'snake': if (APP_CARDS && Number.isInteger(ev.from)) break; audioManager.play('slide'); if (isMe(seat)) buzz('hit'); act(seat, 'facepalm', '🙈'); break;
      case 'bust': case 'forfeit': case 'foul': case 'miss': audioManager.play('wrong'); if (isMe(seat)) buzz('wrong'); act(seat, 'facepalm', '🙈'); break;
      case 'laugh': act(seat, 'laugh', '😂'); break;
      case 'strike': world?.story?.emojiPop('⏰', isMe(seat) ? `Too slow! ${ev.left} lifeline${ev.left === 1 ? '' : 's'} left` : `${players[seat]?.name || ''}: too slow`); if (isMe(seat)) { audioManager.play('alert'); buzz('turn'); } break;
      case 'offline': world?.story?.emojiPop('💔', isMe(seat) ? 'Three misses: you are out' : `${players[seat]?.name || ''} is out`); if (isMe(seat)) audioManager.play('lose'); break;
      case 'last': act(seat, 'show', '☝️', 1600); audioManager.play('alert'); players.forEach((_, p) => { if (p !== seat && seatOf(p) >= 0) world?.story?.mood?.(seatOf(p), 'worried', 3); }); break;
      case 'skip': if (Number.isInteger(ev.victim)) act(ev.victim, 'deny', '⏭️', 1300); act(seat, 'laugh', null, 1200); break;
      case 'prompt': act(seat, ev.kind === 'truth' ? 'think' : 'surprised', ev.kind === 'truth' ? '🤔' : '😬'); break;
      case 'say': if (seatOf(seat) >= 0 && typeof ev.text === 'string') world?.story?.say(seatOf(seat), ev.text.slice(0, 80)); break;
      case 'point': if (seatOf(seat) >= 0 && seatOf(ev.at) >= 0) world?.story?.point(seatOf(seat), seatOf(ev.at)); break;
      case 'bid': act(seat, 'think', '🤔'); break;
      case 'escape': act(seat, 'laugh', '😎'); break;
      case 'night': audioManager.play('select'); world?.story?.emojiPop('🌙', 'Night falls… eyes closed'); break;
      case 'day': world?.story?.emojiPop('☀️', 'Morning in the village'); break;
      case 'caught': audioManager.play('wrong'); act(seat, 'surprised', '😱'); break;
      case 'saved': audioManager.play('reveal'); act(seat, 'cheer', '⚕️'); break;
      case 'move': case 'card': case 'place': case 'flip': case 'shot': case 'draw':
        audioManager.play({ card: 'card', draw: 'card', flip: 'flip', shot: 'clack' }[ev.k] || 'piece');
        if (isMe(seat)) buzz('move');
        if (seatOf(seat) >= 0) world?.story?.reachOut(seatOf(seat));
        break;
      case 'trick': audioManager.play('deal'); act(seat, 'clap', null); break;
      case 'pass': case 'stuck': act(seat, 'facepalm', null); break;
      case 'deal': case 'draw': audioManager.play('deal'); break;
      default:
    }
  }
}

/* ─── the panel under the board ─── */
let shown = null;          // what's on this phone now: { view, ctx, players, result }
let selectedAim = null;
let autoTimer = 0;
let throwing = false, afterThrow = null;
const LUDO_ROLL_REVEAL_MS = 1000;
/** A roll: the player's character picks up the die and throws it. Then, once it lands, the result. */
let lastLudoHud = null, lastLudoT = null;
function landThenShow(events, players, me, then) {
  if (throwing) { afterThrow = then; return; }
  const r = Array.isArray(events) ? events.find(e => e?.k === 'roll') : null;
  const k = r ? seatOf(r.seat) : -1;
  if (!r || k < 0 || !board?.throwDie || !world?.story || !Number.isInteger(r.n)) { then(); return; }
  throwing = true;
  shown = null;
  clearTimeout(autoTimer);
  const who = r.seat === me ? 'You' : players[r.seat]?.name || '';
  const whoShort = r.seat === me ? 'You' : who.split(' ')[0];
  const isLudoRoll = G?.slug === 'ludo' && APP_CARDS;
  const ludoNoMove = isLudoRoll && events.some(e => e?.k === 'stuck' && e.seat === r.seat);
  // still the game being played: keep the Ludo Match HUD + Win % bar & sleek Dice Dock rock-steady during rolls!
  if (isLudoRoll) {
    const activePl = (lastStrip || []).find(pl => pl.on) || (lastStrip || [])[0];
    const whoColor = activePl?.color || '#1e88e5';
    const rollDock = h('div', { class: 'ludo-king-dock', style: `--ludo-col:${whoColor};` }, [
      h('div', { class: 'ludo-king-dock__info' }, [
        h('div', { class: 'ludo-king-dock__head' }, [
          h('span', { class: 'ludo-king-dock__dot', 'aria-hidden': 'true' }),
          h('div', { class: 'ludo-king-dock__status' }, [r.seat === me ? 'Rolling…' : `${whoShort} rolling…`]),
        ]),
        h('small', { class: 'ludo-king-dock__sub' }, ['Dice in motion']),
      ]),
      h('div', {
        class: 'ludo-king-die is-rolling',
        style: `--ludo-col:${whoColor};`,
        html: `<svg viewBox="0 0 100 100" width="44" height="44" aria-hidden="true"><defs><linearGradient id="ldbgR" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#e8dec8"/></linearGradient></defs><rect x="4" y="4" width="92" height="92" rx="22" fill="url(#ldbgR)" stroke="#f59e0b" stroke-width="5"/><circle cx="28" cy="28" r="9" fill="#1e142e"/><circle cx="72" cy="28" r="9" fill="#1e142e"/><circle cx="50" cy="50" r="9" fill="#e53935"/><circle cx="28" cy="72" r="9" fill="#1e142e"/><circle cx="72" cy="72" r="9" fill="#1e142e"/></svg>`,
      }),
      h('div', { class: 'ludo-king-dock__side' }),
    ]);
    show(topBar(G), h('section', { class: 'panel panel--play panel--tight' }, [
      stripOf(lastStrip),
      lastLudoHud ? lastLudoHud.cloneNode(true) : null,
      rollDock,
    ]));
  } else {
    show(topBar(G), h('section', { class: 'panel panel--play panel--tight' }, [
      stripOf(lastStrip),
      h('div', { class: 'head' }, [h('span', { class: 'dieface dieface--spin', 'aria-hidden': 'true' }, ['🎲']), h('h1', {}, [r.seat === me ? 'You are rolling…' : `${who} is rolling…`])]),
    ]));
  }
  world.story.rollGesture(k);
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    throwing = false;
    const next = afterThrow || then;
    afterThrow = null;
    if (ludoNoMove) setTimeout(next, 700);
    else next();
  };
  board.throwDie(r.n, () => world.story.handOf(k), finish, () => audioManager.play('dice-throw'));
  setTimeout(finish, 2600);    // a hidden tab has no frames: never leave the game waiting
}
/* A sound and optional haptic mark the start of a turn without taking room from the game. */
let wasMine = false;
function signalTurn(ctx) {
  const mine = ctx.mine;
  if (mine && !wasMine && !match?.opts?.silent) {
    audioManager.play('turn');
    buzz('turn');
  }
  wasMine = mine && !ctx.pass;
}

/** One view on this phone. `send(move)` plays a move for this seat. */
/*
 * The game clock (Ludo's Score mode): the host's phone ends the game when it runs out; every phone shows
 * the time left at the top, counting down.
 */
let gameClockTick = 0, gameClockEl = null;
function startGameClock() {
  clearInterval(gameClockTick);
  gameClockTick = setInterval(() => {
    const v = shown?.view || match?.s;
    const deadline = v?.deadline;
    if (!deadline || shown?.result || (match && Logic.result(match.s))) { gameClockEl?.remove(); gameClockEl = null; document.body.classList.remove('has-gameclock'); return; }
    const left = Math.max(0, (paused && match?.pausedAt ? deadline - match.pausedAt : deadline - Date.now()));
    const m = Math.floor(left / 60000), sec = Math.floor((left % 60000) / 1000);
    const ludoClock = G?.slug === 'ludo' && APP_CARDS ? document.querySelector('.ludo-hud__clock') : null;
    if (ludoClock) {
      if (gameClockEl) { gameClockEl.remove(); gameClockEl = null; document.body.classList.remove('has-gameclock'); }
      ludoClock.textContent = `⏱ ${m}:${String(sec).padStart(2, '0')}`;
      ludoClock.classList.toggle('is-hurry', left < 60000);
    } else {
      if (!gameClockEl) { gameClockEl = h('div', { class: 'gameclock', role: 'timer' }); document.body.append(gameClockEl); document.body.classList.add('has-gameclock'); }
      gameClockEl.textContent = `⏱ ${m}:${String(sec).padStart(2, '0')} left`;
      gameClockEl.classList.toggle('gameclock--hurry', left < 60000);
    }
    // the host ends the game when the time is up
    if (match && !guest && !paused && left <= 0 && Logic.timeUp) {
      const ev = Logic.timeUp(match.s);
      if (ev.length) { clearMatchTimers(); pump(ev); }
    }
  }, 250);
}
function stopGameClock() { clearInterval(gameClockTick); gameClockTick = 0; gameClockEl?.remove(); gameClockEl = null; document.body.classList.remove('has-gameclock'); }

/*
 * The turn timer, live: with people online or with friends, a turn left alone for 30 seconds is played
 * by the computer. Everyone sees how long is left, counting down, so nobody is surprised.
 */
let turnClockEl = null, turnClockTick = 0, turnDeadline = 0, turnTimedView = null;
/*
 * The Android app shows the turn's time on the card of the player whose turn it is (a bar that runs down
 * and the seconds by the name), as Ludo King does, instead of a floating clock or a number on the board:
 * nothing then sits on top of anything else.
 */
const APP_CARDS = true;
let cardClockTick = 0;
function cardClock() {
  if (cardClockTick) return;
  cardClockTick = setInterval(() => {
    const li = document.querySelector('.strip li.on');
    const live = turnTimedView != null && turnDeadline > 0 && !paused && !carromHolding;
    document.querySelectorAll('.strip li[data-secs]').forEach((x) => { if (x !== li || !live) { delete x.dataset.secs; delete x.querySelector('strong')?.dataset.secs; x.style.removeProperty('--turn'); x.classList.remove('hurry'); } });
    if (!li || !live) {
      const ludoDock = document.querySelector('.ludo-king-dock');
      if (ludoDock) {
        ludoDock.classList.remove('has-timer', 'is-warn', 'is-hurry');
        const pill = ludoDock.querySelector('.ludo-king-timer');
        if (pill) pill.hidden = true;
      }
      return;
    }
    const leftMs = Math.max(0, turnDeadline - Date.now());
    const secs = String(Math.ceil(leftMs / 1000));
    li.style.setProperty('--turn', Math.min(1, leftMs / turnMs()).toFixed(3));
    li.dataset.secs = secs;
    const name = li.querySelector('strong');
    if (name) name.dataset.secs = secs;   // the seconds by the name (CSS attr() reads the element's own)
    li.classList.toggle('hurry', leftMs <= 6000);
    // Sync smooth live progress bar on the Ludo bottom dock (no countdown pill over/beside Ludo dice)
    const ludoDock = document.querySelector('.ludo-king-dock');
    if (ludoDock) {
      const frac = Math.min(1, leftMs / turnMs());
      ludoDock.style.setProperty('--turn', frac.toFixed(3));
      ludoDock.classList.toggle('has-timer', true);
      ludoDock.classList.toggle('is-warn', leftMs <= 10000 && leftMs > 5000);
      ludoDock.classList.toggle('is-hurry', leftMs <= 5000);
      const pill = ludoDock.querySelector('.ludo-king-timer');
      if (pill) pill.hidden = true;
    }
  }, 150);
}
function turnClock(view, ctx, players, result) {
  const timed = timedTurns() && !view?.clock && !result && ctx.active.length > 0;
  if (!timed) { clearInterval(turnClockTick); turnClockTick = 0; turnClockEl?.remove(); turnClockEl = null; turnTimedView = null; setTurnLight(null); return; }
  if (G?.slug === 'ludo') {
    // no words on the screen: the light running round the player's corner says how long is left
    const key = `${ctx.active.join(',')}|${ludoTurnKey(view)}`;
    if (key !== turnTimedView) { turnTimedView = key; turnDeadline = Date.now() + turnMs(); }
    clearInterval(turnClockTick); turnClockTick = 0; turnClockEl?.remove(); turnClockEl = null;
    if (!paused) setTurnLight({ deadline: turnDeadline, ms: turnMs() });
    if (APP_CARDS) cardClock();
    return;
  }
  // every new position starts the count again (the host's own count restarts the same way); a game's
  // state can be the same object from move to move, so the position is told apart by who moves and the die
  const pos = `${ctx.active.join(',')}|${view?.rollId ?? ''}|${view?.die ?? ''}|${view?.p ?? ''}|${view?.shot ?? ''}|${JSON.stringify(ctx.legal || []).length}`;
  if (pos !== turnTimedView || (!APP_CARDS && !document.querySelector('.turnclock'))) { turnTimedView = pos; turnDeadline = Date.now() + Math.max(turnMs(), (match?.busyUntil || 0) - Date.now()); }
  if (APP_CARDS) { setTurnLight({ deadline: turnDeadline, ms: turnMs() }); cardClock(); return; }
  if (!turnClockEl) {
    turnClockEl = h('div', { class: 'turnclock', role: 'timer', 'aria-live': 'off' });
    document.body.append(turnClockEl);
  }
  const mine = ctx.active.includes(ctx.me);
  const who = mine ? 'Your turn' : ctx.active.map(i => players[i]?.name || `Player ${i + 1}`).join(', ');
  const paint = () => {
    const left = Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000));
    turnClockEl.replaceChildren(h('span', { class: 'turnclock__who' }, [who]), h('b', {}, [`⏱ ${left}s`]), h('i', { style: `--left:${Math.max(0, Math.min(1, (turnDeadline - Date.now()) / turnMs()))}` }));
    turnClockEl.classList.toggle('turnclock--mine', mine);
    turnClockEl.classList.toggle('turnclock--hurry', left <= 10);
  };
  // Ludo: the light round the player's corner runs down with the same count
  setTurnLight({ deadline: turnDeadline, ms: turnMs() });
  paint();
  clearInterval(turnClockTick);
  turnClockTick = setInterval(() => { if (!turnClockEl?.isConnected) { clearInterval(turnClockTick); return; } paint(); }, 250);
}
function present(view, ctx, players, send, result) {
  turnClock(view, ctx, players, result);
  shown = { view, ctx, players, send, result };
  clearTimeout(autoTimer);
  ctx.mine = ctx.active.includes(ctx.me);
  // playing the second side of a board that turns round: sit on that side
  if (board?.def?.faces && players.length === 2 && (ctx.me === 1) !== seatsFlipped) sitDown(players);
  // Ludo: everyone sees their own corner bottom left; the table turns once we know whose phone this is
  if (G?.slug === 'ludo') {
    const turn = ctx.me >= 0 && !ctx.pass ? (ludoQuarterOf(view, ctx.me) + 1) % 4 : 0;
    if (turn !== ludoTurnNow) { ludoTurnNow = turn; sitDown(players); }
  }
  direct(ctx, view, players, result);
  // whoever's working out a move looks like it, in games with something to work out
  if (world?.story && G.skill) {
    const thinker = ctx.active.length === 1 && !result ? seatOf(ctx.active[0]) : -1;
    if (thinking >= 0 && thinking !== thinker) world.story.pose(thinking, 'idle');
    if (thinker >= 0 && thinker !== thinking) world.story.pose(thinker, 'think');
    thinking = thinker;
  }
  // a player beyond the four seats comes to the table when it's their turn
  if (players.length > 4 && ctx.active.length === 1 && seatOf(ctx.active[0]) < 0) sitDown(players, ctx.active[0]);
  try {
    board?.draw(view, ctx, Logic);
  } catch (e) { console.error('[table] draw', e); }
  let panel;
  try {
    panel = Logic.ui(view, ctx);
  } catch (e) {
    console.error('[table] panel', e);
    panel = { title: 'One moment…' };
  }
  // Carrom in the app: the score, whose turn and the result change once the coins stop, not when the
  // shot is played (the cards would otherwise tell what the shot did before it is seen)
  const rolling = G?.slug === 'carrom' && APP_CARDS && Array.isArray(view?.frames) && carromPaintedShot != null && view.shot !== carromPaintedShot && !reducedMotion();
  if (G?.slug === 'carrom') carromPaintedShot = view?.shot ?? null;
  // Snakes and Ladders & Ludo in the app: wait for the token to finish hopping step-by-step before handing the turn to the next player!
  let walkMs = G?.slug === 'snakes-and-ladders' && APP_CARDS && match && !guest && view?.rollId !== snakesPaintedRoll && !reducedMotion() ? match.busyUntil - Date.now() - 250 : 0;
  if (G?.slug === 'snakes-and-ladders') snakesPaintedRoll = view?.rollId;
  if (G?.slug === 'ludo' && APP_CARDS && view?.die == null && !reducedMotion()) {
    // Compute exact remaining walk time from cloned token snapshot (works for BOTH solo/host AND online guest!)
    let stepsMoved = 0;
    if (Array.isArray(lastLudoT) && Array.isArray(view?.t)) {
      view.t.forEach((toks, s) => toks.forEach((pos, idx) => {
        const was = lastLudoT[s]?.[idx];
        if (was >= 0 && pos >= 0 && pos !== was && (pos > was || (pos <= 6 && was >= 45))) {
          stepsMoved = Math.max(stepsMoved, pos > was ? pos - was : pos + 51 - was);
        } else if (was < 0 && pos === 0) {
          stepsMoved = Math.max(stepsMoved, 2);
        }
      }));
    }
    if (stepsMoved > 0) walkMs = Math.max(walkMs, stepsMoved * stepSeconds() * 1000 + 200);
  }
  if (G?.slug === 'ludo' && Array.isArray(view?.t)) lastLudoT = view.t.map(row => row.slice());
  clearTimeout(carromHold);
  if (rolling || walkMs > 220) {
    carromHolding = true;
    const token = ++carromHoldId;
    if (G?.slug === 'ludo' && APP_CARDS) {
      // Keep the Ludo HUD + Win % steady & disable the Roll button while the goti is hopping step-by-step
      const dockDie = document.querySelector('.ludo-king-die');
      if (dockDie) { dockDie.disabled = true; dockDie.classList.remove('is-ready'); dockDie.querySelector('.ludo-king-die__tag')?.remove(); }
      const dockSub = document.querySelector('.ludo-king-dock__sub');
      if (dockSub) dockSub.textContent = 'Moving token…';
    }
    carromHold = setTimeout(() => { if (token === carromHoldId) paintTurn(view, ctx, send, players, result, panel); }, rolling ? (view.frames.length / 20) * 1000 + 250 : walkMs);
    return;
  }
  carromHoldId += 1;
  paintTurn(view, ctx, send, players, result, panel);
}
/** The panel for this turn: the cards, what to do, the hint and the one-option auto move. */
function paintTurn(view, ctx, send, players, result, panel) {
  carromHolding = false;
  setStatus(view, panel.players);
  if (result) {
    wasMine = false;
    if (G?.slug === 'tic-tac-toe' && !reducedMotion()) {
      const won = result.winners?.includes(ctx.me);
      paintPanel({
        ...panel,
        title: won ? '🏆 YOU WIN!' : result.winners?.length ? 'RIVAL WINS' : 'DRAW',
        lead: 'Final board · winning line highlighted',
        buttons: [],
      }, ctx, send, view);
      const resultView = view;
      setTimeout(() => { if (shown?.view === resultView) showResult(result, ctx, players); }, 2500);
      return;
    }
    showResult(result, ctx, players);
    return;
  }
  paintPanel(panel, ctx, send, view);
  playPremove(ctx, send);
  signalTurn(ctx);
  // the first few turns of a game: a hand shows where to tap
  hideHint();
  if (ctx.mine && hintsLeft(G.slug) && !Number.isInteger(panel.auto)) {
    setTimeout(() => {
      if (shown?.ctx !== ctx) return;
      const spot = board?.hintTarget?.();
      const at = spot && world?.story?.screenOf?.(spot);
      if (at) { const ask = /:\s*(tap .+)$/i.exec(panel.title || '')?.[1]; showHint(G.slug, at, ask ? ask[0].toUpperCase() + ask.slice(1) : 'Tap a glowing spot'); return; }
      const b = document.querySelector('#party .panel .hand button:not(:disabled), #party .panel .grid button.primary:not(:disabled), #party .panel .grid button:not(:disabled)');
      // a single button says what it does (Roll, Draw…); a choice of several says choose
      const one = document.querySelectorAll('#party .panel .grid button:not(:disabled)').length === 1;
      if (b) showHint(G.slug, b, panel.aim ? 'Aim, then shoot' : one ? `Tap ${b.textContent.replace(/^[^\p{L}]+/u, '').trim().slice(0, 18)}` : 'Tap to choose');
    }, 650);
  }
  // only one thing you could do: do it for you, once you've seen what you rolled
  if (G?.slug !== 'ludo' && ctx.mine && Number.isInteger(panel.auto) && ctx.legal[panel.auto]) {
    autoTimer = setTimeout(() => { if (shown?.ctx === ctx) send(ctx.legal[panel.auto]); }, 800);
  }
}
let lastStrip = null;
let thinking = -1;
// Carrom: the shot whose result the panel shows, and the wait for the coins to stop (see the draw above)
let carromPaintedShot = null, carromHold = 0, carromHoldId = 0, carromHolding = false;
let snakesPaintedRoll = null;   // Snakes and Ladders: the roll whose result the panel shows
const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const stripOf = (list) => (list ? h('ul', { class: 'strip' }, list.map((x, seat) => {
  const me = isMe(seat);
  const pl = (match?.players || guestState?.players || [])[seat];
  const plAcct = pl?.acct || (me ? myAcct() : null);
  const photo = resolveSeatPhoto(pl || x, me);
  const avatarHtml = faceHtml(portraitSvg(me ? profile.look : pl?.look || lookFor(x.name)), photo, me);
  
  const gender = plAcct?.gender || pl?.gender || (me ? (appAccount()?.gender || profile.gender || 'm') : (pl?.look?.gender === 'f' ? 'f' : 'm'));
  const genderColor = gender === 'f' ? '#e91e63' : '#2196f3';
  const genderSymbol = gender === 'f' ? '♀' : '♂';
  
  const genderBadge = h('span', {
    class: `strip-avatar-gender strip-avatar-gender--${gender}`,
    style: `position:absolute; bottom:-2px; right:-2px; width:14px; height:14px; border-radius:50%; background:${genderColor}; color:#ffffff; font-size:9.5px; font-weight:900; display:flex; align-items:center; justify-content:center; border:1.5px solid #1a0e09; box-shadow:0 1px 3px rgba(0,0,0,0.6); line-height:1; pointer-events:none; z-index:3;`
  }, [genderSymbol]);

  const avatarEl = h('span', { class: 'strip-avatar-wrap', style: 'position:relative; display:inline-flex; align-items:center; flex-shrink:0; margin-right:4px;' }, [
    h('span', { class: 'strip-avatar', 'data-seat': String(seat), html: avatarHtml }),
    genderBadge
  ]);
  let arenaOpp = null;
  try { arenaOpp = JSON.parse(localStorage.getItem('chitplay.arena.opponent') || 'null'); } catch {}
  const li = h('li', { class: x.on ? 'on' : '', style: `--who:${x.color}; cursor:pointer;`, onclick: () => playerCard(seat) }, [
    avatarEl,
    h('div', { class: 'strip-info', style: 'display:inline-flex; flex-direction:column; justify-content:center; min-width:0; overflow:hidden; flex:1;' }, [
      h('strong', {}, [x.name]),
      h('span', {}, [x.text])
    ])
  ]);
  const addStripBadge = () => {
    if (li.querySelector('.strip-cpf-badge')) return;
    li.append(h('span', {
      class: 'strip-cpf-badge',
      title: 'Shining CPF Badge',
      style: 'margin-left:auto; flex:none; width:22px; height:22px; border-radius:50%; background:#130b2c; border:1.5px solid #fde047; display:flex; align-items:center; justify-content:center; box-shadow:0 0 10px rgba(56,189,248,.85);'
    }, [h('img', { src: _cpfBadgeImgUri, alt: 'CPF', style: 'width:16px; height:16px; display:block;' })]));
  };
  if (checkPlayerCpfBadge(pl, me, arenaOpp)) {
    addStripBadge();
  } else if (me) {
    import('../app/firebase.js?v=20261124-0040').then(async fb => {
      const u = fb.currentUser?.() || await fb.ready?.().catch(() => null);
      if (!u?.uid) return;
      const v = await fb.loadCpfVault?.(u.uid).catch(() => null);
      if (v && Number(v.totalInfluenceCpf || 0) >= 100) {
        try {
          localStorage.setItem('chitplay.cpf.vault', JSON.stringify(v));
          localStorage.setItem('chitplay.my.cpfBadge', '1');
        } catch {}
        _infUidCache.set('__me__', true);
        addStripBadge();
      }
    }).catch(() => {});
  } else {
    const ouid = plAcct?.uid || pl?.uid;
    const ocp = plAcct?.cpid || pl?.cpid;
    if (ouid || ocp) {
      import('../app/firebase.js?v=20261124-0040').then(async fb => {
        const u = (ouid && !/^CP\d{8}$/i.test(String(ouid)))
          ? await fb.userById?.(ouid).catch(() => null)
          : (ocp ? await fb.findByCpid?.(ocp).catch(() => null) : null);
        if (u?.isInfluencer) {
          _infUidCache.set((ouid && !/^CP\d{8}$/i.test(String(ouid))) ? ouid : String(ocp).toUpperCase(), true);
          addStripBadge();
        }
      }).catch(() => {});
    }
  }
  return li;
})) : null);
/**
 * The app: tap a player's card in a game to see who they are: face, name, country flag, ♂/♀ and the
 * mic mark; people with a ChitPlay account also show their ID, with Add friend and Report.
 */
function playerCard(seat) {
  const players = match?.players || guestState?.players || [];
  const p = players[seat];
  if (!p) return;
  document.querySelector('.pcard')?.remove();
  const me = isMe(seat);
  const a = p.acct || (me ? myAcct() : null);
  const mine = myAcct();
  if (a && !me) profile.noteRivals([{ name: p.name, weekly: p.weekly ?? 0, cpid: a.cpid, country: a.country, gender: a.gender }]);
  const gender = a?.gender || (p.look?.gender === 'f' ? 'f' : 'm');
  const mark = genderMark(gender);
  const flag = flagOf(a?.country || mine?.country || '');
  const note = h('p', { class: 'pcard__note', role: 'status' });

  let myFriends = [];
  let mySentReqs = [];
  try { myFriends = JSON.parse(localStorage.getItem('chitplay.friends.local') || '[]'); } catch {}
  try { mySentReqs = JSON.parse(localStorage.getItem('chitplay.requests.sent') || '[]'); } catch {}
  const isAlreadyFriend = myFriends.some(f => (a?.cpid && f.cpid === a.cpid) || (a?.uid && f.uid === a.uid) || (f.name && f.name.toLowerCase() === p.name.toLowerCase()));
  const isPendingSent = mySentReqs.some(f => (a?.cpid && f.cpid === a.cpid) || (a?.uid && f.uid === a.uid) || (f.name && f.name.toLowerCase() === p.name.toLowerCase()));

  const add = !me ? (isAlreadyFriend
    ? h('span', { class: 'btn', style: 'border-color:#4ade80; color:#4ade80; pointer-events:none;' }, ['✓ Friends'])
    : isPendingSent
      ? h('span', { class: 'btn', style: 'border-color:#fbbf24; color:#fde047; pointer-events:none;' }, ['⏳ Pending'])
      : h('button', { type: 'button', class: 'btn primary', onclick: async (e) => {
          const b = e.currentTarget; b.disabled = true;
          b.textContent = '⏳ Pending';
          note.textContent = `Friend request sent to ${p.name}!`;
          await sendInGameFriendRequest({
            name: p.name,
            seat: seat,
            cpid: a?.cpid || p.cpid || ('CP' + (29100000 + seat)),
            uid: a?.uid || p.uid || (p.isBot ? `bot_${p.name.toLowerCase().replace(/\s+/g, '_')}` : ''),
            photo: oppPhoto,
            gender: gender,
            country: a?.country || p.country || 'IN',
            isBot: !!(p.isBot || p.kind === 'bot' || a?.uid?.startsWith('bot_') || !a)
          });
        } }, ['➕ Add friend'])) : null;

  const unfriend = a && !me && isAlreadyFriend ? h('button', { type: 'button', class: 'btn', style: 'color:#ffb74d;', onclick: async () => {
    const ok = await showChitPlayConfirm({
      title: `Unfriend ${p.name}?`,
      text: `Remove ${p.name} from your friends list?`,
      icon: '💔',
      confirmText: 'Unfriend',
      danger: true,
    });
    if (!ok) return;
    try {
      const updated = myFriends.filter(f => !((a?.cpid && f.cpid === a.cpid) || (a?.uid && f.uid === a.uid) || (f.name && f.name.toLowerCase() === p.name.toLowerCase())));
      localStorage.setItem('chitplay.friends.local', JSON.stringify(updated));
    } catch {}
    note.textContent = `💔 ${p.name} removed from friends`;
    setTimeout(() => card.remove(), 1000);
  } }, ['💔 Unfriend']) : null;

  const report = a && !me ? h('button', { type: 'button', class: 'btn', onclick: async () => {
    const ok = await showChitPlayConfirm({
      title: `Report & Block ${p.name}?`,
      text: `Report ${p.name} for inappropriate behavior and block them automatically?`,
      icon: '🚩',
      confirmText: 'Report & Block',
      danger: true,
    });
    if (!ok) return;
    let resolvedUid = a?.uid || '';
    try {
      const fb = await import('../app/firebase.js?v=20261124-0040');
      if (!resolvedUid && a?.cpid) {
        const who = await fb.findByCpid(a.cpid).catch(() => null);
        if (who?.uid) resolvedUid = who.uid;
      }
    } catch {}
    import('../app/admin.js').then(m => m.openTypedReportModal({
      targetUid: resolvedUid,
      targetCpid: a?.cpid || '',
      targetName: p.name,
      context: `game:${G?.slug || ''}`,
      onSubmitted: async () => {
        if (a?.cpid) {
          const ps = await import('../app/peer-social.js?v=20261124-0040');
          ps.blockUser(a.cpid, p.name, resolvedUid);
        }
        note.textContent = '✓ Player reported and blocked.';
        setTimeout(() => card.remove(), 900);
      }
    }));
  } }, ['🚩 Report']) : null;

  const oppPhoto = resolveSeatPhoto(p, me);
  const quickEmojis = ['👍', '😂', '🔥', '😎', '👏', '😱'];
  const quickBlock = !me ? h('div', { style: 'width:100%; margin-top:8px; display:flex; flex-direction:column; gap:6px;' }, [
    h('div', { style: 'display:flex; justify-content:center; gap:6px;' }, quickEmojis.map(em => h('button', {
      type: 'button',
      style: 'font-size:20px; padding:4px 8px; border-radius:10px; border:1px solid rgba(255,255,255,.18); background:rgba(255,255,255,.08); cursor:pointer;',
      onclick: () => { card.remove(); sendEmoji(em, seat); }
    }, [em]))),
    lines.length ? h('div', { style: 'display:flex; flex-wrap:wrap; justify-content:center; gap:5px; max-height:92px; overflow:auto;' }, lines.map((line, i) => h('button', {
      type: 'button',
      class: 'btn',
      style: 'padding:5px 9px; font-size:11.5px; margin:0;',
      onclick: () => { card.remove(); sendTalk(i); }
    }, [line]))) : null,
  ]) : null;
  const card = h('div', { class: 'pcard', role: 'dialog', 'aria-label': `${p.name}` , onclick: (e) => { if (e.target === card) card.remove(); } }, [
    h('div', { class: 'pcard__box' }, [
      h('span', { class: 'pcard__face', html: faceHtml(portraitSvg(me ? profile.look : p.look || lookFor(p.name)), oppPhoto, me) }),
      h('strong', { class: 'pcard__name' }, [`${flag} ${me ? `${myName()} (you)` : p.name} `, h('span', { style: `color:${mark.color}`, 'aria-label': mark.label }, [mark.icon])]),
      a ? h('small', { class: 'pcard__id' }, [`ID ${a.cpid}`]) : null,
      note,
      quickBlock,
      h('div', { class: 'pcard__acts' }, [add, unfriend, report, btn('Close', () => card.remove())].filter(Boolean)),
    ]),
  ]);
  document.body.append(card);
}
function paintPanel(p, ctx, send, view) {
  if (G?.slug === 'color-clash' && view) {
    const colourName = { R: 'RED', G: 'GREEN', B: 'BLUE', Y: 'YELLOW' };
    const colourDot = { R: '🔴', G: '🟢', B: '🔵', Y: '🟡' };
    const activeName = ctx.names?.[ctx.active[0]] || 'Opponent';
    const lastName = view.by == null ? '' : (view.by === ctx.me ? 'You' : ctx.names?.[view.by] || 'Opponent');
    const topName = view.top?.[0] === 'W' ? (view.top === 'W4' ? 'Rainbow +4' : 'Rainbow') : `${colourName[view.top?.[0]] || ''} ${view.top?.slice(1).replace('S', 'Skip').replace('T', 'Reverse').replace('D', '+2') || ''}`.trim();
    p = {
      ...p,
      title: ctx.mine ? '🟢 YOUR TURN — PLAY A MATCHING CARD' : `⏳ ${activeName.toUpperCase()} IS PLAYING`,
      lead: `ACTIVE COLOR ${colourDot[view.colour] || '⚪'} ${colourName[view.colour] || 'Any'}  ·  TOP CARD ${topName}${lastName ? `  ·  LAST: ${lastName}` : ''}`,
      hiddenOnWait: false,
    };
  }
  lastStrip = p.players || null;
  const play = (i) => () => send(ctx.legal[i]);
  const cards = (p.buttons || []).filter(b => b.card);
  const plain = (p.buttons || []).filter(b => !b.card);
  const boardPickIndices = board?.pickIndices;
  const directTicTacToeInput = G?.slug === 'tic-tac-toe' && boardPickIndices?.size > 0;
  const pickIndices = TOUCH_INPUT || directTicTacToeInput ? boardPickIndices : null;
  const boardChoices = pickIndices ? plain.filter(b => pickIndices.has(b.i)) : [];
  const boardChoiceIndices = new Set(boardChoices.map(b => b.i));
  const panelChoices = plain.filter(b => !boardChoiceIndices.has(b.i));
  const inHand = new Set(cards.map(b => b.card));
  const rest = (p.hand || []).filter(c => !inHand.has(c));
  const choiceGrid = (choices, alternative = false) => choices.length
    ? h('div', { class: `${choices.every(b => b.label.length <= 2) ? 'grid tiny' : p.compact ? 'grid compact' : 'grid'}${alternative ? ' grid--board-alternative' : ''}${G?.slug === 'color-clash' ? ' cc-actions' : ''}` }, choices.map(b => btn(b.label, play(b.i), `${b.primary ? 'primary' : ''}${b.wide ? ' wide' : ''}${b.hot ? ' hot' : ''}${/^pass$/i.test(b.label) ? ' cc-pass' : /^draw\b/i.test(b.label) ? ' cc-draw' : /^take\b/i.test(b.label) ? ' cc-take' : ''}`)))
    : null;
  const rawTitle = p.title || '';
  const title = ctx.mine && /^your turn:\s*/i.test(rawTitle)
    ? rawTitle.replace(/^your turn:\s*/i, '').replace(/^./, c => c.toUpperCase())
    : rawTitle;
  // Chess in the app, as Chess.com lays it out: the other player's bar above the board, yours below it
  const bars = G?.slug === 'chess' && APP_CARDS && p.chess ? chessBars(p, view, ctx) : null;
  const isLudoDock = G?.slug === 'ludo' && APP_CARDS;
  const isChessDock = !!(G?.slug === 'chess' && APP_CARDS && bars);
  const isColorClashDock = G?.slug === 'color-clash' && APP_CARDS;
  const chessHudEl = () => {
    const meSeat = ctx.me >= 0 && ctx.me <= 1 ? ctx.me : 0;
    const oppSeat = 1 - meSeat;
    const oppFirst = (ctx.names?.[oppSeat] || 'Rival').split(' ')[0];
    const clkParam = params.get('clock') || '';
    const modeTag = clkParam === '1+0' ? '🔥 BULLET 1m'
      : clkParam === '3+0' || clkParam === '3+2' ? `⚡ BLITZ ${clkParam}`
      : clkParam === '5+0' ? '⚡ BLITZ 5m'
      : clkParam === '10+0' ? '⏱ RAPID 10m'
      : view?.clock ? '⏱ TIMED' : '👑 CLASSIC';
    const moveNum = Math.floor((view?.san?.length || 0) / 2) + 1;
    const inCheck = !!(view?.check && !view?.end);
    const myInCheck = inCheck && view?.p === meSeat;
    const midText = myInCheck
      ? '⚠️ CHECK · Protect King!'
      : inCheck
        ? '⚔️ CHECK!'
        : ctx.mine
          ? `Move ${moveNum} · Your Turn`
          : `Move ${moveNum} · ${oppFirst}'s Turn`;
    const turnTag = myInCheck
      ? { text: '🚨 CHECK!', cls: 'is-lose' }
      : view?.p === 0
        ? { text: '♔ White', cls: 'is-even' }
        : { text: '♚ Black', cls: 'is-even' };
    return h('div', { class: 'chess-hud chess-hud--slim' }, [
      h('div', { class: 'ludo-hud__top' }, [
        h('span', { class: 'ludo-hud__mode' }, [modeTag]),
        h('span', { class: `ludo-hud__mid${myInCheck ? ' is-check' : ''}` }, [midText]),
        h('span', { class: `ludo-hud__lead ${turnTag.cls}` }, [turnTag.text]),
      ]),
    ]);
  };
  const chessDockBarEl = () => {
    const showHintBtn = !shown?.result && canUndo() && ctx.mine && LEVEL !== 'hard';
    const showUndoBtn = !shown?.result && canUndo() && match?.history?.length;
    const is2d = document.documentElement.dataset.view === '2d';
    const moveArea = view?.san?.length
      ? moveList(view.san)
      : h('span', { class: 'chess-dock__prompt' }, [
          view?.check ? '⚠️ King in Check!' : ctx.mine ? '👆 Tap a piece to move' : `⏳ Waiting for ${(ctx.names?.[1 - (ctx.me >= 0 ? ctx.me : 0)] || 'Rival').split(' ')[0]}…`,
        ]);
    return h('div', { class: 'chess-dock__bar' }, [
      h('div', { class: 'chess-dock__moves' }, [moveArea]),
      h('div', { class: 'chess-dock__acts' }, [
        h('button', {
          type: 'button',
          class: `chess-act chess-act--view${is2d ? ' is-on' : ''}`,
          title: is2d ? 'Switch to 3D board' : 'Switch to 2D icons',
          'aria-label': is2d ? 'Switch to 3D view' : 'Switch to 2D view',
          onclick: () => {
            audioManager.play('select');
            const next = document.documentElement.dataset.view === '2d' ? '3d' : '2d';
            document.documentElement.dataset.view = next;
            try { localStorage.setItem('chitplay.view', next); } catch {}
            dispatchEvent(new Event('chitplay:view'));
            if (shown) paintPanel(Logic.ui(shown.view, shown.ctx), shown.ctx, shown.send, shown.view);
          },
        }, [is2d ? '3D' : '2D']),
        showHintBtn ? (ctx.hinting
          ? h('button', { type: 'button', class: 'chess-act is-on', title: 'Show all moves', onclick: () => { audioManager.play('button'); unhint(); } }, ['All'])
          : h('button', { type: 'button', class: 'chess-act', title: 'Hint', 'aria-label': 'Hint', onclick: () => { audioManager.unlock(); hint(); } }, ['💡'])) : null,
        showUndoBtn ? h('button', { type: 'button', class: 'chess-act', title: 'Undo', 'aria-label': 'Undo', onclick: () => { audioManager.unlock(); undo(); } }, ['↩']) : null,
        trollBar(ctx, null),
      ]),
    ]);
  };
  const ludoWinChances = (v) => {
    const n = v?.n || (p.players || []).length || 2;
    const raw = [];
    const style = v?.style || 'normal';
    const timeFrac = v?.deadline && v?.limitMs
      ? Math.max(0.08, Math.min(1, (v.deadline - Date.now()) / v.limitMs))
      : 0.5;
    for (let i = 0; i < n; i++) {
      const toks = v?.t?.[i] || [];
      const gone = (v?.out || []).includes(i);
      if (gone) { raw.push(-999); continue; }
      if (v?.won === i) { raw.push(999); continue; }
      if (style === 'moves') {
        const pts = Number(v?.points?.[i] || 0);
        const left = Math.max(0, 10 - (v?.used?.[i] || 0));
        // Current points + expected value of remaining rolls + slight proximity bonus
        const nearHome = toks.reduce((a, pos) => a + (pos >= 45 && pos < 56 ? (pos - 44) * 0.45 : 0), 0);
        raw.push(pts + left * 3.6 + nearHome);
      } else if (style === 'score') {
        const pts = Number(v?.points?.[i] || 0);
        const nearHome = toks.reduce((a, pos) => a + (pos >= 45 && pos < 56 ? (pos - 44) * 0.5 : 0), 0);
        raw.push(pts + nearHome);
      } else if (style === 'quick') {
        const bestPos = Math.max(0, ...toks.map(pos => (pos < 0 ? 0 : pos)));
        const activeCnt = toks.filter(pos => pos >= 0).length;
        raw.push(bestPos * 1.45 + activeCnt * 3);
      } else {
        const prog = toks.reduce((a, pos) => a + (pos === 56 ? 84 : pos >= 0 ? pos + 8 : 0), 0);
        raw.push(prog);
      }
    }
    // Temperature controls sensitivity: early in match stays balanced, late in match reflects real lead
    const temp = style === 'moves' ? 14 : style === 'score' ? Math.max(10, 10 + timeFrac * 26) : style === 'quick' ? 16 : 42;
    const finite = raw.filter(x => x > -500 && x < 500);
    const maxV = finite.length ? Math.max(...finite) : 0;
    const weights = raw.map(x => (x <= -500 ? 0.001 : x >= 500 ? 1000 : Math.exp((x - maxV) / temp)));
    const sum = weights.reduce((a, b) => a + b, 0) || 1;
    let pcts = weights.map(w => Math.max(3, Math.min(97, Math.round((w / sum) * 100))));
    const diff = 100 - pcts.reduce((a, b) => a + b, 0);
    if (pcts.length) pcts[0] = Math.max(1, pcts[0] + diff);
    return pcts;
  };
  const ludoHudEl = () => {
    const pls = p.players || [];
    const style = view?.style || 'normal';
    const pcts = ludoWinChances(view);
    const meIdx = ctx.me >= 0 && ctx.me < pls.length ? ctx.me : 0;
    const myPct = pcts[meIdx] ?? 50;
    const bestOther = Math.max(0, ...pcts.filter((_, i) => i !== meIdx));
    const leadDiff = myPct - bestOther;
    const leadInfo = leadDiff >= 8
      ? { text: '🔥 Leading', cls: 'is-win' }
      : leadDiff <= -8
        ? { text: '⚡ Catch Up', cls: 'is-lose' }
        : { text: '⚔️ Close!', cls: 'is-even' };

    let modeTag = '👑 CLASSIC';
    let midEl = null;
    if (style === 'moves') {
      modeTag = '⚡ 10 MOVES';
      const myLeft = Math.max(0, 10 - (view?.used?.[meIdx] || 0));
      const myPts = view?.points?.[meIdx] || 0;
      const oppPts = pls.length === 2 ? (view?.points?.[1 - meIdx] || 0) : Math.max(0, ...pls.map((_, i) => (i === meIdx ? 0 : (view?.points?.[i] || 0))));
      midEl = h('span', { class: 'ludo-hud__mid' }, [
        h('b', {}, [`${myLeft} left`]),
        ` · ${myPts} vs ${oppPts} pts`,
      ]);
    } else if (style === 'score') {
      modeTag = '⏱ SCORE';
      const leftMs = view?.deadline ? Math.max(0, (paused && match?.pausedAt ? view.deadline - match.pausedAt : view.deadline - Date.now())) : (view?.limitMs || 300000);
      const m = Math.floor(leftMs / 60000), sec = Math.floor((leftMs % 60000) / 1000);
      const myPts = view?.points?.[meIdx] || 0;
      const oppPts = pls.length === 2 ? (view?.points?.[1 - meIdx] || 0) : Math.max(0, ...pls.map((_, i) => (i === meIdx ? 0 : (view?.points?.[i] || 0))));
      midEl = h('span', { class: 'ludo-hud__mid' }, [
        h('b', { class: `ludo-hud__clock${leftMs < 60000 ? ' is-hurry' : ''}` }, [`⏱ ${m}:${String(sec).padStart(2, '0')}`]),
        ` · ${myPts} vs ${oppPts} pts`,
      ]);
    } else if (style === 'quick') {
      modeTag = '🚀 QUICK';
      const myBest = Math.round((Math.max(0, ...(view?.t?.[meIdx] || []).map(x => (x < 0 ? 0 : x))) / 56) * 100);
      midEl = h('span', { class: 'ludo-hud__mid' }, [
        h('b', {}, ['1st Home Wins']),
        ` · ${myBest}%`,
      ]);
    } else {
      const myHome = (view?.t?.[meIdx] || []).filter(x => x === 56).length;
      midEl = h('span', { class: 'ludo-hud__mid' }, [
        h('b', {}, ['4 Home Wins']),
        ` · 🏠 ${myHome}/4`,
      ]);
    }

    const segOrder = pls.length === 2 ? [meIdx, 1 - meIdx] : pls.map((_, i) => i);
    const barSegs = segOrder.map((i) => h('span', {
      class: 'ludo-win__seg',
      style: `width:${pcts[i] || 0}%; background:${pls[i]?.color || '#1e88e5'};`,
    }));

    const labels = pls.length === 2
      ? [
          h('span', { class: 'ludo-win__lbl', style: `--c:${pls[meIdx]?.color || '#1e88e5'};` }, [
            h('i', { class: 'ludo-win__dot' }), `You `, h('b', {}, [`${pcts[meIdx]}%`]),
          ]),
          h('div', { class: 'ludo-win__bar', role: 'meter', 'aria-label': `Win chance ${pcts[meIdx]}%` }, barSegs),
          h('span', { class: 'ludo-win__lbl ludo-win__lbl--r', style: `--c:${pls[1 - meIdx]?.color || '#22a552'};` }, [
            h('b', {}, [`${pcts[1 - meIdx]}%`]), ` ${(pls[1 - meIdx]?.name || 'Rival').split(' ')[0]}`, h('i', { class: 'ludo-win__dot' }),
          ]),
        ]
      : [
          h('div', { class: 'ludo-win__bar ludo-win__bar--multi' }, barSegs),
          h('div', { class: 'ludo-win__multi' }, pls.map((pl, i) => h('span', { class: 'ludo-win__chip', style: `--c:${pl.color || '#1e88e5'};` }, [
            h('i', { class: 'ludo-win__dot' }), `${i === meIdx ? 'You' : (pl.name || `P${i + 1}`).split(' ')[0]} `, h('b', {}, [`${pcts[i]}%`]),
          ]))),
        ];

    const hudNode = h('div', { class: 'ludo-hud' }, [
      h('div', { class: 'ludo-hud__top' }, [
        h('span', { class: 'ludo-hud__mode' }, [modeTag]),
        midEl,
        h('span', { class: `ludo-hud__lead ${leadInfo.cls}` }, [leadInfo.text]),
      ]),
      h('div', { class: `ludo-win${pls.length > 2 ? ' ludo-win--multi' : ''}` }, labels),
    ]);
    lastLudoHud = hudNode;
    return hudNode;
  };
  const ludoDockEl = () => {
    const activePl = (p.players || []).find(pl => pl.on) || (p.players || [])[0];
    const whoColor = activePl?.color || '#1e88e5';
    const dieVal = Number.isInteger(p.die) && p.die >= 1 && p.die <= 6 ? p.die : 1;
    const canRoll = !!(ctx.mine && view?.die == null && ctx.legal?.length);
    const needToken = !!(ctx.mine && view?.die != null && ctx.legal?.length);
    const pipPos = {
      1: [[50, 50]],
      2: [[28, 28], [72, 72]],
      3: [[28, 28], [50, 50], [72, 72]],
      4: [[28, 28], [72, 28], [28, 72], [72, 72]],
      5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
      6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
    }[dieVal] || [[50, 50]];
    const dieSvg = `<svg viewBox="0 0 100 100" width="44" height="44" aria-hidden="true">
      <defs>
        <linearGradient id="ldbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#e8dec8"/></linearGradient>
      </defs>
      <rect x="4" y="4" width="92" height="92" rx="22" fill="url(#ldbg)" stroke="${dieVal === 6 ? '#f59e0b' : '#c8b896'}" stroke-width="5"/>
      ${pipPos.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="${dieVal === 1 ? 12 : 9}" fill="${dieVal === 1 ? '#e53935' : '#1e142e'}"/>`).join('')}
    </svg>`;
    const dieBtn = h('button', {
      type: 'button',
      class: `ludo-king-die${canRoll ? ' is-ready' : ''}${dieVal === 6 && !canRoll ? ' is-six' : ''}`,
      style: `--ludo-col:${whoColor};`,
      disabled: !canRoll,
      'aria-label': canRoll ? 'Roll dice' : `Dice shows ${dieVal}`,
      onclick: () => {
        if (!canRoll) return;
        audioManager.unlock();
        dieBtn.classList.add('is-rolling');
        try { navigator.vibrate?.(18); } catch {}
        play(0)();
      },
      html: `${dieSvg}${canRoll ? '<span class="ludo-king-die__tag">ROLL</span>' : ''}`,
    });
    const oppFirst = (activePl?.name || 'Rival').split(' ')[0];
    const statusText = canRoll
      ? (view?.note?.kind === 'capture' ? 'Bonus Roll!' : view?.note?.kind === 'home' ? 'Home Bonus!' : 'Your Turn')
      : needToken
        ? (view?.die === 6 ? 'Move 6!' : `Move ${dieVal}`)
        : `${oppFirst}'s Turn`;
    const subLine = needToken
      ? 'Tap glowing token'
      : canRoll
        ? 'Tap dice to roll'
        : (view?.die != null ? `Rolled ${dieVal} · moving` : 'Rolling…');
    const livesEl = p.lives ? h('div', { class: 'ludo-king-lives', 'aria-label': `Lifelines: ${p.lives.of - p.lives.lost} of ${p.lives.of}` },
      Array.from({ length: p.lives.of }, (_, i) => h('i', { class: i < p.lives.of - p.lives.lost ? 'on' : 'lost' }))
    ) : null;
    const chatOnlyBar = trollBar(ctx, null);
    return h('div', { class: 'ludo-king-dock', style: `--ludo-col:${whoColor};` }, [
      h('div', { class: 'ludo-king-dock__bar', 'aria-hidden': 'true' }),
      h('div', { class: 'ludo-king-dock__info' }, [
        h('div', { class: 'ludo-king-dock__head' }, [
          h('span', { class: 'ludo-king-dock__dot', 'aria-hidden': 'true' }),
          h('div', { class: 'ludo-king-dock__status' }, [statusText]),
          h('span', { class: 'ludo-king-timer', hidden: true }),
        ]),
        subLine ? h('small', { class: 'ludo-king-dock__sub' }, [subLine]) : null,
        livesEl,
      ]),
      dieBtn,
      h('div', { class: 'ludo-king-dock__side' }, [chatOnlyBar]),
    ]);
  };
  const clashHudEl = () => {
    const colourDot = { R: '🔴', G: '🟢', B: '🔵', Y: '🟡' };
    const colourName = { R: 'RED', G: 'GREEN', B: 'BLUE', Y: 'YELLOW' };
    const actor = ctx.active[0];
    const actorName = actor === ctx.me ? 'Your turn' : `${ctx.names?.[actor] || 'Opponent'}’s turn`;
    const action = ctx.mine ? 'Choose a glowing card' : 'Waiting for opponent';
    return h('div', { class: `cc-hud${ctx.mine ? ' cc-hud--mine' : ''}` }, [
      h('div', { class: 'cc-hud__turn' }, [
        h('strong', {}, [ctx.mine ? '🟢 YOUR TURN' : `⏳ ${actorName.toUpperCase()}`]),
        h('span', {}, [action]),
      ]),
      h('div', { class: 'cc-hud__meta' }, [
        h('span', { class: 'cc-hud__color', style: `--cc:${({ R: '#ff6b5b', G: '#5be37d', B: '#59a8ff', Y: '#ffd23f' })[view?.colour] || '#fff'};` }, [
          h('i'), `${colourDot[view?.colour] || ''} ${colourName[view?.colour] || 'ANY'} COLOR`,
        ]),
        h('span', { class: 'cc-hud__round' }, [`ROUND ${view?.round || 1}`]),
      ]),
    ]);
  };
  const kids = isLudoDock ? [
    clockRow(view, ctx),
    stripOf(p.players),
    ludoHudEl(),
    ludoDockEl(),
    choiceGrid(boardChoices, true),
  ] : isChessDock ? [
    bars.top,
    chessHudEl(),
    bars.mine,
    chessDockBarEl(),
    choiceGrid(boardChoices, true),
  ] : isColorClashDock ? [
    stripOf(p.players),
    clashHudEl(),
    p.between ? h('p', { class: 'lead cc-round-lead' }, [p.lead]) : null,
    panelChoices.length ? choiceGrid(panelChoices) : null,
    fanCards(p.hand) ? fanHand(p.hand, cards, play, ctx.mine, ctx.mine && !cards.length && ctx.legal.some(m => m.draw) ? 'No matching card · tap DRAW' : '') : null,
    trollBar(ctx),
  ] : p.hiddenOnWait ? [
    bars ? bars.top : clockRow(view, ctx),
    bars ? bars.mine : stripOf(p.players),
    p.dominoHand ? dominoHandEl(p.dominoHand, send) : null,
    APP_CARDS && fanCards(p.hand) ? fanHand(p.hand, cards, play, ctx.mine, '') : null,
    trollBar(ctx),
  ] : [
    bars ? bars.top : clockRow(view, ctx),
    bars ? bars.mine : stripOf(p.players),
    APP_CARDS && fanCards(p.hand) ? h('div', { class: `turn-banner ${ctx.mine && cards.length ? 'turn-banner--mine' : 'turn-banner--wait'}` }, [
      ctx.mine && cards.length ? '🟢 YOUR TURN · Tap a glowing card!' : (ctx.mine ? '👆 Tap deck to draw!' : '⏳ Opponent\'s Turn…')
    ]) : null,
    h('div', { class: 'head' }, [
      Number.isInteger(p.die) && p.die >= 1 && p.die <= 6 ? h('span', { class: 'dieface', 'aria-label': `Die shows ${p.die}` }, [String.fromCodePoint(0x2680 + p.die - 1)]) : null,
      h('h1', {}, [title]),
      // against the computer, in a game of skill: take your last move back
      !shown?.result && canUndo() && ctx.mine && LEVEL !== 'hard' ? (ctx.hinting
        ? h('button', { type: 'button', class: 'undobtn', title: 'Choose from every move again', onclick: () => { audioManager.play('button'); unhint(); } }, [say.allMoves])
        : h('button', { type: 'button', class: 'undobtn', title: 'Show a good move (H)', 'aria-label': 'Show a hint', onclick: () => { audioManager.unlock(); hint(); } }, [say.hint])) : null,
      !shown?.result && canUndo() && match.history?.length ? h('button', { type: 'button', class: 'undobtn', title: 'Take back your last move (Ctrl+Z)', 'aria-label': 'Undo your last move', onclick: () => { audioManager.unlock(); undo(); } }, [say.undo]) : null,
    ]),
    ctx.hinting ? h('p', { class: 'hintline' }, [say.hintLine]) : null,
    bars && view?.san?.length && !view.check ? moveList(view.san) : p.lead && !(APP_CARDS && p.rows) ? h('p', { class: 'lead' }, [p.lead]) : null,
    APP_CARDS && p.rows && p.rowHead ? scoreTable(p.rowHead, p.rows) : null,
    p.big ? h('div', { class: 'chit open' }, [h('span', { class: 'big' }, [p.big])]) : null,
    p.prompt ? h('div', { class: 'chit open unfold' }, [h('span', { class: 'prompt' }, [p.prompt])]) : null,
    p.hint ? h('p', { class: 'hint' }, [`Hint: ${p.hint}`]) : null,
    p.list?.length ? h('ul', { class: 'said' }, p.list.map(x => h('li', {}, [x]))) : null,
    p.lives ? h('div', { class: 'lives', role: 'img', 'aria-label': `Lifelines: ${p.lives.of - p.lives.lost} of ${p.lives.of} left` }, [h('span', {}, ['Lifelines']), ...Array.from({ length: p.lives.of }, (_, i) => h('i', { class: i < p.lives.of - p.lives.lost ? 'on' : 'lost' }))]) : null,
    p.bars ? h('ul', { class: 'bars' }, p.bars.map(b => h('li', { class: b.win ? 'win' : '' }, [h('span', {}, [b.label]), h('i', { style: `width:${Math.round((b.n / b.of) * 100)}%` }), h('strong', {}, [String(b.n)])]))) : null,
    p.input ? typedLine(p.input, send) : null,
    p.aim ? aimControls(ctx, send) : null,
    p.dominoHand ? dominoHandEl(p.dominoHand, send) : null,
    // the app: your whole hand as real cards in a fan (as card apps hold them), the ones you can play lifted
    ...(APP_CARDS && fanCards(p.hand) ? [] : [
      cards.length ? h('div', { class: 'hand' }, cards.map(b => cardButton(b.label, b.card, play(b.i), b.tint))) : null,
      p.tiles?.length ? h('div', { class: 'hand hand--idle', 'aria-label': 'Your other cards' }, p.tiles.map(t => h('span', { class: `card card--idle card--tint-${t.tint}` }, [t.label]))) : null,
      rest.length ? h('div', { class: 'hand hand--idle', 'aria-label': 'Your other cards' }, rest.map(c => cardChip(c))) : null,
    ]),
    choiceGrid(panelChoices),
    choiceGrid(boardChoices, true),
    // the fan goes last: cards are held at the bottom of the screen, under anything else to tap
    APP_CARDS && fanCards(p.hand) ? fanHand(p.hand, cards, play, ctx.mine, ctx.mine && !cards.length && ctx.legal.some(m => m.draw) ? `👆 No match: tap the deck to draw${boardChoices.some(b => ctx.legal[b.i]?.draw) ? '' : ' (the button above)'}` : '') : null,
    trollBar(ctx, p.footerDice && ctx.mine && ctx.legal?.length ? play(0) : null),
  ];
  show(topBar(G), h('section', { class: `panel panel--play${p.compact ? ' panel--tight' : ''}${p.hiddenOnWait ? ' panel--wait' : ''}${isColorClashDock ? ' panel--clash' : ''}` }, kids));
  board?.aimOff();
  if (p.aim && selectedAim) board?.aim(ctx.me, selectedAim.x, selectedAim.a, selectedAim.p, false);
}
const RED = /[♥♦]/;
const DOM_PIPS = {
  0: [],
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};
const DOM_PIP_COL = ['', '#dc2626', '#15803d', '#1d4ed8', '#d97706', '#7c3aed', '#111827'];
let pickedDominoTile = null;
function dominoHalfEl(n) {
  const on = new Set(DOM_PIPS[n] || []);
  const col = DOM_PIP_COL[n] || '#111827';
  return h('span', { class: 'dom-half' }, Array.from({ length: 9 }, (_, i) =>
    h('i', { class: `dom-pip${on.has(i) ? ' on' : ''}`, style: on.has(i) ? `background:${col}` : '' })
  ));
}
function dominoHandEl(dh, send) {
  const { tiles = [], legal = [], leftEnd, rightEnd, mine } = dh;
  if (!tiles.length) return null;
  const movesByTile = new Map();
  if (mine) {
    legal.forEach((m) => {
      if (!m.tile) return;
      if (!movesByTile.has(m.tile)) movesByTile.set(m.tile, []);
      movesByTile.get(m.tile).push(m);
    });
  }
  if (!mine || !movesByTile.has(pickedDominoTile) || (movesByTile.get(pickedDominoTile)?.length || 0) < 2) {
    pickedDominoTile = null;
  }
  const wrap = h('div', { class: 'dom-wrap' });
  const endBar = h('div', { class: 'dom-endpick', hidden: true });
  const rack = h('div', { class: 'dom-rack', role: 'group', 'aria-label': 'Your domino tiles' });

  const renderRack = () => {
    const dualMoves = pickedDominoTile ? movesByTile.get(pickedDominoTile) : null;
    if (dualMoves && dualMoves.length >= 2) {
      endBar.hidden = false;
      const mL = dualMoves.find(m => m.side === 'L') || dualMoves[0];
      const mR = dualMoves.find(m => m.side === 'R') || dualMoves[1];
      endBar.replaceChildren(
        h('span', { class: 'dom-endpick__lbl' }, ['Place on:']),
        h('button', { type: 'button', class: 'dom-endpick__btn dom-endpick__btn--l', onclick: () => { pickedDominoTile = null; audioManager.play('place'); send(mL); } }, [`◀ Left (${leftEnd})`]),
        h('button', { type: 'button', class: 'dom-endpick__btn dom-endpick__btn--r', onclick: () => { pickedDominoTile = null; audioManager.play('place'); send(mR); } }, [`Right (${rightEnd}) ▶`]),
      );
    } else {
      endBar.hidden = true;
    }

    rack.replaceChildren(...tiles.map((id) => {
      const [a, b] = id.split('-').map(Number);
      const ms = movesByTile.get(id) || [];
      const playable = mine && ms.length > 0;
      const selected = pickedDominoTile === id;
      return h('button', {
        type: 'button',
        class: `dom-tile${playable ? ' is-playable' : ' is-idle'}${selected ? ' is-selected' : ''}`,
        disabled: !playable,
        'aria-label': `Domino ${a} and ${b}`,
        onclick: () => {
          if (!playable) return;
          if (ms.length === 1) {
            pickedDominoTile = null;
            audioManager.play('place');
            send(ms[0]);
          } else {
            audioManager.play('select');
            pickedDominoTile = selected ? null : id;
            renderRack();
          }
        },
      }, [
        dominoHalfEl(a),
        h('span', { class: 'dom-div', 'aria-hidden': 'true' }),
        dominoHalfEl(b),
      ]);
    }));
  };
  renderRack();
  wrap.append(endBar, rack);
  return wrap;
}
const cardChip = (c) => {
  const text = `${c.slice(0, -1)}${{ S: '♠', H: '♥', D: '♦', C: '♣' }[c[c.length - 1]] || ''}`;
  return h('span', { class: `card card--idle${RED.test(text) ? ' card--red' : ''}` }, [text]);
};
/** A hand of ordinary playing cards (rank + suit codes, "10H", "AS")? Only those are fanned. */
const CARD_CODE = /^(10|[2-9TJQKA])[SHDC]$/;
/** Color Clash's own cards: colour + value ("G6", "RS"), or a Rainbow ("W", "W4"). */
const CLASH_CODE = /^([RGBY]([0-9]|S|T|D)|W4?)$/;
const fanCards = (hand) => Array.isArray(hand) && hand.length > 0 && (hand.every(c => CARD_CODE.test(String(c))) || hand.every(c => CLASH_CODE.test(String(c))));
const CLASH_LABEL = { S: '⊘', T: '⇄', D: '+2', W: '★', W4: '+4' };
const CLASH_COLOUR = { R: 'Red', G: 'Green', B: 'Blue', Y: 'Yellow' };
/**
 * Your hand, fanned like cards held in the hand: rank and suit in the corner and a big suit in the
 * middle. On your turn the cards you may play rise and glow and the rest dim; tap one to play it.
 * The fan squeezes to fit the screen however many cards there are.
 */
function fanHand(hand, playable, play, myTurn, stuck = '') {
  const SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' };
  const SUIT_WORD = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };
  // one card can be several moves (an eight in Crazy Eights: one for each suit it can call)
  const can = new Map();
  playable.filter(b => b.card).forEach((b) => { if (!can.has(b.card)) can.set(b.card, []); can.get(b.card).push(b); });
  const n = hand.length, mid = (n - 1) / 2;
  // room for the fan's tilt at both ends, so no card goes off the screen
  const width = Math.min(window.innerWidth, 520) - 76, cardW = 70;
  const step = n > 1 ? Math.min(40, (width - cardW) / (n - 1)) : 0;
  const tilt = Math.min(3.5, 26 / Math.max(1, n));
  const go = (el, b) => {
    const fan = el.closest('.fan');
    if (fan?.classList.contains('fan--sent')) return;
    fan?.classList.add('fan--sent');
    el.classList.add('fan__card--go');
    audioManager.play('card');
    setTimeout(play(b.i), 220);
  };
  // the suit an eight calls, or the colour a Rainbow calls: asked in a sheet of four big choices
  const askSuit = (el, moves) => {
    const colours = moves.some(b => /→\s*(Red|Green|Blue|Yellow)/.test(b.label));
    const sheet = h('div', { class: 'sheet suitpick', role: 'dialog', 'aria-modal': 'true', 'aria-label': colours ? 'Choose the colour' : 'Choose the suit', onclick: (e) => { if (e.target === sheet) sheet.remove(); } }, [
      h('div', { class: 'sheet__box' }, [
        h('h1', {}, [colours ? 'Choose the next colour' : 'Choose the next suit']),
        h('div', { class: 'suitpick__row' }, moves.map((b) => {
          if (colours) {
            const k = Object.keys(CLASH_COLOUR).find(x => new RegExp(`→\\s*${CLASH_COLOUR[x]}`).test(b.label)) || 'R';
            return h('button', { type: 'button', class: `suitpick__s suitpick__c suitpick__c--${k.toLowerCase()}`, 'aria-label': CLASH_COLOUR[k], onclick: () => { sheet.remove(); go(el, b); } }, [h('span', {}, ['●']), h('small', {}, [CLASH_COLOUR[k]])]);
          }
          const s = Object.keys(SUIT_WORD).find(k => new RegExp(SUIT_WORD[k], 'i').test(b.label)) || '';
          return h('button', { type: 'button', class: `suitpick__s${s === 'H' || s === 'D' ? ' suitpick__s--red' : ''}`, 'aria-label': SUIT_WORD[s] || b.label, onclick: () => { sheet.remove(); go(el, b); } }, [h('span', {}, [SUIT[s] || '?']), h('small', {}, [SUIT_WORD[s] || b.label])]);
        })),
      ]),
    ]);
    document.body.append(sheet);
  };
  const none = myTurn && !can.size;
  const cards = hand.map((c, i) => {
    const clash = CLASH_CODE.test(c) && !CARD_CODE.test(c);
    const moves = can.get(c);
    const off = i - mid;
    const style = `--x:${(off * step).toFixed(1)}px;--r:${(off * tilt).toFixed(2)}deg;--y:${(Math.abs(off) ** 2 * (tilt / 6)).toFixed(1)}px;z-index:${i + 1}`;
    let face, name, colourCls;
    if (clash) {
      // Color Clash: the card is its colour, with the value big in a white oval (a Rainbow is all four colours)
      const wild = c[0] === 'W', val = wild ? c : c.slice(1), text = CLASH_LABEL[val] ?? val;
      colourCls = ` fan__card--clash fan__card--c-${wild ? 'w' : c[0].toLowerCase()}`;
      face = [h('span', { class: 'fan__corner' }, [h('b', {}, [text])]), h('span', { class: 'fan__oval' }, [text])];
      name = wild ? (c === 'W4' ? 'Rainbow plus four' : 'Rainbow') : `${CLASH_COLOUR[c[0]]} ${text}`;
    } else {
      const rank = c.slice(0, -1).replace('T', '10'), suit = c[c.length - 1];
      colourCls = suit === 'H' || suit === 'D' ? ' fan__card--red' : '';
      face = [h('span', { class: 'fan__corner' }, [h('b', {}, [rank]), h('i', {}, [SUIT[suit]])]), h('span', { class: 'fan__pip' }, [SUIT[suit]])];
      name = `${rank} of ${SUIT_WORD[suit]}`;
    }
    const cls = `fan__card${colourCls}${moves ? ' fan__card--can' : myTurn && (can.size || stuck) ? ' fan__card--no' : ''}`;
    return moves
      ? h('button', { type: 'button', class: cls, style, 'aria-label': `Play ${name}`, onclick: (e) => { const el = e.currentTarget; if (moves.length > 1) askSuit(el, moves); else go(el, moves[0]); } }, face)
      : h('span', { class: cls, style, 'aria-hidden': 'true' }, face);
  });
  return h('div', { class: `fan${myTurn && can.size ? ' fan--turn' : (!myTurn ? ' fan--wait' : '')}${none && stuck ? ' fan--stuck' : ''}`, role: 'group', 'aria-label': 'Your cards' }, [
    // nothing in your hand can go: say what to do instead, over the cards
    none && stuck ? h('p', { class: 'fan__stuck' }, [stuck]) : null,
    ...cards,
  ]);
}
/** A score card (Call Break's round end, in the app): names down the side, the game's columns across. */
function scoreTable(head, rows) {
  const fmt = (x) => (typeof x === 'number' && x > 0 && head ? String(x) : x == null ? '–' : String(x));
  return h('table', { class: 'scard' }, [
    h('thead', {}, [h('tr', {}, [h('th', {}, ['']), ...head.map(t => h('th', {}, [t]))])]),
    h('tbody', {}, rows.map((r, i) => h('tr', { class: `${r.me ? 'scard--me' : ''}${i === 0 ? ' scard--top' : ''}` }, [
      h('td', {}, [`${i === 0 ? '👑 ' : ''}${r.name}`]),
      ...r.cells.map((c, k) => h('td', { class: k === r.cells.length - 2 ? (c < 0 ? 'scard--minus' : 'scard--plus') : '' }, [k === r.cells.length - 2 && c > 0 ? `+${c}` : fmt(c)])),
    ]))),
  ]);
}
function cardButton(label, code, onclick, tint) {
  return h('button', { type: 'button', class: `card${tint ? ` card--tint-${tint}` : RED.test(label) ? ' card--red' : ''}`, onclick: () => { audioManager.play('select'); onclick(); } }, [label]);
}
function typedLine(input, send) {
  const box = h('textarea', { maxlength: '90', rows: '2', placeholder: input.placeholder, 'aria-label': 'Your line' });
  return h('div', { class: 'typed' }, [box, btn(input.button, () => send({ line: box.value }), 'primary')]);
}
/** Carrom: where the striker sits, which way it goes, and how hard. */
function aimControls(ctx, send) {
  const forward = ctx.me === 0 ? -Math.PI / 2 : Math.PI / 2;
  selectedAim = selectedAim || { x: 0, a: forward, p: 0.65 };
  if (Math.abs(selectedAim.a - forward) > 1.5) selectedAim.a = forward;
  // the app shows the aim line only while the shot is pulled back (update(true)); the website always
  const appAim = true;
  const update = (line = !appAim) => {
    board?.aim(ctx.me, selectedAim.x, selectedAim.a, selectedAim.p, line);
    shareCarromAim(ctx.me, selectedAim, line);
  };
  const slider = (label, min, max, value, set) => h('label', { class: 'slider' }, [
    h('span', {}, [label]),
    h('input', { type: 'range', min, max, step: '0.01', value, oninput: (e) => { set(Number(e.target.value)); update(); } }),
  ]);
  // the Android app: no sliders, the finger on the board does it all (carromDrag below)
  if (true) {
    /* Android app: direct on-board touch/mouse aiming */
    // a new turn starts straight ahead at medium power (the last shot's aim would point anywhere)
    if (!carromTurn) { selectedAim.a = forward; selectedAim.p = 0.55; }
    carromTurn = { ctx, send, forward, update };
    carromDrag();
    update();
    // where the striker sits: a rail under the board with the striker on it, as Carrom Pool does
    // (from the player's side, right is right: seat 1 sees the board turned round)
    const flipX = ctx.me === 0 ? 1 : -1;
    const knob = h('span', { class: 'crail__knob', 'data-striker': selectedGameCosmetic('carrom', 'striker')?.style || 'classic' });   // looks like the striker on the board
    const place = () => { knob.style.left = `calc(28px + ${((selectedAim.x * flipX) / CARROM_X + 1) / 2} * (100% - 56px))`; };
    const rail = h('div', { class: 'crail', role: 'slider', 'aria-label': 'Striker position', 'aria-valuemin': '-62', 'aria-valuemax': '62' }, [h('span', { class: 'crail__track' }), knob]);
    let railId = null;
    const railAt = (e) => {
      const r = rail.getBoundingClientRect();
      const t = Math.max(0, Math.min(1, (e.clientX - r.left - 28) / Math.max(1, r.width - 56)));
      selectedAim.x = (t * 2 - 1) * CARROM_X * flipX;
      place();
      update(true);
    };
    rail.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      railId = e.pointerId;
      try { rail.setPointerCapture(railId); } catch { /* a pointer the browser no longer knows: the rail still follows it */ }
      rail.classList.add('crail--on');
      audioManager.haptic?.(8);
      railAt(e);
    });
    rail.addEventListener('pointermove', (e) => { if (e.pointerId === railId) railAt(e); });
    const railUp = (e) => { if (e.pointerId !== railId) return; railId = null; rail.classList.remove('crail--on'); };
    rail.addEventListener('pointerup', railUp);
    rail.addEventListener('pointercancel', railUp);
    place();
    return h('div', { class: 'aimbox' }, [
      rail,
      h('p', { class: 'aimhint' }, ['👈👉 Slide the striker on the rail · 🎯 then pull back from it on the board and let go to shoot']),
    ]);
  }
  // from the player's side of the board, "right" is always to their right
  const flip = ctx.me === 0 ? 1 : -1;
  return h('div', { class: 'aim' }, [
    slider('Striker', -0.62, 0.62, selectedAim.x * flip, (v) => { selectedAim.x = v * flip; }),
    slider('Aim', -1.25, 1.25, (selectedAim.a - forward) * flip, (v) => { selectedAim.a = forward + v * flip; }),
    slider('Power', 0.15, 1, selectedAim.p, (v) => { selectedAim.p = v; }),
    btn('Shoot!', () => { board?.aimOff(); send({ x: selectedAim.x, a: selectedAim.a, p: selectedAim.p }); }, 'primary'),
  ]);
}
/*
 * Carrom in the app, by finger: on your own baseline, slide sideways to place the striker; on the striker,
 * pull back like a slingshot (the further, the harder; the line shows where it goes) and let go to shoot.
 * Installed once; it acts only while the aim hint is on screen (this phone's shot).
 */
let carromTurn = null;          // { ctx, send, forward, update } for this phone's shot
let carromInstalled = false;
let lastCarromAimAt = 0;
function shareCarromAim(seat, aim, line = true) {
  if (!Number.isInteger(seat) || !aim || !room && !guest) return;
  const now = performance.now();
  if (now - lastCarromAimAt < 35 && line) return;
  lastCarromAimAt = now;
  const payload = { t: 'aim', seat, aim: { x: aim.x, a: aim.a, p: aim.p }, line: !!line };
  if (guest) guest.send(payload);
  else room?.broadcast(payload);
}
// for chrome://inspect: the table's world and the shot being aimed (non-enumerable, like window.__chitplay)
Object.defineProperty(window, '__chitplayTable', { value: { get world() { return world; }, get aim() { return selectedAim; }, get turn() { return carromTurn; } }, enumerable: false });
const CARROM_HALF = 1.7 / 2, CARROM_LINE = 0.72, CARROM_X = 0.62, CARROM_TURN = 1.25;
function carromDrag() {
  if (carromInstalled) return;
  carromInstalled = true;
  let drag = null;
  const at = (e) => {
    const p = world?.story?.boardPoint?.(e.clientX, e.clientY, 0.05);
    if (!p) return null;
    // Seat 1's board mesh (st.world) is rotated 180 deg around Y, while boardPoint returns unrotated boardRoot coords
    const flip = carromTurn?.ctx?.me === 1 ? -1 : 1;
    return { x: (p.x * flip) / CARROM_HALF, z: (p.z * flip) / CARROM_HALF };
  };
  const live = () => carromTurn && document.querySelector('.aimhint') && G?.slug === 'carrom';
  addEventListener('touchmove', (e) => { if (drag && live()) e.preventDefault(); }, { passive: false });
  addEventListener('pointerdown', (e) => {
    if (!live() || e.target.closest?.('.panel, .bar, .sheet, button, a, input')) return;
    const p = at(e);
    if (!p) return;
    const line = carromTurn.ctx.me === 0 ? CARROM_LINE : -CARROM_LINE;
    if (Math.hypot(p.x - selectedAim.x, p.z - line) < 0.36) drag = { kind: 'pull', id: e.pointerId, line, far: 0, el: e.target };
    else if (Math.abs(p.z - line) < 0.28) drag = { kind: 'slide', id: e.pointerId, el: e.target };
    else return;
    e.preventDefault();
    try { e.target?.setPointerCapture?.(e.pointerId); } catch {}
    document.body.classList.add('carrom-dragging');
    audioManager.haptic?.(8);
    if (drag.kind === 'slide') { selectedAim.x = Math.max(-CARROM_X, Math.min(CARROM_X, p.x)); carromTurn.update(true); }
  });
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id || !live()) return;
    e.preventDefault();
    const p = at(e);
    if (!p) return;
    if (drag.kind === 'slide') { selectedAim.x = Math.max(-CARROM_X, Math.min(CARROM_X, p.x)); carromTurn.update(true); return; }
    // the shot goes the other way from the pull, never backwards off your own line
    const dx = selectedAim.x - p.x, dz = drag.line - p.z;
    drag.far = Math.hypot(dx, dz);
    if (drag.far < 0.04) return;
    const f = carromTurn.forward;
    let turn = Math.atan2(dz, dx) - f;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    selectedAim.a = f + Math.max(-CARROM_TURN, Math.min(CARROM_TURN, turn));
    selectedAim.p = Math.max(0.15, Math.min(1, drag.far / 0.55));
    carromTurn.update(true);
    const hintEl = document.querySelector('.aimhint');
    if (hintEl) hintEl.textContent = `🎯 Power: ${Math.round(selectedAim.p * 100)}% — Release to shoot!`;
  });
  const lift = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    document.body.classList.remove('carrom-dragging');
    try { d.el?.releasePointerCapture?.(e.pointerId); } catch {}
    const hintEl = document.querySelector('.aimhint');
    if (hintEl) hintEl.textContent = '👈👉 Slide the striker on the rail · 🎯 then pull back from it on the board and let go to shoot';
    if (d.kind !== 'pull' || d.far < 0.06 || !live()) {
      if (d.kind === 'pull' && live()) carromTurn.update(false);   // no shot: the line goes again
      return;
    }
    audioManager.haptic?.(20);
    board?.aimOff();
    shareCarromAim(carromTurn.ctx.me, selectedAim, false);
    const t = carromTurn;
    carromTurn = null;
    t.send({ x: selectedAim.x, a: selectedAim.a, p: selectedAim.p });
  };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
}
/* ─── your chess level: everyone starts as a Beginner and climbs one level at a time (see chessLevelUp) ─── */
const CHESS_LEVELS = ['beginner', 'novice', 'intermediate', 'good', 'advanced', 'expert', 'master', 'grandmaster'];
/** A chess table waits longer: finding someone of your own level takes a little time. */
const publicWait = () => (G?.slug === 'chess' ? 60000 : PUBLIC_WAIT_MS);
const an = (word) => `${/^[AEIOU]/.test(word) ? 'an' : 'a'} ${word}`;
const CHESS_NAMES = ['Beginner', 'Novice', 'Intermediate', 'Good', 'Advanced', 'Expert', 'Master', 'Grandmaster'];
const chessName = (id) => CHESS_NAMES[CHESS_LEVELS.indexOf(id)] || 'Beginner';
function myChessLevel() {
  let v = null;
  try { v = localStorage.getItem('chitplay.chessLevel'); } catch {}
  return CHESS_LEVELS.includes(v) ? v : 'beginner';
}
/**
 * After a chess game you won, you climb one level at a time, the way rating ladders work:
 *  - beat a player of a higher level: up one level (never straight to theirs);
 *  - beat three players of your own level: up one level.
 * A level is never lost, so a bad day never takes away what you earned.
 */
const WINS_TO_CLIMB = 3;
function chessLevelUp(result, ctx) {
  if (G?.slug !== 'chess' || !match || ctx.me < 0 || ctx.pass || !result.winners?.includes(ctx.me)) return null;
  const loser = 1 - ctx.me, p = match.players[loser];
  const beaten = p?.kind === 'bot' ? match.s.level : p?.kind === 'guest' ? p.level : guestState.hostLevel;
  const was = myChessLevel();
  const at = CHESS_LEVELS.indexOf(was), them = CHESS_LEVELS.indexOf(beaten);
  if (them < 0 || at >= CHESS_LEVELS.length - 1) return null;
  let wins = 0;
  try { wins = Number(localStorage.getItem('chitplay.chessWins')) || 0; } catch {}
  let next = null;
  if (them > at) next = CHESS_LEVELS[at + 1];
  else if (them === at) { wins += 1; if (wins >= WINS_TO_CLIMB) next = CHESS_LEVELS[at + 1]; }
  try {
    if (next) { localStorage.setItem('chitplay.chessLevel', next); localStorage.setItem('chitplay.chessWins', '0'); }
    else localStorage.setItem('chitplay.chessWins', String(wins));
  } catch {}
  return next;
}
/* ─── a chess clock ─── */
let clockTick = 0;
const showTime = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return t >= 60 ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : `0:${String(t).padStart(2, '0')}${ms < 10000 ? `.${Math.floor((ms % 1000) / 100)}` : ''}`; };
function clockRow(view, ctx) {
  clearInterval(clockTick);
  if (!view?.clock) return null;
  const since = Date.now(), running = view.end ? -1 : view.p;
  const cells = [0, 1].map((seat) => h('span', { class: `clock${seat === running ? ' clock--on' : ''}${seat === ctx.me ? ' clock--me' : ''}` }, [
    h('small', {}, [ctx.names[seat] || '']), h('b', {}, [showTime(view.clock.left[seat])]),
  ]));
  const row = h('div', { class: 'clocks', role: 'timer', 'aria-label': 'Chess clock' }, cells);
  if (running >= 0) {
    let warned = false;
    clockTick = setInterval(() => {
      if (!row.isConnected) { clearInterval(clockTick); return; }
      if (paused) return;
      const left = view.clock.left[running] - (Date.now() - since);
      cells[running].lastChild.textContent = showTime(left);
      cells[running].classList.toggle('clock--low', left < 20000);
      if (left < 10000 && !warned && running === ctx.me) { warned = true; audioManager.play('tick'); }
    }, 100);
  }
  return row;
}
/**
 * Chess's moves so far, numbered, in one line that scrolls (Chess.com's bar under the board); the newest
 * is lit and kept in view. marks (after the game) add ?!, ?, ?? and their colours.
 */
function moveList(san, marks = null, onPick = null, picked = -1) {
  const SIGN = { blunder: '??', mistake: '?', inaccuracy: '?!' };
  const items = [];
  san.forEach((m, i) => {
    if (i % 2 === 0) items.push(h('span', { class: 'mlist__n' }, [`${i / 2 + 1}.`]));
    const mark = marks?.[i]?.mark;
    const cls = `mlist__m${(i === san.length - 1 && !marks) || i === picked ? ' mlist__m--last' : ''}${mark ? ` mlist__m--${mark}` : ''}`;
    items.push(h(onPick ? 'button' : 'span', { class: cls, ...(onPick ? { type: 'button', onclick: () => { audioManager.play('select'); onPick(i); } } : {}) }, [m, mark && SIGN[mark] ? h('sup', {}, [SIGN[mark]]) : null]));
  });
  const box = h('div', { class: `mlist${marks ? ' mlist--review' : ''}`, role: 'list', 'aria-label': 'Moves played' }, items);
  if (!marks) requestAnimationFrame(() => { box.scrollLeft = box.scrollWidth; });
  return box;
}
/**
 * After a game of chess (the app): every move looked at again, a few at a time so the screen never
 * stalls; then each side's accuracy, how many best moves, inaccuracies, mistakes and blunders, and the
 * move list with them marked.
 */
function chessReview(s, names, me) {
  const hist = s?.hist || [];
  if (!hist.length || !LogicMod?.gradeMove) return;
  const graded = [];
  let cancelled = false;
  const close = () => { cancelled = true; sheet.remove(); };
  const body = h('div', { class: 'review__body' }, [h('p', { class: 'review__wait' }, ['Looking at every move… 0%'])]);
  const sheet = h('div', { class: 'sheet review', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Game review', onclick: (e) => { if (e.target === sheet) close(); } }, [
    h('div', { class: 'sheet__box review__box' }, [h('h1', {}, ['📊 Game review']), body, btn(say.close, close)]),
  ]);
  document.body.append(sheet);
  const KINDS = [['best', '⭐ Best'], ['good', '👍 Good'], ['inaccuracy', '?! Inaccuracy'], ['mistake', '? Mistake'], ['blunder', '?? Blunder']];
  // one position looked at: the board before the move, the move played and the best one
  let picked = -1;
  const GLYPH = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const position = (i) => {
    const hx = hist[i], g = graded[i];
    if (!hx) return null;
    const flip = me === 1;
    const bad = ['inaccuracy', 'mistake', 'blunder'].includes(g?.mark);
    // the better move is shown only where the one played was worse (a near-equal one is no news)
    const played = new Set([hx.m.f, hx.m.t]), best = bad && g?.best && (g.best.f !== hx.m.f || g.best.t !== hx.m.t) ? new Set([g.best.f, g.best.t]) : new Set();
    const cells = [];
    for (let k = 0; k < 64; k++) {
      const sq = flip ? 63 - k : k, x = sq % 8, y = (sq - x) / 8, c = hx.b[sq];
      cells.push(h('span', { class: `rboard__sq${(x + y) % 2 ? ' rboard__sq--dark' : ''}${played.has(sq) ? (bad ? ' rboard__sq--bad' : ' rboard__sq--played') : ''}${best.has(sq) ? ' rboard__sq--best' : ''}` }, [c !== '.' ? h('i', { class: c === c.toUpperCase() ? 'w' : 'b' }, [GLYPH[c]]) : null]));
    }
    const num = `${Math.floor(i / 2) + 1}${i % 2 ? '…' : '.'}`;
    const words = { best: 'Best move!', good: 'A good move.', inaccuracy: 'An inaccuracy.', mistake: 'A mistake.', blunder: 'A blunder.' }[g?.mark] || '';
    return h('div', { class: 'review__pos' }, [
      h('div', { class: 'rboard', role: 'img', 'aria-label': `Position before ${num} ${hx.san}` }, cells),
      h('p', { class: `review__say review__say--${g?.mark || 'good'}` }, [
        h('strong', {}, [`${num} ${hx.san}`]), ` ${words}`,
        best.size && bad ? h('span', {}, [` Better was `, h('b', {}, [g.best.san]), ' (green).']) : null,
      ]),
    ]);
  };
  const paint = () => {
    const acc = LogicMod.accuracyOf(graded);
    const side = (seat) => h('div', { class: `review__side${seat === me ? ' review__side--me' : ''}` }, [
      h('strong', {}, [seat === me ? 'You' : names[seat] || (seat ? 'Black' : 'White')]),
      h('b', { class: 'review__acc' }, [acc[seat] == null ? '—' : `${acc[seat]}%`]),
      h('small', {}, ['accuracy']),
    ]);
    const rows = KINDS.map(([k, label]) => h('div', { class: `review__row review__row--${k}` }, [
      h('span', {}, [String(graded.filter(x => x?.seat === 0 && x.mark === k).length)]),
      h('em', {}, [label]),
      h('span', {}, [String(graded.filter(x => x?.seat === 1 && x.mark === k).length)]),
    ]));
    body.replaceChildren(
      h('div', { class: 'review__sides' }, [side(0), side(1)]),
      h('div', { class: 'review__table' }, rows),
      picked >= 0 ? position(picked) : h('p', { class: 'review__tip' }, ['👆 Tap a move to see the board then']),
      moveList(hist.map(x => x.san), graded, (i) => { picked = i; paint(); sheet.querySelector('.review__pos')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, picked),
    );
  };
  let i = 0;
  const work = () => {
    if (cancelled) return;
    const until = performance.now() + 30;
    while (i < hist.length && performance.now() < until) { graded[i] = LogicMod.gradeMove(hist[i]); i += 1; }
    if (i < hist.length) { body.firstChild.textContent = `Looking at every move… ${Math.round((i / hist.length) * 100)}%`; setTimeout(work, 0); }
    else {
      // straight to your first big mistake, if there was one: that is what a review is for
      picked = graded.findIndex(x => x && x.seat === me && (x.mark === 'blunder' || x.mark === 'mistake'));
      paint();
    }
  };
  setTimeout(work, 60);
}
/**
 * Chess in the app: one bar per player, the other player's above the board and yours below it
 * (Chess.com, Lichess): face, name, level, the pieces they have taken with +N when ahead, and their
 * clock. Whoever is to move is lit. Returns { top, mine }.
 */
function chessBars(p, view, ctx) {
  clearInterval(clockTick);
  const me = ctx.me >= 0 && ctx.me <= 1 ? ctx.me : 0;
  const running = view?.end ? -1 : view?.p;
  const since = Date.now();
  const rating = params.get('rating') || chosenRating;
  const clocks = [];
  const bar = (seat, where) => {
    const pl = (match?.players || guestState?.players || [])[seat];
    let face = '';
    const isThisMe = (seat === me);
    const plPhoto = resolveSeatPhoto(pl, isThisMe);
    try { face = faceHtml(portraitSvg(isThisMe ? profile.look : pl?.look || lookFor(ctx.names?.[seat] || pl?.name)), plPhoto, isThisMe); } catch { /* a plain disc */ }
    const level = seat === me ? chessName(myChessLevel()) : pl?.kind === 'bot' && rating ? `🤖 ${chessName(rating)}` : '';
    const sub = `${seat ? '♚ Black' : '♔ White'}${level ? ` · ${level}` : ''}`;
    const taken = p.chess.taken[seat] || '', ahead = p.chess.ahead[seat] || 0;
    const clock = view?.clock ? h('b', { class: `cbar__clock${seat === running ? ' cbar__clock--on' : ''}` }, [showTime(view.clock.left[seat])]) : null;
    if (clock) clocks[seat] = clock;
    const inCheck = !!(view?.check && seat === view?.p);
    return h('div', { class: `cbar cbar--${where}${seat === running ? ' on' : ''}${inCheck ? ' cbar--check' : ''}`, role: 'group', 'aria-label': `${ctx.names[seat] || ''}${seat === running ? ', to move' : ''}${inCheck ? ', in check' : ''}` }, [
      h('span', { class: 'cbar__face', 'data-seat': String(seat), html: face }),
      h('span', { class: 'cbar__who' }, [
        h('strong', {}, [seat === me ? 'You' : ctx.names[seat] || 'Player']),
        h('small', {}, [sub]),
      ]),
      h('span', { class: 'cbar__taken', 'aria-label': taken ? `Taken: ${taken}` : 'Nothing taken yet' }, [
        taken ? h('span', { class: 'cbar__pieces' }, [taken]) : null,
        ahead ? h('em', {}, [`+${ahead}`]) : null,
      ]),
      clock,
    ]);
  };
  const top = bar(1 - me, 'top'), mine = bar(me, 'me');
  if (view?.clock && running >= 0 && clocks[running]) {
    let warned = false;
    clockTick = setInterval(() => {
      if (!top.isConnected) { clearInterval(clockTick); return; }
      if (paused) return;
      const left = view.clock.left[running] - (Date.now() - since);
      clocks[running].textContent = showTime(left);
      clocks[running].classList.toggle('cbar__clock--low', left < 20000);
      if (left < 10000 && !warned && running === ctx.me) { warned = true; audioManager.play('tick'); }
    }, 100);
  }
  return { top, mine };
}
/* ─── chat: emojis and fixed lines, shown over the sender's head in each reader's language ─── */
let lines = [];            // this game's lines, in this phone's language
let talkAt = 0;

/* ─── in-game chat toasts & animated delivery ─── */
function showInGameMessageNotification(senderName, text, isOutgoing = false) {
  let toastContainer = document.querySelector('.ingame-toast-container');
  if (!toastContainer) {
    toastContainer = h('div', { class: 'ingame-toast-container' });
    document.body.append(toastContainer);
  }
  const toast = h('div', { class: `ingame-toast-msg ${isOutgoing ? 'outgoing' : 'incoming'}` }, [
    h('div', { class: 'ingame-toast-content' }, [
      h('div', { class: 'ingame-toast-header' }, [
        h('span', { class: 'ingame-toast-avatar' }, [isOutgoing ? '📨' : '💬']),
        h('strong', { class: 'ingame-toast-name' }, [isOutgoing ? 'You' : senderName]),
        h('span', { class: 'ingame-toast-tag' }, [isOutgoing ? '✓ Sent' : 'Opponent']),
      ]),
      h('p', { class: 'ingame-toast-text' }, [text]),
    ])
  ]);
  toastContainer.replaceChildren(toast);
  setTimeout(() => {
    toast.classList.add('ingame-toast--fadeout');
    setTimeout(() => toast.remove(), 400);
  }, 3600);
}

function showInGameGiftNotification(senderName, gift) {
  let toastContainer = document.querySelector('.ingame-toast-container');
  if (!toastContainer) {
    toastContainer = h('div', { class: 'ingame-toast-container' });
    document.body.append(toastContainer);
  }
  const toast = h('div', { class: 'ingame-toast-msg ingame-toast-gift' }, [
    h('span', { class: 'ingame-toast-gift-icon' }, [gift.icon || '🎁']),
    h('div', { class: 'ingame-toast-content' }, [
      h('strong', { class: 'ingame-toast-name' }, [`${senderName} sent a Gift! ✨`]),
      h('p', { class: 'ingame-toast-text' }, [`${gift.name} (🪙 ${gift.coins || 0})`]),
    ])
  ]);
  toastContainer.replaceChildren(toast);
  setTimeout(() => {
    toast.classList.add('ingame-toast--fadeout');
    setTimeout(() => toast.remove(), 400);
  }, 3600);
}

function saveInGameChatHistory(opp, text, isOutgoing) {
  try {
    if (!opp || !text) return;
    let arenaOpp = null;
    try { arenaOpp = JSON.parse(localStorage.getItem('chitplay.arena.opponent') || 'null'); } catch {}
    const oppName = opp.name || arenaOpp?.name || 'Opponent';
    const oppCpid = opp.acct?.cpid || opp.cpid || (arenaOpp?.name === oppName ? arenaOpp?.cpid : '') || '';
    const oppUid = opp.acct?.uid || opp.uid || (arenaOpp?.name === oppName ? arenaOpp?.uid : '') || '';
    const oppPhoto = opp.photo || opp.acct?.photo || (arenaOpp?.name === oppName ? arenaOpp?.photo : '') || '';
    const canonicalId = oppCpid || oppUid || oppName;
    if (!canonicalId) return;

    const myA = appAccount();
    const myId = myA?.id || myA?.uid || 'me';
    const cacheKey = `chitplay.chat.cache.${canonicalId}`;
    let msgs = [];
    try { msgs = JSON.parse(localStorage.getItem(cacheKey) || '[]'); if (!Array.isArray(msgs)) msgs = []; } catch { msgs = []; }
    msgs.push({
      id: `ig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      from: isOutgoing ? myId : canonicalId,
      text: String(text),
      at: Date.now()
    });
    localStorage.setItem(cacheKey, JSON.stringify(msgs.slice(-60)));
    localStorage.setItem(`chitplay.chat.touch.${canonicalId}`, String(Date.now()));
    if (oppPhoto) {
      if (oppCpid) localStorage.setItem(`chitplay.avatar.cache.${oppCpid}`, oppPhoto);
      if (oppUid) localStorage.setItem(`chitplay.avatar.cache.${oppUid}`, oppPhoto);
      localStorage.setItem(`chitplay.avatar.cache.${oppName}`, oppPhoto);
    }
    if (oppName) localStorage.setItem(`chitplay.name.cache.${canonicalId}`, oppName);
    profile.noteRivals([{
      name: oppName,
      weekly: 0,
      cpid: oppCpid,
      uid: oppUid,
      country: opp.acct?.country || opp.country || (arenaOpp?.name === oppName ? arenaOpp?.country : '') || '',
      gender: opp.acct?.gender || opp.gender || (arenaOpp?.name === oppName ? arenaOpp?.gender : '') || 'm',
      photo: oppPhoto
    }]);
  } catch {}
}

function getInGameSocialRemainingSec() {
  const last = Number(sessionStorage.getItem('chitplay.ingame.last_social') || 0);
  const remMs = 5000 - (Date.now() - last);
  return remMs > 0 ? Math.ceil(remMs / 1000) : 0;
}
function checkInGameSocialCooldown(consume = true, inlineEl = null) {
  const sec = getInGameSocialRemainingSec();
  if (sec > 0) {
    if (inlineEl) inlineEl.textContent = `⏳ Please wait ${sec}s before sending next message, emoji, or gift.`;
    return false;
  }
  if (consume) {
    try { sessionStorage.setItem('chitplay.ingame.last_social', String(Date.now())); } catch {}
  }
  return true;
}

function openInGameGifts(toSeat = null) {
  document.querySelector('.sheet')?.remove();
  const list = playersNow();
  const me = (guestState && Number.isInteger(guestState.me) && guestState.me >= 0) ? guestState.me : 0;
  const opponents = list.map((p, i) => (i === me ? null : { ...p, seat: i })).filter(Boolean);
  const target = (toSeat != null && list[toSeat]) ? { ...list[toSeat], seat: toSeat } : (opponents[0] || { name: 'Opponent' });

  // Ensure hub.css is loaded so the gift bottom sheet renders beautifully
  if (!document.querySelector('link[href*="hub.css"]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '../src/app/hub.css?v=20261124-0040';
    document.head.append(link);
  }

  import('../app/chat.js?v=20261124-0040').then(m => {
    m.openGiftSheet(target, (gift) => {
      try { sessionStorage.setItem('chitplay.ingame.last_social', String(Date.now())); } catch {}
      world?.story?.emojiPop(gift.icon, `${gift.name} sent to ${target.name}! ✨`);
      showInGameGiftNotification('You', gift);
      saveInGameChatHistory(target, `[GIFT:${gift.id || 'gift'}:${gift.icon || '🎁'}:${gift.name}:${gift.coins || 0}]`, true);
      try {
        if (room) room.broadcast({ t: 'inGameGift', from: me, to: target.seat, gift, txId: gift.txId, name: myName(), acct: myAcct() });
        if (guest) guest.send({ t: 'inGameGift', from: me, to: target.seat, gift, txId: gift.txId, name: myName(), acct: myAcct() });
      } catch {}
      if (target.kind === 'bot' || target.isBot || String(target.acct?.uid || target.uid || '').startsWith('bot_')) {
        import('../app/bots-data.js?v=20261124-0040').then(bd => {
          const reply = bd.getBotGiftResponse(gift.name, gift.icon);
          setTimeout(() => {
            showInGameMessageNotification(target.name, reply, false);
            const k = seatOf(target.seat);
            if (k >= 0) world?.story?.say(k, reply);
            saveInGameChatHistory(target, reply, false);
          }, 1400);
        }).catch(() => {});
      }
    }, { mode: 'arena' });
  });
}

async function sendInGameFriendRequest(opp) {
  let a;
  try {
    a = (await import('../app/account.js?v=20261124-0040')).account();
    const fb = await import('../app/firebase.js?v=20261124-0040');
    if (opp.uid && !opp.uid.startsWith('bot_')) {
      await fb.sendRequest(opp.uid, { name: myName(), cpid: a?.id, gender: a?.gender, country: a?.country });
    }
  } catch {}
  try {
    const pending = JSON.parse(localStorage.getItem('chitplay.requests.sent') || '[]');
    if (!pending.some(x => x.name === opp.name)) {
      pending.push(opp);
      localStorage.setItem('chitplay.requests.sent', JSON.stringify(pending));
    }
  } catch {}
  try {
    const me = (guestState && Number.isInteger(guestState.me) && guestState.me >= 0) ? guestState.me : 0;
    const reqPayload = { t: 'inGameFriendReq', from: me, to: opp.seat, name: myName(), cpid: a?.id, country: a?.country, gender: a?.gender, uid: a?.uid };
    if (room) room.broadcast(reqPayload);
    if (guest) guest.send(reqPayload);
  } catch {}

  // If opponent is an AI Champion or local bot: auto-accept friend request after 2s!
  if (opp.isBot || opp.kind === 'bot' || (opp.uid && opp.uid.startsWith('bot_')) || (opp.cpid && opp.cpid.startsWith('BOT'))) {
    setTimeout(() => {
      try {
        const friends = JSON.parse(localStorage.getItem('chitplay.friends.local') || '[]');
        if (!friends.some(f => (opp.cpid && f.cpid === opp.cpid) || f.name.toLowerCase() === opp.name.toLowerCase())) {
          friends.unshift({
            name: opp.name,
            cpid: opp.cpid || 'CP' + Math.floor(10000000 + Math.random() * 90000000),
            uid: opp.uid || ('bot_' + opp.name.toLowerCase().replace(/\s+/g, '_')),
            photo: opp.photo || '',
            gender: opp.gender || 'f',
            country: opp.country || 'IN',
            status: 'Online',
            addedAt: Date.now()
          });
          localStorage.setItem('chitplay.friends.local', JSON.stringify(friends));
          showInGameMessageNotification(opp.name, `Accepted your friend request! Glad to be friends 😊`, false);
          // If playerCard is still open, update button
          const btn = document.querySelector('.pcard .btn.primary, .pcard .btn');
          if (btn && btn.textContent.includes('Request sent')) {
            btn.textContent = '✓ Friends';
            btn.style.borderColor = '#4ade80';
            btn.style.color = '#4ade80';
            btn.style.pointerEvents = 'none';
          }
        }
      } catch {}
    }, 2000);
  }
}

function openChat() {
  document.querySelector('.sheet')?.remove();
  const close = () => sheet.remove();
  const list = playersNow();
  const me = (guestState && Number.isInteger(guestState.me) && guestState.me >= 0) ? guestState.me : 0;
  const opponents = list.map((p, i) => (i === me ? null : { ...p, seat: i })).filter(Boolean);
  if (!opponents.length) return;

  const cdStatusEl = h('small', { style: 'display:block; min-height:16px; color:#fde047; font:700 11.5px system-ui; text-align:center; margin-top:4px;' });

  let myFriends = [];
  let mySentReqs = [];
  try { myFriends = JSON.parse(localStorage.getItem('chitplay.friends.local') || '[]'); } catch {}
  try { mySentReqs = JSON.parse(localStorage.getItem('chitplay.requests.sent') || '[]'); } catch {}

  let arenaOpp = null;
  try { arenaOpp = JSON.parse(localStorage.getItem('chitplay.arena.opponent') || 'null'); } catch {}

  const playerRows = opponents.map(opp => {
    const isAlreadyFr = myFriends.some(f => (opp.acct?.cpid && f.cpid === opp.acct.cpid) || (opp.cpid && f.cpid === opp.cpid) || (f.name && f.name.toLowerCase() === opp.name.toLowerCase()));
    const isPendingFr = mySentReqs.some(f => (opp.acct?.cpid && f.cpid === opp.acct.cpid) || (opp.cpid && f.cpid === opp.cpid) || (f.name && f.name.toLowerCase() === opp.name.toLowerCase()));
    const addFrBtn = isAlreadyFr
      ? h('span', { class: 'ingame-player-btn ingame-friend-badge', style: 'border-color:#4ade80; color:#4ade80; pointer-events:none;' }, ['✓ Friends'])
      : isPendingFr
        ? h('span', { class: 'ingame-player-btn', style: 'border-color:#fbbf24; color:#fde047; pointer-events:none;' }, ['⏳ Pending'])
        : h('button', { type: 'button', class: 'ingame-player-btn', onclick: async () => {
            addFrBtn.disabled = true;
            await sendInGameFriendRequest(opp);
            addFrBtn.textContent = '⏳ Pending';
          } }, ['➕ Add Friend']);

    const cp = opp.acct?.cpid || opp.cpid;
    const ouid = opp.acct?.uid || opp.uid;
    const oppPhoto = opp.photo || opp.acct?.photo || (cp ? localStorage.getItem(`chitplay.avatar.cache.${cp}`) : null) || (ouid ? localStorage.getItem(`chitplay.avatar.cache.${ouid}`) : null) || (opp.name ? localStorage.getItem(`chitplay.avatar.cache.${opp.name}`) : null) || (arenaOpp && (!opp.name || arenaOpp.name === opp.name) ? arenaOpp.photo : null);
    const avWrap = h('div', { style: 'position:relative; width:30px; height:30px; flex:none;' }, [
      oppPhoto
        ? h('img', { src: oppPhoto, alt: opp.name, style: 'width:30px; height:30px; border-radius:50%; object-fit:cover; border:1.5px solid rgba(255,210,122,0.7);' })
        : h('div', { style: 'width:30px; height:30px; border-radius:50%; background:linear-gradient(135deg,#0284c7,#7c3aed); border:1.5px solid rgba(255,210,122,0.7); display:grid; place-items:center; color:#fff; font:900 12px system-ui;' }, [(opp.name || 'P')[0].toUpperCase()]),
    ]);
    const nameEl = h('strong', { style: 'display:inline-flex; align-items:center; gap:5px;' }, [`${opp.flag || '🇮🇳'} ${opp.name}`]);
    const attachBadge = () => {
      if (!avWrap.querySelector('.ingame-vs-cpf-badge')) {
        avWrap.append(h('span', { class: 'ingame-vs-cpf-badge', style: 'top:-4px; right:-4px; width:15px; height:15px;', title: 'Shining CPF Badge', html: _cpfGemBadgeSvg(10) }));
      }
      if (!nameEl.querySelector('.cp-inf-chat-inline')) {
        nameEl.append(h('span', { class: 'cp-inf-chat-inline', style: 'display:inline-flex; align-items:center; padding:1px 5px; border-radius:999px; background:rgba(56,189,248,0.22); border:1px solid rgba(125,211,252,0.7);', title: 'Shining CPF Badge', html: _cpfGemBadgeSvg(12) }));
      }
    };
    if (checkPlayerCpfBadge(opp, false, arenaOpp)) {
      attachBadge();
    } else if (ouid || cp) {
      import('../app/firebase.js?v=20261124-0040').then(async fb => {
        const u = (ouid && !/^CP\d{8}$/i.test(String(ouid)))
          ? await fb.userById?.(ouid).catch(() => null)
          : (cp ? await fb.findByCpid?.(cp).catch(() => null) : null);
        if (u?.isInfluencer && document.body.contains(avWrap)) attachBadge();
      }).catch(() => {});
    }

    return h('div', { class: 'ingame-player-row' }, [
      h('div', { style: 'display:flex; align-items:center; gap:8px; min-width:0;' }, [avWrap, nameEl]),
      h('div', { class: 'ingame-player-btns' }, [
        addFrBtn,
        h('button', { type: 'button', class: 'ingame-player-btn', onclick: () => {
          close();
          openInGameGifts(opp.seat);
        } }, ['🎁 Gift']),
        h('button', { type: 'button', class: 'ingame-player-btn', onclick: () => {
          close();
          import('../app/profile-modal.js?v=20261124-0040').then(pm => pm.openUserProfileModal(opp, {
            onGift: () => openInGameGifts(opp.seat),
            onChat: () => openChat(),
          }));
        } }, ['👤 Profile']),
      ]),
    ]);
  });

  const sheet = h('div', { class: 'sheet ingame-chat-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': say.chat, onclick: (e) => { if (e.target === sheet) close(); } }, [
    h('div', { class: 'sheet__box ingame-chat-box' }, [
      h('div', { style: 'display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;' }, [
        h('h2', { style: 'margin:0; font:800 18px system-ui; color:#fff;' }, ['🎮 In-Game Social']),
        h('button', { type: 'button', style: 'border:0; background:rgba(255,255,255,.1); color:#fff; border-radius:50%; width:30px; height:30px; font-weight:800; cursor:pointer;', onclick: close }, ['✕']),
      ]),
      cdStatusEl,
      opponents.length ? h('div', { class: 'ingame-players-list' }, [
        h('small', { style: 'color:var(--gold); font-weight:800; text-transform:uppercase; letter-spacing:1px;' }, ['👥 Opponents at table']),
        ...playerRows
      ]) : null,
      h('small', { style: 'color:var(--gold); font-weight:800; text-transform:uppercase; letter-spacing:1px; margin-top:6px;' }, ['⚡ Quick Emojis']),
      h('div', { class: 'emojis emojis--big' }, CHAT_EMOJIS.map(e => h('button', { type: 'button', 'aria-label': `Send ${e}`, onclick: () => { if (sendEmoji(e, null, cdStatusEl) !== false) close(); } }, [e]))),
      h('small', { style: 'color:var(--gold); font-weight:800; text-transform:uppercase; letter-spacing:1px; margin-top:6px;' }, ['🗣️ Quick Chat Lines']),
      h('div', { class: 'talklines' }, lines.map((line, i) => h('button', { type: 'button', class: 'btn', onclick: () => { if (sendTalk(i, cdStatusEl) !== false) close(); } }, [line]))),
      btn(say.close, close),
    ]),
  ]);
  document.body.append(sheet);
}
function sayLine(seat, line) {
  const text = lines[line];
  const k = seatOf(seat);
  if (text && k >= 0) world?.story?.say(k, text);
}
/** Troll a computer player and it may well troll you back. */
function botEmoji(from, to = null) {
  const bots = botSeats().filter(s => s !== from);
  if (!bots.length || Math.random() > (to != null && match.players[to]?.kind === 'bot' ? 0.9 : 0.5)) return;
  // the one you trolled answers back, at you
  const who = to != null && bots.includes(to) ? to : bots[Math.floor(Math.random() * bots.length)];
  setTimeout(() => {
    if (!match) return;
    const e = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
    showEmoji(who, e, from);
    room?.broadcast({ t: 'emoji', seat: who, e, to: from });
  }, rand(900, 1700));
}
function sendTalk(line, inlineEl = null) {
  if (!checkInGameSocialCooldown(true, inlineEl)) return false;
  const text = lines[line];
  if (text) {
    showInGameMessageNotification('You', text, true);
    audioManager.play('select');
    const meSeat = guest ? guestState.me : (match?.players?.findIndex(p => p.kind === 'me') ?? 0);
    if (meSeat >= 0) sayLine(meSeat, line);
  }
  if (guest) { guest.send({ t: 'talk', line }); return; }
  if (!match) return;
  const me = match.players.findIndex(p => p.kind === 'me');
  hostTalk(me, line);
  botReply(me);
}
function hostTalk(seat, line) {
  if (!Number.isInteger(line) || line < 0 || line >= lineCount(G.slug)) return;
  sayLine(seat, line);
  room?.broadcast({ t: 'talk', seat, line });
}
const botSeats = () => match.players.map((p, i) => (p.kind === 'bot' ? i : -1)).filter(i => i >= 0);
function botReply() {
  // Permanently disabled: AI Champions only reply when receiving a virtual gift.
}
/** Computer players talk now and then, about what just happened. */
function botChatter(events) {
  if (Date.now() - talkAt < 3500) return;
  const speak = (seat, when, chance) => {
    if (match.players[seat]?.kind !== 'bot' || Math.random() > chance) return false;
    const list = MOMENT[when];
    talkAt = Date.now();
    setTimeout(() => { if (match) hostTalk(seat, list[Math.floor(Math.random() * list.length)]); }, 1500);
    return true;
  };
  for (const ev of events) {
    if (ev.victim != null && speak(ev.victim, 'bad', 0.8)) return;
    if (['capture', 'line', 'home', 'ladder', 'crown', 'check', 'trick'].includes(ev.k) && speak(ev.seat, 'good', ev.k === 'trick' ? 0.12 : 0.6)) return;
    if (['snake', 'bust', 'foul', 'miss', 'stuck', 'forfeit'].includes(ev.k) && speak(ev.seat, 'bad', ev.k === 'miss' || ev.k === 'stuck' ? 0.14 : 0.6)) return;
    if (ev.k === 'say' || ev.k === 'bid') continue;
  }
  if (Math.random() < 0.035) { const bots = botSeats(); if (bots.length) speak(bots[Math.floor(Math.random() * bots.length)], 'chat', 1); }
}
function sendEmoji(e, toOverride = null, inlineEl = null) {
  if (!checkInGameSocialCooldown(true, inlineEl)) return false;
  const to = toOverride != null ? toOverride : emojiTo;
  const meSeat = guest ? guestState.me : (match?.players?.findIndex(p => p.kind === 'me') ?? 0);
  if (meSeat >= 0) showEmoji(meSeat, e, to);
  showInGameMessageNotification('You', e, true);
  audioManager.play('select');
  if (guest) guest.send({ t: 'emoji', e, to });
  else if (match) {
    const me = match.players.findIndex(p => p.kind === 'me');
    room?.broadcast({ t: 'emoji', seat: me, e, to });
    botEmoji(me, to);
  }
}
function showEmoji(seat, e, to = null) {
  if (!CHAT_EMOJIS.includes(e)) return;
  const list = playersNow();
  const target = Number.isInteger(to) && list[to] && to !== seat ? to : null;
  const k = seatOf(seat), kt = target != null ? seatOf(target) : -1;
  if (k >= 0) world?.story?.throwEmoji(k, kt >= 0 ? kt : null, e);
  // only somebody not sitting in the room (a fifth player) needs the small banner to be seen at all
  else world?.story?.emojiPop(e, target != null ? `${list[seat]?.name || ''} → ${list[target].name}` : list[seat]?.name || '');
  audioManager.play('select');
}
const playersNow = () => match?.players || guestState.players;
let emojiAt = 0;
/** Always on screen in a game, for everyone, on their turn or not: one tap and it flies across the room to the others. */
let emojiTo = null;          // null: everybody; otherwise one player's seat
/**
 * The chat row, always along the bottom of the panel in one line: who it goes to (tap to change),
 * the emojis, and the message button.
 */
function trollBar(ctx, onFooterRoll = null) {
  if (ctx.me < 0 || ctx.pass) return null;
  if (!onFooterRoll) return null;
  const diceBtn = h('button', {
    type: 'button',
    class: 'footer-dice',
    'aria-label': 'Roll dice',
    title: 'Tap to roll dice',
    onclick: () => { audioManager.unlock?.(); onFooterRoll(); }
  }, ['🎲']);
  return h('div', { class: 'chatrow' }, [diceBtn]);
}

/*
 * The Android app: pieces can also be dragged, as on Chess.com: press on a piece, let go on its square.
 * That is the same as the two taps (the piece, then the square), so it goes through boardTap twice.
 * Only for games where a piece moves from one square to another; a short tap stays a tap.
 */
const DRAG_PIECES = new Set(['chess', 'checkers', 'nine-mens-morris']);
let dragFrom = null, skipClick = 0;
if (true) { /* Drag pieces enabled like Android */
  document.addEventListener('pointerdown', (e) => {
    dragFrom = DRAG_PIECES.has(G?.slug) && board && shown && !e.target.closest?.('.panel, .bar, .sheet, a, button, input, textarea, select') ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
  });
  document.addEventListener('pointerup', (e) => {
    const f = dragFrom;
    dragFrom = null;
    if (!f || e.pointerId !== f.id || Math.hypot(e.clientX - f.x, e.clientY - f.y) < 24) return;
    skipClick = Date.now();
    boardTap({ clientX: f.x, clientY: f.y, target: document.body });
    boardTap({ clientX: e.clientX, clientY: e.clientY, target: document.body });
  });
}

/* a tap on the 3D board */
document.addEventListener('click', (e) => { if (Date.now() - skipClick > 400) boardTap(e); });
function boardTap(e) {
  if (!board || !shown || e.target.closest?.('.panel, .bar, .sheet, a, button, input, textarea, select')) return;
  const { ctx, send } = shown;
  const redraw = () => { try { board.draw(shown.view, ctx, Logic); } catch {} };
  const askPromotion = ({ f, t }) => {
    const isWhite = (shown?.view?.p ?? ctx.me ?? 0) === 0;
    const fill = isWhite ? '#fff8eb' : '#1e1b2e';
    const stroke = isWhite ? '#6e4c28' : '#f0c451';
    const accent = '#f5c542';
    const promoSvg = {
      Q: `<svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true"><g fill="${fill}" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M12 46L8 22l12 11 12-17 12 17 12-11-4 24z"/><rect x="14" y="46" width="36" height="6" rx="2.5"/><rect x="11" y="52" width="42" height="5" rx="2.5"/></g><g fill="${accent}" stroke="${stroke}" stroke-width="1.6"><circle cx="8" cy="19" r="3.4"/><circle cx="20" cy="15" r="3.4"/><circle cx="32" cy="12" r="4"/><circle cx="44" cy="15" r="3.4"/><circle cx="56" cy="19" r="3.4"/></g></svg>`,
      R: `<svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true"><g fill="${fill}" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"><path d="M15 14h8v7h5v-7h8v7h5v-7h8v12l-5 4v16H20V30l-5-4z"/><rect x="15" y="46" width="34" height="6" rx="2.5"/><rect x="11" y="52" width="42" height="5" rx="2.5"/></g><line x1="20" y1="30" x2="44" y2="30" stroke="${accent}" stroke-width="2.4"/></svg>`,
      B: `<svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true"><g fill="${fill}" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M32 16c-9 6-13 15-10 24h20c3-9-1-18-10-24z"/><path d="M22 40h20l3 6H19z"/><rect x="14" y="46" width="36" height="6" rx="2.5"/><rect x="11" y="52" width="42" height="5" rx="2.5"/></g><circle cx="32" cy="12" r="4" fill="${accent}" stroke="${stroke}" stroke-width="2"/><line x1="26" y1="24" x2="36" y2="34" stroke="${accent}" stroke-width="3" stroke-linecap="round"/></svg>`,
      N: `<svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true"><g fill="${fill}" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M22 46c0-9 5-13 7-17-4 1-8 3-11 2-3-1-4-5-1-8l9-8-2-6 8 4c9 1 16 9 16 21 0 5-2 9-5 12z"/><rect x="14" y="46" width="36" height="6" rx="2.5"/><rect x="11" y="52" width="42" height="5" rx="2.5"/></g><circle cx="29" cy="21" r="2.2" fill="${accent}"/></svg>`,
    };
    const meta = {
      Q: { name: 'Queen', pts: '9 pts' },
      R: { name: 'Rook', pts: '5 pts' },
      B: { name: 'Bishop', pts: '3 pts' },
      N: { name: 'Knight', pts: '3 pts' },
    };
    const choices = ctx.legal.filter(m => m.f === f && m.t === t && m.q);
    const sheet = h('div', { class: 'sheet', onclick: (ev) => { if (ev.target === sheet) sheet.remove(); } }, [
      h('div', { class: 'sheet__box promo-box' }, [
        h('h1', { class: 'promo-title' }, ['👑 Promote Your Pawn']),
        h('p', { class: 'promo-sub' }, ['Choose which piece to promote into']),
        h('div', { class: 'promo-grid' }, choices.map((m) => {
          const info = meta[m.q] || { name: m.q, pts: '' };
          return h('button', {
            type: 'button',
            class: `promo-card${m.q === 'Q' ? ' is-best' : ''}`,
            onclick: () => { audioManager.play('select'); sheet.remove(); send(m); },
          }, [
            h('span', { class: 'promo-card__icon', html: promoSvg[m.q] || '' }),
            h('strong', {}, [info.name]),
            h('small', {}, [info.pts]),
          ]);
        })),
      ]),
    ]);
    document.body.append(sheet);
  };
  if (chessPremoveTap(e, ctx, redraw)) return;
  const i = board.pickAt(e.clientX, e.clientY, redraw, askPromotion);
  if (Number.isInteger(i) && ctx.legal[i]) { audioManager.unlock(); send(ctx.legal[i]); }
}
/*
 * Chess premove (the app, as Chess.com): while the other player thinks, tap your piece and where it
 * should go. It waits there in pink and is played the moment your turn comes, if it is still legal.
 */
let premove = null;   // { f, t } squares; t null while only the piece is chosen
function chessPremoveTap(e, ctx, redraw) {
  if (G?.slug !== 'chess' || !APP_CARDS || !board?.squareAt || ctx.mine || ctx.me < 0 || ctx.me > 1 || shown?.result || ctx.active.length !== 1) return false;
  const b = shown?.view?.b;
  const sq = board.squareAt(e.clientX, e.clientY);
  if (!b || sq == null) return false;
  const mineAt = (i) => b[i] !== '.' && (b[i] === b[i].toUpperCase()) === (ctx.me === 0);
  if (mineAt(sq)) {
    // your own piece: choose it (again: let go of it)
    premove = premove?.f === sq && premove.t == null ? null : { f: sq, t: null };
  } else if (premove?.f != null && premove.t == null && sq !== premove.f) {
    premove = { f: premove.f, t: sq };
    audioManager.play('select');
    if (APP_CARDS) try { navigator.vibrate?.(12); } catch { /* fine */ }
  } else premove = null;
  ctx.premove = premove;
  redraw();
  return true;
}
/** Your turn has come: play the premove if it is a legal move now, else drop it. */
function playPremove(ctx, send) {
  if (G?.slug !== 'chess' || !premove) return;
  const want = premove;
  premove = null;
  if (!ctx.mine || want.t == null) return;
  const move = ctx.legal.find(m => m.f === want.f && m.t === want.t && (!m.q || m.q === 'Q'));
  if (move) setTimeout(() => { if (shown?.ctx === ctx) send(move); }, 120);
  else world?.story?.emojiPop?.('✋', 'Premove no longer legal');
}

/* ─── the match, on the host's phone ─── */
let match = null;
let room = null;           // the host's room, when other phones can join
let guest = null;          // this phone's link to a host
let pendingOffer = null;
let postgameOfferNote = null;
let lastOfferSent = 0;
let sentOfferId = null;
let incomingOfferId = null;

function seededPlayers(humans, total) {
  const players = humans.slice();
  const taken = new Set(players.map(p => (p.name || '').toLowerCase()));
  let countryBots = [];
  try {
    countryBots = [...getBotsForCountry(myAcct()?.country || 'IN')];
    for (let i = countryBots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [countryBots[i], countryBots[j]] = [countryBots[j], countryBots[i]];
    }
  } catch { countryBots = []; }
  let botIdx = 0;
  while (players.length < total) {
    const opp = (countryBots.length ? countryBots.find(b => !taken.has(b.name.toLowerCase())) || countryBots[botIdx % countryBots.length] : null);
    botIdx++;
    if (opp) {
      taken.add(opp.name.toLowerCase());
      const oppPhoto = resolvePhotoUrl(opp.photo);
      if (opp.cpid) { try { localStorage.setItem(`chitplay.avatar.cache.${opp.cpid}`, oppPhoto); } catch {} }
      if (opp.name) { try { localStorage.setItem(`chitplay.avatar.cache.${opp.name}`, oppPhoto); } catch {} }
      const oppLook = localLook(opp.gender || 'f');
      players.push({
        name: opp.name,
        kind: 'bot',
        photo: oppPhoto,
        look: oppLook,
        gender: opp.gender || 'f',
        acct: {
          cpid: opp.cpid,
          uid: opp.uid,
          country: opp.country,
          city: opp.city,
          gender: opp.gender || 'f',
          lv: opp.lv || 6
        }
      });
    } else {
      const b = localName(Array.from(taken));
      taken.add(b.name.toLowerCase());
      players.push({ name: b.name, kind: 'bot', look: localLook(b.gender) });
    }
  }
  return players;
}
function startMatch(players, opts = {}, resumeState = null) {
  premove = null;
  sideAd();   // on a computer, the ad waits above the controls while playing (src/arcade/ads.js)
  audioManager.musicStart('calm');
  clearPendingOffer();
  postgameOfferNote = null;
  recorded = false; seriesDone = false;
  holdPopups(true);
  thinking = -1;
  wasMine = false;
  clearMatchTimers();
  const n = players.length;
  hotRun = { seat: -1, n: 0 }; lastView = null; lastLudoT = null; lastLudoHud = null; quiz = { at: -1, snap: null, run: [] };
  match = { players, opts, s: resumeState || Logic.init({ n, rng: Math.random, opts, names: players.map(p => p.name) }), timers: new Map(), events: [], lastShown: -1, busyUntil: 0, handoff: false };
  // a game against the clock (Ludo's Score mode): it starts now, or carries on with the time that was left
  if (match.s.limitMs && Logic.timeUp) match.s.deadline = Date.now() + Math.max(15000, resumeState ? (match.s.leftMs ?? match.s.limitMs) : match.s.limitMs);
  startGameClock();
  startBoard(players);
  paintStatus();
  if (!resumeState) { const bots = botSeats(); if (bots.length) setTimeout(() => { if (match) hostTalk(bots[0], MOMENT.start[0]); }, 900); }
  cacheMatchPlayersProfiles(players);
  hydrateOpponentPhotos(players);
  room?.broadcast({ t: 'sit', game: G.slug, players: players.map(({ name, look, acct, photo }) => {
    const pPhoto = photo || acct?.photo || '';
    return { name, look, ...(acct ? { acct } : {}), ...(pPhoto ? { photo: pPhoto } : {}) };
  }) });
  pump([]);
}
function clearMatchTimers() {
  match?.timers.forEach(t => clearTimeout(t));
  match?.timers.clear();
}
const isHere = (p) => p.kind === 'me' || p.kind === 'pass';
const guestLive = (p) => (room ? [...room.guests.values()].find(g => g.token === p.token) : null);
const namesOf = () => match.players.map(p => p.name);

/** The state changed: tell everyone, and get whoever has to move next going. */
function pump(events) {
  const { s, players } = match;
  const result = Logic.result(s);
  // a game on this phone only is kept after every move; finished, it's gone
  // Lucky Shot: the day's go is used up with the first shot; it is never saved, so a real game
  // of Carrom left half way stays as it was
  if (luckyRun()) { if (s.turns >= 1) luckyMark(); }
  else if (!room && !guest) {
    if (result) clearSaved(G.slug);
    else {
      const { frames, ids, ...light } = s;   // a carrom shot's replay isn't needed to carry on
      if (light.deadline) light.leftMs = Math.max(0, light.deadline - Date.now());
      saveGame(G.slug, { players: players.map(({ name, kind, look }) => ({ name, kind, look })), opts: match.opts, s: light });
    }
  }
  const active = result ? [] : Logic.active(s);
  // how long the board needs to show this (a carrom shot rolls on for a while)
  const shot = events.find(e => e.k === 'shot');
  if (shot && s.frames) match.busyUntil = Date.now() + (s.frames.length / 20) * 1000 + 300;
  // Call Break in the app: a won trick is seen, then slides to the winner, before the next lead
  if (G?.slug === 'call-break' && APP_CARDS && events.some(e => e.k === 'trick')) match.busyUntil = Date.now() + 1900;
  // Mancala in the app: the seeds go in one at a time (boards.js), and the next move waits for the last one
  const sown = G?.slug === 'mancala' && APP_CARDS && events.find(e => e.k === 'place' && Number.isInteger(e.seeds));
  if (sown) match.busyUntil = Math.max(match.busyUntil || 0, Date.now() + (sown.seeds + 1) * 200 + 350);
  const ludoNoMove = G?.slug === 'ludo' && events.some(e => e?.k === 'stuck');
  const thrown = events.some(e => e.k === 'roll') && board?.throwDie ? (G?.slug === 'ludo' ? 620 + (ludoNoMove ? 700 : LUDO_ROLL_REVEAL_MS) : 1500) : 0;
  const walk = events.find(e => e.steps);
  if (thrown || walk) match.busyUntil = Date.now() + thrown + (walk ? walk.steps * stepSeconds() * 1000 + (G?.slug === 'ludo' ? 380 : 200) : 0);
  // Snakes and Ladders in the app: the climb or the slide is seen to the end before the next roll
  const slide = APP_CARDS && events.find(e => (e.k === 'ladder' || e.k === 'snake') && Number.isInteger(e.from));
  if (slide) match.busyUntil += Math.min(14, Math.abs(slide.from - slide.to) / 4 + 5) * stepSeconds() * 400 + 600;
  const names = namesOf();
  players.forEach((p, seat) => {
    if (p.kind !== 'guest') return;
    const g = guestLive(p);
    if (g) sendView(g.id, seat, events, result);
  });
  showHere(events, active, result, names);
  botChatter(events);
  match.timers.forEach(t => clearTimeout(t));
  match.timers.clear();
  if (result) return;
  if (!paused) scheduleActive(active);
}
/** Bots play quickly; any human seat gets one bot move if its turn sits idle for 30 seconds. */
function scheduleActive(active) {
  const players = match.players;
  match.turnAt = Date.now();
  // a game with a clock: the player to move loses when their time is up
  const clock = match.s.clock;
  if (clock && Logic.timeout && active.length === 1) {
    const seat = active[0];
    match.timers.set('clock', setTimeout(() => {
      if (!match || Logic.result(match.s) || !Logic.active(match.s).includes(seat)) return;
      Logic.timeout(match.s, seat);
      pump([{ k: 'timeout', seat }]);
    }, Math.max(0, clock.left[seat])));
  }
  active.forEach((seat) => {
    const p = players[seat];
    if (p.kind === 'bot') schedule(seat, G?.slug === 'color-clash' ? rand(1700, 2800) : G?.slug === 'ludo' ? rand(320, 620) : G?.slug === 'chess' ? rand(420, 760) : rand(...BOT_MS));
    // with other people waiting online, an idle player gets one move made for them after 30 seconds;
    // playing alone or on one phone, nobody moves for you, and with a clock the clock decides
    else if (timedTurns() && !clock) {
      const ms = turnLeft(seat);
      schedule(seat, ms);
      if (isHere(p) || p.kind === 'guest') { turnDeadline = Date.now() + Math.max(ms, match.busyUntil - Date.now()); setTurnLight({ deadline: turnDeadline, ms: turnMs() }); }
    }
  });
}
/** How long the player to move has left: a fresh count for a new turn, what is left of it otherwise (Ludo). */
function turnLeft(seat) {
  if (G?.slug !== 'ludo') return turnMs();
  const key = `${seat}|${ludoTurnKey(match.s)}`;
  if (match.turnEnd?.key !== key) match.turnEnd = { key, at: Date.now() + turnMs() };
  return Math.max(0, match.turnEnd.at - Date.now());
}
/** The time the player to move has used since their turn began comes off their clock. */
function chargeClock(seat) {
  const clock = match?.s.clock;
  if (!clock || !match.turnAt || paused) return;
  clock.left[seat] = Math.max(0, clock.left[seat] - (Date.now() - match.turnAt));
  match.turnAt = Date.now();
}
function schedule(seat, ms) {
  const wait = Math.max(ms, match.busyUntil - Date.now());
  match.timers.set(seat, setTimeout(() => autoMove(seat), wait));
}
function autoMove(seat) {
  if (!match || Logic.result(match.s) || !Logic.active(match.s).includes(seat)) return;
  // a person's turn that ran out (with people): one lifeline gone, counted once a turn; the third time
  // the game takes them out (Ludo: Logic.strike)
  const pl = match.players[seat];
  if (pl.kind !== 'bot' && G.slug === 'carrom' && isHere(pl)) {
    // the shot's time ran out: the computer takes it, and says so
    world?.story?.emojiPop('⏰', isMe(seat) ? 'Time up: the computer shot for you' : `${pl.name || ''}: time up`);
    audioManager.play('alert');
  }
  if (pl.kind !== 'bot' && timedTurns() && Logic.strike) {
    const turnKey = match.s.die == null ? (match.s.rollId ?? 0) + 1 : (match.s.rollId ?? 0);
    if (pl.lastStrike !== turnKey) {
      pl.lastStrike = turnKey;
      const ev = Logic.strike(match.s, seat);
      if (ev.some(e => e.k === 'offline')) {
        // playing the computer and no person is left in the game: it is over, and that player lost
        const people = match.players.some((q, i) => q.kind !== 'bot' && !(match.s.out || []).includes(i));
        if (!people && !room && !guest && Logic.concede) ev.push(...Logic.concede(match.s, seat));
        pump(ev); return;   // out: the next player goes on
      }
    }
  }
  const legal = Logic.moves(match.s, seat);
  // an easier bot sometimes just makes any legal move; only when the seat is a real bot
  const slip = match.players[seat].kind === 'bot' && !match.s.level && !Logic.check && legal.length > 1 && G.skill && Math.random() < SLIP[LEVEL];
  const move = slip ? legal[Math.floor(Math.random() * legal.length)] : Logic.bot(match.s, seat, Math.random, legal);
  submit(seat, move);
}
function viewFor(seat) { return Logic.view ? Logic.view(match.s, seat) : match.s; }
function sendView(id, seat, events, result) {
  const active = result ? [] : Logic.active(match.s);
  room.send(id, { t: 'state', me: seat, view: viewFor(seat), legal: active.includes(seat) ? Logic.moves(match.s, seat) : [], active, events, result: result || null });
}
function showHere(events, active, result, names) {
  const { players } = match;
  const here = players.map((p, i) => (isHere(p) ? i : -1)).filter(i => i >= 0);
  // whose eyes are on this phone? With one phone handed round, whoever moves next.
  let me = here.length === 1 ? here[0] : -1;
  if (here.length > 1) {
    const next = active.find(i => here.includes(i));
    me = next ?? match.lastSeat ?? here[0];
  }
  const legal = me >= 0 && active.includes(me) ? Logic.moves(match.s, me) : [];
  const ctx = { me, legal, active, names, pass: here.length > 1, level: LEVEL };
  react(events, players, viewFor(-1));
  if (result) celebrate(result);
  const send = (move) => submit(me, move);
  const needsHandoff = here.length > 1 && Logic.secret && !result && me >= 0 && active.includes(me) && match.lastSeat !== me;
  if (needsHandoff) {
    // the phone changes hands: a blank screen first, so the next player's secret stays theirs
    match.lastSeat = -1;
    board?.draw(viewFor(-1), { me: -1, legal: [], active, names, mine: false }, Logic);
    shown = null;
    show(topBar(G), h('section', { class: 'panel pass' }, [
      h('p', { class: 'lead' }, ['Pass the phone to']),
      h('h1', {}, [names[me]]),
      h('p', {}, ['Nobody else should look.']),
      btn(`I’m ${names[me]}: show me`, () => { match.lastSeat = me; present(viewFor(me), ctx, players, send, null); }, 'primary'),
    ]));
    return;
  }
  match.lastSeat = me;
  landThenShow(events, players, me, () => present(viewFor(me), ctx, players, send, result));
}
/** A move from someone at the table. Checked here, whoever it came from. */
/*
 * Take back a move: only where it's fair and makes sense, against the computer in the games of pure
 * skill (no dice, no hidden cards: an undo there would let you re-roll or peek). It goes back to the
 * start of your last turn, the computer's reply undone with it.
 */
const UNDO_GAMES = new Set(['chess', 'checkers', 'reversi', 'four-in-a-row', 'tic-tac-toe', 'mancala', 'nine-mens-morris', 'dots-and-boxes']);
const canUndo = () => !!match && !room && !guest && !match.opts?.public && UNDO_GAMES.has(G?.slug)
  && match.players.filter(p => p.kind === 'me').length === 1 && match.players.every(p => p.kind === 'me' || p.kind === 'bot');
function undo() {
  if (!canUndo() || !match.history?.length || Logic.result(match.s)) return;
  clearMatchTimers();
  match.s = match.history.pop();
  match.lastMover = -1;
  match.undos = (match.undos || 0) + 1;
  match.busyUntil = 0;
  audioManager.play('whoosh');
  buzz('tap');
  world?.story?.emojiPop?.('↶', say.movedBack);
  pump([]);
}
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && !e.target.closest?.('input, textarea') && !document.querySelector('.sheet')) hint(); });
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.closest?.('input, textarea')) { e.preventDefault(); undo(); } });
/**
 * A hint, in the same fair places as undo: the computer works out a good move for you, and the board
 * shows only that one (its piece and where it goes glow). Make it, or tap "All moves" to choose freely.
 */
function hint() {
  if (!canUndo() || LEVEL === 'hard' || !shown || shown.result || !shown.ctx.mine || shown.ctx.hinting || !shown.ctx.legal?.length) return;
  const me = shown.ctx.me;
  const best = Logic.bot(match.s, me, Math.random, Logic.moves(match.s, me));
  const i = shown.ctx.legal.findIndex(m => keepKey(m) === keepKey(best));
  if (i < 0) return;
  match.hints = (match.hints || 0) + 1;
  audioManager.play('reveal');
  buzz('tap');
  const full = shown.ctx;
  present(shown.view, { ...full, legal: [full.legal[i]], hinting: full }, shown.players, shown.send, null);
}
/** Back to every move after a hint. */
function unhint() {
  if (!shown?.ctx.hinting) return;
  present(shown.view, shown.ctx.hinting, shown.players, shown.send, null);
}
function submit(seat, move) {
  if (!match || !move || typeof move !== 'object') return false;
  const { s } = match;
  if (Logic.result(s) || !Logic.active(s).includes(seat)) return false;
  const legal = Logic.moves(s, seat);
  const key = keepKey(move);
  let chosen = legal.find(m => keepKey(m) === key);
  if (!chosen && Logic.check) chosen = Logic.check(s, seat, move);
  if (!chosen) return false;
  // the start of your turn is kept, so it can be taken back (a multi-jump or an extra turn is one turn)
  if (match.players[seat]?.kind === 'me' && match.lastMover !== seat && canUndo()) {
    (match.history ||= []).push(JSON.parse(JSON.stringify(s)));
    if (match.history.length > 60) match.history.shift();
  }
  match.lastMover = seat;
  chargeClock(seat);
  const events = Logic.apply(s, seat, chosen, Math.random) || [];
  if (s.clock && !Logic.result(s)) s.clock.left[seat] += s.clock.inc || 0;
  pump(events);
  return true;
}
/** The sound (and buzz) at the end of a match, for the person holding this phone. */
function endSound(winners, mine) {
  if (!winners?.length) { audioManager.play('draw-game'); return; }
  // nobody of ours at the table (watching), or everybody is (pass the phone): just celebrate
  if (!mine.length || mine.length > 1) { audioManager.play('victory'); return; }
  const won = winners.includes(mine[0]);
  audioManager.play(won ? 'victory' : 'lose');
  buzz(won ? 'win' : 'lose');
  // the Android app: a win rains confetti over the whole screen (src/app/confetti.js)
  if (won) import('../app/confetti.js?v=20261124-0040').then(m => m.confetti()).catch(() => {});
}
function celebrate(result) {
  endSound(result.winners, match ? match.players.map((p, i) => (isHere(p) ? i : -1)).filter(i => i >= 0) : []);
  cheerTable(result.winners, match?.players || []);
}
/** Your record in each game, and your coins and rank: a finished game always counts for something. */
let recorded = false;
/** Wins in a row of matches at the same table (the same game and players), until the page is left. */
let series = { key: '', wins: {}, draws: 0, played: 0 }, seriesDone = false;
function countSeries(result, names) {
  if (seriesDone) return;
  seriesDone = true;
  const key = `${G.slug}|${names.join('|')}`;
  if (series.key !== key) series = { key, wins: {}, draws: 0, played: 0 };
  series.played += 1;
  if (!result.winners?.length) series.draws += 1;
  else result.winners.forEach((w) => { series.wins[w] = (series.wins[w] || 0) + 1; });
}
/** "Series: You 2 · Ravi 1 · 1 draw", once there's more than one match to count. */
function seriesLine(names, me) {
  if (series.played < 2) return null;
  const parts = names.map((n, i) => `${i === me ? say.you : n} ${series.wins[i] || 0}`);
  if (series.draws) parts.push(fill(say.draws, { n: series.draws }));
  return fill(say.series, { n: series.played, list: parts.join(' · ') });
}
const cpfBattleStartedAt = Date.now();
const FREE_BATTLE_MIN_MS = 120 * 1000;
function getCpfBattleMeta() {
  try {
    const qp = new URLSearchParams(location.search);
    const cpfWin = Math.max(0, Math.min(10, Math.floor(Number(qp.get('cpfWin') || 0))));
    const battleMatchId = qp.get('cpfBattle') || '';
    const isFree = qp.get('cpfFree') === '1';
    return { active: Boolean(cpfWin > 0 && battleMatchId), cpfWin, battleMatchId, isFree };
  } catch {
    return { active: false, cpfWin: 0, battleMatchId: '', isFree: false };
  }
}

function mountCpfBattleHud() {
  const meta = getCpfBattleMeta();
  document.querySelector('.cp-battle-hud')?.remove();
  if (!meta.active) return;
  const gemSvg = '<svg width="15" height="15" viewBox="0 0 64 64" aria-hidden="true"><polygon points="32,3 55,18 55,46 32,61 9,46 9,18" fill="#0ea5e9" stroke="#fde047" stroke-width="4"/><polygon points="32,10 47,21 47,43 32,54 17,43 17,21" fill="#4c1d95"/><text x="32" y="38" text-anchor="middle" fill="#fff" font-family="sans-serif" font-weight="900" font-size="16">CPF</text></svg>';
  const pill = h('div', { class: 'cp-battle-hud', 'aria-label': `CPF Battle Prize ${meta.cpfWin} CPF` }, [
    h('span', { class: 'cp-battle-hud__tag' }, ['⚔️ BATTLE']),
    h('span', { class: 'cp-battle-hud__gem', html: gemSvg }),
    h('strong', { class: 'cp-battle-hud__val' }, [`WIN +${meta.cpfWin} CPF`]),
  ]);
  document.body.append(pill);
}
mountCpfBattleHud();

function recordLocalBattleWinActivity(cpfWin, subText) {
  const entry = {
    kind: 'credit',
    amount: cpfWin,
    title: `🏆 ${G?.name || 'Ludo'} CPF Battle Win`,
    sub: `${subText} · ${new Date().toLocaleString()}`,
    at: Date.now(),
  };
  try {
    const prev = JSON.parse(localStorage.getItem('chitplay.cpf.localActivity.v1') || '[]');
    const next = [entry, ...(Array.isArray(prev) ? prev : [])].slice(0, 10);
    localStorage.setItem('chitplay.cpf.localActivity.v1', JSON.stringify(next));
  } catch {}
  try {
    const feed = JSON.parse(localStorage.getItem('chitplay.notify.feed.v1') || '[]');
    const item = {
      id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: 'cpf',
      title: `${entry.title} (+${cpfWin} CPF)`,
      body: entry.sub,
      route: '',
      sender: null,
      ts: Date.now(),
      unread: false,
    };
    const nextFeed = [item, ...(Array.isArray(feed) ? feed : [])].slice(0, 100);
    localStorage.setItem('chitplay.notify.feed.v1', JSON.stringify(nextFeed));
  } catch {}
}

function awardCpfBattleWin(subText = 'You won the 1v1 CPF Battle!') {
  const meta = getCpfBattleMeta();
  if (!meta.active) return false;
  const guardKey = `chitplay.cpfWin.${meta.battleMatchId}`;
  if (sessionStorage.getItem(guardKey) === '1') return false;
  sessionStorage.setItem(guardKey, '1');
  recordLocalBattleWinActivity(meta.cpfWin, subText);
  try {
    const curVault = JSON.parse(localStorage.getItem('chitplay.cpf.vault') || 'null') || {};
    curVault.balance = Math.max(0, Number(curVault.balance || 0)) + meta.cpfWin;
    curVault.rewardCpf = Math.max(0, Number(curVault.rewardCpf || 0)) + meta.cpfWin;
    localStorage.setItem('chitplay.cpf.vault', JSON.stringify(curVault));
  } catch {}
  const creditPromise = import('../app/firebase.js?v=20261124-0040').then(async fb => {
    const u = fb.currentUser?.() || await fb.ready?.();
    if (u?.uid && fb.creditRewardCpf) {
      const res = await fb.creditRewardCpf(u.uid, meta.cpfWin, `CPF Battle Win (${G?.name || 'Ludo'})`);
      if (res?.ok && res.vault) {
        try { localStorage.setItem('chitplay.cpf.vault', JSON.stringify(res.vault)); } catch {}
      }
    }
  }).catch(() => {});
  try { audio('victory'); haptic('win'); } catch {}
  import('../app/confetti.js?v=20261124-0040').then(m => m.confetti?.({ pieces: 130, ms: 2200 })).catch(() => {});
  document.querySelector('.cp-battle-win-modal')?.remove();
  const gemBig = '<svg width="58" height="58" viewBox="0 0 64 64" aria-hidden="true"><polygon points="32,3 55,18 55,46 32,61 9,46 9,18" fill="#0ea5e9" stroke="#fde047" stroke-width="4"/><polygon points="32,10 47,21 47,43 32,54 17,43 17,21" fill="#4c1d95"/><text x="32" y="38" text-anchor="middle" fill="#fff" font-family="sans-serif" font-weight="900" font-size="16">CPF</text></svg>';
  const collectBtn = h('button', {
    type: 'button',
    class: 'cp-battle-win-btn',
    onclick: async () => {
      collectBtn.disabled = true;
      collectBtn.textContent = 'Updating Vault…';
      try { await Promise.race([creditPromise, new Promise(r => setTimeout(r, 2500))]); } catch {}
      pop.remove();
      leaveAll();
      location.href = '../?openCpfReport=1';
    },
  }, ['🎉 Collect & View Activity']);
  const pop = h('div', { class: 'cp-battle-win-modal', role: 'dialog', 'aria-modal': 'true' }, [
    h('div', { class: 'cp-battle-win-box' }, [
      h('div', { class: 'cp-battle-win-glow', 'aria-hidden': 'true' }),
      h('div', { class: 'cp-battle-win-ico', html: gemBig }),
      h('span', { class: 'cp-battle-win-badge' }, ['🏆 CPF BATTLE WINNER']),
      h('h2', { class: 'cp-battle-win-title' }, [`+${meta.cpfWin} CPF Won!`]),
      h('p', { class: 'cp-battle-win-sub' }, [`You won +${meta.cpfWin} CPF! · ${subText}`]),
      collectBtn,
    ]),
  ]);
  document.body.append(pop);
  return true;
}

function handleCpfBattleForfeit(oppName, oppObj) {
  const meta = getCpfBattleMeta();
  if (!meta.active) return false;
  const elapsed = Date.now() - cpfBattleStartedAt;
  if (meta.isFree && elapsed < FREE_BATTLE_MIN_MS) {
    const remSec = Math.max(1, Math.ceil((FREE_BATTLE_MIN_MS - elapsed) / 1000));
    showOpponentLeftModal({
      game: G,
      opponent: oppObj || { name: oppName },
      title: '2 Min Minimum Required',
      text: `${oppName} left too early (${remSec}s short of 2 min). Free Battle requires at least 2 minutes of play to earn +${meta.cpfWin} CPF — no CPF credited.`,
      confirmText: 'Go Home',
      cancelText: 'Keep Playing',
      label: 'Early Forfeit',
      tag: '⏳ 2 MIN RULE',
    }).then(goHome => { if (goHome) { leaveAll(); location.href = '../'; } }).catch(() => {});
    return true;
  }
  awardCpfBattleWin(`${oppName} left the match — You win by forfeit!`);
  return true;
}

function recordResult(result, ctx) {
  holdPopups(false);
  if (recorded || ctx.me < 0 || ctx.pass) return null;
  recorded = true;
  // Lucky Shot: not a game won or lost, a bonus: the coins pocketed go to your wallet, once
  if (luckyRun()) {
    const reward = Math.max(0, Math.round(Number(result.scores?.[0]) || 0));
    if (reward) profile.addCoins(reward);
    world?.story?.emojiPop?.('💰', reward ? `+${reward} coins in your wallet` : 'No coins today: try again tomorrow');
    return { played: 0, won: 0, streak: 0, coins: reward, gained: 0 };
  }
  const won = (result.winners || []).includes(ctx.me);
  const key = `chitplay.record.${G.slug}`;
  let rec = { played: 0, won: 0, streak: 0 };
  try { rec = { ...rec, ...JSON.parse(localStorage.getItem(key)) }; } catch {}
  rec.played += 1;
  if (won) { rec.won += 1; rec.streak += 1; } else rec.streak = 0;
  // records worth chasing: the longest run of wins, and (where points matter) the best score
  const mine = Number(result.scores?.[ctx.me]);
  const newStreak = rec.streak > 1 && rec.streak > (rec.bestStreak || 0);
  const newScore = SCORED.has(G.slug) && !result.lowWins && Number.isFinite(mine) && rec.played > 1 && mine > (rec.bestScore || 0);
  rec.bestStreak = Math.max(rec.bestStreak || 0, rec.streak);
  if (SCORED.has(G.slug) && !result.lowWins && Number.isFinite(mine)) rec.bestScore = Math.max(rec.bestScore || 0, mine);
  try { localStorage.setItem(key, JSON.stringify(rec)); } catch {}
  if (newScore) popup('🏆', 'New best score!', `${mine}: your best ever at ${G.name}.`);
  else if (newStreak) popup('🔥', `${rec.streak} wins in a row!`, 'Your longest winning streak yet.');
  rec.newBest = newScore ? mine : null;
  rec.newStreak = newStreak;
  refreshBest();
  paintStatus();
  if (won) awardCpfBattleWin(`You defeated your rival in ${G.name}!`);
  const done = gameFinished({ slug: G.slug, won, mode: room || guest ? 'nearby' : 'local', online: !!match?.opts?.public });
  return { ...rec, coins: done.coins, gained: done.gained };
}
let lastRecord = null;
/** The slate on the wall: this game, and how you have done at it. */
function chalkSlate() {
  if (!world?.story?.setSlate || !G) return;
  const st = playStats();
  const rp = rankProgress();
  const room = roomLevel();
  world.story.setSlate(G.name, [
    `Player L${rp.index + 1} ${rp.title}`,
    rp.next ? `Next +${rp.next.at - rp.points} pts` : 'Top rank reached',
    `Room L${room.level} ${room.title}`,
    `Played ${st.plays?.[G.slug] || 0} · Won ${st.wins?.[G.slug] || 0}`,
  ]);
}
function liveGuestIds() {
  if (!room || !match) return [];
  return [...room.guests.entries()]
    .filter(([, g]) => match.players.some(p => p.kind === 'guest' && p.token === g.token))
    .map(([id]) => id);
}
function setPostgameOfferNote(text, state = 'idle') {
  if (!postgameOfferNote?.isConnected) return;
  postgameOfferNote.replaceChildren();
  postgameOfferNote.hidden = !text;
  if (text) {
    postgameOfferNote.append(document.createTextNode(text));
    if (state === 'declined') {
      const noteSpan = h('span', { style: 'display:block; margin:6px 0; color:#ffd27a; font-weight:700;' }, ['Opponent declined rematch.']);
      postgameOfferNote.append(noteSpan);
      postgameOfferNote.append(btn('⚡ Match with another player', findAnotherPlayer, 'result-find'));
    }
  }
  document.querySelectorAll('.result-actions .btn').forEach(button => { button.disabled = state === 'waiting'; });
}
function findAnotherPlayer() {
  const url = new URL(location.href);
  url.searchParams.set('mode', 'online');
  url.searchParams.delete('join');
  leaveAll();
  location.assign(url.href);
}
function clearPendingOffer() {
  if (pendingOffer?.timer) clearTimeout(pendingOffer.timer);
  pendingOffer = null;
}
function showOfferPrompt({ kind, game, fromName, opponent }, reply) {
  document.querySelectorAll('.offer-sheet, .cp-rematch-modal').forEach(el => el.remove());
  let answered = false;
  const opp = opponent && typeof opponent === 'object'
    ? { ...opponent, name: opponent.name || fromName || 'Opponent' }
    : { name: fromName || 'Opponent' };
  showRichRematchModal({ game, opponent: opp, kind: kind || 'again' }).then((ok) => {
    if (answered) return;
    answered = true;
    reply(!!ok);
  });
}
async function beginOfferedMatch(offer) {
  if (!room || guest || !match) return;
  const current = match;
  const players = current.players.map(p => p.kind === 'guest' && !guestLive(p) ? { ...p, kind: 'bot' } : p);
  if (offer.kind === 'again') {
    startMatch(players, current.opts);
    return;
  }
  const next = gameBySlug(offer.game);
  if (!next || next.video || players.length > next.max) throw new Error('The offered game is unavailable for this table.');
  const publicMatch = !!current.opts?.public || !!room.isPublic;
  await loadGame(next);
  chosenStyle = next.modes?.[0]?.[0] || null;
  try {
    const url = new URL(location.href);
    url.searchParams.set('game', next.slug);
    ['mode', 'style', 'n', 'rules'].forEach(k => url.searchParams.delete(k));
    history.replaceState(null, '', url);
  } catch {}
  room.broadcast({ t: 'lobby', arcade: true, game: next.slug, players: players.map(p => p.name) });
  const opts = { ...(chosenStyle ? { style: chosenStyle } : {}), ...(publicMatch ? { public: true } : {}) };
  startMatch(seededPlayers(players, Math.max(players.length, next.min)), opts);
}
function resolveOffer(id, accept, expired = false) {
  const offer = pendingOffer;
  if (!offer || offer.id !== id) return;
  clearPendingOffer();
  if (offer.source === 'guest') document.querySelectorAll('.offer-sheet, .cp-rematch-modal').forEach(el => el.remove());
  const status = accept ? 'accepted' : expired ? 'expired' : 'declined';
  const response = { t: 'offerResult', id, status };
  if (offer.source === 'host') room?.broadcast(response);
  else room?.send(offer.fromId, response);
  setPostgameOfferNote(accept ? '' : expired ? say.offerExpired : say.offerDeclined, accept ? 'idle' : 'declined');
  if (!accept) return;
  beginOfferedMatch(offer).catch((e) => {
    console.error('[table] offered game', e);
    message('Couldn’t start the next game', 'Return to the room and try again.', btn(say.backToRoom, () => switchGame(G), 'primary'));
  });
}
function offerFromGuest(id, seat, msg) {
  if (typeof msg.id !== 'string' || msg.id.length > 64) return;
  if (!match || !Logic.result(match.s)) { room.send(id, { t: 'offerResult', id: msg.id, status: 'busy' }); return; }
  if (pendingOffer) { room.send(id, { t: 'offerResult', id: msg.id, status: 'busy' }); return; }
  const request = normalizeOfferRequest(msg, { currentGame: G, gameBySlug, playerCount: match.players.length });
  if (!request) {
    room.send(id, { t: 'offerResult', id: msg.id, status: 'declined' });
    return;
  }
  const offer = { ...request, game: request.game.slug, source: 'guest', fromId: id, timer: null };
  pendingOffer = offer;
  offer.timer = setTimeout(() => resolveOffer(offer.id, false, true), 30000);
  showOfferPrompt({
    ...offer,
    game: request.game,
    fromName: match.players[seat]?.name || msg.fromAcct?.name,
    opponent: { ...(match.players[seat] || {}), ...(msg.fromAcct || {}), name: match.players[seat]?.name || msg.fromAcct?.name || 'Opponent' },
  }, accept => resolveOffer(offer.id, accept));
}
function replyToOffer(id, msg) {
  const offer = pendingOffer;
  const result = applyOfferReply(offer, id, msg);
  if (result.outcome) resolveOffer(offer.id, result.outcome === 'accepted');
  else if (result.offer !== offer) pendingOffer = result.offer;
}
function createOffer(kind, gameSlug = G.slug) {
  const ended = guest ? guestState.started && guestState.result : !!match && !!Logic.result(match.s);
  if (!ended || sentOfferId || pendingOffer || Date.now() - lastOfferSent < 1000) return;
  const people = guest ? guestState.players.length : match.players.length;
  const request = normalizeOfferRequest({ id: 'local', kind, game: gameSlug }, { currentGame: G, gameBySlug, playerCount: people });
  if (!request) return;
  const game = request.game;
  lastOfferSent = Date.now();
  const fromAcct = (() => {
    const a = appAccount?.();
    let ph = '';
    try { ph = localStorage.getItem('chitplay.photo') || ''; } catch {}
    return {
      name: profile.name || 'Player',
      cpid: a?.id || '',
      uid: a?.uid || '',
      photo: ph,
      gender: a?.gender || 'm',
      country: a?.country || 'IN',
    };
  })();
  if (guest) {
    const id = newToken();
    sentOfferId = id;
    guest.send({ t: 'offer', id, kind, game: game.slug, fromAcct });
    setPostgameOfferNote(say.offerSent, 'waiting');
    return;
  }
  if (!room || pendingOffer) return;
  const targets = liveGuestIds();
  if (!targets.length) return;
  const offer = { id: newToken(), kind, game: game.slug, source: 'host', targets: new Set(targets), timer: null };
  pendingOffer = offer;
  offer.timer = setTimeout(() => resolveOffer(offer.id, false, true), 30000);
  room.broadcast({ t: 'offer', id: offer.id, kind, game: game.slug, fromAcct });
  setPostgameOfferNote(say.offerSent, 'waiting');
}
function showResult(result, ctx, players) {
  audioManager.musicStop();
  setTimeout(chalkSlate, 600);
  const levelUp = chessLevelUp(result, ctx);
  if (levelUp) setTimeout(() => notice({ icon: '♟️', title: `Level up: ${chessName(levelUp)}!`, body: `You beat ${an(chessName(levelUp))} player, so that is your level now. Online, you are matched with ${chessName(levelUp)} players.` }), 900);
  lastRecord = recordResult(result, ctx) || lastRecord;
  // Lucky Shot: no winner and no loser, just what went in your wallet; no "Play again" (once a day)
  if (luckyRun()) {
    const coins = Math.max(0, Number(result.scores?.[0]) || 0);
    show(topBar(G), h('section', { class: 'panel result lucky-result' }, [
      h('div', { class: 'lucky-result__coin', 'aria-hidden': 'true' }, [coins ? '💰' : '🍀']),
      h('h1', {}, [coins ? `+${coins} coins!` : 'No coins this time']),
      h('p', { class: 'lead' }, [coins ? 'Your Lucky Shot coins are in your wallet. A new Lucky Shot is ready tomorrow.' : 'The coins stayed out today. A new Lucky Shot is ready tomorrow.']),
      h('div', { class: 'result-actions' }, [
        btn('🎯 Play Carrom', () => { location.href = '../?pick=carrom'; }, 'primary'),
        btn('All games', () => { location.href = '../'; }),
      ]),
    ]));
    return;
  }
  const names = players.map(p => p.name);
  countSeries(result, names);
  const seriesNow = seriesLine(names, ctx.pass ? -1 : ctx.me);
  const order = names.map((n, i) => [n, result.scores[i], i]).sort((a, b) => (result.lowWins ? a[1] - b[1] : b[1] - a[1]));
  const won = result.winners || [];
  // a team game (Werewolf): one side wins together, it is not a tie
  const teamWin = won.length > 1 && result.team;
  const title = !won.length ? (result.story ? 'The story unfolds…' : say.draw)
    : teamWin ? (won.includes(ctx.me) ? `🏆 ${result.team} win: so do you!` : ctx.me >= 0 && !ctx.pass ? `😵 ${result.team} win this time` : `🏆 ${result.team} win!`)
    : won.length > 1 ? 'A tie at the top!' : won[0] === ctx.me ? `🏆 ${say.youWin}` : ctx.me >= 0 && !ctx.pass ? `😵 You lost! ${fill(say.wins, { name: names[won[0]] })}` : fill(say.wins, { name: names[won[0]] });
  const iAmHost = !guest;
  const hasOpponent = !!guest || liveGuestIds().length > 0;
  postgameOfferNote = h('div', { class: 'result-feedback', role: 'status', 'aria-live': 'polite', hidden: true });
  const aiBot = !hasOpponent && iAmHost ? match.players.find(p => p.kind === 'bot') : null;
  let aiRematchTimer = 0;
  const againButton = hasOpponent
    ? btn(say.offerRematchButton, () => createOffer('again'), 'primary')
    : iAmHost
      ? btn(say.playAgain, async (e) => { clearTimeout(aiRematchTimer); if (e?.currentTarget) e.currentTarget.disabled = true; const next = match.players.map(p => ((p.kind === 'guest' && !guestLive(p)) ? { ...p, kind: 'bot' } : p)); const opts = match.opts; if (!playingWithPeople()) await adBreak(`${G.slug}-again`, { pause: () => audioManager.musicPause(true), resume: () => audioManager.musicPause(false) }); startMatch(next, opts); }, 'primary')
      : h('p', { class: 'lead' }, [say.waitHostAgain]);
  const oppPlayer = null;
  const oppSocialCard = null;
  const anotherButton = hasOpponent
    ? btn(say.offerAnotherButton, () => openGamePicker(game => createOffer('game', game.slug)))
    : iAmHost && inFriendsRoom()
      ? btn(say.anotherGame, () => openGamePicker())
      : null;
  const resultActions = h('div', { class: 'result-actions' }, [
    againButton,
    // Chess in the app: what went right and wrong, move by move (Chess.com's Game Review)
    G?.slug === 'chess' && APP_CARDS && match?.s?.hist?.length ? btn('📊 Game review', () => chessReview(match.s, names, ctx.me)) : null,
    anotherButton,
    iAmHost && inFriendsRoom() ? btn(say.backToRoom, () => switchGame(G)) : null,
  ].filter(Boolean));
  const resultMore = h('details', { class: 'result-more' }, [
    h('summary', {}, [say.more]),
    guest || inFriendsRoom() ? null : suggestionRow(G.slug, '../', won.includes(ctx.me) ? 'Try these next' : 'Or try another game'),
    h('a', { class: 'btn', href: '../', onclick: async (e) => {
      e.preventDefault();
      leaveAll();
      try { await adBreak(`${G.slug}-exit`, { pause: () => audioManager.musicPause(true), resume: () => {} }); } catch {}
      location.href = '../';
    } }, [say.allGames]),
    h('button', { type: 'button', class: 'btn rules', style: 'width:100%; margin-top:6px;', onclick: () => openRules(G) }, [say.howTo || '📖 How to Play']),
    hotPrompt(G.slug, G.name),
  ]);
  show(topBar(G), h('section', { class: 'panel panel--result' }, [
    h('h1', {}, [title]),
    result.note ? h('p', { class: 'lead' }, [result.note]) : null,
    seriesNow ? h('p', { class: 'record record--series' }, [seriesNow]) : null,
    match?.undos || match?.hints ? h('p', { class: 'lead' }, [[match.undos ? fill(say.takenBack, { n: match.undos }) : '', match.hints ? fill(say.hintsUsed, { n: match.hints }) : ''].filter(Boolean).join(' · ')]) : null,
    result.story ? h('div', { class: 'chit open story' }, result.story.map(line => h('p', { class: 'line' }, [line]))) : h('ol', { class: 'board' }, order.map(([n, v, i]) => { const place = order.filter(o => (result.lowWins ? o[1] < v : o[1] > v)).length; return h('li', { class: won.includes(i) ? 'first' : '' }, [h('span', {}, [`${['🥇', '🥈', '🥉'][place] || place + 1} ${n}`]), h('strong', {}, [String(v)])]); })),
    lastRecord?.newBest ? h('p', { class: 'record record--best' }, [fill(say.newBestScore, { n: lastRecord.newBest })]) : lastRecord?.newStreak ? h('p', { class: 'record record--best' }, [fill(say.bestStreakLine, { n: lastRecord.streak })]) : null,
    lastRecord ? h('p', { class: 'record' }, [fill(say.record, lastRecord), lastRecord.streak > 1 ? ` · ${fill(say.streak, { n: lastRecord.streak })}` : '', lastRecord.coins ? ` · ${fill(say.coins, { n: lastRecord.coins })}` : '']) : null,
    (() => {
      const rp = rankProgress();
      return h('div', { class: 'rankline' }, [h('span', {}, [`${rp.icon} ${rp.title}`]), h('div', { class: 'rankbar' }, [h('i', { style: `width:${Math.round(rp.share * 100)}%` })]), lastRecord?.gained ? h('small', {}, [`+${lastRecord.gained} rank points`]) : null]);
    })(),
    trollBar(ctx),
    oppSocialCard,
    resultActions,
    window.Capacitor?.isNativePlatform?.() ? (() => {
      const wonMatch = won.includes(ctx.me) && Number(lastRecord?.coins || 0) > 0;
      const bonusCoins = wonMatch ? Number(lastRecord.coins) : 150;
      const idleLbl = wonMatch ? `🎬 2x Match Win (+${bonusCoins} Bonus 🪙)` : '🎬 Watch Ad · +150 Bonus Coins 🪙';
      return btn(idleLbl, async (e) => {
        const b = e.currentTarget;
        b.disabled = true;
        b.textContent = 'Loading video ad…';
        try {
          const ads = await import('../app/native-ads.js?v=20261124-0100');
          const earned = ads.rewardOn() ? await ads.appReward({ pause: () => audioManager.musicPause(true), resume: () => audioManager.musicPause(false) }) : false;
          if (earned) {
            profile.addCoins(bonusCoins, { reason: wonMatch ? '2x Match Win Ad' : 'Bonus Coins Ad' });
            b.textContent = wonMatch ? `✓ 2x Win Claimed (+${bonusCoins} 🪙)!` : '✓ +150 Bonus Coins Added!';
          } else {
            b.textContent = idleLbl;
            b.disabled = false;
          }
        } catch {
          b.textContent = idleLbl;
          b.disabled = false;
        }
      });
    })() : null,
    postgameOfferNote,
    btn(won.includes(ctx.me) ? '📤 Share my win' : '📤 Share', async () => {
      let pic = null;
      try { const img = new Image(); img.src = world?.story?.snapshot?.() || ''; await img.decode(); pic = img; } catch {}
      const card = resultImage({ picture: pic, game: G, headline: won.includes(ctx.me) ? 'I won!' : title.replace(/^\S+ /, ''), sub: names.join(' · ') });
      await shareResult({ canvas: card, text: won.includes(ctx.me) ? `I just won ${G.name} on ChitPlay 🏆 Think you can beat me? Free, no download:` : `Let's play ${G.name} together on ChitPlay! Free, no download:`, slug: G.slug });
    }, 'result-share'),
    resultMore,
    // the only ad in a game: last on the result screen, below every button (src/arcade/ads.js)
    resultAd(),
  ]));
}

/* ─── the first screen of a game: pick how to play ─── */
function intro(game) {
  const sizes = [];
  for (let n = game.min; n <= Math.min(game.max, 6); n++) sizes.push(n);
  let size = game.seats;
  chosenStyle = chosenStyle || game.modes?.[0]?.[0] || null;
  const leadEl = h('p', { class: 'lead' });
  const updateLead = () => {
    const meta = gameSummaryMeta(game, { seats: size, style: chosenStyle });
    leadEl.textContent = `${game.blurb} ${meta.kindText} · ${meta.playersText} · about ${meta.minutesText}.`;
  };
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Players at the table' });
  const paintChips = () => {
    chips.replaceChildren(...sizes.map(n => h('button', { type: 'button', class: `chip${n === size ? ' on' : ''}`, 'aria-pressed': String(n === size), onclick: () => { size = n; paintChips(); } }, [String(n)])));
    updateLead();
  };
  const modes = h('div', { class: 'chips' });
  const modeHelp = h('p', { class: 'lead' });
  const paintModes = () => {
    if (game.modes) {
      modes.replaceChildren(...game.modes.map(([id, label]) => h('button', { type: 'button', class: `chip wide${id === chosenStyle ? ' on' : ''}`, 'aria-pressed': String(id === chosenStyle), onclick: () => { chosenStyle = id; paintModes(); } }, [label])));
      modeHelp.textContent = game.modes.find(m => m[0] === chosenStyle)?.[2] || '';
    }
    updateLead();
  };
  paintChips();
  paintModes();
  show(topBar(game), h('section', { class: 'panel' }, [
    h('div', { style: 'display:flex; align-items:center; gap:10px; margin-bottom:4px;' }, [
      gameIconSvg(game.slug, 38) ? h('span', { style: 'display:inline-flex;', html: gameIconSvg(game.slug, 38) }) : h('span', { style: 'font-size:28px;' }, [game.icon || '🎲']),
      h('div', {}, [
        h('h1', { style: 'margin:0;' }, [game.name]),
        h('small', { style: 'color:#86efac; font-weight:800; font-size:11.5px;' }, ['🤖 Solo vs AI Champions · Instant Play']),
      ]),
    ]),
    leadEl,
    sizes.length > 1 ? h('div', { class: 'opt' }, [h('span', {}, ['Players']), chips]) : null,
    game.modes ? h('div', { class: 'opt' }, [h('span', {}, ['Mode']), modes]) : null,
    game.modes ? modeHelp : null,
    btn('▶ Play vs AI Champions', () => solo(size), 'primary'),
    btn(`📖 ${say.howTo}`, () => openRules(game)),
  ]));
}
function solo(size) {
  const mePhoto = profile.photo || localStorage.getItem('chitplay.photo');
  const meAcctData = appAccount() || myAcct() || {};
  const mePlayer = {
    name: myName(),
    kind: 'me',
    look: myLook(),
    acct: myAcct(),
    photo: mePhoto,
    gender: meAcctData.gender || profile.gender || 'm'
  };
  startMatch(seededPlayers([mePlayer], size), styleOpts());
}
function getArenaOpponent(botId) {
  let opp = null;
  try {
    const raw = localStorage.getItem('chitplay.arena.opponent');
    if (raw) opp = JSON.parse(raw);
  } catch (e) {}
  if (!opp || (botId && opp.uid !== botId && opp.cpid !== botId)) {
    try { opp = findBot(botId); } catch {}
  }
  if (!opp) {
    try {
      const bots = getBotsForCountry(myAcct()?.country || 'IN');
      opp = bots[Math.floor(Math.random() * bots.length)] || bots[0];
    } catch {}
  }
  return opp;
}
function startArenaMatch(game, botId) {
  const opp = getArenaOpponent(botId);
  const myPhoto = profile.photo || localStorage.getItem('chitplay.photo');
  const meAcctData = appAccount() || myAcct() || {};
  const mePlayer = {
    name: myName(),
    kind: 'me',
    photo: myPhoto,
    gender: meAcctData.gender || profile.gender || 'm',
    look: myLook(),
    acct: myAcct()
  };

  const oppPhoto = resolvePhotoUrl(opp?.photo) || `../assets/bots/${opp?.gender === 'm' ? 'male_bot_1.jpg' : 'female_bot_1.jpg'}`;
  const oppLook = localLook(opp?.gender || 'f');
  const championPlayer = {
    name: opp?.name || 'Ananya Sharma',
    kind: 'bot',
    photo: oppPhoto,
    gender: opp?.gender || 'f',
    look: oppLook,
    acct: {
      cpid: opp?.cpid || 'CP29100000',
      uid: opp?.uid || 'bot_arena',
      country: opp?.country || 'IN',
      city: opp?.city || 'Regional',
      gender: opp?.gender || 'f',
      lv: opp?.lv || 6
    }
  };

  if (opp?.cpid) { try { localStorage.setItem(`chitplay.avatar.cache.${opp.cpid}`, oppPhoto); } catch {} }
  if (opp?.name) { try { localStorage.setItem(`chitplay.avatar.cache.${opp.name}`, oppPhoto); } catch {} }

  const urlSeats = Number(new URLSearchParams(location.search).get('n') || 0);
  const totalSeats = Math.min(game?.max || 4, Math.max(game?.min || 2, urlSeats || 2));
  const initialPlayers = [mePlayer, championPlayer];
  const finalPlayers = totalSeats > 2 ? seededPlayers(initialPlayers, totalSeats) : initialPlayers;

  startMatch(finalPlayers, { arena: true, ...styleOpts() });
}
function watch(size) {
  startMatch(seededPlayers([], size), styleOpts());
}
/** One phone, several people. */
function passSetup(size) {
  const names = [myName()];
  while (names.length < Math.max(size, G.min)) names.push(localName(names).name);
  const list = h('ol', { class: 'names' });
  const err = h('p', { class: 'err', role: 'alert' });
  const paint = () => {
    list.replaceChildren(...names.map((n, i) => h('li', {}, [
      h('input', { value: n, maxlength: '14', 'aria-label': `Player ${i + 1} name`, oninput: (e) => { names[i] = e.target.value; } }),
      h('button', { type: 'button', class: 'x', 'aria-label': `Suggest another name for player ${i + 1}`, onclick: () => { names[i] = localName(names).name; paint(); } }, ['🎲']),
      names.length > G.min ? h('button', { type: 'button', class: 'x', 'aria-label': `Remove ${n}`, onclick: () => { names.splice(i, 1); paint(); } }, ['✕']) : null,
    ])));
    add.disabled = names.length >= G.max;
  };
  const add = btn('+ Add player', () => { names.push(localName(names).name); paint(); });
  paint();
  show(topBar(G), h('section', { class: 'panel' }, [
    h('h1', {}, ['Who’s playing?']),
    h('p', { class: 'lead' }, ['Hand the phone round: the game says whose turn it is.']),
    list, add, err,
    btn('Start', () => {
      const clean = names.map(cleanName).filter(Boolean);
      if (clean.length < G.min) { err.textContent = `This game needs at least ${G.min} players.`; return; }
      if (new Set(clean.map(n => n.toLowerCase())).size !== clean.length) { err.textContent = 'Two players have the same name: change one.'; return; }
      startMatch(clean.map(name => ({ name, kind: 'pass', look: lookFor(name) })), styleOpts());
    }, 'primary'),
    btn('Back', () => intro(G)),
  ]));
}

/* ─── friends nearby, and strangers online ─── */
const ERRORS = {
  errNoRoom: 'No game with that code. Check the number on the host’s phone.',
  errFull: 'That game is full.',
  errStarted: 'That game has already started. Ask them to tap Play again, then join.',
  errBrowser: 'This browser can’t connect to other phones. Try Chrome or Safari.',
  errTimeout: 'The host’s phone didn’t answer. Are you both online?',
  errNetwork: 'Couldn’t reach the internet. Check your connection and try again.',
  errOther: 'Something went wrong. Try again.',
};
const netError = (e) => ERRORS[nearbyError(e)];
function openRoom(code, handlers, soft = false) {
  room = new NearbyHost({
    onChange: () => { welcome(); handlers.onChange?.(); },
    onMessage: (id, msg) => hostMessage(id, msg),
    onLeave: (id) => {
      if (match && !Logic.result(match.s)) {
        const leftPlayer =
          match.players?.find(p => p.guestId === id || p.id === id) ||
          match.players?.find((p, i) => i > 0 && p.kind === 'guest') ||
          match.players?.find((p, i) => i > 0);
        const oppName = leftPlayer?.name || 'Opponent';
        if (handleCpfBattleForfeit(oppName, leftPlayer)) return;
        showOpponentLeftModal({
          game: G,
          opponent: leftPlayer || { name: oppName },
          title: 'Opponent Left the Game',
          text: `${oppName} left the match. You can keep playing with AI or quit to home.`,
          confirmText: 'Keep Playing',
          cancelText: 'Quit to Home',
          label: 'Opponent Left',
          tag: '🚪 OPPONENT LEFT',
        }).then(keep => { if (!keep) { leaveAll(); location.href = '../'; } }).catch(() => {});
        pump([]);
      }
    },
    onRejoin: (id, token) => {
      if (!match) return;
      const seat = match.players.findIndex(p => p.token === token);
      if (seat < 0) return;
      room.send(id, { t: 'sit', game: G.slug, players: match.players.map(({ name, look, acct, photo }) => {
        const pPhoto = photo || acct?.photo || '';
        return { name, look, ...(acct ? { acct } : {}), ...(pPhoto ? { photo: pPhoto } : {}) };
      }) });
      sendView(id, seat, [], Logic.result(match.s));
      pump([]);
    },
  }, { maxGuests: G.max - 1 });
  room.hostName = myName();
  room.country = homeCountry();
  if (G.slug === 'chess') room.level = myChessLevel();
  room.lv = myLevel();   // strangers looking for a table are matched by level (online)
  // a party's table lead reports the code, so the rest of the table can join it (src/net/party.js)
  return room.open(code, soft).then((c) => { if (c) dispatchEvent(new CustomEvent('chitplay:room-open', { detail: { code: c, slug: G.slug } })); return c; });
}
const welcomed = new Set();
function welcome() {
  room.guests.forEach((g) => {
    if (welcomed.has(g.id)) return;
    welcomed.add(g.id);
    room.send(g.id, { t: 'lobby', arcade: true, game: G.slug });
  });
  [...welcomed].forEach((id) => { if (!room.guests.has(id)) welcomed.delete(id); });
}
function hostMessage(id, msg) {
  if (!match) return;
  const token = room.guests.get(id)?.token;
  const seat = match.players.findIndex(p => p.kind === 'guest' && p.token === token);
  if (seat < 0) return;
  if (msg.t === 'offer') {
    if (Date.now() - (match.players[seat].offerAt || 0) <= 4000) return;
    match.players[seat].offerAt = Date.now();
    offerFromGuest(id, seat, msg);
  } else if (msg.t === 'offerReply') {
    replyToOffer(id, msg);
  } else if (msg.t === 'move') {
    if (!submit(seat, msg.move)) sendView(id, seat, [], Logic.result(match.s));
  } else if (msg.t === 'aim' && G?.slug === 'carrom') {
    const aim = msg.aim;
    if (!aim || ![aim.x, aim.a, aim.p].every(Number.isFinite)) return;
    const clean = { x: Math.max(-0.62, Math.min(0.62, aim.x)), a: aim.a, p: Math.max(0.1, Math.min(1, aim.p)) };
    if (seat !== shown?.ctx?.me) board?.aim(seat, clean.x, clean.a, clean.p, !!msg.line);
    room?.broadcast({ t: 'aim', seat, aim: clean, line: !!msg.line });
  } else if (msg.t === 'talk' && Date.now() - (match.players[seat].saidAt || 0) > 1500) {
    match.players[seat].saidAt = Date.now();
    const senderName = match?.players?.[seat]?.name || 'Opponent';
    if (lines[msg.line]) showInGameMessageNotification(senderName, lines[msg.line], false);
    audioManager.play('select');
    hostTalk(seat, msg.line);
    botReply(seat);
  } else if (msg.t === 'emoji' && CHAT_EMOJIS.includes(msg.e)) {
    if (Date.now() - (match.players[seat].emojiAt || 0) < 400) return;
    match.players[seat].emojiAt = Date.now();
    const to = Number.isInteger(msg.to) && match.players[msg.to] ? msg.to : null;
    const senderName = match?.players?.[seat]?.name || 'Opponent';
    showInGameMessageNotification(senderName, msg.e, false);
    audioManager.play('select');
    showEmoji(seat, msg.e, to);
    room.broadcast({ t: 'emoji', seat, e: msg.e, to });
    botEmoji(seat, to);
  } else if (msg.t === 'customTalk') {
    return;
  } else if (msg.t === 'inGameGift' && msg.gift) {
    const senderName = msg.name || match.players[seat]?.name || 'Opponent';
    showInGameGiftNotification(senderName, msg.gift);
    audioManager.play('cheer');
    world?.story?.emojiPop(msg.gift.icon, `${msg.gift.name} from ${senderName}! ✨`);
    saveInGameChatHistory({ ...(match?.players?.[seat] || {}), name: senderName, ...(msg.acct ? { acct: msg.acct } : {}) }, `[GIFT:${msg.gift.id || 'gift'}:${msg.gift.icon || '🎁'}:${msg.gift.name}:${msg.gift.coins || 0}]`, false);
    if (msg.to === 0 || msg.to == null) {
      import('../app/profile-modal.js?v=20261124-0040').then(pm => pm.creditIncomingGift({ txId: msg.txId || msg.gift?.txId, gift: msg.gift, creditCoins: msg.gift.creditCoins ?? msg.gift.coins ?? 100, fromName: senderName, skipShowcase: true })).catch(() => {});
    }
    room.broadcast({ t: 'inGameGift', from: seat, to: msg.to, gift: msg.gift, txId: msg.txId, name: senderName });
  } else if (msg.t === 'inGameFriendReq') {
    const senderName = msg.name || match.players[seat]?.name || 'Opponent';
    showInGameMessageNotification(senderName, `Sent you a friend request! 🤝`, false);
    try {
      const pendingIn = JSON.parse(localStorage.getItem('chitplay.requests.received') || '[]');
      if (!pendingIn.some(x => (msg.cpid && x.cpid === msg.cpid) || x.name === senderName)) {
        pendingIn.unshift({ name: senderName, cpid: msg.cpid, country: msg.country, gender: msg.gender, uid: msg.uid, ts: Date.now() });
        localStorage.setItem('chitplay.requests.received', JSON.stringify(pendingIn));
      }
    } catch {}
    room.broadcast({ t: 'inGameFriendReq', seat, from: seat, to: msg.to, name: senderName, cpid: msg.cpid, country: msg.country, gender: msg.gender, uid: msg.uid });
  }
}
function lobbyPlayers() {
  const guests = room.list.map(g => ({ name: g.name, kind: 'guest', token: g.token, look: g.look, level: g.level, acct: g.acct || null }));
  return [{ name: room.hostLabel, kind: 'me', look: myLook(), acct: myAcct() }, ...guests];
}
function pushLobby(extra = {}) {
  const names = [room.hostLabel, ...room.list.map(g => g.name)];
  room.broadcast({ t: 'lobby', arcade: true, game: G.slug, players: names, ...extra });
  return names;
}

/* ─── a friends' room: everybody stays in it from game to game, and the host picks what's next ─── */
let wanted = 0;            // seats at the table in a friends' room; computer players take the ones left
let friendsTab = 'host';   // 'host' | 'join' in the unified Friends Room card
/** The games a friends' room can move to: every table game (the TV games have their own screens). */
const ROOM_GAMES = ALL_GAMES.filter(g => !g.video);
const inFriendsRoom = () => !!room && !guest && !match?.opts?.public && !paintPublic;

function arenaGameBanner(gameObj) {
  const g = gameObj || G || gameBySlug(params.get('game'));
  if (!g) return null;
  const svg = gameIconSvg(g.slug, 36);
  return h('div', { class: 'lobby__game' }, [
    svg ? h('span', { class: 'lobby__icon', 'aria-hidden': 'true', html: svg }) : h('span', { class: 'lobby__icon', 'aria-hidden': 'true' }, [g.icon || '🎮']),
    h('div', {}, [h('small', {}, ['1v1 Online Match']), h('strong', {}, [g.name])]),
  ]);
}

async function nearby(size) {
  const isAuto1v1 = params.get('arena') === '1' || params.get('auto') === '1';
  if (isAuto1v1) {
    show(topBar(G), h('section', { class: 'panel lobby' }, [
      arenaGameBanner(G),
      h('h1', {}, ['⚔️ Opponent Ready!']),
      h('p', { class: 'lead', role: 'status' }, ['Launching 1v1 match…']),
      h('div', { class: 'spinner', 'aria-hidden': 'true' }),
      btn('Cancel', () => { room?.close(); room = null; location.href = '../'; }),
    ]));
  } else {
    show(topBar(G), h('section', { class: 'panel' }, [
      h('h1', {}, ['Opening a room…']),
      h('p', { class: 'lead' }, ['Getting a code for your friends.']),
    ]));
  }
  wanted = size;
  try {
    // a party chose this table's code already, and the friends are on their way to it
    const partyRoom = params.get('party') === '1' && /^\d{6}$/.test(params.get('room') || '') ? params.get('room') : null;
    await openRoom(partyRoom, { onChange: () => { if (!match) hostLobby(); } }, true);
    hostLobby();
  } catch (e) {
    room?.close();
    room = null;
    message('Couldn’t open a room', netError(e), btn('Play with computer players instead', () => solo(size), 'primary'), btn('Back', () => intro(G)));
  }
}
/** The host's lobby: the code, who's here, how many seats, which mode, and which game. */
function hostLobby() {
  if (!room) return;
  const names = pushLobby();
  const people = names.length;
  const isArena = params.get('arena') === '1';
  const isAuto1v1 = isArena || params.get('party') === '1' || params.get('auto') === '1';
  wanted = isAuto1v1
    ? Math.max(2, G.min, people)
    : Math.min(Math.max(G.max, people), Math.max(G.min, people, wanted || G.seats));
  const link = `${location.origin}${location.pathname}?join=${room.code}`;
  // seats: never fewer than the people here, never more than the game takes
  const sizes = [];
  for (let n = Math.max(G.min, people); n <= Math.max(people, Math.min(G.max, 6)); n++) sizes.push(n);
  const guests = room.list;
  const seatsLeft = wanted - people;
  // 1v1 Arena or Chat Challenge: strictly 2 players & auto-start immediately without clicking Start
  const expected = isAuto1v1 ? 2 : 0;
  const everyoneIn = (isAuto1v1 && people >= 2) || (expected > 1 && people >= expected);
  if (everyoneIn && !partyAutoStart) {
    partyAutoStart = setTimeout(() => {
      if (!room || match) return;
      const players = lobbyPlayers();
      room.lock();
      startMatch(seededPlayers(players, Math.max(wanted, players.length, G.min)), { ...(isArena ? { arena: true } : {}), ...styleOpts() });
    }, isAuto1v1 ? 150 : 1000);
  }
  if (isAuto1v1) {
    show(topBar(G), h('section', { class: 'panel lobby' }, [
      arenaGameBanner(G),
      h('h1', {}, ['⚔️ Opponent Ready!']),
      h('p', { class: 'lead', role: 'status' }, ['Launching 1v1 match…']),
      h('div', { class: 'spinner', 'aria-hidden': 'true' }),
      btn('Cancel', async () => {
        room?.close();
        room = null;
        location.href = '../';
      }),
    ]));
    return;
  }
  const codeDisplay = `${room.code.slice(0, 3)} ${room.code.slice(3)}`;
  const shareIconSvg = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
  const shareIcoBtn = h('button', {
    type: 'button',
    class: 'fr-share-ico',
    title: 'Share room code',
    'aria-label': 'Share room code',
    html: shareIconSvg,
    onclick: async () => {
      const txt = `Join my ${G.name} game on ChitPlay! Room Code: ${room.code}`;
      try {
        if (navigator.share) await navigator.share({ title: `ChitPlay · ${G.name}`, text: txt, url: link });
        else {
          await navigator.clipboard.writeText(room.code);
          shareIcoBtn.textContent = '✓';
          setTimeout(() => { if (shareIcoBtn.isConnected) shareIcoBtn.innerHTML = shareIconSvg; }, 1400);
        }
      } catch {}
    }
  });
  const codeValEl = h('button', {
    type: 'button',
    class: 'fr-code-val',
    title: 'Tap to copy code',
    'aria-label': `Room code ${room.code}`,
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(room.code);
        codeValEl.textContent = 'COPIED ✓';
        setTimeout(() => { if (codeValEl.isConnected) codeValEl.textContent = codeDisplay; }, 1200);
      } catch {}
    }
  }, [codeDisplay]);

  const joinPinInput = h('input', {
    class: 'fr-pin-input',
    type: 'tel',
    inputmode: 'numeric',
    maxlength: '7',
    autocomplete: 'off',
    placeholder: '000 000',
    'aria-label': 'Enter 6-digit room code',
  });
  const joinErr = h('p', { class: 'err', role: 'alert', style: 'margin:0; text-align:center;' });
  const joinSubmitBtn = btn('🚀 Join Game', async () => {
    const c = joinPinInput.value.replace(/\D/g, '');
    if (!isCode(c)) { joinErr.textContent = 'Please enter a valid 6-digit room code.'; return; }
    if (c === room?.code) { joinErr.textContent = 'That is your own room code!'; return; }
    joinErr.textContent = '';
    joinSubmitBtn.disabled = true;
    joinSubmitBtn.textContent = 'Joining…';
    const prevRoom = room;
    try {
      await joinGame(c, myName());
      if (prevRoom) { prevRoom.close(); if (room === prevRoom) room = null; }
      friendsTab = 'host';
    } catch (e) {
      joinErr.textContent = netError(e);
      joinSubmitBtn.disabled = false;
      joinSubmitBtn.textContent = '🚀 Join Game';
    }
  }, 'primary');
  joinPinInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') joinSubmitBtn.click(); });

  const tabBar = h('div', { class: 'fr-tabs', role: 'tablist' }, [
    h('button', {
      type: 'button',
      class: `fr-tab${friendsTab === 'host' ? ' on' : ''}`,
      role: 'tab',
      'aria-selected': String(friendsTab === 'host'),
      onclick: () => { if (friendsTab !== 'host') { friendsTab = 'host'; hostLobby(); } }
    }, ['👑 Create Room']),
    h('button', {
      type: 'button',
      class: `fr-tab${friendsTab === 'join' ? ' on' : ''}`,
      role: 'tab',
      'aria-selected': String(friendsTab === 'join'),
      onclick: () => { if (friendsTab !== 'join') { friendsTab = 'join'; hostLobby(); setTimeout(() => joinPinInput.focus(), 60); } }
    }, ['🔑 Join Code']),
  ]);

  const hostBody = [
    everyoneIn ? h('p', { class: 'lead', role: 'status', style: 'text-align:center; color:#7dffb0; font-weight:800;' }, ['🎉 Everyone is here! Starting…']) : null,
    h('div', { class: 'fr-sec-head' }, [
      h('strong', {}, [`👥 Players (${people}/${G.max === G.min ? G.max : `${G.min}–${G.max}`})`]),
      h('small', {}, [seatsLeft > 0 ? `+${seatsLeft} bot${seatsLeft > 1 ? 's' : ''} if empty` : 'Table full']),
    ]),
    h('ol', { class: 'fr-players' }, [
      h('li', { class: 'fr-player fr-player--host' }, [
        h('span', { class: 'fr-player__av' }, [(names[0] || 'P')[0].toUpperCase()]),
        h('span', { class: 'fr-player__name' }, [names[0]]),
        h('span', { class: 'fr-player__tag' }, ['HOST']),
      ]),
      ...guests.map(g => h('li', { class: 'fr-player' }, [
        h('span', { class: 'fr-player__av' }, [(g.name || 'P')[0].toUpperCase()]),
        h('span', { class: 'fr-player__name' }, [g.name]),
        h('button', { type: 'button', class: 'x', 'aria-label': `Remove ${g.name} from the room`, title: 'Remove', onclick: async () => {
          const ok = await showChitPlayConfirm({
            title: 'Remove Player?',
            text: `Remove ${g.name} from this room?`,
            icon: '🚫',
            confirmText: 'Remove',
            cancelText: 'Cancel',
            danger: true
          });
          if (ok) room.kick(g.id);
        } }, ['✕']),
      ])),
    ]),
    h('div', { class: 'fr-code-box' }, [
      h('span', { class: 'fr-code-lbl' }, ['Friends join with this code']),
      h('div', { class: 'fr-code-inline' }, [codeValEl, shareIcoBtn]),
    ]),
    sizes.length > 1 ? h('div', { class: 'opt' }, [h('span', {}, [say.seats]), h('div', { class: 'chips', role: 'group', 'aria-label': 'Seats at the table' }, sizes.map(n => h('button', { type: 'button', class: `chip${n === wanted ? ' on' : ''}`, 'aria-pressed': String(n === wanted), onclick: () => { wanted = n; hostLobby(); } }, [String(n)])))]) : null,
    G.modes ? h('div', { class: 'opt' }, [h('span', {}, ['Mode']), h('div', { class: 'chips' }, G.modes.map(([id, label]) => h('button', { type: 'button', class: `chip wide${id === chosenStyle ? ' on' : ''}`, 'aria-pressed': String(id === chosenStyle), onclick: () => { chosenStyle = id; hostLobby(); } }, [label])))]) : null,
    btn(fill(say.startGame, { game: G.name }), () => {
      const players = lobbyPlayers();
      room.lock();
      startMatch(seededPlayers(players, Math.max(wanted, players.length, G.min)), styleOpts());
    }, 'primary'),
    h('div', { class: 'fr-foot-row' }, [
      btn(`📖 ${say.howTo}`, () => openRules(G)),
      btn('🚪 Leave', async () => {
        if (guests.length) {
          const ok = await showChitPlayConfirm({
            title: 'Close Room?',
            text: 'Close the room? Your friends will be sent out.',
            icon: '🚪',
            confirmText: 'Close Room',
            cancelText: 'Keep Open',
            danger: true
          });
          if (!ok) return;
        }
        friendsTab = 'host';
        room.close(); room = null; location.href = '../';
      }),
    ]),
  ];

  const joinBody = [
    h('div', { class: 'fr-join-box' }, [
      h('span', { class: 'fr-code-lbl' }, ['Enter friend’s 6-digit code']),
      joinPinInput,
      joinErr,
      joinSubmitBtn,
    ]),
    h('p', { class: 'lead', style: 'text-align:center; font-size:12.5px;' }, ['Ask your friend to tap Friends on the game and share their 6-digit code with you.']),
  ];

  show(topBar(G), h('section', { class: 'panel lobby fr-lobby' }, [
    h('div', { class: 'lobby__game' }, [
      gameIconSvg(G?.slug, 36) ? h('span', { class: 'lobby__icon', 'aria-hidden': 'true', html: gameIconSvg(G?.slug, 36) }) : h('span', { class: 'lobby__icon', 'aria-hidden': 'true' }, [G.icon]),
      h('div', {}, [h('small', {}, [say.nowPlaying]), h('strong', {}, [G.name])]),
      btn(say.change, () => openGamePicker(), 'lobby__change'),
    ]),
    tabBar,
    ...(friendsTab === 'join' ? joinBody : hostBody),
  ]));
}
/** The host picks the next game for everybody. Games that can't seat everyone here are greyed out. */
function openGamePicker(onPick = null) {
  if ((!room || guest) && !onPick) return;
  document.querySelector('.sheet')?.remove();
  const people = match?.players.length || guestState.players.length || (room ? 1 + room.guests.size : 1);
  const close = () => sheet.remove();
  const groups = ['Board', 'Cards', 'Dice', 'Puzzle', 'Party'].map(kind => [kind, ROOM_GAMES.filter(g => g.kind === kind)]).filter(([, list]) => list.length);
  const tile = (g) => {
    const fits = g.max >= people && (world || !ROOM_GAMES_NEED_3D.has(g.slug)) && (!onPick || g !== G);
    return h('button', { type: 'button', class: `pick${g === G ? ' on' : ''}`, disabled: !fits, 'aria-pressed': String(g === G), style: `--accent:${g.accent}`, title: fits ? g.blurb : `Up to ${g.max} players`, onclick: () => { close(); audioManager.play('button'); if (onPick) onPick(g); else switchGame(g); } }, [
      gameIconSvg(g.slug, 28) ? h('span', { class: 'pick__icon', 'aria-hidden': 'true', html: gameIconSvg(g.slug, 28) }) : h('span', { class: 'pick__icon', 'aria-hidden': 'true' }, [g.icon]),
      h('strong', {}, [g.name]),
      h('small', {}, [fits ? `${g.min === g.max ? g.min : `${g.min}–${g.max}`} players` : `Up to ${g.max}`]),
    ]);
  };
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pick a game', onclick: (e) => { if (e.target === sheet) close(); } }, [
    h('div', { class: 'sheet__box' }, [
      h('h1', {}, [say.pickNext]),
      h('p', { class: 'lead' }, [onPick ? say.offerPickHelp : fill(say.everyoneMoves, { n: people })]),
      ...groups.flatMap(([kind, list]) => [h('h2', {}, [kind]), h('div', { class: 'picks' }, list.map(tile))]),
      btn(say.close, close),
    ]),
  ]);
  document.body.append(sheet);
  sheet.querySelector('.pick.on, .pick:not([disabled])')?.focus({ preventScroll: true });
}
/** The same board on the mat as the game everybody is about to play. */
function previewBoard() {
  board?.dispose();
  board = null;
  if (world?.story) { try { board = createBoard(G.slug, world, { seatOf }); } catch (e) { console.warn('[table] board preview', e); } }
  fitBoard();
}
/** Everybody in the room moves to another game: new rules, new board, back to the lobby. */
async function switchGame(game) {
  if (!room || guest) return;
  clearPendingOffer();
  document.querySelector('.sheet')?.remove();
  postgameOfferNote = null;
  clearMatchTimers();
  match = null;
  paused = false;
  holdPopups(false);
  if (game !== G) {
    await loadGame(game);
    chosenStyle = game.modes?.[0]?.[0] || null;
    wanted = game.seats;
    try { const u = new URL(location.href); u.searchParams.set('game', game.slug); ['mode', 'style', 'n'].forEach(k => u.searchParams.delete(k)); history.replaceState(null, '', u); } catch {}
    world?.story?.emojiPop?.(game.icon, `Next game: ${game.name}`);
  }
  setStatus(null, []);
  previewBoard();
  chalkSlate();
  room.unlock(G.max - 1);
  hostLobby();
}

/** Play online: a table with people already waiting (your own country first), or open one for the next player. */
async function online(size = G.seats) {
  if (G.slug === 'chess') { chessOnline(); return; }
  let cancelled = false;
  show(topBar(G), h('section', { class: 'panel' }, [
    h('h1', {}, ['Finding a table…']),
    h('p', { class: 'lead' }, ['Looking for players. Computer players fill any empty seats.']),
    h('div', { class: 'spinner', 'aria-hidden': 'true' }),
    btn('Back', () => { cancelled = true; room?.close(); room = null; intro(G); }),
  ]));
  const codes = Array.from({ length: PUBLIC_TABLES }, (_, i) => tableCode(chosenStyle && chosenStyle !== G.modes?.[0]?.[0] ? `${G.slug}-${chosenStyle}` : G.slug, i + 1));
  let seen = [];
  let failed = false;
  try { seen = await peekTables(codes); } catch { failed = true; }
  if (cancelled) return;
  const home = homeCountry();
  // your own level first, then the nearest levels, then anyone: never left waiting for a perfect match
  const mine = myLevel();
  const gap = (t) => (t.lv ? Math.abs(t.lv - mine) : 50);
  const band = (t) => (gap(t) <= 3 ? 0 : gap(t) <= 10 ? 1 : gap(t) <= 25 ? 2 : 3);
  const waiting = seen.filter(t => !t.locked && t.seats < G.max - 1).sort((a, b) => band(a) - band(b) || (b.country === home) - (a.country === home) || gap(a) - gap(b) || b.seats - a.seats);
  for (const t of waiting) {
    if (await joinGame(t.code, myName(), true) === 'joined' || cancelled) return;
  }
  if (!failed) {
    const busy = new Set(seen.map(t => t.code));
    for (const code of codes.filter(c => !busy.has(c))) {
      if (cancelled) return;
      try {
        await openRoom(code, { onChange: () => paintPublic?.() });
        if (cancelled) { room?.close(); room = null; return; }
        publicTable(size);
        return;
      } catch (e) {
        room?.close();
        room = null;
        if (e?.type !== 'unavailable-id') break;
        if (await joinGame(code, myName(), true) === 'joined' || cancelled) return;
      }
    }
  }
  if (cancelled) return;
  message('No connection right now', 'You can still play this game with computer players, and try online again later.', btn('Play with computer players', () => solo(size), 'primary'), btn('Try again', () => online(size)), btn('Back', () => intro(G)));
}
/**
 * Chess online: you are matched with a player of your own level. If nobody of your level is waiting,
 * you can play someone waiting at a lower level instead, wait at your own level's table, or play the
 * computer at your level.
 */
const CHESS_TABLES = 4;
const chessCodes = (level) => Array.from({ length: CHESS_TABLES }, (_, i) => tableCode(`chess-${level}`, i + 1));
async function chessOnline() {
  let cancelled = false;
  const mine = myChessLevel(), myName_ = chessName(mine);
  const searching = (lead) => show(topBar(G), h('section', { class: 'panel' }, [
    h('h1', {}, [`Finding ${an(myName_)} player…`]),
    h('p', { class: 'lead' }, [lead]),
    h('div', { class: 'spinner', 'aria-hidden': 'true' }),
    btn('Back', () => { cancelled = true; room?.close(); room = null; intro(G); }),
  ]));
  searching(`Your level: ${myName_}. Looking for someone at the same level.`);
  const open = (list) => list.filter(t => !t.locked && t.seats < 1);
  let same = [];
  try { same = open(await peekTables(chessCodes(mine))); } catch { /* offline: handled below */ }
  if (cancelled) return;
  for (const t of same) if (await joinGame(t.code, myName(), true) === 'joined' || cancelled) return;
  // nobody at your level: who is waiting below it?
  searching(`No ${myName_} player is waiting. Looking at the levels below yours…`);
  const lower = CHESS_LEVELS.slice(0, CHESS_LEVELS.indexOf(mine)).reverse();
  let below = [];
  try { below = open(await peekTables(lower.flatMap(chessCodes))); } catch { /* none */ }
  if (cancelled) return;
  const levelOfCode = (code) => /^public-chess-([a-z]+)-\d+$/.exec(code)?.[1];
  below.sort((a, b) => CHESS_LEVELS.indexOf(levelOfCode(b.code)) - CHESS_LEVELS.indexOf(levelOfCode(a.code)));
  const home = homeCountry();
  const offers = below.slice(0, 3).map((t) => {
    const lv = levelOfCode(t.code);
    return btn(`♟️ Play ${an(chessName(lv))} player${t.country ? ` · ${t.country === home ? 'from your country' : t.country}` : ''}`, async () => {
      if (await joinGame(t.code, myName()) !== 'joined') chessOnline();
    }, 'primary');
  });
  show(topBar(G), h('section', { class: 'panel' }, [
    h('h1', {}, [`No ${myName_} player online right now`]),
    h('p', { class: 'lead' }, [offers.length
      ? `These players are waiting at a lower level. Beating them won't raise your level, but it's a real game.`
      : `Nobody else is waiting for chess at the moment.`]),
    ...offers,
    btn(`⏳ Wait for ${an(myName_)} player`, () => hostChessTable(), offers.length ? '' : 'primary'),
    btn(`🤖 Play the computer at ${myName_} level`, () => { chosenRating = mine; solo(2); }),
    btn('Back', () => intro(G)),
  ]));
}
/** Sit at a free table of your own level and wait; a computer of your level plays you if nobody comes. */
async function hostChessTable() {
  const codes = chessCodes(myChessLevel());
  for (const code of codes) {
    try {
      await openRoom(code, { onChange: () => paintPublic?.() });
      chosenRating = myChessLevel();
      publicTable(2);
      return;
    } catch (e) {
      room?.close(); room = null;
      if (e?.type !== 'unavailable-id') break;
      if (await joinGame(code, myName(), true) === 'joined') return;
    }
  }
  message('No connection right now', 'You can still play chess with the computer, and try online again later.', btn('Play with the computer', () => solo(2), 'primary'), btn('Back', () => intro(G)));
}
/** The computer's level when it fills a seat at your own table online. */
let chosenRating = null;
let paintPublic = null;
/** Which way of playing this game was chosen (Ludo: normal or score). */
let chosenStyle = null;
const houseRules = Object.fromEntries((params.get('rules') || '').split(',').filter(Boolean).map(k => [k, true]));
// level: the computer's level, for games that play it themselves (Carrom's shots aren't a list to slip on)
const styleOpts = () => ({ ...(G?.slug === 'carrom' ? { level: LEVEL } : {}), ...(chosenStyle === 'lucky' ? { seed: Number(luckyDay().replace(/-/g, '')) } : {}), ...(chosenStyle ? { style: chosenStyle } : {}),...(Object.keys(houseRules).length ? { rules: houseRules } : {}), ...((chosenRating || params.get('rating')) ? { rating: chosenRating || params.get('rating') } : {}), ...(/^\d+(\+\d+)?$/.test(params.get('clock') || '') ? { clock: params.get('clock') } : {}) });
/** Hosting a public table: it starts when it's full, or when the wait is over. Bots take the seats left. */
function publicTable(size) {
  const opened = Date.now();
  const total = Math.max(size, G.min);
  let bots = [];
  let timer = 0;
  const start = () => {
    clearInterval(timer);
    paintPublic = null;
    const humans = lobbyPlayers();
    room.lock();
    const players = [...humans];
    bots.forEach((b) => { if (players.length < total) players.push(b); });
    startMatch(seededPlayers(players, Math.max(total, players.length)), { public: true, ...styleOpts() });
  };
  const tick = () => {
    const left = Math.max(0, Math.ceil((opened + publicWait() - Date.now()) / 1000));
    const humans = lobbyPlayers();
    // seats fill one by one, so the table is full by the time the wait is over; real players come first
    // chess: the computer sits down only when the wait is over, so a player of your level can still find the seat
    const due = G.slug === 'chess' ? (Date.now() - opened >= publicWait() ? total - humans.length : 0) : Math.min(total - humans.length, Math.floor(((Date.now() - opened) / publicWait()) * (total - 0.2)));
    while (bots.length > Math.max(0, total - humans.length)) bots.pop();
    while (bots.length < due) {
      const b = localName([...humans.map(p => p.name), ...bots.map(x => x.name)]);
      bots.push({ name: b.name, kind: 'bot', look: localLook(b.gender) });
    }
    if (humans.length >= total || left === 0) { start(); return; }
    const names = [...humans.map(p => p.name), ...bots.map(b => `🤖 ${b.name}`)];
    pushLobby({ players: names, startsIn: left });
    show(topBar(G), h('section', { class: 'panel' }, [
      h('h1', {}, ['At the table']),
      h('p', { class: 'lead' }, [`Starting in ${left} seconds…`]),
      h('ol', { class: 'names joined' }, names.map(n => h('li', {}, [n]))),
      btn('Start now', () => start(), 'primary'),
      btn('Back', () => { clearInterval(timer); paintPublic = null; room.close(); room = null; intro(G); }),
    ]));
  };
  paintPublic = tick;
  timer = setInterval(() => { if (room && !match) tick(); else clearInterval(timer); }, 1000);
  tick();
}

/* ─── a player's own phone, at somebody else's table ─── */
const guestState = { players: [], me: -1, code: '', name: '', started: false, result: false };
const TOKEN = 'chitplay.table.token';
async function joinGame(code, name, quiet = false) {
  let token = null;
  try { token = sessionStorage.getItem(TOKEN); } catch {}
  if (!token) { token = newToken(); try { sessionStorage.setItem(TOKEN, token); } catch {} }
  // the host's messages wait until this game's rules have loaded (they can arrive while they load)
  let ready = () => {};
  guestReady = new Promise((r) => { ready = r; });
  const link = new NearbyGuest({ onMessage: guestMessage, onClose: guestClosed });
  try {
    const hello = await link.join(code, name, token, { look: myLook(), ...(myAcct() ? { acct: myAcct() } : {}), ...(G?.slug === 'chess' ? { level: myChessLevel() } : {}) });
    guestState.hostLevel = /^public-chess-([a-z]+)-\d+$/.exec(code)?.[1] || '';
    if (!hello?.arcade) {
      // it's a room of the main game: that page knows how to join it
      link.close();
      location.href = `../?join=${code}`;
      return 'joined';
    }
    const known = gameBySlug(hello.game);
    if (!known) { link.close(); throw Object.assign(new Error('other'), { type: 'other' }); }
    if (known.video) {
      G = known;
      const handle = await startTv(known, { guest: link });
      link.h.onMessage = handle;
      guest = link;
      Object.assign(guestState, { code, name, started: true });
      return 'joined';
    }
    await loadGame(known);
    ready();
    howToFirstTime(known);
    guest = link;
    Object.assign(guestState, { code, name, started: false });
    guestLobby(hello);
    return 'joined';
  } catch (e) {
    ready();
    try { link.close(true); } catch {}
    if (quiet) return e?.type || 'failed';
    throw e;
  } finally {
    ready();   // every way out lets the messages through (a TV game or another page takes them from here)
  }
}
function guestLobby(m) {
  if (guestState.started) return;
  const names = Array.isArray(m.players) ? m.players.slice(0, 12).map(n => String(n).slice(0, 20)) : [];
  const isAuto1v1 = params.get('arena') === '1' || params.get('auto') === '1';
  if (isAuto1v1) {
    show(topBar(G), h('section', { class: 'panel lobby' }, [
      arenaGameBanner(G),
      h('h1', {}, ['⚔️ Opponent Ready!']),
      h('p', { class: 'lead', role: 'status' }, ['Launching 1v1 match…']),
      h('div', { class: 'spinner', 'aria-hidden': 'true' }),
      h('a', { class: 'btn', href: '../', onclick: leaveAll }, ['Cancel']),
    ]));
    return;
  }
  show(topBar(G), h('section', { class: 'panel lobby' }, [
    h('h1', {}, [say.youreIn]),
    G ? h('div', { class: 'lobby__game' }, [
      gameIconSvg(G?.slug, 36) ? h('span', { class: 'lobby__icon', 'aria-hidden': 'true', html: gameIconSvg(G?.slug, 36) }) : h('span', { class: 'lobby__icon', 'aria-hidden': 'true' }, [G.icon]),
      h('div', {}, [h('small', {}, [say.nextGame]), h('strong', {}, [G.name])]),
    ]) : null,
    h('p', { class: 'lead' }, [
      Number.isFinite(m.startsIn) ? `Starting in ${Math.max(0, m.startsIn | 0)} seconds…` : say.waitHost
    ]),
    names.length ? h('ol', { class: 'names joined' }, names.map((n, i) => h('li', {}, [i ? n : `${n} (host)`]))) : null,
    G ? btn(`📖 ${say.howTo}`, () => openRules(G)) : null,
    h('a', { class: 'btn', href: '../', onclick: leaveAll }, [say.leave]),
  ]));
}
/** Messages are handled one at a time: moving to another game loads its rules before anything else lands. */
let guestChain = Promise.resolve();
let guestReady = Promise.resolve();
function guestMessage(m) {
  guestChain = guestChain.then(() => guestReady).then(() => onGuestMessage(m)).catch(e => console.warn('[table] guest message', e));
}
/** The host moved the room to another game (or back to the lobby): follow along. */
async function guestFollow(m) {
  const next = gameBySlug(m.game);
  if (next && !next.video && next !== G) {
    await loadGame(next);
    chosenStyle = next.modes?.[0]?.[0] || null;
    previewBoard();
    chalkSlate();
    world?.story?.emojiPop?.(next.icon, `Next game: ${next.name}`);
    await howToFirstTime(next);
  }
  if (guestState.started) { guestState.started = false; guestState.result = false; recorded = false; seriesDone = false; setStatus(null, []); }
}
async function onGuestMessage(m) {
  if (m.t === 'offer') {
    if (!guest || !guestState.started || !guestState.result || typeof m.id !== 'string' || m.id.length > 64) return;
    const request = normalizeOfferRequest(m, { currentGame: G, gameBySlug, playerCount: guestState.players.length });
    if (!request) {
      guest.send({ t: 'offerReply', id: m.id, accept: false });
      return;
    }
    incomingOfferId = m.id;
    showOfferPrompt({
      kind: request.kind,
      game: request.game,
      fromName: guestState.players[0]?.name || m.fromAcct?.name,
      opponent: { ...(guestState.players[0] || {}), ...(m.fromAcct || {}), name: guestState.players[0]?.name || m.fromAcct?.name || 'Host' },
    }, accept => {
      incomingOfferId = null;
      guest?.send({ t: 'offerReply', id: m.id, accept });
    });
    return;
  }
  if (m.t === 'offerResult') {
    if (m.id === sentOfferId) sentOfferId = null;
    else if (m.id === incomingOfferId) {
      incomingOfferId = null;
      document.querySelectorAll('.offer-sheet, .cp-rematch-modal').forEach(el => el.remove());
    } else return;
    setPostgameOfferNote(m.status === 'accepted' ? '' : m.status === 'expired' ? say.offerExpired : say.offerDeclined, m.status === 'accepted' ? 'idle' : 'declined');
    return;
  }
  if (m.t === 'lobby') {
    if (!guest) return;   // the welcome while joining: joinGame shows the lobby itself
    await guestFollow(m);
    guestLobby(m);
    return;
  }
  if (m.t === 'sit') {
    if (!Array.isArray(m.players)) return;
    cacheMatchPlayersProfiles(m.players);
    document.querySelector('.sheet')?.remove();
    postgameOfferNote = null;
    sentOfferId = null;
    incomingOfferId = null;
    guestState.players = m.players.slice(0, 12).map((p, i) => {
      const acct = cleanAcct(p?.acct);
      const photo = (typeof p?.acct?.photo === 'string' && (p.acct.photo.startsWith('data:image/') || /^https?:\/\//i.test(p.acct.photo)))
        ? p.acct.photo
        : (typeof p?.photo === 'string' ? p.photo : (acct?.photo || ''));
      return {
        name: String(p?.name || `Player ${i + 1}`).slice(0, 20),
        look: p?.look || null,
        acct,
        photo,
      };
    });
    hydrateOpponentPhotos(guestState.players);
    guestState.players.forEach((p, idx) => {
      if (idx !== guestState.me) {
        profile.noteRivals([{ name: p.name, weekly: 0, cpid: p.acct?.cpid, country: p.acct?.country, gender: p.acct?.gender, photo: p.photo }]);
      }
    });
    guestState.started = true;
    guestState.result = false;
    startGameClock();   // a game against the clock shows its time here too
    recorded = false; seriesDone = false;
    startBoard(guestState.players.map(p => ({ ...p, look: p.look || lookFor(p.name) })));
    return;
  }
  if (m.t === 'emoji') {
    if (Number.isInteger(m.seat) && m.seat !== guestState.me) {
      const senderName = guestState.players?.[m.seat]?.name || 'Opponent';
      showEmoji(m.seat, m.e, Number.isInteger(m.to) ? m.to : null);
      showInGameMessageNotification(senderName, m.e, false);
      audioManager.play('select');
    }
    return;
  }
  if (m.t === 'talk') {
    if (Number.isInteger(m.seat) && m.seat !== guestState.me && Number.isInteger(m.line)) {
      const senderName = guestState.players?.[m.seat]?.name || 'Opponent';
      sayLine(m.seat, m.line);
      if (lines[m.line]) showInGameMessageNotification(senderName, lines[m.line], false);
      audioManager.play('select');
    }
    return;
  }
  if (m.t === 'customTalk') return;
  if (m.t === 'inGameGift' && m.gift) {
    world?.story?.emojiPop(m.gift.icon, `${m.gift.name} received! ✨`);
    audioManager.play('cheer');
    showInGameGiftNotification(m.name || 'Opponent', m.gift);
    const oppObj = guestState.players?.[Number.isInteger(m.from) ? m.from : 0] || { name: m.name || 'Opponent' };
    saveInGameChatHistory({ ...oppObj, name: m.name || oppObj.name, ...(m.acct ? { acct: m.acct } : {}) }, `[GIFT:${m.gift.id || 'gift'}:${m.gift.icon || '🎁'}:${m.gift.name}:${m.gift.coins || 0}]`, false);
    import('../app/profile-modal.js?v=20261124-0040').then(pm => pm.creditIncomingGift({ txId: m.txId || m.gift?.txId, gift: m.gift, creditCoins: m.gift.creditCoins ?? m.gift.coins ?? 100, fromName: m.name || 'Opponent', skipShowcase: true })).catch(() => {});
    return;
  }
  if (m.t === 'inGameFriendReq') {
    const senderName = m.name || 'Opponent';
    showInGameMessageNotification(senderName, `Sent you a friend request! 🤝`, false);
    try {
      const pendingIn = JSON.parse(localStorage.getItem('chitplay.requests.received') || '[]');
      if (!pendingIn.some(x => (m.cpid && x.cpid === m.cpid) || x.name === senderName)) {
        pendingIn.unshift({ name: senderName, cpid: m.cpid, country: m.country, gender: m.gender, uid: m.uid, ts: Date.now() });
        localStorage.setItem('chitplay.requests.received', JSON.stringify(pendingIn));
      }
    } catch {}
    return;
  }
  if (m.t === 'state') {
    const players = guestState.players;
    if (!players.length) return;
    const me = Number.isInteger(m.me) ? m.me : -1;
    const legal = Array.isArray(m.legal) ? m.legal : [];
    const active = Array.isArray(m.active) ? m.active.filter(Number.isInteger) : [];
    const ctx = { me, legal, active, names: players.map(p => p.name) };
    guestState.result = !!m.result;
    react(m.events, players, m.view);
    if (m.result) celebrateGuest(m.result, players);
    landThenShow(m.events, players, me, () => present(m.view, ctx, players, (move) => { app.querySelectorAll('.panel button').forEach((b) => { b.disabled = true; }); guest?.send({ t: 'move', move }); }, m.result || null));
  } else if (m.t === 'aim' && G?.slug === 'carrom') {
    const aim = m.aim;
    if (!aim || ![aim.x, aim.a, aim.p].every(Number.isFinite)) return;
    if (m.seat !== shown?.ctx?.me) board?.aim(m.seat, aim.x, aim.a, aim.p, !!m.line);
  }
}
function celebrateGuest(result, players) {
  endSound(result.winners, Number.isInteger(shown?.ctx?.me) && shown.ctx.me >= 0 ? [shown.ctx.me] : []);
  cheerTable(result.winners, players);
}
function guestClosed(reason) {
  const again = { code: guestState.code, name: guestState.name };
  const started = guestState.started;
  const hostOpp =
    guestState.players?.find((p, i) => i !== guestState.me) ||
    guestState.players?.[0] ||
    window.__chitplayLastHostOpp ||
    null;
  guest = null;
  if (reason === 'lost' && started) { reconnect(again, 6); return; }
  const hostName = hostOpp?.name || 'The host';
  if (getCpfBattleMeta().active && reason === 'host-left' && !guestState.result) {
    guestState.started = false;
    guestState.result = true;
    handleCpfBattleForfeit(hostName, hostOpp);
    return;
  }
  const titleMap = { 'host-left': 'Host Left the Game', kicked: 'Removed from Game', started: 'Game Already Started' };
  const why = {
    'host-left': `${hostName} closed the game.`,
    kicked: `${hostName} removed you from the game.`,
    started: 'That game had already started.',
  }[reason] || 'Lost the connection to the host’s phone.';
  guestState.started = false;
  guestState.result = false;
  document.body.classList.add('tv-overlay-card');
  document.querySelectorAll('.tv-vs-strip, .tv-vs-cp--top, .tv-boost-wrap, .tv-cricket-dock, .tv-ingame-social').forEach(el => el.remove());
  showOpponentLeftModal({
    game: G,
    opponent: hostOpp || { name: hostName === 'The host' ? 'Host' : hostName },
    title: titleMap[reason] || 'Game Over',
    text: why,
    confirmText: 'All Games',
    cancelText: reason === 'lost' ? 'Join Again' : 'Close',
    label: 'Match Host',
    tag: reason === 'host-left' ? '🚪 HOST LEFT' : '🚪 MATCH ENDED',
  }).then(goHome => {
    if (goHome) { leaveAll(); location.href = '../'; }
    else if (reason === 'lost') joinForm(again.code);
  }).catch(() => {});
  const hostCard = hostOpp ? buildOpponentSocialCard(hostOpp, { label: 'Match Host' }) : null;
  message(
    'Game over here',
    why,
    hostCard,
    reason === 'lost' ? btn('Join again', () => joinForm(again.code), 'primary') : null,
    h('a', { class: 'btn', href: '../', onclick: leaveAll }, ['All games']),
  );
}
async function reconnect(again, tries) {
  message('Reconnecting…', 'Trying to get you back to your seat.');
  for (let i = 0; i < tries; i++) {
    await new Promise(r => setTimeout(r, 2500));
    if (await joinGame(again.code, again.name, true) === 'joined') { guestState.started = true; return; }
  }
  guestState.started = false;
  document.body.classList.add('tv-overlay-card');
  document.querySelectorAll('.tv-vs-strip, .tv-vs-cp--top, .tv-boost-wrap, .tv-cricket-dock, .tv-ingame-social').forEach(el => el.remove());
  message('Game over here', 'Couldn’t get back to the host’s phone.', h('a', { class: 'btn', href: '../', onclick: leaveAll }, ['All games']));
}
function joinForm(code = '', auto = false) {
  const codeIn = h('input', { value: code, inputmode: 'numeric', maxlength: '7', autocomplete: 'off', 'aria-label': 'Room code', placeholder: '6-digit code' });
  const nameIn = h('input', { value: myName(), maxlength: '14', 'aria-label': 'Your name', placeholder: 'Your name' });
  const err = h('p', { class: 'err', role: 'alert' });
  const started = Date.now();
  const go = btn('Join', async () => {
    const c = codeIn.value.replace(/\D/g, '');
    const n = cleanName(nameIn.value);
    if (!isCode(c)) { err.textContent = 'Type the 6-digit code from the host’s phone.'; return; }
    if (!n) { err.textContent = 'Type your name.'; return; }
    go.disabled = true; go.textContent = 'Joining…'; err.textContent = '';
    try { await joinGame(c, n); } catch (e) {
      // sent by a party: the host's phone may still be opening this room, so keep knocking for a while
      if (auto && c === code && Date.now() - started < 30000 && !['full', 'started', 'other'].includes(e?.type)) {
        go.disabled = false; go.textContent = 'Join';
        setTimeout(() => go.isConnected && go.click(), 600);
        return;
      }
      // no table with that code: it may be a party's code, so join the party instead
      err.textContent = netError(e); go.disabled = false; go.textContent = 'Join';
    }
  }, 'primary');
  // sent by a party or 1v1 matchmaking: nothing to type, connect automatically without showing code/QR/host
  if (auto && isCode(code)) {
    const isArenaJoin = params.get('arena') === '1';
    const targetG = G || gameBySlug(params.get('game'));
    if (isArenaJoin) {
      go.style.display = 'none';
      show(topBar(targetG), h('section', { class: targetG?.video ? 'panel tvpanel tv-lobby-panel lobby' : 'panel lobby' }, [
        arenaGameBanner(targetG),
        h('h1', {}, ['⚔️ Opponent Ready!']),
        h('p', { class: 'lead', role: 'status' }, ['Launching 1v1 match…']),
        h('div', { class: 'spinner', 'aria-hidden': 'true' }),
        err, go,
        h('a', { class: 'btn', href: '../', onclick: leaveAll }, ['Cancel']),
      ]));
    } else {
      show(topBar(G), h('section', { class: 'panel' }, [
        h('h1', {}, ['👫 Joining your friends…']),
        h('p', { class: 'lead' }, ['Taking your seat at the table.']),
        err, go,   // if it fails, the button tries again
      ]));
    }
    go.click();
    return;
  }
  codeIn.className = 'fr-pin-input';
  codeIn.placeholder = '000 000';
  show(topBar(G), h('section', { class: G?.video ? 'panel tvpanel tv-lobby-panel fr-lobby' : 'panel lobby fr-lobby' }, [
    h('h1', {}, ['🔑 Join a Friend’s Game']),
    h('p', { class: 'lead' }, ['Ask your friend for their 6-digit room code and enter it below.']),
    h('div', { class: 'fr-join-box' }, [
      h('span', { class: 'fr-code-lbl' }, ['6-Digit Room Code']),
      codeIn,
      err,
      go,
    ]),
    h('a', { class: 'btn', href: '../', onclick: leaveAll }, ['Back']),
  ]));
}

function leaveAll() {
  try { window.__tvTeardown?.(); window.__tvTeardown = null; } catch {}
  turnClock(null, { active: [] }, [], true);
  stopGameClock();
  audioManager.musicStop(0.4);
  paused = false;
  clearPendingOffer();
  holdPopups(false);
  clearMatchTimers();
  guest?.close();
  room?.close();
  guest = null;
  room = null;
}
addEventListener('pagehide', leaveAll);

/* ─── start ─── */
async function loadGame(game) {
  G = game;
  if (!ALL_GAMES.includes(game)) throw new Error('unknown game');
  // this game's rules and the 3D boards, fetched together
  const [mod, boards] = await Promise.all([import(`./games/${game.slug}.js${V}`), Boards || import(`./boards.js?v=20261205-1545`)]);
  GameMod = mod;
  Logic = mod.default;
  LogicMod = mod;
  Boards = boards;
  document.title = `${game.name}: Play Free in 3D | ChitPlay`;
  lines = linesFor(game.slug, LANG);
  applyTheme(game);
  refreshBest();
}
const ROOM_GAMES_NEED_3D = new Set(ALL_GAMES.filter(g => g.kind !== 'Party' && !g.video).map(g => g.slug));
/** The TV games have their own screen and controls; the room and the words are shared. */
async function startTv(game, extra) {
  const { runTv } = await import('./tv.js?v=20261205-2015');
  G = game;
  applyTheme(game);
  refreshBest();
  return runTv({ game, world, h, btn, show, topBar, say, LANG, level: LEVEL, style: chosenStyle || params.get('style') || null, myName, myLook, localName, localLook, leaveAll, liveScore, music: on => (on ? audioManager.musicStart('arcade') : audioManager.musicStop()), audio: n => audioManager.play(n), haptic: k => audioManager.haptic(k), liveBest, refreshBest: () => { refreshBest(); paintStatus(); }, emojis: myEmojis, join: code => joinGame(code, myName(), true), ...extra });
}

async function main() {
  const slug = params.get('game');
  const join = (params.get('join') || '').replace(/\D/g, '');
  const game = gameBySlug(slug);
  if (!game && !isCode(join)) { location.replace('../'); return; }
  if (game) {
    await refreshGameControls().catch(() => {});
    if (!isGameEnabled(game.slug)) {
      window.__hideChitPlaySplash?.();
      app.replaceChildren(h('section', { class: 'panel' }, [
        h('h1', {}, ['🛠️ Game Temporarily Unavailable']),
        h('p', { class: 'lead' }, [gameDisabledReason(game.slug)]),
        h('a', { class: 'btn primary', href: '../' }, ['← Back to Games']),
      ]));
      return;
    }
  }
  // the playground games go by the name people know in their language (Pakda Pakdi, Fangen, Onigokko…)
  if (game) game.name = gameNameIn(game.slug, LANG);
  G = game;
  applyTheme(game);
  // the party button: a party follows its host from game to game
  try { mountParty({ root: '../', game: game?.slug || null, place: 'play' }); } catch (e) { console.warn('[party]', e); }
  // in a party and opened a game by hand (not sent here by the party): offer to play it together
  // in a party, any game opened is played with the friends: the party takes everyone there (no solo game first)
  if (game && !params.get('party') && !isCode(join) && inParty() && game.max >= 2) {
    app.replaceChildren(h('section', { class: 'panel' }, [h('h1', {}, [`👫 ${game.name}`]), h('p', { class: 'lead' }, ['Asking your party to play this game… everyone gets a moment to accept.']), h('a', { class: 'btn', href: '../' }, ['👫 Back to the party lobby'])]));
    let took = false;
    try { took = await offerParty(game.slug); } catch { took = false; }
    if (took) return;
  }
  // the Android app: a TV game is the whole screen, so the room is never built for it (lighter, and
  // nothing of the room shows behind the rules or the lobby either); tv.js and arcade.css body.app-full
  const appTv = !!game?.video;
  const appBoard = !appTv;
  if (appTv) document.body.classList.add('app-full');
  if (appBoard) document.body.classList.add('app-board', 'app-board-loading', `g-${game?.slug || 'table'}`);
  const revealBoard = () => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.body.classList.remove('app-board-loading');
      window.__hideChitPlaySplash?.();
    }));
  };
  const w = appTv ? null : await loadWorld();
  if (w?.story) {
    world = w;
    document.body.classList.add('room');
    world.story.setCountry(asOneGame(EDITION, LANG));
    world.story.setCalm?.(false);
    // only this game on the mat: never the Cops and Robbers chits
    world.story.clearMat?.();
    // ChitPlay Website: clean board only on simple dark background, no 4 sitting players & no chat/emoji
    world.story.hideCast?.();
    document.body.classList.add('app-board', `g-${game?.slug || 'table'}`);
    chalkSlate();
    addEventListener('resize', fitBoard);
  }
  if (isCode(join)) { joinForm(join, params.get('auto') === '1'); revealBoard(); return; }
  // the menu's Join a friend's code: the form for this game
  if (params.get('mode') === 'join' && game) { G = game; applyTheme(game); joinForm(); revealBoard(); return; }
  onPopup((k) => audioManager.play(k || 'reveal'));
  startReminder(LANG);
  if (game.video) {
    G = game;
    document.title = `${game.name}: Play Free | ChitPlay`;
    const tvMode = params.get('mode') || 'play';
    // Flying Chit as a guest: just your own chit in the air, no computer chits racing you
    const n = game.slug === 'flying-chit' && tvMode === 'play' ? 1 : Math.min(game.max, Math.max(game.min, Number(params.get('n')) || game.seats));
    // a party is waiting at this table: its lead opens the room at once (the rules stay in the menu)
    if (tvMode !== 'watch' && params.get('party') !== '1') await howToFirstTime(game);
    await startTv(game, { mode: tvMode, size: n });
    return;
  }
  await loadGame(game);
  // the game's own board is on the mat from the start, while players choose how to play
  if (world?.story && !board) { try { board = createBoard(G.slug, world, { seatOf }); fitBoard(); } catch (e) { console.warn('[table] board preview', e); } }
  revealBoard();
  if (!world && ROOM_GAMES_NEED_3D.has(game.slug)) {
    message('This game needs 3D', 'Your browser can’t show 3D graphics, which this board needs. The chit games work on any phone, and the rules are always readable.', h('button', { type: 'button', class: 'btn primary', onclick: () => openRules(game) }, ['Read the rules']), h('a', { class: 'btn', href: '../' }, ['All games']));
    return;
  }
  const mode = params.get('mode');
  const is1v1Online = mode === 'online' || params.get('rival') === '1' || params.get('arena') === '1';
  const size = is1v1Online && game.min <= 2 ? 2 : Math.min(game.max, Math.max(game.min, Number(params.get('n')) || game.seats));
  if (game.modes) chosenStyle = game.modes.some(m => m[0] === params.get('style')) ? params.get('style') : game.modes[0][0];
  // Carrom's Lucky Shot: straight in (no saved game asked about, none touched), once a day
  if (luckyRun()) {
    if (luckyUsed()) {
      await notice({ icon: '🍀', title: 'Lucky Shot is used up today', body: 'A new one is ready tomorrow. A real game of Carrom is always open.' });
      location.href = '../?pick=carrom';
      return;
    }
    chosenStyle = 'lucky';
    solo(2);
    return;
  }
  // a game in progress on this phone: straight back to it after a refresh, or ask if you came another way
  const saved = !['online', 'nearby', 'arena', 'bot'].includes(mode) && params.get('fresh') !== '1' ? loadSaved(game.slug) : null;
  if (saved?.s && Array.isArray(saved.players) && saved.players.length) {
    // the app's hub asks first: ?fresh=1 is a new game with the settings just chosen, ?resume=1 carries on
    const carryOn = params.get('fresh') !== '1' && (params.get('resume') === '1' || isReload() || await ask({ icon: '⏯️', title: 'Carry on your game?', body: `You have a game of ${game.name} in progress.`, ok: 'Carry on', cancel: 'Start a new one' }));
    if (carryOn) {
      if (saved.opts?.style) chosenStyle = saved.opts.style;
      startMatch(saved.players, saved.opts || {}, saved.s);
      world?.story?.emojiPop?.('⏯️', 'Welcome back: carrying on');
      return;
    }
    clearSaved(game.slug);
  }
  if (mode && mode !== 'watch' && params.get('party') !== '1') await howToFirstTime(game);
  if (mode === 'arena' || mode === 'bot' || params.get('botId')) startArenaMatch(game, params.get('botId'));
  else if (mode === 'play') solo(size);
  else if (mode === 'online') online(size);
  else if (mode === 'nearby') nearby(size);
  else if (mode === 'pass') passSetup(size);
  else if (mode === 'watch') watch(size);
  else intro(game);
}
main().catch((e) => {
  window.__hideChitPlaySplash?.();
  window.__lastError = e?.stack || e?.message || String(e);
  console.error(e);
  app.replaceChildren(h('section', { class: 'panel' }, [h('h1', {}, ['Something went wrong']), h('p', { class: 'lead' }, [String(e?.message || e)]), h('pre', { style: 'color:#ffb74d; font-size:11px; white-space:pre-wrap; max-height:200px; overflow:auto;' }, [String(e?.stack || '')]), h('a', { class: 'btn', href: '../' }, ['All games'])]));
});
