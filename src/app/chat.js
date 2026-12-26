/**
 * Personal chat with a friend, in the Android app. Every message is checked on the phone first
 * (app/moderation.js): abuse, adult talk and contact details never leave the phone. Each adult gets
 * 10 starter messages per profile; a completed rewarded ad unlocks 50 more for that pair.
 * Report and block are one tap away in the ⋮ menu.
 * Rich features: Interactive Game Challenge cards, quick-reaction emojis, presence indicators.
 */
import { account, flagOf, genderMark, canChat, ADULT_AGE } from './account.js?v=20261124-0040';
import { gameIconSvg } from '../arcade/logo.js?v=20261124-0040';
import { check, WHY } from './moderation.js?v=20261124-0040';
import { profile } from '../persistence/profile-store.js?v=20261124-0040';
import { showChitPlayConfirm } from './dialog-confirm.js';
import {
  isUserBlocked, blockUser, unblockUser, isBlockedBy,
  acceptPeerChallenge, declinePeerChallenge, clearChatUnread
} from './peer-social.js?v=20261124-0040';
import { getBotAutoReply, isBotTarget, findBot, getBotGiftResponse } from './bots-data.js?v=20261124-0040';

const server = () => import('./firebase.js?v=20261124-0040');
const AD_BONUS = 50;

import { GIFTS, recordReceivedGift } from './profile-modal.js?v=20261124-0040';
import { chitGemSvg, getGemsBalance, spendGems, openChitGemsStoreModal } from './chitgems.js';
export { GIFTS };

/** Opens bottom sheet to send gifts: VIP ChitGems gifts (saved to receiver profile) or CP/ad gifts. */
export function openGiftSheet(friend, onGift, opts = {}) {
  const isArena = opts.mode === 'arena';
  const coinsText = h('span', { class: 'hub-gift-balance', style: 'display:inline-flex; align-items:center; gap:6px;' }, [
    `🪙 ${profile.coins.toLocaleString()} CP · `,
    h('span', { html: chitGemSvg(14), style: 'display:inline-flex;' }),
    `${getGemsBalance()}`,
  ]);
  const statusNote = h('small', { class: 'hub-sheet__note', style: 'color:#ffb3b3; text-align:center;' });
  const modeHint = h('small', { class: 'hub-sheet__note', style: 'color:#ffe082; text-align:center; display:block; margin-bottom:6px;' }, [
    isArena
      ? '⚔️ Arena Gifting: Send CP or VIP ChitGems Gifts (no in-game ads!)'
      : '🎁 VIP Gems Gifts save to receiver profile · Free gifts save locally via 1 ad'
  ]);
  const sheet = h('div', { class: 'hub-sheet hub-gift-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Send gift to ${friend.name}` }, [
    h('div', { class: 'hub-sheet__box' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', { class: 'hub-sheet__who' }, [
          h('strong', { class: 'hub-league__title' }, [`🎁 Send Gift to ${friend.name}`]),
          coinsText,
        ]),
        h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => sheet.remove() }, ['✕']),
      ]),
      modeHint,
      statusNote,
      h('div', { class: 'hub-gift-grid' }, GIFTS.map(g => {
        const isGemGift = Number(g.gems || 0) > 0;
        const arenaCost = g.coins || 100;
        const creditCoins = isGemGift ? (g.coins || 500) : (isArena ? arenaCost : 100);
        return h('button', {
          type: 'button', class: `hub-gift-item${!isArena && !isGemGift ? ' hub-gift-item--ad' : ''}`,
          style: isGemGift ? 'border-color:rgba(56,189,248,.55); background:rgba(14,165,233,.12);' : '',
          onclick: async () => {
            const now = Date.now();
            const cooldownMs = isArena ? 5000 : 10000;
            const lastSent = Number(sessionStorage.getItem(isArena ? 'chitplay.ingame.last_social' : 'chitplay.gift.last_sent') || 0);
            if (now - lastSent < cooldownMs) {
              const waitSec = Math.ceil((cooldownMs - (now - lastSent)) / 1000);
              statusNote.textContent = `⏳ Please wait ${waitSec}s before sending another ${isArena ? 'gift, message, or emoji' : 'gift'}.`;
              return;
            }
            const txId = `g_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

            if (isGemGift) {
              if (!spendGems(g.gems)) {
                openChitGemsStoreModal(h, {
                  reasonText: `Need ${g.gems} ChitGems to send ${g.name} (saved permanently to ${friend.name}'s profile!).`,
                  onUpdated: () => {
                    coinsText.replaceChildren(`🪙 ${profile.coins.toLocaleString()} CP · `, h('span', { html: chitGemSvg(14), style: 'display:inline-flex;' }), `${getGemsBalance()}`);
                  },
                });
                return;
              }
            } else if (!isArena) {
              // Chats free gifts: Show Rewarded Ad when online; saves to local profile
              try {
                const ads = await import('./native-ads.js?v=20261124-0100');
                if (navigator.onLine && ads.rewardOn?.()) {
                  statusNote.textContent = 'Loading video ad for free gift (+100 CP to friend)...';
                  const res = await ads.appRewardWithTimeout(4500);
                  if (res?.played && !res?.earned) {
                    statusNote.textContent = 'Watch the full ad to send this gift!';
                    return;
                  }
                }
              } catch {}
            } else {
              // Arena CP gifts: Deduct exact CP Coins from sender -> zero in-game ads!
              if (!profile.spend(arenaCost, { reason: `Arena Gift: ${g.name}`, peer: friend.name })) {
                statusNote.textContent = `Need ${(arenaCost - profile.coins).toLocaleString()} more CP!`;
                return;
              }
            }

            sessionStorage.setItem(isArena ? 'chitplay.ingame.last_social' : 'chitplay.gift.last_sent', String(Date.now()));
            const giftPayload = { ...g, coins: creditCoins, creditCoins, txId, inGame: isArena, vipGemGift: isGemGift };
            if (!isArena || isGemGift) {
              recordReceivedGift(friend.uid || friend.cpid || friend.name, giftPayload);
            }

            // Local + PeerJS P2P delivery
            const targetCpid = friend.cpid;
            if (targetCpid && !String(targetCpid).startsWith('BOT')) {
              import('./peer-social.js?v=20261124-0040').then(ps => {
                ps.sendPeerGift(targetCpid, giftPayload, { skipSpend: true, creditCoins, txId, inGame: isArena });
              }).catch(() => {});
            }

            sheet.remove();
            import('./confetti.js').then(m => m.confetti?.()).catch(() => {});
            onGift?.(giftPayload);
          }
        }, [
          h('span', { class: 'hub-gift-icon', 'aria-hidden': 'true' }, [g.icon]),
          h('strong', { class: 'hub-gift-name' }, [g.name]),
          isGemGift
            ? h('span', { class: 'hub-gift-cost', style: 'display:inline-flex; align-items:center; gap:3px; color:#7dd3fc;' }, [h('span', { html: chitGemSvg(12), style: 'display:inline-flex;' }), `${g.gems} Gems`])
            : h('span', { class: 'hub-gift-cost' }, [isArena ? `🪙 ${arenaCost} CP` : '🎬 Ad · +100 CP']),
        ]);
      })),
    ]),
  ]);
  document.body.append(sheet);
}

export const CHALLENGE_GAMES = [
  { slug: 'ludo', name: 'Ludo', icon: '🎲', desc: 'Board race' },
  { slug: 'chess', name: 'Chess 3D', icon: '♟️', desc: 'Strategy battle' },
  { slug: 'carrom', name: 'Carrom 3D', icon: '🎯', desc: 'Striker board' },
  { slug: 'tunnel-race', name: 'Tunnel Race', icon: '✈️', desc: 'Supersonic race' },
  { slug: 'dots-and-boxes', name: 'Dots & Boxes', icon: '🔳', desc: 'Grid territory' },
  { slug: 'bull-fight', name: 'Bull Fight', icon: '🐂', desc: 'Arena clash' },
  { slug: 'crazy-eights', name: 'Crazy Eights', icon: '🃏', desc: 'Card discard' },
  { slug: 'four-in-a-row', name: '4 in a Row', icon: '🔴', desc: 'Line up 4 discs' },
  { slug: 'mancala', name: 'Mancala', icon: '🌰', desc: 'Sow & harvest' },
  { slug: 'call-break', name: 'Call Break', icon: '♠️', desc: 'Spades tricks' },
  { slug: 'checkers', name: 'Checkers', icon: '⛀', desc: 'Jump & crown' },
  { slug: 'tic-tac-toe', name: 'Tic-Tac-Toe', icon: '⭕', desc: '3 in a row duel' },
  { slug: 'memory-match', name: 'Memory Match', icon: '🧠', desc: 'Pair flips' },
  { slug: 'snakes-and-ladders', name: 'Snakes & Ladders', icon: '🎢', desc: 'Dice board climb' },
  { slug: 'flying-chit', name: 'Flying Chit', icon: '📨', desc: 'Flap & dodge' },
  { slug: 'reversi', name: 'Reversi', icon: '⚫', desc: 'Disk flips' },
  { slug: 'nine-mens-morris', name: 'Nine Men’s Morris', icon: '🧿', desc: 'Mill alignments' },
  { slug: 'spin-duel', name: 'Spin Duel', icon: '🌀', desc: 'Top clash' },
  { slug: 'pen-fight', name: 'Pen Fight', icon: '🖊️', desc: 'Desk duel' },
  { slug: 'bingo', name: 'Bingo', icon: '🎱', desc: '5x5 lines' },
  { slug: 'hungry-snake', name: 'Snake', icon: '🐍', desc: 'Arcade snake race' },
  { slug: 'dominoes', name: '3D Dominoes', icon: '🎲', desc: 'Ivory tile duel' },
  { slug: 'super-over', name: 'Super Over Cricket', icon: '🏏', desc: '3D Cricket duel' },
];

export const G_ICONS = {
  'super-over': '🏏', ludo: '🎲', chess: '♟️', carrom: '🎯', 'tunnel-race': '✈️', 'dots-and-boxes': '🔳',
  'bull-fight': '🐂', 'crazy-eights': '🃏', 'four-in-a-row': '🔴',
  mancala: '🌰', 'call-break': '♠️', checkers: '⛀', 'tic-tac-toe': '⭕', 'memory-match': '🧠',
  'snakes-and-ladders': '🎢', 'flying-chit': '📨', reversi: '⚫', 'nine-mens-morris': '🧿',
  'spin-duel': '🌀', 'pen-fight': '🖊️', bingo: '🎱', 'hungry-snake': '🐍', dominoes: '🎲'
};

const EMOJIS = ['😂', '🔥', '👏', '👑', '🎯', '💀', '🎲', '⚔️', '🏆', '👍', '💯', '⚡'];

function h(tag, props = {}, kids = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(c => c != null && c !== false && e.append(c instanceof Node ? c : document.createTextNode(String(c))));
  return e;
}

const dayKey = () => `chitplay.msgs.${new Date().toLocaleDateString('en-CA')}`;
function today() { try { return { sent: 0, bonus: 0, ...JSON.parse(localStorage.getItem(dayKey()) || '{}') }; } catch { return { sent: 0, bonus: 0 }; } }
function saveToday(d) { try { localStorage.setItem(dayKey(), JSON.stringify(d)); } catch { /* fine */ } }

export function messagesLeft(a = account()) {
  const d = today();
  return Math.max(0, 10 + d.bonus - d.sent);
}

const REASONS = [['abuse', 'Abuse or bad words'], ['sexual', 'Sexual or adult content'], ['spam', 'Spam or asking for money'], ['fake', 'Fake profile'], ['other', 'Something else']];

/** Open game picker sheet for challenges. */
export function openGamePicker(friend, onDone) {
  const picker = h('div', { class: 'hub-sheet hub-picker-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pick a game to challenge' }, [
    h('div', { class: 'hub-sheet__box hub-picker-box' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', { class: 'hub-sheet__who' }, [
          h('strong', { class: 'hub-league__title' }, [`⚔️ Challenge ${friend.name}`]),
          h('small', { class: 'hub-sheet__note' }, ['Choose a game to play 1v1 together!']),
        ]),
        h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => picker.remove() }, ['✕']),
      ]),
      h('div', { class: 'hub-picker-grid' }, CHALLENGE_GAMES.map(g => h('button', {
        type: 'button', class: 'hub-picker-item',
        onclick: async () => {
          picker.remove();
          const code = String(Math.floor(100000 + Math.random() * 900000));
          const challengeMsg = `⚔️ [CHALLENGE:${g.slug}:${code}:${g.name}:${Date.now()}] Let's play ${g.name}! Tap Accept to join.`;
          if (onDone) {
            onDone(g, code, challengeMsg);
          } else {
            await openChat(friend, challengeMsg);
          }
        }
      }, [
        gameIconSvg(g.slug, 28) ? h('span', { 'aria-hidden': 'true', html: gameIconSvg(g.slug, 28) }) : h('span', { 'aria-hidden': 'true' }, [g.icon]),
        h('strong', {}, [g.name]),
        h('small', {}, [g.desc]),
      ]))),
    ]),
  ]);
  document.body.append(picker);
}

/** Opens the chat with a friend: friend = { uid, name, gender, country, cpid }. */
export async function openChat(friend, initialChallengeMsg) {
  const a = account();
  if (!a) return;

  let fb;
  let meUid = a?.id || 'me';
  const myIds = new Set([a?.id, a?.uid, meUid, 'me'].filter(Boolean));
  const isSample = String(friend.uid || '').startsWith('sample_');

  // Normalize IDs across cpid and uid
  let friendCpid = friend.cpid || (String(friend.id).startsWith('CP') ? friend.id : (String(friend.uid).startsWith('CP') ? friend.uid : null));
  let friendUid = (friend.uid && !String(friend.uid).startsWith('CP')) ? friend.uid : null;
  const localFriendsList = JSON.parse(localStorage.getItem('chitplay.friends.local') || '[]');
  const matchInFriends = localFriendsList.find(f =>
    (friendCpid && f.cpid === friendCpid) ||
    (friendUid && f.uid === friendUid) ||
    (!friendCpid && !friendUid && !f.cpid && !f.uid && friend.name && f.name && f.name.toLowerCase() === friend.name.toLowerCase())
  );
  if (matchInFriends) {
    if (!friendCpid && matchInFriends.cpid) friendCpid = matchInFriends.cpid;
    if (!friendUid && matchInFriends.uid && !String(matchInFriends.uid).startsWith('CP')) friendUid = matchInFriends.uid;
    if ((!friend.name || friend.name === 'Player') && matchInFriends.name) friend.name = matchInFriends.name;
    if (!friend.photo && matchInFriends.photo) friend.photo = matchInFriends.photo;
    if (friend.isGuest == null && matchInFriends.isGuest != null) friend.isGuest = matchInFriends.isGuest === true;
  }
  if (!friendCpid && friendUid) {
    const rivals = profile.recentRivals(20);
    const rMatch = rivals.find(r => r.uid && r.uid === friendUid && r.cpid);
    if (rMatch) {
      friendCpid = rMatch.cpid;
      if (!friend.photo && rMatch.photo) friend.photo = rMatch.photo;
      if ((!friend.name || friend.name === 'Player') && rMatch.name) friend.name = rMatch.name;
    }
  }

  const isRealIdentity = (friendUid && !friendUid.startsWith('bot_') && !friendUid.startsWith('sample_')) || (friendCpid && !friendCpid.startsWith('BOT') && !findBot(friendCpid));
  const botMatch = isRealIdentity ? null : findBot(friendCpid || friendUid || friend.name);
  if (botMatch) {
    if (!friendCpid) friendCpid = botMatch.cpid;
    if (!friendUid) friendUid = botMatch.uid;
    if (!friend.photo) friend.photo = botMatch.photo;
    if (!friend.name || friend.name === 'Player') friend.name = botMatch.name;
    if (!friend.country) friend.country = botMatch.country;
    if (!friend.gender) friend.gender = botMatch.gender;
    friend.isBot = true;
  }

  const isBot = Boolean(friend.isBot || isBotTarget(friendCpid, friendUid) || (friendUid && (friendUid.startsWith('bot_') || friendUid.startsWith('sample_'))) || (friendCpid && friendCpid.startsWith('BOT')));

  const canonicalId = friendCpid || friendUid || friend.name || 'rival';
  const cachedName = (friendCpid ? localStorage.getItem(`chitplay.name.cache.${friendCpid}`) : '') ||
                     (friendUid ? localStorage.getItem(`chitplay.name.cache.${friendUid}`) : '') ||
                     (canonicalId ? localStorage.getItem(`chitplay.name.cache.${canonicalId}`) : '');
  if ((!friend.name || friend.name === 'Player') && cachedName) {
    friend.name = cachedName;
  }
  if ((!friend.name || friend.name === 'Player') && friendCpid) {
    friend.name = `Player ${friendCpid.slice(-4)}`;
  }
  let fPhoto = friend.photo ||
               localStorage.getItem(`chitplay.avatar.cache.${canonicalId}`) ||
               (friendCpid ? localStorage.getItem(`chitplay.avatar.cache.${friendCpid}`) : '') ||
               (friendUid ? localStorage.getItem(`chitplay.avatar.cache.${friendUid}`) : '') ||
               '';
  if (!friend.photo && fPhoto) {
    friend.photo = fPhoto;
  }
  let chatSyncPromise = null;
  async function requireChatSync() {
    if (isBot) return true;
    const selfGuest = account()?.provider !== 'google';
    if (!selfGuest && friend.isGuest == null) {
      try {
        const chatFirebase = fb || await server();
        let latest = friendUid
          ? await chatFirebase.userById?.(friendUid, { force: true }).catch(() => null)
          : null;
        if (!latest && friendCpid) {
          latest = await chatFirebase.findByCpid?.(friendCpid).catch(() => null);
        }
        if (latest) {
          Object.assign(friend, latest);
          if (latest.isGuest == null && latest.provider === 'guest') friend.isGuest = true;
        }
      } catch {}
    }
    const otherGuest = friend.isGuest === true || friend.provider === 'guest';
    if (!selfGuest && !otherGuest) return true;
    if (chatSyncPromise) return chatSyncPromise;
    chatSyncPromise = new Promise(async (resolve) => {
      const gender = genderMark(friend.gender);
      const status = h('p', { class: 'hub-chat-sync-status', role: 'status' });
      const avatar = h('div', { class: 'hub-chat-sync-avatar' }, [
        fPhoto
          ? h('img', { src: fPhoto, alt: friend.name || 'Player' })
          : h('span', {}, [(friend.name || '?')[0].toUpperCase()]),
      ]);
      const close = (ok) => {
        modal.remove();
        resolve(ok);
      };
      const syncBtn = selfGuest ? h('button', { type: 'button', class: 'hub-chat-sync-google' }, [
        h('span', { class: 'hub-chat-sync-google__icon' }, ['G']),
        'Sync with Gmail & Unlock Chat',
      ]) : null;
      if (syncBtn) syncBtn.onclick = async () => {
        syncBtn.disabled = true;
        status.textContent = 'Connecting securely with Google…';
        try {
          const hub = await import('./hub.js?v=20261124-0040');
          const result = await hub.syncGuestWithGoogle?.((msg) => { status.textContent = msg; });
          if (!result?.ok) {
            syncBtn.disabled = false;
            status.textContent = 'Google sync cancelled or not completed. Try again.';
            return;
          }
          close(true);
        } catch {
          syncBtn.disabled = false;
          status.textContent = 'Could not sync with Gmail right now. Please try again.';
        }
      };
      const challengeBtn = h('button', {
        type: 'button',
        class: 'hub-chat-sync-action hub-chat-sync-action--challenge',
        onclick: () => { close(false); setTimeout(handleChallenge, 0); },
      }, ['⚔️ Send Game Challenge']);
      const giftBtn = h('button', {
        type: 'button',
        class: 'hub-chat-sync-action hub-chat-sync-action--gift',
        onclick: () => { close(false); setTimeout(handleGift, 0); },
      }, ['🎁 Send Gift']);
      const modal = h('div', { class: 'hub-sheet hub-chat-sync-sheet', role: 'dialog', 'aria-modal': 'true', onclick: (e) => { if (e.target === modal) close(false); } }, [
        h('div', { class: 'hub-sheet__box hub-chat-sync-box' }, [
          h('button', { type: 'button', class: 'hub-sheet__x', 'aria-label': 'Close', onclick: () => close(false) }, ['✕']),
          h('span', { class: 'hub-chat-sync-lock' }, ['🔒']),
          h('small', { class: 'hub-chat-sync-kicker' }, ['GUEST CHAT PROTECTION']),
          avatar,
          h('strong', { class: 'hub-chat-sync-name' }, [`${flagOf(friend.country)} ${friend.name}`]),
          h('div', { class: 'hub-chat-sync-facts' }, [
            h('span', {}, [`${gender.icon} ${gender.label}`]),
            h('span', {}, [friend.cpid || 'ChitPlay profile']),
          ]),
          h('h2', { class: 'hub-chat-sync-title' }, [selfGuest
            ? 'Your account is a Guest ID'
            : 'This profile is a Guest ID']),
          h('p', { class: 'hub-chat-sync-copy' }, [
            selfGuest
              ? 'To turn on text chat, sync your Guest ID with Gmail. Your profile, CPID and game records stay safe.'
              : `${friend.name} has a Guest ID. You can send Gifts and Game Challenges now, but text chat needs this profile to be synced with Gmail.`,
          ]),
          selfGuest ? h('div', { class: 'hub-chat-sync-points' }, [
            h('span', {}, ['✓ Guest-safe challenges and gifting remain available']),
            h('span', {}, ['✓ Same CPID stays after Gmail sync']),
            h('span', {}, ['✓ Profile recovery on new phones']),
          ]) : null,
          syncBtn,
          h('div', { class: 'hub-chat-sync-actions' }, [challengeBtn, giftBtn]),
          h('button', { type: 'button', class: 'hub-chat-sync-cancel', onclick: () => close(false) }, ['Not now']),
          status,
        ]),
      ]);
      document.body.append(modal);
    });
    try {
      return await chatSyncPromise;
    } finally {
      chatSyncPromise = null;
    }
  }
  const cacheKey = `chitplay.chat.cache.${canonicalId}`;

  // Register active chat for live messaging & unread tracking
  window.__chitplay_active_chat = friendCpid || canonicalId;
  if (friendCpid) clearChatUnread(friendCpid);
  if (friendUid) clearChatUnread(friendUid);

  const stops = [];
  const close = () => {
    window.__chitplay_active_chat = null;
    if (friendCpid) clearChatUnread(friendCpid);
    if (friendUid) clearChatUnread(friendUid);
    stops.forEach(s => { try { s(); } catch {} });
    sheet.remove();
  };
  const m = genderMark(friend.gender);
  const state = h('small', { class: 'hub-chat__state' }, ['…']);
  const list = h('div', { class: 'hub-chat__list', role: 'log', 'aria-live': 'polite' });
  const input = h('input', { class: 'hub-onb__input hub-chat__input', maxlength: '300', placeholder: 'Type a message…', 'aria-label': `Message to ${friend.name}`, enterkeyhint: 'send' });
  const inputWrap = h('div', { class: 'hub-chat__input-wrap' }, [input]);
  const sendBtn = h('button', { type: 'button', class: 'hub-chat__send', 'aria-label': 'Send' }, ['➤']);
  
  function triggerSendCooldown() {
    // No 5s lock; continuous messaging allowed
  }

  const handleChallenge = () => {
    openGamePicker(friend, (g, code, challengeMsg) => {
      sendDirect(challengeMsg);
    });
  };

  const handleGift = () => {
    openGiftSheet(friend, (g) => {
      const giftMsg = `🎁 [GIFT:${g.id}:${g.icon}:${g.name}:${g.coins}]`;
      sendDirect(giftMsg);
    });
  };

  const headChallengeBtn = h('button', { type: 'button', class: 'hub-chat__challenge-head-btn', 'aria-label': 'Challenge to game', onclick: handleChallenge }, ['⚔️ Play']);
  const giftBtn = h('button', { type: 'button', class: 'hub-chat__gift-btn', title: 'Send virtual gift with coins', onclick: handleGift }, ['🎁']);
  const emojiTray = h('div', { class: 'hub-chat__emojitray', hidden: true });
  const emojiToggleBtn = h('button', {
    type: 'button',
    class: 'hub-chat__emo-btn',
    title: 'Quick Emojis & Replies',
    'aria-label': 'Quick Emojis',
    onclick: () => {
      emojiTray.hidden = !emojiTray.hidden;
      emojiToggleBtn.classList.toggle('is-open', !emojiTray.hidden);
    }
  }, ['😊']);
  const QUICK_PHRASES = ['👋 Hey!', '🎮 Let’s play!', '🔥 GG!', '⚔️ Rematch?'];
  emojiTray.append(
    h('div', { class: 'hub-chat__emo-row' }, EMOJIS.map(em => h('button', {
      type: 'button',
      class: 'hub-chat__emo-chip',
      onclick: () => {
        input.value = (input.value ? `${input.value} ` : '') + em;
        input.focus();
      }
    }, [em]))),
    h('div', { class: 'hub-chat__quick-row' }, QUICK_PHRASES.map(ph => h('button', {
      type: 'button',
      class: 'hub-chat__quick-pill',
      onclick: () => {
        emojiTray.hidden = true;
        emojiToggleBtn.classList.remove('is-open');
        sendDirect(ph);
      }
    }, [ph])))
  );
  const note = h('p', { class: 'hub-chat__note', role: 'status' });
  const left = h('small', { class: 'hub-chat__left' });

  // Local analytics only; Firestore is authoritative for the pair quota.
  const dayStr = new Date().toLocaleDateString('en-CA');
  const chatSentKey = `chitplay.chat.sent.${canonicalId}.${dayStr}`;
  const incChatSent = () => {
    const c = Number(localStorage.getItem(chatSentKey) || 0) + 1;
    localStorage.setItem(chatSentKey, String(c));
    return c;
  };
  let quotaRemaining = null;
  let quotaPopup = null;
  const quotaCacheKey = () => `chitplay.chat.quota.${a?.uid || a?.id}.${friendUid || canonicalId}`;
  const readCachedQuota = () => {
    try {
      const cached = JSON.parse(localStorage.getItem(quotaCacheKey()) || 'null');
      if (!cached || Date.now() - Number(cached.updatedAt || 0) > 24 * 60 * 60 * 1000) return null;
      const remaining = Number(cached.remaining);
      return Number.isFinite(remaining) && remaining >= 0 ? { ...cached, remaining } : null;
    } catch {
      return null;
    }
  };
  const writeCachedQuota = (remaining) => {
    try {
      localStorage.setItem(quotaCacheKey(), JSON.stringify({
        remaining: Math.max(0, Number(remaining || 0)),
        updatedAt: Date.now(),
      }));
    } catch {}
  };
  quotaRemaining = readCachedQuota()?.remaining ?? null;

  const getIsFriend = () => {
    try {
      const flist = JSON.parse(localStorage.getItem('chitplay.friends.local') || '[]');
      if (flist.some(f => (friendCpid && f.cpid === friendCpid) || (friendUid && f.uid === friendUid))) return true;
    } catch {}
    return false;
  };
  let isFriend = getIsFriend();
  const iAmMinor = !canChat(a);
  const isFriendMinor = () => !isBot && !isSample && Number(friend?.age) > 0 && Number(friend.age) < ADULT_AGE;
  const isAgeChatLocked = () => !isBot && !isSample && (iAmMinor || isFriendMinor());

  const ageSafeBanner = h('div', { class: 'cp-chat-safeban', hidden: true });
  const paintAgeSafeBanner = () => {
    if (!isAgeChatLocked()) {
      ageSafeBanner.hidden = true;
      ageSafeBanner.replaceChildren();
      return;
    }
    ageSafeBanner.hidden = false;
    const msg = iAmMinor
      ? `🛡️ You are a Minor (Under ${ADULT_AGE}): Free-text messaging is off for safety. You can send ⚔️ Game Challenges & 🎁 Gifts!`
      : `🛡️ Minor Profile (Under ${ADULT_AGE}): You cannot send text messages to ${friend.name}. You can send ⚔️ Game Challenges & 🎁 Gifts!`;
    ageSafeBanner.replaceChildren(
      h('p', {}, [msg]),
      h('div', { class: 'cp-chat-safeban__row' }, [
        h('button', {
          type: 'button',
          class: 'cp-chat-safeban__btn',
          onclick: () => handleChallenge()
        }, ['⚔️ Game Challenge']),
        h('button', {
          type: 'button',
          class: 'cp-chat-safeban__btn cp-chat-safeban__btn--gift',
          onclick: () => handleGift()
        }, ['🎁 Send Gift']),
      ]),
    );
  };

  const paintLeft = () => {
    if (isUserBlocked(friendCpid) || (friendUid && isUserBlocked(friendUid)) || isBlockedBy(friendCpid) || (friendUid && isBlockedBy(friendUid))) {
      input.disabled = true;
      sendBtn.disabled = true;
      emojiToggleBtn.disabled = true;
      headChallengeBtn.disabled = true;
      giftBtn.disabled = true;
      ageSafeBanner.hidden = true;
      left.replaceChildren(h('span', { style: 'color:#ff6b6b; font-weight:700;' }, ['⛔ This user is blocked.']));
      return;
    }

    if (isAgeChatLocked()) {
      input.disabled = true;
      sendBtn.disabled = true;
      emojiToggleBtn.disabled = true;
      giftBtn.disabled = false;          // Rewarded Chat Gifting stays allowed for both!
      headChallengeBtn.disabled = false; // 1v1 Game Challenges stay allowed for both!
      input.value = '';
      input.placeholder = iAmMinor
        ? `🔒 Minor Mode (Under ${ADULT_AGE}) · Use ⚔️ Challenge or 🎁 Gift`
        : `🔒 Minor Player (Under ${ADULT_AGE}) · Use ⚔️ Challenge or 🎁 Gift`;
      paintAgeSafeBanner();
      left.replaceChildren(h('span', { style: 'color:#fde047; font-weight:700;' }, [
        iAmMinor
          ? `🛡️ You are a Minor (<${ADULT_AGE}): Text chat off · ⚔️ Challenges & 🎁 Gifts ON`
          : `🛡️ Player is a Minor (<${ADULT_AGE}): Text chat off · ⚔️ Challenges & 🎁 Gifts ON`
      ]));
      return;
    }

    ageSafeBanner.hidden = true;
    const quotaExhausted = !isBot && !isSample && quotaRemaining === 0;
    input.disabled = false;
    sendBtn.disabled = false;
    emojiToggleBtn.disabled = false;
    giftBtn.disabled = false;
    headChallengeBtn.disabled = false;
    input.placeholder = quotaExhausted ? 'Watch an ad to unlock 50 messages' : 'Type a message…';
    left.replaceChildren(h('span', { style: quotaExhausted ? 'color:#ffe082; font-weight:800;' : '' }, [
          isBot || isSample
            ? '🤖 AI companion chat'
            : quotaRemaining == null
              ? '🎁 Loading this profile’s messages…'
              : quotaExhausted
                ? '🔒 Chat limit reached — tap Send to unlock the next 50'
              : `🎁 ${quotaRemaining} message${quotaRemaining === 1 ? '' : 's'} left with ${friend.name}`,
        ]));
  };

  function openQuotaPopup(mode = 'exhausted') {
    if (quotaPopup || isBot || isSample) return;
    const isReceiverGift = mode === 'receiver';
    const isSenderUnlock = mode === 'sender';
    const ageText = Number(friend.age) > 0 ? `${friend.age} years` : 'Age verified';
    const gender = genderMark(friend.gender);
    const avatar = h('div', { class: 'hub-chat-quota-avatar' }, [
      fPhoto
        ? h('img', { src: fPhoto, alt: friend.name || 'Player' })
        : h('span', {}, [(friend.name || '?')[0].toUpperCase()]),
    ]);
    const status = h('p', { class: 'hub-chat-quota-status', role: 'status' });
    const watchButton = h('button', {
      type: 'button',
      class: `hub-chat-quota-action${isReceiverGift ? ' is-gift' : ''}`,
    }, [isReceiverGift ? '✓ Start Chatting' : '▶ Watch Ad & Unlock 50 Messages']);
    const close = () => { quotaPopup?.remove(); quotaPopup = null; };

    watchButton.onclick = async () => {
      if (isReceiverGift) { close(); return; }
      watchButton.disabled = true;
      status.textContent = 'Loading rewarded ad…';
      try {
        const ads = await import('./native-ads.js?v=20261124-0100');
        const cooldown = ads.getRewardCooldownRemaining?.() || 0;
        if (cooldown > 0) {
          status.textContent = `Please wait ${cooldown}s before watching another ad.`;
          return;
        }
        if (!ads.rewardOn?.()) {
          status.textContent = 'Ad unavailable? Please try again later.';
          return;
        }
        const earned = await ads.appReward();
        if (!earned) {
          status.textContent = 'Complete the rewarded ad to unlock your next 50 messages.';
          return;
        }
        const chatFb = fb || await server();
        if (!chatFb || !friendUid) throw new Error('chat quota unavailable');
        const next = await chatFb.unlockChatQuota(friendUid);
        quotaRemaining = Number(next?.remaining || AD_BONUS);
        writeCachedQuota(quotaRemaining);
        note.textContent = `✓ ${AD_BONUS} messages unlocked with ${friend.name}.`;
        paintLeft();
        close();
      } catch {
        status.textContent = 'Ad unavailable? Please try again later.';
      } finally {
        watchButton.disabled = false;
      }
    };

    quotaPopup = h('div', { class: 'hub-sheet hub-chat-quota-sheet', role: 'dialog', 'aria-modal': 'true' }, [
      h('div', { class: 'hub-sheet__box hub-chat-quota-box' }, [
        h('button', { type: 'button', class: 'hub-sheet__x', 'aria-label': 'Close', onclick: close }, ['✕']),
        avatar,
        h('strong', { class: 'hub-chat-quota-name' }, [`${flagOf(friend.country)} ${friend.name}`]),
        h('div', { class: 'hub-chat-quota-facts' }, [
          h('span', {}, [ageText]),
          h('span', {}, [`${gender.icon} ${gender.label}`]),
          h('span', {}, [friend.cpid || 'Verified profile']),
        ]),
        h('h2', { class: 'hub-chat-quota-title' }, [isReceiverGift
          ? '🎁 You received 10 free messages!'
          : isSenderUnlock
            ? `Unlock chat with ${friend.name}`
            : '50 messages finished!']),
        h('p', { class: 'hub-chat-quota-copy' }, [isReceiverGift
          ? `${friend.name} sent you the first message. Enjoy 10 free replies—no ad needed right now.`
          : isSenderUnlock
            ? `Watch one rewarded ad to unlock your first 50 free messages with ${friend.name}.`
            : 'Watch a rewarded ad to unlock your next 50 messages with this person.']),
        !isReceiverGift ? h('small', { class: 'hub-chat-quota-detail' }, [
          isSenderUnlock
            ? `After these 50 messages, each next 50-message pack with ${friend.name} needs one completed rewarded ad.`
            : 'Your quota and their quota are separate. This unlock is only for your messages to this profile.',
        ]) : null,
        !isReceiverGift ? h('div', { style: 'display:flex; flex-direction:column; gap:8px; width:100%; margin:8px 0 4px;' }, [
          h('button', {
            type: 'button',
            class: 'hub-chat-quota-btn',
            style: 'background:linear-gradient(135deg,#0284c7,#2563eb); color:#fff; display:inline-flex; align-items:center; justify-content:center; gap:7px;',
            onclick: async () => {
              if (!spendGems(1)) {
                close();
                openChitGemsStoreModal(h, {
                  reasonText: 'Get ChitGems to unlock chats instantly with zero ads!',
                  onUpdated: () => openQuotaPopup(mode),
                });
                return;
              }
              try {
                const chatFb = fb || await server();
                if (!chatFb || !friendUid) throw new Error('chat quota unavailable');
                const next = await chatFb.unlockChatQuota(friendUid);
                quotaRemaining = Number(next?.remaining || AD_BONUS);
                writeCachedQuota(quotaRemaining);
                note.textContent = `✓ ${AD_BONUS} messages unlocked with 1 ChitGem!`;
                paintLeft();
                close();
              } catch {
                status.textContent = 'Could not unlock right now. Try again.';
              }
            },
          }, [h('span', { html: chitGemSvg(16), style: 'display:inline-flex;' }), 'Unlock Instantly · 1 ChitGem (No Ad)']),
          h('button', {
            type: 'button',
            class: 'hub-chat-quota-btn',
            style: 'background:rgba(255,215,115,.14); border:1px solid rgba(255,215,115,.45); color:#fde68a;',
            onclick: async () => {
              try {
                const chatFb = fb || await server();
                const myUid = chatFb?.currentUser?.()?.uid;
                if (!chatFb || !myUid || !friendUid) throw new Error('Sign in required');
                const spent = await chatFb.spendCpfPoints(myUid, 1, 'Unlock Chat');
                if (!spent?.ok) {
                  status.textContent = 'Not enough CPF Coins! Collect CPF or use ChitGems / Watch Ad.';
                  return;
                }
                const next = await chatFb.unlockChatQuota(friendUid);
                quotaRemaining = Number(next?.remaining || AD_BONUS);
                writeCachedQuota(quotaRemaining);
                note.textContent = `✓ ${AD_BONUS} messages unlocked with 1 CPF!`;
                paintLeft();
                close();
              } catch {
                status.textContent = 'Sign in to use CPF Coins, or Watch Ad below.';
              }
            },
          }, ['Unlock · 1 CPF Coin (No Ad)']),
          watchButton,
        ]) : watchButton,
        status,
        h('small', { class: 'hub-chat-quota-policy' }, ['Unlock with ChitGems or CPF to skip ads, or watch 1 ad in full.']),
      ]),
    ]);
    document.body.append(quotaPopup);
  }

  const handleProfile = () => {
    import('./profile-modal.js?v=20261124-0040').then(m => m.openUserProfileModal(friend, {
      onGift: handleGift,
      onChallenge: handleChallenge,
    }));
  };

  const updateBlockBtn = () => {
    const isBlk = isUserBlocked(friendCpid) || (friendUid && isUserBlocked(friendUid));
    blockBtn.textContent = isBlk ? '🔓 Unblock' : '⛔ Block';
    if (unfriendBtn) unfriendBtn.hidden = !getIsFriend();
  };

  const handleClearHistory = async () => {
    menu.hidden = true;
    const ok = await showChitPlayConfirm({
      title: 'Clear Chat History?',
      text: `Delete all messages with ${friend.name} on this phone?`,
      icon: '🗑️',
      confirmText: 'Clear Messages',
      danger: true,
    });
    if (!ok) return;
    localMsgs.length = 0;
    saveCached([]);
    localStorage.removeItem(`chitplay.chat.cache.${canonicalId}`);
    const altKeys = [friendCpid, friendUid, friend.cpid, friend.uid, friend.name].filter(Boolean);
    for (const alt of altKeys) {
      localStorage.removeItem(`chitplay.chat.cache.${alt}`);
    }
    localStorage.removeItem(`chitplay.chat.touch.${canonicalId}`);
    renderLocalList();
    note.textContent = '✓ Chat history completely deleted';
  };

  const handleHideConvo = async () => {
    menu.hidden = true;
    const ok = await showChitPlayConfirm({
      title: 'Hide Conversation?',
      text: `Hide conversation with ${friend.name}? It will return when a new message arrives.`,
      icon: '🙈',
      confirmText: 'Hide Chat',
    });
    if (!ok) return;
    const { hideConversation } = await import('./peer-social.js?v=20261124-0040');
    hideConversation(canonicalId);
    if (friendCpid) hideConversation(friendCpid);
    close();
  };

  const blockBtn = h('button', { type: 'button', onclick: async () => {
    menu.hidden = true;
    const isBlk = isUserBlocked(friendCpid) || (friendUid && isUserBlocked(friendUid));
    if (isBlk) {
      if (friendCpid) unblockUser(friendCpid);
      if (friendUid) unblockUser(friendUid);
      note.textContent = `✓ ${friend.name} unblocked`;
      updateBlockBtn();
      paintLeft();
    } else {
      const ok = await showChitPlayConfirm({
        title: `Block ${friend.name}?`,
        text: `You will not receive messages or game challenges from ${friend.name}.`,
        icon: '⛔',
        confirmText: 'Block Player',
        danger: true,
      });
      if (!ok) return;
      if (friendCpid) blockUser(friendCpid, friend.name, friendUid);
      else if (friendUid) blockUser(friendUid, friend.name, friendUid);
      try { const fb = await server(); await fb.block(friend.uid); await fb.unfriend(friend.uid).catch(() => {}); } catch {}
      note.textContent = `⛔ ${friend.name} blocked`;
      updateBlockBtn();
      paintLeft();
    }
  } }, ['⛔ Block']);

  const unfriendBtn = h('button', { type: 'button', onclick: async () => {
    menu.hidden = true;
    const ok = await showChitPlayConfirm({
      title: `Unfriend ${friend.name}?`,
      text: `Remove ${friend.name} from your friends list?`,
      icon: '💔',
      confirmText: 'Unfriend',
      danger: true,
    });
    if (!ok) return;
    try {
      const flist = JSON.parse(localStorage.getItem('chitplay.friends.local') || '[]');
      const updated = flist.filter(f => !(
        (friendCpid && f.cpid === friendCpid) ||
        (friendUid && f.uid === friendUid) ||
        (!friendCpid && !friendUid && !f.cpid && !f.uid && f.name && f.name.toLowerCase() === (friend.name || '').toLowerCase())
      ));
      localStorage.setItem('chitplay.friends.local', JSON.stringify(updated));
    } catch {}
    note.textContent = `💔 ${friend.name} removed from friends`;
    updateBlockBtn();
    paintLeft();
  } }, ['💔 Unfriend']);

  const reportBtn = h('button', { type: 'button', onclick: () => {
    menu.hidden = true;
    import('./admin.js').then(m => m.openTypedReportModal({
      targetUid: friendUid || friend.uid || '',
      targetCpid: friendCpid || friend.cpid || '',
      targetName: friend.name,
      context: 'chat',
      onSubmitted: () => {
        if (friendCpid) blockUser(friendCpid, friend.name, friendUid);
        else if (friendUid) blockUser(friendUid, friend.name, friendUid);
        note.textContent = `🚩 Reported and blocked ${friend.name}`;
        updateBlockBtn();
        paintLeft();
      }
    }));
  } }, ['🚩 Report & Block']);

  const menu = h('div', { class: 'hub-chat__menu', hidden: true }, [
    h('button', { type: 'button', onclick: () => { menu.hidden = true; handleProfile(); } }, ['👤 Gamer Profile']),
    h('button', { type: 'button', onclick: () => { menu.hidden = true; handleChallenge(); } }, ['⚔️ Game Challenge']),
    h('button', { type: 'button', onclick: () => { menu.hidden = true; handleGift(); } }, ['🎁 Send Gift']),
    unfriendBtn,
    h('button', { type: 'button', onclick: handleClearHistory }, ['🗑️ Clear Chat History']),
    h('button', { type: 'button', onclick: handleHideConvo }, ['🙈 Hide Conversation']),
    reportBtn,
    blockBtn,
  ]);

  // Circular Cropped Avatar & Cached/Refreshed Profile for Chat Header
  try {
    const cachedProf = JSON.parse(localStorage.getItem(`chitplay.profile.cache.${friendCpid || friendUid}`) || 'null');
    if (cachedProf) {
      if (cachedProf.name) friend.name = cachedProf.name;
      if (cachedProf.photo) { friend.photo = cachedProf.photo; fPhoto = cachedProf.photo; }
      if (cachedProf.country) friend.country = cachedProf.country;
      if (cachedProf.gender) friend.gender = cachedProf.gender;
      if (cachedProf.age != null) friend.age = cachedProf.age;
    }
  } catch {}
  const cpfChatBadgeDataUri = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><polygon points="32,3 55,18 55,46 32,61 9,46 9,18" fill="#0ea5e9" stroke="#fde047" stroke-width="4"/><polygon points="32,10 47,21 47,43 32,54 17,43 17,21" fill="#4c1d95"/><text x="32" y="38" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="900" font-size="16">CPF</text></svg>');
  const avatarHeader = h('div', { class: 'hub-chat-header-avatar', style: 'cursor:pointer;', title: 'View Gamer Profile', onclick: handleProfile }, [
    fPhoto ? h('img', { src: fPhoto, alt: friend.name }) : h('span', {}, [(friend.name || '?')[0].toUpperCase()])
  ]);
  const liveStatusDot = h('span', { class: 'hub-chat-live-dot', 'data-state': 'offline', 'aria-hidden': 'true' });
  const avatarHeaderWrap = h('div', { style: 'position:relative; width:42px; height:42px; flex:none; margin-right:2px;' }, [avatarHeader, liveStatusDot]);
  const headNameEl = h('strong', { style: 'display:inline-flex; align-items:center; gap:5px;' }, [`${flagOf(friend.country)} ${friend.name} `, h('span', { style: `color:${m.color}` }, [m.icon])]);
  const applyChatInfBadge = () => {
    if (!avatarHeaderWrap.querySelector('.cp-inf-verified-av')) {
      avatarHeaderWrap.append(h('span', {
        title: 'Shining CPF Badge',
        class: 'cp-inf-verified-av',
        style: 'bottom:-4px; right:-5px; width:20px; height:20px; background:#130b2c; border:1.5px solid #fde047; pointer-events:none;'
      }, [h('img', { src: cpfChatBadgeDataUri, alt: 'CPF', style: 'width:15px; height:15px; display:block;' })]));
    }
  };
  const hasCachedBadge = !!(friend.isInfluencer || (friendCpid && localStorage.getItem(`chitplay.badge.cache.${String(friendCpid).toUpperCase()}`) === '1') || (friendUid && localStorage.getItem(`chitplay.badge.cache.${friendUid}`) === '1'));
  if (hasCachedBadge) {
    friend.isInfluencer = true;
    applyChatInfBadge();
  } else if (!friend.isBot && (friendUid || friendCpid)) {
    import('./firebase.js?v=20261124-0040').then(async fb => {
      const u = friendUid ? await fb.userById?.(friendUid).catch(() => null) : await fb.findByCpid?.(friendCpid).catch(() => null);
      if (u?.isInfluencer) {
        friend.isInfluencer = true;
        try {
          if (friendCpid) localStorage.setItem(`chitplay.badge.cache.${String(friendCpid).toUpperCase()}`, '1');
          if (friendUid) localStorage.setItem(`chitplay.badge.cache.${friendUid}`, '1');
        } catch {}
        applyChatInfBadge();
      }
      if (u?.age != null && document.body.contains(sheet)) {
        friend.age = Number(u.age);
        try {
          const pk = `chitplay.profile.cache.${friendCpid || friendUid}`;
          const curP = JSON.parse(localStorage.getItem(pk) || 'null') || {};
          localStorage.setItem(pk, JSON.stringify({ ...curP, age: friend.age }));
        } catch {}
        paintLeft();
        renderLocalList();
      }
    }).catch(() => {});
  }

  const onProfRefreshed = (ev) => {
    const d = ev?.detail;
    if (!d || !document.body.contains(headNameEl)) return;
    if ((friendCpid && d.cpid === friendCpid) || (friendUid && d.uid === friendUid)) {
      const nm = genderMark(d.gender || friend.gender);
      friend.name = d.name || friend.name;
      if (d.photo) friend.photo = d.photo;
      if (d.country) friend.country = d.country;
      if (d.gender) friend.gender = d.gender;
      if (d.isGuest != null) friend.isGuest = d.isGuest === true;
      if (d.age != null) { friend.age = d.age; paintLeft(); }
      if (d.isInfluencer) friend.isInfluencer = true;
      headNameEl.replaceChildren(
        document.createTextNode(`${flagOf(friend.country)} ${friend.name} `),
        h('span', { style: `color:${nm.color}` }, [nm.icon])
      );
      if (d.photo) avatarHeader.replaceChildren(h('img', { src: d.photo, alt: friend.name }));
      if (friend.isInfluencer) applyChatInfBadge();
    }
  };
  window.addEventListener('chitplay:profile-refreshed', onProfRefreshed);

  const sheet = h('div', { class: 'hub-sheet hub-chat', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Chat with ${friend.name}` }, [
    h('div', { class: 'hub-sheet__box hub-chat__box' }, [
      h('div', { class: 'hub-chat__head' }, [
        h('button', { type: 'button', class: 'hub-chat__icon hub-chat__back', 'aria-label': 'Back', onclick: close }, ['‹']),
        avatarHeaderWrap,
        h('div', { class: 'hub-chat__who', style: 'cursor:pointer;', title: 'View Gamer Profile', onclick: handleProfile }, [
          headNameEl,
          state
        ]),
        headChallengeBtn,
        h('button', { type: 'button', class: 'hub-chat__icon', 'aria-label': 'More', onclick: (e) => { e.stopPropagation(); updateBlockBtn(); menu.hidden = !menu.hidden; } }, ['⋮']),
        menu,
      ]),
      ageSafeBanner,
      list,
      note,
      emojiTray,
      h('div', { class: 'hub-chat__bar' }, [
        giftBtn,
        h('div', { class: 'hub-chat__composer' }, [emojiToggleBtn, inputWrap]),
        sendBtn,
      ]),
      left,
      h('div', { class: 'hub-chat__footer', 'aria-label': 'ChitPlay' }, [
        h('img', { class: 'hub-footer-brand__logo', src: '/assets/chitplay-footer.webp', alt: 'ChitPlay' }),
      ]),
    ]),
  ]);
  sheet.addEventListener('click', (e) => {
    if (!menu.hidden && !e.target.closest('.hub-chat__menu') && !e.target.closest('[aria-label="More"]')) {
      menu.hidden = true;
    }
    if (document.activeElement === input && !e.target.closest('.hub-chat__bar, input, textarea, .hub-chat__emojitray')) {
      input.blur();
    }
  });
  document.querySelectorAll('.hub-chat').forEach(el => el.remove());
  document.body.append(sheet);
  updateBlockBtn();
  paintLeft();

  // Use the shared 24h profile cache; age is monotonic, so a stale adult/minor boundary remains conservative.
  if (!isBot && !isSample && (friendUid || friendCpid)) {
    server().then(async fbMod => {
      await fbMod.ready?.().catch(() => {});
      let u = friendUid ? await fbMod.userById?.(friendUid).catch(() => null) : null;
      if (!u && friendCpid) u = await fbMod.findByCpid?.(friendCpid).catch(() => null);
      if (u && document.body.contains(sheet)) {
        if (u.uid && !friendUid) { friendUid = u.uid; friend.uid = u.uid; }
        if (u.cpid && !friendCpid) { friendCpid = u.cpid; friend.cpid = u.cpid; }
        if (u.isGuest != null) friend.isGuest = u.isGuest === true;
        else if (u.provider === 'guest') friend.isGuest = true;
        if (u.isInfluencer) {
          friend.isInfluencer = true;
          applyChatInfBadge();
        }
        if (u.age != null && Number(u.age) > 0) {
          const freshAge = Number(u.age);
          friend.age = freshAge;
          try {
            const keys = [...new Set([friendCpid, friendUid, canonicalId].filter(Boolean))];
            for (const k of keys) {
              const pk = `chitplay.profile.cache.${k}`;
              const curP = JSON.parse(localStorage.getItem(pk) || 'null') || {};
              localStorage.setItem(pk, JSON.stringify({ ...curP, age: freshAge }));
            }
            const fl = JSON.parse(localStorage.getItem('chitplay.friends.local') || '[]');
            let fCh = false;
            for (const f of fl) {
              if ((friendCpid && f.cpid === friendCpid) || (friendUid && f.uid === friendUid)) {
                f.age = freshAge;
                fCh = true;
              }
            }
            if (fCh) localStorage.setItem('chitplay.friends.local', JSON.stringify(fl));
          } catch {}
          paintLeft();
          renderLocalList();
        }
      }
    }).catch(() => {});
  }

  const getCached = () => {
    try {
      const main = JSON.parse(localStorage.getItem(`chitplay.chat.cache.${canonicalId}`) || '[]');
      const altKeys = [friendCpid, friendUid, friend.cpid, friend.uid, friend.name].filter(k => k && k !== canonicalId);
      let migrated = false;
      for (const alt of altKeys) {
        try {
          const raw = localStorage.getItem(`chitplay.chat.cache.${alt}`);
          if (raw) {
            const extra = JSON.parse(raw);
            if (Array.isArray(extra) && extra.length) {
              for (const m of extra) {
                if (!main.some(x => x.id === m.id || (x.from === m.from && x.text === m.text && Math.abs((x.at?.toMillis ? x.at.toMillis() : (typeof x.at === 'number' ? x.at : 0)) - (m.at?.toMillis ? m.at.toMillis() : (typeof m.at === 'number' ? m.at : 0))) < 2000))) {
                  main.push(m);
                }
              }
            }
            localStorage.removeItem(`chitplay.chat.cache.${alt}`);
            migrated = true;
          }
        } catch {}
      }
      main.sort((a, b) => toMs(a.at) - toMs(b.at));
      if (migrated) {
        localStorage.setItem(`chitplay.chat.cache.${canonicalId}`, JSON.stringify(main.slice(-60)));
      }
      return main;
    } catch { return []; }
  };

  const toMs = (v) => (typeof v === 'number' ? v : (v?.toMillis ? v.toMillis() : (typeof v?.seconds === 'number' ? v.seconds * 1000 : 0)));

  const saveCached = (arr) => {
    try {
      const normalized = arr.slice(-60).map(m => ({ ...m, at: toMs(m.at) || Date.now() }));
      localStorage.setItem(`chitplay.chat.cache.${canonicalId}`, JSON.stringify(normalized));
      // Purge alternate duplicate keys so only one canonical conversation exists in the inbox
      const altKeys = [friendCpid, friendUid, friend.cpid, friend.uid, friend.name].filter(k => k && k !== canonicalId);
      for (const alt of altKeys) {
        localStorage.removeItem(`chitplay.chat.cache.${alt}`);
      }
    } catch {}
  };

  let localMsgs = getCached();

  // Start Offline for real users until live presence confirms Online; Bots stay Online
  const initStatus = isBot ? (friend.status || 'Online') : 'Offline';
  state.textContent = initStatus;
  state.dataset.state = initStatus.startsWith('Playing') ? 'playing' : (initStatus === 'Online' ? 'online' : 'offline');
  liveStatusDot.dataset.state = state.dataset.state;
  const obsState = new MutationObserver(() => { liveStatusDot.dataset.state = state.dataset.state || 'offline'; });
  obsState.observe(state, { attributes: true, attributeFilter: ['data-state'] });
  stops.push(() => obsState.disconnect());

  if ((isSample || isBot) && !localMsgs.length) {
    const greeting = getBotAutoReply('', friend.name);
    localMsgs.push({ from: friendCpid || friendUid || friend.uid || 'bot', text: greeting, at: Date.now() - 30000 });
    saveCached(localMsgs);
  }
  renderLocalList();

  function formatDayLabel(ms) {
    const d = new Date(ms || Date.now());
    const now = new Date();
    const todayKey = now.toDateString();
    const yest = new Date(now); yest.setDate(now.getDate() - 1);
    if (d.toDateString() === todayKey) return 'Today';
    if (d.toDateString() === yest.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  }

  function renderLocalList() {
    if (!localMsgs.length) {
      const locked = isAgeChatLocked();
      const starter = h('div', { class: 'hub-chat__empty' }, [
        h('div', { class: 'hub-chat__empty-av' }, [
          fPhoto ? h('img', { src: fPhoto, alt: friend.name }) : h('span', {}, [(friend.name || '?')[0].toUpperCase()])
        ]),
        h('strong', {}, [locked ? `⚔️ Challenge or 🎁 Gift ${friend.name}!` : `Say hi to ${friend.name}! 👋`]),
        h('small', {}, [locked
          ? (iAmMinor
              ? `You are a Minor (Under ${ADULT_AGE}). Text chat is off — send ⚔️ Game Challenges or 🎁 Gifts!`
              : `${friend.name} is a Minor (Under ${ADULT_AGE}). You cannot text them — send ⚔️ Game Challenges or 🎁 Gifts!`)
          : 'Send a quick message or challenge them to a 1v1 game.']),
        locked
          ? h('div', { class: 'hub-chat__empty-chips' }, [
              h('button', { type: 'button', class: 'hub-chat__quick-pill', onclick: () => handleChallenge() }, ['⚔️ 1v1 Challenge']),
              h('button', { type: 'button', class: 'hub-chat__quick-pill', onclick: () => handleGift() }, ['🎁 Send Gift']),
            ])
          : h('div', { class: 'hub-chat__empty-chips' }, ['👋 Hey!', '🎮 1v1 Match?', '🔥 Ready to play?'].map(txt => h('button', {
              type: 'button',
              class: 'hub-chat__quick-pill',
              onclick: () => sendDirect(txt)
            }, [txt]))),
      ]);
      list.replaceChildren(starter);
      return;
    }
    const nodes = [];
    let lastDay = '';
    for (const msg of localMsgs) {
      const ms = toMs(msg.at) || Date.now();
      const dayLbl = formatDayLabel(ms);
      if (dayLbl !== lastDay) {
        lastDay = dayLbl;
        nodes.push(h('div', { class: 'hub-chat__date-sep' }, [h('span', {}, [dayLbl])]));
      }
      nodes.push(renderMessage(msg));
    }
    list.replaceChildren(...nodes);
    list.scrollTop = list.scrollHeight;
  }

  function openMessageActionSheet(x) {
    const isMine = myIds.has(x.from) || x.from === meUid;
    const isDeleted = x.text?.startsWith('🗑️');

    const actionSheet = h('div', { class: 'hub-sheet hub-action-sheet', role: 'dialog', 'aria-modal': 'true' }, [
      h('div', { class: 'hub-sheet__box' }, [
        h('div', { class: 'hub-sheet__head' }, [
          h('div', { class: 'hub-sheet__who' }, [
            h('strong', { class: 'hub-league__title' }, ['Message Options']),
          ]),
          h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => actionSheet.remove() }, ['✕']),
        ]),
        !isDeleted ? h('button', {
          type: 'button', class: 'hub-msg-action-btn',
          onclick: () => {
            actionSheet.remove();
            try { navigator.clipboard.writeText(x.text); } catch {}
          }
        }, ['📋 Copy Message']) : null,
        h('button', {
          type: 'button', class: 'hub-msg-action-btn hub-msg-action-btn--danger',
          onclick: () => {
            actionSheet.remove();
            const atIdx = localMsgs.findIndex(m => m === x || (m.id && m.id === x.id) || (m.from === x.from && m.text === x.text));
            if (atIdx >= 0) localMsgs.splice(atIdx, 1);
            saveCached(localMsgs);
            renderLocalList();
          }
        }, ['🗑️ Delete for Me']),
        isMine && !isDeleted ? h('button', {
          type: 'button', class: 'hub-msg-action-btn hub-msg-action-btn--danger',
          onclick: async () => {
            actionSheet.remove();
            x.text = '🗑️ This message was deleted';
            saveCached(localMsgs);
            renderLocalList();
            if (friend.cpid) {
              import('./peer-social.js?v=20261124-0040').then(m => m.deletePeerChatMessage(friend.cpid, x.id)).catch(() => {});
            }
            if (x.id && fb?.currentUser()) {
              await fb.deleteMessage(friend.uid, x.id).catch(() => {});
            }
          }
        }, ['❌ Delete for Everyone']) : null,
      ]),
    ]);
    document.body.append(actionSheet);
  }

  function renderTicks(x, isMine) {
    if (!isMine) return null;
    const st = x.status || 'sent';
    if (st === 'pending') return h('span', { class: 'hub-chat__ticks hub-chat__ticks--pending', title: 'Waiting for internet' }, [' ⏳']);
    if (st === 'read') return h('span', { class: 'hub-chat__ticks hub-chat__ticks--read', title: 'Seen' }, [' ✓✓']);
    if (st === 'delivered') return h('span', { class: 'hub-chat__ticks hub-chat__ticks--delivered', title: 'Delivered' }, [' ✓✓']);
    return h('span', { class: 'hub-chat__ticks hub-chat__ticks--sent', title: 'Sent' }, [' ✓']);
  }

  function renderMessage(x) {
    const isMine = myIds.has(x.from);
    const timeVal = x.at?.toMillis ? x.at.toMillis() : (x.at?.toDate ? x.at.toDate().getTime() : (typeof x.at === 'number' ? x.at : Date.now()));
    const timeStr = new Date(timeVal).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const tickEl = renderTicks(x, isMine);
    
    // 30-Second Expiring Arena Room Invite Card
    if (x.text?.startsWith('[ROOM_INVITE:') && x.text.endsWith(']')) {
      try {
        const inv = JSON.parse(x.text.slice('[ROOM_INVITE:'.length, -1));
        const expEl = h('small', { style: 'display:block; margin-top:4px; font-weight:700;' });
        const joinBtn = h('button', {
          type: 'button',
          class: 'hub-onb__guest',
          style: 'margin-top:8px; padding:7px 14px; font-size:12px; font-weight:800;',
          onclick: async (e) => {
            e.stopPropagation();
            if (Date.now() >= inv.expiresAt) return;
            const accMsg = `[ROOM_ACCEPT:${JSON.stringify({ roomCode: inv.roomCode, gameSlug: inv.gameSlug })}]`;
            let peerSent = false;
            try {
              const ps = await import('./peer-social.js?v=20261124-0040');
              if (friendCpid) peerSent = !!await ps.sendPeerChatMessage?.(friendCpid, accMsg, { id: 'room_acc_' + Date.now(), text: accMsg, ts: Date.now() }).catch(() => false);
            } catch {}
            try { if (!peerSent && fb && friendUid && !isBot && !isSample) await fb.sendMessage?.(friendUid, accMsg).catch(() => {}); } catch {}
            location.href = `/play/?game=${encodeURIComponent(inv.gameSlug)}&join=${encodeURIComponent(inv.roomCode)}&arena=1&auto=1`;
          }
        }, [`▶ Join ${inv.gameName || 'Room'} #${inv.roomCode}`]);

        const tick = () => {
          const left = Math.max(0, Math.ceil((Number(inv.expiresAt || 0) - Date.now()) / 1000));
          if (left <= 0) {
            expEl.textContent = '⌛ Invite Expired (30s)';
            expEl.style.color = '#fca5a5';
            joinBtn.disabled = true;
            joinBtn.style.opacity = '0.45';
            joinBtn.textContent = 'Expired';
            return false;
          }
          expEl.textContent = `⏳ Expires in ${left}s`;
          expEl.style.color = '#fde047';
          return true;
        };
        if (tick()) {
          const iv = setInterval(() => { if (!document.body.contains(joinBtn) || !tick()) clearInterval(iv); }, 1000);
        }

        return h('div', { class: `hub-chat__msg hub-chat__msg--card${isMine ? ' mine' : ''}` }, [
          h('div', { class: 'hub-chat__card', style: 'border-color:#38bdf8; background:linear-gradient(135deg,#0c2440,#191038);' }, [
            h('div', { style: 'display:flex; align-items:center; gap:10px; margin-bottom:4px;' }, [
              h('span', { style: 'display:grid; place-items:center; width:40px; height:40px; border-radius:12px; background:rgba(56,189,248,0.18); border:1px solid rgba(56,189,248,0.45); font-size:24px; flex:none;' }, [inv.gameIcon || '🎮']),
              h('div', { style: 'text-align:left;' }, [
                h('strong', { style: 'color:#7dd3fc; display:block;' }, [`${inv.gameName || 'Arena'} Room Invite`]),
                h('small', { style: 'color:rgba(255,255,255,0.82);' }, [`Room #${inv.roomCode}`]),
              ]),
            ]),
            expEl,
            isMine ? null : joinBtn,
          ]),
          h('small', {}, [timeStr, tickEl]),
        ]);
      } catch {}
    }

    // Priority Poke message
    if (x.text?.includes('[POKE]')) {
      return h('div', { class: `hub-chat__msg hub-chat__msg--card${isMine ? ' mine' : ''}`, onclick: () => openMessageActionSheet(x) }, [
        h('div', { class: 'hub-chat__card', style: 'border-color:#ff9a3d; background:linear-gradient(135deg,#381600,#1f0c00); cursor:pointer;' }, [
          h('strong', { style: 'color:#ffe082;' }, ['🔔 Priority Poke!']),
          h('small', {}, [x.text.replace(/🔔 \[POKE\]\s*/, '')]),
        ]),
        h('small', {}, [timeStr, tickEl]),
      ]);
    }

    // Chat Request Acceptance notification
    if (x.text?.includes('[CHAT_REQUEST_ACCEPTED]')) {
      return h('div', { class: 'hub-chat__msg hub-chat__msg--card', onclick: () => openMessageActionSheet(x) }, [
        h('div', { class: 'hub-chat__card', style: 'border-color:#4ade80; background:linear-gradient(135deg,#06331a,#021a0d); cursor:pointer;' }, [
          h('strong', { style: 'color:#7dffb0;' }, ['✓ Chat Request Accepted']),
          h('small', {}, ['You can now chat and challenge freely without limits!']),
        ]),
        h('small', {}, [timeStr]),
      ]);
    }

    // Special Gift Reminder Card (Every 10 messages)
    if (x.text?.startsWith('[GIFT_REMINDER:')) {
      return h('div', { class: 'hub-chat__msg hub-chat__msg--card', style: 'margin:12px auto; max-width:92%; width:100%;' }, [
        h('div', {
          class: 'hub-chat__card',
          style: 'background:linear-gradient(135deg,rgba(255,107,157,0.22),rgba(255,210,122,0.18)); border:1.5px solid rgba(255,210,122,0.55); border-radius:18px; padding:14px; text-align:center; box-shadow:0 8px 24px rgba(0,0,0,0.5); cursor:pointer;',
          onclick: () => handleGift()
        }, [
          h('div', { style: 'font-size:38px; line-height:1; margin-bottom:6px;' }, ['🎁']),
          h('strong', { style: 'display:block; color:#ffe082; font-size:14px; font-weight:800; margin-bottom:4px;' }, ['Send a Gift to your loved one! ❤️']),
          h('p', { style: 'margin:0 0 10px 0; color:#ffd2e8; font-size:12px; line-height:1.4;' }, [`Surprise ${friend.name} with a virtual Rose, Heart, Teddy or Crown to show your love!`]),
          h('button', {
            type: 'button',
            class: 'hub-onb__guest',
            style: 'display:inline-flex; align-items:center; gap:6px; padding:8px 18px; font-size:13px; font-weight:800; background:linear-gradient(135deg,#ff3b77,#e91e63); border:none; border-radius:20px; color:#fff; box-shadow:0 4px 14px rgba(233,30,99,0.5); cursor:pointer;',
            onclick: (e) => { e.stopPropagation(); handleGift(); }
          }, ['🎁 Send Gift Now ›'])
        ])
      ]);
    }

    // Deleted message (WhatsApp style)
    if (x.text?.startsWith('🗑️')) {
      return h('div', { class: `hub-chat__msg hub-chat__msg--deleted${isMine ? ' mine' : ''}`, style: 'cursor:pointer;', onclick: () => openMessageActionSheet(x) }, [
        h('span', { class: 'hub-chat__deleted' }, ['🗑️ This message was deleted']),
        h('small', {}, [timeStr]),
      ]);
    }

    // Virtual Gift card (Sugo / Hago / BoloHi style)
    const giftMatch = String(x.text || '').match(/\[GIFT:([a-z0-9_-]+):([^:]+):([^:]+):(\d+)\]/);
    if (giftMatch) {
      const [_, gid, gicon, gname, gcoins] = giftMatch;
      return h('div', {
        class: `hub-chat__msg hub-chat__msg--gift${isMine ? ' mine' : ''}`,
        onclick: () => openMessageActionSheet(x)
      }, [
        h('div', { class: 'hub-chat__gift-card' }, [
          h('span', { class: 'hub-chat__gift-icon', 'aria-hidden': 'true' }, [gicon]),
          h('div', { class: 'hub-chat__gift-body' }, [
            h('strong', {}, [`${gname} Gift`]),
            h('small', {}, [isMine ? `You sent a ${gname}` : `${friend.name} sent you a ${gname}`]),
            h('span', { class: 'hub-chat__gift-coins' }, [`🪙 ${gcoins} Coins`]),
          ]),
        ]),
        h('small', {}, [timeStr, tickEl]),
      ]);
    }

    // Challenge card with 30-second live countdown timer & auto-join
    const match = String(x.text || '').match(/\[CHALLENGE:([a-z0-9-]+):(\d{6}):([^:\]]+)(?::(\d+))?\]/);
    if (match) {
      const [_, slug, code, gameName, createdAt] = match;
      const icon = G_ICONS[slug] || '🎮';
      const createdTime = Number(createdAt) || timeVal;
      const elapsed = Math.floor((Date.now() - createdTime) / 1000);
      let remain = Math.max(0, 30 - elapsed);

      const timerSpan = h('span', { class: `hub-challenge-timer${remain <= 0 ? ' expired' : ''}` }, [remain > 0 ? `⏳ ${remain}s` : '⌛ Expired']);
      const actionArea = h('div', { class: 'hub-chat__card-actions' });

      let cardTimer = null;
      const updateCardUi = () => {
        const curElapsed = Math.floor((Date.now() - createdTime) / 1000);
        remain = Math.max(0, 30 - curElapsed);
        if (remain > 0) {
          timerSpan.textContent = `⏳ ${remain}s`;
          timerSpan.className = 'hub-challenge-timer';
        } else {
          timerSpan.textContent = '⌛ Expired';
          timerSpan.className = 'hub-challenge-timer expired';
          if (cardTimer) { clearInterval(cardTimer); cardTimer = null; }
          actionArea.replaceChildren(h('span', { class: 'hub-chat__card-expired-note' }, ['⌛ Challenge expired (30s timeout)']));
        }
      };

      if (remain > 0) {
        cardTimer = setInterval(updateCardUi, 1000);
        stops.push(() => { if (cardTimer) clearInterval(cardTimer); });
      }

      if (remain <= 0) {
        actionArea.replaceChildren(h('span', { class: 'hub-chat__card-expired-note' }, ['⌛ Challenge expired (30s timeout)']));
      } else if (!isMine) {
        // Opponent sees Accept & Reject buttons
        const acceptBtn = h('button', {
          type: 'button', class: 'hub-chat__card-btn hub-chat__card-btn--accept',
          onclick: () => {
            if (cardTimer) clearInterval(cardTimer);
            actionArea.replaceChildren(h('span', { style: 'color:#4ade80; font-weight:800;' }, ['✓ Joining game...']));
            close();
            if (isBot) {
              location.href = `/play/?game=${encodeURIComponent(slug)}&mode=bot&botId=${encodeURIComponent(friend.uid || friend.cpid || '')}`;
            } else {
              acceptPeerChallenge(friendCpid || friend.cpid, slug, code);
            }
          }
        }, ['▶ Accept']);
        const rejectBtn = h('button', {
          type: 'button', class: 'hub-chat__card-btn hub-chat__card-btn--reject',
          onclick: () => {
            if (cardTimer) clearInterval(cardTimer);
            if (!isBot) declinePeerChallenge(friendCpid || friend.cpid, slug, code);
            actionArea.replaceChildren(h('span', { style: 'color:#ff6b6b; font-weight:700;' }, ['❌ Challenge Declined']));
          }
        }, ['✕ Reject']);
        actionArea.replaceChildren(acceptBtn, rejectBtn);
      } else {
        // Sender sees live waiting indicator & direct room enter
        const enterBtn = h('button', {
          type: 'button', class: 'hub-chat__card-btn',
          onclick: () => {
            if (cardTimer) clearInterval(cardTimer);
            close();
            if (isBot) {
              location.href = `/play/?game=${encodeURIComponent(slug)}&mode=bot&botId=${encodeURIComponent(friend.uid || friend.cpid || '')}`;
            } else {
              location.href = `/play/?game=${encodeURIComponent(slug)}&mode=nearby&party=1&room=${code}`;
            }
          }
        }, ['🎮 Enter Game Room']);
        actionArea.replaceChildren(enterBtn);
      }

      return h('div', {
        class: `hub-chat__msg hub-chat__msg--card${isMine ? ' mine' : ''}`,
        onclick: (e) => {
          if (e.target.closest('button')) return;
          openMessageActionSheet(x);
        }
      }, [
        h('div', { class: 'hub-chat__card' }, [
          h('div', { class: 'hub-chat__card-top' }, [
            h('span', { class: 'hub-chat__card-icon', 'aria-hidden': 'true' }, [icon]),
            h('div', { class: 'hub-chat__card-title' }, [
              h('strong', {}, [gameName]),
              h('small', {}, [isMine ? `⚔️ You invited ${friend.name}` : '⚔️ 1v1 Battle Challenge!']),
            ]),
            timerSpan,
          ]),
          h('span', { class: 'hub-chat__card-code' }, [`Room Code: ${code}`]),
          actionArea,
        ]),
        h('small', {}, [timeStr, tickEl]),
      ]);
    }

    return h('div', {
      class: `hub-chat__msg${isMine ? ' mine' : ''}`,
      onclick: () => openMessageActionSheet(x)
    }, [
      h('span', {}, [x.text]),
      h('small', {}, [timeStr, tickEl]),
    ]);
  }

  const STATUS_RANK = { pending: 0, sent: 1, delivered: 2, read: 3 };
  function upgradeStatus(m, nextStatus) {
    if (!m || !myIds.has(m.from)) return false;
    const cur = STATUS_RANK[m.status || 'sent'] ?? 1;
    const nxt = STATUS_RANK[nextStatus] ?? 1;
    if (nxt > cur) { m.status = nextStatus; return true; }
    return false;
  }

  async function dispatchMessageObj(msgObj) {
    if (!navigator.onLine) return false;
    const targetPeerCpid = friendCpid || friend.cpid;
    const rawText = String(msgObj?.text || '');
    const isQuotaExempt = rawText.includes('[CHALLENGE:')
      || rawText.includes('[ROOM_INVITE:')
      || rawText.includes('[ROOM_ACCEPT:')
      || rawText.includes('[GIFT:');
    let sentAny = false;
    let reservedThisDispatch = false;

    const markSent = () => {
      if (upgradeStatus(msgObj, 'sent')) {
        saveCached(localMsgs);
        renderLocalList();
      }
      if (note.textContent?.startsWith('⏳ Offline')) note.textContent = '';
    };

    if (isBot || isSample) {
      sentAny = true;
      markSent();
      setTimeout(() => {
        if (upgradeStatus(msgObj, 'delivered')) { saveCached(localMsgs); renderLocalList(); }
      }, 350);
      setTimeout(() => {
        if (upgradeStatus(msgObj, 'read')) { saveCached(localMsgs); renderLocalList(); }
      }, 900);
      return true;
    }

    if (!fb) {
      note.textContent = 'Chat connection is loading. Please try again in a moment.';
      return false;
    }
    let quotaUid = friendUid;
    if (!quotaUid && targetPeerCpid) {
      try {
        const user = await fb.findByCpid(targetPeerCpid);
        if (user?.uid) {
          quotaUid = user.uid;
          friendUid = user.uid;
          friend.uid = user.uid;
        }
      } catch {}
    }
    if (!quotaUid) {
      note.textContent = 'Could not verify this profile. Please reopen the chat.';
      return false;
    }
    if (!isQuotaExempt && !msgObj._quotaReserved) {
      try {
        const quota = await fb.reserveChatQuota(quotaUid);
        quotaRemaining = Number(quota?.remaining || 0);
        writeCachedQuota(quotaRemaining);
        msgObj._quotaReserved = true;
        reservedThisDispatch = true;
        saveCached(localMsgs);
        paintLeft();
        markSent();
      } catch (error) {
        if (error?.code === 'chat/quota-exhausted') {
          quotaRemaining = 0;
          paintLeft();
          openQuotaPopup('exhausted');
          const pendingIndex = localMsgs.indexOf(msgObj);
          if (pendingIndex >= 0) {
            localMsgs.splice(pendingIndex, 1);
            saveCached(localMsgs);
            renderLocalList();
          }
        } else {
          note.textContent = 'Could not verify chat messages. Check your connection and try again.';
        }
        return false;
      }
    }

    let peerSent = false;
    if (targetPeerCpid) {
      try {
        const ps = await import('./peer-social.js?v=20261124-0040');
        peerSent = !!await ps.sendPeerChatMessage(targetPeerCpid, msgObj.text, msgObj);
        if (peerSent) {
          sentAny = true;
          markSent();
          import('./telemetry.js?v=20261124-0040').then(m => m.recordDelivery('peer')).catch(() => {});
        }
      } catch (e) {
        import('./telemetry.js?v=20261124-0040').then(m => { m.recordDelivery('peer', 'failed'); m.recordClientError('peer-chat', e); }).catch(() => {});
      }
    }

    if (fb && !peerSent) {
      try {
        const res = await fb.sendMessage(quotaUid, msgObj.text);
        if (!res?.id) throw new Error('cloud message was not accepted');
        msgObj.id = res.id;
        sentAny = true;
        markSent();
        import('./telemetry.js?v=20261124-0040').then(m => m.recordDelivery('cloud', 'fallback')).catch(() => {});
      } catch (err) {
        import('./telemetry.js?v=20261124-0040').then(m => { m.recordDelivery('cloud', 'failed'); m.recordClientError('cloud-chat', err); }).catch(() => {});
      }
    }
    if (sentAny) {
      delete msgObj._quotaReserved;
      saveCached(localMsgs);
      if (!isQuotaExempt && quotaRemaining === 0) openQuotaPopup('exhausted');
    } else if (reservedThisDispatch) {
      await fb.refundChatQuota?.(quotaUid).catch(() => null);
      delete msgObj._quotaReserved;
      const quota = await fb.getChatQuota?.(quotaUid).catch(() => null);
      if (quota) {
        quotaRemaining = Number(quota.remaining || 0);
        writeCachedQuota(quotaRemaining);
      }
      saveCached(localMsgs);
      paintLeft();
    }
    return sentAny;
  }

  async function flushPendingMessages() {
    if (!navigator.onLine) return;
    const pending = localMsgs.filter(m => myIds.has(m.from) && m.status === 'pending' && !m._dispatching);
    if (!pending.length) return;
    for (const m of pending) {
      m._dispatching = true;
      await dispatchMessageObj(m).finally(() => { m._dispatching = false; });
    }
  }

  const onNetOnline = () => { flushPendingMessages(); };
  window.addEventListener('online', onNetOnline);
  stops.push(() => window.removeEventListener('online', onNetOnline));

  async function sendDirect(text) {
    const rawStr = String(text || '');
    const isAllowedSafePkt = rawStr.includes('[CHALLENGE:') || rawStr.includes('[ROOM_INVITE:') || rawStr.includes('[ROOM_ACCEPT:') || rawStr.includes('[GIFT:');
    if (!isAllowedSafePkt && !(await requireChatSync())) return;
    if (isAgeChatLocked() && !isAllowedSafePkt) {
      note.textContent = iAmMinor
        ? `🛡️ You are a Minor (<${ADULT_AGE}): Text chat is off. Send ⚔️ Game Challenges or 🎁 Gifts!`
        : `🛡️ ${friend.name} is a Minor (<${ADULT_AGE}): You cannot text them. Send ⚔️ Game Challenges or 🎁 Gifts!`;
      return;
    }
    if (!isBot && !isSample && !isAllowedSafePkt && quotaRemaining === 0) {
      openQuotaPopup('exhausted');
      return;
    }
    if (!isBot && !isSample && !isAllowedSafePkt && quotaRemaining == null) {
      note.textContent = 'Loading your chat unlock… please try again in a moment.';
      return;
    }
    const verdict = check(text);
    if (!verdict.ok) { note.textContent = WHY[verdict.reason] || ''; return; }
    const rateKey = `chitplay.chat.rate.${canonicalId}`;
    let sent = [];
    try { sent = JSON.parse(localStorage.getItem(rateKey) || '[]'); } catch {}
    const now = Date.now();
    sent = sent.filter(t => now - Number(t) < 10000);
    if (sent.length >= 8) {
      note.textContent = 'Too fast — wait a few seconds before sending again.';
      return;
    }
    sent.push(now);
    try { localStorage.setItem(rateKey, JSON.stringify(sent)); } catch {}

    const isOnline = navigator.onLine;
    const msgObj = { id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, from: a?.id || meUid, text: verdict.clean, at: Date.now(), status: 'pending' };
    localMsgs.push(msgObj);

    // Track user sent count to show warm Gift Reminder every 10 messages
    if (!verdict.clean.includes('[GIFT:') && !verdict.clean.includes('[CHALLENGE:')) {
      const sentCountKey = `chitplay.chat.sent_count.${canonicalId}`;
      const userSentCount = Number(localStorage.getItem(sentCountKey) || 0) + 1;
      localStorage.setItem(sentCountKey, String(userSentCount));
      if (userSentCount % 10 === 0) {
        localMsgs.push({
          id: `m_rem_${Date.now()}`,
          from: 'system',
          text: `[GIFT_REMINDER:${friend.name}]`,
          at: Date.now() + 50
        });
      }
    }

    saveCached(localMsgs);
    incChatSent();
    try {
      localStorage.setItem(`chitplay.chat.touch.${canonicalId}`, String(Date.now()));
    } catch {}
    const d = today(); d.sent += 1; saveToday(d);
    renderLocalList();
    note.textContent = isOnline ? '' : '⏳ Offline — message will send automatically when internet is back.';
    paintLeft();

    if (isOnline) {
      dispatchMessageObj(msgObj);
    }

    if (isBot) {
      const botFrom = friendCpid || friendUid || 'bot';
      const isGiftMsg = verdict.clean.includes('[GIFT:');
      const chMatch = verdict.clean.match(/\[CHALLENGE:([a-z0-9_-]+):([^:]+):([^:\]]+)/i);

      if (isGiftMsg) {
        setTimeout(() => {
          try {
            const parts = verdict.clean.split(':');
            const gIcon = parts[2] || '🎁';
            const gName = parts[3] || 'gift';
            const replyText = getBotGiftResponse(gName, gIcon);
            const replyObj = {
              id: `m_bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              from: botFrom,
              text: replyText,
              at: Date.now()
            };
            localMsgs.push(replyObj);
            saveCached(localMsgs);
            try { localStorage.setItem(`chitplay.chat.touch.${canonicalId}`, String(Date.now())); } catch {}
            renderLocalList();
          } catch (e) {
            console.warn('[chat] bot gift reply error', e);
          }
        }, 900);
      } else if (chMatch) {
        const chSlug = chMatch[1];
        const chName = chMatch[3] || chSlug;
        setTimeout(() => {
          try {
            const replyObj = {
              id: `m_bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              from: botFrom,
              text: `⚔️ Challenge accepted! Joining ${chName} 1v1 right now! 🔥`,
              at: Date.now()
            };
            localMsgs.push(replyObj);
            saveCached(localMsgs);
            try { localStorage.setItem(`chitplay.chat.touch.${canonicalId}`, String(Date.now())); } catch {}
            renderLocalList();
            setTimeout(() => {
              close();
              location.href = `/play/?game=${encodeURIComponent(chSlug)}&mode=bot&botId=${encodeURIComponent(friend.uid || friend.cpid || '')}`;
            }, 600);
          } catch (e) {
            console.warn('[chat] bot challenge auto-join error', e);
          }
        }, 700);
      } else {
        // Normal message to AI bot -> reply "Wanna play with me?" + send a random Arena game challenge!
        const ARENA_BOT_GAMES = [
          { slug: 'ludo', name: 'Ludo' },
          { slug: 'chess', name: 'Chess 3D' },
          { slug: 'carrom', name: 'Carrom 3D' },
          { slug: 'tunnel-race', name: 'Tunnel Race' },
          { slug: 'dots-and-boxes', name: 'Dots & Boxes' },
          { slug: 'bull-fight', name: 'Bull Fight' },
          { slug: 'crazy-eights', name: 'Crazy Eights' },
          { slug: 'four-in-a-row', name: '4 in a Row' },
          { slug: 'mancala', name: 'Mancala' },
          { slug: 'call-break', name: 'Call Break' },
          { slug: 'checkers', name: 'Checkers' },
          { slug: 'tic-tac-toe', name: 'Tic-Tac-Toe' },
          { slug: 'memory-match', name: 'Memory Match' },
          { slug: 'snakes-and-ladders', name: 'Snakes & Ladders' },
          { slug: 'flying-chit', name: 'Flying Chit' },
          { slug: 'reversi', name: 'Reversi' },
          { slug: 'nine-mens-morris', name: 'Nine Men’s Morris' },
        ];
        const pick = ARENA_BOT_GAMES[Math.floor(Math.random() * ARENA_BOT_GAMES.length)];
        const inviteCode = String(Math.floor(100000 + Math.random() * 900000));

        setTimeout(() => {
          try {
            const msg1 = {
              id: `m_bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              from: botFrom,
              text: 'Wanna play with me? 🎮⚔️',
              at: Date.now()
            };
            localMsgs.push(msg1);
            saveCached(localMsgs);
            try { localStorage.setItem(`chitplay.chat.touch.${canonicalId}`, String(Date.now())); } catch {}
            renderLocalList();
          } catch {}
        }, 800);

        setTimeout(() => {
          try {
            const msg2 = {
              id: `m_bot_ch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              from: botFrom,
              text: `⚔️ [CHALLENGE:${pick.slug}:${inviteCode}:${pick.name}:${Date.now()}] Let's play ${pick.name}! Tap Accept to join.`,
              at: Date.now()
            };
            localMsgs.push(msg2);
            saveCached(localMsgs);
            try { localStorage.setItem(`chitplay.chat.touch.${canonicalId}`, String(Date.now())); } catch {}
            renderLocalList();
          } catch (e) {
            console.warn('[chat] bot arena challenge error', e);
          }
        }, 1400);
      }
    }
  }

  let _sendingNow = false;
  async function send() {
    if (_sendingNow) return;
    const text = input.value.trim();
    if (!text) return;
    _sendingNow = true;
    input.value = '';
    try {
      await sendDirect(text);
      if (document.body.classList.contains('room') || location.pathname.includes('/play/')) {
        setTimeout(() => close(), 80);
      }
    } finally {
      _sendingNow = false;
      requestAnimationFrame(() => {
        if (document.body.contains(sheet) && !input.disabled) input.focus({ preventScroll: true });
      });
    }
  }
  sendBtn.addEventListener('pointerdown', (e) => {
    if (document.activeElement === input) e.preventDefault();
  });
  sendBtn.addEventListener('click', send);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      send();
    }
  });
  const guardChatInput = async (event) => {
    if (isBot || isSample) return;
    const selfGuest = account()?.provider !== 'google';
    const otherGuest = friend.isGuest === true || friend.provider === 'guest';
    if (!selfGuest && friend.isGuest != null && !otherGuest) return;
    event?.preventDefault();
    event?.stopPropagation();
    input.blur();
    const unlocked = await requireChatSync();
    if (unlocked && !selfGuest && document.body.contains(sheet) && !input.disabled) {
      input.focus({ preventScroll: true });
    }
  };
  inputWrap.addEventListener('pointerdown', guardChatInput);
  input.addEventListener('focus', guardChatInput);
  paintLeft();

  // Live PeerJS Real-Time Messaging & Presence Listener
  import('./peer-social.js?v=20261124-0040').then(ps => {
    if (friendCpid) {
      ps.sendPeerChatAck?.(friendCpid, 'read', null).catch(() => {});
      ps.checkPeerOnline(friendCpid).then(isOnline => {
        if (isOnline) {
          state.textContent = 'Online';
          state.dataset.state = 'online';
        }
      }).catch(() => {});
    }

    const unbind = ps.onPeerEvent((ev, data) => {
      if (ev === 'chat-message') {
        const { msg, sender } = data;
        const msgFrom = msg?.from;
        // Never process our own outgoing messages as incoming
        if (myIds.has(msgFrom)) return;

        const senderCpid = sender?.cpid;
        const senderUid = sender?.uid;

        const isMatch = (
          (friendCpid && (msgFrom === friendCpid || senderCpid === friendCpid)) ||
          (friendUid && (msgFrom === friendUid || senderUid === friendUid)) ||
          (friend.cpid && (msgFrom === friend.cpid || senderCpid === friend.cpid)) ||
          (friend.uid && (msgFrom === friend.uid || senderUid === friend.uid))
        );

        if (isMatch) {
          if (Number(sender?.age) > 0 && Number(sender.age) !== Number(friend.age)) {
            friend.age = Number(sender.age);
            paintLeft();
          }
          const rawIncoming = String(msg?.text || '');
          const isSafeIncoming = rawIncoming.includes('[CHALLENGE:') || rawIncoming.includes('[ROOM_INVITE:') || rawIncoming.includes('[ROOM_ACCEPT:') || rawIncoming.includes('[GIFT:') || rawIncoming.startsWith('🗑️');
          if (isAgeChatLocked() && !isSafeIncoming) return;
          state.textContent = 'Online';
          state.dataset.state = 'online';
          const msgAt = msg?.at?.toMillis ? msg.at.toMillis() : (typeof msg?.at === 'number' ? msg.at : Date.now());
          const dup = localMsgs.some(m => {
            if (m.id === msg.id) return true;
            if (myIds.has(m.from) || m.text !== msg.text) return false;
            const mAt = m.at?.toMillis ? m.at.toMillis() : (typeof m.at === 'number' ? m.at : 0);
            return Math.abs(mAt - msgAt) < 15000;
          });
          if (!dup) {
            localMsgs.push(msg);
            saveCached(localMsgs);
            renderLocalList();
          }
          ps.sendPeerChatAck?.(friendCpid || senderCpid, 'read', msg.id).catch(() => {});
        }
      } else if (ev === 'chat-ack') {
        const isTarget = (friendCpid && data.cpid === friendCpid) || (friend.cpid && data.cpid === friend.cpid);
        if (isTarget) {
          let changed = false;
          for (const m of localMsgs) {
            if (!myIds.has(m.from)) continue;
            const mt = m.at?.toMillis ? m.at.toMillis() : (typeof m.at === 'number' ? m.at : 0);
            if (!data.mid || m.id === data.mid || (data.at && mt <= (data.at + 5000))) {
              if (upgradeStatus(m, data.kind || 'delivered')) changed = true;
            }
          }
          if (changed) { saveCached(localMsgs); renderLocalList(); }
        }
      } else if (ev === 'peer-presence') {
        if (friendCpid && data.cpid === friendCpid) {
          state.textContent = data.online ? 'Online' : 'Offline';
          state.dataset.state = data.online ? 'online' : 'offline';
        }
      } else if (ev === 'chat-delete') {
        const { mid, fromCpid } = data;
        if (fromCpid === friendCpid || (friendUid && fromCpid === friendUid) || (friend.cpid && fromCpid === friend.cpid)) {
          const m = localMsgs.find(x => x.id === mid);
          if (m) {
            m.text = '🗑️ This message was deleted';
            saveCached(localMsgs);
            renderLocalList();
          }
        }
      } else if (ev === 'friend-request-accepted') {
        if (data.cpid === friendCpid || data.cpid === friend.cpid) {
          isFriend = true;
          renderLocalList();
          paintLeft();
        }
      }
    });
    stops.push(unbind);
  }).catch(() => {});

  // If opened with an initial challenge message, send it directly!
  if (initialChallengeMsg) {
    sendDirect(initialChallengeMsg);
  }

  // Connect Firebase if not sample and not bot
  if (!isSample && !isBot) {
    try {
      fb = await server();
      if (!fb.currentUser()) await fb.ready();
      const current = fb.currentUser()?.uid;
      if (current) {
        myIds.add(current);
        if (!a?.id) meUid = current;
      }

      // If friendUid not yet known (or is a CPID), resolve real Firebase UID from CPID
      if ((!friendUid || String(friendUid).startsWith('CP')) && (friendCpid || friend.cpid)) {
        try {
          const u = await fb.findByCpid(friendCpid || friend.cpid);
          if (u?.uid) {
            friendUid = u.uid;
            friend.uid = u.uid;
          }
        } catch {}
      }

      if (friendUid) {
        const freshProfile = await fb.userById?.(friendUid).catch(() => null);
        if (freshProfile) {
          Object.assign(friend, freshProfile);
          fPhoto = friend.photo || fPhoto;
        }
        const cachedQuota = readCachedQuota();
        if (cachedQuota && quotaRemaining == null) {
          quotaRemaining = cachedQuota.remaining;
          paintLeft();
        }
        const receivedFromProfile = localMsgs.some(m => m.from !== 'system' && !myIds.has(m.from));
        const quota = cachedQuota
          ? null
          : await fb.getChatQuota(friendUid, { starter: receivedFromProfile ? 10 : 0 }).catch(() => null);
        if (quota) {
          quotaRemaining = Number(quota.remaining || 0);
          writeCachedQuota(quotaRemaining);
          paintLeft();
          if (quota.isNew && !isAgeChatLocked()) {
            openQuotaPopup(receivedFromProfile ? 'receiver' : 'sender');
          } else if (quotaRemaining === 0 && !isAgeChatLocked()) {
            openQuotaPopup('exhausted');
          }
        }

        stops.push(fb.watchPresence(friendUid, (s) => {
          if (s && (s.state === 'online' || (s.state === 'playing' && s.game))) {
            state.textContent = s.state === 'playing' && s.game ? `Playing ${s.game}` : 'Online';
            state.dataset.state = s.state;
          } else {
            state.textContent = 'Offline';
            state.dataset.state = 'offline';
          }
        }));

        let lastDelAt = 0;
        let lastReadAt = 0;
        const applyReceipts = () => {
          let up = false;
          for (const m of localMsgs) {
            if (!myIds.has(m.from)) continue;
            const mt = toMs(m.at);
            if (!mt) continue;
            if (lastReadAt && mt <= (lastReadAt + 5000) && upgradeStatus(m, 'read')) up = true;
            else if (lastDelAt && mt <= (lastDelAt + 5000) && upgradeStatus(m, 'delivered')) up = true;
            // Purge from Firestore relay only after confirmed server timestamp & recipient read/delivery strictly after message time
            if (((lastReadAt && lastReadAt >= mt) || (lastDelAt && lastDelAt >= mt && Date.now() - mt > 10000)) && (m.at?.toMillis || m._hasServerTs) && m.id && !m._purged && navigator.onLine) {
              m._purged = true;
              fb.deleteMessage?.(friendUid, m.id);
            }
          }
          if (up) { saveCached(localMsgs); renderLocalList(); }
        };

        stops.push(fb.watchMessages(friendUid, (msgs) => {
          if (msgs == null) { note.textContent = 'Messages could not load. Check your connection.'; return; }
          let changed = false;
          for (const m of msgs) {
            const rawM = String(m?.text || '');
            const isSafeCloudPkt = rawM.includes('[CHALLENGE:') || rawM.includes('[ROOM_INVITE:') || rawM.includes('[ROOM_ACCEPT:') || rawM.includes('[GIFT:') || rawM.startsWith('🗑️') || rawM.startsWith('[GIFT_REMINDER:');
            if (isAgeChatLocked() && !isSafeCloudPkt) continue;
            const mAt = toMs(m.at) || Date.now();
            const fromMe = myIds.has(m.from);
            if (fromMe) {
              const existing = localMsgs.find(lm => lm.id === m.id) ||
                localMsgs.find(lm => myIds.has(lm.from) && lm.text === m.text && (!lm.id || String(lm.id).startsWith('m_')));
              if (existing) {
                if (m.id) existing.id = m.id;
                if (mAt) existing.at = mAt;
                if (m.at?.toMillis) existing._hasServerTs = true;
                if (upgradeStatus(existing, 'sent')) changed = true;
                continue;
              }
            }
            const existingIncoming = localMsgs.find(lm => {
              if (lm.id === m.id) return true;
              if (myIds.has(lm.from) || lm.text !== m.text) return false;
              const lmAt = toMs(lm.at);
              return Math.abs(lmAt - mAt) < 15000;
            });
            if (existingIncoming) {
              if (m.id) existingIncoming.id = m.id;
              if (mAt) existingIncoming.at = mAt;
              continue;
            }
            if (!localMsgs.some(lm => lm.id === m.id || (fromMe && myIds.has(lm.from) && lm.text === m.text && Math.abs(toMs(lm.at) - mAt) < 15000))) {
              localMsgs.push({ ...m, at: mAt });
              changed = true;
            }
          }
          if (changed) {
            localMsgs.sort((a, b) => toMs(a.at) - toMs(b.at));
            saveCached(localMsgs);
            try { localStorage.setItem(`chitplay.chat.touch.${canonicalId}`, String(Date.now())); } catch {}
            renderLocalList();
            paintLeft();
            if (friendUid && navigator.onLine) fb.markChatReceipt?.(friendUid, 'read');
            try {
              window.dispatchEvent(new CustomEvent('chitplay:chat-message', {
                detail: { msg: localMsgs[localMsgs.length - 1], sender: { cpid: friendCpid, uid: friendUid, name: friend.name } }
              }));
            } catch {}
          }
          applyReceipts();
        }));

        // Mark chat read when opened & watch friend's delivery/read receipts
        if (navigator.onLine) {
          fb.markChatReceipt?.(friendUid, 'read');
          flushPendingMessages();
        }
        stops.push(fb.watchChatReceipts?.(friendUid, (rc) => {
          if (!rc) return;
          const toMs = (v) => (v?.toMillis ? v.toMillis() : (typeof v === 'number' ? v : 0));
          lastDelAt = toMs(rc[`delivered_${friendUid}`]);
          lastReadAt = toMs(rc[`read_${friendUid}`]);
          applyReceipts();
        }) || (() => {}));
      }
    } catch {
      note.textContent = 'Chatting in offline mode.';
    }
  }

  function openReport() {
    const lastText = [...list.querySelectorAll('.hub-chat__msg:not(.mine) span')].slice(-3).map(s => s.textContent).join(' / ');
    import('./admin.js').then(m => m.openTypedReportModal({
      targetUid: friendUid || friend.uid || '',
      targetCpid: friendCpid || friend.cpid || '',
      targetName: friend.name,
      context: 'chat',
      sampleText: lastText,
      onSubmitted: () => { note.textContent = '✓ Thanks, your report was sent.'; }
    }));
  }
}
