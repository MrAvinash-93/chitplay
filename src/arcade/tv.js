/**
 * The TV games: played on a big TV in the 3D room, with the players sitting in front of it holding
 * controllers. One person, a computer player, two people on one keyboard or two gamepads, or friends
 * on their own phones (the host's phone runs the game, the others show it and send their buttons).
 */
import { hintsLeft, showHint } from './hint.js?v=20261120-0817';
import { is2d } from './view-mode.js?v=20261120-0817';
import { adBreak } from './ad-breaks.js?v=20261124-0040';
import { resultAd, sideAd } from './ads.js?v=20261120-0817';
import { myTableSize } from '../net/party.js?v=20261120-0817';
import { W, H, TICK } from './video/lib.js?v=20261120-0817';
import { NearbyHost, nearbyError, peekTables, PUBLIC_TABLES, tableCode } from '../net/nearby.js?v=20261120-0817';
import { bestOf, gameFinished, holdPopups, popup, rankProgress } from './achievements.js?v=20261120-0817';
import { MOMENT, linesFor } from './talk.js?v=20261120-0817';
import { clearSaved, isReload, loadSaved, saveGame } from './resume.js?v=20261120-0817';
import { ask, confirmSpend } from './dialog.js?v=20261120-0817';
import { hotPrompt, resultImage, shareResult, suggestionRow } from './share.js?v=20261120-0817';
import { formatCP, profile } from '../persistence/profile-store.js?v=20261120-0817';
import { faceHtml } from './photo.js?v=20261205-2025';
import { portraitSvg } from '../world/character-looks.js?v=20261124-0040';
import { getBotsForCountry } from '../app/bots-data.js?v=20261124-0040';
import { reminderSettings, reminderSupported, setReminder } from './reminder.js?v=20261120-0817';
import { activeGameThemeMeta } from './game-cosmetics.js?v=20261120-0817';
import { buildOpponentSocialCard, showRichRematchModal, showOpponentLeftModal } from '../app/match-social.js?v=20261124-0040';

const V = '?v=20261120-0817';
const SEND_EVERY = 2;
const PUBLIC_WAIT_MS = 15000;
// the TV's picture: sharper on a computer, and sharper still on a big monitor where it is shown large
// on a phone the picture follows the screen's sharpness too (a retina phone at 1 looked soft and jagged),
// held back on phones with little memory so the game stays smooth
const LOW_SPEC_MOBILE = !matchMedia('(pointer: fine)').matches && ((navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4));
const SCALE = matchMedia('(pointer: fine)').matches ? (Math.max(screen.width, screen.height) >= 1600 ? 2 : 1.5)
  : (LOW_SPEC_MOBILE ? 1 : Math.min(1.25, window.devicePixelRatio || 1));       // capped on mobile for locked 60fps & battery life
const KEYS = [
  { KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r', Space: 'a', KeyF: 'a' },
  { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', Enter: 'a', KeyL: 'a' },
];

export async function runTv(ctx) {
  const { game, mode, world, h, btn, show, topBar, say, LANG, myName, myLook, localName, localLook, audio, emojis } = ctx;
  const haptic = ctx.haptic || (() => {});
  /** A fanfare if someone on this phone won, a shrug if they all lost. */
  const music = ctx.music || (() => {});
  const endSound = (res, seats) => { music(false); const w = res?.winners || []; audio(w.length && seats.length && !seats.some(x => w.includes(x)) ? 'lose' : 'victory'); haptic(w.length && seats.length && !seats.some(x => w.includes(x)) ? 'lose' : 'win'); };
  // the game's rules and its 3D picture come down together: only this game's, never the other TV games'
  const viewing = import(`./video/views.js${V}`).then(m => m.createView(game.slug));
  viewing.catch(() => {});
  const logic = (await import(`./video/${game.slug}.js${V}`)).default;
  // games answered on a keypad or with answer buttons need room under the TV for every key (arcade.css)
  document.body.classList.toggle('tv-keys', !!(logic.keypad || logic.choices));
  const story = world?.story || null;
  const lines = linesFor(game.slug, LANG);

  /* the screen itself: on the TV in the room, and on its own when a phone wants it bigger */
  // the Android app: the picture is as wide as the phone (no black bars at the sides). The 3D scene is drawn
  // that wide; the game's own drawing (W × H) stays in the middle, and taps are read the same way.
  // Games answered on a keypad keep W × H: their keys sit beside the picture.
  const WIDE = !(logic.keypad || logic.choices);
  const isPortrait = innerHeight > innerWidth;
  const long = Math.max(innerWidth, innerHeight), short = Math.max(1, Math.min(innerWidth, innerHeight));
  const WW = WIDE ? (isPortrait ? W : Math.round(Math.min(W * 1.6, Math.max(W, H * long / short)))) : W;
  const HH = (WIDE && isPortrait) ? Math.round(W * (long / short)) : H;
  const OX = (WIDE && !logic.fullCanvas) ? (WW - W) / 2 : 0;
  const OY = (WIDE && isPortrait && !logic.fullCanvas) ? Math.round((HH - H) / 2) : 0;
  const canvas = document.createElement('canvas');
  canvas.width = WW * SCALE; canvas.height = HH * SCALE;
  if (!isPortrait && WIDE) canvas.style.aspectRatio = `${WW} / ${HH}`;
  canvas.className = `tvcanvas${logic.swipe ? ' tvcanvas--swipe' : ''}`;
  const g = canvas.getContext('2d');
  let r3 = null, view = null;
  try {
    const THREE = await import('../vendor/three.chitplay.min.js');
    view = await viewing;
    if (view) {
      r3 = new THREE.WebGLRenderer({ antialias: !LOW_SPEC_MOBILE, powerPreference: LOW_SPEC_MOBILE ? 'default' : 'high-performance' });
      r3.setPixelRatio(1);
      r3.setSize(WW * SCALE, HH * SCALE, false);
      r3.outputColorSpace = THREE.SRGBColorSpace;
      view.camera.aspect = WW / HH;
      view.camera.updateProjectionMatrix();
      // real shadows on the ground, where the phone has the power for them (the same phones that get the sharp picture)
      if (SCALE >= 1.5) { r3.shadowMap.enabled = true; r3.shadowMap.type = THREE.PCFSoftShadowMap ?? 2; }
    }
  } catch (e) { console.warn('[tv] no 3D, using the flat picture', e); view = null; r3 = null; }
  const bigBox = h('div', { class: 'tvbig', hidden: true });
  document.body.append(bigBox);
  // big on a computer, and on a phone held sideways, where the TV in the room would be too small to play
  // the house and hall games fill the screen: you play in the house, not on the TV in the room
  const roomGame = ['lapa-chupi', 'baraf-pani', 'pakda-padi'].includes(game?.slug);
  // ChitPlay Website: always use full-screen responsive Android app-full layout for all TV/Arcade/Puzzle games
  const APP = true;
  document.body.classList.toggle('app-full', APP);
  // the game's own colour glows in the strips beside the picture (arcade.css)
  const applyTvCosmeticCss = () => {
    const meta = activeGameThemeMeta(game.slug);
    if (APP && (meta.accent || game.accent)) document.body.style.setProperty('--game-accent', meta.accent || game.accent);
    canvas.style.filter = meta.canvasFilter || '';
  };
  const syncTvCosmetic = () => {
    applyTvCosmeticCss();
    if (state) paint(1.2); // Snap live 3D sky/tunnel/car/plane theme immediately even while paused!
  };
  const onCoinsUpdated = (e) => {
    const val = e?.detail?.coins ?? profile.coins;
    syncTvCpBadge(val);
  };
  applyTvCosmeticCss();
  addEventListener('chitplay:cosmetic', syncTvCosmetic);
  addEventListener('chitplay:coins-changed', onCoinsUpdated);
  let big = !story || roomGame || APP ||matchMedia('(pointer: fine) and (min-width: 900px)').matches || matchMedia('(orientation: landscape) and (max-height: 560px)').matches;
  if (big) document.body.classList.add('tv-full');
  document.body.classList.toggle('tv-roomgame', roomGame);
  const setBig = (on) => {
    big = on;
    document.body.classList.toggle('tv-full', on);
    bigBox.hidden = !on;
    if (on) bigBox.append(canvas);
    story?.tvShow?.(!on);
    // the TV fills the screen: the room behind it only needs a few pictures a second (smoother game, cooler phone)
    story?.setCalm?.(on, roomGame || is2d() ? 6 : 20);
  };
  // 2D: the flat picture, full screen, with no room behind it; back in 3D it goes where it was
  let bigIn3d = big;
  setBig(is2d() ? true : big);
  const onView = () => {
    if (is2d()) { bigIn3d = big; setBig(true); } else setBig(bigIn3d);
    // a game steered the other way in 2D gets its stick turned to match
    if (logic.flatAxis && document.querySelector('.tvpanel .stick')) { if (guestLink) guestPanel(); else playPanel(); }
    paint();
  };
  addEventListener('chitplay:view', onView);

  let players = [];       // { name, look, kind: 'me' | 'local' | 'bot' | 'guest', token }
  let state = null;
  let result = null;
  let loop = 0;
  let countdown = 0;
  let waitingFirst = false;
  let room = null;
  let tick = 0;
  const held = [{}, {}, {}, {}];
  const padHeld = [{}, {}, {}, {}];
  const guestHeld = new Map();
  const localSeats = () => players.map((p, i) => (p.kind === 'me' || p.kind === 'local' ? i : -1)).filter(i => i >= 0);
  const panelNow = () => document.querySelector('#party .panel');
  function shareState(countdown = 0) {
    if (!room || !state) return;
    if (typeof logic.publicState !== 'function') {
      room.broadcast({ t: 's', s: state, c: countdown });
      return;
    }
    room.guests.forEach((guest) => {
      const seat = players.findIndex(p => p.token === guest.token);
      room.send(guest.id, { t: 's', s: logic.publicState(state, seat), c: countdown });
    });
  }

  /* ─── the people in front of the TV ─── */
  function sit() {
    if (!story) return;
    story.begin([0, 1, 2, 3].map(k => (players[k]
      ? { name: players[k].name, look: players[k].look, color: '#d4a017', isHuman: false, label: players[k].name }
      : { name: '', look: players[0].look, color: '#d4a017', isHuman: false, label: '', hidden: true })));
    story.tvMode(true, { canvas, panel: panelNow(), players: players.length });
    story.tvShow?.(!big);
  }
  const seatAct = (seat, pose, emoji) => {
    if (!story || !players[seat]) return;
    if (pose) story.pose(seat, pose);
    if (emoji) story.emote(seat, emoji, 1.8);
  };
  let chatAt = 0;
  function botSays(seat, when) {
    if (players[seat]?.kind !== 'bot' || Date.now() - chatAt < 4000 || Math.random() > 0.5) return;
    chatAt = Date.now();
    const list = MOMENT[when];
    const text = lines[list[Math.floor(Math.random() * list.length)]];
    if (text) story?.say(seat, text);
    room?.broadcast({ t: 'say', seat, text });
  }
  function react(events) {
    for (const ev of events) {
      switch (ev.k) {
        case 'flap': if (story && Math.random() < 0.5) story.reachOut(ev.seat); audio('flap'); break;
        // cannons fire all the time: a soft puff only for the people playing here
        case 'fire': if (game.slug === 'bull-fight') { audio('whoosh'); seatAct(ev.seat, null, '💨'); } else if (game.slug === 'spin-duel' || game.slug === 'pen-fight') { if (localSeats().includes(ev.seat)) { audio('whoosh'); haptic('tap'); } } else if (localSeats().includes(ev.seat)) audio('flap'); break;
        case 'pass': audio('select'); break;
        case 'star': audio(ev.combo > 2 ? 'combo' : 'score'); if (ev.combo > 2) seatAct(ev.seat, 'cheer', '🔥'); else seatAct(ev.seat, 'clap', '⭐'); botSays(ev.seat, 'good'); break;
        case 'cpcoin':
          if (localSeats().includes(ev.seat)) {
            const add = ev.n || 1;
            profile.addCoins(add, { reason: `${game.name || 'Tunnel Race'} CP Coins`, merge: true });
            pulseTvCpBadge(add);
            audio(ev.combo > 2 ? 'combo' : 'score');
            haptic('tap');
          }
          if (ev.combo > 2) seatAct(ev.seat, 'cheer', '🪙'); else seatAct(ev.seat, 'clap', '🪙');
          botSays(ev.seat, 'good');
          break;
        case 'hit': {
          audio('wrong');
          const here = guestLink ? [guestSeat] : localSeats();
          if (here.includes(ev.victim) || here.includes(ev.seat)) haptic('hit');
          seatAct(ev.victim, null, '😵');
          botSays(ev.victim, 'bad');
          break;
        }
        // the playground shouts: "Baraf!" from the tagger, a groan from whoever is caught, "Pani!" from a rescue
        case 'tag': case 'freeze': audio('wrong'); if (localSeats().includes(ev.victim)) haptic('hit'); seatAct(ev.victim, null, ev.k === 'freeze' ? '🧊' : '🏃'); botSays(ev.seat, 'good'); botSays(ev.victim, 'bad'); break;
        case 'thaw': audio('confirm'); if (localSeats().includes(ev.victim)) haptic('win'); seatAct(ev.victim, 'cheer', '💧'); botSays(ev.seat, 'good'); break;
        // Ghost Hostel
        case 'wake': audio('wrong'); story?.emojiPop('👻', 'The ghost is awake!'); break;
        case 'rage': audio('wrong'); story?.emojiPop('😡', 'Angry ghost! Hold on till sunrise'); break;
        case 'banish': audio('achieve'); story?.emojiPop('🌀', 'The ghost is blown away!'); break;
        case 'bang': if (Math.random() < 0.2) seatAct(ev.seat, null, '😨'); if (localSeats().includes(ev.seat)) audio('select'); break;
        case 'buy': if (localSeats().includes(ev.seat)) audio('confirm'); seatAct(ev.seat, 'clap', { bed: '🛏️', door: '🚪', fan: '🌀', fix: '🔧' }[ev.item] || null); break;
        case 'nope': if (localSeats().includes(ev.seat)) audio('wrong'); break;
        case 'round': if (game.slug === 'ghost-hostel') { audio('wrong'); story?.emojiPop('👻', 'Ghost level ' + ev.level + '!'); break; }
        if (game.slug === 'pin-spin') { audio('achieve'); seatAct(ev.seat, 'cheer', '📌'); if (ev.level % 5 === 4) story?.emojiPop('🟥', 'Big board next!'); break; }
          audio('confirm'); seatAct(ev.seat, 'cheer', '🎉'); seatAct(ev.victim, 'facepalm', null); botSays(ev.seat, 'good'); setTimeout(() => { seatAct(ev.seat, 'hold'); seatAct(ev.victim, 'hold'); }, 1400); break;
        // a new level in the endless games: a fanfare, and the players cheer (the TV shows the banner)
        case 'level': audio('achieve'); if (ev.seat >= 0) seatAct(ev.seat, 'cheer', '⬆️'); else players.forEach((_, i) => seatAct(i, 'cheer', i === 0 ? '⬆️' : null)); break;
        case 'crash': audio('crash'); if (localSeats().includes(ev.seat)) haptic('hit'); seatAct(ev.seat, 'facepalm', '😱'); botSays(ev.seat, 'bad'); break;
        // Road Dash in the app: a jump, a leap over something, a power-up, the helmet saving you, a close call
        case 'jump': if (localSeats().includes(ev.seat)) { audio('whoosh'); haptic('tap'); } break;
        case 'leap': if (localSeats().includes(ev.seat)) audio('confirm'); break;
        case 'power': if (localSeats().includes(ev.seat)) { audio('achieve'); haptic('win'); } break;
        case 'smash': if (localSeats().includes(ev.seat)) { audio('confirm'); haptic('hit'); } seatAct(ev.seat, 'cheer', '💥'); break;
        case 'shield': if (localSeats().includes(ev.seat)) { audio('crash'); haptic('hit'); } break;
        case 'close': if (localSeats().includes(ev.seat)) { audio('select'); haptic('tap'); } break;
        // Backyard Rally in the app: a hit with spin on it
        case 'spin': audio('whoosh'); if (localSeats().includes(ev.seat)) haptic('tap'); break;
        // Pin Spin in the app: a pin right in the middle of a gap, and a pin that only just missed
        case 'perfect': if (localSeats().includes(ev.seat)) { audio(ev.n > 2 ? 'combo' : 'confirm'); haptic('tap'); } break;
        case 'phew': if (localSeats().includes(ev.seat)) audio('select'); break;
        // Ship Fight in the app: a dash
        case 'dash': audio('whoosh'); if (localSeats().includes(ev.seat)) haptic('tap'); break;
        // Road Dash Nitro Boost ignition
        case 'boost': audio('whoosh'); if (localSeats().includes(ev.seat)) haptic('hit'); seatAct(ev.seat, 'cheer', '🔥'); break;
        // Spin Duel in the app: a rush in the battle
        case 'rush': audio('whoosh'); if (localSeats().includes(ev.seat)) haptic('hit'); break;
        default:
      }
    }
  }

  /* ─── what's being pressed: keyboard, gamepads, touch ─── */
  const onKey = (down) => (e) => {
    if (e.target?.matches?.('input, textarea, select')) return;
    const seatsHere = localSeats();
    for (let k = 0; k < 2; k++) {
      const key = KEYS[k][e.code];
      if (!key) continue;
      e.preventDefault();
      // alone, both sides of the keyboard work; two people get one side each
      const seat = seatsHere.length > 1 ? seatsHere[k] : seatsHere[0];
      if (seat != null) held[seat][key] = down;
      if (down && !e.repeat && result && key === 'a') rematchKey();
      if (down) firstPress();
    }
  };
  const downKey = onKey(true), upKey = onKey(false);
  addEventListener('keydown', downKey);
  addEventListener('keyup', upKey);
  function readPads() {
    const seatsHere = localSeats();
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    seatsHere.forEach((seat, n) => {
      const p = pads[n];
      padHeld[seat] = {};
      if (!p) return;
      const b = (i) => !!p.buttons[i]?.pressed;
      const x = p.axes[0] || 0, y = p.axes[1] || 0;
      padHeld[seat] = { a: b(0) || b(1) || b(2) || b(3) || b(7), u: b(12) || y < -0.5, d: b(13) || y > 0.5, l: b(14) || x < -0.5, r: b(15) || x > 0.5 };
      if (Math.abs(x) > 0.15 || Math.abs(y) > 0.15) { padHeld[seat].x = x; padHeld[seat].y = y; }
      if (padHeld[seat].a) { firstPress(); if (result) rematchKey(); }
    });
  }
  /*
   * A game whose left-right runs up and down the flat picture (Road Dash: in 3D the lanes run left to
   * right behind the rickshaw, in 2D they are stacked top to bottom) is steered with up and down in 2D.
   * Each phone does this for its own view, before its input is used or sent.
   */
  const turned = () => is2d() && logic.flatAxis === 'y';
  const turn = (o) => {
    if (!turned()) return o;
    return { ...o, l: !!(o.l || o.u), r: !!(o.r || o.d), u: false, d: false };
  };
  const inputOf = (seat) => {
    const a = held[seat] || {}, b = padHeld[seat] || {};
    const o = turn({ a: a.a || a.aLatch || b.a, u: a.u || b.u, d: a.d || b.d, l: a.l || b.l, r: a.r || b.r });
    delete a.aLatch;
    if (a.tapAns) { o.tapAns = a.tapAns; delete a.tapAns; }
    if (a.swipe) { o.swipe = a.swipe; delete a.swipe; }
    if (a.drag) { o.drag = a.drag; delete a.drag; }
    if (a.delivery) { o.delivery = a.delivery; }
    if (Number.isFinite(a.bowlPower)) { o.bowlPower = a.bowlPower; delete a.bowlPower; }
    if (Number.isFinite(a.shotPower)) { o.shotPower = a.shotPower; delete a.shotPower; }
    if (typeof a.shotType === 'string') { o.shotType = a.shotType; delete a.shotType; }
    // a bat that follows the finger: where it should be (logic.follow)
    if (logic.follow && Number.isFinite(a.to)) o.to = a.to;
    if (logic.cricketControls && Number.isFinite(a.x)) o.x = a.x;
    if (logic.analog) {
      o.x = Number.isFinite(a.x) ? a.x : Number.isFinite(b.x) ? b.x : (o.r ? 1 : 0) - (o.l ? 1 : 0);
      o.y = Number.isFinite(a.y) ? a.y : Number.isFinite(b.y) ? b.y : (o.d ? 1 : 0) - (o.u ? 1 : 0);
    }
    return o;
  };
  /*
   * Reaction games (logic.signal): every phone times its own players, from the moment the signal was
   * drawn on this screen to the moment of the tap, and sends that time with the tap. A slow network then
   * delays when the time arrives, never the time itself. A tap before the signal is sent as a false start.
   */
  const reflex = typeof logic.signal === 'function' ? { seen: new Map(), lastTap: 0, out: new Map() } : null;
  if (reflex) {
    const mark = (e) => { reflex.lastTap = Number.isFinite(e.timeStamp) && e.timeStamp > 0 ? e.timeStamp : performance.now(); };
    addEventListener('pointerdown', mark, true);
    addEventListener('keydown', (e) => { if (!e.repeat) mark(e); }, true);
  }
  /** Called after a frame is drawn: remember when this screen first showed each round's signal. */
  function reflexSeen() {
    if (!reflex || !state) return;
    const sig = logic.signal(state);
    if (sig?.go && !reflex.seen.has(sig.round)) reflex.seen.set(sig.round, performance.now());
    // a new question: whatever was typed for the last one is cleared
    if (keypad && sig && sig.round !== keypad.round) { keypad.round = sig.round; keypad.buf.clear(); paintKeypads(); }
  }
  /**
   * The timing fields for one seat's input; a new press is timed once and then carried until the next.
   * In a game with answer buttons (logic.choices) the press also says which answer it was (pick).
   */
  const CHOICE_KEYS = (logic.choices || [['a']]).map(c => c[0]);
  function reflexStamp(seat, input) {
    if (!reflex || !state) return {};
    const pick = CHOICE_KEYS.find(k => input?.[k]) || null;
    let o = reflex.out.get(seat) || {};
    const sig = logic.signal(state);
    // taps during the countdown before the game are someone trying the button, not a false start
    if (countdown > 0) { reflex.out.set(seat, { down: !!pick }); return {}; }
    if (pick && !o.down && sig) {
      const now = performance.now();
      const at = now - reflex.lastTap < 120 ? reflex.lastTap : now;
      const seen = reflex.seen.get(sig.round);
      o = sig.go && seen != null ? { rr: sig.round, rt: Math.max(0, Math.round(at - seen)), pick } : { early: sig.round };
    }
    o.down = !!pick;
    reflex.out.set(seat, o);
    return { rr: o.rr, rt: o.rt, early: o.early, pick: o.pick };
  }
  /*
   * Typed answers (logic.keypad = 'digits' or 'letters'): each phone keeps what its own player types and
   * sends the whole answer at once on OK, timed from when the question showed on that screen. Nothing
   * typed travels until it is sent, so quick typing never loses a key on a slow network.
   */
  const keypad = logic.keypad ? { buf: new Map(), sent: new Map(), round: null, views: new Map() } : null;
  const KEYPAD_MAX = 24;
  const keypadOk = (ch) => (logic.keypad === 'digits' ? /^[0-9]$/.test(ch) : /^[a-z]$/i.test(ch));
  const keypadSeatHere = () => (guestLink ? guestSeat : localSeats()[0]);
  function paintKeypads() {
    if (!keypad) return;
    keypad.views.forEach((view, seat) => {
      const sent = keypad.sent.get(seat);
      const done = sent && sent.rr === keypad.round;
      if (view.tagName === 'INPUT') {
        if (done) {
          view.value = `✓ ${sent.ans}`;
          view.disabled = true;
        } else {
          view.disabled = false;
          const currentBuf = keypad.buf.get(seat) || '';
          if (view.value !== currentBuf) view.value = currentBuf;
        }
      } else {
        view.textContent = done ? `✓ ${sent.ans}` : (keypad.buf.get(seat) || '');
      }
      view.classList.toggle('keypad__show--sent', !!done);
    });
  }
  function keypadType(seat, ch) {
    if (!keypad || seat == null || seat < 0 || !state) return;
    const sig = logic.signal?.(state);
    const sent = keypad.sent.get(seat);
    if (sent && sig && sent.rr === sig.round) return;            // one answer per question
    let b = keypad.buf.get(seat) || '';
    if (ch === 'back') b = b.slice(0, -1);
    else if (ch === 'ok') {
      if (!b || !sig?.go) return;
      const seen = reflex?.seen.get(sig.round);
      keypad.sent.set(seat, { rr: sig.round, ans: b, rt: seen != null ? Math.max(0, Math.round(performance.now() - seen)) : 0 });
      b = '';
      audio('select');
      if (guestLink) guestSendInput();
    } else if (keypadOk(ch) && b.length < KEYPAD_MAX) b += logic.keypad === 'letters' ? ch.toUpperCase() : ch;
    keypad.buf.set(seat, b);
    paintKeypads();
  }
  const keypadFields = (seat) => { const s = keypad?.sent.get(seat); return s ? { rr: s.rr, ans: s.ans, rt: s.rt } : {}; };
  if (keypad) {
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, textarea, [contenteditable]')) return;
      const ch = e.key === 'Backspace' ? 'back' : e.key === 'Enter' ? 'ok' : e.key.length === 1 ? e.key : null;
      if (!ch || (ch.length === 1 && !keypadOk(ch))) return;
      e.preventDefault();
      keypadType(keypadSeatHere(), ch);
    });
  }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  // games that aim (logic.aim): the power is how far you drag (this many screen pixels is full power),
  // and while the finger is down the game shows where the flick would go
  const AIM_FULL = 140;
  let liveAim = null;
  const aimFrom = (dx, dy, seat) => {
    const distance = Math.hypot(dx, dy);
    if (distance < 18) return null;
    const sign = logic.pullBack ? -1 : 1;
    let rx = isPortrait && logic.rotateSwipe ? -dy : dx;
    let ry = isPortrait && logic.rotateSwipe ? dx : dy;
    if (isPortrait && logic.rotateSwipe && seat === 1) { rx = -rx; ry = -ry; }
    return { seat, x: Math.round((rx * sign) / distance * 1000) / 1000, y: Math.round((ry * sign) / distance * 1000) / 1000, power: Math.round(clamp(distance / AIM_FULL, 0.12, 1) * 1000) / 1000 };
  };
  function bindSwipe(element, seatFor) {
    if (!logic.swipe) return () => {};
    let pointerId = null, start = null;
    const down = (e) => {
      if (pointerId != null || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      pointerId = e.pointerId;
      // waiting for the first touch (the app): this swipe starts the game and counts
      if (waitingFirst) firstPress();
      start = { x: e.clientX, y: e.clientY, at: performance.now(), eligible: countdown === 0 && !result };
      element.setPointerCapture?.(pointerId);
      element.classList.add('swipe--on');
    };
    const move = (e) => {
      if (e.pointerId !== pointerId || !logic.aim || !start) return;
      const seat = seatFor();
      liveAim = Number.isInteger(seat) && seat >= 0 ? aimFrom(e.clientX - start.x, e.clientY - start.y, seat) : null;
    };
    const finish = (e) => {
      if (e.pointerId !== pointerId) return;
      const from = start, dx = e.clientX - from.x, dy = e.clientY - from.y;
      const distance = Math.hypot(dx, dy), elapsed = performance.now() - from.at;
      pointerId = null; start = null; liveAim = null;
      element.classList.remove('swipe--on');
      // aiming takes as long as it takes (the turn's own clock still runs); a quick swipe has three seconds
      if (!from.eligible || countdown > 0 || result || (!logic.aim && elapsed > 3000) || distance < 18) return;
      const seat = seatFor();
      if (!Number.isInteger(seat) || seat < 0) return;
      const speed = distance / Math.max(1, elapsed);
      const swipe = logic.aim ? aimFrom(dx, dy, seat) : {
        x: Math.round(dx / distance * 1000) / 1000,
        y: Math.round(dy / distance * 1000) / 1000,
        power: Math.round(clamp(speed / 1.25, 0.12, 1) * 1000) / 1000,
      };
      if (logic.aim) delete swipe.seat;
      if (guestLink) {
        guestHeld.set('swipe', swipe);
        guestSendInput();
        guestHeld.delete('swipe');
      } else {
        held[seat].swipe = swipe;
        firstPress();
      }
    };
    const cancel = (e) => {
      if (e.pointerId !== pointerId) return;
      pointerId = null; start = null; liveAim = null;
      element.classList.remove('swipe--on');
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', finish);
    element.addEventListener('pointercancel', cancel);
    return () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', finish);
      element.removeEventListener('pointercancel', cancel);
    };
  }
  // the app: the game fills the screen, so a swipe anywhere on it counts, the dark strips beside it too
  const swipeCanvasCleanup = bindSwipe(APP ? bigBox : canvas, () => guestLink ? guestSeat : localSeats()[0]);
  /*
   * Drag on the TV picture (logic.drag): press on something, let go somewhere else. The two points are
   * sent in the picture's own units (W × H), so every screen size means the same thing. A game showing
   * more than one board here says whose board a point is on (logic.dragSeat).
   */
  function canvasLocalPoint(e) {
    const r = canvas.getBoundingClientRect();
    const natRatio = canvas.width / Math.max(1, canvas.height);
    const boxRatio = r.width / Math.max(1, r.height);
    let drawW = r.width, drawH = r.height, offX = 0, offY = 0;
    if (Math.abs(natRatio - boxRatio) > 0.002) {
      if (boxRatio > natRatio) {
        drawW = r.height * natRatio;
        offX = (r.width - drawW) / 2;
      } else {
        drawH = r.width / natRatio;
        offY = (r.height - drawH) / 2;
      }
    }
    return {
      x: Math.round((e.clientX - r.left - offX) / Math.max(1, drawW) * WW - OX),
      y: Math.round((e.clientY - r.top - offY) / Math.max(1, drawH) * HH - OY),
    };
  }
  const dragCleanup = (() => {
    if (!logic.drag) return () => {};
    let from = null;
    const at = (e) => canvasLocalPoint(e);
    const down = (e) => { if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); from = { ...at(e), id: e.pointerId }; canvas.setPointerCapture?.(e.pointerId); };
    const up = (e) => {
      if (!from || e.pointerId !== from.id) return;
      const to = at(e), drag = { x0: from.x, y0: from.y, x1: to.x, y1: to.y, n: guestLink ? 1 : Math.min(2, localSeats().length) };
      from = null;
      if (countdown > 0 || result || !state) return;
      if (guestLink) { guestHeld.set('drag', drag); guestSendInput(); guestHeld.delete('drag'); return; }
      const here = localSeats();
      const seat = logic.dragSeat ? logic.dragSeat(state, drag.x0, drag.y0, here) : here[0];
      if (Number.isInteger(seat) && held[seat]) { held[seat].drag = drag; firstPress(); }
    };
    const cancel = () => { from = null; };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', cancel);
    if (logic.drag) canvas.style.touchAction = 'none';
    return () => { canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel); };
  })();
  // a reaction game gets a moment after the touch that starts it, so that touch isn't taken as a (far too early) reaction
  function firstPress() { if (waitingFirst) { waitingFirst = false; countdown = APP && reflex ? 45 : 0; } }
  // the app: the first touch anywhere on the game (not the menu bar or a sheet) starts a game that is waiting
  if (APP) addEventListener('pointerdown', (e) => { if (waitingFirst && !e.target.closest?.('.bar, .sheet, .dlg, a')) firstPress(); }, true);
  // tap anywhere on the room or the TV: the first player's main button, in one-button games
  const oneButton = logic.pad.length === 1;
  const tapDown = (e) => {
    if (!oneButton || logic.swipe || e.target.closest?.('.panel, .bar, .sheet, a, button')) return;
    const seat = localSeats()[0];
    if (seat != null) { held[seat].a = true; held[seat].aLatch = true; firstPress(); }
  };
  const tapUp = () => { const seat = localSeats()[0]; if (seat != null && oneButton && !logic.swipe) held[seat].a = false; };
  addEventListener('pointerdown', tapDown);
  addEventListener('pointerup', tapUp);
  if (typeof logic.tapCard === 'function') {
    canvas.style.touchAction = 'none';
    let cardPointer = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      cardPointer = e.pointerId;
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointerup', (e) => {
      if (e.pointerId !== cardPointer) return;
      cardPointer = null;
      if (countdown > 0 || result || !state || waitingFirst) return;
      const { x, y } = canvasLocalPoint(e);
      const here = guestLink ? [guestSeat] : localSeats();
      const res = logic.tapCard(state, x, y, here);
      if (!res) return;
      e.preventDefault();
      if (guestLink) {
        guestHeld.set('rr', res.rr); guestHeld.set('ans', res.ans);
        if (res.mark) guestHeld.set('mark', true);
        guestSendInput();
        guestHeld.delete('rr'); guestHeld.delete('ans');
        guestHeld.delete('mark');
      } else if (held[res.seat ?? here[0]]) {
        held[res.seat ?? here[0]].tapAns = { rr: res.rr, ans: res.ans, mark: !!res.mark };
      }
    });
    canvas.addEventListener('pointercancel', () => { cardPointer = null; });
  }

  /** Steering from a stick (x, y from -1 to 1): the on-screen stick and the app's touch steering. */
  function steerSeat(seat, axes, x, y, release) {
    if (axes === 'x') y = 0;
    if (axes === 'y') x = 0;
    let l = x < -0.35, r = x > 0.35, u = y < -0.35, d = y > 0.35;
    // four-way games take the stronger direction only
    if (!logic.analog && axes === 'xy') { if (Math.abs(x) > Math.abs(y)) u = d = false; else l = r = false; }
    const v = { l, r, u, d };
    if (logic.analog && !release) { v.x = Math.round(x * 100) / 100; v.y = Math.round(y * 100) / 100; }
    if (guestLink) {
      Object.entries(v).forEach(([k, val]) => guestHeld.set(k, val));
      if (release) { guestHeld.delete('x'); guestHeld.delete('y'); }
      guestSendInput();
      return;
    }
    if (!held[seat]) return;
    Object.assign(held[seat], v);
    if (release) { delete held[seat].x; delete held[seat].y; } else firstPress();
  }
  /** Which way a game steers: both ways, or only across (x) or only up and down (y). */
  function axesOf() {
    const dirs = logic.pad.map(p => p[0]).filter(k => 'udlr'.includes(k));
    let axes = logic.analog === true ? 'xy' : logic.analog || (dirs.includes('l') ? (dirs.includes('u') ? 'xy' : 'x') : 'y');
    if (turned() && axes === 'x') axes = 'y';   // see turn(): the same steering, shown the way the picture runs
    return axes;
  }
  /*
   * The Android app: no stick and no buttons on the screen. Drag anywhere to steer (a faint ring shows
   * where the finger landed), tap quickly for the game's action, or hold a second finger down for it.
   * Games that grab while steering (Unblock Puzzle) hold the action for as long as the finger drags.
   * Swipe games swipe on the whole screen, one-button games take a tap anywhere (both above).
   */
  const touchDirs = logic.pad.some(p => 'udlr'.includes(p[0]));
  const touchAction = logic.pad.some(p => p[0] === 'a') && !logic.boostBtn && !logic.cricketControls;
  const TOUCH = APP && touchDirs && !keypad && !logic.choices && !logic.swipe && !logic.drag && !logic.cricketControls;
  const GRAB = TOUCH && touchAction && game.slug === 'unblock-puzzle';
  // no buttons on screen in the app, except the keys of a typed answer and the answer buttons: one-button
  // games take a tap anywhere and swipe games a swipe on the whole screen (both above), drags are below
  document.body.classList.toggle('app-touch', APP && !keypad && !logic.choices);
  if (TOUCH) {
    const R = 44;   // this far from where the finger landed is full tilt
    const ring = h('div', { class: 'touchring', hidden: true }, [h('span', { class: 'touchring__dot' })]);
    document.body.append(ring);
    let steerId = null, actionId = null, origin = null, downAt = 0, moved = 0;
    const seatNow = () => (guestLink ? guestSeat : localSeats()[0]);
    const setAction = (on) => {
      if (guestLink) { guestHeld.set('a', on); guestSendInput(); return; }
      const s = seatNow();
      if (s != null && held[s]) { held[s].a = on; if (on) firstPress(); }
    };
    const skip = (e) => !!e.target.closest?.('.panel, .pad, .bar, .sheet, a, button, input') || (e.pointerType === 'mouse' && e.button !== 0);
    // a game whose bat follows the finger (logic.follow): the finger's travel moves it, one to one
    let follow = null;
    const setTo = (v) => {
      if (guestLink) { if (v == null) guestHeld.delete('to'); else guestHeld.set('to', v); guestSendInput(); return; }
      const s = seatNow();
      if (s == null || !held[s]) return;
      if (v == null) delete held[s].to; else held[s].to = v;
    };
    addEventListener('pointerdown', (e) => {
      if (skip(e) || seatNow() == null || seatNow() < 0) return;
      if (steerId == null && logic.follow && logic.followAt && state) {
        steerId = e.pointerId; origin = { x: e.clientX, y: e.clientY }; downAt = performance.now(); moved = 0;
        const r = canvas.getBoundingClientRect();
        const useX = logic.follow === 'xOnPort' && isPortrait;
        follow = { useX, p0: useX ? e.clientX : e.clientY, from: logic.followAt(state, seatNow()), k: (H / Math.max(1, useX ? r.width : r.height)) * (useX ? 1.15 : 1.5) };
        firstPress();
        return;
      }
      if (steerId == null) {
        steerId = e.pointerId; origin = { x: e.clientX, y: e.clientY }; downAt = performance.now(); moved = 0;
        ring.hidden = false; ring.style.left = `${origin.x}px`; ring.style.top = `${origin.y}px`; ring.firstChild.style.transform = '';
        if (GRAB) setAction(true);
        firstPress();
        return;
      }
      if (touchAction && actionId == null) { actionId = e.pointerId; setAction(true); }
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId !== steerId || !origin) return;
      const dx = e.clientX - origin.x, dy = e.clientY - origin.y;
      moved = Math.max(moved, Math.hypot(dx, dy));
      if (follow) { setTo(Math.round(follow.from + ((follow.useX ? e.clientX : e.clientY) - follow.p0) * follow.k)); return; }
      let x = dx / R, y = dy / R;
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len; y /= len;
        // the ring follows a finger that goes past it, so turning back never needs a long drag
        origin = { x: e.clientX - x * R, y: e.clientY - y * R };
        ring.style.left = `${origin.x}px`; ring.style.top = `${origin.y}px`;
      }
      ring.firstChild.style.transform = `translate(${x * R}px, ${y * R}px)`;
      steerSeat(seatNow(), axesOf(), x, y, false);
    });
    const lift = (e) => {
      if (e.pointerId === actionId) { actionId = null; setAction(false); return; }
      if (e.pointerId !== steerId) return;
      steerId = null; origin = null; ring.hidden = true;
      if (follow) { follow = null; setTo(null); return; }
      steerSeat(seatNow(), axesOf(), 0, 0, true);
      if (GRAB) setAction(false);
      else if (touchAction && moved < 12 && performance.now() - downAt < 260) {
        // a quick tap: the action, pressed long enough for the game to see it
        setAction(true);
        setTimeout(() => setAction(false), 120);
      }
    };
    addEventListener('pointerup', lift);
    addEventListener('pointercancel', lift);
  }

  /** A thumb stick: drag it any way. Arrow keys and gamepads do the same. */
  function stick(seat, axes) {
    const knob = h('span', { class: 'stick__knob' });
    const base = h('div', { class: `stick stick--${axes}`, role: 'application', 'aria-label': 'Joystick: drag to steer' }, [knob]);
    let id = null;
    const set = (x, y, release) => {
      if (axes === 'x') y = 0;
      if (axes === 'y') x = 0;
      knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
      steerSeat(seat, axes, x, y, release);
    };
    const move = (e) => {
      if (e.pointerId !== id) return;
      const b = base.getBoundingClientRect();
      let x = (e.clientX - (b.left + b.width / 2)) / (b.width / 2.4), y = (e.clientY - (b.top + b.height / 2)) / (b.height / 2.4);
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      set(x, y, false);
    };
    base.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; base.setPointerCapture?.(id); base.classList.add('stick--on'); move(e); });
    base.addEventListener('pointermove', move);
    const up = (e) => { if (e.pointerId !== id) return; id = null; base.classList.remove('stick--on'); set(0, 0, true); };
    base.addEventListener('pointerup', up);
    base.addEventListener('pointercancel', up);
    return base;
  }
  function padFor(seat, label) {
    // a keypad for typed answers: native mobile keyboard or on-screen keypad buttons
    if (keypad) {
      const view = h('input', {
        type: 'text',
        class: 'keypad__show keypad__native-input',
        'aria-label': 'Answer input',
        placeholder: logic.keypad === 'digits' ? 'Tap for number keypad…' : 'Tap for mobile keyboard… ⌨️',
        autocapitalize: 'characters',
        autocomplete: 'off',
        autocorrect: 'off',
        spellcheck: 'false',
        enterkeyhint: 'go',
        inputmode: logic.keypad === 'digits' ? 'numeric' : 'text'
      });
      view.addEventListener('input', () => {
        let val = view.value.toUpperCase();
        if (logic.keypad === 'digits') val = val.replace(/[^0-9]/g, '');
        else if (logic.keypad === 'letters') val = val.replace(/[^A-Z]/g, '');
        val = val.slice(0, KEYPAD_MAX);
        keypad.buf.set(seat, val);
        paintKeypads();
      });
      view.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          keypadType(seat, 'ok');
        }
      });
      keypad.views.set(seat, view);
      const key = (ch, text, extra = '') => h('button', { type: 'button', class: `keypad__key${extra}`, 'aria-label': ch === 'back' ? 'Delete' : ch === 'ok' ? 'Send answer' : text,
        onpointerdown: (e) => { e.preventDefault(); keypadType(seat, ch); } }, [text]);
      const rows = logic.keypad === 'digits'
        ? ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => key(d, d)).concat([key('back', '⌫', ' keypad__key--soft'), key('0', '0'), key('ok', '✓', ' keypad__key--ok')])
        // a phone keyboard's rows: the second and third start half a key in
        : 'QWERTYUIOPASDFGHJKLZXCVBNM'.split('').map(c => key(c, c, c === 'A' || c === 'Z' ? ' keypad__key--indent' : '')).concat([key('back', '⌫', ' keypad__key--soft keypad__key--wide'), key('ok', '✓', ' keypad__key--ok keypad__key--wide')]);
      const sendNativeBtn = h('button', {
        type: 'button',
        class: 'keypad__native-send',
        'aria-label': 'Send answer',
        onpointerdown: (e) => { e.preventDefault(); keypadType(seat, 'ok'); }
      }, ['✓']);
      const nativeRow = h('div', { class: 'keypad__native-row' }, [view, sendNativeBtn]);
      setTimeout(() => {
        paintKeypads();
        if (typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 0) {
          try { view.focus(); } catch {}
        }
      }, 220);
      return h('div', { class: `pad pad--keypad pad--keypad-${logic.keypad}`, 'data-seat': seat }, [
        label ? h('span', { class: 'pad__who' }, [label]) : null, nativeRow, h('div', { class: 'keypad' }, rows),
      ]);
    }
    // answer buttons (a Stroop-style quiz): big coloured buttons, each held like a key while pressed
    if (logic.choices) {
      const press = (key, on) => (e) => {
        e.preventDefault();
        if (guestLink) { guestHeld.set(key, on); guestSendInput(); return; }
        held[seat][key] = on;
        if (on) firstPress();
      };
      return h('div', { class: 'pad pad--choices', 'data-seat': seat }, [
        label ? h('span', { class: 'pad__who' }, [label]) : null,
        ...logic.choices.map(([key, text, color, hint]) => h('button', { type: 'button', class: 'choicebtn', style: `--choice:${color}`, 'aria-label': text,
          onpointerdown: press(key, true), onpointerup: press(key, false), onpointercancel: press(key, false), onpointerleave: press(key, false), oncontextmenu: (e) => e.preventDefault() },
        [h('strong', {}, [text]), hint ? h('small', {}, [hint]) : null])),
      ]);
    }
    const dirs = logic.pad.map(p => p[0]).filter(k => 'udlr'.includes(k));
    let axes = logic.analog === true ? 'xy' : logic.analog || (dirs.includes('l') ? (dirs.includes('u') ? 'xy' : 'x') : 'y');
    if (turned() && axes === 'x') axes = 'y';   // see turn(): the same steering, shown the way the picture runs
    const action = logic.pad.find(p => p[0] === 'a');
    const set = (on) => (e) => {
      e.preventDefault();
      if (guestLink) { guestHeld.set('a', on); guestSendInput(); return; }
      held[seat].a = on;
      if (on) firstPress();
    };
    return h('div', { class: `pad${dirs.length && action ? ' pad--both' : ''}${logic.swipe ? ' pad--swipe' : ''}`, 'data-seat': seat }, [
      label ? h('span', { class: 'pad__who' }, [label]) : null,
      dirs.length && !TOUCH ? stick(seat, axes) : null,
      logic.swipe ? (() => {
        const zone = h('div', { class: 'swipe-zone', role: 'application', 'aria-label': logic.swipeHint || 'Swipe quickly to launch' }, [
          h('strong', {}, [logic.swipeHint || 'Swipe quickly to launch']),
          h('small', {}, [logic.swipeSub || 'Fast swipe = more power']),
        ]);
        bindSwipe(zone, () => seat);
        return zone;
      })() : null,
      action ? h('button', { type: 'button', class: 'padbtn padbtn--a', 'aria-label': action[1], onpointerdown: set(true), onpointerup: set(false), onpointercancel: set(false), onpointerleave: set(false), oncontextmenu: (e) => e.preventDefault() }, [action[1]]) : null,
    ]);
  }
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
    toastContainer.append(toast);
    setTimeout(() => {
      toast.classList.add('ingame-toast--fadeout');
      setTimeout(() => toast.remove(), 400);
    }, 4500);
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
    toastContainer.append(toast);
    setTimeout(() => {
      toast.classList.add('ingame-toast--fadeout');
      setTimeout(() => toast.remove(), 400);
    }, 5000);
  }

  function saveTvChatHistory(opp, text, isOutgoing) {
    try {
      if (!opp || !text) return;
      let arenaOpp = null;
      try { arenaOpp = JSON.parse(localStorage.getItem('chitplay.arena.opponent') || 'null'); } catch {}
      const oppName = opp.name || arenaOpp?.name || 'Opponent';
      const oppCpid = opp.cpid || opp.acct?.cpid || (arenaOpp?.name === oppName ? arenaOpp?.cpid : '') || '';
      const oppUid = opp.uid || opp.acct?.uid || (arenaOpp?.name === oppName ? arenaOpp?.uid : '') || '';
      const oppPhoto = opp.photo || opp.acct?.photo || (arenaOpp?.name === oppName ? arenaOpp?.photo : '') || '';
      const canonicalId = oppCpid || oppUid || oppName;
      if (!canonicalId) return;
      let myCpid = 'me';
      try { myCpid = JSON.parse(localStorage.getItem('chitplay.account.v1') || 'null')?.id || 'me'; } catch {}
      const cacheKey = `chitplay.chat.cache.${canonicalId}`;
      let msgs = [];
      try { msgs = JSON.parse(localStorage.getItem(cacheKey) || '[]'); if (!Array.isArray(msgs)) msgs = []; } catch { msgs = []; }
      msgs.push({ id: `tv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, from: isOutgoing ? myCpid : canonicalId, text: String(text), at: Date.now() });
      localStorage.setItem(cacheKey, JSON.stringify(msgs.slice(-60)));
      localStorage.setItem(`chitplay.chat.touch.${canonicalId}`, String(Date.now()));
      if (oppPhoto) {
        if (oppCpid) localStorage.setItem(`chitplay.avatar.cache.${oppCpid}`, oppPhoto);
        if (oppUid) localStorage.setItem(`chitplay.avatar.cache.${oppUid}`, oppPhoto);
        localStorage.setItem(`chitplay.avatar.cache.${oppName}`, oppPhoto);
      }
      if (oppName) localStorage.setItem(`chitplay.name.cache.${canonicalId}`, oppName);
    } catch {}
  }

  function openInGameGifts() {
    document.querySelector('.sheet')?.remove();
    const me = guestLink ? guestSeat : (localSeats()[0] ?? 0);
    const opp = players.find((p, i) => i !== me);
    if (!opp) return;

    if (!document.querySelector('link[href*="hub.css"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = '../src/app/hub.css?v=20261124-0040';
      document.head.append(link);
    }

    import('../app/chat.js?v=20261124-0040').then(m => {
      m.openGiftSheet(opp, (gift) => {
        showInGameGiftNotification('You', gift);
        story?.emojiPop?.(gift.icon || '🎁', `${gift.name} sent to ${opp.name}! ✨`);
        saveTvChatHistory(opp, `[GIFT:${gift.id || 'gift'}:${gift.icon || '🎁'}:${gift.name}:${gift.coins || 0}]`, true);
        room?.broadcast?.({ t: 'inGameGift', seat: me, gift, txId: gift.txId, name: players[me]?.name || 'Player' });
        guestLink?.send?.({ t: 'inGameGift', seat: me, gift, txId: gift.txId, name: players[me]?.name || 'Player' });
        if (opp.kind === 'bot' && !guestLink && !room) {
          import('../app/bots-data.js?v=20261124-0040').then(bd => {
            const reply = bd.getBotGiftResponse(gift.name, gift.icon);
            setTimeout(() => {
              showInGameMessageNotification(opp.name, reply);
              story?.say?.(players.indexOf(opp), reply);
              saveTvChatHistory(opp, reply, false);
            }, 1400);
          }).catch(() => {});
        }
      }, { mode: 'arena' });
    }).catch(e => console.error('Failed to open gift sheet:', e));
  }

  /* troll bar: emojis in front of everyone */
  let emojiAt = 0;
  let emojiTo = null;
  function trollRow() {
    const me = guestLink ? guestSeat : (localSeats()[0] ?? 0);
    const others = players.map((p, i) => (i === me ? null : i)).filter(i => i != null);
    if (!others.length) return null;
    if (emojiTo != null && !others.includes(emojiTo)) emojiTo = null;
    const order = [null, ...others];
    const nameOf = (i) => (i == null ? '👥 All' : players[i]?.name || '');
    const who = h('button', { type: 'button', class: 'chatrow__to', 'aria-label': `Send to: ${nameOf(emojiTo)}. Tap to change.`, onclick: (e) => {
      emojiTo = order[(order.indexOf(emojiTo) + 1) % order.length];
      e.currentTarget.firstChild.textContent = nameOf(emojiTo);
      e.currentTarget.setAttribute('aria-label', `Send to: ${nameOf(emojiTo)}. Tap to change.`);
    } }, [h('span', {}, [nameOf(emojiTo)]), h('b', { 'aria-hidden': 'true' }, ['▾'])]);
    return null;
  }
  function openTalk() {
    document.querySelector('.sheet')?.remove();
    const close = () => sheet.remove();
    const me = guestLink ? guestSeat : (localSeats()[0] ?? 0);
    const opp = players.find((p, i) => i !== me);
    if (!opp) return;

    const sendCustomMsg = (txt) => {
      const clean = String(txt || '').trim().slice(0, 80);
      if (!clean) return;
      let myAge = 0;
      try { myAge = Number(JSON.parse(localStorage.getItem('chitplay.account.v1') || 'null')?.age || 0); } catch {}
      const oppAge = Number(opp?.age || opp?.acct?.age || 0);
      if ((myAge > 0 && myAge < 18) || (oppAge > 0 && oppAge < 18)) {
        const warn = (myAge > 0 && myAge < 18)
          ? 'Free-text chat unlocks at 18+. Use quick game emotes!'
          : 'Opponent is under 18 — free-text chat is disabled. Use quick emotes!';
        showInGameMessageNotification('🛡️ Safe Mode', warn, true);
        return;
      }
      story?.say?.(me, clean);
      story?.emojiPop?.('💬', `${players[me]?.name || 'You'}: ${clean}`);
      showInGameMessageNotification('You', clean, true);
      saveTvChatHistory(opp, clean, true);
      room?.broadcast?.({ t: 'say', seat: me, text: clean, name: players[me]?.name || 'Player' });
      guestLink?.send?.({ t: 'say', seat: me, text: clean, name: players[me]?.name || 'Player' });
    };

    const quickBattleLines = [
      'Good luck! 🔥',
      'Nice move! 👏',
      'Bring it on! ⚔️',
      'GG! Well played! 🏆',
      'Oops! 😅',
      'Rematch soon? 🎯',
      'Almost had you! ⚡'
    ];

    const linesRow = h('div', { class: 'talklines', style: 'margin: 10px 0; max-height: 140px; overflow-y: auto;' },
      quickBattleLines.map(line => h('button', {
        type: 'button',
        class: 'btn',
        onclick: () => {
          close();
          sendCustomMsg(line);
        }
      }, [line]))
    );

    const emojiRow = h('div', { class: 'troll', style: 'margin-bottom: 12px;' },
      emojis().map(e => h('button', {
        type: 'button',
        'aria-label': e,
        onclick: () => {
          close();
          sendCustomMsg(e);
        }
      }, [e]))
    );

    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': say.chat, onclick: (e) => { if (e.target === sheet) close(); } }, [
      h('div', { class: 'sheet__box', style: 'padding: 18px 16px; border-radius: 24px; max-width: min(400px, 92vw);' }, [
        h('div', { style: 'display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;' }, [
          h('strong', { style: 'font-size: 16px; color: #ffe082;' }, [`🎮 Play reactions with ${opp.name}`]),
          h('button', { type: 'button', class: 'hub-sheet__x', onclick: close }, ['✕'])
        ]),
        linesRow,
        emojiRow,
        btn(say.close, close),
      ])
    ]);
    document.body.append(sheet);
  }
  let lineAt = 0;
  function sendLine(i) {
    if (!lines[i] || Date.now() - lineAt < 1200) return;
    lineAt = Date.now();
    if (guestLink) { guestLink.send({ t: 'talk', line: i }); return; }
    const me = localSeats()[0] ?? 0;
    story?.say(me, lines[i]);
    room?.broadcast({ t: 'say', seat: me, text: lines[i] });
  }
  function trollButtons() {
    return h('div', { class: 'troll', role: 'group', 'aria-label': say.chat }, emojis().map(e => h('button', {
      type: 'button', 'aria-label': e,
      onclick: () => {
        if (Date.now() - emojiAt < 500) return;
        emojiAt = Date.now();
        if (guestLink) { guestLink.send({ t: 'emoji', e, to: emojiTo }); return; }
        const me = localSeats()[0] ?? 0;
        showEmoji(me, e, emojiTo);
        room?.broadcast({ t: 'emoji', seat: me, e, to: emojiTo });
        const bot = players.findIndex(p => p.kind === 'bot');
        if (bot >= 0 && Math.random() < 0.5) setTimeout(() => { const back = emojis()[Math.floor(Math.random() * 10)]; showEmoji(bot, back); room?.broadcast({ t: 'emoji', seat: bot, e: back }); }, 1100);
      },
    }, [e])));
  }
  function showEmoji(seat, e, to = null) {
    if (!story) return;
    const target = Number.isInteger(to) && players[to] && to !== seat ? to : null;
    if (players[seat]) story.throwEmoji(seat, target, e);
    story.emojiPop(e, target != null ? `${players[seat]?.name || ''} → ${players[target].name}` : players[seat]?.name || '');
  }
  function bigToggle() {
    if (!story || roomGame || APP) return null;   // the house and hall games, and the app, are always full screen
    return h('button', { type: 'button', class: 'btn bigbtn', onclick: () => {
      setBig(!big);
      if (!big) story.tvCanvasBack(canvas);
    } }, ['⛶ Bigger screen']);
  }
  function hint() {
    if (matchMedia('(pointer: coarse)').matches) return null;
    const twoHere = localSeats().length > 1;
    if (keypad) return h('p', { class: 'lead keyhint' }, [logic.keypad === 'digits' ? 'Keys: type the digits · Backspace deletes · Enter sends' : 'Keys: type the letters · Backspace deletes · Enter sends']);
    if (logic.choices) return h('p', { class: 'lead keyhint' }, [`Keys: ${logic.choices.map(c => `${c[3] || c[0]} ${c[1]}`).join(' · ')}`]);
    const a = logic.pad.map(p => p[0]);
    const k1 = a.length === 1 ? 'Space' : `W A S D${a.includes('a') ? ' + Space' : ''}`;
    const k2 = a.length === 1 ? 'Enter' : `arrows${a.includes('a') ? ' + Enter' : ''}`;
    return h('p', { class: 'lead keyhint' }, [twoHere ? `${players[localSeats()[0]].name}: ${k1} · ${players[localSeats()[1]].name}: ${k2} · gamepads work too` : `Keys: ${k1} or ${k2} · gamepads work too`]);
  }
  function controlHint() {
    if (localSeats().length !== 1 || !hintsLeft(game.slug, 2)) return;
    setTimeout(() => {
      // games played by dragging on the picture (Unblock Puzzle): show that, in the middle of the screen
      if (APP && logic.drag) { showHint(game.slug, { x: innerWidth / 2, y: innerHeight * 0.55 }, logic.dragHint || 'Drag a car to slide it', { drag: true, max: 2 }); return; }
      // the app has no stick to point at: the hand shows the drag in the middle of the screen
      if (TOUCH) { showHint(game.slug, { x: innerWidth / 2, y: innerHeight * 0.62 }, touchAction ? (GRAB ? 'Drag to move · lift to let go' : 'Drag anywhere to steer · tap for the action') : 'Drag anywhere to steer', { drag: true, max: 2 }); return; }
      const stickEl = document.querySelector('.tvpanel .stick');
      const a = document.querySelector('.tvpanel .padbtn--a');
      const tip = turned() && logic.flatHint ? logic.flatHint : logic.hint;
      if (tip && (stickEl || a)) showHint(game.slug, stickEl || a, tip, { drag: !!stickEl, max: 2 });
      else if (stickEl) showHint(game.slug, stickEl, 'Drag to steer', { drag: true, max: 2 });
      else if (a) showHint(game.slug, a, logic.tapToPlay ? 'Tap here, or anywhere on the TV' : `Tap to ${(logic.pad.find(p => p[0] === 'a')?.[1] || 'play').replace(/^\P{L}+/u, '').toLowerCase()}`, { max: 2 });
    }, 700);
  }
  let cpPopTimer = 0;
  function syncTvCpBadge(coins = profile.coins) {
    const val = document.querySelector('.tv-vs-cp__val');
    if (val) val.textContent = formatCP(coins);
  }
  function pulseTvCpBadge(delta = 1) {
    const pill = document.querySelector('.tv-vs-cp');
    if (!pill) return;
    syncTvCpBadge(profile.coins);
    pill.classList.remove('tv-vs-cp--pop');
    void pill.offsetWidth;
    pill.classList.add('tv-vs-cp--pop');
    clearTimeout(cpPopTimer);
    cpPopTimer = setTimeout(() => pill.classList.remove('tv-vs-cp--pop'), 320);
    if (delta > 0) {
      const pop = h('span', { class: 'tv-vs-cp__delta' }, [`+${delta}`]);
      pill.append(pop);
      setTimeout(() => pop.remove(), 650);
    }
  }
  const onTvCoinsChanged = (e) => syncTvCpBadge(e?.detail?.coins ?? profile.coins);
  addEventListener('chitplay:coins-changed', onTvCoinsChanged);

  function mountTvVsStrip() {
    document.querySelector('.tv-vs-strip')?.remove();
    document.querySelector('.tv-vs-cp--top')?.remove();
    if (!APP || players.length < 1) return;
    const compactStrip = players.length > 2;
    let arenaOpp = null;
    try { arenaOpp = JSON.parse(localStorage.getItem('chitplay.arena.opponent') || 'null'); } catch {}
    let myAcctData = null;
    try { myAcctData = JSON.parse(localStorage.getItem('chitplay.account.v1') || 'null'); } catch {}
    const myPhoto = localStorage.getItem('chitplay.photo') || '';
    const meSeat = guestLink ? guestSeat : Math.max(0, players.findIndex(p => p.kind === 'me'));
    const COLORS_TV = ['#ffd27a', '#38bdf8', '#ff6b9d', '#4ade80'];

    const _tvCpfBadgeUri = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><polygon points="32,3 55,18 55,46 32,61 9,46 9,18" fill="#0ea5e9" stroke="#fde047" stroke-width="4"/><polygon points="32,10 47,21 47,43 32,54 17,43 17,21" fill="#4c1d95"/><text x="32" y="38" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="900" font-size="16">CPF</text></svg>');
    const ul = h('ul', { class: 'tv-vs-strip' }, players.slice(0, 4).map((p, idx) => {
      const isMe = idx === meSeat;
      const cp = p.cpid || p.acct?.cpid || (!isMe && arenaOpp?.name === p.name ? arenaOpp?.cpid : '');
      const uid = p.uid || p.acct?.uid || (!isMe && arenaOpp?.name === p.name ? arenaOpp?.uid : '');
      const photo = isMe
        ? myPhoto
        : (p.photo || p.acct?.photo || (cp ? localStorage.getItem(`chitplay.avatar.cache.${cp}`) : null) || (uid ? localStorage.getItem(`chitplay.avatar.cache.${uid}`) : null) || (p.name ? localStorage.getItem(`chitplay.avatar.cache.${p.name}`) : null) || (arenaOpp && arenaOpp.name === p.name ? arenaOpp.photo : null));
      const g = isMe ? (myAcctData?.gender || profile.gender || 'm') : (p.gender || p.acct?.gender || (arenaOpp?.name === p.name ? arenaOpp?.gender : '') || (p.look?.gender === 'f' ? 'f' : 'm'));
      const gColor = g === 'f' ? '#e91e63' : '#2196f3';
      const gSym = g === 'f' ? '♀' : '♂';
      const customWebAv = isMe ? (() => { try { return localStorage.getItem('chitplay.web.avatar.v1') || ''; } catch { return ''; } })() : '';
      const face = faceHtml(portraitSvg(isMe ? profile.look : (p.look || myLook())), customWebAv || photo, isMe);

      const avatarWrap = h('span', { class: 'strip-avatar-wrap', style: 'position:relative; display:inline-flex; align-items:center; flex-shrink:0;' }, [
        h('span', { class: 'strip-avatar', html: face }),
        h('span', { style: `position:absolute; bottom:-2px; right:-2px; width:13px; height:13px; border-radius:50%; background:${gColor}; color:#fff; font-size:9px; font-weight:900; display:flex; align-items:center; justify-content:center; border:1.5px solid #1a0e09; line-height:1;` }, [gSym])
      ]);
      const li = h('li', {
        style: `--who:${COLORS_TV[idx % COLORS_TV.length]}; cursor:${isMe ? 'default' : 'pointer'};`,
        'data-tv-seat': String(idx),
        onclick: isMe ? null : () => {
          import('../app/profile-modal.js?v=20261124-0040').then(pm => pm.openUserProfileModal({
            name: p.name, cpid: cp, uid, photo, gender: g, country: p.country || p.acct?.country || 'IN',
            isBot: p.kind === 'bot' || p.isBot,
            isInfluencer: !!(p.isInfluencer || p.acct?.isInfluencer || (!isMe && arenaOpp?.name === p.name && arenaOpp?.isInfluencer)),
          }, {
            onChat: () => openTalk(),
            onGift: () => openInGameGifts(idx),
          })).catch(() => {});
        }
      }, [
        avatarWrap,
        h('div', { style: 'min-width:0; flex:1;' }, [
          h('strong', {}, [isMe ? (profile.name || 'ChitPlay Player') : p.name]),
          h('span', { class: 'tv-vs-score' }, ['Score: 0'])
        ]),
        (isMe && !compactStrip) ? h('button', {
          type: 'button',
          class: 'tv-vs-cp',
          title: `${(profile.coins || 0).toLocaleString()} CP — Tap for full balance`,
          onclick: (e) => {
            e.stopPropagation();
            document.querySelector('.cp-full-pop')?.remove();
            const m = h('div', { class: 'sheet cp-full-pop', role: 'dialog', 'aria-modal': 'true', onclick: (ev) => { if (ev.target === m) m.remove(); } }, [
              h('div', { class: 'sheet__box', style: 'max-width:340px; text-align:center;' }, [
                h('h2', { style: 'margin:0 0 8px; color:#fde047;' }, ['🪙 Your CP Coin Balance']),
                h('div', { style: 'font:900 30px/1.15 system-ui,sans-serif; color:#fff; margin:10px 0;' }, [`${Math.max(0, Number(profile.coins) || 0).toLocaleString()} CP`]),
                h('p', { style: 'margin:0 0 14px; font-size:13px; color:#d6d3d1;' }, ['Saved locally on this device and synced across all 46 ChitPlay games.']),
                h('button', { type: 'button', class: 'btn primary', onclick: () => m.remove() }, ['OK']),
              ]),
            ]);
            document.body.append(m);
          },
        }, [
          h('span', { class: 'tv-vs-cp__coin' }, ['CP']),
          h('strong', { class: 'tv-vs-cp__val' }, [formatCP(profile.coins)])
        ]) : null
      ]);
      const attachTvBadge = () => {
        if (li.querySelector('.strip-cpf-badge')) return;
        li.append(h('span', {
          class: 'strip-cpf-badge',
          title: 'Shining CPF Badge',
          style: 'margin-left:auto; flex:none; width:20px; height:20px; border-radius:50%; background:#130b2c; border:1.5px solid #fde047; display:flex; align-items:center; justify-content:center; box-shadow:0 0 8px rgba(56,189,248,.8);'
        }, [h('img', { src: _tvCpfBadgeUri, alt: 'CPF', style: 'width:14px; height:14px; display:block;' })]));
      };
      if (isMe) {
        let myInf = localStorage.getItem('chitplay.my.cpfBadge') === '1';
        if (!myInf) {
          try { myInf = Number(JSON.parse(localStorage.getItem('chitplay.cpf.vault') || '{}').totalInfluenceCpf || 0) >= 100; } catch {}
        }
        if (myInf) attachTvBadge();
      } else {
        const cleanCp = cp ? String(cp).toUpperCase() : '';
        const cleanUid = (uid && !/^CP\d{8}$/i.test(String(uid))) ? uid : '';
        const isInfDirect = !!(p.isInfluencer || p.acct?.isInfluencer || (!isMe && arenaOpp?.name === p.name && arenaOpp?.isInfluencer));
        if ((cleanCp && localStorage.getItem(`chitplay.badge.cache.${cleanCp}`) === '1') || (cleanUid && localStorage.getItem(`chitplay.badge.cache.${cleanUid}`) === '1') || isInfDirect) {
          p.isInfluencer = true;
          attachTvBadge();
        } else if ((cleanUid || cleanCp) && p.kind !== 'bot' && !p.isBot) {
          import('../app/firebase.js?v=20261124-0040').then(async fb => {
            const u = cleanUid ? await fb.userById?.(cleanUid).catch(() => null) : await fb.findByCpid?.(cleanCp).catch(() => null);
            if (u?.isInfluencer) {
              p.isInfluencer = true;
              try {
                if (cleanCp) localStorage.setItem(`chitplay.badge.cache.${cleanCp}`, '1');
                if (cleanUid) localStorage.setItem(`chitplay.badge.cache.${cleanUid}`, '1');
              } catch {}
              if (document.body.contains(li)) attachTvBadge();
            }
          }).catch(() => {});
        }
      }
      return li;
    }));
    document.body.append(ul);
    if (compactStrip) {
      document.body.append(h('button', {
        type: 'button',
        class: 'tv-vs-cp tv-vs-cp--top',
        title: `${(profile.coins || 0).toLocaleString()} CP — Tap for full balance`,
        onclick: (e) => {
          e.stopPropagation();
          document.querySelector('.cp-full-pop')?.remove();
          const m = h('div', { class: 'sheet cp-full-pop', role: 'dialog', 'aria-modal': 'true', onclick: (ev) => { if (ev.target === m) m.remove(); } }, [
            h('div', { class: 'sheet__box', style: 'max-width:340px; text-align:center;' }, [
              h('h2', { style: 'margin:0 0 8px; color:#fde047;' }, ['🪙 Your CP Coin Balance']),
              h('div', { style: 'font:900 30px/1.15 system-ui,sans-serif; color:#fff; margin:10px 0;' }, [`${Math.max(0, Number(profile.coins) || 0).toLocaleString()} CP`]),
              h('p', { style: 'margin:0 0 14px; font-size:13px; color:#d6d3d1;' }, ['Saved locally on this device and synced across all 46 ChitPlay games.']),
              h('button', { type: 'button', class: 'btn primary', onclick: () => m.remove() }, ['OK']),
            ]),
          ]);
          document.body.append(m);
        },
      }, [
        h('span', { class: 'tv-vs-cp__coin' }, ['CP']),
        h('strong', { class: 'tv-vs-cp__val' }, [formatCP(profile.coins)])
      ]));
    }
  }

  function mountBoostBtn() {
    document.getElementById('tv-boost-wrap')?.remove();
    document.getElementById('tv-boost-btn')?.remove();
    if (!logic.boostBtn) return;
    let side = 'right';
    try { side = localStorage.getItem('chitplay.roadDash.boostSide') === 'left' ? 'left' : 'right'; } catch {}
    const setBoost = (on) => (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (guestLink) {
        guestHeld.set('a', on);
        guestSendInput();
        return;
      }
      const seat = localSeats()[0];
      if (seat != null && held[seat]) {
        held[seat].a = on;
        if (on) firstPress();
      }
    };
    const fillEl = h('span', { class: 'tv-boost-btn__fill', style: 'width:100%;' });
    const txtEl = h('span', { class: 'tv-boost-btn__txt' }, ['🔥 BOOST']);
    const btnEl = h('button', {
      id: 'tv-boost-btn',
      type: 'button',
      class: 'tv-boost-btn is-ready',
      'aria-label': 'Nitro Boost',
      onpointerdown: setBoost(true),
      onpointerup: setBoost(false),
      onpointercancel: setBoost(false),
      onpointerleave: setBoost(false),
      oncontextmenu: (e) => e.preventDefault(),
    }, [
      h('span', { class: 'tv-boost-btn__track', 'aria-hidden': 'true' }, [fillEl]),
      txtEl,
    ]);
    const flipLabel = (s) => (s === 'right' ? '⇄ Left' : 'Right ⇄');
    const flipBtn = h('button', {
      id: 'tv-boost-flip',
      type: 'button',
      class: 'tv-boost-flip',
      title: 'Switch Boost button to opposite hand',
      'aria-label': 'Switch Boost button side',
      onpointerdown: (e) => {
        e.preventDefault();
        e.stopPropagation();
        side = side === 'right' ? 'left' : 'right';
        wrap.dataset.side = side;
        flipBtn.textContent = flipLabel(side);
        audio('select');
        haptic('tap');
        try { localStorage.setItem('chitplay.roadDash.boostSide', side); } catch {}
      },
      oncontextmenu: (e) => e.preventDefault(),
    }, [flipLabel(side)]);
    const wrap = h('div', { id: 'tv-boost-wrap', class: 'tv-boost-wrap', 'data-side': side }, [
      btnEl,
      flipBtn,
    ]);
    document.body.append(wrap);
  }

  let cricketCanvasTapBound = false;
  function mountCricketDock() {
    document.getElementById('tv-cricket-dock')?.remove();
    if (!logic.cricketControls) return;
    let bowlTypeKey = 'yorker';
    const battingViewBtn = h('button', {
      type: 'button',
      class: 'tv-cricket-view-toggle',
      'aria-label': 'Switch batting camera',
      onclick: () => {
        const next = localStorage.getItem('chitplay.cricket.battingView') === 'tpp' ? 'fpp' : 'tpp';
        localStorage.setItem('chitplay.cricket.battingView', next);
        battingViewBtn.textContent = next === 'fpp' ? 'FPP' : 'TPP';
        audio('select');
      },
    }, [localStorage.getItem('chitplay.cricket.battingView') === 'tpp' ? 'TPP' : 'FPP']);
    const pulseKey = (key) => {
      if (guestLink) {
        guestHeld.set(key, true);
        guestSendInput();
        setTimeout(() => { guestHeld.set(key, false); guestSendInput(); }, 95);
        return;
      }
      const seat = localSeats()[0];
      if (seat != null && held[seat]) {
        held[seat][key] = true;
        firstPress();
        haptic('tap');
        setTimeout(() => { if (held[seat]) held[seat][key] = false; }, 95);
      }
    };
    const setAxisX = (val) => {
      const clamped = Math.max(-1, Math.min(1, Math.round(val * 100) / 100));
      if (guestLink) {
        guestHeld.set('x', clamped);
        guestSendInput();
        return;
      }
      const seat = localSeats()[0];
      if (seat != null && held[seat]) {
        held[seat].x = clamped;
        firstPress();
      }
    };
    const setBowlPower = (val) => {
      const clamped = Math.max(0.25, Math.min(1, Math.round(val * 100) / 100));
      if (guestLink) {
        guestHeld.set('bowlPower', clamped);
        return;
      }
      const seat = localSeats()[0];
      if (seat != null && held[seat]) held[seat].bowlPower = clamped;
    };

    // Ultra-clean minimalist floating UI: ZERO text clutter! Play directly by swiping on screen OR 1 clean icon button!
    const hintEl = h('div', { class: 'tv-cricket-hint', id: 'tv-cricket-role' }, ['Swipe to Hit']);
    const batHitBtn = h('button', {
      type: 'button',
      id: 'tv-cr-bat-btn',
      class: 'tv-cricket-orb tv-cricket-orb--bat',
      'aria-label': 'Hit',
      onpointerdown: (e) => { e.preventDefault(); e.stopPropagation(); pulseKey('a'); },
      oncontextmenu: (e) => e.preventDefault(),
    }, ['🏏']);

    const selectBowlType = (k) => (e) => {
      e.preventDefault();
      e.stopPropagation();
      bowlTypeKey = k;
      document.querySelectorAll('.tv-cricket-pill').forEach(el => el.classList.toggle('is-active', el.dataset.delivery === k));
      audio('select');
      haptic('tap');
    };
    const bowlMini = h('div', { class: 'tv-cricket-mini', id: 'tv-cr-bowl', hidden: true }, [
      h('div', { class: 'tv-cricket-pills' }, [
        ...[
          ['fast', '🔥', 'Fast', '151'], ['outswing', '🌪️', 'Outswing', '139'], ['yorker', '🎯', 'Yorker', '143'],
          ['legspin', '🌀', 'Leg Spin', '92'], ['offspin', '↪', 'Off Spin', '88'],
        ].map(([id, icon, label, speed]) => h('button', {
          type: 'button', class: `tv-cricket-pill${id === bowlTypeKey ? ' is-active' : ''}`,
          'data-delivery': id, 'aria-label': `${label}, ${speed} kilometres per hour`,
          title: `${label} · ${speed} km/h`, onpointerdown: selectBowlType(id),
        }, [h('b', {}, [icon]), h('span', {}, [label]), h('small', {}, [`${speed}`])])),
      ]),
      h('button', {
        type: 'button',
        id: 'tv-cr-bowl-btn',
        class: 'tv-cricket-orb tv-cricket-orb--bowl',
        'aria-label': 'Bowl',
        onpointerdown: (e) => {
          e.preventDefault(); e.stopPropagation();
          setBowlPower(0.78);
          if (guestLink) { guestHeld.set('delivery', bowlTypeKey); pulseKey('a'); }
          else {
            const seat = localSeats()[0];
            if (seat != null && held[seat]) held[seat].delivery = bowlTypeKey;
            pulseKey('a');
          }
        },
        oncontextmenu: (e) => e.preventDefault(),
      }, ['⚾']),
    ]);

    const dock = h('div', { id: 'tv-cricket-dock', class: 'tv-cricket-dock' }, [hintEl, battingViewBtn, batHitBtn, bowlMini]);
    document.body.append(dock);

    // Direct Full-Screen Touch & Swipe Controls (Play straight on the 3D pitch!)
    if (!cricketCanvasTapBound) {
      cricketCanvasTapBound = true;
      let pid = null, sx = 0, sy = 0, startedAt = 0, swipedHit = false;
      canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', (e) => {
        if (!logic.cricketControls || !state || result) return;
        const me = guestLink ? guestSeat : (localSeats()[0] ?? 0);
        pid = e.pointerId;
        sx = e.clientX;
        sy = e.clientY;
        startedAt = performance.now();
        swipedHit = false;
        // Bowling: tapping/touching the pitch immediately aims the glowing 3D target ring there!
        if (me === state.bowlSeat && state.phase === 'choose') {
          const r = canvas.getBoundingClientRect();
          const nx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 3.2;
          setAxisX(-nx); // Mirrored for bowler's perspective
        }
      });
      canvas.addEventListener('pointermove', (e) => {
        if (e.pointerId !== pid || !logic.cricketControls || !state || result) return;
        const me = guestLink ? guestSeat : (localSeats()[0] ?? 0);
        const dx = e.clientX - sx, dy = e.clientY - sy;
        const dist = Math.hypot(dx, dy);
        if (me === state.bowlSeat && state.phase === 'choose') {
          // Drag horizontally on screen to slide the glowing 3D target ring on the pitch!
          const r = canvas.getBoundingClientRect();
          const nx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 3.2;
          setAxisX(-nx);
          if (dy < -35 && Math.abs(dy) > Math.abs(dx) * 0.8) {
            const elapsed = Math.max(45, performance.now() - startedAt);
            const velocity = Math.abs(dy) / elapsed;
            const releasePower = Math.max(0.3, Math.min(1, Math.abs(dy) / 165 * 0.58 + Math.min(1, velocity / 1.5) * 0.42));
            setBowlPower(releasePower);
            const hint = document.getElementById('tv-cricket-role');
            if (hint) hint.textContent = `${bowlTypeKey.toUpperCase()} · ${Math.round(releasePower * 100)}% RELEASE`;
          }
          return;
        }
        if (me === state.batSeat && state.phase === 'pitch' && !state.swung && !swipedHit && dist >= 12) {
          setAxisX(Math.max(-1, Math.min(1, dx / 70)));
          const elapsed = Math.max(40, performance.now() - startedAt);
          const velocity = dist / elapsed;
          const shotPower = Math.max(0.12, Math.min(1, dist / 125 * 0.65 + Math.min(1, velocity / 1.4) * 0.35));
          const shotType = dy < -22 ? 'loft' : 'ground';
          const hint = document.getElementById('tv-cricket-role');
          if (hint) hint.textContent = `${shotType === 'loft' ? '🏏 LOFT' : '🎯 GROUND'} · ${Math.round(shotPower * 100)}% POWER · ${Math.abs(dx) < 16 ? 'STRAIGHT' : dx < 0 ? 'LEG SIDE' : 'OFF SIDE'}`;
          if (guestLink) {
            guestHeld.set('shotPower', shotPower);
            guestHeld.set('shotType', shotType);
            guestSendInput();
          } else if (held[me]) {
            held[me].shotPower = shotPower;
            held[me].shotType = shotType;
          }
        }
      });
      const endTouch = (e) => {
        if (e.pointerId !== pid) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        const dist = Math.hypot(dx, dy);
        pid = null;
        if (!logic.cricketControls || !state || result) return;
        const me = guestLink ? guestSeat : (localSeats()[0] ?? 0);
        if (me === state.bowlSeat && state.phase === 'choose' && dy < -45 && Math.abs(dy) > Math.abs(dx) * 0.75) {
          swipedHit = true;
          const elapsed = Math.max(45, performance.now() - startedAt);
          const velocity = Math.abs(dy) / elapsed;
          const releasePower = Math.max(0.3, Math.min(1, Math.abs(dy) / 165 * 0.58 + Math.min(1, velocity / 1.5) * 0.42));
          setBowlPower(releasePower);
          if (guestLink) guestHeld.set('delivery', bowlTypeKey);
          else {
            const seat = localSeats()[0];
            if (seat != null && held[seat]) held[seat].delivery = bowlTypeKey;
          }
          const r = canvas.getBoundingClientRect();
          const nx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 3.2;
          setAxisX(-nx);
          pulseKey('a');
          return;
        }
        // Quick tap anywhere on screen while batting -> instant clean shot!
        if (me === state.batSeat && state.phase === 'pitch' && !state.swung && dist >= 24) {
          swipedHit = true;
          const elapsed = Math.max(40, performance.now() - startedAt);
          const velocity = dist / elapsed;
          const shotPower = Math.max(0.12, Math.min(1, dist / 125 * 0.65 + Math.min(1, velocity / 1.4) * 0.35));
          const shotType = dy < -22 ? 'loft' : 'ground';
          if (guestLink) {
            guestHeld.set('shotPower', shotPower);
            guestHeld.set('shotType', shotType);
          } else if (held[me]) {
            held[me].shotPower = shotPower;
            held[me].shotType = shotType;
          }
          setAxisX(Math.max(-1, Math.min(1, dx / 70)));
          pulseKey(shotType === 'loft' ? 'a' : 'u');
        } else if (me === state.batSeat && state.phase === 'pitch' && !state.swung && !swipedHit && dist < 24) {
          const r = canvas.getBoundingClientRect();
          const nx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2.4;
          setAxisX(nx);
          pulseKey('a');
        }
      };
      canvas.addEventListener('pointerup', endTouch);
      canvas.addEventListener('pointercancel', endTouch);
    }
  }

  function playPanel() {
    document.body.classList.remove('tv-overlay-card');
    const seatsHere = localSeats();
    const twoHere = seatsHere.length > 1;
    show(topBar(game), h('section', { class: 'panel panel--tight tvpanel' }, [
      hint(),
      h('div', { class: `pads${twoHere ? ' pads--two' : ''}` }, seatsHere.length
        ? seatsHere.map(seat => padFor(seat, twoHere ? players[seat].name : ''))
        : [h('p', { class: 'lead' }, ['The computer players are at it. Sit back and watch.'])]),
      bigToggle(),
      players.length > 1 || room ? trollRow() : null,
    ]));

    mountTvVsStrip();
    mountBoostBtn();
    mountCricketDock();

    // In-game Gifts & Chat removed on ChitPlay Website
    story?.tvPanel(panelNow());
  }

  let tvLevel = ['easy', 'normal', 'hard'].includes(ctx.level) ? ctx.level : 'normal';
  const tvStyle = ctx.style || new URLSearchParams(location.search).get('style') || undefined;
  /* ─── Ludo-style live studio preview behind online / room lobbies ─── */
  let lobbyPreviewRaf = 0;
  let lobbyHas3d = false;
  function stopLobbyPreview() {
    if (lobbyPreviewRaf) {
      cancelAnimationFrame(lobbyPreviewRaf);
      lobbyPreviewRaf = 0;
    }
  }
  function startLobbyPreview() {
    if (state) return;
    stopLobbyPreview();
    let previewState = null;
    try {
      previewState = logic.init({ n: Math.max(game.min || 1, 2), seed: 42, level: tvLevel, style: tvStyle });
    } catch { previewState = null; }
    lobbyHas3d = !!(view && r3 && !is2d() && previewState);

    const drawStudioBg = () => {
      g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      const bgGrad = g.createRadialGradient(WW * 0.5, HH * 0.38, 12, WW * 0.5, HH * 0.45, Math.max(WW, HH) * 0.8);
      bgGrad.addColorStop(0, '#3e2b6b');
      bgGrad.addColorStop(0.52, '#241744');
      bgGrad.addColorStop(1, '#110b22');
      g.fillStyle = bgGrad;
      g.fillRect(0, 0, WW, HH);
      if (game.accent) {
        g.save();
        g.globalAlpha = 0.24;
        const glow = g.createRadialGradient(WW * 0.5, HH * 0.36, 10, WW * 0.5, HH * 0.36, WW * 0.65);
        glow.addColorStop(0, game.accent);
        glow.addColorStop(1, 'transparent');
        g.fillStyle = glow;
        g.fillRect(0, 0, WW, HH);
        g.restore();
      }
    };

    const drawVignette = () => {
      g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      const topFade = g.createLinearGradient(0, 0, 0, HH * 0.24);
      topFade.addColorStop(0, 'rgba(15, 10, 32, 0.72)');
      topFade.addColorStop(1, 'rgba(15, 10, 32, 0)');
      g.fillStyle = topFade;
      g.fillRect(0, 0, WW, HH * 0.24);
      const botFade = g.createLinearGradient(0, HH * 0.56, 0, HH);
      botFade.addColorStop(0, 'rgba(13, 9, 28, 0)');
      botFade.addColorStop(0.65, 'rgba(13, 9, 28, 0.68)');
      botFade.addColorStop(1, 'rgba(11, 7, 24, 0.94)');
      g.fillStyle = botFade;
      g.fillRect(0, HH * 0.56, WW, HH * 0.44);
    };

    if (!lobbyHas3d) {
      drawStudioBg();
      story?.tvRefresh?.();
      window.__hideChitPlaySplash?.();
      return;
    }

    let prevT = performance.now();
    let splashHidden = false;
    const tickPreview = (now) => {
      if (state) { stopLobbyPreview(); return; }
      const dt = Math.min(0.05, Math.max(0.008, (now - prevT) / 1000));
      prevT = now;
      try {
        view.update(previewState, dt, 0, 0);
        r3.render(view.scene, view.camera);
        g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
        g.drawImage(r3.domElement, 0, 0, WW, HH);
        drawVignette();
        story?.tvRefresh?.();
        if (!splashHidden) { splashHidden = true; window.__hideChitPlaySplash?.(); }
        lobbyPreviewRaf = requestAnimationFrame(tickPreview);
      } catch {
        lobbyHas3d = false;
        stopLobbyPreview();
        drawStudioBg();
        window.__hideChitPlaySplash?.();
      }
    };
    tickPreview(prevT);
  }
  function lobbyHero(modeLabel = 'Online Match') {
    if (!APP) return null;
    if (lobbyHas3d) {
      return h('div', { class: 'tv-lobby-hero tv-lobby-hero--compact' }, [
        h('span', { class: 'tv-lobby-hero__ico', 'aria-hidden': 'true' }, [game.icon || '🎮']),
        h('div', { class: 'tv-lobby-hero__meta' }, [
          h('strong', {}, [game.name]),
          h('small', {}, [`${game.kind || 'Arcade'} · ${modeLabel}`]),
        ]),
      ]);
    }
    return h('div', { class: 'tv-lobby-hero tv-lobby-hero--stage' }, [
      h('div', { class: 'tv-lobby-hero__emblem', 'aria-hidden': 'true' }, [game.icon || '🎮']),
      h('strong', { class: 'tv-lobby-hero__title' }, [game.name]),
      h('span', { class: 'tv-lobby-hero__pill' }, [`${game.kind || 'Arcade'} · ${modeLabel}`]),
      game.blurb ? h('p', { class: 'tv-lobby-hero__blurb' }, [game.blurb]) : null,
    ]);
  }
  /* ─── the game ─── */
  function start(resumeState = null) {
    stopLobbyPreview();
    clearTimeout(aiTvRematchTimer);
    sideAd();   // on a computer, the ad waits above the controls while playing (src/arcade/ads.js)
    music(true);
    state = resumeState || logic.init({ n: players.length, seed: (Math.random() * 2 ** 31) | 0, level: tvLevel, style: tvStyle });
    result = null;
    tick = 0;
    if (!resumeState) { revives = 0; unfreezeAdUsed = false; unfreezeInFlight = false; }
    toldBest = false; toldNear = false; medalsTold = 0; bestAtStart = bestOf(game.slug); liveShown = 0; ctx.refreshBest?.();
    holdPopups(true);
    // alone in the app, a game you steer or swipe waits for your first touch too (it never runs off
    // into a wall while you are still getting ready)
    // every game, in the app: whatever the controls, the first touch on the game starts it
    const appWaits = APP && !logic.noWait;
    // (also against the computer: one of you here, the rest bots, so round one isn't lost while the page opens)
    const meAlone = players.filter(p => p.kind === 'me').length === 1 && players.every(p => p.kind === 'me' || (APP && p.kind === 'bot'));
    waitingFirst = !resumeState && !logic.noWait && (!!logic.tapToPlay || appWaits) && meAlone;
    countdown = logic.noWait ? 0 : (waitingFirst ? 1 : 150);
    sit();
    if (!resumeState) controlHint();
    players.forEach((_, i) => seatAct(i, 'hold'));
    room?.broadcast({ t: 'tv', game: game.slug, players: players.map(({ name, look }) => ({ name, look })) });
    room?.guests.forEach((guest) => {
      const seat = players.findIndex(p => p.token === guest.token);
      room.send(guest.id, { t: 'seat', seat });
    });
    shareState(countdown);
    playPanel();
    cancelAnimationFrame(loop);
    last = performance.now();
    acc = 0;
    loop = requestAnimationFrame(frame);
    requestAnimationFrame(() => requestAnimationFrame(() => window.__hideChitPlaySplash?.()));
  }
  let last = 0, acc = 0, paused = false;
  // the pause menu: alone the game stops where it is; with people on other phones it can't, so it goes on
  window.__tvOnline = false;
  addEventListener('chitplay:pause', (e) => { if (!room && !guestLink) paused = !!e.detail?.on; });
  let wasPausedPainted = false;
  function frame(now) {
    loop = requestAnimationFrame(frame);
    if (document.visibilityState !== 'visible') { last = now; return; }
    window.__tvOnline = !!(room || guestLink);
    if (paused) {
      last = now;
      if (!wasPausedPainted) { wasPausedPainted = true; paint(); }
      return;
    }
    wasPausedPainted = false;
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    readPads();
    while (acc >= TICK && !result) {
      acc -= TICK;
      if (countdown > 0) {
        if (!waitingFirst) countdown -= 1;
        if (room && countdown % 12 === 0) shareState(countdown);
        continue;
      }
      const inputs = players.map((p, i) => {
        if (p.kind === 'bot' || (p.kind === 'guest' && !guestLive(p))) return logic.bot(state, i);
        if (p.kind !== 'guest') {
          const own = inputOf(i);
          if (own.tapAns) return { ...own, ...own.tapAns };
          return reflex ? { ...own, ...(keypad ? keypadFields(i) : reflexStamp(i, own)) } : own;
        }
        const input = guestInputs.get(p.token) || {};
        if (input.swipe || input.drag) guestInputs.set(p.token, { ...input, swipe: null, drag: null });
        return input;
      });
      logic.step(state, inputs);
      tick += 1;
      if (state.ev.length) {
        const ev = state.ev.splice(0);
        react(ev);
        room?.broadcast({ t: 'ev', ev });
      }
      if (room && tick % SEND_EVERY === 0) shareState();
      milestones();
      if (!room && !guestLink && tick % 120 === 0) saveGame(game.slug, { tv: true, players: players.map(({ name, kind, look }) => ({ name, kind, look })), state, revives });
      const over = logic.over(state);
      if (over) {
        result = over;
        if (canRevive()) { offerRevive(); break; }
        shareState();
        room?.broadcast({ t: 'over', result });
        finish();
      }
    }
    paint();
  }
  /*
   * Shadows for any 3D view: its sun casts them, solid things cast them and the ground takes them.
   * Looked over now and then, because things keep arriving (traffic, coins, rocks).
   */
  let shadeTick = 0;
  function shadeScene(scene) {
    scene.traverse((o) => {
      if (o.userData.shaded) return;
      o.userData.shaded = true;
      if (o.isDirectionalLight) {
        o.castShadow = true;
        o.shadow.mapSize.set(1024, 1024);
        Object.assign(o.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 40 });
        o.shadow.camera.updateProjectionMatrix();
        o.shadow.bias = -0.0006; o.shadow.normalBias = 0.02;
      } else if (o.isMesh) {
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        const lit = !!m && !m.isMeshBasicMaterial;
        o.receiveShadow = lit;
        o.castShadow = lit && !m.transparent && o.geometry?.type !== 'PlaneGeometry' && o.geometry?.type !== 'CircleGeometry';
        // a material already drawn once has to be rebuilt to start taking shadows
        if (lit) (Array.isArray(o.material) ? o.material : [o.material]).forEach((mm) => { mm.needsUpdate = true; });
      }
    });
  }
  const namesNow = () => players.map(p => p.name);
  let lastPaint = performance.now();
  function paint(forcedDt = null) {
    if (!state) return;
    const now = performance.now();
    const dt = forcedDt != null ? forcedDt : (paused ? 0 : Math.min(0.1, (now - lastPaint) / 1000));   // paused: holds still unless live cosmetic preview repaints
    lastPaint = now;
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    if (OX) { g.fillStyle = '#05060a'; g.fillRect(0, 0, WW, HH); }
    let flat = true;
    // a game that aims: where this flick would go, while the finger is still down
    let aimed = null;
    if (liveAim && logic.aimPreview && !countdown && !result) { try { aimed = logic.aimPreview(state, liveAim.seat, liveAim); } catch { aimed = null; } }
    if (view && r3 && !is2d()) {
      try {
        // the camera follows this phone's own player: on a friend's phone that is their seat, not the host's
        const mine = guestLink ? guestSeat : players.findIndex(p => p.kind === 'me');
        view.update(state, dt, Math.min(1, acc / TICK), mine >= 0 ? mine : 0);
        view.setAim?.(aimed);
        if (r3.shadowMap.enabled && (shadeTick++ % 30 === 0)) shadeScene(view.scene);
        r3.render(view.scene, view.camera);
        g.drawImage(r3.domElement, 0, 0, WW, HH);
        g.setTransform(SCALE, 0, 0, SCALE, SCALE * OX, 0);   // the game's own drawing: in the middle
        (logic.hud || (() => {})).call(logic, g, state, namesNow(), guestLink ? [guestSeat] : localSeats());
        flat = false;
      } catch (e) { console.warn('[tv] 3D frame failed, using the flat picture', e); view = null; }
    }
    // the seats played on this screen, for games with private things to show (a Bingo card)
    if (flat) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, WW * SCALE, HH * SCALE);
      g.setTransform(SCALE, 0, 0, SCALE, SCALE * OX, SCALE * OY);
      logic.draw(g, state, namesNow(), guestLink ? [guestSeat] : localSeats());
      if (aimed) logic.drawAim?.(g, aimed);
    }
    if (aimed) aimBar(aimed);
    reflexSeen();
    // Update live scores in unified You vs Opponent header strip
    if (APP && state) {
      document.querySelectorAll('.tv-vs-strip [data-tv-seat]').forEach(el => {
        const s = Number(el.dataset.tvSeat);
        let label = null;
        if (game.slug === 'pen-fight') {
          label = `Wins: ${state.wins?.[s] || 0}/3`;
        } else if (game.slug === 'super-over' && state.runs) {
          label = `${state.runs[s] ?? 0}/${state.wickets?.[s] ?? 0}`;
        } else if (logic.score) {
          label = `Score: ${logic.score(state, s)}`;
        } else if (game.slug === 'ghost-hostel' && state.players?.[s]) {
          label = `💰 ${state.players[s].coins ?? 0}`;
        } else if (game.slug === 'bingo' && state.players?.[s]) {
          const ln = state.players[s].lines || 0;
          label = ln ? `BINGO: ${'BINGO'.slice(0, Math.min(5, ln))}` : 'Lines: 0/5';
        } else {
          const sc = Array.isArray(state.scores) ? state.scores[s]
            : Array.isArray(state.points) ? state.points[s]
            : liveScore(s);
          if (sc != null) label = `Score: ${sc}`;
        }
        const span = el.querySelector('.tv-vs-score');
        if (span && label != null) span.textContent = label;
      });
      // Freeze Tag (Solo only): 100% AdMob-safe opt-in Rewarded Ad -> pauses game, grants Unfreeze + 3s shield ONLY after ad finishes
      if (game.slug === 'baraf-pani' && !result && !room && !guestLink) {
        const meSeat = Math.max(0, players.findIndex(p => p.kind === 'me'));
        const meP = state.players?.[meSeat];
        let uBtn = document.getElementById('tv-unfreeze-btn');
        if (meP?.frozen && !unfreezeAdUsed && navigator.onLine && APP) {
          if (!uBtn) {
            uBtn = h('button', {
              id: 'tv-unfreeze-btn',
              type: 'button',
              style: 'position:fixed; left:50%; bottom:calc(max(18px, env(safe-area-inset-bottom)) + 74px); transform:translateX(-50%); z-index:48; padding:11px 20px; border-radius:999px; border:1.5px solid rgba(125,224,255,0.75); background:linear-gradient(135deg,#0284c7,#1e3a8a); color:#fff; font:800 13.5px system-ui,sans-serif; box-shadow:0 8px 26px rgba(2,132,199,0.55); cursor:pointer; white-space:nowrap;',
              onclick: async () => {
                if (unfreezeInFlight || !state?.players?.[meSeat] || unfreezeAdUsed || result) return;
                unfreezeInFlight = true;
                uBtn.disabled = true;
                uBtn.textContent = '⏳ Loading Ad…';
                paused = true;
                music(false);
                let earned = false;
                try {
                  const na = await import('../app/native-ads.js?v=20261124-0100');
                  earned = na.rewardOn?.() ? await na.appReward({ pause: () => music(false), resume: () => {} }) : false;
                } catch {}
                if (earned && state?.players?.[meSeat] && !result) {
                  state.players[meSeat].frozen = false;
                  state.tagCooldown = 180;
                  state.ev?.push({ k: 'thaw', seat: meSeat, victim: meSeat });
                  unfreezeAdUsed = true;
                  uBtn?.remove();
                  showInGameMessageNotification('System', '❄️ Unfrozen! 3s Ice Shield active — run!', true);
                } else if (uBtn && document.body.contains(uBtn)) {
                  uBtn.disabled = false;
                  uBtn.textContent = '🎬 Watch Ad to Unfreeze ❄️';
                  showInGameMessageNotification('System', 'Watch the full ad to unfreeze!', true);
                }
                paused = false;
                last = performance.now();
                if (!result) music(true);
                unfreezeInFlight = false;
              }
            }, ['🎬 Watch Ad to Unfreeze ❄️']);
            document.body.append(uBtn);
          }
        } else if (uBtn && !unfreezeInFlight && (!meP?.frozen || unfreezeAdUsed)) {
          uBtn.remove();
        }
      }
    }
    // Live Minimalist Cricket Controls sync (Clean Swipe-on-Screen + 1 Icon Orb!)
    if (logic.cricketControls && state) {
      const dock = document.getElementById('tv-cricket-dock');
      if (dock) {
        if (result || state.done) {
          dock.hidden = true;
        } else {
          dock.hidden = false;
          const meSeat = guestLink ? guestSeat : (localSeats()[0] ?? 0);
          const amBat = meSeat === state.batSeat;
          const amBowl = meSeat === state.bowlSeat;
          const roleEl = document.getElementById('tv-cricket-role');
          const batBtn = document.getElementById('tv-cr-bat-btn');
          const bowlMini = document.getElementById('tv-cr-bowl');
          if (batBtn) batBtn.hidden = !amBat;
          if (bowlMini) bowlMini.hidden = !amBowl;
          const inSweet = amBat && state.phase === 'pitch' && !state.swung && Math.abs((state.ballP || 0) - 0.84) <= 0.13;
          const bowlFlight = amBowl && state.phase !== 'choose';
          dock.classList.toggle('is-bowl', amBowl);
          dock.classList.toggle('is-sweet', inSweet);
          dock.classList.toggle('is-bowl-flight', bowlFlight);
          if (roleEl) {
            if (state.phase === 'break') roleEl.textContent = '🔄 Swap Sides';
            else if (amBat) roleEl.textContent = inSweet ? '⚡ HIT NOW!' : 'Swipe to Hit';
            else roleEl.textContent = state.phase === 'choose' ? 'Drag Aim · Swipe Up' : '';
            roleEl.hidden = !roleEl.textContent;
          }
        }
      }
    }
    // Live Nitro Boost button gauge sync (Road Dash)
    if (logic.boostBtn && state?.carts) {
      const wrapEl = document.getElementById('tv-boost-wrap');
      const bEl = document.getElementById('tv-boost-btn');
      if (wrapEl && bEl) {
        const meSeat = guestLink ? guestSeat : Math.max(0, players.findIndex(p => p.kind === 'me'));
        const mc = state.carts[meSeat] || state.carts[0];
        if (!mc || !mc.alive || result) {
          wrapEl.hidden = true;
        } else {
          wrapEl.hidden = false;
          const pct = Math.max(0, Math.min(100, Math.round(mc.nitro ?? 100)));
          const fill = bEl.querySelector('.tv-boost-btn__fill');
          const txt = bEl.querySelector('.tv-boost-btn__txt');
          if (fill) fill.style.width = `${pct}%`;
          bEl.classList.toggle('is-boosting', !!mc.boost);
          bEl.classList.toggle('is-ready', !mc.boost && pct >= 25);
          bEl.classList.toggle('is-low', !mc.boost && pct < 25);
          if (txt) txt.textContent = mc.boost ? '⚡ TURBO!' : (pct >= 25 ? '🔥 BOOST' : `⏳ ${pct}%`);
        }
      }
    }
    // our name, small, in the corner of every TV game: a recording or a copy still says where it's from
    // (not in the Android app: it is the app itself, and the corner is part of the play area there)
    if (!APP) {
      g.save();
      g.globalAlpha = 0.5; g.font = '700 11px system-ui, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'bottom';
      g.fillStyle = '#000'; g.fillText('ChitPlay', W - 7, H - 5);
      g.fillStyle = '#fff'; g.fillText('ChitPlay', W - 8, H - 6);
      g.restore();
    }
    const midY = (WIDE && isPortrait) ? HH / 2 : H / 2;
    if (waitingFirst && APP) {
      // the app: a tap game says tap, the others touch; then how to play, without keyboard talk
      // one solid panel holding both lines, so nothing of the game shows through or sits under them
      g.fillStyle = 'rgba(12, 9, 24, .92)';
      g.fillRect(-OX, midY - 92, WW, 176);   // tall enough to hide what the game shows before it starts (a number to remember)
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 44px system-ui, sans-serif';
      g.fillText(logic.swipe ? 'Swipe to start' : oneButton ? 'Tap to start' : 'Touch to start', W / 2, midY - 22);
      const how = String(logic.hint || '').replace(/[,;]?\s*(or\s+)?(use\s+)?(the\s+)?(arrow keys|keyboard|space ?bar|keys)\b.*$/i, '').trim();
      if (how) {
        g.save(); g.fillStyle = '#ffd27a'; g.textAlign = 'center';
        // a long hint gets smaller type, so it always fits the picture
        let size = 18;
        do { g.font = `700 ${size}px system-ui, sans-serif`; size -= 1; } while (size > 10 && g.measureText(`👆 ${how}`).width > W - 40);
        g.fillText(`👆 ${how}`, W / 2, midY + 36); g.restore();
      }
    }
    else if (waitingFirst) banner(oneButton ? 'Tap to fly!' : 'Press to start');
    else if (countdown > 0) banner(String(Math.ceil(countdown / 50)));
    story?.tvRefresh();
  }
  /** How hard, as a bar at the bottom of the picture, and what the line says will happen. */
  function aimBar(a) {
    const w = 220, x = (W - w) / 2, y = (WIDE && isPortrait) ? HH - 45 : H - 30;
    g.save();
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x - 6, y - 20, w + 12, 30);
    const grad = g.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#3ddc84'); grad.addColorStop(0.6, '#ffd23f'); grad.addColorStop(1, '#ff4d4d');
    g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(x, y, w, 7);
    g.fillStyle = grad; g.fillRect(x, y, w * a.power, 7);
    g.font = '800 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = a.end === 'off' ? '#ff8a8a' : a.end === 'hit' ? '#ffe28a' : '#fff';
    g.fillText(`POWER ${Math.round(a.power * 100)}%${a.end === 'off' ? ' · TOO HARD: YOUR PEN FALLS' : a.end === 'hit' ? ' · HIT!' : ''}`, W / 2, y - 6);
    g.restore();
  }
  function banner(text) {
    const midY = (WIDE && isPortrait) ? HH / 2 : H / 2;
    g.fillStyle = 'rgba(0, 0, 0, .45)';
    g.fillRect(-OX, midY - 44, WW, 88);
    g.fillStyle = '#fff';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 46px system-ui, sans-serif';
    g.fillText(text, W / 2, midY + 2);
  }

  /* ─── while playing: a new best or a medal shows up, but nothing stops ─── */
  const liveScore = (seat) => (state?.chits || state?.planes || state?.carts || state?.cars || state?.snakes || state?.birds || state?.players)?.[seat]?.score;
  let bestAtStart = 0, toldBest = false, toldNear = false, medalsTold = 0, revives = 0, liveShown = 0, unfreezeAdUsed = false, unfreezeInFlight = false;
  function milestones() {
    const seat = localSeats()[0];
    if (seat == null || localSeats().length > 1) return;
    const sc = liveScore(seat);
    if (!Number.isFinite(sc)) return;
    // the score, live, in the chip at the top beside the best (table.js liveScore)
    ctx.liveScore?.(sc);
    // close to your best: a nudge, once a game
    if (!toldNear && !toldBest && bestAtStart >= 20 && sc >= bestAtStart * 0.9 && sc <= bestAtStart) { toldNear = true; popup('🎯', 'Almost there!', `${bestAtStart - sc + 1} more to beat your best of ${bestAtStart}`); }
    if (!toldBest && bestAtStart > 0 && sc > bestAtStart) { toldBest = true; popup('🏅', 'New best score!', `You passed ${bestAtStart}. Keep going!`); }
    // past your best: the chip at the top keeps count
    if (bestAtStart > 0 && sc > bestAtStart && sc !== liveShown) { liveShown = sc; ctx.liveBest?.(sc); }
    const medals = game.medals || [];
    const got = medals.filter(m => sc >= m).length;
    if (got > medalsTold) { medalsTold = got; popup(['🥉', '🥈', '🥇', '💎'][got - 1], `${['Bronze', 'Silver', 'Gold', 'Diamond'][got - 1]} medal!`, `${sc} points in ${game.name}`); }
  }
  /* ─── out, but not done: coins buy another go ─── */
  const reviveCost = () => 50 * 2 ** revives;
  const canRevive = () => !!logic.revive && !room && !guestLink && localSeats().length === 1 && players.filter(p => p.kind === 'me').length === 1 && revives < 1;
  function offerRevive() {
    document.body.classList.add('tv-overlay-card');
    const seat = localSeats()[0];
    const cost = reviveCost();
    let left = 9, timer = 0;
    const end = () => { clearInterval(timer); room?.broadcast({ t: 'over', result }); finish(); };
    const carryOn = () => {
      clearInterval(timer);
      revives += 1;
      logic.revive(state, seat);
      result = null;
      countdown = 90;
      paused = false;
      acc = 0;
      last = performance.now();
      document.body.classList.remove('tv-overlay-card');
      audio('confirm');
      playPanel();
      story?.tvPanel?.(panelNow());
    };
    const statusLine = h('small', { style: 'display:block; min-height:16px; color:#fde047; font:700 12px system-ui; margin-top:4px;' });
    const go = () => {
      if (profile.coins < cost || !profile.spend(cost)) {
        statusLine.textContent = `Need ${Math.max(0, cost - profile.coins)} more coins — watch the free ad above!`;
        return;
      }
      carryOn();
    };
    // the Android app: a short ad the player chooses to watch, in place of the coins (src/app/native-ads.js)
    const watch = async (e) => {
      clearInterval(timer);
      const b = e?.currentTarget;
      if (b) { b.disabled = true; b.textContent = 'Loading video ad…'; }
      let earned = false;
      try {
        const ads = await import('../app/native-ads.js?v=20261124-0100');
        earned = ads.rewardOn() ? await ads.appReward({ pause: () => music(false), resume: () => {} }) : false;
      } catch { earned = false; }
      if (earned) {
        carryOn();
      } else {
        statusLine.textContent = 'Watch the full ad to carry on, or use coins below.';
        if (b) { b.disabled = false; b.textContent = '📺 Watch a short ad to carry on, free'; }
        timer = setInterval(() => { left -= 1; count.textContent = String(left); if (left <= 0) end(); }, 1000);
      }
    };
    const appAds = !!window.Capacitor?.isNativePlatform?.();
    const count = h('small', { class: 'revive__count' }, [`${left}`]);
    show(topBar(game), h('section', { class: 'panel tvpanel revive' }, [
      h('h1', {}, ['😵 You crashed!']),
      h('p', { class: 'lead' }, [`Score ${liveScore(seat) ?? 0}. Carry on from here?`]),
      appAds ? btn('📺 Watch a short ad to carry on, free', watch, 'primary') : null,
      btn(`💖 One-time continue for ${cost} coins (you have ${profile.coins})`, go, appAds ? '' : 'primary'),
      statusLine,
      btn('No thanks, see my score', end),
      count,
    ]));
    story?.tvPanel(panelNow());
    timer = setInterval(() => { left -= 1; count.textContent = String(left); if (left <= 0) end(); }, 1000);
  }

  /* ─── the end of a game ─── */
  let againAt = 0;
  function rematchKey() { if (!guestLink && Date.now() > againAt) rematch(); }
  let rematching = false;   // one Play again at a time, even while an ad break is showing
  let aiTvRematchTimer = 0;
  const myRematchAcct = () => {
    let a = null;
    try { a = JSON.parse(localStorage.getItem('chitplay.account.v1') || 'null'); } catch {}
    let ph = '';
    try { ph = localStorage.getItem('chitplay.photo') || ''; } catch {}
    return {
      name: myName(),
      cpid: a?.id || '',
      uid: a?.uid || '',
      photo: ph,
      gender: a?.gender || profile.gender || 'm',
      country: a?.country || 'IN',
    };
  };
  async function rematch() {
    clearTimeout(aiTvRematchTimer);
    if (rematching) return;
    if (guestLink) {
      rematching = true;
      guestLink.send?.({ t: 'offerRematch', fromName: myName(), game: game.name, fromAcct: myRematchAcct() });
      const btnEl = document.querySelector('.tvpanel .btn.primary');
      if (btnEl) { btnEl.disabled = true; btnEl.textContent = '⏳ Waiting for host to accept…'; }
      setTimeout(() => { rematching = false; }, 12000);
      return;
    }
    if (room && room.guests.size > 0) {
      rematching = true;
      room.broadcast({ t: 'offerRematch', fromName: myName(), game: game.name, fromAcct: myRematchAcct() });
      const btnEl = document.querySelector('.tvpanel .btn.primary');
      if (btnEl) { btnEl.disabled = true; btnEl.textContent = '⏳ Waiting for opponent to accept…'; }
      setTimeout(() => { rematching = false; }, 12000);
      return;
    }
    rematching = true;
    players = players.map(p => (p.kind === 'guest' && !guestLive(p) ? { ...p, kind: 'bot' } : p));
    // between games only, and only alone: friends on other phones are never kept waiting for an ad
    try { if (!room && !guestLink) await adBreak(`${game.slug}-again`); } finally { rematching = false; }
    start();
  }
  async function finish() {
    holdPopups(false);
    clearSaved(game.slug);
    againAt = Date.now() + 700;
    cancelAnimationFrame(loop);
    loop = requestAnimationFrame(frameIdle);
    document.body.classList.add('tv-overlay-card');
    document.getElementById('tv-unfreeze-btn')?.remove();
    document.getElementById('tv-boost-wrap')?.remove();
    document.getElementById('tv-boost-btn')?.remove();
    document.getElementById('tv-cricket-dock')?.remove();
    endSound(result, localSeats());
    (result.winners || []).forEach(w => seatAct(w, 'cheer', '🏆'));
    if ((result.winners || []).length) story?.effect('confetti');
    const seat = localSeats()[0];
    const counted = seat != null && localSeats().length === 1;
    resultPanel(seat, counted, result);
  }
  let lastIdleAt = 0;
  function frameIdle(now = 0) {
    loop = requestAnimationFrame(frameIdle);
    if (document.visibilityState !== 'visible') return;
    // Active online/Friends guest renders at full 60fps; only throttle to ~10fps when truly idle/finished!
    if (!(guestLink && !result) && now - lastIdleAt < 100) return;
    lastIdleAt = now;
    readPads();
    paint();
  }
  function resultPanel(seat, counted, r) {
    document.body.classList.add('tv-overlay-card');
    const names = namesNow();
    const myScore = seat != null ? r.scores[seat] : 0;
    const won = seat != null && (r.winners || []).includes(seat);
    const info = counted || guestLink ? gameFinished({ slug: game.slug, won, score: myScore, endless: !!r.endless, mode: room || guestLink ? 'nearby' : 'local' }) : null;
    if (info?.coins) pulseTvCpBadge(info.coins); else syncTvCpBadge(profile.coins);
    ctx.refreshBest?.();
    const medals = game.medals || [];
    const medalNames = ['🥉', '🥈', '🥇', '💎'];
    const got = medals.filter(m => myScore >= m).length;
    const nextMedal = medals[got];
    const lost = seat != null && !won && (r.winners || []).length > 0;
    const title = r.endless && players.length === 1
      ? (info?.newBest ? `🎉 New best: ${myScore}!` : `Game over · ${myScore}`)
      : !(r.winners || []).length ? say.draw : r.winners.length > 1 ? 'A tie at the top!' : won ? `🏆 ${say.youWin}` : seat == null ? `🏆 ${names[r.winners[0]]} wins!` : `😵 You lost! ${names[r.winners[0]]} wins`;   // just watching: nobody here lost
    const rp = rankProgress();
    const offer = !reminderSettings().asked && reminderSupported() && info;
    const oppPlayer = null;
    const oppSocialCard = null;
    show(topBar(game), h('section', { class: `panel tvpanel${players.length > 1 ? ' tvpanel--has-hud' : ''}` }, [
      h('h1', {}, [title]),
      r.stars ? h('p', { class: 'tvstars', 'aria-label': `${r.stars.got} of ${r.stars.of} stars` }, [h('span', {}, ['★'.repeat(r.stars.got)]), h('span', { class: 'tvstars__off' }, ['★'.repeat(Math.max(0, r.stars.of - r.stars.got))]), h('small', {}, [`Level ${r.stars.level} · ${r.stars.name}${r.stars.got < r.stars.of ? ` · reach level ${r.stars.got + 2} for the next star` : ''}`])]) : null,
      r.endless && players.length === 1 ? h('p', { class: 'lead' }, [`${got ? `${medalNames[got - 1]} ` : ''}Best: ${info?.best ?? bestOf(game.slug)}${nextMedal ? ` · ${nextMedal - myScore} more for ${medalNames[got]}` : ''}`])
        : h('ol', { class: 'board' }, names.map((n, i) => [n, r.scores[i], i]).sort((a, b) => Number((r.winners || []).includes(b[2])) - Number((r.winners || []).includes(a[2])) || b[1] - a[1]).map(([n, v, i], k, all) => { const win = (r.winners || []).includes(i); const place = win ? 0 : all.filter(o => (r.winners || []).includes(o[2]) || o[1] > v).length; return h('li', { class: win ? 'first' : '' }, [h('span', {}, [`${['🥇', '🥈', '🥉'][place] || place + 1} ${n}`]), h('strong', {}, [String(v)])]); })),   // equal scores share a place
      h('div', { class: 'rankline' }, [
        h('span', {}, [`${rp.icon} ${rp.title}`]),
        h('div', { class: 'rankbar' }, [h('i', { style: `width:${Math.round(rp.share * 100)}%` })]),
        info?.coins ? h('small', {}, [`+${info.gained} rank points · +${info.coins} coins`]) : null,
      ]),
      oppSocialCard,
      (game.skill && !room && !guestLink && (players.length === 1 || players.some(p => p.kind === 'bot')))
        ? h('div', { style: 'display:flex; gap:6px; justify-content:center; margin:8px 0 4px;' }, [['easy', '🟢 Easy'], ['normal', '🟡 Normal'], ['hard', '🔴 Hard']].map(([id, lbl]) => h('button', {
            type: 'button',
            class: 'btn',
            style: `flex:1; min-height:36px; padding:6px 8px; font-size:12.5px; border-radius:12px; ${tvLevel === id ? 'border-color:#ffd27a; background:rgba(255,210,122,.22); color:#fff; font-weight:900;' : 'opacity:.76;'}`,
            onclick: () => {
              tvLevel = id;
              try { localStorage.setItem('chitplay.level', id); } catch {}
              rematch();
            }
          }, [lbl])))
        : null,
      (room && room.guests.size > 0) || guestLink
        ? btn('🔁 Offer Rematch', () => rematch(), 'primary')
        : btn(lost || r.endless ? '🔁 Try again' : `🔁 ${say.playAgain}`, () => rematch(), 'primary'),
      window.Capacitor?.isNativePlatform?.() ? btn('🎬 Watch Ad · +150 🪙', async (e) => {
        const b = e.currentTarget;
        b.disabled = true;
        b.textContent = 'Loading video ad…';
        try {
          const ads = await import('../app/native-ads.js?v=20261124-0100');
          const earned = ads.rewardOn() ? await ads.appReward({ pause: () => music(false), resume: () => music(true) }) : false;
          if (earned) {
            profile.addCoins(150, { reason: 'Rewarded Ad Bonus' });
            pulseTvCpBadge(150);
            b.textContent = '✓ +150 Bonus Coins Added!';
          } else {
            b.textContent = '🎬 Watch Ad · +150 Bonus Coins 🪙';
            b.disabled = false;
          }
        } catch {
          b.textContent = '🎬 Watch Ad · +150 Bonus Coins 🪙';
          b.disabled = false;
        }
      }) : null,
      btn(won || info?.newBest ? '📤 Share my win' : '📤 Share my score', async () => {
        const pic = resultImage({ picture: canvas, game, headline: won ? 'I won!' : r.endless ? `I scored ${myScore}!` : 'Rematch?', sub: r.endless ? 'Can you beat me?' : names.join(' vs ') });
        await shareResult({ canvas: pic, text: r.endless ? `I scored ${myScore} in ${game.name} on ChitPlay. Can you beat it? Free, no download:` : won ? `I just won ${game.name} on ChitPlay 🏆 Think you can beat me? Free, no download:` : `Let's play ${game.name} together on ChitPlay! Free, no download:`, slug: game.slug });
      }),
      suggestionRow(game.slug, '../', lost || r.endless ? 'Or try another game' : 'Try these next'),
      offer ? btn('🔔 Remind me to play every day', async (e) => {
        const b = e.currentTarget;
        const on = await setReminder(true, LANG);
        b.textContent = on ? '🔔 Daily reminder is on' : 'Reminder not turned on';
        b.disabled = true;
        if (on) popup('🔔', 'Daily reminder is on', 'Change the time in your profile');
      }) : null,
      h('a', { class: 'btn', href: '../', onclick: async (e) => {
        e.preventDefault();
        ctx.leaveAll?.();
        try { await adBreak(`${game.slug}-exit`, { pause: () => music(false), resume: () => {} }); } catch {}
        location.href = '../';
      } }, [say.allGames]),
      hotPrompt(game.slug, game.name),
      // the only ad in a game: below every button, once the match is over (src/arcade/ads.js)
      resultAd(),
    ]));
    story?.tvPanel(panelNow());
  }

  /* ─── friends on their own phones ─── */
  const guestInputs = new Map();
  const guestLive = (p) => (room ? [...room.guests.values()].some(g2 => g2.token === p.token) : false);
  let guestLink = null;
  function nearbyLobby(size) {
    const qInit = new URLSearchParams(location.search);
    const isAuto1v1 = qInit.get('arena') === '1' || qInit.get('auto') === '1';
    startLobbyPreview();
    if (isAuto1v1) {
      show(topBar(game), lobbyHero('1v1 Online Match'), h('section', { class: 'panel tvpanel tv-lobby-panel' }, [
        h('h1', {}, ['⚔️ Starting Match…']),
        h('p', { class: 'lead' }, ['Connecting to your opponent…']),
        h('div', { class: 'spinner', 'aria-hidden': 'true' }),
        btn('Cancel', () => { stopLobbyPreview(); room?.close(); room = null; location.href = '../'; }),
      ]));
    } else {
      show(topBar(game), lobbyHero('Friends Room'), h('section', { class: 'panel tvpanel tv-lobby-panel' }, [
        h('h1', {}, ['Opening a room…']),
        h('p', { class: 'lead' }, ['Setting up your private table.']),
        h('div', { class: 'spinner', 'aria-hidden': 'true' }),
        btn('Back', () => { stopLobbyPreview(); room?.close(); room = null; location.href = '../'; }),
      ]));
    }
    const welcomed = new Set();
    let partyAutoStart = 0;
    let tvFriendsTab = 'host';
    const launchNow = () => {
      if (!room || state) return;
      room.lock();
      players = [{ name: room.hostLabel, kind: 'me', look: myLook() }, ...room.list.map(x => ({ name: x.name, kind: 'guest', token: x.token, look: x.look }))];
      addBots(Math.min(game.max, Math.max(size, game.min, 2)));
      start();
    };
    const paint2 = () => {
      room.guests.forEach((gu) => { if (!welcomed.has(gu.id)) { welcomed.add(gu.id); room.send(gu.id, { t: 'lobby', arcade: true, video: true, game: game.slug }); } });
      if (state && !result) return;
      const names = [room.hostLabel, ...room.list.map(x => x.name)];
      room.broadcast({ t: 'lobby', arcade: true, video: true, game: game.slug, players: names });
      const q = new URLSearchParams(location.search);
      const isArena = q.get('arena') === '1';
      const autoMatch = isArena || q.get('auto') === '1';
      const expected = autoMatch ? 2 : (q.get('party') === '1' ? myTableSize(game.slug) : 0);
      const everyoneIn = (autoMatch && names.length >= 2) || (expected > 1 && names.length >= expected);

      if (autoMatch) {
        if (everyoneIn && !partyAutoStart) {
          partyAutoStart = setTimeout(() => launchNow(), 150);
        }
        show(topBar(game), lobbyHero('1v1 Online Match'), h('section', { class: 'panel tvpanel tv-lobby-panel' }, [
          h('h1', {}, [everyoneIn ? '⚔️ Opponent Ready!' : '⚔️ Starting Match…']),
          h('p', { class: 'lead', role: 'status' }, [everyoneIn ? 'Launching 1v1 match…' : 'Connecting to your opponent…']),
          h('div', { class: 'spinner', 'aria-hidden': 'true' }),
          btn('Cancel', () => { stopLobbyPreview(); room?.close(); room = null; location.href = '../'; }),
        ]));
        return;
      }

      const link = `${location.origin}${location.pathname}?join=${room.code}`;
      if (everyoneIn && !partyAutoStart) partyAutoStart = setTimeout(() => launchNow(), 1000);
      const codeDisplay = `${room.code.slice(0, 3)} ${room.code.slice(3)}`;
      const shareIconSvg = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
      const shareIcoBtn = h('button', {
        type: 'button',
        class: 'fr-share-ico',
        title: 'Share room code',
        'aria-label': 'Share room code',
        html: shareIconSvg,
        onclick: async () => {
          const txt = `Join my ${game.name} game on ChitPlay! Room Code: ${room.code}`;
          try {
            if (navigator.share) await navigator.share({ title: `ChitPlay · ${game.name}`, text: txt, url: link });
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
        if (!/^\d{6}$/.test(c)) { joinErr.textContent = 'Please enter a valid 6-digit room code.'; return; }
        if (c === room?.code) { joinErr.textContent = 'That is your own room code!'; return; }
        joinErr.textContent = '';
        joinSubmitBtn.disabled = true;
        joinSubmitBtn.textContent = 'Joining…';
        try {
          if (ctx.join && (await ctx.join(c)) === 'joined') { teardown(); return; }
          joinErr.textContent = 'Could not find that room. Check the code and try again.';
        } catch {
          joinErr.textContent = 'Connection error. Please try again.';
        }
        joinSubmitBtn.disabled = false;
        joinSubmitBtn.textContent = '🚀 Join Game';
      }, 'primary');
      joinPinInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') joinSubmitBtn.click(); });

      const tabBar = h('div', { class: 'fr-tabs', role: 'tablist' }, [
        h('button', {
          type: 'button',
          class: `fr-tab${tvFriendsTab === 'host' ? ' on' : ''}`,
          role: 'tab',
          'aria-selected': String(tvFriendsTab === 'host'),
          onclick: () => { if (tvFriendsTab !== 'host') { tvFriendsTab = 'host'; paint2(); } }
        }, ['👑 Create Room']),
        h('button', {
          type: 'button',
          class: `fr-tab${tvFriendsTab === 'join' ? ' on' : ''}`,
          role: 'tab',
          'aria-selected': String(tvFriendsTab === 'join'),
          onclick: () => { if (tvFriendsTab !== 'join') { tvFriendsTab = 'join'; paint2(); setTimeout(() => joinPinInput.focus(), 60); } }
        }, ['🔑 Join Code']),
      ]);

      const hostKids = [
        everyoneIn ? h('p', { class: 'lead', role: 'status', style: 'text-align:center; color:#7dffb0; font-weight:800;' }, ['🎉 Everyone is here! Starting…']) : null,
        h('div', { class: 'fr-sec-head' }, [
          h('strong', {}, [`👥 Players (${names.length}/${game.max})`]),
          h('small', {}, ['Share code with friends']),
        ]),
        h('ol', { class: 'fr-players' }, names.map((n, i) => h('li', { class: `fr-player${i === 0 ? ' fr-player--host' : ''}` }, [
          h('span', { class: 'fr-player__av' }, [(n || 'P')[0].toUpperCase()]),
          h('span', { class: 'fr-player__name' }, [n]),
          i === 0 ? h('span', { class: 'fr-player__tag' }, ['HOST']) : null,
        ]))),
        h('div', { class: 'fr-code-box' }, [
          h('span', { class: 'fr-code-lbl' }, ['Friends join with this code']),
          h('div', { class: 'fr-code-inline' }, [codeValEl, shareIcoBtn]),
        ]),
        btn(`▶ Start ${game.name}`, () => launchNow(), 'primary'),
        btn('🚪 Leave', () => { stopLobbyPreview(); room?.close(); room = null; location.href = '../'; }),
      ];

      const joinKids = [
        h('div', { class: 'fr-join-box' }, [
          h('span', { class: 'fr-code-lbl' }, ['Enter friend’s 6-digit code']),
          joinPinInput,
          joinErr,
          joinSubmitBtn,
        ]),
        h('p', { class: 'lead', style: 'text-align:center; font-size:12.5px;' }, ['Ask your friend to tap Friends on the game and share their 6-digit code with you.']),
      ];

      show(topBar(game), lobbyHero('Friends Room'), h('section', { class: 'panel tvpanel tv-lobby-panel fr-lobby' }, [
        tabBar,
        ...(tvFriendsTab === 'join' ? joinKids : hostKids),
      ]));
    };
    room = makeRoom(paint2);
    // a party chose this table's code already, and the friends are on their way to it
    const q = new URLSearchParams(location.search);
    const partyRoom = q.get('party') === '1' && /^\d{6}$/.test(q.get('room') || '') ? q.get('room') : null;
    room.open(partyRoom, true).then((c) => { if (c) dispatchEvent(new CustomEvent('chitplay:room-open', { detail: { code: c, slug: game.slug } })); return paint2(c); }).catch((e) => {
      const key = nearbyError(e);
      show(topBar(game), lobbyHero(isAuto1v1 ? '1v1 Online Match' : 'Friends Room'), h('section', { class: 'panel tvpanel tv-lobby-panel' }, [h('h1', {}, [isAuto1v1 ? 'Connection lost' : 'Couldn’t open a room']), h('p', { class: 'lead' }, [key === 'errNetwork' ? 'Check your internet connection and try again.' : 'Something went wrong. Try again.']), btn(say.playAgain, () => nearbyLobby(size), 'primary')]));
    });
  }
  function makeRoom(onChange) {
    const r = new NearbyHost({
      onChange,
      onMessage: (id, msg) => {
        const token = room.guests.get(id)?.token;
        const seat = players.findIndex(p => p.token === token);
        if (msg.t === 'i' && msg.i && typeof msg.i === 'object') {
          const num = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : undefined);
          const swipe = msg.i.swipe && typeof msg.i.swipe === 'object' ? {
            x: num(msg.i.swipe.x), y: num(msg.i.swipe.y),
            power: Number.isFinite(msg.i.swipe.power) ? clamp(msg.i.swipe.power, 0, 1) : undefined,
          } : null;
          const input = { a: !!msg.i.a, u: !!msg.i.u, d: !!msg.i.d, l: !!msg.i.l, r: !!msg.i.r, x: num(msg.i.x), y: num(msg.i.y) };
          // a reaction game's own timing from the friend's phone (see reflexStamp)
          if (Number.isInteger(msg.i.rr)) input.rr = msg.i.rr;
          if (Number.isFinite(msg.i.rt)) input.rt = clamp(Math.round(msg.i.rt), 0, 600000);
          if (Number.isInteger(msg.i.early)) input.early = msg.i.early;
          if (msg.i.mark === true && logic.tapCard) input.mark = true;
          if (logic.follow && Number.isFinite(msg.i.to)) input.to = clamp(msg.i.to, 0, H);
          if (typeof msg.i.pick === 'string' && CHOICE_KEYS.includes(msg.i.pick)) input.pick = msg.i.pick;
          if (['fast', 'outswing', 'yorker', 'legspin', 'offspin'].includes(msg.i.delivery)) input.delivery = msg.i.delivery;
          if (Number.isFinite(msg.i.bowlPower)) input.bowlPower = clamp(msg.i.bowlPower, 0.25, 1);
          if (Number.isFinite(msg.i.shotPower)) input.shotPower = clamp(msg.i.shotPower, 0.12, 1);
          if (msg.i.shotType === 'ground' || msg.i.shotType === 'loft') input.shotType = msg.i.shotType;
          if (typeof msg.i.ans === 'string') {
            input.ans = typeof logic.tapCard === 'function'
              ? msg.i.ans.slice(0, 2).replace(/[^0-9]/g, '')
              : msg.i.ans.slice(0, 24).replace(logic.keypad === 'digits' ? /[^0-9]/g : /[^A-Za-z]/g, '');
          }
          if (swipe && Number.isFinite(swipe.x) && Number.isFinite(swipe.y) && Number.isFinite(swipe.power)) input.swipe = swipe;
          const d = msg.i.drag;
          if (logic.drag && d && typeof d === 'object' && ['x0', 'y0', 'x1', 'y1'].every(k => Number.isFinite(d[k]))) input.drag = { x0: clamp(d.x0, 0, W), y0: clamp(d.y0, 0, H), x1: clamp(d.x1, 0, W), y1: clamp(d.y1, 0, H), n: 1 };
          // a drag not yet used survives the next message (a key let go just after it)
          else if (guestInputs.get(token)?.drag) input.drag = guestInputs.get(token).drag;
          guestInputs.set(token, input);
          if (waitingFirst && msg.i.a) firstPress();
        } else if (msg.t === 'emoji' && seat >= 0 && emojis().includes(msg.e)) {
          const to = Number.isInteger(msg.to) && players[msg.to] ? msg.to : null;
          showEmoji(seat, msg.e, to);
          room.broadcast({ t: 'emoji', seat, e: msg.e, to });
        } else if (msg.t === 'talk' && seat >= 0 && Number.isInteger(msg.line) && lines[msg.line]) {
          // only the game's own lines can be sent, never free text
          story?.say(seat, lines[msg.line]);
          room.broadcast({ t: 'say', seat, text: lines[msg.line] });
        } else if (msg.t === 'customTalk') {
          return;
        } else if (msg.t === 'say' && typeof msg.text === 'string') {
          const txt = msg.text.slice(0, 80);
          if (txt) {
            const senderName = msg.name || players[seat]?.name || 'Opponent';
            if (seat >= 0) story?.say?.(seat, txt);
            story?.emojiPop?.('💬', `${senderName}: ${txt}`);
            showInGameMessageNotification(senderName, txt, false);
            saveTvChatHistory({ ...(players[seat] || {}), name: senderName }, txt, false);
            room.broadcast({ t: 'say', seat, text: txt, name: senderName });
          }
        } else if (msg.t === 'offerRematch') {
          const opp = { ...(players[seat] || {}), ...(msg.fromAcct || {}), name: msg.fromName || players[seat]?.name || 'Opponent' };
          showRichRematchModal({
            game: { ...game, name: msg.game || game.name },
            opponent: opp,
            kind: 'again',
          }).then((accept) => {
            room?.broadcast?.({ t: 'offerRematchReply', accept: !!accept });
            if (accept) {
              players = players.map(p => (p.kind === 'guest' && !guestLive(p) ? { ...p, kind: 'bot' } : p));
              start();
            }
          }).catch(() => {});
        } else if (msg.t === 'offerRematchReply') {
          rematching = false;
          if (msg.accept) {
            players = players.map(p => (p.kind === 'guest' && !guestLive(p) ? { ...p, kind: 'bot' } : p));
            start();
          } else {
            const btnEl = document.querySelector('.tvpanel .btn.primary');
            if (btnEl) {
              btnEl.disabled = false;
              btnEl.textContent = '⚡ Match with another player';
              btnEl.onclick = () => { location.href = `?game=${encodeURIComponent(game.slug)}&mode=online&arena=1`; };
            }
          }
        } else if (msg.t === 'inGameGift' && msg.gift) {
          const senderName = msg.name || players[seat]?.name || 'Opponent';
          showInGameGiftNotification(senderName, msg.gift);
          audio('cheer');
          story?.emojiPop?.(msg.gift.icon || '🎁', `${msg.gift.name} from ${senderName}! ✨`);
          saveTvChatHistory({ ...(players[seat] || {}), name: senderName }, `[GIFT:${msg.gift.id || 'gift'}:${msg.gift.icon || '🎁'}:${msg.gift.name}:${msg.gift.coins || 0}]`, false);
          import('../app/profile-modal.js?v=20261124-0040').then(pm => {
            pm.creditIncomingGift({ txId: msg.txId || msg.gift?.txId, gift: msg.gift, creditCoins: msg.gift.creditCoins ?? msg.gift.coins ?? 100, fromName: senderName });
          }).catch(() => {});
          room.broadcast({ t: 'inGameGift', seat, gift: msg.gift, txId: msg.txId, name: senderName });
        }
      },
      onLeave: (id) => {
        if (!result) {
          const leftP =
            players.find(p => p.guestId === id || p.id === id) ||
            players.find((p, i) => i > 0 && p.kind === 'guest') ||
            players.find((p, i) => i > 0);
          const oppName = leftP?.name || 'Opponent';
          showOpponentLeftModal({
            game,
            opponent: leftP || { name: oppName },
            title: 'Opponent Left the Game',
            text: `${oppName} left the match. You can keep playing or quit to home.`,
            confirmText: 'Keep Playing',
            cancelText: 'Quit to Home',
            label: 'Opponent Left',
            tag: '🚪 OPPONENT LEFT',
          }).then(keep => { if (!keep) { ctx.leaveAll?.(); location.href = '../'; } }).catch(() => {});
        }
      },
    }, { maxGuests: game.max - 1 });
    r.hostName = myName();
    return r;
  }
  /* strangers online: join a table with people waiting, or open one; nobody comes, the bots play */
  let pubTimer = 0;
  async function online(size) {
    let cancelled = false;
    startLobbyPreview();
    show(topBar(game), lobbyHero('Online Match'), h('section', { class: 'panel tvpanel tv-lobby-panel' }, [
      h('h1', {}, ['Finding a table…']),
      h('p', { class: 'lead' }, ['Looking for players. Computer players fill any empty seats.']),
      h('div', { class: 'spinner', 'aria-hidden': 'true' }),
      btn('Play now with computer players', () => { cancelled = true; soloStart(size); }, 'primary'),
      btn('Back', () => { cancelled = true; stopLobbyPreview(); room?.close(); room = null; location.href = '../'; }),
    ]));
    const codes = Array.from({ length: PUBLIC_TABLES }, (_, i) => tableCode(`tv-${game.slug}`, i + 1));
    let seen = [];
    try { seen = await peekTables(codes); } catch { seen = []; }
    if (cancelled) return;
    for (const t of seen.filter(x => !x.locked && x.seats < game.max - 1)) {
      if (cancelled) return;
      if (ctx.join && (await ctx.join(t.code)) === 'joined') { teardown(); return; }
    }
    for (const code of codes.filter(c => !seen.some(t => t.code === c))) {
      if (cancelled) return;
      const r = makeRoom(() => {});
      room = r;
      try {
        await r.open(code);
        if (cancelled) { r.close(); room = null; return; }
        publicLobby(size);
        return;
      } catch (e) {
        r.close();
        room = null;
        if (e?.type !== 'unavailable-id') break;
        if (ctx.join && (await ctx.join(code)) === 'joined') { teardown(); return; }
      }
    }
    if (!cancelled) soloStart(size);
  }
  function publicLobby(size) {
    let opened = Date.now();
    const total = Math.max(size, game.min, 2);
    const welcomed = new Set();
    const tickLobby = () => {
      if (!room || (state && !result)) { clearInterval(pubTimer); return; }
      room.guests.forEach((gu) => { if (!welcomed.has(gu.id)) { welcomed.add(gu.id); room.send(gu.id, { t: 'lobby', arcade: true, video: true, game: game.slug }); } });
      const left = Math.max(0, Math.ceil((opened + PUBLIC_WAIT_MS - Date.now()) / 1000));
      const names = [room.hostLabel, ...room.list.map(x => x.name)];
      room.broadcast({ t: 'lobby', arcade: true, video: true, game: game.slug, players: names, startsIn: left });
      if (names.length >= game.max || left === 0) {
        clearInterval(pubTimer);
        room.lock();
        players = [{ name: room.hostLabel, kind: 'me', look: myLook() }, ...room.list.map(x => ({ name: x.name, kind: 'guest', token: x.token, look: x.look }))];
        addBots(total);
        start();
        return;
      }
      show(topBar(game), lobbyHero('Online Table'), h('section', { class: 'panel tvpanel tv-lobby-panel' }, [
        h('h1', {}, ['At an online table']),
        h('p', { class: 'lead' }, [`Starting in ${left} seconds…`]),
        h('ol', { class: 'names joined' }, names.map(n => h('li', {}, [n]))),
        btn(say.start, () => { opened -= PUBLIC_WAIT_MS; }, 'primary'),
      ]));
    };
    room.h.onChange = () => {};
    pubTimer = setInterval(tickLobby, 1000);
    tickLobby();
  }
  function soloStart(size) {
    stopLobbyPreview();
    room?.close();
    room = null;
    players = [{ name: myName(), kind: 'me', look: myLook() }];
    addBots(Math.max(size, game.max === 2 && game.min === 2 ? 2 : size));
    start();
  }
  let guestHandlers = null;
  function teardown() {
    stopLobbyPreview();
    cancelAnimationFrame(loop);
    clearInterval(pubTimer);
    removeEventListener('keydown', downKey);
    removeEventListener('keyup', upKey);
    removeEventListener('pointerdown', tapDown);
    removeEventListener('pointerup', tapUp);
    if (guestHandlers) {
      removeEventListener('keydown', guestHandlers.kd);
      removeEventListener('keyup', guestHandlers.ku);
      removeEventListener('pointerdown', guestHandlers.pd);
      removeEventListener('pointerup', guestHandlers.pu);
      guestHandlers = null;
    }
    swipeCanvasCleanup();
    dragCleanup();
    removeEventListener('chitplay:view', onView);
    removeEventListener('chitplay:cosmetic', syncTvCosmetic);
    removeEventListener('chitplay:coins-changed', onCoinsUpdated);
    document.querySelectorAll('.tvpanel, .tv-lobby-hero, .tv-vs-strip, .tv-vs-cp--top, .tv-ingame-social, .tv-boost-wrap, .tv-boost-btn, .tv-cricket-dock, .ingame-toast-container, .sheet').forEach(el => el.remove());
    document.body.classList.remove('tv-roomgame', 'tv-keys', 'tv-full', 'in-play', 'app-touch', 'tv-overlay-card');
    story?.tvPanel?.(null);
    bigBox.remove();
    holdPopups(false);
    music(false);
    room?.close();
    room = null;
    guestLink?.close();
    r3?.dispose();
  }
  window.__tvTeardown = teardown;
  function addBots(total) {
    const taken = new Set(players.map(p => (p.name || '').toLowerCase()));
    let myCc = 'IN';
    try { myCc = JSON.parse(localStorage.getItem('chitplay.account.v1') || 'null')?.country || 'IN'; } catch {}
    let pool = [];
    try {
      pool = [...getBotsForCountry(myCc)];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    } catch { pool = []; }
    let idx = 0;
    while (players.length < total) {
      const opp = pool.length ? (pool.find(b => !taken.has((b.name || '').toLowerCase())) || pool[idx % pool.length]) : null;
      idx++;
      if (opp) {
        taken.add((opp.name || '').toLowerCase());
        const oppPhoto = opp.photo && opp.photo.startsWith('./') ? `../${opp.photo.slice(2)}` : (opp.photo || '');
        const g = opp.gender === 'f' ? 'f' : 'm';
        try {
          if (oppPhoto && opp.cpid) localStorage.setItem(`chitplay.avatar.cache.${opp.cpid}`, oppPhoto);
          if (oppPhoto && opp.uid) localStorage.setItem(`chitplay.avatar.cache.${opp.uid}`, oppPhoto);
          if (oppPhoto && opp.name) localStorage.setItem(`chitplay.avatar.cache.${opp.name}`, oppPhoto);
        } catch {}
        players.push({
          name: opp.name,
          kind: 'bot',
          isBot: true,
          photo: oppPhoto,
          cpid: opp.cpid,
          uid: opp.uid,
          gender: g,
          country: opp.country || myCc,
          look: localLook(g),
          acct: { cpid: opp.cpid, uid: opp.uid, country: opp.country || myCc, gender: g, photo: oppPhoto },
        });
      } else {
        const b = localName(Array.from(taken));
        taken.add(b.name.toLowerCase());
        players.push({ name: b.name, kind: 'bot', isBot: true, look: localLook(b.gender) });
      }
    }
  }

  /* a friend's phone: shows the host's game and sends its buttons */
  let guestSeat = -1;
  function guestPanel() {
    document.body.classList.remove('tv-overlay-card');
    show(topBar(game), h('section', { class: 'panel panel--tight tvpanel' }, [h('div', { class: 'pads' }, [padFor(guestSeat, '')]), bigToggle(), trollRow()]));
    mountTvVsStrip();
    mountBoostBtn();
    mountCricketDock();
  }
  function guestSendInput() {
    const i = turn(Object.fromEntries(guestHeld));
    if (reflex && typeof logic.tapCard !== 'function' && guestSeat >= 0) {
      Object.assign(i, keypad ? keypadFields(guestSeat) : reflexStamp(guestSeat, i));
    }
    guestLink?.send({ t: 'i', i });
  }
  function guestKeys(e, down) {
    for (const map of KEYS) { const key = map[e.code]; if (key) { e.preventDefault(); guestHeld.set(key, down); guestSendInput(); } }
  }
  function guestMode(link) {
    guestLink = link;
    removeEventListener('keydown', downKey);
    removeEventListener('keyup', upKey);
    removeEventListener('pointerdown', tapDown);
    removeEventListener('pointerup', tapUp);
    const kd = (e) => guestKeys(e, true);
    const ku = (e) => guestKeys(e, false);
    const pd = (e) => { if (oneButton && !logic.swipe && !e.target.closest?.('.panel, .bar, .sheet, a, button')) { guestHeld.set('a', true); guestSendInput(); } };
    const pu = () => { if (oneButton && !logic.swipe) { guestHeld.set('a', false); guestSendInput(); } };
    guestHandlers = { kd, ku, pd, pu };
    addEventListener('keydown', kd);
    addEventListener('keyup', ku);
    addEventListener('pointerdown', pd);
    addEventListener('pointerup', pu);
    const qGuest = new URLSearchParams(location.search);
    const isAutoGuest = qGuest.get('arena') === '1' || qGuest.get('auto') === '1';
    startLobbyPreview();
    show(topBar(game), lobbyHero(isAutoGuest ? '1v1 Online Match' : 'Joined Table'), h('section', { class: 'panel tvpanel tv-lobby-panel' }, [
      h('h1', {}, [isAutoGuest ? '⚔️ Starting Match…' : 'You’re in!']),
      h('p', { class: 'lead' }, [isAutoGuest ? 'Opponent ready! Launching game…' : 'Waiting for the host to start.']),
      h('div', { class: 'spinner', 'aria-hidden': 'true' }),
    ]));
    return (m) => {
      if (m.t === 'tv' && Array.isArray(m.players)) {
        stopLobbyPreview();
        players = m.players.slice(0, 4).map((p, i) => ({
          name: String(p?.name || `P${i + 1}`).slice(0, 14),
          look: p?.look || myLook(),
          kind: 'remote',
          acct: p?.acct || null,
          cpid: p?.cpid || p?.acct?.cpid || '',
          uid: p?.uid || p?.acct?.uid || '',
          photo: p?.photo || p?.acct?.photo || '',
          gender: p?.gender || p?.acct?.gender || '',
          country: p?.country || p?.acct?.country || '',
        }));
        if (players[0]) window.__chitplayLastHostOpp = players[0];
        result = null;
        sit();
        players.forEach((_, i) => seatAct(i, 'hold'));
        cancelAnimationFrame(loop);
        loop = requestAnimationFrame(frameIdle);
      } else if (m.t === 'seat' && Number.isInteger(m.seat)) {
        guestSeat = m.seat;
        guestPanel();
        story?.tvPanel(panelNow());
      } else if (m.t === 's' && m.s) { state = m.s; countdown = Number(m.c) || 0; }
      else if (m.t === 'ev' && Array.isArray(m.ev)) react(m.ev);
      else if (m.t === 'customTalk') return;
      else if (m.t === 'say' && typeof m.text === 'string') {
        const senderName = m.name || (Number.isInteger(m.seat) && players[m.seat]?.name) || 'Opponent';
        if (Number.isInteger(m.seat)) story?.say?.(m.seat, m.text.slice(0, 80));
        story?.emojiPop?.('💬', `${senderName}: ${m.text.slice(0, 80)}`);
        showInGameMessageNotification(senderName, m.text.slice(0, 80), false);
        saveTvChatHistory({ ...(Number.isInteger(m.seat) ? players[m.seat] : {}), name: senderName }, m.text.slice(0, 80), false);
        audio('select');
      }
      else if (m.t === 'inGameGift' && m.gift) {
        const senderName = m.name || (Number.isInteger(m.seat) && players[m.seat]?.name) || 'Opponent';
        story?.emojiPop?.(m.gift.icon || '🎁', `${m.gift.name} received! ✨`);
        audio('cheer');
        showInGameGiftNotification(senderName, m.gift);
        saveTvChatHistory({ ...(Number.isInteger(m.seat) ? players[m.seat] : {}), name: senderName }, `[GIFT:${m.gift.id || 'gift'}:${m.gift.icon || '🎁'}:${m.gift.name}:${m.gift.coins || 0}]`, false);
        import('../app/profile-modal.js?v=20261124-0040').then(pm => {
          pm.creditIncomingGift({ txId: m.txId || m.gift?.txId, gift: m.gift, creditCoins: m.gift.creditCoins ?? m.gift.coins ?? 100, fromName: senderName });
        }).catch(() => {});
      }
      else if (m.t === 'emoji' && Number.isInteger(m.seat) && emojis().includes(m.e)) showEmoji(m.seat, m.e, Number.isInteger(m.to) ? m.to : null);
      else if (m.t === 'over' && m.result && Array.isArray(m.result.scores)) {
        result = m.result;
        endSound(result, Number.isInteger(guestSeat) ? [guestSeat] : []);
        resultPanel(guestSeat, true, result);
      }
      else if (m.t === 'offerRematchReply') {
        rematching = false;
        if (!m.accept) {
          const btnEl = document.querySelector('.tvpanel .btn.primary');
          if (btnEl) {
            btnEl.disabled = false;
            btnEl.textContent = '⚡ Match with another player';
            btnEl.onclick = () => { location.href = `?game=${encodeURIComponent(game.slug)}&mode=online&arena=1`; };
          }
        }
      }
      else if (m.t === 'offerRematch') {
        const opp = { ...(players[0] || {}), ...(m.fromAcct || {}), name: m.fromName || players[0]?.name || 'Host' };
        showRichRematchModal({
          game: { ...game, name: m.game || game.name },
          opponent: opp,
          kind: 'again',
        }).then((accept) => {
          guestLink?.send?.({ t: 'offerRematchReply', accept: !!accept });
        }).catch(() => {});
      }
    };
  }

  addEventListener('pagehide', () => { room?.close(); guestLink?.close(); });

  if (ctx.guest) return guestMode(ctx.guest);

  const size = Math.min(game.max, Math.max(game.min, ctx.size));
  // a game in progress on this phone: back to it after a refresh, or ask if you came another way
  const saved = !['nearby', 'online'].includes(mode) ? loadSaved(game.slug) : null;
  if (saved?.tv && saved.state && Array.isArray(saved.players) && saved.players.length) {
    // the app's hub asks first: ?fresh=1 is a new game, ?resume=1 carries on (src/app/hub.js)
    const q = new URLSearchParams(location.search);
    const carryOn = q.get('fresh') !== '1' && (q.get('resume') === '1' || isReload() || await ask({ icon: '⏯️', title: 'Carry on your game?', body: `You have a game of ${game.name} in progress.`, ok: 'Carry on', cancel: 'Start a new one' }));
    if (carryOn) {
      players = saved.players;
      revives = saved.revives || 0;
      start(saved.state);
      story?.emojiPop('⏯️', 'Welcome back: carrying on');
      return null;
    }
    clearSaved(game.slug);
  }
  if (mode === 'nearby') { nearbyLobby(size); return null; }
  if (mode === 'online') { online(size); return null; }
  if (mode === 'pass') {
    players = [{ name: myName(), kind: 'me', look: myLook() }, { name: localName([myName()]).name, kind: 'local', look: localLook('f') }];
  } else if (mode === 'watch') {
    players = [];
    addBots(Math.max(game.min, size, 2));
  } else {
    players = [{ name: myName(), kind: 'me', look: myLook() }];
    addBots(size);
  }
  start();
  return null;
}
