/**
 * ChitGems Premium Currency, 30-Day Game Ad-Free Pass & Google Play Billing Bridge.
 * - Any ChitGems pack purchase grants 30 days of Ad-Free game entry/play (forced banners/interstitials off).
 * - Rewarded ads (e.g. collecting CPF) remain available whenever the player chooses to watch one.
 */

export const GEMS_PACKS = [
  { id: 'gems_100', gems: 100, adFreeDays: 30, defaultPrice: '₹99', label: 'Starter · 30d Ad-Free', badge: '', bonusNote: '~25 Gender Matches' },
  { id: 'gems_300', gems: 300, adFreeDays: 30, defaultPrice: '₹249', label: '+20% Bonus · 30d Ad-Free', badge: 'Most Popular', bonusNote: 'Priority Match · ~75 Matches' },
  { id: 'gems_700', gems: 700, adFreeDays: 60, defaultPrice: '₹499', label: '+40% Bonus · 60d Ad-Free', badge: 'Best Value', bonusNote: 'VIP Priority · ~175 Matches' },
  { id: 'gems_1600', gems: 1600, adFreeDays: 90, defaultPrice: '₹999', label: '+60% Bonus · 90d Ad-Free', badge: 'VIP King', bonusNote: 'Top Priority · ~400 Matches' },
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
      <linearGradient id="${uid}b" x1="10" y1="8" x2="54" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#a5f3fc"/><stop offset="40%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#312e81"/>
      </linearGradient>
      <linearGradient id="${uid}c" x1="16" y1="11" x2="48" y2="26" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#f0f9ff"/><stop offset="55%" stop-color="#67e8f9"/><stop offset="100%" stop-color="#0284c7"/>
      </linearGradient>
    </defs>
    <polygon points="16,11 48,11 59,25 32,58 5,25" fill="url(#${uid}b)" stroke="#bae6fd" stroke-width="2.5" stroke-linejoin="round"/>
    <polygon points="16,11 48,11 42,25 22,25" fill="url(#${uid}c)"/>
    <polygon points="16,11 22,25 5,25" fill="#bae6fd" opacity=".9"/>
    <polygon points="48,11 59,25 42,25" fill="#0369a1" opacity=".82"/>
    <polygon points="5,25 22,25 32,58" fill="#0284c7" opacity=".55"/>
    <polygon points="22,25 42,25 32,58" fill="#38bdf8" opacity=".32"/>
    <polygon points="42,25 59,25 32,58" fill="#1e1b4b" opacity=".72"/>
    <path d="M52 5l1.6 3.8L57.5 10.5l-3.9 1.6L52 16l-1.6-3.9-3.9-1.6 3.9-1.7z" fill="#fef08a"/>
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

export function activateAdFreeDays(days = 30) {
  const now = Date.now();
  const base = Math.max(now, getGemsAdFreeUntil());
  const next = base + Math.max(1, Number(days || 30)) * 24 * 60 * 60 * 1000;
  try { localStorage.setItem(GEMS_ADFREE_KEY, String(next)); } catch {}
  try {
    import('./native-ads.js?v=20261226-1900').then(ads => ads.listBanner?.(false)).catch(() => {});
    window.dispatchEvent(new CustomEvent('chitplay:gems-changed', { detail: { balance: getGemsBalance(), adFreeUntil: next } }));
  } catch {}
  return next;
}
export const activate30DayAdFree = () => activateAdFreeDays(30);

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
              const days = pk.adFreeDays || 30;
              activateAdFreeDays(days);
              balEl.replaceChildren(h('span', { html: chitGemSvg(24), style: 'display:inline-flex;' }), `${nextBal.toLocaleString()} Gems`);
              statusEl.style.color = '#86efac';
              statusEl.textContent = `✓ Added +${pk.gems} Gems & ${days} Days Ad-Free Games activated!`;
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
        pk.badge ? h('span', { style: 'position:absolute; top:-8px; right:10px; padding:2px 8px; border-radius:999px; background:linear-gradient(135deg,#fde047,#f59e0b); color:#1c1002; font:900 10px system-ui,sans-serif; box-shadow:0 2px 8px rgba(245,158,11,.45);' }, [pk.badge]) : null,
        h('span', { html: chitGemSvg(34), style: 'display:inline-flex; margin-bottom:4px;' }),
        h('strong', { style: 'font:900 16px system-ui,sans-serif; color:#fff;' }, [`${pk.gems.toLocaleString()} Gems`]),
        h('small', { style: 'font:700 10.5px system-ui,sans-serif; color:#7dd3fc; margin-top:2px;' }, [pk.label]),
        pk.bonusNote ? h('small', { style: 'font:600 10px system-ui,sans-serif; color:#94a3b8; margin-top:1px;' }, [pk.bonusNote]) : null,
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
      h('div', { style: 'margin:8px 0; padding:10px 12px; border-radius:12px; background:linear-gradient(135deg,rgba(14,165,233,.16),rgba(124,58,237,.14)); border:1px solid rgba(56,189,248,.38); font:700 12px/1.45 system-ui,sans-serif; color:#e2e8f0;' }, [
        adFreeDays > 0
          ? `🛡️ VIP Ad-Free Active: ${adFreeDays} days left (zero forced ads in games!)`
          : '⚡ VIP Unlock: Gender Filter (Girls/Boys) + Priority Match + 30–90d Ad-Free Games!',
        h('div', { style: 'margin-top:5px; color:#bae6fd; font-weight:600;' }, [
          '• ♀️/♂️ Gender Filter (4 Gems) & Country+Gender (5 Gems) · Priority Matching! · Instant Chat Unlock (1 Gem) · VIP Profile Gifts (saved permanently)',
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
