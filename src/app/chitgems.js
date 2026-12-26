/**
 * ChitGems Premium Currency, 30-Day Game Ad-Free Pass & Google Play Billing Bridge.
 * - Any ChitGems pack purchase grants 30 days of Ad-Free game entry/play (forced banners/interstitials off).
 * - Rewarded ads (e.g. collecting CPF) remain available whenever the player chooses to watch one.
 */

export const GEMS_PACKS = [
  { id: 'gems_25', gems: 25, defaultPrice: '₹29', label: 'Starter Pack', badge: '' },
  { id: 'gems_80', gems: 80, defaultPrice: '₹79', label: 'Popular Pack', badge: 'Most Popular' },
  { id: 'gems_220', gems: 220, defaultPrice: '₹199', label: 'Pro Pack', badge: '+10% Bonus' },
  { id: 'gems_600', gems: 600, defaultPrice: '₹499', label: 'Mega Pack', badge: 'Best Value' },
];

export const FILTER_PRICES = {
  country: 2,
  female: 4,
  male: 4,
  combo: 5, // Country + Gender bundle (1 discount!)
};

export const DAILY_CPF_FILTER_LIMIT = 4;

const GEMS_BAL_KEY = 'chitplay.gems.balance';
const GEMS_ADFREE_KEY = 'chitplay.gems.adFreeUntil';
const CPF_FILTER_DAY_KEY = 'chitplay.cpf.filterDay';
const ADFREE_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function chitGemSvg(size = 18) {
  const uid = `cg${Math.random().toString(36).slice(2, 7)}`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:block;flex:none">
    <defs>
      <linearGradient id="${uid}b" x1="10" y1="10" x2="54" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#67e8f9"/><stop offset="45%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#1d4ed8"/>
      </linearGradient>
      <linearGradient id="${uid}c" x1="16" y1="12" x2="48" y2="26" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
    </defs>
    <polygon points="17,12 47,12 58,25 32,57 6,25" fill="url(#${uid}b)" stroke="#bae6fd" stroke-width="2.4" stroke-linejoin="round"/>
    <polygon points="17,12 47,12 42,25 22,25" fill="url(#${uid}c)"/>
    <polygon points="17,12 22,25 6,25" fill="#7dd3fc" opacity=".85"/>
    <polygon points="47,12 58,25 42,25" fill="#0284c7" opacity=".75"/>
    <polygon points="6,25 22,25 32,57" fill="#0369a1" opacity=".55"/>
    <polygon points="42,25 58,25 32,57" fill="#1e3a8a" opacity=".72"/>
    <path d="M52 6l1.5 3.6L57 11l-3.5 1.4L52 16l-1.5-3.6L47 11l3.5-1.4z" fill="#e0f2fe"/>
  </svg>`;
}

export function getGemsBalance() {
  try {
    return Math.max(0, Math.floor(Number(localStorage.getItem(GEMS_BAL_KEY) || 0)));
  } catch { return 0; }
}

export function setGemsBalance(val) {
  const next = Math.max(0, Math.floor(Number(val) || 0));
  try { localStorage.setItem(GEMS_BAL_KEY, String(next)); } catch {}
  try { window.dispatchEvent(new CustomEvent('chitplay:gems-changed', { detail: { balance: next, adFreeUntil: getGemsAdFreeUntil() } })); } catch {}
  return next;
}

export function addGems(amount) {
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  return setGemsBalance(getGemsBalance() + n);
}

export function spendGems(amount) {
  const cost = Math.max(1, Math.floor(Number(amount) || 1));
  const cur = getGemsBalance();
  if (cur < cost) return false;
  setGemsBalance(cur - cost);
  return true;
}

export function getGemsAdFreeUntil() {
  try {
    const v = Number(localStorage.getItem(GEMS_ADFREE_KEY) || 0);
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch { return 0; }
}

export function hasAdFreeGemsPass() {
  return Date.now() < getGemsAdFreeUntil();
}

export function getAdFreeDaysRemaining() {
  const rem = getGemsAdFreeUntil() - Date.now();
  return rem > 0 ? Math.ceil(rem / (24 * 60 * 60 * 1000)) : 0;
}

export function activate30DayAdFree() {
  const now = Date.now();
  const base = Math.max(now, getGemsAdFreeUntil());
  const next = base + ADFREE_DAYS_MS;
  try { localStorage.setItem(GEMS_ADFREE_KEY, String(next)); } catch {}
  try {
    import('./native-ads.js?v=20261124-0100').then(ads => ads.listBanner?.(false)).catch(() => {});
    window.dispatchEvent(new CustomEvent('chitplay:gems-changed', { detail: { balance: getGemsBalance(), adFreeUntil: next } }));
  } catch {}
  return next;
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function getDailyCpfFilterUsed() {
  try {
    const raw = JSON.parse(localStorage.getItem(CPF_FILTER_DAY_KEY) || '{}');
    return raw?.day === todayKey() ? Math.max(0, Number(raw.count || 0)) : 0;
  } catch { return 0; }
}

export function canUseCpfFilterToday() {
  return getDailyCpfFilterUsed() < DAILY_CPF_FILTER_LIMIT;
}

export function recordCpfFilterUse() {
  const count = getDailyCpfFilterUsed() + 1;
  try { localStorage.setItem(CPF_FILTER_DAY_KEY, JSON.stringify({ day: todayKey(), count })); } catch {}
  return count;
}

const billingPlugin = () => window.Capacitor?.Plugins?.ChitPlayBilling || null;

export async function openChitGemsStoreModal(h, { onUpdated, reasonText } = {}) {
  document.querySelector('.hub-gems-modal')?.remove();
  const curBal = getGemsBalance();
  const adFreeDays = getAdFreeDaysRemaining();
  const statusEl = h('small', { style: 'display:block; text-align:center; color:#bae6fd; margin:8px 0 4px; min-height:16px;' });
  const balEl = h('strong', { style: 'font:900 22px system-ui,sans-serif; color:#e0f2fe; display:inline-flex; align-items:center; gap:7px;' }, [
    h('span', { html: chitGemSvg(24), style: 'display:inline-flex;' }),
    `${curBal.toLocaleString()} Gems`,
  ]);

  const packCards = new Map();
  const grid = h('div', { style: 'display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; margin:12px 0;' },
    GEMS_PACKS.map(pk => {
      const priceEl = h('span', { style: 'display:inline-block; margin-top:6px; padding:5px 12px; border-radius:999px; background:linear-gradient(135deg,#38bdf8,#2563eb); color:#fff; font:800 13px system-ui,sans-serif;' }, [pk.defaultPrice]);
      const card = h('button', {
        type: 'button',
        style: 'position:relative; display:flex; flex-direction:column; align-items:center; text-align:center; padding:14px 10px; border-radius:16px; border:1.5px solid rgba(56,189,248,.42); background:rgba(15,23,42,.88); color:#fff; cursor:pointer;',
        onclick: async () => {
          const bp = billingPlugin();
          if (!bp) {
            statusEl.textContent = '📱 Available in the official ChitPlay Android App (Google Play).';
            return;
          }
          card.disabled = true;
          statusEl.textContent = `Opening Google Play for ${pk.gems} Gems...`;
          try {
            const res = await bp.purchaseProduct({ productId: pk.id });
            if (res?.purchased) {
              const nextBal = addGems(pk.gems);
              activate30DayAdFree();
              balEl.replaceChildren(h('span', { html: chitGemSvg(24), style: 'display:inline-flex;' }), `${nextBal.toLocaleString()} Gems`);
              statusEl.style.color = '#86efac';
              statusEl.textContent = `✓ Added +${pk.gems} Gems & 30 Days Ad-Free Games activated!`;
              onUpdated?.({ balance: nextBal, adFreeDays: getAdFreeDaysRemaining() });
            } else if (res?.canceled) {
              statusEl.textContent = 'Purchase canceled.';
            } else if (res?.pending) {
              statusEl.textContent = 'Payment pending confirmation from Google Play.';
            }
          } catch (e) {
            statusEl.style.color = '#fda4af';
            statusEl.textContent = e?.message || 'Google Play Billing unavailable right now. Try again shortly.';
          } finally {
            card.disabled = false;
          }
        },
      }, [
        pk.badge ? h('span', { style: 'position:absolute; top:-8px; right:10px; padding:2px 8px; border-radius:999px; background:#fde047; color:#1c1002; font:900 10px system-ui,sans-serif;' }, [pk.badge]) : null,
        h('span', { html: chitGemSvg(34), style: 'display:inline-flex; margin-bottom:4px;' }),
        h('strong', { style: 'font:900 16px system-ui,sans-serif; color:#fff;' }, [`${pk.gems} Gems`]),
        h('small', { style: 'font:700 11px system-ui,sans-serif; color:#94a3b8;' }, [pk.label]),
        priceEl,
      ].filter(Boolean));
      packCards.set(pk.id, priceEl);
      return card;
    })
  );

  const modal = h('div', {
    class: 'hub-sheet hub-gems-modal',
    role: 'dialog',
    'aria-modal': 'true',
    style: 'z-index:225;',
    onclick: (e) => { if (e.target === modal) modal.remove(); },
  }, [
    h('div', { class: 'hub-sheet__box', style: 'max-width:420px; border:1.5px solid rgba(56,189,248,.45); background:linear-gradient(180deg,#0f172a,#090d1a);' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', {}, [
          h('strong', { class: 'hub-league__title', style: 'color:#e0f2fe;' }, ['ChitGems Store']),
          h('div', { style: 'margin-top:4px;' }, [balEl]),
        ]),
        h('button', { type: 'button', class: 'hub-x', 'aria-label': 'Close', onclick: () => modal.remove() }, ['✕']),
      ]),
      reasonText ? h('div', { style: 'margin:8px 0; padding:8px 10px; border-radius:10px; background:rgba(251,191,36,.12); border:1px solid rgba(251,191,36,.4); color:#fde68a; font:700 12px/1.35 system-ui,sans-serif;' }, [reasonText]) : null,
      h('div', { style: 'margin:8px 0; padding:10px 12px; border-radius:12px; background:rgba(56,189,248,.10); border:1px solid rgba(56,189,248,.28); font:700 12px/1.45 system-ui,sans-serif; color:#e2e8f0;' }, [
        adFreeDays > 0
          ? `🛡️ Ad-Free Games Active: ${adFreeDays} days left (no forced ads while opening or playing games!)`
          : '🎁 Bonus on ANY Pack: 30 Days Ad-Free Games (zero forced ads when opening/playing games!)',
        h('div', { style: 'margin-top:5px; color:#93c5fd;' }, [
          '• Unlimited Smart Filters (Country: 2 · Gender: 4 · Combo: 5)\n• Instant Chat Unlock (skip ads)\n• Exclusive VIP Gifts saved to Receiver Profile'.replace(/\n/g, ' · '),
        ]),
      ]),
      grid,
      statusEl,
    ].filter(Boolean)),
  ]);

  document.body.appendChild(modal);

  // Query live localized Google Play prices if running inside Android APK
  try {
    const bp = billingPlugin();
    if (bp) {
      bp.getProducts({ productIds: GEMS_PACKS.map(p => p.id) }).then(res => {
        for (const p of (res?.products || [])) {
          const el = packCards.get(p.productId);
          if (el && p.price) el.textContent = p.price;
        }
      }).catch(() => {});
    }
  } catch {}
}
