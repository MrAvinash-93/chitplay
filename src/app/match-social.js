/**
 * Shared 1v1 Match Social UI:
 *  1) buildOpponentSocialCard(opponent, opts)
 *     - Opponent profile photo + name (tap opens full Gamer Profile)
 *     - Side "💬 Chat" button (opens 1-on-1 chat directly, even at game end or inside invite)
 *     - "➕ Follow / ✓ Following" toggle + "➕ Add Friend / ⏳ Request Sent / ✓ Already Friends" button
 *  2) showRichRematchModal({ game, opponent, kind })
 *     - Displays Game Banner with official Game Logo + Game Name
 *     - Embeds Inviter's Opponent Social Card (photo, name, Chat, Follow, Friend status)
 *     - Glossy Decline / Accept Rematch buttons
 */
import { account, flagOf, genderMark } from './account.js?v=20261124-0040';
import { profile } from '../persistence/profile-store.js?v=20261124-0040';
import { logoSvg, gameIconSvg } from '../arcade/logo.js?v=20261124-0040';
import { portraitSvg } from '../world/character-looks.js?v=20261124-0040';
import {
  initPeerSocial,
  getLocalFriends,
  saveLocalFriends,
  getSentRequests,
  saveSentRequests,
  getReceivedRequests,
  saveReceivedRequests,
  clearSentRequest,
  sendPeerFriendRequest,
  acceptPeerFriendRequest,
} from './peer-social.js?v=20261124-0040';

const FOLLOW_CD_MS = 10 * 60 * 1000;
let _playReqWatcherStarted = false;

function showInlineFriendToast(text) {
  try {
    document.querySelectorAll('.cp-msoc-toast').forEach(el => el.remove());
    const toast = document.createElement('div');
    toast.className = 'cp-msoc-toast';
    toast.textContent = text;
    toast.style.cssText = 'position:fixed; top:max(14px,env(safe-area-inset-top,14px)); left:50%; transform:translateX(-50%); z-index:260; max-width:min(360px,calc(100vw - 28px)); padding:10px 15px; border-radius:14px; background:linear-gradient(135deg,#2d185c,#180c36); border:1.5px solid rgba(255,210,122,0.7); color:#fff; font:800 13px/1.35 system-ui,sans-serif; box-shadow:0 14px 36px rgba(0,0,0,0.62); text-align:center;';
    document.body.append(toast);
    setTimeout(() => { if (document.body.contains(toast)) toast.remove(); }, 3800);
  } catch {}
}

function ensurePlayRequestWatcher() {
  if (_playReqWatcherStarted) return;
  _playReqWatcherStarted = true;
  initPeerSocial().catch(() => {});
  import('./firebase.js?v=20261124-0040').then(async fb => {
    await fb.ready?.();
    if (!fb.currentUser?.()) return;
    const NOTIF_SEEN_KEY = 'chitplay.notified.reqs.v1';
    const getSeen = () => {
      try { return new Set(JSON.parse(localStorage.getItem(NOTIF_SEEN_KEY) || '[]')); } catch { return new Set(); }
    };
    const saveSeen = (s) => {
      try { localStorage.setItem(NOTIF_SEEN_KEY, JSON.stringify([...s].slice(-120))); } catch {}
    };
    fb.watchRequests?.((r) => {
      if (!r) return;
      const incoming = (r.incoming || []).map(req => ({
        uid: req.from || req.uid || '',
        from: req.from || req.uid || '',
        cpid: req.cpid || '',
        name: req.name || 'Player',
        gender: req.gender || 'm',
        country: req.country || 'IN',
        photo: req.photo || '',
        at: req.at?.toMillis ? req.at.toMillis() : (Number(req.at) || Date.now()),
      }));
      const prevRec = getReceivedRequests();
      const merged = [...incoming];
      for (const p of prevRec) {
        if (!merged.some(m => (p.cpid && m.cpid === p.cpid) || (p.uid && m.uid === p.uid))) merged.push(p);
      }
      saveReceivedRequests(merged);
      window.dispatchEvent(new CustomEvent('chitplay:friend-requests-updated', { detail: merged }));

      const seen = getSeen();
      let changed = false;
      for (const req of incoming) {
        const k = `req_${req.uid || req.cpid}`;
        if ((req.uid || req.cpid) && !seen.has(k)) {
          seen.add(k);
          changed = true;
          showInlineFriendToast(`👥 ${req.name} sent you a friend request!`);
          import('./notify.js?v=20261124-0040').then(n => {
            n.playFriendEventSound?.();
            n.notifyFriendEvent?.({ kind: 'request', name: req.name, sender: { uid: req.uid, cpid: req.cpid, name: req.name, photo: req.photo || '' } });
          }).catch(() => {});
        }
      }
      if (changed) saveSeen(seen);
    });
  }).catch(() => {});
}

function h(tag, props = {}, kids = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(c => c != null && c !== false && e.append(c instanceof Node ? c : document.createTextNode(String(c))));
  return e;
}

function fmtCd(ms) {
  const s = Math.max(1, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function liftNewestHubSheet() {
  try {
    const sheets = document.querySelectorAll('.hub-sheet');
    const last = sheets[sheets.length - 1];
    if (last && Number(last.style.zIndex || 0) < 255) {
      last.style.zIndex = '255';
    }
  } catch {}
}

/** Resolve full opponent profile object from raw player data + local caches. */
export function resolveOpponentPerson(rawPl, fallbackName = 'Opponent') {
  const src = rawPl && typeof rawPl === 'object' ? rawPl : {};
  const acct = src.acct && typeof src.acct === 'object' ? src.acct : {};
  let arenaOpp = null;
  try { arenaOpp = JSON.parse(localStorage.getItem('chitplay.arena.opponent') || 'null'); } catch {}

  let name = String(src.name || acct.name || fallbackName || 'Opponent').trim() || 'Opponent';
  const sameArena = !!(arenaOpp && (
    (src.cpid && arenaOpp.cpid === src.cpid) ||
    (acct.cpid && arenaOpp.cpid === acct.cpid) ||
    (arenaOpp.name && arenaOpp.name.toLowerCase() === name.toLowerCase())
  ));

  let cpid = src.cpid || acct.cpid || (sameArena ? arenaOpp.cpid : '') || '';
  let uid = src.uid || acct.uid || (sameArena ? arenaOpp.uid : '') || '';
  if (!cpid && /^CP\d{6,}$/i.test(String(uid))) cpid = String(uid).toUpperCase();
  if (uid && /^CP\d{6,}$/i.test(String(uid))) uid = '';

  let gender = src.gender || acct.gender || (sameArena ? arenaOpp.gender : '') || (src.look?.gender === 'f' ? 'f' : 'm');
  let country = src.country || acct.country || (sameArena ? arenaOpp.country : '') || 'IN';
  let age = src.age || acct.age || (sameArena ? arenaOpp.age : null) || null;
  let photo = src.photo || acct.photo || (sameArena ? arenaOpp.photo : '') || '';

  const isBot = Boolean(
    src.kind === 'bot' ||
    src.isBot ||
    src.bot ||
    /^BOT/i.test(String(cpid)) ||
    /^bot_|^sample_/i.test(String(uid))
  );

  // Enrich from local friends / avatar cache / profile cache
  try {
    const friends = getLocalFriends();
    const fMatch = friends.find(f =>
      (cpid && f.cpid && f.cpid.toUpperCase() === cpid.toUpperCase()) ||
      (uid && f.uid && f.uid === uid) ||
      (!cpid && !uid && f.name && f.name.toLowerCase() === name.toLowerCase())
    );
    if (fMatch) {
      if (!cpid && fMatch.cpid) cpid = fMatch.cpid;
      if (!uid && fMatch.uid && !/^CP\d{6,}$/i.test(String(fMatch.uid))) uid = fMatch.uid;
      if (!photo && fMatch.photo) photo = fMatch.photo;
      if (!country && fMatch.country) country = fMatch.country;
      if (!gender && fMatch.gender) gender = fMatch.gender;
    }

    if (!photo) {
      photo =
        (cpid ? localStorage.getItem(`chitplay.avatar.cache.${cpid}`) : '') ||
        (uid ? localStorage.getItem(`chitplay.avatar.cache.${uid}`) : '') ||
        (name ? localStorage.getItem(`chitplay.avatar.cache.${name}`) : '') ||
        '';
    }

    const profKey = cpid || uid || name;
    const cachedProf = JSON.parse(localStorage.getItem(`chitplay.profile.cache.${profKey}`) || 'null');
    if (cachedProf) {
      if (!photo && cachedProf.photo) photo = cachedProf.photo;
      if (!uid && cachedProf.uid && !/^CP\d{6,}$/i.test(String(cachedProf.uid))) uid = cachedProf.uid;
      if (!cpid && cachedProf.cpid) cpid = cachedProf.cpid;
      if (!country && cachedProf.country) country = cachedProf.country;
      if (!gender && cachedProf.gender) gender = cachedProf.gender;
      if (!age && cachedProf.age) age = cachedProf.age;
    }
  } catch {}

  // Ensure bots have a stable deterministic synthetic ID so chat / friend / follow works smoothly
  if (isBot && !cpid && !uid) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'rival';
    uid = `bot_${slug}`;
    cpid = `BOT${slug.toUpperCase().slice(0, 6)}`;
  }

  return {
    name,
    cpid,
    uid,
    photo,
    gender: gender === 'f' ? 'f' : 'm',
    country: country || 'IN',
    age,
    isBot,
    look: src.look || null,
  };
}

function getFriendState(person) {
  const cpidUp = (person.cpid || '').toUpperCase();
  const uid = person.uid || '';
  const nameLow = (person.name || '').toLowerCase();

  const matches = (item) => Boolean(
    (cpidUp && item?.cpid && String(item.cpid).toUpperCase() === cpidUp) ||
    (uid && item?.uid && item.uid === uid) ||
    (!cpidUp && !uid && item?.name && item.name.toLowerCase() === nameLow)
  );

  if (getLocalFriends().some(matches)) return 'friends';
  if (getReceivedRequests().some(matches)) return 'received';
  if (getSentRequests().some(matches)) return 'sent';
  return 'none';
}

function buildAvatarHtml(person) {
  if (person.photo) {
    return `<img class="cp-msoc-av__img" src="${person.photo}" alt="">`;
  }
  return portraitSvg(person.look || { gender: person.gender || 'm', skin: '#d9a273', hair: 'short' });
}

/**
 * Reusable 1v1 Opponent Social Card:
 *  - Profile photo + name (tap opens Gamer Profile)
 *  - Side "💬 Chat" button
 *  - "➕ Follow / ✓ Following" + "➕ Add Friend / ⏳ Request Sent / ✓ Already Friends"
 */
export function buildOpponentSocialCard(rawOpponent, opts = {}) {
  const person = resolveOpponentPerson(rawOpponent, opts.fallbackName || 'Opponent');
  const mark = genderMark(person.gender || 'm');
  const label = opts.label || '1v1 Opponent';

  const avEl = h('div', { class: 'cp-msoc-av', html: buildAvatarHtml(person) });
  const avWrap = h('div', { class: 'cp-msoc-av-wrap' }, [
    avEl,
    h('span', {
      class: 'cp-msoc-gender',
      style: `background:${mark.color};`,
      'aria-hidden': 'true',
    }, [mark.icon]),
  ]);

  const nameEl = h('strong', { class: 'cp-msoc-name' }, [person.name]);
  const metaSub = h('small', { class: 'cp-msoc-meta' }, [
    person.isBot
      ? `${flagOf(person.country)} AI Rival · Tap profile`
      : `${flagOf(person.country)} ${person.cpid || 'Verified Player'} · Tap profile`,
  ]);

  const openProfile = () => {
    import('./profile-modal.js?v=20261124-0040').then(pm => {
      pm.openUserProfileModal(person, {
        onChat: () => openOpponentChat(),
      });
      setTimeout(liftNewestHubSheet, 20);
    }).catch(() => {});
  };

  const openOpponentChat = () => {
    if (typeof opts.onOpenChat === 'function') {
      opts.onOpenChat(person);
      return;
    }
    if (!person.isBot) initPeerSocial().catch(() => {});
    import('./chat.js?v=20261124-0040').then(cm => {
      cm.openChat(person);
      setTimeout(liftNewestHubSheet, 40);
      setTimeout(liftNewestHubSheet, 180);
    }).catch(() => {});
  };

  const profileTap = h('button', {
    type: 'button',
    class: 'cp-msoc-who',
    title: `View ${person.name}'s profile`,
    onclick: openProfile,
  }, [
    avWrap,
    h('div', { class: 'cp-msoc-info' }, [
      h('span', { class: 'cp-msoc-kicker' }, [label]),
      nameEl,
      metaSub,
    ]),
  ]);

  const chatBtn = h('button', {
    type: 'button',
    class: 'cp-msoc-chat-btn',
    title: `Message ${person.name}`,
    onclick: (e) => {
      e.stopPropagation();
      openOpponentChat();
    },
  }, [
    h('span', { class: 'cp-msoc-chat-btn__ico', 'aria-hidden': 'true' }, ['💬']),
    h('span', {}, ['Chat']),
  ]);

  // ── Follow / Following Button ──
  const key = person.uid || person.cpid || person.name;
  const cdKey = `chitplay.follow.cd.${key}`;
  const botFollowKey = `chitplay.bot.follow.${key}`;
  const profCacheKey = `chitplay.profile.cache.${person.cpid || person.uid || key}`;

  let isFollowing = false;
  try {
    if (person.isBot) {
      isFollowing = localStorage.getItem(botFollowKey) === '1';
    } else {
      const cp = JSON.parse(localStorage.getItem(profCacheKey) || 'null');
      isFollowing = Boolean(cp?.isFollowing);
    }
  } catch {}

  const followBtn = h('button', {
    type: 'button',
    class: 'cp-msoc-btn cp-msoc-btn--follow',
  }, ['➕ Follow']);

  const paintFollow = () => {
    if (!person.isBot) {
      let rem = 0;
      try {
        const lastAt = Number(localStorage.getItem(cdKey) || 0);
        if (lastAt) rem = Math.max(0, FOLLOW_CD_MS - (Date.now() - lastAt));
      } catch {}
      if (rem > 0) {
        followBtn.disabled = true;
        followBtn.className = 'cp-msoc-btn cp-msoc-btn--follow is-cd';
        followBtn.textContent = isFollowing ? `✓ Following · ${fmtCd(rem)}` : `⏳ ${fmtCd(rem)}`;
        return;
      }
    }
    followBtn.disabled = false;
    followBtn.className = `cp-msoc-btn cp-msoc-btn--follow${isFollowing ? ' is-active' : ''}`;
    followBtn.textContent = isFollowing ? '✓ Following' : '➕ Follow';
  };
  paintFollow();

  followBtn.onclick = async (e) => {
    e.stopPropagation();
    if (person.isBot) {
      isFollowing = !isFollowing;
      try { localStorage.setItem(botFollowKey, isFollowing ? '1' : '0'); } catch {}
      paintFollow();
      return;
    }

    // Real player follow requires Google-linked Firebase account
    const fb = await import('./firebase.js?v=20261124-0040').catch(() => null);
    await fb?.ready?.();
    const meUser = fb?.currentUser?.();
    const isGoogle = Boolean(meUser && !meUser.isAnonymous);
    if (!isGoogle) {
      followBtn.textContent = '🔒 Link Google first';
      setTimeout(paintFollow, 1800);
      return;
    }

    // Resolve real Firebase UID if we only had CPID
    if (!person.uid && person.cpid && fb?.findByCpid) {
      const u = await fb.findByCpid(person.cpid).catch(() => null);
      if (u?.uid) person.uid = u.uid;
    }
    if (!person.uid) {
      followBtn.textContent = '⚠️ Syncing…';
      setTimeout(paintFollow, 1500);
      return;
    }

    followBtn.disabled = true;
    const prev = isFollowing;
    isFollowing = !prev;
    try {
      localStorage.setItem(cdKey, String(Date.now()));
      const cur = JSON.parse(localStorage.getItem(profCacheKey) || 'null') || {};
      localStorage.setItem(profCacheKey, JSON.stringify({ ...cur, isFollowing }));
    } catch {}
    paintFollow();

    try {
      if (prev) {
        await fb.unfollowPlayer?.(person.uid);
      } else {
        const a = account();
        const myPhoto = (() => { try { return localStorage.getItem('chitplay.photo') || ''; } catch { return ''; } })();
        const res = await fb.followPlayer?.(person, { cpid: a?.id, name: profile.name, photo: myPhoto });
        if (res?.mutual) {
          const fl = getLocalFriends();
          if (!fl.some(f => f.uid === person.uid || (person.cpid && f.cpid === person.cpid))) {
            fl.unshift({
              uid: person.uid,
              cpid: person.cpid || '',
              name: person.name || 'Player',
              photo: person.photo || '',
              country: person.country || 'IN',
              gender: person.gender || 'm',
              status: 'Online',
            });
            saveLocalFriends(fl);
            paintFriend();
          }
        }
      }
    } catch {}
  };

  // ── Add Friend / Request Sent / Already Friends Button ──
  const friendBtn = h('button', {
    type: 'button',
    class: 'cp-msoc-btn cp-msoc-btn--friend',
  }, ['➕ Add Friend']);

  const paintFriend = () => {
    const st = getFriendState(person);
    if (st === 'friends') {
      friendBtn.disabled = true;
      friendBtn.className = 'cp-msoc-btn cp-msoc-btn--friend is-friends';
      friendBtn.textContent = '✓ Already Friends';
    } else if (st === 'sent') {
      friendBtn.disabled = true;
      friendBtn.className = 'cp-msoc-btn cp-msoc-btn--friend is-sent';
      friendBtn.textContent = '⏳ Request Sent';
    } else if (st === 'received') {
      friendBtn.disabled = false;
      friendBtn.className = 'cp-msoc-btn cp-msoc-btn--friend is-accept';
      friendBtn.textContent = '✓ Accept Friend';
    } else {
      friendBtn.disabled = false;
      friendBtn.className = 'cp-msoc-btn cp-msoc-btn--friend';
      friendBtn.textContent = '➕ Add Friend';
    }
  };
  paintFriend();

  friendBtn.onclick = async (e) => {
    e.stopPropagation();
    const st = getFriendState(person);
    if (st === 'friends' || st === 'sent') return;

    const myAcct = account();
    const myPhoto = (() => { try { return localStorage.getItem('chitplay.photo') || ''; } catch { return ''; } })();
    const myInfo = {
      cpid: myAcct?.id || '',
      name: profile.name || 'Player',
      gender: myAcct?.gender || 'm',
      country: myAcct?.country || 'IN',
      photo: myPhoto,
    };

    const promoteToLocalFriend = () => {
      const fl = getLocalFriends();
      if (!fl.some(f => (person.cpid && f.cpid === person.cpid) || (person.uid && f.uid === person.uid))) {
        fl.unshift({
          cpid: person.cpid || '',
          uid: person.uid || person.cpid || '',
          name: person.name || 'Player',
          photo: person.photo || '',
          gender: person.gender || 'm',
          country: person.country || 'IN',
          isBot: person.isBot,
          status: 'Online',
        });
        saveLocalFriends(fl);
      }
      clearSentRequest(person.cpid, person.uid);
      const rec = getReceivedRequests().filter(r => !((person.cpid && r.cpid === person.cpid) || (person.uid && r.uid === person.uid)));
      saveReceivedRequests(rec);
    };

    if (st === 'received') {
      friendBtn.disabled = true;
      friendBtn.textContent = '⏳ Accepting…';
      if (person.cpid) acceptPeerFriendRequest(person.cpid, person);
      else promoteToLocalFriend();
      try {
        const fb = await import('./firebase.js?v=20261124-0040').catch(() => null);
        await fb?.ready?.();
        let targetUid = person.uid;
        if (!targetUid && person.cpid && fb?.findByCpid) {
          const u = await fb.findByCpid(person.cpid).catch(() => null);
          if (u?.uid) { targetUid = u.uid; person.uid = u.uid; }
        }
        if (targetUid && fb?.accept) {
          await fb.accept(targetUid, person, myInfo).catch(() => {});
        }
      } catch {}
      promoteToLocalFriend();
      showInlineFriendToast(`🤝 You and ${person.name} are now Friends!`);
      paintFriend();
      return;
    }

    if (person.isBot) {
      promoteToLocalFriend();
      paintFriend();
      return;
    }

    friendBtn.disabled = true;
    friendBtn.textContent = '⏳ Sending…';
    let deliveredCloud = false;
    let autoAccepted = false;
    try {
      await initPeerSocial().catch(() => {});
      const targetCpid = person.cpid;
      if (targetCpid) {
        sendPeerFriendRequest(targetCpid, person.uid || targetCpid).catch(() => {});
      }
      if (person.uid || targetCpid) {
        const fb = await import('./firebase.js?v=20261124-0040').catch(() => null);
        await fb?.ready?.();
        let targetUid = person.uid;
        if (!targetUid && targetCpid && fb?.findByCpid) {
          const u = await fb.findByCpid(targetCpid).catch(() => null);
          if (u?.uid) { targetUid = u.uid; person.uid = u.uid; }
        }
        if (targetUid && fb?.sendRequest) {
          const res = await fb.sendRequest(targetUid, myInfo).catch((err) => {
            console.warn('[match-social] sendRequest failed:', err);
            return null;
          });
          if (res?.autoAccepted) autoAccepted = true;
          if (res?.sent || res?.autoAccepted) deliveredCloud = true;
        }
      }
    } catch {}
    if (autoAccepted) {
      promoteToLocalFriend();
      showInlineFriendToast(`🤝 Mutual request! You & ${person.name} are now Friends!`);
    } else if (deliveredCloud) {
      showInlineFriendToast(`✓ Friend request sent to ${person.name}!`);
    }
    paintFriend();
  };

  // Start live Firestore + PeerJS request watcher on /play/ so friend requests alert immediately on Game End!
  if (!person.isBot) {
    ensurePlayRequestWatcher();
  }

  // Async live hydration for real players: photo, uid, cpid, follow status, and cloud friend/request sync
  if (!person.isBot && (person.uid || person.cpid)) {
    import('./firebase.js?v=20261124-0040').then(async fb => {
      await fb.ready?.();
      const fresh = person.uid
        ? await fb.userById?.(person.uid).catch(() => null)
        : (person.cpid ? await fb.findByCpid?.(person.cpid).catch(() => null) : null);
      if (fresh) {
        if (fresh.uid && !person.uid) person.uid = fresh.uid;
        if (fresh.cpid && !person.cpid) person.cpid = fresh.cpid;
        if (fresh.name && person.name === 'Opponent') {
          person.name = fresh.name;
          nameEl.textContent = fresh.name;
        }
        if (fresh.photo && fresh.photo !== person.photo) {
          person.photo = fresh.photo;
          try {
            if (person.cpid) localStorage.setItem(`chitplay.avatar.cache.${person.cpid}`, fresh.photo);
            if (person.uid) localStorage.setItem(`chitplay.avatar.cache.${person.uid}`, fresh.photo);
          } catch {}
          if (document.body.contains(avEl)) {
            avEl.innerHTML = buildAvatarHtml(person);
          }
        }
        if (person.cpid && document.body.contains(metaSub)) {
          metaSub.textContent = `${flagOf(fresh.country || person.country)} ${person.cpid} · Tap profile`;
        }
      }
      if (person.uid && fb.isFollowingPlayer) {
        const fing = await fb.isFollowingPlayer(person.uid).catch(() => null);
        if (typeof fing === 'boolean' && document.body.contains(followBtn)) {
          isFollowing = fing;
          paintFollow();
        }
      }
      // Reconcile cloud incoming/outgoing requests so stale local 'Request Sent' never sticks
      if (fb.currentUser?.() && fb.requests) {
        const reqs = await fb.requests().catch(() => null);
        if (reqs) {
          const inc = (reqs.incoming || []).find(r => (person.uid && r.from === person.uid) || (person.cpid && r.cpid === person.cpid));
          if (inc) {
            const rec = getReceivedRequests();
            if (!rec.some(x => (person.uid && x.uid === person.uid) || (person.cpid && x.cpid === person.cpid))) {
              rec.unshift({ uid: inc.from || person.uid, cpid: inc.cpid || person.cpid, name: inc.name || person.name, photo: inc.photo || person.photo || '', gender: inc.gender || person.gender, country: inc.country || person.country, at: Date.now() });
              saveReceivedRequests(rec);
            }
          }
          const outMatch = (reqs.outgoing || []).some(r => (person.uid && r.to === person.uid) || (person.cpid && r.cpid === person.cpid));
          if (!outMatch) {
            const curSent = getSentRequests();
            const filtered = curSent.filter(s => {
              const isThis = (person.uid && s.uid === person.uid) || (person.cpid && s.cpid === person.cpid);
              if (!isThis) return true;
              return (Date.now() - (Number(s.at) || 0)) < 15000;
            });
            if (filtered.length !== curSent.length) saveSentRequests(filtered);
          }
        }
      }
      if (document.body.contains(friendBtn)) paintFriend();
    }).catch(() => {});
  }

  const card = h('div', { class: 'cp-msoc-card' }, [
    h('div', { class: 'cp-msoc-top' }, [
      profileTap,
      chatBtn,
    ]),
    h('div', { class: 'cp-msoc-actions' }, [
      followBtn,
      friendBtn,
    ]),
  ]);

  const onReqUpdated = () => {
    if (!document.body.contains(card)) {
      window.removeEventListener('chitplay:friend-requests-updated', onReqUpdated);
      return;
    }
    paintFriend();
  };
  window.addEventListener('chitplay:friend-requests-updated', onReqUpdated);

  // Keep cooldown ticking if active while mounted
  if (!person.isBot) {
    const iv = setInterval(() => {
      if (!document.body.contains(card)) { clearInterval(iv); return; }
      paintFollow();
    }, 1000);
  }

  return card;
}

/**
 * Rich Rematch / Game Invite Modal:
 *  - Shows Game Banner with official Game Logo + Game Name
 *  - Shows Inviter's Profile Photo + Name + side Chat button + Follow + Add Friend / Already Friends
 *  - Returns Promise<boolean> (true = accepted, false = declined)
 */
export function showRichRematchModal({ game, opponent, kind = 'again', onOpenChat = null } = {}) {
  document.querySelectorAll('.cp-rematch-modal, .offer-sheet').forEach(el => el.remove());

  const person = resolveOpponentPerson(opponent, opponent?.name || 'Opponent');
  const gameName = game?.name || 'ChitPlay Game';
  const isRematch = kind === 'again';

  const logoHtml = game?.slug
    ? logoSvg(game, 58)
    : (gameIconSvg(game?.slug, 44) || `<span style="font-size:34px;line-height:1;">${game?.icon || '🎮'}</span>`);

  const badgeText = isRematch ? '⚔️ REMATCH INVITE' : '🎮 GAME INVITE';
  const promptText = isRematch
    ? `${person.name} invited you for a rematch in ${gameName}!`
    : `${person.name} invited you to play ${gameName}!`;
  const acceptText = isRematch ? '⚔️ Accept Rematch' : `🎮 Play ${gameName}`;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      modal.remove();
      resolve(val);
    };

    const socialCard = buildOpponentSocialCard(person, {
      label: 'Invited by',
      onOpenChat,
    });

    const modal = h('div', {
      class: 'cp-rematch-modal',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': `${person.name} game invite for ${gameName}`,
    }, [
      h('div', { class: 'cp-rematch-box' }, [
        h('div', { class: 'cp-rematch-game' }, [
          h('div', { class: 'cp-rematch-game__logo', html: logoHtml }),
          h('div', { class: 'cp-rematch-game__text' }, [
            h('span', { class: 'cp-rematch-game__tag' }, [badgeText]),
            h('strong', { class: 'cp-rematch-game__name' }, [gameName]),
            h('small', { class: 'cp-rematch-game__sub' }, [promptText]),
          ]),
        ]),
        socialCard,
        h('div', { class: 'cp-rematch-btns' }, [
          h('button', {
            type: 'button',
            class: 'cp-rematch-btn cp-rematch-btn--decline',
            onclick: () => finish(false),
          }, ['Decline']),
          h('button', {
            type: 'button',
            class: 'cp-rematch-btn cp-rematch-btn--accept',
            onclick: () => finish(true),
          }, [acceptText]),
        ]),
      ]),
    ]);

    document.body.append(modal);
    modal.querySelector('.cp-rematch-btn--accept')?.focus({ preventScroll: true });
  });
}

/**
 * Rich Opponent / Host Left Modal:
 *  - Shows Game Logo + Title ("Opponent Left the Game" / "Host Left the Game") + Subtitle
 *  - Embeds Opponent's full Social Card (Profile Photo, Name, Chat, Follow/Following, Add Friend / Already Friends)
 *  - Returns Promise<boolean> (true = confirmText, false = cancelText)
 */
export function showOpponentLeftModal({
  game = null,
  opponent = null,
  title = 'Opponent Left the Game',
  text = '',
  confirmText = 'Keep Playing',
  cancelText = 'Quit to Home',
  label = '1v1 Opponent',
  tag = '🚪 MATCH UPDATE',
} = {}) {
  document.querySelectorAll('.cp-rematch-modal, .cp-left-modal').forEach(el => el.remove());

  const person = resolveOpponentPerson(opponent, opponent?.name || (label.includes('Host') ? 'Host' : 'Opponent'));
  const subText = text || `${person.name} left the match.`;
  const logoHtml = game?.slug
    ? logoSvg(game, 54)
    : `<span style="font-size:34px;line-height:1;">🚪</span>`;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      modal.remove();
      resolve(val);
    };

    const socialCard = buildOpponentSocialCard(person, { label });

    const modal = h('div', {
      class: 'cp-rematch-modal cp-left-modal',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': title,
    }, [
      h('div', { class: 'cp-rematch-box' }, [
        h('div', { class: 'cp-rematch-game' }, [
          h('div', { class: 'cp-rematch-game__logo', html: logoHtml }),
          h('div', { class: 'cp-rematch-game__text' }, [
            h('span', { class: 'cp-rematch-game__tag' }, [tag]),
            h('strong', { class: 'cp-rematch-game__name' }, [title]),
            h('small', { class: 'cp-rematch-game__sub' }, [subText]),
          ]),
        ]),
        socialCard,
        h('div', { class: 'cp-rematch-btns' }, [
          h('button', {
            type: 'button',
            class: 'cp-rematch-btn cp-rematch-btn--decline',
            onclick: () => finish(false),
          }, [cancelText]),
          h('button', {
            type: 'button',
            class: 'cp-rematch-btn cp-rematch-btn--accept',
            onclick: () => finish(true),
          }, [confirmText]),
        ]),
      ]),
    ]);

    document.body.append(modal);
    modal.querySelector('.cp-rematch-btn--accept')?.focus({ preventScroll: true });
  });
}
