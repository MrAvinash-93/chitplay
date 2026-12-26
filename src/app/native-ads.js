/**
 * Ads in the Android app (chitplay-android, built with Capacitor): Google AdMob, never the website's
 * AdSense or Adsterra. On the website this file does nothing at all.
 *
 *  - a banner at the bottom of the games list (the home page) only: never while a game is played;
 *  - an interstitial between games (Play again, or the next game), at most one every three minutes and
 *    never in the first two minutes, the same rule as the website's ad breaks;
 *  - Google's consent form (UMP) first, where the law asks for one (EEA, UK, Switzerland).
 *
 * The ad unit IDs come from window.CHITPLAY_ADMOB, written into the app's pages by
 * chitplay-android/tools/copy-web.mjs (Google's test IDs until the real ones are filled in there).
 */
export const isApp = () => !!window.Capacitor?.isNativePlatform?.();
const plugin = () => window.Capacitor?.Plugins?.AdMob || null;
const cfg = () => window.CHITPLAY_ADMOB || {};

const MAIN_ADMIN_EMAIL = 'finedge360services@gmail.com';
function isAdminAccountSync() {
  try {
    if (localStorage.getItem('chitplay.isAdmin') === '1') return true;
    const acct = JSON.parse(localStorage.getItem('chitplay.account.v1') || '{}');
    return String(acct?.email || '').trim().toLowerCase() === MAIN_ADMIN_EMAIL;
  } catch { return false; }
}
let _adminCheckedPromise = null;
async function isAdminAccountAsync() {
  if (isAdminAccountSync()) return true;
  if (!_adminCheckedPromise) _adminCheckedPromise = Promise.all([
    import('./admin.js').then(m => m.getAdminAccess?.()).then(acc => !!acc?.isAdmin).catch(() => false),
    import('./firebase.js?v=20261124-0040').then(fb => fb.adminGetConfig?.()).then(cfg => !!cfg?.adsDisabled).catch(() => false),
  ]).then(([isAdm, adsOff]) => {
    _adminCheckedPromise = null;
    return isAdm || adsOff;
  }).catch(() => {
    _adminCheckedPromise = null;
    return false;
  });
  return _adminCheckedPromise;
}

const MIN_GAP_MS = 258 * 1000;
const FIRST_AFTER_MS = 258 * 1000;
const SESSION_START_KEY = 'chitplay.ads.startedAt';
const LAST_BREAK_KEY = 'chitplay.ads.lastBreak';
const GEMS_ADFREE_UNTIL_KEY = 'chitplay.gems.adFreeUntil';

export function getGemsAdFreeUntil() {
  try {
    const v = Number(localStorage.getItem(GEMS_ADFREE_UNTIL_KEY) || 0);
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch { return 0; }
}
export function hasAdFreeGemsPass() {
  return Date.now() < getGemsAdFreeUntil();
}

function getSessionStart() {
  try {
    let v = Number(sessionStorage.getItem(SESSION_START_KEY) || 0);
    if (!v || Number.isNaN(v)) {
      v = Date.now();
      sessionStorage.setItem(SESSION_START_KEY, String(v));
    }
    return v;
  } catch {
    return Date.now();
  }
}
function getLastBreak() {
  try { return Number(sessionStorage.getItem(LAST_BREAK_KEY) || 0) || 0; } catch { return 0; }
}
function setLastBreak(ts) {
  lastBreak = ts;
  try { sessionStorage.setItem(LAST_BREAK_KEY, String(ts)); } catch {}
}

const startedAt = getSessionStart();
let ready = null;
let lastBreak = getLastBreak();
let breakInFlight = false;
let sizeWatch = null;
let bannerLoaded = false;
let bannerHeight = 0;

function setBannerFooterState(active, height = 0) {
  bannerLoaded = active;
  bannerHeight = active ? Math.max(0, Number(height) || 0) : 0;
  document.body?.classList.toggle('ad-banner-loaded', active && bannerHeight > 0);
}

/** Starts AdMob once, after asking for consent where it is needed. Resolves false when ads can't run. */
export function initAds() {
  if (isAdminAccountSync()) return Promise.resolve(false);
  if (ready) return ready;
  ready = (async () => {
    if (await isAdminAccountAsync()) {
      try { setBannerFooterState(false); document.documentElement.style.removeProperty('--app-banner'); plugin()?.hideBanner?.().catch(() => {}); } catch {}
      return false;
    }
    const ad = plugin();
    if (!isApp() || !ad) return false;
    try {
      const testDevices = ['EEA7C1EC5F0BA4284081F034DC064D29'];
      await ad.initialize({ initializeForTesting: !!cfg().testing, testingDevices: testDevices });
      try {
        const info = await ad.requestConsentInfo();
        if (info?.isConsentFormAvailable && info?.status === 'REQUIRED') await ad.showConsentForm();
      } catch { /* no consent form here: ads stay non-personalised by Google's own rules */ }
      return true;
    } catch (e) { console.warn('[ads] AdMob', e); return false; }
  })();
  return ready;
}

let netWatch = false;
/** The banner under the games list. on=false takes it away (a game is opening). */
export async function listBanner(on) {
  const ad = plugin();
  const root = document.documentElement.style;
  if (isAdminAccountSync() || hasAdFreeGemsPass() || await isAdminAccountAsync()) {
    setBannerFooterState(false);
    root.removeProperty('--app-banner');
    try { await ad?.hideBanner?.().catch(() => {}); } catch {}
    return;
  }
  if (!isApp() || !ad || !cfg().banner) return;
  if (!netWatch) {
    netWatch = true;
    window.addEventListener('offline', () => {
      setBannerFooterState(false);
      root.removeProperty('--app-banner');
      try { plugin()?.hideBanner?.(); } catch {}
    });
    window.addEventListener('online', () => {
      if (document.querySelector('.hub-nav') && !document.querySelector('.hub-onb, .hub-page')) {
        listBanner(true);
      }
    });
  }
  root.removeProperty('--app-banner');
  setBannerFooterState(false);
  if (on && ad) {
    await ad.hideBanner().catch(() => {});
  }
  try {
    if (!on || !navigator.onLine) {
      root.removeProperty('--app-banner');
      await ad.hideBanner().catch(() => {});
      return;
    }
    if (!(await initAds())) { root.removeProperty('--app-banner'); return; }
    // never over the sign-up screen (app/onboarding.js shows the banner again when it is done)
    if (document.querySelector('.hub-onb')) { root.removeProperty('--app-banner'); return; }
    if (!sizeWatch) {
      sizeWatch = Promise.resolve(ad.addListener('bannerAdSizeChanged', (s) => {
        bannerHeight = Number(s?.height) > 0 ? Number(s.height) : 0;
        if (bannerLoaded && bannerHeight > 0 && navigator.onLine) {
          root.setProperty('--app-banner', `${Math.ceil(bannerHeight)}px`);
          document.body?.classList.add('ad-banner-loaded');
        } else {
          root.removeProperty('--app-banner');
          document.body?.classList.remove('ad-banner-loaded');
        }
      })).catch(() => {});
      try {
        ad.addListener('bannerAdLoaded', () => {
          bannerLoaded = true;
          if (bannerHeight > 0 && navigator.onLine) {
            root.setProperty('--app-banner', `${Math.ceil(bannerHeight)}px`);
            document.body?.classList.add('ad-banner-loaded');
          }
          console.log('[ads] Banner ad loaded successfully!');
        });
      } catch {}
      try {
        ad.addListener('bannerAdFailedToLoad', (err) => {
          setBannerFooterState(false);
          console.warn('[ads] Banner ad failed to load:', err);
          root.removeProperty('--app-banner');
        });
      } catch {}
    }
    await ad.showBanner({ adId: cfg().banner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, isTesting: !!cfg().testing });
  } catch (e) {
    console.warn('[ads] banner', e);
    setBannerFooterState(false);
    root.removeProperty('--app-banner');
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('chitplay:admin-config', (event) => {
    _adminCheckedPromise = null;
    if (event?.detail?.adsDisabled) {
      ready = null;
      setBannerFooterState(false);
      document.documentElement.style.removeProperty('--app-banner');
      plugin()?.hideBanner?.().catch(() => {});
      return;
    }
    ready = null;
    if (!isAdminAccountSync() && document.querySelector('.hub-nav') && !document.querySelector('.hub-onb, .hub-page')) {
      listBanner(true);
    }
  });
  window.addEventListener('pageshow', () => {
    if (window.Capacitor?.isNativePlatform?.() && document.querySelector('.hub-nav') && !document.querySelector('.hub-onb')) {
      listBanner(true);
    }
  });
}

/** Can this phone offer "watch an ad for a reward"? (the Android app, with a rewarded unit) */
export const rewardOn = () => isApp() && !!plugin() && !!cfg().rewarded;

const REWARD_COOLDOWN_MS = 15 * 1000;
let lastRewardTime = Number(sessionStorage.getItem('chitplay.reward.last_time') || 0);

/** Returns remaining seconds before next rewarded ad can be watched (0 if ready). */
export function getRewardCooldownRemaining() {
  const elapsed = Date.now() - lastRewardTime;
  if (elapsed < REWARD_COOLDOWN_MS) {
    return Math.ceil((REWARD_COOLDOWN_MS - elapsed) / 1000);
  }
  return 0;
}

/**
 * A rewarded ad the player chose to watch. Resolves true only when AdMob says the reward was earned
 * (watched to the end), false when it was closed early or no ad came.
 * Enforces a strict 30-second cooldown period between rewarded ad views.
 */
export async function appReward({ pause, resume } = {}) {
  if (await isAdminAccountAsync()) return true;
  const cooldownSec = getRewardCooldownRemaining();
  if (cooldownSec > 0) {
    try {
      let toast = document.querySelector('.hub-ad-cooldown-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.className = 'hub-toast hub-ad-cooldown-toast';
        toast.style.cssText = 'position:fixed; bottom:80px; left:50%; transform:translateX(-50%); background:rgba(20,10,35,.94); border:1px solid #ffd27a; color:#ffe082; padding:10px 18px; border-radius:24px; font:700 13px system-ui; z-index:999999; box-shadow:0 8px 24px rgba(0,0,0,.6); pointer-events:none; text-align:center;';
        document.body.appendChild(toast);
      }
      toast.textContent = `⏳ Please wait ${cooldownSec}s before watching another rewarded ad.`;
      setTimeout(() => toast.remove(), 2500);
    } catch {}
    return false;
  }

  const ad = plugin();
  if (!rewardOn() || !(await initAds())) return false;
  let earned = false;
  const handles = [];
  try {
    await ad.prepareRewardVideoAd({ adId: cfg().rewarded, isTesting: !!cfg().testing });
    pause?.();
    const closed = new Promise((done) => {
      const on = (name, fn) => Promise.resolve(ad.addListener(name, fn)).then(h => handles.push(h)).catch(() => {});
      on('onRewardedVideoAdReward', () => { earned = true; });
      on('onRewardedVideoAdDismissed', () => done());
      on('onRewardedVideoAdFailedToShow', () => done());
      setTimeout(done, 90000);
    });
    await ad.showRewardVideoAd();
    await closed;
  } catch { /* no ad came */ } finally {
    handles.forEach(h => { try { h.remove(); } catch {} });
    resume?.();
  }

  if (earned) {
    lastRewardTime = Date.now();
    try { sessionStorage.setItem('chitplay.reward.last_time', String(lastRewardTime)); } catch {}
  }
  return earned;
}

/**
 * Waits up to `loadTimeoutMs` (default 5000ms) for a rewarded ad to load.
 * If an ad loads in time, plays it to completion; if not, returns immediately after `loadTimeoutMs`.
 */
export async function appRewardWithTimeout(loadTimeoutMs = 5000) {
  if (await isAdminAccountAsync()) return { played: false, earned: true, admin: true };
  if (getRewardCooldownRemaining() > 0) {
    await new Promise(r => setTimeout(r, loadTimeoutMs));
    return { played: false, earned: false, cooldown: true };
  }
  const ad = plugin();
  if (!rewardOn() || !(await initAds())) {
    await new Promise(r => setTimeout(r, loadTimeoutMs));
    return { played: false, earned: false, unavailable: true };
  }
  let timedOut = false;
  try {
    const prep = ad.prepareRewardVideoAd({ adId: cfg().rewarded, isTesting: !!cfg().testing });
    const race = await Promise.race([
      prep.then(() => 'ready'),
      new Promise(r => setTimeout(() => { timedOut = true; r('timeout'); }, loadTimeoutMs)),
    ]);
    if (race === 'timeout' || timedOut) return { played: false, earned: false, timedOut: true };
  } catch {
    return { played: false, earned: false };
  }

  let earned = false;
  const handles = [];
  try {
    const closed = new Promise((done) => {
      const on = (name, fn) => Promise.resolve(ad.addListener(name, fn)).then(h => handles.push(h)).catch(() => {});
      on('onRewardedVideoAdReward', () => { earned = true; });
      on('onRewardedVideoAdDismissed', () => done());
      on('onRewardedVideoAdFailedToShow', () => done());
      setTimeout(done, 90000);
    });
    await ad.showRewardVideoAd();
    await closed;
  } catch {} finally {
    handles.forEach(h => { try { h.remove(); } catch {} });
  }
  if (earned) {
    lastRewardTime = Date.now();
    try { sessionStorage.setItem('chitplay.reward.last_time', String(lastRewardTime)); } catch {}
  }
  return { played: true, earned };
}

/** An ad between games. Resolves when it has closed (or at once when it isn't time for one). */
export async function appBreak({ pause, resume } = {}) {
  if (breakInFlight || !navigator.onLine) return;
  if (hasAdFreeGemsPass() || await isAdminAccountAsync()) return;
  const ad = plugin();
  if (!isApp() || !ad || !cfg().interstitial) return;
  const now = Date.now();
  const prevBreak = Math.max(lastBreak, getLastBreak());
  if (now - startedAt < FIRST_AFTER_MS || now - prevBreak < MIN_GAP_MS) return;
  if (!(await initAds())) return;
  breakInFlight = true;
  let handles = [];
  try {
    let timedOut = false;
    const prep = ad.prepareInterstitial({ adId: cfg().interstitial, isTesting: !!cfg().testing });
    const race = await Promise.race([
      prep.then(() => 'ready'),
      new Promise(r => setTimeout(() => { timedOut = true; r('timeout'); }, 4500)),
    ]);
    if (race === 'timeout' || timedOut) return;
    setLastBreak(Date.now());
    pause?.();
    // the game waits until the ad is closed (or failed to show), a minute at most
    const closed = new Promise((done) => {
      for (const name of ['interstitialAdDismissed', 'interstitialAdFailedToShow']) {
        Promise.resolve(ad.addListener(name, () => done())).then(h => handles.push(h)).catch(() => {});
      }
      setTimeout(done, 60000);
    });
    await ad.showInterstitial();
    await closed;
  } catch { /* no ad came: carry on */ } finally {
    handles.forEach(h => { try { h.remove(); } catch {} });
    breakInFlight = false;
    resume?.();
  }
}
