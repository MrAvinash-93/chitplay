/**
 * Full Gamer Profile Modal & Received Gifts Showcase.
 * Used across Hub (Chats & Friends tabs), In-Chat Header, and In-Game Table.
 */
import { account, canChat, countryList, flagOf, genderMark } from './account.js?v=20261124-0040';
import { profile } from '../persistence/profile-store.js?v=20261124-0040';
import { faceHtml } from '../arcade/photo.js?v=20261124-0040';
import { portraitSvg } from '../world/character-looks.js?v=20261124-0040';
import { getLocalFriends, getFriendsPrivacy, getMutualFriends, blockUser, unblockUser, isUserBlocked } from './peer-social.js?v=20261124-0040';
import { showChitPlayConfirm } from './dialog-confirm.js';

export const GIFTS = [
  { id: 'rose', name: 'Rose', icon: '🌹', coins: 50, needsAd: true },
  { id: 'heart', name: 'Heart', icon: '💖', coins: 100, needsAd: true },
  { id: 'choco', name: 'Choco', icon: '🍫', coins: 150, needsAd: true },
  { id: 'teddy', name: 'Teddy', icon: '🧸', coins: 200, needsAd: true },
  { id: 'dart', name: 'Dart', icon: '🎯', coins: 250 },
  { id: 'trophy', name: 'Trophy', icon: '🏆', coins: 400 },
  { id: 'crown', name: 'Crown', icon: '👑', coins: 600, gems: 3 },
  { id: 'rocket', name: 'Rocket', icon: '🚀', coins: 1000 },
  { id: 'star_ad', name: 'Lucky Star', icon: '⭐', coins: 0, needsAd: true },
  { id: 'fire_ad', name: 'Dragon Fire', icon: '🔥', coins: 0, needsAd: true },
  { id: 'car', name: 'Super Car', icon: '🏎️', coins: 2500, gems: 5 },
  { id: 'diamond', name: 'Diamond', icon: '💎', coins: 5000, gems: 8 },
];

export function getReceivedGifts(recipientKey) {
  try {
    const k = `chitplay.gifts.received.${recipientKey}`;
    return JSON.parse(localStorage.getItem(k) || '{}');
  } catch {
    return {};
  }
}

export function recordReceivedGift(recipientKey, gift) {
  try {
    const k = `chitplay.gifts.received.${recipientKey}`;
    const data = JSON.parse(localStorage.getItem(k) || '{}');
    data[gift.id] = (data[gift.id] || 0) + 1;
    localStorage.setItem(k, JSON.stringify(data));
  } catch {}
}

/** Deduplicated CP + Showcase credit when a gift is received from PeerJS, Firestore, or In-Game. */
export function creditIncomingGift({ txId, gift, creditCoins = 0, fromName = 'Player', skipShowcase = false } = {}) {
  if (!gift?.id) return false;
  try {
    const txKey = 'chitplay.gifts.txs.v1';
    const seen = JSON.parse(localStorage.getItem(txKey) || '[]');
    if (txId && seen.includes(txId)) return false;
    if (txId) {
      seen.unshift(txId);
      localStorage.setItem(txKey, JSON.stringify(seen.slice(0, 200)));
    }
  } catch {}
  if (!skipShowcase && !gift?.inGame) {
    recordReceivedGift('me', gift);
  }
  const cp = Math.max(0, Math.floor(Number(creditCoins) || 0));
  if (cp > 0) {
    profile.addCoins(cp, { reason: `Gift: ${gift.name}`, peer: fromName });
  }
  try {
    window.dispatchEvent(new CustomEvent('chitplay:gift-received', {
      detail: { txId, gift, creditCoins: cp, fromName }
    }));
  } catch {}
  return true;
}

const _cpfBadgeImgUri = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><polygon points="32,3 55,18 55,46 32,61 9,46 9,18" fill="#0ea5e9" stroke="#fde047" stroke-width="4"/><polygon points="32,10 47,21 47,43 32,54 17,43 17,21" fill="#4c1d95"/><text x="32" y="38" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="900" font-size="16">CPF</text></svg>');
const verifiedBadgeSvg = (size = 16) => `<img src="${_cpfBadgeImgUri}" alt="CPF" style="width:${size}px;height:${size}px;display:block;">`;

function openCpfBadgeInfoSheet() {
  const bModal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'CPF Badge Information', style: 'z-index:230;' }, [
    h('div', { class: 'hub-sheet__box hub-cpf-modal', style: 'max-width:380px;' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', { style: 'display:flex; align-items:center; gap:9px;' }, [
          h('span', { class: 'hub-cpf-gem', html: verifiedBadgeSvg(32) }),
          h('div', {}, [
            h('strong', { class: 'hub-league__title' }, ['Shining CPF Badge']),
            h('small', { style: 'display:block; color:#7dd3fc; font:700 11.5px system-ui,sans-serif;' }, ['Official Creator & Promoter Badge']),
          ]),
        ]),
        h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => bModal.remove() }, ['✕']),
      ]),
      h('div', { style: 'margin-top:12px; padding:12px; border-radius:14px; background:rgba(255,255,255,0.06); border:1px solid rgba(56,189,248,0.38); font:600 12.5px/1.5 system-ui,sans-serif; color:#f1f5f9; display:flex; flex-direction:column; gap:8px;' }, [
        h('div', {}, ['💎 ', h('strong', { style: 'color:#fde047;' }, ['Who gets the CPF Badge?']), ' Players who upload self-made videos or shorts about ChitPlay on social media (YouTube, Instagram, X) and earn ', h('strong', { style: 'color:#7dd3fc;' }, ['100 CPF']), ' from Influence!']),
        h('div', {}, ['✨ ', h('strong', { style: 'color:#f9a8d4;' }, ['Want this badge too?']), ' Tap the center CPF button, open ', h('strong', { style: 'color:#fde047;' }, ['Become Influencer']), ', and promote ChitPlay using #CPF #CHITPLAY and your CP ID!']),
      ]),
    ])
  ]);
  document.body.append(bModal);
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

/** Reusable Received Gifts Showcase (local-only, instant refresh). */
export function buildGiftShowcaseSection({ targetUid = '', targetCpid = '', storageKey = 'me', isMe = false, isBot = false } = {}) {
  const summaryPill = h('span', { class: 'hub-gift-showcase__pill' });
  const bodyEl = h('div', { style: 'margin-top:10px;' });

  const paintShowcase = () => {
    const gifts = getReceivedGifts(storageKey);
    const totalCount = Object.values(gifts).reduce((acc, c) => acc + (Number(c) || 0), 0);
    const totalVal = Object.entries(gifts).reduce((acc, [gid, c]) => {
      const g = GIFTS.find(x => x.id === gid);
      return acc + (g ? g.coins * (Number(c) || 0) : 0);
    }, 0);
    summaryPill.textContent = totalCount > 0 ? `${totalCount} · 🪙 ${totalVal.toLocaleString()}` : '0 Gifts';

    const items = Object.entries(gifts).filter(([, c]) => Number(c) > 0).map(([gid, c]) => {
      const g = GIFTS.find(x => x.id === gid);
      if (!g) return null;
      const count = Number(c) || 0;
      const itemVal = (g.coins || 100) * count;
      return h('div', { class: 'hub-gift-badge' }, [
        h('span', { class: 'hub-gift-badge-qty' }, [`×${count}`]),
        h('span', { class: 'hub-gift-badge-icon', 'aria-hidden': 'true' }, [g.icon]),
        h('span', { class: 'hub-gift-badge-name' }, [g.name]),
        h('span', { class: 'hub-gift-badge-val' }, [`🪙 ${itemVal.toLocaleString()}`]),
      ]);
    }).filter(Boolean);

    bodyEl.replaceChildren(
      items.length
        ? h('div', { class: 'hub-gift-badge-grid' }, items)
        : h('div', { class: 'hub-gift-showcase__empty' }, [
            h('span', { class: 'hub-gift-showcase__empty-ico', 'aria-hidden': 'true' }, ['🎁']),
            h('span', {}, [
              isMe ? 'No gifts yet — chat & play matches to collect gifts!' : 'No gifts yet — send the first gift in Chat!'
            ]),
          ])
    );
  };

  paintShowcase();

  return h('div', { class: 'hub-gift-showcase-box' }, [
    h('div', { class: 'hub-gift-showcase-head' }, [
      h('h3', { class: 'hub-pblock__title', style: 'margin:0; font-size:15px;' }, ['🎁 Received Gifts']),
      summaryPill,
    ]),
    bodyEl,
  ]);
}

/** Open Gamer Profile Modal for any friend or rival */
export function openUserProfileModal(person, actions = {}) {
  const a = account();
  const personKey = person.uid || person.cpid || person.name;
  const isMe = (a && (a.id === person.cpid || a.uid === person.uid));
  const mark = genderMark(person.gender || 'm');
  const gifts = getReceivedGifts(isMe ? 'me' : personKey);
  const totalGiftsCount = Object.values(gifts).reduce((acc, count) => acc + count, 0);
  const totalGiftCoins = Object.entries(gifts).reduce((acc, [gid, count]) => {
    const g = GIFTS.find(x => x.id === gid);
    return acc + (g ? g.coins * count : 0);
  }, 0);

  // Stats (from person object or computed defaults)
  const isBot = !!(person.isBot || person.bot || person.uid?.startsWith('bot_') || person.uid?.startsWith('sample_') || person.cpid?.startsWith('BOT'));
  const lv = person.lv || (isMe ? profile.level : 6);
  const wins = person.wins != null ? person.wins : Math.floor(Math.random() * 20 + 15);
  const matches = person.matches != null ? person.matches : Math.floor(wins * 1.5 + 5);
  const winRate = matches > 0 ? Math.round((wins / matches) * 100) : 0;
  const streak = person.streak != null ? person.streak : (isMe ? (profile.streak || 1) : 3);
  const age = Math.max(13, Number(person.age) || (isMe ? (Number(a?.age) || 18) : 21));

  // Friends & Mutual Calculation (Always private for other players)
  const myFriends = getLocalFriends();
  const isPrivate = !isMe;
  const otherFriends = isMe ? myFriends : (person.friends || []);
  const mutualFriends = isMe ? [] : getMutualFriends(otherFriends);
  const friendsCount = isMe ? myFriends.length : (person.friendsCount != null ? person.friendsCount : Math.max(1, otherFriends.length));

  // Avatar calculation
  let avatarHtml = '';
  try {
    const cachedPhoto = person.photo || localStorage.getItem(`chitplay.avatar.cache.${personKey}`) || (person.cpid ? localStorage.getItem(`chitplay.avatar.cache.${person.cpid}`) : '') || (person.uid ? localStorage.getItem(`chitplay.avatar.cache.${person.uid}`) : '');
    if (isMe) {
      avatarHtml = faceHtml(portraitSvg(profile.look));
    } else if (cachedPhoto) {
      avatarHtml = `<img class="face-photo" src="${cachedPhoto}" alt="">`;
    } else {
      avatarHtml = portraitSvg({ gender: person.gender || 'm', skin: '#d9a273', hair: 'short' });
    }
  } catch {}

  const giftItems = Object.entries(gifts).filter(([, count]) => count > 0).map(([gid, count]) => {
    const g = GIFTS.find(x => x.id === gid);
    if (!g) return null;
    const itemVal = (g.coins || 100) * count;
    return h('div', { class: 'hub-gift-badge' }, [
      h('span', { class: 'hub-gift-badge-icon' }, [g.icon]),
      h('span', { class: 'hub-gift-badge-name' }, [g.name]),
      h('span', { class: 'hub-gift-badge-qty' }, [`x${count}`]),
      h('span', { class: 'hub-gift-badge-val', style: 'font-size:10px; color:#ffe082; display:block; text-align:center; font-weight:700;' }, [`worth 🪙 ${itemVal.toLocaleString()}`]),
    ]);
  }).filter(Boolean);

  const isAlreadyFriend = !isMe && myFriends.some(f => (person.cpid && f.cpid === person.cpid) || (person.uid && f.uid === person.uid) || (f.name && f.name.toLowerCase() === person.name.toLowerCase()));

  const modal = h('div', {
    class: 'hub-sheet hub-user-modal',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': `${person.name}'s Profile`,
    onclick: (e) => { if (e.target === modal) modal.remove(); }
  }, [
    h('div', { class: 'hub-sheet__box hub-user-modal__box' }, [
      h('div', { class: 'hub-user-modal__grip', 'aria-hidden': 'true' }),
      h('div', { class: 'hub-sheet__head', style: 'margin-bottom:10px;' }, [
        h('div', { class: 'hub-sheet__who' }, [
          h('strong', { class: 'hub-league__title', style: 'font-size:18px;' }, ['👑 Gamer Profile']),
          h('small', { class: 'hub-sheet__note' }, [isBot ? 'ChitPlay AI Rival' : 'ChitPlay Verified Gamer Card']),
        ]),
        h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
      ]),

      // Esports VIP Gamer Hero Card
      (() => {
        const countries = countryList();
        const cname = (code) => countries.find(c => c.code === code)?.name || code || 'India';
        const PROFILE_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes local cache
        const profCacheKey = `chitplay.profile.cache.${person.cpid || person.uid || personKey}`;
        let cachedProf = null;
        try {
          cachedProf = JSON.parse(localStorage.getItem(profCacheKey) || 'null');
          if (cachedProf && !isMe) {
            if (cachedProf.name) person.name = cachedProf.name;
            if (cachedProf.photo !== undefined) person.photo = cachedProf.photo;
            if (cachedProf.country) person.country = cachedProf.country;
            if (cachedProf.gender) person.gender = cachedProf.gender;
            if (cachedProf.age != null) person.age = cachedProf.age;
            if (cachedProf.uid && !person.uid) person.uid = cachedProf.uid;
            if (cachedProf.cpid && !person.cpid) person.cpid = cachedProf.cpid;
          }
        } catch {}

        const isCacheFresh = !!(cachedProf && cachedProf.fetchedAt && (Date.now() - Number(cachedProf.fetchedAt) < PROFILE_CACHE_TTL_MS));
        let localFollowersCount = (cachedProf && typeof cachedProf.followersCount === 'number') ? cachedProf.followersCount : 0;
        let localFollowingCount = (cachedProf && typeof cachedProf.followingCount === 'number') ? cachedProf.followingCount : 0;
        let localFriendsCount = isMe ? myFriends.length : ((cachedProf && typeof cachedProf.friendsCount === 'number') ? cachedProf.friendsCount : (person.friendsCount ?? 0));
        let viewMoreFetchedAt = (cachedProf && typeof cachedProf.viewMoreFetchedAt === 'number') ? cachedProf.viewMoreFetchedAt : 0;
        let localIsFollowing = !!(cachedProf && cachedProf.isFollowing);

        const curMark = genderMark(person.gender || 'm');
        const curAge = Math.max(13, person.age || age);
        const avEl = h('div', { class: 'hub-prof-avatar', style: 'cursor:pointer;', title: 'Tap to view photo', html: person.photo ? `<img class="face-photo" src="${person.photo}" alt="">` : avatarHtml });
        const genderDot = h('span', { class: 'hub-user-gender-pill', style: `color:${curMark.color}; border-color:${curMark.color}44;` }, [curMark.icon]);
        const nameText = h('span', {}, [person.name]);
        const nameEl = h('h2', { class: 'hub-prof-name', style: 'display:flex; align-items:center; justify-content:center; gap:6px;' }, [nameText, genderDot]);

        const factsRow = h('div', { class: 'hub-prof-facts', style: 'margin-top:0;' }, [
          h('span', { class: 'hub-prof-fact-chip' }, [`${flagOf(person.country || 'IN')} ${cname(person.country || 'IN')}`]),
          h('span', { class: 'hub-prof-fact-chip hub-prof-age' }, [`🎂 ${curAge} yrs`]),
        ]);

        const FOLLOW_CD_MS = 10 * 60 * 1000; // 10 minute cooldown between follow/unfollow on same user
        const cdKey = `chitplay.follow.cd.${person.uid || person.cpid || personKey}`;
        const fmtCd = (ms) => {
          const s = Math.max(1, Math.ceil(ms / 1000));
          const m = Math.floor(s / 60), r = s % 60;
          return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
        };

        const saveProfCache = (patch = {}) => {
          try {
            const cur = JSON.parse(localStorage.getItem(profCacheKey) || 'null') || {};
            const savedObj = {
              name: person.name,
              photo: person.photo || '',
              country: person.country || 'IN',
              gender: person.gender || 'm',
              age: person.age ?? curAge,
              uid: person.uid || '',
              cpid: person.cpid || '',
              followersCount: localFollowersCount,
              followingCount: localFollowingCount,
              friendsCount: localFriendsCount,
              viewMoreFetchedAt,
              isFollowing: localIsFollowing,
              ...cur,
              ...patch,
            };
            localStorage.setItem(profCacheKey, JSON.stringify(savedObj));
            if (person.cpid) {
              localStorage.setItem(`chitplay.profile.cache.${person.cpid}`, JSON.stringify(savedObj));
              if (savedObj.name) localStorage.setItem(`chitplay.name.cache.${person.cpid}`, savedObj.name);
              if (patch.photo) localStorage.setItem(`chitplay.avatar.cache.${person.cpid}`, patch.photo);
            }
            if (person.uid) {
              localStorage.setItem(`chitplay.profile.cache.${person.uid}`, JSON.stringify(savedObj));
              if (savedObj.name) localStorage.setItem(`chitplay.name.cache.${person.uid}`, savedObj.name);
              if (patch.photo) localStorage.setItem(`chitplay.avatar.cache.${person.uid}`, patch.photo);
            }
            const fl = getLocalFriends();
            let changed = false;
            for (const f of fl) {
              if ((person.cpid && f.cpid === person.cpid) || (person.uid && f.uid === person.uid)) {
                if (savedObj.name) f.name = savedObj.name;
                if (patch.photo !== undefined) f.photo = patch.photo;
                if (savedObj.country) f.country = savedObj.country;
                if (savedObj.gender) f.gender = savedObj.gender;
                if (savedObj.age != null) f.age = savedObj.age;
                changed = true;
              }
            }
            if (changed) localStorage.setItem('chitplay.friends.local', JSON.stringify(fl));
            window.dispatchEvent(new CustomEvent('chitplay:profile-refreshed', { detail: savedObj }));
          } catch {}
        };

        // Followers pill (always shown below CP ID) + Following pill (shown ONLY inside View More)
        const ferBtn = !isBot && person.uid ? h('button', { type: 'button', class: 'hub-user-follow-pill is-cyan', onclick: () => {
          modal.remove();
          import('./hub.js?v=20261124-0040').then(m => m.openFollowListModal?.(person.uid, 'followers', `👥 ${person.name}'s Followers`));
        } }, [`👥 ${localFollowersCount} Followers`]) : null;

        const fingBtn = !isBot && person.uid ? h('button', { type: 'button', class: 'hub-user-more-pill is-violet', onclick: () => {
          modal.remove();
          import('./hub.js?v=20261124-0040').then(m => m.openFollowListModal?.(person.uid, 'following', `➡️ ${person.name}'s Following`));
        } }, [`➡️ ${localFollowingCount} Following`]) : null;

        let followBtn = null;
        const paintFollowBtn = () => {
          if (!followBtn) return;
          const isFing = followBtn.dataset.following === '1';
          let rem = 0;
          try {
            const lastAt = Number(localStorage.getItem(cdKey) || 0);
            if (lastAt) rem = Math.max(0, FOLLOW_CD_MS - (Date.now() - lastAt));
          } catch {}
          if (rem > 0) {
            followBtn.disabled = true;
            followBtn.textContent = `⏳ ${fmtCd(rem)}`;
            followBtn.className = 'hub-user-follow-btn is-cd';
          } else {
            followBtn.disabled = false;
            followBtn.textContent = isFing ? '✓ Following' : '➕ Follow';
            followBtn.className = `hub-user-follow-btn${isFing ? ' is-following' : ''}`;
          }
        };

        if (!isBot && person.uid && !isMe) {
          followBtn = h('button', {
            type: 'button',
            class: 'hub-user-follow-btn',
            onclick: async () => {
              const hubMod = await import('./hub.js?v=20261124-0040');
              const ok = await hubMod.requireGoogleSyncFor?.('Guest accounts must sync with Gmail/Google to follow players!');
              if (!ok) return;
              followBtn.disabled = true;
              const fb = await import('./firebase.js?v=20261124-0040');
              const followingNow = followBtn.dataset.following === '1';
              if (followingNow) {
                localFollowersCount = Math.max(0, localFollowersCount - 1);
                localIsFollowing = false;
                if (ferBtn) ferBtn.textContent = `👥 ${localFollowersCount} Followers`;
                followBtn.dataset.following = '0';
                try { localStorage.setItem(cdKey, String(Date.now())); } catch {}
                saveProfCache({ followersCount: localFollowersCount, isFollowing: false });
                paintFollowBtn();
                fb.unfollowPlayer?.(person.uid).catch(() => {});
              } else {
                localFollowersCount = localFollowersCount + 1;
                localIsFollowing = true;
                if (ferBtn) ferBtn.textContent = `👥 ${localFollowersCount} Followers`;
                followBtn.dataset.following = '1';
                try { localStorage.setItem(cdKey, String(Date.now())); } catch {}
                saveProfCache({ followersCount: localFollowersCount, isFollowing: true });
                paintFollowBtn();
                const myPhoto = (() => { try { return localStorage.getItem('chitplay.photo') || ''; } catch { return ''; } })();
                fb.followPlayer?.(person, { cpid: a?.id, name: profile.name, photo: myPhoto }).then(res => {
                  if (res?.mutual) {
                    try {
                      const list = JSON.parse(localStorage.getItem('chitplay.friends.local') || '[]');
                      if (!list.some(f => f.uid === person.uid || (person.cpid && f.cpid === person.cpid))) {
                        list.push({ uid: person.uid, cpid: person.cpid || '', name: person.name || 'Player', country: person.country || 'IN', gender: person.gender || 'm' });
                        localStorage.setItem('chitplay.friends.local', JSON.stringify(list));
                      }
                    } catch {}
                  }
                }).catch(() => {});
              }
            }
          }, [localIsFollowing ? '✓ Following' : '➕ Follow']);
          followBtn.dataset.following = localIsFollowing ? '1' : '0';
          paintFollowBtn();
          const cdIv = setInterval(() => {
            if (!document.body.contains(followBtn)) { clearInterval(cdIv); return; }
            paintFollowBtn();
          }, 1000);
        }

        // Row below CP ID: ONLY Followers count + Follow button (no Following here)
        const followersActionRow = (!isBot && person.uid)
          ? h('div', { class: 'hub-user-follow-bar' }, [ferBtn, followBtn].filter(Boolean))
          : null;

        // View More box: Country, Age, Following count, and Friends count (10-minute lazy fetch)
        const friendsCountPill = !isBot ? h('span', { class: 'hub-user-more-pill is-emerald' }, [`🤝 ${localFriendsCount} Friends`]) : null;
        const morePillsRow = h('div', { class: 'hub-user-more-pills' }, [fingBtn, friendsCountPill].filter(Boolean));
        const moreBox = h('div', { class: 'hub-user-more-box', hidden: true }, [factsRow, morePillsRow].filter(Boolean));
        const viewMoreBtn = h('button', {
          type: 'button',
          class: 'hub-user-more-toggle',
          onclick: async () => {
            const opening = moreBox.hidden;
            moreBox.hidden = !opening;
            viewMoreBtn.textContent = opening ? 'Hide details ▴' : 'More details ▾';
            if (opening && !isBot && !isMe && (person.uid || person.cpid)) {
              const isViewMoreFresh = viewMoreFetchedAt && (Date.now() - viewMoreFetchedAt < PROFILE_CACHE_TTL_MS);
              if (!isViewMoreFresh) {
                try {
                  const fb = await import('./firebase.js?v=20261124-0040');
                  let targetUid = (person.uid && !/^CP\d{8}$/i.test(String(person.uid))) ? person.uid : '';
                  if (!targetUid && person.cpid) {
                    const resolved = await fb.findByCpid?.(person.cpid).catch(() => null);
                    if (resolved?.uid) targetUid = resolved.uid;
                  }
                  if (targetUid) {
                    const meta = await fb.getFollowMeta?.(targetUid, true).catch(() => null);
                    if (meta && document.body.contains(moreBox)) {
                      localFollowersCount = meta.followersCount;
                      localFollowingCount = meta.followingCount;
                      localFriendsCount = meta.friendsCount ?? localFriendsCount;
                      viewMoreFetchedAt = Date.now();
                      if (ferBtn) ferBtn.textContent = `👥 ${localFollowersCount} Followers`;
                      if (fingBtn) fingBtn.textContent = `➡️ ${localFollowingCount} Following`;
                      if (friendsCountPill) friendsCountPill.textContent = `🤝 ${localFriendsCount} Friends`;
                      saveProfCache({
                        followersCount: localFollowersCount,
                        followingCount: localFollowingCount,
                        friendsCount: localFriendsCount,
                        viewMoreFetchedAt,
                      });
                    }
                  }
                } catch {}
              }
            }
          }
        }, ['More details ▾']);

        // Unified 10-minute fetch: Name, Photo, Country, Gender, Age, Followers, Following
        const fetchFullProfileFromDb = async () => {
          if (isBot || isMe || (!person.uid && !person.cpid)) return;
          try {
            const fb = await import('./firebase.js?v=20261124-0040');
            const realUid = (person.uid && !/^CP\d{8}$/i.test(String(person.uid))) ? person.uid : '';
            let fresh = realUid ? await fb.userById?.(realUid).catch(() => null) : null;
            if (!fresh && person.cpid) fresh = await fb.findByCpid?.(person.cpid).catch(() => null);
            if (!document.body.contains(nameEl)) return;

            if (fresh) {
              const newName = fresh.name || person.name;
              const newPhoto = fresh.photo !== undefined ? fresh.photo : person.photo;
              const newCountry = fresh.country || person.country || 'IN';
              const newGender = fresh.gender || person.gender || 'm';
              const newAge = fresh.age ?? curAge;
              const newMark = genderMark(newGender);
              person.name = newName;
              person.photo = newPhoto;
              person.country = newCountry;
              person.gender = newGender;
              person.age = newAge;
              if (fresh.uid) person.uid = fresh.uid;
              if (fresh.cpid) person.cpid = fresh.cpid;

              nameText.textContent = newName;
              genderDot.style.color = newMark.color;
              genderDot.style.borderColor = `${newMark.color}44`;
              genderDot.textContent = newMark.icon;
              if (newPhoto && /^(https?:|data:image\/)/i.test(String(newPhoto))) {
                const img = document.createElement('img');
                img.className = 'face-photo';
                img.alt = '';
                img.src = newPhoto;
                avEl.replaceChildren(img);
              } else if (fresh.photo === '') avEl.innerHTML = portraitSvg({ gender: newGender, skin: '#d9a273', hair: 'short' });
              factsRow.replaceChildren(
                h('span', { class: 'hub-prof-fact-chip' }, [`${flagOf(newCountry)} ${cname(newCountry)}`]),
                h('span', { class: 'hub-prof-fact-chip hub-prof-age' }, [`🎂 ${newAge} yrs`]),
              );
            }

            if (person.uid && !/^CP\d{8}$/i.test(String(person.uid))) {
              const [meta, isFing] = await Promise.all([
                fb.getFollowMeta?.(person.uid, true),
                fb.isFollowingPlayer?.(person.uid)
              ]);
              if (meta && document.body.contains(nameEl)) {
                localFollowersCount = meta.followersCount;
                localFollowingCount = meta.followingCount;
                if (ferBtn) ferBtn.textContent = `👥 ${localFollowersCount} Followers`;
                if (fingBtn) fingBtn.textContent = `➡️ ${localFollowingCount} Following`;
              }
              if (followBtn && document.body.contains(followBtn)) {
                localIsFollowing = !!isFing;
                followBtn.dataset.following = isFing ? '1' : '0';
                paintFollowBtn();
              }
            }

            saveProfCache({
              name: person.name,
              photo: person.photo || '',
              country: person.country || 'IN',
              gender: person.gender || 'm',
              age: person.age ?? curAge,
              followersCount: localFollowersCount,
              followingCount: localFollowingCount,
              friendsCount: localFriendsCount,
              viewMoreFetchedAt,
              isFollowing: localIsFollowing,
              fetchedAt: Date.now()
            });
          } catch {}
        };

        // Only fetch from database if 10 minutes have passed (or never fetched yet)
        if (!isCacheFresh) {
          fetchFullProfileFromDb();
        }

        avEl.onclick = async () => {
          if (!isCacheFresh && !person.photo) {
            await fetchFullProfileFromDb();
          }
          if (!person.photo) return;
          const zoom = h('div', {
            style: 'position:fixed; inset:0; z-index:260; background:rgba(8,5,20,0.92); backdrop-filter:blur(10px); display:grid; place-items:center; padding:24px;',
            onclick: () => zoom.remove()
          }, [
            h('div', { style: 'display:flex; flex-direction:column; align-items:center; gap:12px;' }, [
              h('img', { src: person.photo, alt: person.name, style: 'max-width:min(340px,88vw); max-height:70vh; border-radius:26px; border:2.5px solid rgba(255,210,122,0.65); box-shadow:0 24px 64px rgba(0,0,0,0.85);' }),
              h('span', { style: 'padding:6px 14px; border-radius:999px; background:rgba(255,255,255,0.12); color:#fff; font:800 12px system-ui,sans-serif;' }, [`${person.name} · Tap anywhere to close`]),
            ])
          ]);
          document.body.append(zoom);
        };

        const isInf = !!(person.isInfluencer || (person.cpid && localStorage.getItem(`chitplay.badge.cache.${String(person.cpid).toUpperCase()}`) === '1') || (person.uid && localStorage.getItem(`chitplay.badge.cache.${person.uid}`) === '1'));
        const makeAvBadge = () => h('span', {
          class: 'cp-inf-verified-av',
          title: 'Shining CPF Badge (Tap for info)',
          html: verifiedBadgeSvg(17),
          onclick: (e) => { e.stopPropagation(); openCpfBadgeInfoSheet(); }
        });
        const makeInlineBadge = () => h('span', {
          class: 'cp-inf-verified-inline',
          title: 'Shining CPF Badge (Tap for info)',
          html: verifiedBadgeSvg(16),
          onclick: () => openCpfBadgeInfoSheet()
        });
        const avWrap = h('div', { class: 'hub-prof-avatar-wrap' }, [
          h('div', { class: 'hub-prof-avatar-ring', 'aria-hidden': 'true' }),
          avEl,
          h('span', { class: 'hub-prof-lvl-badge' }, [`Lv ${lv}`]),
          ...(isInf ? [makeAvBadge()] : []),
        ]);
        const nameRow = h('div', { class: 'hub-prof-name-row' }, [
          nameEl,
          ...(isInf ? [makeInlineBadge()] : []),
        ]);
        if (!isInf && (person.uid || person.cpid) && !isBot) {
          import('./firebase.js?v=20261124-0040').then(async fb => {
            const u = person.uid ? await fb.userById?.(person.uid).catch(() => null) : await fb.findByCpid?.(person.cpid).catch(() => null);
            if (u?.isInfluencer && document.body.contains(avWrap)) {
              if (!avWrap.querySelector('.cp-inf-verified-av')) avWrap.append(makeAvBadge());
              if (!nameRow.querySelector('.cp-inf-verified-inline')) nameRow.append(makeInlineBadge());
            }
          }).catch(() => {});
        }

        const roleBadgeText = isBot ? '🤖 AI Companion' : isMe ? '👑 Your Card' : isAlreadyFriend ? '🤝 Friend' : '🎮 Real Player';
        const roleBadgeCls = isBot ? 'is-bot' : isAlreadyFriend ? 'is-synced' : 'is-real';

        const copyIdBtn = person.cpid ? (() => {
          const idTxt = h('span', {}, [`🆔 ${person.cpid}`]);
          const tagTxt = h('small', {}, ['📋 Copy']);
          return h('button', {
            type: 'button',
            class: 'hub-user-id-pill',
            onclick: async () => {
              try {
                await navigator.clipboard.writeText(person.cpid);
                tagTxt.textContent = '✓ Copied!';
                setTimeout(() => { if (document.body.contains(tagTxt)) tagTxt.textContent = '📋 Copy'; }, 1600);
              } catch {}
            }
          }, [idTxt, tagTxt]);
        })() : null;

        return h('div', { class: 'hub-prof-hero hub-prof-hero--vip hub-user-hero' }, [
          h('div', { class: 'hub-prof-cover hub-user-cover' }, [
            h('span', { class: `hub-prof-status-pill ${roleBadgeCls}` }, [roleBadgeText]),
            h('span', { class: 'hub-user-cover-lv' }, [`⭐ Level ${lv}`]),
          ]),
          h('div', { class: 'hub-prof-hero-body' }, [
            avWrap,
            nameRow,
            copyIdBtn,
            followersActionRow,
            viewMoreBtn,
            moreBox,
            isBot ? h('div', { class: 'hub-prof-bot-badge' }, [
              '🤖 AI Companion · Always ready for instant 1v1 matches & casual chats'
            ]) : null,
          ]),
        ]);
      })(),

      // 4-Card Battle KPI Matrix (Vibrant Accent Cards)
      h('div', { class: 'hub-prof-matrix', style: 'margin:12px 0;' }, [
        h('div', { class: 'hub-prof-kpi hub-prof-kpi--rate' }, [
          h('span', { class: 'hub-prof-kpi__ico', 'aria-hidden': 'true' }, ['🏆']),
          h('strong', {}, [`${winRate}%`]),
          h('small', {}, ['Win Rate']),
        ]),
        h('div', { class: 'hub-prof-kpi hub-prof-kpi--wins' }, [
          h('span', { class: 'hub-prof-kpi__ico', 'aria-hidden': 'true' }, ['⚔️']),
          h('strong', {}, [String(wins)]),
          h('small', {}, ['Wins']),
        ]),
        h('div', { class: 'hub-prof-kpi hub-prof-kpi--plays' }, [
          h('span', { class: 'hub-prof-kpi__ico', 'aria-hidden': 'true' }, ['🎮']),
          h('strong', {}, [String(matches)]),
          h('small', {}, ['Matches']),
        ]),
        h('div', { class: 'hub-prof-kpi hub-prof-kpi--streak' }, [
          h('span', { class: 'hub-prof-kpi__ico', 'aria-hidden': 'true' }, ['🔥']),
          h('strong', {}, [`${streak}d`]),
          h('small', {}, ['Streak']),
        ]),
      ]),

      // Received Gifts Showcase Section
      buildGiftShowcaseSection({
        targetUid: person.uid || '',
        targetCpid: person.cpid || '',
        storageKey: isMe ? 'me' : personKey,
        isMe,
        isBot,
      }),

      // Hierarchical Action Buttons (Primary Social/Battle + Secondary Safety Footer)
      !isMe ? (() => {
        const friendActionBtn = isAlreadyFriend
          ? h('button', { type: 'button', class: 'hub-user-act hub-user-act--unfriend', onclick: async () => {
              const ok = await showChitPlayConfirm({
                title: `Unfriend ${person.name}?`,
                text: `Remove ${person.name} from your friends list?`,
                icon: '💔',
                confirmText: 'Unfriend',
                danger: true,
              });
              if (!ok) return;
              try {
                const updated = myFriends.filter(f => !((person.cpid && f.cpid === person.cpid) || (person.uid && f.uid === person.uid) || (f.name && f.name.toLowerCase() === person.name.toLowerCase())));
                localStorage.setItem('chitplay.friends.local', JSON.stringify(updated));
                try {
                  const sent = JSON.parse(localStorage.getItem('chitplay.requests.sent') || '[]')
                    .filter(r => !((person.cpid && r.cpid === person.cpid) || (person.uid && r.uid === person.uid)));
                  localStorage.setItem('chitplay.requests.sent', JSON.stringify(sent));
                } catch {}
                if (person.uid) {
                  const fb = await import('./firebase.js?v=20261124-0040');
                  await fb.unfriend?.(person.uid).catch(() => {});
                }
                window.dispatchEvent(new CustomEvent('chitplay:friends-changed'));
              } catch {}
              modal.remove();
            } }, ['💔 Unfriend'])
          : (!isBot ? (() => {
              const checkReceived = () => {
                try {
                  const rec = JSON.parse(localStorage.getItem('chitplay.requests.received') || '[]');
                  return rec.some(r => (person.cpid && r.cpid === person.cpid) || (person.uid && (r.uid === person.uid || r.from === person.uid)));
                } catch { return false; }
              };
              const checkSent = () => {
                try {
                  const sent = JSON.parse(localStorage.getItem('chitplay.requests.sent') || '[]');
                  return sent.some(r => (person.cpid && r.cpid === person.cpid) || (person.uid && r.uid === person.uid));
                } catch { return false; }
              };
              let mode = checkReceived() ? 'received' : (checkSent() ? 'sent' : 'none');
              const addBtn = h('button', { type: 'button', class: 'hub-user-act hub-user-act--add' });
              const paintAdd = () => {
                if (mode === 'friends') {
                  addBtn.disabled = true;
                  addBtn.textContent = '✓ Already Friends';
                } else if (mode === 'received') {
                  addBtn.disabled = false;
                  addBtn.textContent = '✓ Accept Friend';
                } else if (mode === 'sent') {
                  addBtn.disabled = true;
                  addBtn.textContent = '✓ Request Sent';
                } else {
                  addBtn.disabled = false;
                  addBtn.textContent = '➕ Add Friend';
                }
              };
              paintAdd();

              // Live cloud reconciliation: unstick stale local 'Request Sent' & detect incoming/existing friendships
              (async () => {
                try {
                  const fb = await import('./firebase.js?v=20261124-0040');
                  await fb.ready?.();
                  if (!person.uid && person.cpid && fb.findByCpid) {
                    const u = await fb.findByCpid(person.cpid).catch(() => null);
                    if (u?.uid) person.uid = u.uid;
                  }
                  if (!fb.currentUser?.()) return;
                  const reqs = await fb.requests?.().catch(() => null);
                  if (!reqs || !document.body.contains(addBtn)) return;
                  const inc = (reqs.incoming || []).some(r => (person.uid && r.from === person.uid) || (person.cpid && r.cpid === person.cpid));
                  if (inc) {
                    mode = 'received';
                    paintAdd();
                    return;
                  }
                  const out = (reqs.outgoing || []).some(r => (person.uid && r.to === person.uid) || (person.cpid && r.cpid === person.cpid));
                  if (mode === 'sent' && !out) {
                    const sent = JSON.parse(localStorage.getItem('chitplay.requests.sent') || '[]')
                      .filter(r => !((person.cpid && r.cpid === person.cpid) || (person.uid && r.uid === person.uid)));
                    localStorage.setItem('chitplay.requests.sent', JSON.stringify(sent));
                    mode = 'none';
                    paintAdd();
                  }
                } catch {}
              })();

              addBtn.onclick = async () => {
                const myAcct = account();
                const myInfo = {
                  name: profile.name || 'Player',
                  cpid: myAcct?.id || '',
                  gender: myAcct?.gender || 'm',
                  country: myAcct?.country || 'IN',
                  photo: (() => { try { return localStorage.getItem('chitplay.photo') || ''; } catch { return ''; } })(),
                };
                const makeLocalFriend = () => {
                  try {
                    const fl = getLocalFriends();
                    if (!fl.some(f => (person.cpid && f.cpid === person.cpid) || (person.uid && f.uid === person.uid))) {
                      fl.unshift({ cpid: person.cpid || '', uid: person.uid || person.cpid || '', name: person.name || 'Player', photo: person.photo || '', gender: person.gender || 'm', country: person.country || 'IN', status: 'Online' });
                      localStorage.setItem('chitplay.friends.local', JSON.stringify(fl));
                    }
                    const sent = JSON.parse(localStorage.getItem('chitplay.requests.sent') || '[]')
                      .filter(r => !((person.cpid && r.cpid === person.cpid) || (person.uid && r.uid === person.uid)));
                    localStorage.setItem('chitplay.requests.sent', JSON.stringify(sent));
                    const rec = JSON.parse(localStorage.getItem('chitplay.requests.received') || '[]')
                      .filter(r => !((person.cpid && r.cpid === person.cpid) || (person.uid && (r.uid === person.uid || r.from === person.uid))));
                    localStorage.setItem('chitplay.requests.received', JSON.stringify(rec));
                    window.dispatchEvent(new CustomEvent('chitplay:friends-changed'));
                  } catch {}
                };

                addBtn.disabled = true;
                if (mode === 'received') {
                  addBtn.textContent = '⏳ Accepting…';
                  try {
                    const ps = await import('./peer-social.js?v=20261124-0040');
                    if (person.cpid) ps.acceptPeerFriendRequest?.(person.cpid, person);
                  } catch {}
                  try {
                    const fb = await import('./firebase.js?v=20261124-0040');
                    await fb.ready?.();
                    if (!person.uid && person.cpid && fb.findByCpid) {
                      const u = await fb.findByCpid(person.cpid).catch(() => null);
                      if (u?.uid) person.uid = u.uid;
                    }
                    if (person.uid) await fb.accept?.(person.uid, person, myInfo).catch(() => {});
                  } catch {}
                  makeLocalFriend();
                  mode = 'friends';
                  paintAdd();
                  return;
                }

                addBtn.textContent = '⏳ Sending…';
                try {
                  const sent = JSON.parse(localStorage.getItem('chitplay.requests.sent') || '[]');
                  if (!sent.some(r => (person.cpid && r.cpid === person.cpid) || (person.uid && r.uid === person.uid))) {
                    sent.push({ cpid: person.cpid || '', uid: person.uid || '', at: Date.now() });
                    localStorage.setItem('chitplay.requests.sent', JSON.stringify(sent));
                  }
                } catch {}
                try {
                  const ps = await import('./peer-social.js?v=20261124-0040');
                  if (person.cpid) ps.sendPeerFriendRequest?.(person.cpid, person.uid).catch(() => {});
                } catch {}
                let autoAccepted = false;
                try {
                  const fb = await import('./firebase.js?v=20261124-0040');
                  await fb.ready?.();
                  if (!person.uid && person.cpid && fb.findByCpid) {
                    const u = await fb.findByCpid(person.cpid).catch(() => null);
                    if (u?.uid) person.uid = u.uid;
                  }
                  if (person.uid && myAcct) {
                    const res = await fb.sendRequest?.(person.uid, myInfo).catch(() => null);
                    if (res?.autoAccepted) autoAccepted = true;
                  }
                } catch {}
                if (autoAccepted) {
                  makeLocalFriend();
                  mode = 'friends';
                } else {
                  mode = 'sent';
                }
                paintAdd();
              };
              return addBtn;
            })() : null);

        const blockBtn = (() => {
          const key = person.cpid || person.uid || '';
          let blockedNow = key ? isUserBlocked(key) : false;
          const blkBtn = h('button', {
            type: 'button',
            class: 'hub-user-safety-btn',
            onclick: async () => {
              blkBtn.disabled = true;
              try {
                const fb = await import('./firebase.js?v=20261124-0040');
                if (blockedNow) {
                  if (person.cpid) unblockUser(person.cpid);
                  if (person.uid) { unblockUser(person.uid); await fb.unblock(person.uid).catch(() => {}); }
                  blockedNow = false;
                  blkBtn.textContent = '🚫 Block';
                } else {
                  if (key) blockUser(key, person.name, person.uid);
                  if (person.uid) await fb.block(person.uid).catch(() => {});
                  blockedNow = true;
                  blkBtn.textContent = '🔓 Unblock';
                }
              } catch {}
              blkBtn.disabled = false;
            }
          }, [blockedNow ? '🔓 Unblock' : '🚫 Block']);
          return blkBtn;
        })();

        const reportBtn = h('button', {
          type: 'button',
          class: 'hub-user-safety-btn is-danger',
          onclick: async () => {
            const ok = await showChitPlayConfirm({
              title: `Report & Block ${person.name}?`,
              text: `Report ${person.name} for inappropriate behavior and block them automatically?`,
              icon: '🚩',
              confirmText: 'Report & Block',
              danger: true,
            });
            if (!ok) return;
            import('./admin.js').then(m => m.openTypedReportModal({
              targetUid: person.uid || '',
              targetCpid: person.cpid || '',
              targetName: person.name,
              context: 'profile',
              onSubmitted: () => {
                const key = person.cpid || person.uid || '';
                if (key) blockUser(key, person.name, person.uid);
                modal.remove();
              }
            }));
          }
        }, ['🚩 Report & Block']);

        const viewerIsMinor = !canChat(a);
        const targetIsMinor = () => !isBot && !isMe && Number(person.age) > 0 && Number(person.age) < 18;
        const minorNoticeEl = h('div', { class: 'cp-prof-minor-note', hidden: true });
        const chatBtn = h('button', { type: 'button', class: 'hub-user-act hub-user-act--chat', onclick: () => {
          modal.remove();
          if (actions.onChat) actions.onChat();
          else import('./chat.js?v=20261124-0040').then(m => m.openChat(person));
        } }, ['💬 Message']);

        const paintMinorProfileState = () => {
          if (isBot || isMe) { minorNoticeEl.hidden = true; return; }
          if (viewerIsMinor) {
            minorNoticeEl.hidden = false;
            minorNoticeEl.textContent = '🛡️ You are a Minor (Under 18): You cannot send text messages. You can send ⚔️ Game Invites & 🎁 Gifts!';
            chatBtn.textContent = '🔒 Chat (18+ Only)';
          } else if (targetIsMinor()) {
            minorNoticeEl.hidden = false;
            minorNoticeEl.textContent = `🛡️ Minor Profile (Under 18): You cannot message ${person.name}, but you can send ⚔️ Game Invites & 🎁 Gifts!`;
            chatBtn.textContent = '🔒 Minor · No Text';
          } else {
            minorNoticeEl.hidden = true;
            chatBtn.textContent = '💬 Message';
          }
        };
        paintMinorProfileState();

        // Refresh minor notice automatically if Firestore hydration updates person.age
        if (!isBot && !isMe && (person.uid || person.cpid)) {
          import('./firebase.js?v=20261124-0040').then(async fb => {
            const u = (person.uid && !/^CP\d{8}$/i.test(String(person.uid)))
              ? await fb.userById?.(person.uid).catch(() => null)
              : (person.cpid ? await fb.findByCpid?.(person.cpid).catch(() => null) : null);
            if (u?.age != null && Number(u.age) > 0 && document.body.contains(minorNoticeEl)) {
              person.age = Number(u.age);
              const ageChip = modal.querySelector('.hub-prof-age');
              if (ageChip) ageChip.textContent = `🎂 ${person.age} yrs`;
              try {
                const keys = [...new Set([person.cpid, person.uid, personKey].filter(Boolean))];
                for (const k of keys) {
                  const pk = `chitplay.profile.cache.${k}`;
                  const curP = JSON.parse(localStorage.getItem(pk) || 'null') || {};
                  localStorage.setItem(pk, JSON.stringify({ ...curP, age: person.age }));
                }
              } catch {}
              paintMinorProfileState();
            }
          }).catch(() => {});
        }

        return h('div', { class: 'hub-user-actions' }, [
          minorNoticeEl,
          h('div', { class: 'hub-user-actions__main' }, [
            h('button', { type: 'button', class: 'hub-user-act hub-user-act--battle', onclick: () => {
              modal.remove();
              if (actions.onChallenge) actions.onChallenge();
              else import('./chat.js?v=20261124-0040').then(m => m.openGamePicker(person));
            } }, ['⚔️ 1v1 Battle']),
            chatBtn,
            h('button', { type: 'button', class: 'hub-user-act hub-user-act--gift', onclick: () => {
              modal.remove();
              if (actions.onGift) actions.onGift();
              else import('./chat.js?v=20261124-0040').then(m => m.openGiftSheet(person));
            } }, ['🎁 Send Gift']),
            friendActionBtn,
          ].filter(Boolean)),
          h('div', { class: 'hub-user-actions__safety' }, [blockBtn, reportBtn]),
        ]);
      })() : null,
    ])
  ]);

  document.body.append(modal);
}
