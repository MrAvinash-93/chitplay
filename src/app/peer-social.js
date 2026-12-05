/**
 * ChitPlay Real-Time Peer Social & Instant Messaging Network.
 * Zero-backend-cost, ultra-low latency, WhatsApp-style device-to-device WebRTC transport via PeerJS.
 * Handles:
 *  - Instant Chat Messages & WhatsApp-style "Delete for Everyone"
 *  - Real-time Friend Requests & Instant Acceptance
 *  - Real-time Virtual Gifting & Coin Deduction
 *  - Live Presence & Online Status
 *  - Mutual Friends & Privacy Management (Default Private)
 */
import { loadPeer } from '../net/nearby.js?v=20261120-0817';
import { account, canChat, flagOf, genderMark } from './account.js?v=20261120-0817';
import { profile } from '../persistence/profile-store.js?v=20261120-0817';
import { getPhoto } from '../arcade/photo.js?v=20261120-0817';
import { recordReceivedGift } from './profile-modal.js?v=20261120-0817';
import { audioManager } from '../audio/audio-manager.js';

const PREFIX = 'chitplay-user-';
let peerInstance = null;
let myCpid = null;
const activeConns = new Map(); // cpid -> conn
const peerLastSeen = new Map(); // cpid -> timestamp
const listeners = new Set();

export function onPeerEvent(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(ev, data) {
  for (const fn of listeners) {
    try { fn(ev, data); } catch (e) { console.warn('[peer-social] listener err:', e); }
  }
  try {
    window.dispatchEvent(new CustomEvent(`chitplay:${ev}`, { detail: data }));
  } catch {}
}

// --- UNREAD CHAT COUNT TRACKING ---
export function getChatUnread(cpid) {
  if (!cpid) return 0;
  try {
    return Number(localStorage.getItem(`chitplay.chat.unread.${cpid}`) || 0);
  } catch {
    return 0;
  }
}

export function incChatUnread(cpid) {
  if (!cpid) return;
  const cur = getChatUnread(cpid);
  try {
    localStorage.setItem(`chitplay.chat.unread.${cpid}`, String(cur + 1));
    emit('chat-unread-updated', { cpid, unread: cur + 1 });
  } catch {}
}

export function clearChatUnread(cpid) {
  if (!cpid) return;
  try {
    localStorage.removeItem(`chitplay.chat.unread.${cpid}`);
    emit('chat-unread-updated', { cpid, unread: 0 });
  } catch {}
}

// --- DATA RETENTION & COST CUTTING (7-day chat, 30-day inactive, 45-day purge) ---
export function pruneChatRetention() {
  const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
  const FORTY_FIVE_DAYS = 45 * 24 * 60 * 60 * 1000;
  const now = Date.now();

  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;

      // 1. In-chat message retention: 7 days max
      if (k.startsWith('chitplay.chat.cache.')) {
        try {
          const raw = localStorage.getItem(k);
          if (raw) {
            const msgs = JSON.parse(raw);
            if (Array.isArray(msgs)) {
              const fresh = msgs.filter(m => {
                const at = m.at?.toMillis ? m.at.toMillis() : (typeof m.at === 'number' ? m.at : 0);
                return !at || (now - at) < SEVEN_DAYS;
              });
              const targetId = k.replace('chitplay.chat.cache.', '');
              const touchKey = `chitplay.chat.touch.${targetId}`;
              const touchTime = Number(localStorage.getItem(touchKey) || 0);

              // 2. Inactive conversation for > 30 days: purge entirely
              if ((!fresh.length && touchTime && (now - touchTime) > THIRTY_DAYS) ||
                  (touchTime && (now - touchTime) > FORTY_FIVE_DAYS)) {
                keysToRemove.push(k);
                keysToRemove.push(touchKey);
                keysToRemove.push(`chitplay.chat.unread.${targetId}`);
              } else if (fresh.length !== msgs.length) {
                localStorage.setItem(k, JSON.stringify(fresh.slice(-50)));
              }
            }
          }
        } catch {}
      }

      // 3. Stale requests or temporary keys older than 45 days
      if (k.startsWith('chitplay.chatreq.sent.') || k.startsWith('chitplay.chat.sent.')) {
        const parts = k.split('.');
        const dateStr = parts[parts.length - 1]; // e.g. 2026-11-20
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
          const t = new Date(dateStr).getTime();
          if (t && (now - t) > FORTY_FIVE_DAYS) {
            keysToRemove.push(k);
          }
        }
      }
    }

    keysToRemove.forEach(k => {
      try { localStorage.removeItem(k); } catch {}
    });
  } catch (e) {
    console.warn('[peer-social] pruneChatRetention error:', e);
  }
}

// --- BLOCK / UNBLOCK SYSTEM ---
export function getBlockedUsers() {
  try {
    const list = JSON.parse(localStorage.getItem('chitplay.users.blocked') || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function isUserBlocked(cpid) {
  if (!cpid) return false;
  const list = getBlockedUsers();
  return list.some(u => u.cpid === cpid || (u.uid && u.uid === cpid));
}

export function isBlockedBy(cpid) {
  if (!cpid) return false;
  try {
    return localStorage.getItem(`chitplay.blocked_by.${cpid}`) === '1';
  } catch {
    return false;
  }
}

export function blockUser(cpid, name = 'Player', uid = null) {
  if (!cpid) return;
  const list = getBlockedUsers();
  if (!list.some(u => u.cpid === cpid || (uid && u.uid === uid))) {
    list.unshift({ cpid, uid: uid || cpid, name, at: Date.now() });
    try { localStorage.setItem('chitplay.users.blocked', JSON.stringify(list)); } catch {}
  }
  // Notify peer
  getOrConnectPeer(cpid).then(conn => {
    if (conn) conn.send({ t: 'USER_BLOCKED', from: getMyPayload() });
  }).catch(() => {});
  emit('user-blocked', { cpid, name });
}

export function unblockUser(cpid) {
  if (!cpid) return;
  let list = getBlockedUsers();
  list = list.filter(u => u.cpid !== cpid && u.uid !== cpid);
  try { localStorage.setItem('chitplay.users.blocked', JSON.stringify(list)); } catch {}
  // Notify peer
  getOrConnectPeer(cpid).then(conn => {
    if (conn) conn.send({ t: 'USER_UNBLOCKED', from: getMyPayload() });
  }).catch(() => {});
  emit('user-unblocked', { cpid });
}

// --- HIDDEN / DELETED CONVERSATIONS ---
export function getHiddenConversations() {
  try {
    const list = JSON.parse(localStorage.getItem('chitplay.conversations.hidden') || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function hideConversation(targetId) {
  if (!targetId) return;
  const list = getHiddenConversations();
  if (!list.includes(targetId)) {
    list.push(targetId);
    try { localStorage.setItem('chitplay.conversations.hidden', JSON.stringify(list)); } catch {}
  }
  emit('conversation-hidden', { targetId });
}

export function unhideConversation(targetId) {
  if (!targetId) return;
  let list = getHiddenConversations();
  list = list.filter(id => id !== targetId);
  try { localStorage.setItem('chitplay.conversations.hidden', JSON.stringify(list)); } catch {}
}

export function getLocalFriends() {
  try {
    const list = JSON.parse(localStorage.getItem('chitplay.friends.local') || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveLocalFriends(list) {
  try {
    localStorage.setItem('chitplay.friends.local', JSON.stringify(list));
  } catch {}
}

export function getReceivedRequests() {
  try {
    const list = JSON.parse(localStorage.getItem('chitplay.requests.received') || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveReceivedRequests(list) {
  try {
    localStorage.setItem('chitplay.requests.received', JSON.stringify(list));
  } catch {}
}

export function getSentRequests() {
  try {
    const list = JSON.parse(localStorage.getItem('chitplay.requests.sent') || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveSentRequests(list) {
  try {
    localStorage.setItem('chitplay.requests.sent', JSON.stringify(list));
  } catch {}
}

export function clearSentRequest(targetCpid, targetUid) {
  try {
    const sent = getSentRequests().filter(r =>
      !((targetCpid && r.cpid === targetCpid) || (targetUid && r.uid === targetUid))
    );
    saveSentRequests(sent);
  } catch {}
}

export function getFriendsPrivacy() {
  return 'private';
}

export function setFriendsPrivacy() {
  try {
    localStorage.setItem('chitplay.privacy.friends', 'private');
  } catch {}
}

export function getMutualFriends(otherFriendsList) {
  const myFriends = getLocalFriends();
  if (!Array.isArray(otherFriendsList) || !otherFriendsList.length) return [];
  const otherCpids = new Set(otherFriendsList.map(f => f.cpid));
  return myFriends.filter(f => otherCpids.has(f.cpid));
}

/** Get my own profile payload to share with peers */
export function getMyPayload() {
  const a = account();
  return {
    cpid: a?.id || '',
    uid: a?.uid || a?.id || '',
    name: profile.name || 'Player',
    photo: getPhoto() || '',
    gender: a?.gender || 'm',
    country: a?.country || 'IN',
    age: a?.age || 18,
    privacy: getFriendsPrivacy(),
    friendsCount: getLocalFriends().length,
  };
}

function getPeerToken() {
  let t = '';
  try {
    t = localStorage.getItem('chitplay.peer.token') || '';
    if (!t) {
      t = 'cp_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('chitplay.peer.token', t);
    }
  } catch {
    t = 'cp_default_' + Date.now();
  }
  return t;
}

/** Initialize PeerJS Node for this player */
export async function initPeerSocial() {
  const a = account();
  if (!a || !a.id) return null;
  if (peerInstance && !peerInstance.destroyed && myCpid === a.id) return peerInstance;

  myCpid = a.id;
  try {
    const Peer = await loadPeer();
    const peerId = PREFIX + a.id;
    const p = new Peer(peerId, {
      token: getPeerToken(),
      debug: 0,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' },
          { urls: 'stun:stun.relay.metered.ca:80' },
          {
            urls: 'turn:standard.relay.metered.ca:80',
            username: 'openrelayproject',
            credential: 'openrelayproject'
          },
          {
            urls: 'turn:standard.relay.metered.ca:443',
            username: 'openrelayproject',
            credential: 'openrelayproject'
          },
          {
            urls: 'turn:standard.relay.metered.ca:443?transport=tcp',
            username: 'openrelayproject',
            credential: 'openrelayproject'
          }
        ]
      }
    });

    p.on('open', (id) => {
      console.log('[peer-social] Connected to broker with ID:', id);
      try { pruneChatRetention(); } catch {}
      emit('ready', { peerId: id, cpid: a.id });
    });

    p.on('connection', (conn) => {
      handleConnection(conn);
    });

    p.on('disconnected', () => {
      try { p.reconnect(); } catch {}
    });

    p.on('error', (err) => {
      console.warn('[peer-social] Peer error:', err?.type || err?.message);
      if (err?.type === 'unavailable-id') {
        setTimeout(() => {
          try { p.destroy(); } catch {}
          peerInstance = null;
          initPeerSocial();
        }, 1500);
      }
    });

    window.addEventListener('beforeunload', () => {
      try { p.destroy(); } catch {}
    });

    peerInstance = p;
    return p;
  } catch (e) {
    console.warn('[peer-social] init failed:', e);
    return null;
  }
}

function handleConnection(conn) {
  if (conn.peer && conn.peer.startsWith(PREFIX)) {
    const peerCpid = conn.peer.replace(PREFIX, '');
    activeConns.set(peerCpid, conn);
    peerLastSeen.set(peerCpid, Date.now());
    emit('peer-presence', { cpid: peerCpid, online: true });
  }
  conn.on('data', (data) => {
    if (!data || typeof data !== 'object') return;
    if (data.from?.cpid) {
      activeConns.set(data.from.cpid, conn);
      peerLastSeen.set(data.from.cpid, Date.now());
      emit('peer-presence', { cpid: data.from.cpid, online: true });
    }
    handleIncomingData(data, conn);
  });
  conn.on('close', () => {
    for (const [cpid, c] of activeConns.entries()) {
      if (c === conn) activeConns.delete(cpid);
    }
  });
}

function handleIncomingData(data, conn) {
  const t = data.t;
  const from = data.from; // sender payload

  if (from?.cpid) {
    peerLastSeen.set(from.cpid, Date.now());
    if (conn) activeConns.set(from.cpid, conn);
  }

  // Check if I have blocked this user
  if (from?.cpid && isUserBlocked(from.cpid) && t !== 'USER_UNBLOCKED') {
    return;
  }

  // Handle Block / Unblock signaling
  if (t === 'USER_BLOCKED') {
    if (from?.cpid) {
      try { localStorage.setItem(`chitplay.blocked_by.${from.cpid}`, '1'); } catch {}
      emit('blocked-by-user', { from });
    }
    return;
  }

  if (t === 'USER_UNBLOCKED') {
    if (from?.cpid) {
      try { localStorage.removeItem(`chitplay.blocked_by.${from.cpid}`); } catch {}
      emit('unblocked-by-user', { from });
    }
    return;
  }

  // Handle Challenge Accepted / Declined signaling
  if (t === 'CHALLENGE_ACCEPTED') {
    emit('challenge-accepted', { slug: data.slug, code: data.code, from });
    // Host auto-enters the room!
    try {
      setTimeout(() => {
        location.href = `/play/?game=${encodeURIComponent(data.slug)}&mode=nearby&party=1&room=${data.code}`;
      }, 300);
    } catch {}
    return;
  }

  if (t === 'CHALLENGE_DECLINED') {
    emit('challenge-declined', { slug: data.slug, code: data.code, from });
    return;
  }

  if (from?.cpid) {
    try {
      if (from.photo) {
        localStorage.setItem(`chitplay.avatar.cache.${from.cpid}`, from.photo);
        if (from.uid) localStorage.setItem(`chitplay.avatar.cache.${from.uid}`, from.photo);
      }
      if (from.name && from.name !== 'Player') {
        localStorage.setItem(`chitplay.name.cache.${from.cpid}`, from.name);
        if (from.uid) localStorage.setItem(`chitplay.name.cache.${from.uid}`, from.name);
      }
      if (from.country) {
        localStorage.setItem(`chitplay.country.cache.${from.cpid}`, from.country);
      }
      if (from.gender) {
        localStorage.setItem(`chitplay.gender.cache.${from.cpid}`, from.gender);
      }
      if (Number(from.age) > 0) {
        const freshAge = Number(from.age);
        const pk = `chitplay.profile.cache.${from.cpid}`;
        const curP = JSON.parse(localStorage.getItem(pk) || 'null') || {};
        const prevAge = Number(curP.age || 0);
        localStorage.setItem(pk, JSON.stringify({ ...curP, age: freshAge }));
        if (from.uid && !/^CP\d{8}$/i.test(String(from.uid))) {
          const pkU = `chitplay.profile.cache.${from.uid}`;
          const curU = JSON.parse(localStorage.getItem(pkU) || 'null') || {};
          localStorage.setItem(pkU, JSON.stringify({ ...curU, age: freshAge }));
        }
        const fl = getLocalFriends();
        let flCh = false;
        for (const f of fl) {
          if ((from.cpid && f.cpid === from.cpid) || (from.uid && f.uid === from.uid)) {
            if (Number(f.age || 0) !== freshAge) { f.age = freshAge; flCh = true; }
          }
        }
        if (flCh) saveLocalFriends(fl);
        if (prevAge !== freshAge) {
          window.dispatchEvent(new CustomEvent('chitplay:profile-refreshed', {
            detail: { cpid: from.cpid, uid: from.uid || '', name: from.name, photo: from.photo, country: from.country, gender: from.gender, age: freshAge }
          }));
        }
      }
    } catch {}
  }

  // 0. HEARTBEAT / PING / PONG
  if (t === 'PING') {
    try { conn.send({ t: 'PONG', from: getMyPayload(), at: Date.now() }); } catch {}
    return;
  }
  if (t === 'PONG') {
    if (from?.cpid) {
      peerLastSeen.set(from.cpid, Date.now());
      emit('peer-presence', { cpid: from.cpid, online: true });
    }
    return;
  }

  // 1. FRIEND REQUEST
  if (t === 'FRIEND_REQUEST') {
    const reqs = getReceivedRequests();
    if (!reqs.some(r => r.cpid === from.cpid)) {
      reqs.unshift({
        cpid: from.cpid,
        uid: from.uid || from.cpid,
        name: from.name,
        photo: from.photo || '',
        gender: from.gender || 'm',
        country: from.country || 'IN',
        at: data.at || Date.now(),
      });
      saveReceivedRequests(reqs);
    }
    try { audioManager.play('select'); } catch {}
    emit('friend-request-received', from);
    return;
  }

  // 2. FRIEND ACCEPTED
  if (t === 'FRIEND_ACCEPTED') {
    const flist = getLocalFriends();
    if (!flist.some(f => f.cpid === from.cpid)) {
      flist.unshift({
        cpid: from.cpid,
        uid: from.uid || from.cpid,
        name: from.name,
        photo: from.photo || '',
        gender: from.gender || 'm',
        country: from.country || 'IN',
        status: 'Online',
      });
      saveLocalFriends(flist);
    }
    // Remove from sent requests
    const sent = getSentRequests().filter(r => r.cpid !== from.cpid);
    saveSentRequests(sent);
    try { audioManager.play('victory'); } catch {}
    emit('friend-request-accepted', from);
    return;
  }

  // 3. CHAT MESSAGE
  if (t === 'CHAT_MESSAGE') {
    const msg = data.msg;
    if (!msg || !msg.from || msg.from === myCpid) return;
    const rawTxt = String(msg.text || '');
    const isGamePkt = rawTxt.includes('[CHALLENGE:') || rawTxt.includes('[ROOM_INVITE:') || rawTxt.includes('[ROOM_ACCEPT:') || rawTxt.includes('[GIFT:');
    // Two-way Under-18 Safety Guard: allow 1v1 Game Challenges & Rewarded Gifts for all ages, block free-text chat if either side is under 18
    const receiverMinor = !canChat(account());
    const senderMinor = Number(from?.age) > 0 && Number(from.age) < 18;
    if (!isGamePkt && (receiverMinor || senderMinor)) {
      if (receiverMinor) {
        try { conn.send({ t: 'PONG', from: getMyPayload(), at: Date.now() }); } catch {}
      }
      return;
    }
    const targetCpid = from?.cpid || msg.from;
    try {
      if (from?.name) {
        if (targetCpid) localStorage.setItem(`chitplay.name.cache.${targetCpid}`, from.name);
        if (from.uid && !/^CP\d{8}$/i.test(String(from.uid))) localStorage.setItem(`chitplay.name.cache.${from.uid}`, from.name);
      }
      if (from?.photo) {
        if (targetCpid) localStorage.setItem(`chitplay.avatar.cache.${targetCpid}`, from.photo);
        if (from.uid && !/^CP\d{8}$/i.test(String(from.uid))) localStorage.setItem(`chitplay.avatar.cache.${from.uid}`, from.photo);
      }
      if (from?.name || from?.photo || from?.country || from?.gender || from?.age) {
        const fl = getLocalFriends();
        let ch = false;
        for (const f of fl) {
          if ((targetCpid && f.cpid === targetCpid) || (from.uid && f.uid === from.uid)) {
            if (from.name) f.name = from.name;
            if (from.photo) f.photo = from.photo;
            if (from.country) f.country = from.country;
            if (from.gender) f.gender = from.gender;
            if (from.age) f.age = from.age;
            ch = true;
          }
        }
        if (ch) saveLocalFriends(fl);
      }
    } catch {}
    const cacheKey = `chitplay.chat.cache.${targetCpid}`;
    let msgs = [];
    try { msgs = JSON.parse(localStorage.getItem(cacheKey) || '[]'); } catch {}
    if (!msgs.some(m => m.id === msg.id || (m.from === msg.from && m.text === msg.text && Math.abs((m.at?.toMillis ? m.at.toMillis() : (typeof m.at === 'number' ? m.at : 0)) - (msg.at || 0)) < 2000))) {
      msgs.push(msg);
      localStorage.setItem(cacheKey, JSON.stringify(msgs.slice(-60)));
      if (from?.uid && from.uid !== targetCpid) {
        localStorage.removeItem(`chitplay.chat.cache.${from.uid}`);
      }
    }
    // Update touch time & unhide conversation
    try {
      localStorage.setItem(`chitplay.chat.touch.${targetCpid}`, String(Date.now()));
      unhideConversation(targetCpid);
      if (from?.uid) unhideConversation(from.uid);
      const isOpen = window.__chitplay_active_chat === targetCpid || window.__chitplay_active_chat === from?.uid;
      if (!isOpen) {
        incChatUnread(targetCpid);
      }
      // Send delivery/read receipt back to sender immediately
      sendPeerChatAck(targetCpid, isOpen ? 'read' : 'delivered', msg.id).catch(() => {});
    } catch {}
    try { audioManager.play('select'); } catch {}
    emit('chat-message', { msg, sender: from });
    return;
  }

  // 3b. CHAT DELIVERY / READ ACK
  if (t === 'CHAT_ACK') {
    const { kind, mid, fromCpid, at } = data;
    const senderCpid = from?.cpid || fromCpid;
    if (senderCpid && senderCpid !== myCpid) {
      try {
        const cacheKey = `chitplay.chat.cache.${senderCpid}`;
        const msgs = JSON.parse(localStorage.getItem(cacheKey) || '[]');
        let updated = false;
        const rank = { pending: 0, sent: 1, delivered: 2, read: 3 };
        const targetRank = rank[kind] || 2;
        const myUid = account()?.uid;
        for (const m of msgs) {
          const isOurs = m.from === myCpid || (myUid && m.from === myUid) || m.from === 'me';
          if (!isOurs) continue;
          const curRank = rank[m.status || 'sent'] || 1;
          if (curRank >= targetRank) continue;
          const mt = m.at?.toMillis ? m.at.toMillis() : (typeof m.at === 'number' ? m.at : 0);
          if (!mid || m.id === mid || (at && mt <= (at + 5000))) {
            m.status = kind;
            updated = true;
          }
        }
        if (updated) localStorage.setItem(cacheKey, JSON.stringify(msgs));
      } catch {}
      emit('chat-ack', { cpid: senderCpid, kind, mid, at });
    }
    return;
  }

  // 4. CHAT DELETE (Delete for everyone)
  if (t === 'CHAT_DELETE') {
    const { mid, fromCpid } = data;
    const cacheKey = `chitplay.chat.cache.${fromCpid}`;
    let msgs = [];
    try { msgs = JSON.parse(localStorage.getItem(cacheKey) || '[]'); } catch {}
    const m = msgs.find(x => x.id === mid);
    if (m) {
      m.text = '🗑️ This message was deleted';
      localStorage.setItem(cacheKey, JSON.stringify(msgs));
    }
    emit('chat-delete', { mid, fromCpid });
    return;
  }

  // 5. VIRTUAL GIFT
  if (t === 'GIFT_SENT') {
    const { gift, creditCoins, txId } = data;
    if (gift) {
      import('./profile-modal.js?v=20261124-0040').then(pm => {
        pm.creditIncomingGift({
          txId: txId || `p2p_${gift.id}_${from?.cpid || ''}_${data.at || Date.now()}`,
          gift,
          creditCoins: creditCoins ?? gift.coins ?? 100,
          fromName: from?.name || 'Friend',
          skipShowcase: !!(data.inGame || gift.inGame),
        });
      }).catch(() => recordReceivedGift('me', gift));
      try { audioManager.play('victory'); } catch {}
      emit('gift-received', { gift, sender: from, creditCoins });
    }
    return;
  }

  // 6. QUERY FRIENDS INFO (for mutual calculation — always private)
  if (t === 'QUERY_FRIENDS_INFO') {
    const myFriends = getLocalFriends();
    conn.send({
      t: 'REPLY_FRIENDS_INFO',
      privacy: 'private',
      friendsCount: myFriends.length,
      friendsList: myFriends.map(f => ({ cpid: f.cpid })),
    });
    return;
  }
}

/** Connect to peer via PeerJS */
async function getOrConnectPeer(targetCpid) {
  if (activeConns.has(targetCpid) && activeConns.get(targetCpid).open) {
    return activeConns.get(targetCpid);
  }
  const Peer = await loadPeer();
  const a = account();
  if (!peerInstance || peerInstance.destroyed) await initPeerSocial();
  if (peerInstance?.disconnected) {
    try { peerInstance.reconnect(); } catch {}
  }
  if (!peerInstance) throw new Error('PeerJS not ready');

  return new Promise((resolve, reject) => {
    const conn = peerInstance.connect(PREFIX + targetCpid, { reliable: true });
    const timer = setTimeout(() => {
      resolve(null); // Timeout: peer might be offline, still return null smoothly
    }, 1200);

    conn.on('open', () => {
      clearTimeout(timer);
      activeConns.set(targetCpid, conn);
      resolve(conn);
    });
    conn.on('data', (d) => handleIncomingData(d, conn));
    conn.on('error', (err) => {
      clearTimeout(timer);
      resolve(null);
    });
  });
}

/** Send Friend Request */
export async function sendPeerFriendRequest(targetCpid, targetUid = null) {
  const me = getMyPayload();
  const sent = getSentRequests();
  if (!sent.some(r => r.cpid === targetCpid)) {
    sent.push({ cpid: targetCpid, uid: targetUid || targetCpid, at: Date.now() });
    saveSentRequests(sent);
  }

  // Connect & send directly to target phone
  const conn = await getOrConnectPeer(targetCpid);
  if (conn) {
    conn.send({
      t: 'FRIEND_REQUEST',
      from: me,
      at: Date.now(),
    });
  }
  return true;
}

/** Accept Friend Request */
export function acceptPeerFriendRequest(targetCpid, person) {
  const me = getMyPayload();
  // 1. Add to local friends immediately
  const flist = getLocalFriends();
  if (!flist.some(f => f.cpid === targetCpid)) {
    flist.unshift({
      cpid: targetCpid,
      uid: person?.uid || targetCpid,
      name: person?.name || 'Friend',
      photo: person?.photo || '',
      gender: person?.gender || 'm',
      country: person?.country || 'IN',
      status: 'Online',
    });
    saveLocalFriends(flist);
  }
  // 2. Remove from received requests immediately
  const reqs = getReceivedRequests().filter(r => r.cpid !== targetCpid);
  saveReceivedRequests(reqs);

  // 3. Emit local event immediately so UI updates without lag
  emit('friend-request-accepted', person || { cpid: targetCpid });

  // 4. Notify peer asynchronously
  getOrConnectPeer(targetCpid).then(conn => {
    if (conn) {
      conn.send({
        t: 'FRIEND_ACCEPTED',
        from: me,
        at: Date.now(),
      });
    }
  }).catch(() => {});

  return true;
}

export function isPeerOnline(cpid) {
  if (!cpid) return false;
  const isConnOpen = activeConns.has(cpid) && activeConns.get(cpid).open;
  const isRecentlySeen = (Date.now() - (peerLastSeen.get(cpid) || 0)) < 600000;
  return Boolean(isConnOpen || isRecentlySeen);
}

export async function checkPeerOnline(targetCpid) {
  if (isPeerOnline(targetCpid)) return true;
  const conn = await getOrConnectPeer(targetCpid);
  if (conn && conn.open) {
    try { conn.send({ t: 'PING', from: getMyPayload(), at: Date.now() }); } catch {}
    return true;
  }
  return false;
}

/** Decline Friend Request */
export function declinePeerFriendRequest(targetCpid) {
  const reqs = getReceivedRequests().filter(r => r.cpid !== targetCpid);
  saveReceivedRequests(reqs);
  return true;
}

/** Send Instant Chat Message */
export async function sendPeerChatMessage(targetCpid, text, msgObj) {
  if (!navigator.onLine) return false;
  const me = getMyPayload();
  const conn = await getOrConnectPeer(targetCpid);
  if (conn && conn.open) {
    conn.send({
      t: 'CHAT_MESSAGE',
      msg: msgObj,
      from: me,
    });
    return true;
  }
  return false;
}

/** Send delivery/read ack back to sender */
export async function sendPeerChatAck(targetCpid, kind = 'delivered', mid = null) {
  if (!targetCpid || !navigator.onLine) return false;
  const conn = await getOrConnectPeer(targetCpid);
  if (conn && conn.open) {
    conn.send({
      t: 'CHAT_ACK',
      kind,
      mid,
      fromCpid: myCpid,
      at: Date.now(),
      from: getMyPayload(),
    });
    return true;
  }
  return false;
}

/** Delete Chat Message for Everyone */
export async function deletePeerChatMessage(targetCpid, mid) {
  const conn = await getOrConnectPeer(targetCpid);
  if (conn) {
    conn.send({
      t: 'CHAT_DELETE',
      mid,
      fromCpid: myCpid,
    });
  }
  return true;
}

/** Send Gift with Coin Deduction */
export async function sendPeerGift(targetCpid, gift, opts = {}) {
  const me = getMyPayload();
  if (!opts.skipSpend) {
    if (!profile.spend(gift.coins, { reason: 'Gift Sent', peer: targetCpid })) {
      return { ok: false, reason: 'coins' };
    }
  }
  const conn = await getOrConnectPeer(targetCpid);
  if (conn && conn.open) {
    conn.send({
      t: 'GIFT_SENT',
      gift,
      creditCoins: opts.creditCoins ?? gift.coins ?? 100,
      txId: opts.txId || `g_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      inGame: !!(opts.inGame || gift.inGame),
      at: Date.now(),
      from: me,
    });
  }
  return { ok: true };
}

/** Accept Game Challenge: notifies challenger and auto-navigates */
export async function acceptPeerChallenge(targetCpid, slug, code) {
  const me = getMyPayload();
  const conn = await getOrConnectPeer(targetCpid);
  if (conn) {
    conn.send({
      t: 'CHALLENGE_ACCEPTED',
      slug,
      code,
      from: me,
      at: Date.now(),
    });
  }
  // Auto enter game room for the accepting player!
  setTimeout(() => {
    location.href = `/play/?game=${encodeURIComponent(slug)}&join=${code}&auto=1`;
  }, 250);
  return true;
}

/** Decline Game Challenge */
export async function declinePeerChallenge(targetCpid, slug, code) {
  const me = getMyPayload();
  const conn = await getOrConnectPeer(targetCpid);
  if (conn) {
    conn.send({
      t: 'CHALLENGE_DECLINED',
      slug,
      code,
      from: me,
      at: Date.now(),
    });
  }
  return true;
}
