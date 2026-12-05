/**
 * Nearby Play: up to 4 phones in one match.
 *
 * The host's phone runs the game. Friends join with the host's 6-digit code.
 * The code is only used to find each other (a tiny handshake through the free
 * PeerJS broker); after that every message goes phone-to-phone over WebRTC,
 * which on the same WiFi stays inside the local network.
 *
 * PeerJS (MIT, vendored in src/vendor) is loaded only when Nearby Play is opened.
 */
import { cleanName, politeName } from '../world/names.js?v=20261120-0817';
import { cleanLook } from '../world/character-looks.js?v=20261120-0817';

const PREFIX = 'chitplay-v1-';
const MAX_GUESTS = 3;
const PING_MS = 3000;
const DEAD_MS = 15000;
const JOIN_TIMEOUT_MS = 15000;
const OPEN_TIMEOUT_MS = 20000;

let peerLib = null;
/** Load PeerJS once (≈90 KB). */
export function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (peerLib) return peerLib;
  peerLib = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/peerjs.min.js?v=20261120-0817.5.4', import.meta.url).href;
    s.async = true;
    s.onload = () => (window.Peer ? resolve(window.Peer) : reject(new Error('load')));
    s.onerror = () => { peerLib = null; reject(new Error('load')); };
    document.head.append(s);
  });
  return peerLib;
}

export const randomCode = () => String(Math.floor(100000 + Math.random() * 900000));

/**
 * Online play with strangers: a few public tables with fixed names. Whoever gets a free name first
 * hosts that table; everyone after joins it until it's full or started, then tries the next one.
 * The free PeerJS broker guarantees only one phone can hold a name, so no server of our own is needed.
 */
export const PUBLIC_TABLES = 8;
export const publicCode = (n) => `public-${n}`;
/** A public table of one of the other games: each game has its own tables, so you meet people playing it. */
export const tableCode = (slug, n) => `public-${slug}-${n}`;
export const isPublicCode = (c) => /^public-(?:[a-z0-9-]+-)?[1-9]\d?$/.test(String(c || ''));

/**
 * Look at every public table without sitting down: which ones have somebody waiting, from which
 * country, with how many seats taken. One connection, a couple of seconds, no data kept.
 * Resolves [{ code, waiting, country, seats, locked }] (free tables are left out).
 */
export async function peekTables(codes, ms = 3500) {
  const Peer = await loadPeer();
  const me = await openPeer(Peer);
  try {
    return (await Promise.all(codes.map(code => new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; clearTimeout(t); try { conn.close(); } catch {} resolve(v); } };
      const t = setTimeout(() => finish(null), ms);
      const conn = me.connect(PREFIX + code, { reliable: true });
      conn.on('open', () => safeSend(conn, { t: 'peek' }));
      conn.on('data', (m) => { if (m?.t === 'info') finish({ code, country: String(m.country || ''), seats: Number(m.seats) || 0, locked: !!m.locked, level: cleanLevel(m.level), lv: Math.max(0, Math.min(100, Math.floor(Number(m.lv) || 0))) }); });
      conn.on('error', () => finish(null));
    })))).filter(Boolean);
  } finally {
    setTimeout(() => { try { me.destroy(); } catch {} }, 300);
  }
}
/** A ChitPlay account as sent by another phone (the app): ID, uid, country, gender, age, photo, each checked; else nothing. */
export function cleanAcct(a) {
  if (!a || typeof a !== 'object') return null;
  const cpid = String(a.cpid || ''), country = String(a.country || '').toUpperCase();
  if (!/^CP\d{8}$/.test(cpid)) return null;
  const uid = typeof a.uid === 'string' && a.uid.length <= 64 ? a.uid : '';
  const ageNum = Number(a.age);
  const age = Number.isFinite(ageNum) && ageNum >= 13 && ageNum <= 99 ? Math.floor(ageNum) : undefined;
  let photo = '';
  if (typeof a.photo === 'string') {
    if (a.photo.startsWith('data:image/') && a.photo.length <= 48000) photo = a.photo;
    else if (/^https?:\/\//i.test(a.photo) && a.photo.length <= 512) photo = a.photo;
  }
  return {
    cpid,
    ...(uid ? { uid } : {}),
    country: /^[A-Z]{2}$/.test(country) ? country : '',
    gender: a.gender === 'f' ? 'f' : 'm',
    ...(age != null ? { age } : {}),
    ...(photo ? { photo } : {}),
  };
}
/** A chess level as sent by another phone: one of the known names, or nothing. */
const cleanLevel = (v) => (['beginner', 'novice', 'intermediate', 'good', 'advanced', 'expert', 'master', 'grandmaster'].includes(v) ? v : '');
export const isCode = (c) => /^\d{6}$/.test(String(c || ''));
/** A phone's private ticket back to its seat if the connection drops. */
export const newToken = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Friendly reason for a PeerJS / network failure. */
/** The text key (src/i18n) that explains a connection failure to the player. */
export function nearbyError(e) {
  const type = e?.type || e?.message;
  if (type === 'peer-unavailable' || type === 'no-room') return 'errNoRoom';
  if (type === 'full') return 'errFull';
  if (type === 'started') return 'errStarted';
  if (type === 'browser-incompatible') return 'errBrowser';
  if (type === 'timeout') return 'errTimeout';
  if (type === 'load' || type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') return 'errNetwork';
  return 'errOther';
}

/** Register with the broker; a stalled network fails instead of hanging on "Connecting…". */
function openPeer(Peer, id) {
  return new Promise((resolve, reject) => {
    const p = id ? new Peer(id, { debug: 0 }) : new Peer({ debug: 0 });
    const fail = (e) => { clearTimeout(timer); p.destroy(); reject(e); };
    const timer = setTimeout(() => fail(Object.assign(new Error('network'), { type: 'network' })), OPEN_TIMEOUT_MS);
    p.once('open', () => { clearTimeout(timer); p.off('error', fail); resolve(p); });
    p.once('error', fail);
  });
}

function safeSend(conn, msg) {
  try { if (conn?.open) conn.send(msg); } catch { /* connection already gone */ }
}

/** Keeps a connection alive and notices when the other phone disappears. */
function watch(conn, onDead) {
  let last = Date.now();
  const timer = setInterval(() => {
    if (Date.now() - last > DEAD_MS) { clearInterval(timer); onDead(); return; }
    safeSend(conn, { t: 'ping' });
  }, PING_MS);
  return { seen() { last = Date.now(); }, stop() { clearInterval(timer); } };
}

export class NearbyHost {
  /**
   * @param {{ onChange?: Function, onMessage?: (guestId, msg) => void, onLeave?: (guestId) => void, onRejoin?: (guestId, token) => void }} handlers
   */
  constructor(handlers = {}, { maxGuests = MAX_GUESTS } = {}) {
    this.h = handlers;
    this.max = maxGuests;
    this.code = null;
    this.peer = null;
    this.guests = new Map();      // id -> { id, name, conn, w }
    this.locked = false;          // once a match starts nobody new can join…
    this.known = new Set();       // …except the phones that started it (by token)
    this.closed = false;
    this.retry = 0;
    this.hostName = '';
  }

  /**
   * Everyone at the table has to be told apart: two people called Avin become
   * "Avin 1" and "Avin 4" after their place in the room. Others keep their name.
   */
  labels() {
    const raw = [this.hostName, ...[...this.guests.values()].map(g => g.name)];
    const count = (n) => raw.filter(x => x.toLowerCase() === n.toLowerCase()).length;
    return raw.map((n, i) => (count(n) > 1 ? `${n.slice(0, 10)} ${i + 1}` : n));
  }

  /** The match starts: only these phones can come back from now on. */
  lock() {
    this.locked = true;
    this.guests.forEach(g => this.known.add(g.token));
  }

  /** Back in the room between games: friends can join again, up to this many guests. */
  unlock(maxGuests = this.max) {
    this.locked = false;
    this.max = maxGuests;
  }

  /** Stay findable: friends who lost the connection need the broker to reach us again. */
  #stayOnline() {
    clearTimeout(this.retry);
    if (this.closed || !this.peer?.disconnected || this.peer.destroyed) return;
    try { this.peer.reconnect(); } catch {}
    this.retry = setTimeout(() => this.#stayOnline(), 5000);
  }

  /**
   * Open the room. Resolves with the 6-digit code (null if it was closed meanwhile).
   * With a fixed code (a public table) there is one try: if the name is taken it fails with
   * type 'unavailable-id', which means somebody already hosts that table.
   */
  async open(fixedCode = null, soft = false) {
    const Peer = await loadPeer();
    if (fixedCode) {
      // soft: the code was only a wish (a party picks it ahead, so friends can head there at once);
      // if another room already has it, roll a new one like any room
      let p = null;
      try { p = await openPeer(Peer, PREFIX + fixedCode); } catch (e) { if (!soft) throw e; }
      if (p && this.closed) { p.destroy(); return null; }
      if (p) {
        this.peer = p;
        this.code = fixedCode;
        this.isPublic = isPublicCode(fixedCode);
      }
    }
    for (let attempt = 0; attempt < 5 && !this.peer; attempt++) {
      const code = randomCode();
      try {
        const p = await openPeer(Peer, PREFIX + code);
        if (this.closed) { p.destroy(); return null; }
        this.peer = p;
        this.code = code;
        break;
      } catch (e) {
        if (e?.type !== 'unavailable-id') throw e;   // code taken: roll another
      }
    }
    if (!this.peer) throw Object.assign(new Error('server-error'), { type: 'server-error' });
    this.peer.on('connection', (conn) => this.#accept(conn));
    this.peer.on('disconnected', () => this.#stayOnline());
    this.peer.on('error', () => {});
    return this.code;
  }

  #accept(conn) {
    const id = conn.connectionId || conn.peer;
    conn.on('data', (msg) => {
      const g = this.guests.get(id);
      g?.w.seen();
      if (!msg || typeof msg !== 'object' || msg.t === 'ping') return;
      if (msg.t === 'bye') { this.#drop(id); return; }
      // somebody looking for a table: tell them where we're from and how full we are, nothing else
      if (msg.t === 'peek') {
        safeSend(conn, { t: 'info', country: this.isPublic ? this.country || '' : '', seats: this.guests.size, locked: this.locked || !this.isPublic, level: this.isPublic ? this.level || '' : '', lv: this.isPublic ? this.lv || 0 : 0 });
        setTimeout(() => { try { conn.close(); } catch {} }, 400);
        return;
      }
      if (msg.t === 'hello') {
        if (g) return;
        const token = String(msg.token || id);
        // the same phone is back before we noticed it had gone: the old connection is dead
        [...this.guests.values()].filter(x => x.token === token).forEach(x => this.#drop(x.id));
        const returning = this.locked && this.known.has(token);
        if (this.locked && !returning) { safeSend(conn, { t: 'reject', reason: 'started' }); setTimeout(() => conn.close(), 400); return; }
        if (this.guests.size >= this.max) { safeSend(conn, { t: 'reject', reason: 'full' }); setTimeout(() => conn.close(), 400); return; }
        const typed = cleanName(msg.name).trim() || 'Player';
        // strangers on a public table never see a rude name
        const name = this.isPublic ? politeName(typed) : typed;
        const weekly = Number.isFinite(msg.weekly) ? Math.max(0, Math.min(10000000, Math.floor(msg.weekly))) : 0;
        // the icon of their rank or badge: a short string, checked against the real list by the game screen
        const flair = typeof msg.flair === 'string' ? msg.flair.slice(0, 8) : '';
        const guest = { id, name, gender: msg.gender === 'f' ? 'f' : 'm', look: cleanLook(msg.look, msg.look?.id), weekly, flair, token, level: cleanLevel(msg.level), acct: cleanAcct(msg.acct), conn, w: watch(conn, () => this.#drop(id)) };
        this.guests.set(id, guest);
        this.h.onChange?.();
        if (returning) this.h.onRejoin?.(id, token);
        return;
      }
      if (g) this.h.onMessage?.(id, msg);
    });
    conn.on('close', () => this.#drop(id));
    conn.on('error', () => this.#drop(id));
  }

  #drop(id) {
    const g = this.guests.get(id);
    if (!g) return;
    g.w.stop();
    this.guests.delete(id);
    try { g.conn.close(); } catch {}
    if (!this.closed) { this.h.onLeave?.(id, g.name); this.h.onChange?.(); }
  }

  get list() {
    const labels = this.labels();
    return [...this.guests.values()].map((g, i) => ({ id: g.id, name: labels[i + 1], gender: g.gender, look: g.look, weekly: g.weekly, flair: g.flair, token: g.token, level: g.level, acct: g.acct }));
  }
  get hostLabel() { return this.labels()[0]; }
  send(id, msg) { safeSend(this.guests.get(id)?.conn, msg); }
  broadcast(msg) { this.guests.forEach(g => safeSend(g.conn, msg)); }
  kick(id) { this.send(id, { t: 'reject', reason: 'kicked' }); setTimeout(() => this.#drop(id), 300); }

  close() {
    if (this.closed) return;
    this.broadcast({ t: 'bye' });
    this.closed = true;
    clearTimeout(this.retry);
    this.guests.forEach(g => { g.w.stop(); try { g.conn.close(); } catch {} });
    this.guests.clear();
    setTimeout(() => { try { this.peer?.destroy(); } catch {} }, 300);
  }
}

export class NearbyGuest {
  /** @param {{ onMessage?: (msg) => void, onClose?: (reason) => void }} handlers */
  constructor(handlers = {}) {
    this.h = handlers;
    this.peer = null;
    this.conn = null;
    this.closed = false;
  }

  /** Connect to the host with this code. Resolves once the host has said welcome. */
  async join(code, name, token, extra = {}) {
    try {
      return await this.#attempt(code, name, token, extra);
    } catch (e) {
      // a first try can miss a room opened a moment ago, or a broker hiccup: once more, on a fresh line
      if (this.cancelled || !['timeout', 'peer-unavailable', 'network', 'socket-error', 'server-error', 'socket-closed'].includes(e?.type)) throw e;
      this.closed = false; this.conn = null; this.peer = null; this.w = null;
      return this.#attempt(code, name, token, extra);
    }
  }

  async #attempt(code, name, token, extra) {
    // a retry starts a new attempt: whatever the old line still says must not touch the new one
    const run = (this.run = (this.run || 0) + 1);
    const live = () => run === this.run;
    const Peer = await loadPeer();
    const p = await openPeer(Peer);
    if (this.closed) { p.destroy(); throw new Error('cancelled'); }
    this.peer = p;
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (err, val) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (err) { this.failing = true; this.close(true); this.failing = false; reject(err); } else resolve(val);
      };
      const timer = setTimeout(() => finish(Object.assign(new Error('timeout'), { type: 'timeout' })), JOIN_TIMEOUT_MS);
      this.peer.on('error', (e) => { if (live()) finish(e); });
      const conn = this.peer.connect(PREFIX + code, { reliable: true });
      this.conn = conn;
      conn.on('open', () => {
        if (!live()) return;
        this.w = watch(conn, () => { if (live()) this.#lost('lost'); });
        safeSend(conn, { t: 'hello', name, token, v: 2, ...extra });
      });
      conn.on('error', (e) => { if (live()) finish(e); });
      conn.on('data', (msg) => {
        if (this.closed || !live()) return;   // already left: a late message must not pull us back in
        this.w?.seen();
        if (!msg || typeof msg !== 'object' || msg.t === 'ping') return;
        if (msg.t === 'reject') {
          if (!settled) finish(Object.assign(new Error(msg.reason), { type: msg.reason }));
          else this.#lost(msg.reason);
          return;
        }
        if (msg.t === 'bye') { this.#lost('host-left'); return; }
        if (msg.t === 'lobby' && !settled) finish(null, msg);
        this.h.onMessage?.(msg);
      });
      conn.on('close', () => { if (!live()) return; if (settled) this.#lost('lost'); else finish(Object.assign(new Error('no-room'), { type: 'no-room' })); });
    });
  }

  #lost(reason) {
    if (this.closed) return;
    this.close(true);
    this.h.onClose?.(reason);
  }

  send(msg) { safeSend(this.conn, msg); }

  close(silent = false) {
    if (!this.failing) this.cancelled = true;
    if (this.closed) return;
    this.closed = true;
    this.w?.stop();
    if (!silent) safeSend(this.conn, { t: 'bye' });
    const conn = this.conn, peer = this.peer;
    setTimeout(() => { try { conn?.close(); } catch {} try { peer?.destroy(); } catch {} }, 200);
  }
}
