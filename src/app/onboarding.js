/**
 * The first time the Android app opens: sign in (email and password, or as a guest; Google later), then who you are (name,
 * country, age, gender), then your ChitPlay ID. Shown over the hub until there is an account.
 * Uses hub.css (the hub's look).
 */
import { account, ADULT_AGE, calcAgeFromDob, countryList, createGuest, flagOf, genderMark, googleReady, MIN_AGE, newId, updateAccount, validateGamerName } from './account.js?v=20261120-0817';
import { showLegalModal } from './hub.js?v=20261124-0040';
// the server (Firebase), loaded when first needed
const server = () => import('./firebase.js?v=20261120-0817');
import { profile } from '../persistence/profile-store.js?v=20261120-0817';
import { detectCountryInfo } from '../world/countries.js?v=20261120-0817';
import { cropPhotoFromFile, faceHtml, generateDefaultAvatar } from '../arcade/photo.js?v=20261124-0040';
import { portraitSvg } from '../world/character-looks.js?v=20261124-0040';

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

const stepper = (active) => h('div', { class: 'cp-stepper', 'aria-label': `Step ${active} of 3` }, [
  h('div', { class: `cp-step${active === 1 ? ' is-active' : active > 1 ? ' is-done' : ''}` }, [active > 1 ? '✓ Sign In' : '1 · Sign In']),
  h('div', { class: `cp-step${active === 2 ? ' is-active' : active > 2 ? ' is-done' : ''}` }, [active > 2 ? '✓ Profile' : '2 · Profile']),
  h('div', { class: `cp-step${active === 3 ? ' is-active' : ''}` }, ['3 · Ready']),
]);

/** Shows the sign-up over the hub when there is no account yet; calls done() once there is one. */
export function maybeOnboard(done) {
  if (account()) return false;
  const box = h('div', { class: 'hub-onb__box' });
  // only what is there (a step can leave a line out)
  const fill = (...kids) => box.replaceChildren(...kids.filter(k => k != null && k !== false));
  // no ad banner while signing up: it would sit over the form and the keyboard
  import('./native-ads.js?v=20261124-0100').then(m => m.listBanner(false)).catch(() => {});
  const wrap = h('div', { class: 'hub-onb', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Welcome to ChitPlay' }, [box]);
  document.body.append(wrap);
  const finish = () => { wrap.remove(); import('./native-ads.js?v=20261124-0100').then(m => m.listBanner(true)).catch(() => {}); done?.(); };

  // 1 · how to sign in (Google Sign-In or Play as Guest)
  const step1 = () => {
    const err = h('p', { class: 'hub-onb__err', role: 'alert' });
    const gBtn = h('button', {
      type: 'button',
      class: 'hub-onb__google',
      style: 'width:100%; display:flex; align-items:center; justify-content:center; gap:10px; margin-top:16px; padding:13px 16px; border-radius:16px; border:1px solid rgba(255,255,255,0.2); background:#ffffff; color:#18181b; font:800 15.5px system-ui,sans-serif; box-shadow:0 4px 16px rgba(0,0,0,0.35); cursor:pointer;',
      onclick: async () => {
        gBtn.disabled = true; guestBtn.disabled = true;
        err.textContent = 'Connecting with Google…';
        try {
          const fb = await server();
          const { user, nativeUser } = await fb.googleSignIn();
          const syncedEmail = user.email || nativeUser?.email || user.providerData?.[0]?.email || null;
          const p = await fb.loadProfile(user.uid);
          if (p?.cpid) {
            const acc = createGuest({
              name: p.name, country: p.country, age: p.age ?? ADULT_AGE, gender: p.gender,
              provider: 'google', uid: user.uid, email: syncedEmail, id: p.cpid,
            });
            updateAccount({ synced: true });
            try {
              await fb.registerActiveSession?.(user.uid);
              const cloud = await fb.loadCloudAccountState?.(user.uid);
              if (cloud) {
                if (typeof cloud.coins === 'number' && cloud.coins > profile.coins) {
                  profile.addCoins(cloud.coins - profile.coins, { reason: 'Google Cloud Sync' });
                }
                if (cloud.giftShowcase && typeof cloud.giftShowcase === 'object') {
                  localStorage.setItem('chitplay.gifts.received.me', JSON.stringify(cloud.giftShowcase));
                }
                if (cloud.photo) {
                  localStorage.setItem('chitplay.photo', cloud.photo);
                }
                if (cloud.dob) {
                  updateAccount({ dob: cloud.dob, dobEditMonth: cloud.dobEditMonth || '', dobEditCount: cloud.dobEditCount || 0 });
                }
                if (typeof cloud.level === 'number') {
                  localStorage.setItem('chitplay.cloud.level', String(cloud.level));
                }
              }
            } catch {}
            step3(acc, true);
            return;
          }
          provider = {
            kind: 'google',
            uid: user.uid,
            email: syncedEmail,
            name: user.displayName || nativeUser?.displayName || '',
          };
          err.textContent = '';
          step2();
        } catch (e) {
          gBtn.disabled = false; guestBtn.disabled = false;
          err.textContent = (await server()).authError(e);
        }
      }
    }, [
      h('span', { style: 'display:inline-flex; align-items:center; justify-content:center; width:22px; height:22px; border-radius:50%; background:linear-gradient(135deg,#ea4335,#fbbc05,#34a853,#4285f4); color:#fff; font:900 13px system-ui,sans-serif;' }, ['G']),
      'Continue with Google'
    ]);

    const guestBtn = h('button', {
      type: 'button',
      class: 'hub-onb__guest',
      style: 'margin-top:10px; font-weight:800; font-size:15.5px; padding:13px 16px; box-shadow: 0 4px 16px rgba(255, 154, 61, 0.35);',
      onclick: () => { provider = { kind: 'guest' }; step2(); }
    }, ['🎮 Play as Guest']);

    fill(
      stepper(1),
      h('div', { class: 'hub-onb__pill' }, ['✨ 47+ Free Multiplayer Games']),
      h('div', { class: 'hub-onb__logo', 'aria-hidden': 'true', style: 'padding:0; overflow:hidden; background:transparent;' }, [
        h('img', { src: './assets/icon-192.png', alt: 'ChitPlay', style: 'width:100%; height:100%; border-radius:22px; object-fit:cover; display:block;' })
      ]),
      h('h1', {}, ['Welcome to ChitPlay']),
      h('p', { class: 'hub-onb__sub' }, ['Play 1v1 Arena · Live Chat · Collect CPF Rewards']),
      h('div', { class: 'hub-onb__features' }, [
        h('span', {}, ['⚡ 1v1 Battles']),
        h('span', {}, ['💬 P2P Chat']),
        h('span', {}, ['💎 CPF Rewards']),
      ]),
      gBtn,
      h('div', { style: 'display:flex; align-items:center; gap:10px; margin:8px 0 0; opacity:0.55; font:700 12px system-ui,sans-serif; width:100%;' }, [
        h('span', { style: 'flex:1; height:1px; background:rgba(255,255,255,0.25);' }),
        'OR',
        h('span', { style: 'flex:1; height:1px; background:rgba(255,255,255,0.25);' }),
      ]),
      guestBtn,
      err,
      h('p', { style: 'margin:4px 0 0; font:600 11.5px system-ui,sans-serif; color:rgba(255,255,255,0.62); text-align:center;' }, [
        'Playing as Guest? You can sync your ID & CP Coins with Google anytime in Profile.'
      ]),
      h('p', { class: 'hub-onb__legal' }, [
        'By continuing you agree to the ',
        h('button', { type: 'button', style: 'background:none; border:none; color:var(--hub-gold); text-decoration:underline; font-weight:700; cursor:pointer; padding:4px 3px; font-size:inherit;', onclick: () => showLegalModal('📜 Terms of Service', [
          '✨ Welcome to ChitPlay: By using ChitPlay, you agree to play fairly and follow our community standards.',
          '🎮 Fair Play: All games are for casual multiplayer entertainment. Exploiting bugs, automation, or third-party modding is prohibited.',
          '🪙 CP & CPF Virtual Coins: CP Coins, Gifts, and ChitPlay Future Coins (CPF) are in-app virtual items for ChitPlay features and have no cash withdrawal value.',
          '👥 Community Guidelines: Harassment, hate speech, or abusive messages in chatrooms or 1v1 lobbies are strictly prohibited and may result in bans.'
        ]) }, ['Terms']),
        ' and the ',
        h('button', { type: 'button', style: 'background:none; border:none; color:var(--hub-gold); text-decoration:underline; font-weight:700; cursor:pointer; padding:4px 3px; font-size:inherit;', onclick: () => showLegalModal('🛡️ Privacy Policy', [
          '🔒 Privacy First: ChitPlay is guest-first. Your CP Coins, profile preferences, and casual chat history stay locally on your phone.',
          '☁️ Google Profile Sync: If you link Google, your unique CP ID, Gift Showcase, and ChitPlay Future Coin (CPF) Vault are synced safely so you can recover them across devices.',
          '📢 Google Mobile Ads (AdMob): ChitPlay shows banner, interstitial, and rewarded video ads via Google AdMob in line with Google Advertising Policies.',
          '💬 Real-Time Multiplayer & P2P Chat: 1v1 Arena matches and casual chats are delivered directly peer-to-peer without central chat harvesting.',
          '🚫 Safety & Blocking: You can mute, block, or report any player anytime. Blocked users are immediately prevented from messaging or inviting you.'
        ]) }, ['Privacy Policy']),
        '.'
      ]),
    );
  };

  // how they are signing in: { kind: 'guest' } or { kind: 'google', uid, email, name }
  let provider = { kind: 'guest' };

  // 2 · who you are (upgraded live-preview gamer profile form)
  const step2 = () => {
    const countries = countryList();
    const det = detectCountryInfo().id;
    let selectedCountry = det === 'UK' ? 'GB' : (countries.some(c => c.code === det) ? det : 'IN');
    let gender = profile.gender === 'f' ? 'f' : 'm';
    const suggestedName = String(provider.name || profile.name || '').replace(/[^\p{L}\p{M} ]/gu, '').slice(0, 20);

    // Live Avatar Preview + Photo Upload / Quick Shuffle
    const photoInput = h('input', { type: 'file', accept: 'image/*', style: 'display:none;' });
    const liveAv = h('div', { class: 'cp-live-card__av', html: faceHtml(portraitSvg(profile.look)) });
    const liveName = h('strong', { class: 'cp-live-card__name' }, [suggestedName || 'Your Gamer Name']);
    const liveMeta = h('div', { class: 'cp-live-card__meta' });

    const refreshPreview = () => {
      const cObj = countries.find(c => c.code === selectedCountry) || { flag: '🇮🇳', name: 'India' };
      const mk = genderMark(gender);
      const aCalc = calcAgeFromDob(dobInput.value);
      liveName.textContent = name.value.trim() || 'Your Gamer Name';
      liveAv.innerHTML = faceHtml(portraitSvg(profile.look));
      liveMeta.replaceChildren(
        h('span', { class: 'cp-live-chip' }, [`${cObj.flag} ${cObj.name}`]),
        h('span', { class: 'cp-live-chip', style: `color:${mk.color};` }, [`${mk.icon} ${mk.label}`]),
        ...(aCalc != null ? [h('span', { class: 'cp-live-chip' }, [`🎂 ${aCalc} yrs`])] : []),
      );
    };

    photoInput.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      photoInput.value = '';
      if (!f) return;
      try {
        const cropped = await cropPhotoFromFile(f);
        if (cropped) refreshPreview();
      } catch {
        err.textContent = 'Could not read image. Please choose a valid photo.';
      }
    });

    const liveCard = h('div', { class: 'cp-live-card' }, [
      h('div', { class: 'cp-live-card__av-wrap', title: 'Upload photo', onclick: () => photoInput.click() }, [
        liveAv,
        h('span', { class: 'cp-live-card__cam', 'aria-hidden': 'true' }, ['📷']),
      ]),
      h('div', { class: 'cp-live-card__info' }, [liveName, liveMeta]),
      h('div', { class: 'cp-live-card__acts' }, [
        h('button', { type: 'button', class: 'cp-mini-pill', onclick: () => photoInput.click() }, ['📷 Photo']),
        h('button', { type: 'button', class: 'cp-mini-pill', onclick: () => { generateDefaultAvatar(); refreshPreview(); } }, ['🎲 Avatar']),
      ]),
      photoInput,
    ]);

    // Name Field with live counter & inline validation
    const name = h('input', { class: 'cp-field__input', value: suggestedName, maxlength: '20', placeholder: 'e.g. Aarav King', 'aria-label': 'Your name', autocomplete: 'nickname', enterkeyhint: 'next' });
    const nameCount = h('span', { class: 'cp-field__count' }, [`${suggestedName.length}/20`]);
    const nameState = h('span', { class: 'cp-field__state' });
    const nameHint = h('div', { class: 'cp-field__hint' }, ['Visible to friends & 1v1 opponents']);
    const nameField = h('div', { class: 'cp-field' }, [
      h('div', { class: 'cp-field__head' }, [
        h('label', { class: 'cp-field__label' }, ['🎮 Gamer Name']),
        nameCount,
      ]),
      h('div', { class: 'cp-field__wrap' }, [
        h('span', { class: 'cp-field__ico', 'aria-hidden': 'true' }, ['👤']),
        name,
        nameState,
      ]),
      nameHint,
    ]);
    const syncNameUi = () => {
      const val = name.value;
      nameCount.textContent = `${val.length}/20`;
      if (!val.trim()) {
        nameField.classList.remove('cp-field--ok', 'cp-field--err');
        nameState.textContent = '';
        nameHint.className = 'cp-field__hint';
        nameHint.textContent = 'Letters & spaces (2–20 chars)';
      } else {
        const chk = validateGamerName(val);
        nameField.classList.toggle('cp-field--ok', chk.ok);
        nameField.classList.toggle('cp-field--err', !chk.ok);
        nameState.textContent = chk.ok ? '✓' : '!';
        nameState.style.color = chk.ok ? '#34d399' : '#f87171';
        nameHint.className = `cp-field__hint ${chk.ok ? 'cp-field__hint--ok' : 'cp-field__hint--err'}`;
        nameHint.textContent = chk.ok ? '✓ Great gamer name!' : chk.reason;
      }
      refreshPreview();
    };
    name.addEventListener('input', syncNameUi);

    // Searchable Country Picker
    const cValSpan = h('span', { class: 'cp-country__val' });
    const cBtn = h('button', { type: 'button', class: 'cp-country__btn', 'aria-expanded': 'false' }, [
      cValSpan,
      h('span', { class: 'cp-country__chev' }, ['▾']),
    ]);
    const cSearch = h('input', { type: 'search', class: 'cp-country__search', placeholder: '🔍 Search country (India, USA, UK…)', 'aria-label': 'Search country' });
    const cList = h('div', { class: 'cp-country__list' });
    const cPanel = h('div', { class: 'cp-country__panel', hidden: true }, [cSearch, cList]);
    const paintCountryBtn = () => {
      const cur = countries.find(c => c.code === selectedCountry) || countries[0];
      cValSpan.textContent = `${cur.flag} ${cur.name} (${cur.code})`;
      refreshPreview();
    };
    const paintCountryList = (q = '') => {
      const s = q.trim().toLowerCase();
      const filtered = countries.filter(c => !s || c.name.toLowerCase().includes(s) || c.code.toLowerCase().includes(s));
      cList.replaceChildren(...(filtered.length ? filtered.map(c => h('button', {
        type: 'button',
        class: `cp-country__opt${c.code === selectedCountry ? ' is-selected' : ''}`,
        onclick: () => {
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
        h('span', { class: 'cp-field__count' }, ['Flag on profile']),
      ]),
      h('div', { class: 'cp-country' }, [cBtn, cPanel]),
    ]);

    // DOB Field with live Age pill
    const maxDob = new Date(new Date().getFullYear() - MIN_AGE, new Date().getMonth(), new Date().getDate()).toISOString().slice(0, 10);
    const minDob = new Date(new Date().getFullYear() - 99, 0, 1).toISOString().slice(0, 10);
    const dobInput = h('input', { class: 'cp-field__input', type: 'date', min: minDob, max: maxDob, 'aria-label': 'Date of Birth' });
    const agePreview = h('div', { class: 'cp-field__hint' }, [
      h('span', {}, ['Kept private · Used for safe matchmaking']),
    ]);
    const dobField = h('div', { class: 'cp-field' }, [
      h('div', { class: 'cp-field__head' }, [
        h('label', { class: 'cp-field__label' }, ['🎂 Date of Birth']),
        h('span', { class: 'cp-field__count' }, [`${MIN_AGE}+ yrs`]),
      ]),
      h('div', { class: 'cp-field__wrap' }, [
        h('span', { class: 'cp-field__ico', 'aria-hidden': 'true' }, ['📅']),
        dobInput,
      ]),
      agePreview,
    ]);
    dobInput.addEventListener('change', () => {
      const aCalc = calcAgeFromDob(dobInput.value);
      if (aCalc != null && aCalc >= MIN_AGE && aCalc <= 99) {
        dobField.classList.add('cp-field--ok');
        dobField.classList.remove('cp-field--err');
        agePreview.replaceChildren(
          h('span', { class: `cp-age-pill${aCalc < ADULT_AGE ? ' cp-age-pill--safe' : ''}` }, [
            aCalc < ADULT_AGE ? `🛡️ ${aCalc} yrs · Safe Mode` : `✓ ${aCalc} yrs · Full Access`
          ])
        );
      } else {
        dobField.classList.remove('cp-field--ok');
        dobField.classList.add('cp-field--err');
        agePreview.replaceChildren(h('span', { class: 'cp-field__hint--err' }, [`Must be aged ${MIN_AGE}–99`]));
      }
      refreshPreview();
    });

    // Gender Cards
    const gBtn = (g) => {
      const m = genderMark(g);
      return h('button', {
        type: 'button',
        class: `hub-onb__gender${gender === g ? ' on' : ''}`,
        style: `--g:${m.color}`,
        'aria-pressed': String(gender === g),
        onclick: () => { gender = g; paintG(); refreshPreview(); }
      }, [h('span', { 'aria-hidden': 'true' }, [m.icon]), m.label]);
    };
    const gRow = h('div', { class: 'hub-onb__genders' });
    const paintG = () => gRow.replaceChildren(gBtn('m'), gBtn('f'));
    paintG();
    const genderField = h('div', { class: 'cp-field' }, [
      h('div', { class: 'cp-field__head' }, [
        h('label', { class: 'cp-field__label' }, ['✨ Gender']),
      ]),
      gRow,
    ]);

    const err = h('div', { class: 'cp-form-toast cp-form-toast--err', role: 'alert' });
    const showErr = (msg) => {
      err.textContent = msg;
      err.classList.toggle('is-show', !!msg);
    };
    const cont = h('button', { type: 'button', class: 'hub-onb__guest', onclick: () => go() }, ['Continue →']);
    const go = () => {
      const check = validateGamerName(name.value);
      const dobVal = dobInput.value, a = calcAgeFromDob(dobVal);
      if (!check.ok) {
        nameField.classList.add('cp-field--err');
        showErr(check.reason);
        name.focus();
        return;
      }
      const n = check.name;
      if (a == null || a < MIN_AGE || a > 99) {
        dobField.classList.add('cp-field--err');
        showErr(`Please select your Date of Birth (aged ${MIN_AGE}+).`);
        dobInput.focus();
        return;
      }
      showErr('');
      cont.disabled = true;
      cont.textContent = 'Creating Profile…';
      (async () => {
        let uid = provider.uid || null;
        try { if (provider.kind === 'guest') uid = (await (await server()).guestSignIn()).uid; } catch {}
        const acc = createGuest({ name: n, country: selectedCountry, age: a, dob: dobVal, gender, provider: provider.kind, uid, email: provider.email || null });
        try {
          if (uid) {
            const fb = await server();
            const id = await fb.registerProfile({ cpid: acc.id, name: n, gender, country: selectedCountry, age: a, isGuest: provider.kind === 'guest' }, newId);
            if (provider.kind === 'google' && provider.email) {
              await fb.claimEmailLock?.(provider.email, uid, id);
            }
            await fb.saveCloudAccountState?.(uid, {
              email: provider.email || null, cpid: id, name: n, age: a, dob: dobVal, gender, country: selectedCountry,
              level: profile.level || 1,
              giftShowcase: JSON.parse(localStorage.getItem('chitplay.gifts.received.me') || '{}'),
              photo: localStorage.getItem('chitplay.photo') || '',
              provider: provider.kind, setActiveSession: true,
            });
            step3(updateAccount({ id, synced: true }) || acc);
            return;
          }
        } catch (e) { console.warn('[account] saved on the phone, the server will get it later', e); }
        step3(acc);
      })();
    };

    paintCountryBtn();
    syncNameUi();

    fill(
      stepper(2),
      h('h1', {}, ['Create Gamer Profile']),
      liveCard,
      h('div', { class: 'cp-form-stack' }, [nameField, genderField, countryField, dobField]),
      err,
      cont,
      provider.kind === 'guest' ? h('button', { type: 'button', class: 'hub-onb__back', onclick: step1 }, ['‹ Back to Sign In']) : null,
    );
    name.focus();
  };

  // 3 · your ChitPlay ID
  const step3 = (acc, back = false) => {
    const m = genderMark(acc.gender);
    const copy = h('button', { type: 'button', class: 'hub-onb__copy', onclick: async () => { try { await navigator.clipboard.writeText(acc.id); copy.textContent = '✓ Copied!'; setTimeout(() => { copy.textContent = '📋 Copy'; }, 1800); } catch { copy.textContent = acc.id; } } }, ['📋 Copy']);
    fill(
      stepper(3),
      h('h1', {}, [back ? 'Welcome back! 👋' : 'You are in! 🎉']),
      h('div', { class: 'hub-onb__card' }, [
        h('div', { class: 'cp-live-card__av', style: 'width:76px; height:76px; margin-bottom:2px;', html: faceHtml(portraitSvg(profile.look)) }),
        h('strong', {}, [`${flagOf(acc.country)} ${profile.name} `, h('span', { style: `color:${m.color}` }, [m.icon])]),
        h('small', {}, ['Your Unique ChitPlay ID']),
        h('div', { class: 'hub-onb__id' }, [acc.id, copy]),
        h('small', {}, ['Share this ID so friends can find & challenge you!']),
      ]),
      acc.age < ADULT_AGE ? h('p', { class: 'hub-onb__sub' }, [`Chat and voice with new people open at ${ADULT_AGE}. You can play every game.`]) : null,
      h('button', { type: 'button', class: 'hub-onb__guest', onclick: finish }, ['Start Playing ▶']),
    );
  };

  step1();
  return true;
}

/**
 * An account made on the phone that the server hasn't got yet (made offline, or before the server was
 * connected): sign in (as a guest, if not signed in already), claim its ChitPlay ID and save the profile.
 * Quietly does nothing without internet; tried again the next time the app opens.
 */
export async function syncAccount() {
  const a = account();
  if (!a) return a;
  try {
    const fb = await server();
    let u = await fb.ready();
    // on the server already, and still signed in: nothing to do
    if (a.synced && u && (!a.uid || u.uid === a.uid)) return a;
    // the sign-in was lost (an email player logs in again from the sign-in screen; a guest comes back as a new guest)
    if (a.synced && !u && a.provider !== 'guest') return a;
    if (!u) u = await fb.guestSignIn();
    const id = await fb.registerProfile({ cpid: a.id, name: profile.name, gender: a.gender, country: a.country, age: a.age, isGuest: false }, newId);
    return updateAccount({ id, uid: u.uid, synced: true });
  } catch (e) { console.warn('[account] not on the server yet', e); return a; }
}