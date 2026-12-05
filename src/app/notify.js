/**
 * Unified smart sounds, Notification Center Inbox & native Android heads-up notifications for ChitPlay:
 *  - 3 independent toggleable notification bullets (permission requested only when user enables one):
 *      1) cpfMiningOn     — Repeating 4-hour CPF Coin alert + distinct metallic coin sound (even when locked)
 *      2) realMsgOn       — Real player chat & 1v1 game invite heads-up popup + distinct chat pop sound
 *      3) friendEventsOn  — Friend request received & accepted heads-up popup + distinct warm bell chord
 *  - Local persistent Notification Center feed (up to 100 items, filterable & paginated 10 per page)
 */
const SOUND_KEY = 'chitplay.msg.sound.v1';
const NOTIFY_PREF_KEY = 'chitplay.notify.prefs.v2';
const LEGACY_PREF_KEY = 'chitplay.notify.prefs.v1';
const FEED_KEY = 'chitplay.notify.feed.v1';
const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;

export const MESSAGE_SOUNDS = [
  { id: 'chime', label: '🔔 Crystal Chime (Default)' },
  { id: 'pop', label: '💬 Bubble Pop' },
  { id: 'bell', label: '🛎️ Soft Bell' },
  { id: 'arcade', label: '🎮 Retro Arcade' },
  { id: 'silent', label: '🔇 Silent (No Sound)' },
];

export function getMsgSoundPref() {
  try {
    return localStorage.getItem(SOUND_KEY) || 'chime';
  } catch {
    return 'chime';
  }
}

export function setMsgSoundPref(id) {
  try {
    localStorage.setItem(SOUND_KEY, id || 'chime');
  } catch {}
}

export function getNotifyPrefs() {
  try {
    const raw = localStorage.getItem(NOTIFY_PREF_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        cpfMiningOn: !!p.cpfMiningOn,
        realMsgOn: !!p.realMsgOn,
        friendEventsOn: !!p.friendEventsOn,
        systemWithSound: p.systemWithSound !== false,
        cpfReminderOn: !!p.cpfMiningOn,
      };
    }
    const legacyObj = JSON.parse(localStorage.getItem(LEGACY_PREF_KEY) || '{}');
    // Default ON on first open: 4-hour CPF Bonus alert, Real Player Messages, and Friend Request / Accept alerts
    return {
      cpfMiningOn: true,
      realMsgOn: true,
      friendEventsOn: true,
      systemWithSound: legacyObj.systemWithSound !== false,
      cpfReminderOn: true,
    };
  } catch {
    return { cpfMiningOn: true, realMsgOn: true, friendEventsOn: true, systemWithSound: true, cpfReminderOn: true };
  }
}

export function setNotifyPrefs(patch) {
  try {
    const cur = getNotifyPrefs();
    const merged = { ...cur, ...patch };
    if ('cpfReminderOn' in patch && !('cpfMiningOn' in patch)) merged.cpfMiningOn = !!patch.cpfReminderOn;
    if ('cpfMiningOn' in patch) merged.cpfReminderOn = !!patch.cpfMiningOn;
    localStorage.setItem(NOTIFY_PREF_KEY, JSON.stringify(merged));
    localStorage.setItem('chitplay.cpf.reminder', merged.cpfMiningOn ? '1' : '0');
    window.dispatchEvent(new CustomEvent('chitplay:notif-changed', { detail: merged }));
    return merged;
  } catch {
    return getNotifyPrefs();
  }
}

function nativeNotify() {
  return window.Capacitor?.Plugins?.ChitPlayNotify || null;
}

export async function checkNotifyPermission() {
  try {
    const p = nativeNotify();
    if (p?.checkPermission) {
      const r = await p.checkPermission();
      return !!r?.granted;
    }
    if (typeof Notification !== 'undefined') return Notification.permission === 'granted';
  } catch {}
  return false;
}

export async function requestNotifyPermission() {
  try {
    const p = nativeNotify();
    if (p?.requestPermission) {
      const r = await p.requestPermission();
      return !!r?.granted;
    }
    if (typeof Notification !== 'undefined') {
      const res = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      return res === 'granted';
    }
  } catch {}
  return false;
}

/* ─── Notification Center Persistent Feed (up to 100 items) ─── */
export function getNotificationFeed() {
  try {
    const list = JSON.parse(localStorage.getItem(FEED_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveNotificationFeed(list) {
  try {
    localStorage.setItem(FEED_KEY, JSON.stringify((list || []).slice(0, 100)));
    window.dispatchEvent(new CustomEvent('chitplay:notif-changed'));
  } catch {}
}

export function pushNotificationItem({ type = 'cpf', title = 'ChitPlay', body = '', route = '', sender = null, ts = Date.now(), unread = true } = {}) {
  const list = getNotificationFeed();
  const item = {
    id: `${type}_${ts}_${Math.random().toString(36).slice(2, 6)}`,
    type,
    title,
    body,
    route,
    sender,
    ts,
    unread,
  };
  if (list.length && list[0].type === type && list[0].title === title && list[0].body === body && Math.abs((list[0].ts || 0) - ts) < 4000) {
    return list[0];
  }
  list.unshift(item);
  saveNotificationFeed(list);
  return item;
}

export function getUnreadNotificationCount() {
  return getNotificationFeed().filter(x => x.unread).length;
}

export function markAllNotificationsRead() {
  const list = getNotificationFeed().map(x => ({ ...x, unread: false }));
  saveNotificationFeed(list);
}

export function clearNotificationFeed(typeFilter = 'all') {
  if (!typeFilter || typeFilter === 'all') {
    saveNotificationFeed([]);
    return;
  }
  const kept = getNotificationFeed().filter(x => x.type !== typeFilter);
  saveNotificationFeed(kept);
}

/** Pull any 4-hour CPF Coin alarm that fired while phone was locked/app closed into the in-app inbox. */
export async function syncFiredBackgroundAlerts() {
  try {
    const r = await nativeNotify()?.consumeFiredCpf?.();
    if (r?.firedAt && Number(r.firedAt) > 0) {
      pushNotificationItem({
        type: 'cpf',
        title: 'CPF Coin Ready!',
        body: 'Your 4-hour +1 CPF Coin is ready to collect. Tap to open Vault!',
        route: 'cpf',
        ts: Number(r.firedAt),
        unread: true,
      });
    }
  } catch {}
}

/** 1) Distinct Chat Message Sound (crisp bubble pop / selectable tone). */
export function playMessageSound(forceSoundId = null) {
  const kind = forceSoundId || getMsgSoundPref();
  if (kind === 'silent') return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const t = ctx.currentTime;
    const playTone = (type, f1, f2, dur, vol, delay = 0) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, t + delay);
      if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + delay + dur);
      g.gain.setValueAtTime(vol, t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t + delay);
      o.stop(t + delay + dur + 0.02);
    };

    if (kind === 'pop') {
      playTone('sine', 420, 880, 0.09, 0.12, 0);
    } else if (kind === 'bell') {
      playTone('triangle', 1046, 1046, 0.24, 0.1, 0);
      playTone('sine', 1568, 1568, 0.22, 0.06, 0.04);
    } else if (kind === 'arcade') {
      playTone('square', 523, 523, 0.07, 0.05, 0);
      playTone('square', 784, 784, 0.1, 0.05, 0.08);
    } else {
      playTone('sine', 540, 960, 0.08, 0.1, 0);
      playTone('sine', 780, 1140, 0.1, 0.11, 0.09);
    }
    setTimeout(() => ctx.close().catch(() => {}), 450);
  } catch {}
}

/** 2) Distinct Golden Coin Clink Cascade for CPF Coin Earn & 4-hour Mining Alert. */
export function playCpfEarnSound() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const t = ctx.currentTime;
    const clinks = [
      { f1: 1318.5, f2: 2637.0, d: 0.00, dur: 0.24, vol: 0.11 }, // E6 golden clink
      { f1: 1568.0, f2: 3136.0, d: 0.085, dur: 0.26, vol: 0.12 }, // G6 coin clink
      { f1: 2093.0, f2: 4186.0, d: 0.17, dur: 0.38, vol: 0.14 }, // C7 shimmering ring
    ];
    clinks.forEach(({ f1, f2, d, dur, vol }) => {
      [f1, f2].forEach((freq, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = idx === 0 ? 'sine' : 'triangle';
        o.frequency.setValueAtTime(freq, t + d);
        g.gain.setValueAtTime(idx === 0 ? vol : vol * 0.42, t + d);
        g.gain.exponentialRampToValueAtTime(0.0008, t + d + dur);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t + d);
        o.stop(t + d + dur + 0.02);
      });
    });
    setTimeout(() => ctx.close().catch(() => {}), 720);
  } catch {}
}

/** 3) Distinct Warm Welcoming Chord for Friend Requests & Accepts (never confused with chat or CPF coins). */
export function playFriendEventSound() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const t = ctx.currentTime;
    const notes = [
      { f: 523.25, d: 0.00, dur: 0.28, vol: 0.1 },  // C5
      { f: 659.25, d: 0.13, dur: 0.36, vol: 0.09 }, // E5
      { f: 783.99, d: 0.13, dur: 0.38, vol: 0.09 }, // G5
    ];
    notes.forEach(({ f, d, dur, vol }) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + d);
      g.gain.setValueAtTime(vol, t + d);
      g.gain.exponentialRampToValueAtTime(0.001, t + d + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t + d);
      o.stop(t + d + dur + 0.02);
    });
    setTimeout(() => ctx.close().catch(() => {}), 680);
  } catch {}
}

export function isAppBackgrounded() {
  return document.visibilityState !== 'visible';
}

export function isCurrentlyInGame() {
  return document.body.classList.contains('room') || location.pathname.includes('/play/');
}

/** Real-person chat message or 1v1 invite alert: logs to inbox + fires Android heads-up popup with msg_pop sound. */
export async function notifyIncomingChat({ senderName, preview, isGameInvite = false, sender = null, isBot = false }) {
  if (isBot) return;
  const prefs = getNotifyPrefs();
  const title = isGameInvite ? `⚔️ ${senderName} challenged you!` : `💬 ${senderName}`;
  const body = isGameInvite ? `${senderName} invited you to play: ${preview}` : preview;

  pushNotificationItem({ type: 'msg', title, body, route: 'chats', sender });

  if (!prefs.realMsgOn) return;
  const silent = !prefs.systemWithSound || getMsgSoundPref() === 'silent';
  try {
    await nativeNotify()?.show({ channel: 'chitplay_chat_v3', id: 1002, title, body, route: 'chats', silent });
  } catch {}
}

/** Friend request received or accepted: logs to inbox + fires Android heads-up popup with friend_ding sound. */
export async function notifyFriendEvent({ kind, name, sender = null }) {
  const prefs = getNotifyPrefs();
  const title = kind === 'accepted' ? '🤝 Friend Request Accepted!' : '👥 New Friend Request!';
  const body = kind === 'accepted'
    ? `${name} accepted your friend request on ChitPlay!`
    : `${name} sent you a friend request on ChitPlay.`;

  pushNotificationItem({ type: 'friend', title, body, route: 'friends', sender });

  if (prefs.friendEventsOn) {
    const silent = !prefs.systemWithSound || getMsgSoundPref() === 'silent';
    try {
      await nativeNotify()?.show({ channel: 'chitplay_friends_v3', id: 1003, title, body, route: 'friends', silent });
    } catch {}
  } else if (!isAppBackgrounded() && !isCurrentlyInGame()) {
    playFriendEventSound();
  }
}

/** Immediate CPF Coin Ready alert with real CPF Coin icon & metallic coin chime sound. */
export async function notifyCpfMiningReady() {
  const prefs = getNotifyPrefs();
  const title = 'CPF Coin Ready!';
  const body = 'Your 4-hour +1 CPF Coin is ready to collect. Tap to claim!';
  pushNotificationItem({ type: 'cpf', title, body, route: 'cpf' });
  if (!prefs.cpfMiningOn) return;
  playCpfEarnSound();
  try {
    await nativeNotify()?.show({ channel: 'chitplay_cpf_v3', id: 1001, title, body, route: 'cpf', silent: !prefs.systemWithSound });
  } catch {}
}

/** Schedule repeating 4-hour native CPF Coin Reminder (fires heads-up + coin sound + CPF Coin icon even when locked). */
export async function scheduleCpfReminder(triggerAtMs, repeatMs = FOUR_HOURS_MS) {
  const prefs = getNotifyPrefs();
  if (!prefs.cpfMiningOn) return;
  try {
    await nativeNotify()?.scheduleCpf({
      triggerAtMs: Math.max(Date.now() + 5000, Number(triggerAtMs || (Date.now() + FOUR_HOURS_MS))),
      repeatMs: Math.max(60000, Number(repeatMs || FOUR_HOURS_MS)),
      title: 'CPF Bonus Ready!',
      body: 'Your 4-hour +1 CPF in-app bonus is ready to collect!',
    });
  } catch {}
}

export async function cancelCpfReminder() {
  try {
    await nativeNotify()?.cancelCpf();
  } catch {}
}
