/**
 * Friends, in the Android app: find a player by ChitPlay ID, send and answer friend requests, and see
 * your friends with who is online right now. Opens as a sheet over the hub (hub.css .hub-sheet).
 * The data and its rules are on the server (app/firebase.js, chitplay-android/firebase/firestore.rules).
 */
import { account, flagOf, genderMark } from './account.js?v=20261120-0817';
import { profile } from '../persistence/profile-store.js?v=20261120-0817';
import { showChitPlayConfirm } from './dialog-confirm.js';

const server = () => import('./firebase.js?v=20261120-0817');

function h(tag, props = {}, kids = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(c => c != null && c !== false && e.append(c instanceof Node ? c : document.createTextNode(String(c))));
  return e;
}
/** Name with the country flag and the ♂/♀ mark, as everywhere in ChitPlay. */
function who(p) {
  const m = genderMark(p.gender);
  return h('span', { class: 'hub-fr__who' }, [
    h('strong', {}, [`${flagOf(p.country)} ${p.name || 'Player'} `, h('span', { style: `color:${m.color}`, 'aria-label': m.label }, [m.icon])]),
    h('small', {}, [p.cpid || '']),
  ]);
}
const STATE = { online: ['🟢', 'Online'], playing: ['🎮', 'Playing'], offline: ['⚪', 'Offline'] };

const friendUids = (fb) => new Promise((resolve) => {
  let stop = () => {};
  stop = fb.watchFriends((uids) => { stop(); resolve(uids); });
});

/** A real player's public profile with social and safety actions. */
export async function openPlayerProfile(person) {
  const mine = account();
  if (!mine || !person?.uid) return;
  const mark = genderMark(person.gender);
  const status = h('p', { class: 'hub-sheet__note', role: 'status' });
  const close = () => sheet.remove();
  let fb;
  try { fb = await server(); if (!fb.currentUser()) await fb.ready(); } catch {
    fb = null;
  }
  const chat = h('button', { type: 'button', class: 'hub-onb__guest', onclick: () => {
    close();
    import('./chat.js?v=20261120-0817').then(c => c.openChat(person));
  } }, ['💬 Message']);
  const invite = h('button', { type: 'button', class: 'hub-onb__email', onclick: async () => {
    const text = `Join me on ChitPlay! Find me with ID ${mine.id}`;
    try { if (navigator.share) await navigator.share({ title: 'Play on ChitPlay', text }); else await navigator.clipboard.writeText(text); status.textContent = '✓ Invite ready'; } catch {}
  } }, ['🎮 Invite to play']);
  const remove = h('button', { type: 'button', class: 'hub-player__action', onclick: async () => {
    if (!fb) return;
    const ok = await showChitPlayConfirm({
      title: `Remove ${person.name}?`,
      text: 'Remove this person from your friends list?',
      icon: '👋',
      confirmText: 'Remove Friend',
    });
    if (!ok) return;
    remove.disabled = true;
    try { await fb.unfriend(person.uid); status.textContent = 'Friend removed.'; setTimeout(close, 500); } catch { remove.disabled = false; status.textContent = 'Could not remove friend.'; }
  } }, ['Remove friend']);
  const block = h('button', { type: 'button', class: 'hub-player__action hub-player__action--danger', onclick: async () => {
    if (!fb) return;
    const ok = await showChitPlayConfirm({
      title: `Block ${person.name}?`,
      text: 'They will not be able to message or send requests to you.',
      icon: '⛔',
      confirmText: 'Block Player',
      danger: true,
    });
    if (!ok) return;
    block.disabled = true;
    try { await fb.block(person.uid); await fb.unfriend(person.uid).catch(() => {}); close(); } catch { block.disabled = false; status.textContent = 'Could not block player.'; }
  } }, ['⛔ Block']);
  const report = h('button', { type: 'button', class: 'hub-player__action hub-player__action--danger', onclick: async () => {
    if (!fb) { status.textContent = 'Report needs an internet connection.'; return; }
    report.disabled = true;
    try { await fb.report(person.uid, 'other', 'Profile report'); status.textContent = '✓ Report sent privately to ChitPlay.'; } catch { report.disabled = false; status.textContent = 'Report not sent.'; }
  } }, ['🚩 Report']);
  const sheet = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${person.name}'s profile`, onclick: e => { if (e.target === sheet) close(); } }, [
    h('div', { class: 'hub-sheet__box hub-player' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', { class: 'hub-player__avatar', 'aria-hidden': 'true' }, [(person.name || 'P')[0].toUpperCase()]),
        h('div', { class: 'hub-sheet__who' }, [
          h('strong', { class: 'hub-league__title' }, [`${flagOf(person.country)} ${person.name} `, h('span', { style: `color:${mark.color}` }, [mark.icon])]),
          h('small', { class: 'hub-sheet__note' }, [person.cpid || 'ChitPlay player']),
        ]),
        h('button', { type: 'button', class: 'hub-sheet__x', 'aria-label': 'Close', onclick: close }, ['✕']),
      ]),
      h('div', { class: 'hub-profile__facts' }, [
        h('span', {}, [`${flagOf(person.country)} ${person.country || 'Country not set'}`]),
        h('span', {}, ['ChitPlay profile']),
      ]),
      h('div', { class: 'hub-fr__row' }, [chat, invite]),
      status,
      h('section', { class: 'hub-pblock' }, [
        h('h3', { class: 'hub-pblock__title' }, ['Player controls']),
        h('div', { class: 'hub-player__actions' }, [remove, block, report]),
      ]),
    ]),
  ]);
  document.body.append(sheet);
}

/** Social inbox: conversations with friends and the last ten real opponents met in games. */
export async function openChatInbox() {
  const a = account();
  if (!a) return;
  const status = h('p', { class: 'hub-sheet__note' }, ['Loading conversations…']);
  const chatsBox = h('div', { class: 'hub-fr__list' });
  const recentBox = h('div', { class: 'hub-fr__list' });
  const close = () => sheet.remove();
  const sheet = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Chats', onclick: (e) => { if (e.target === sheet) close(); } }, [
    h('div', { class: 'hub-sheet__box' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', { class: 'hub-sheet__who' }, [h('strong', { class: 'hub-league__title' }, ['💬 Chats']), h('small', { class: 'hub-sheet__note' }, ['Friends and people you played with'])]),
        h('button', { type: 'button', class: 'hub-sheet__x', 'aria-label': 'Close', onclick: close }, ['✕']),
      ]),
      status,
      h('section', { class: 'hub-pblock' }, [
        h('h3', { class: 'hub-pblock__title' }, ['Your conversations']),
        chatsBox,
      ]),
      h('section', { class: 'hub-pblock' }, [
        h('h3', { class: 'hub-pblock__title' }, ['Recently played', h('small', {}, ['Last 10 players'])]),
        recentBox,
      ]),
      h('button', { type: 'button', class: 'hub-more', onclick: () => { close(); openFriends(); } }, ['👥 Find and manage friends']),
    ]),
  ]);
  document.body.append(sheet);

  let fb;
  try { fb = await server(); if (!fb.currentUser()) await fb.ready(); } catch { status.textContent = 'No internet: chats need a connection.'; return; }
  if (!fb.currentUser()) { status.textContent = 'Not signed in yet. Try again.'; return; }

  const [uids, blocked] = await Promise.all([friendUids(fb), fb.blockedIds().catch(() => [])]);
  const friendSet = new Set(uids);
  const blockedSet = new Set(blocked);
  const friends = (await Promise.all(uids.map(uid => fb.userById(uid).catch(() => null)))).filter(Boolean);
  const withMessages = await Promise.all(friends.map(async p => ({ person: p, last: await fb.lastMessage(p.uid).catch(() => null) })));
  withMessages.sort((a, b) => (b.last?.at?.toMillis?.() || 0) - (a.last?.at?.toMillis?.() || 0));
  chatsBox.replaceChildren(...(withMessages.length ? withMessages.map(({ person: p, last }) => h('button', {
    type: 'button', class: 'hub-chatrow', onclick: () => import('./chat.js?v=20261120-0817').then(c => c.openChat(p)),
  }, [
    who(p),
    h('span', { class: 'hub-chatrow__preview' }, [last?.text || 'Start a conversation']),
    h('span', { class: 'hub-fr__chat', 'aria-hidden': 'true' }, ['›']),
  ])) : [h('p', { class: 'hub-sheet__note' }, ['No conversations yet. Open Recently played or add a friend.'])]));

  const recent = profile.recentRivals(10);
  const recentCards = await Promise.all(recent.map(async r => {
    let p = null;
    if (r.cpid) p = await fb.findByCpid(r.cpid).catch(() => null);
    const fallback = { name: r.name, cpid: r.cpid || '', country: r.country || a.country, gender: r.gender || 'm' };
    const person = p || fallback;
    const action = h('button', { type: 'button', class: 'hub-fr__yes' }, [p && friendSet.has(p.uid) ? 'Chat' : p ? 'Add friend' : 'No account']);
    action.disabled = !p || blockedSet.has(p.uid);
    action.addEventListener('click', async () => {
      if (!p) return;
      if (friendSet.has(p.uid)) { import('./chat.js?v=20261120-0817').then(c => c.openChat(p)); return; }
      action.disabled = true;
      try {
        await fb.sendRequest(p.uid, { name: profile.name, cpid: a.id, gender: a.gender, country: a.country });
        action.textContent = '✓ Sent';
        status.textContent = `Friend request sent to ${p.name}.`;
      } catch { action.disabled = false; status.textContent = 'Could not send that request.'; }
    });
    return h('div', { class: 'hub-fr__item' }, [who(person), action]);
  }));
  recentBox.replaceChildren(...(recentCards.length ? recentCards : [h('p', { class: 'hub-sheet__note' }, ['Play an online or nearby game and recent opponents will appear here.'])]));
  status.textContent = '';
}

/** The friends sheet. */
export async function openFriends() {
  const a = account();
  if (!a) return;
  const stops = [];
  const close = () => { stops.forEach(s => { try { s(); } catch { /* fine */ } }); sheet.remove(); };
  const status = h('p', { class: 'hub-sheet__note' });
  const search = h('input', { class: 'hub-onb__input', placeholder: 'Friend’s ID, like CP12345678', 'aria-label': 'Friend’s ChitPlay ID', autocapitalize: 'characters', maxlength: '12' });
  const found = h('div', { class: 'hub-fr__found' });
  const incomingBox = h('div', { class: 'hub-fr__list' });
  const friendsBox = h('div', { class: 'hub-fr__list' });
  const outgoingBox = h('div', { class: 'hub-fr__list' });
  const section = (title, box) => h('section', { class: 'hub-pblock' }, [h('h3', { class: 'hub-pblock__title' }, [title]), box]);
  const invite = async () => {
    const text = `Play with me on ChitPlay! My ID is ${a.id}`;
    try { if (navigator.share) await navigator.share({ title: 'ChitPlay', text }); else { await navigator.clipboard.writeText(text); status.textContent = '✓ Invite copied'; } } catch { /* closed */ }
  };
  const sheet = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Friends', onclick: (e) => { if (e.target === sheet) close(); } }, [
    h('div', { class: 'hub-sheet__box' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', { class: 'hub-sheet__who' }, [h('strong', { class: 'hub-league__title' }, ['👥 Friends']), h('small', { class: 'hub-sheet__note' }, [`Your ID: ${a.id}`])]),
        h('button', { type: 'button', class: 'hub-sheet__x', 'aria-label': 'Close', onclick: close }, ['✕']),
      ]),
      h('div', { class: 'hub-fr__row' }, [
        h('button', { type: 'button', class: 'hub-onb__email', onclick: async () => { try { await navigator.clipboard.writeText(a.id); status.textContent = '✓ ID copied'; } catch { /* fine */ } } }, ['📋 Copy my ID']),
        h('button', { type: 'button', class: 'hub-onb__guest', onclick: invite }, ['📨 Invite']),
      ]),
      h('div', { class: 'hub-fr__row' }, [search, h('button', { type: 'button', class: 'hub-onb__guest hub-fr__find', onclick: () => find() }, ['Find'])]),
      found,
      status,
      section('📥 Requests for you', incomingBox),
      section('⭐ Your friends', friendsBox),
      section('📤 Requests you sent', outgoingBox),
    ]),
  ]);
  document.body.append(sheet);

  let fb;
  try { fb = await server(); } catch { status.textContent = 'No internet: friends need a connection.'; return; }
  if (!fb.currentUser()) { await fb.ready(); }
  if (!fb.currentUser()) { status.textContent = 'Signing you in… try again in a moment.'; return; }
  const mine = { name: profile.name, cpid: a.id, gender: a.gender, country: a.country };
  stops.push(fb.watchRequests(r => {
    if (r) paintRequests();
  }));

  // the lists: requests (asked when opened and after each answer), friends (kept live), with presence
  async function paintRequests() {
    let r;
    try { r = await fb.requests(); } catch { status.textContent = 'No internet: friends need a connection.'; return; }
    incomingBox.replaceChildren(...(r.incoming.length ? r.incoming.map(q => h('div', { class: 'hub-fr__item' }, [
      who(q),
      h('button', { type: 'button', class: 'hub-fr__yes', onclick: async (e) => { e.currentTarget.disabled = true; try { await fb.accept(q.from); status.textContent = `✓ You and ${q.name} are friends now`; } catch { status.textContent = 'Could not accept. Try again.'; } paintRequests(); } }, ['Accept']),
      h('button', { type: 'button', class: 'hub-fr__no', 'aria-label': `Decline ${q.name}`, onclick: async () => { await fb.decline(q.from).catch(() => {}); paintRequests(); } }, ['✕']),
    ])) : [h('p', { class: 'hub-sheet__note' }, ['No new requests.'])]));
    outgoingBox.replaceChildren(...(r.outgoing.length ? await Promise.all(r.outgoing.map(async (q) => {
      const p = await fb.userById(q.to).catch(() => null);
      return h('div', { class: 'hub-fr__item' }, [who(p || { name: 'Player' }), h('small', { class: 'hub-fr__state' }, ['Waiting']),
        h('button', { type: 'button', class: 'hub-fr__no', 'aria-label': 'Cancel request', onclick: async () => { await fb.cancelRequest(q.to).catch(() => {}); paintRequests(); } }, ['✕'])]);
    })) : [h('p', { class: 'hub-sheet__note' }, ['None.'])]));
  }
  let stopPresence = () => {};
  stops.push(fb.watchFriends(async (uids) => {
    stopPresence();
    if (!uids.length) { friendsBox.replaceChildren(h('p', { class: 'hub-sheet__note' }, ['No friends yet. Share your ID or find a friend by theirs.'])); return; }
    const people = (await Promise.all(uids.map(u => fb.userById(u).catch(() => null)))).filter(Boolean);
    const dots = new Map();
    friendsBox.replaceChildren(...people.map((p) => {
      const dot = h('small', { class: 'hub-fr__state' }, ['⚪ Offline']);
      dots.set(p.uid, dot);
      return h('div', { class: 'hub-fr__item hub-fr__item--tap', role: 'button', tabindex: '0', 'aria-label': `Open ${p.name}'s profile`, onclick: () => openPlayerProfile(p) }, [who(p), dot, h('span', { class: 'hub-fr__chat', 'aria-hidden': 'true' }, ['›'])]);
    }));
    stopPresence = fb.watchPresenceMany?.(people.map(p => p.uid), (states) => {
      for (const p of people) {
        const dot = dots.get(p.uid);
        const s = states?.[p.uid] || { state: 'offline' };
        if (!dot) continue;
        const [icon, word] = STATE[s.state] || STATE.offline;
        dot.textContent = `${icon} ${s.state === 'playing' && s.game ? `Playing ${s.game}` : word}`;
        dot.dataset.state = s.state;
      }
    }) || (() => {});
  }));
  stops.push(() => stopPresence());

  async function find() {
    const id = search.value.trim().toUpperCase();
    found.replaceChildren();
    if (!/^CP\d{8}$/.test(id.replace(/\s+/g, ''))) { status.textContent = 'An ID is CP and 8 numbers, like CP12345678.'; return; }
    status.textContent = 'Looking…';
    let p = null;
    try { p = await fb.findByCpid(id); } catch { status.textContent = 'No internet: try again.'; return; }
    if (!p) { status.textContent = 'Nobody has that ID.'; return; }
    status.textContent = '';
    const meNow = fb.currentUser().uid;
    const btn = h('button', { type: 'button', class: 'hub-fr__yes' }, ['➕ Add friend']);
    if (p.uid === meNow) { btn.textContent = 'That’s you'; btn.disabled = true; }
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try { await fb.sendRequest(p.uid, mine); btn.textContent = '✓ Request sent'; paintRequests(); } catch { btn.disabled = false; status.textContent = 'Could not send. Try again.'; }
    });
    found.replaceChildren(h('div', { class: 'hub-fr__item hub-fr__item--found' }, [who(p), btn]));
  }
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') find(); });
  paintRequests();
}

/** On the hub: say I'm online, and show how many requests are waiting on the 👥 button. */
export async function friendsOnHub(badge) {
  friendsOnHub.badges ||= new Set();
  if (badge) friendsOnHub.badges.add(badge);
  if (friendsOnHub.stop) return;
  try {
    const fb = await server();
    const u = fb.currentUser() || await fb.ready();
    if (!u) return;
    fb.setPresence('online');
    const NOTIF_SEEN_KEY = 'chitplay.notified.reqs.v1';
    const getSeen = () => {
      try { return new Set(JSON.parse(localStorage.getItem(NOTIF_SEEN_KEY) || '[]')); } catch { return new Set(); }
    };
    const saveSeen = (s) => {
      try { localStorage.setItem(NOTIF_SEEN_KEY, JSON.stringify([...s].slice(-120))); } catch {}
    };
    friendsOnHub.stop = fb.watchRequests(r => {
      if (!r) return;
      try {
        const cloudIncoming = (r.incoming || []).map(req => ({
          uid: req.from || req.uid || '',
          from: req.from || req.uid || '',
          cpid: req.cpid || '',
          name: req.name || 'Player',
          gender: req.gender || 'm',
          country: req.country || 'IN',
          photo: req.photo || '',
          at: req.at?.toMillis ? req.at.toMillis() : (Number(req.at) || Date.now()),
        }));
        const cloudOutgoing = (r.outgoing || []).map(req => ({
          uid: req.to || req.uid || '',
          cpid: req.cpid || '',
        }));

        // Sync cloud incoming into both legacy incoming cache AND peer-social received cache
        const prevRec = JSON.parse(localStorage.getItem('chitplay.requests.received') || '[]');
        const mergedRec = [...cloudIncoming];
        for (const p of prevRec) {
          if (!mergedRec.some(m => (p.cpid && m.cpid === p.cpid) || (p.uid && m.uid === p.uid))) {
            mergedRec.push(p);
          }
        }
        localStorage.setItem('chitplay.requests.received', JSON.stringify(mergedRec));
        localStorage.setItem('chitplay.requests.incoming', JSON.stringify(mergedRec));

        // Clean up stale local sent requests that don't actually exist in Firestore outgoing (older than 25s)
        try {
          const prevSent = JSON.parse(localStorage.getItem('chitplay.requests.sent') || '[]');
          const now = Date.now();
          const cleanedSent = prevSent.filter(s => {
            if (!s) return false;
            if (now - (Number(s.at) || 0) < 25000) return true;
            return cloudOutgoing.some(o => (s.uid && o.uid === s.uid) || (s.cpid && o.cpid && o.cpid === s.cpid));
          });
          if (cleanedSent.length !== prevSent.length) {
            localStorage.setItem('chitplay.requests.sent', JSON.stringify(cleanedSent));
          }
        } catch {}

        window.dispatchEvent(new CustomEvent('chitplay:friend-requests-updated', { detail: mergedRec }));

        // Notify ANY incoming Firestore request not yet notified (works even if sent while in-game!)
        const seen = getSeen();
        let changed = false;
        for (const req of cloudIncoming) {
          const k = `req_${req.uid || req.cpid}`;
          if ((req.uid || req.cpid) && !seen.has(k)) {
            seen.add(k);
            changed = true;
            import('./notify.js?v=20261124-0040').then(n => n.notifyFriendEvent({
              kind: 'request',
              name: req.name || 'A player',
              sender: { uid: req.uid, cpid: req.cpid, name: req.name, photo: req.photo || '' },
            })).catch(() => {});
          }
        }
        if (changed) saveSeen(seen);

        // Light up Chats tab alert dot when pending friend requests exist
        const chatDot = document.querySelector('.hub-chat-alert');
        if (chatDot && mergedRec.length > 0) chatDot.hidden = false;
      } catch {}
      friendsOnHub.badges.forEach(b => {
        if (!b.isConnected) { friendsOnHub.badges.delete(b); return; }
        b.textContent = String(r.incoming.length);
        b.hidden = !r.incoming.length;
      });
    });
  } catch { /* offline: nothing to show */ }
}
