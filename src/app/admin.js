/**
 * admin.js — Main Admin (finedge360services@gmail.com) & Sub-Admin Executive Command Center.
 * Modules: Overview, Players Directory & Full Moderation, Reports, Bans (24h/7d/Perm),
 * CPF Bonus Gifting, Influencers, Promo Codes, Remote Controls & Broadcast, Sub-Admins & Audit Log.
 */
import { account } from './account.js?v=20261124-0040';
import { profile } from '../persistence/profile-store.js?v=20261124-0040';
import { ALL_GAMES } from '../arcade/catalog.js?v=20261124-0040';
import { telemetrySummary } from './telemetry.js?v=20261130-0001';

export const MAIN_ADMIN_EMAIL = 'finedge360services@gmail.com';

const REPORT_CATEGORIES = [
  ['abuse', '😡 Abuse / Harassment'],
  ['sexual', '🔞 Inappropriate / Sexual'],
  ['scam', '⚠️ Spam / Scam'],
  ['cheating', '🎮 Cheating / Hacking'],
  ['other', '📝 Other Reason'],
];

const ALL_ADMIN_PERMS = [
  'lookup', 'players_mod', 'reports', 'bans', 'cpf_gift', 'influencers', 'notices', 'broadcast'
];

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

export async function getAdminAccess(emailOverride = null) {
  const a = account();
  let email = String(emailOverride || a?.email || '').trim().toLowerCase();
  if (!email) {
    try {
      const fb = await import('./firebase.js?v=20261124-0040');
      const u = fb.currentUser?.() || await fb.ready?.().catch(() => null);
      email = String(u?.email || u?.providerData?.[0]?.email || '').trim().toLowerCase();
    } catch {}
  }
  if (!email) return { isAdmin: false, isMain: false, role: null, perms: [], email: '' };
  if (email === MAIN_ADMIN_EMAIL) {
    try { localStorage.setItem('chitplay.isAdmin', '1'); } catch {}
    return { isAdmin: true, isMain: true, role: 'Main Admin', perms: ALL_ADMIN_PERMS.slice(), email };
  }
  try {
    const fb = await import('./firebase.js?v=20261124-0040');
    const cfg = await fb.adminGetConfig?.().catch(() => null);
    const subs = Array.isArray(cfg?.subAdmins) ? cfg.subAdmins : [];
    const hit = subs.find(s => String(s.email || '').trim().toLowerCase() === email);
    if (hit) {
      try { localStorage.setItem('chitplay.isAdmin', '1'); } catch {}
      const perms = Array.isArray(hit.perms) && hit.perms.length ? hit.perms : ['reports', 'bans'];
      return { isAdmin: true, isMain: false, role: hit.role || 'Sub-Admin', perms, email };
    }
  } catch {}
  try { localStorage.removeItem('chitplay.isAdmin'); } catch {}
  return { isAdmin: false, isMain: false, role: null, perms: [], email };
}

function renderBanOverlay(ban, email, fb, supportEmail = 'fine360official@gmail.com') {
  if (!ban?.banned || document.querySelector('.hub-ban-screen')) return;
  const isTemp = !!(ban.expiresAt && Number(ban.expiresAt) > Date.now());
  const banHeading = ban.banType === '24h'
    ? 'Temporarily Banned (24 Hours)'
    : ban.banType === '7d'
      ? 'Temporarily Banned (7 Days · Last Warning)'
      : 'Account Permanently Banned';
  const remText = isTemp ? (() => {
    const ms = Math.max(0, Number(ban.expiresAt) - Date.now());
    const d = Math.floor(ms / 86400000);
    const hrs = Math.floor((ms % 86400000) / 3600000);
    const mins = Math.floor((ms % 3600000) / 60000);
    return d > 0 ? `⏳ Unbans in ${d}d ${hrs}h` : `⏳ Unbans in ${hrs}h ${mins}m`;
  })() : '🔒 Permanent Ban (Only Admin can unban)';

  const appealMail = supportEmail || 'fine360official@gmail.com';
  const screen = h('div', {
    class: 'hub-sheet hub-ban-screen',
    role: 'alertdialog',
    'aria-modal': 'true',
    style: 'z-index:9999; background:rgba(10,6,20,0.98);'
  }, [
    h('div', { class: 'hub-sheet__box', style: 'text-align:center; border:2px solid #ef4444; max-width:380px;' }, [
      h('div', { style: 'font-size:48px; margin-bottom:8px;' }, ['🚫']),
      h('h2', { style: 'margin:0 0 6px; color:#fca5a5; font:900 20px system-ui;' }, [banHeading]),
      h('small', { style: 'display:block; color:#fde047; font:800 12px system-ui; margin-bottom:10px;' }, [remText]),
      h('div', { style: 'padding:10px 12px; border-radius:12px; background:rgba(239,68,68,0.14); border:1px solid rgba(239,68,68,0.4); color:#fecaca; font:700 13px system-ui; margin-bottom:12px;' }, [
        `Reason: ${ban.reason || 'Multiple community reports'}`
      ]),
      h('div', { style: 'padding:10px 12px; border-radius:12px; background:rgba(56,189,248,0.1); border:1px solid rgba(56,189,248,0.3); color:#bae6fd; font:600 12.5px/1.45 system-ui; margin-bottom:12px;' }, [
        'If you believe this was not your fault, please email us with proof at: ',
        h('a', { href: `mailto:${appealMail}`, style: 'color:#fde047; font-weight:800; text-decoration:underline;' }, [appealMail])
      ]),
      email ? h('small', { style: 'display:block; color:#94a3b8; margin-bottom:12px;' }, [`Account: ${email}`]) : null,
      h('button', {
        type: 'button',
        class: 'hub-onb__email',
        style: 'width:100%; font-weight:800; border-color:#ef4444; color:#fca5a5;',
        onclick: async () => {
          try { await fb.fullLogOut?.(); } catch {}
          try { localStorage.removeItem('chitplay.account.v1'); } catch {}
          location.reload();
        }
      }, ['Log Out']),
    ])
  ]);
  document.body.append(screen);
}

function showOfficialAdminNoticeModal(notice, uid, fb) {
  if (!notice?.text || document.querySelector('.hub-admin-notice-modal')) return;
  const seenKey = `chitplay.admin.notice.seen.${notice.id || notice.at}`;
  try { if (localStorage.getItem(seenKey) === '1') return; } catch {}

  const rewardCoins = Math.max(0, Math.trunc(Number(notice.rewardCoins) || 0));
  const m = h('div', { class: 'hub-sheet hub-admin-notice-modal', role: 'dialog', 'aria-modal': 'true', style: 'z-index:9990;' }, [
    h('div', { class: 'hub-sheet__box', style: 'text-align:center; max-width:370px; border:1.5px solid rgba(56,189,248,0.6);' }, [
      h('div', { style: 'font-size:44px; margin-bottom:6px;' }, [rewardCoins > 0 ? '🎁' : '🛡️']),
      h('h2', { style: 'margin:0 0 6px; color:#e0f2fe; font:900 19px system-ui;' }, [notice.title || 'Official ChitPlay Notice']),
      h('p', { style: 'margin:0 0 12px; color:#f1f5f9; font:600 13.5px/1.45 system-ui; padding:10px 12px; border-radius:12px; background:rgba(255,255,255,0.06);' }, [notice.text]),
      rewardCoins > 0 ? h('div', { style: 'margin-bottom:12px; padding:8px 12px; border-radius:12px; background:rgba(253,224,71,0.16); border:1px solid rgba(253,224,71,0.45); color:#fde047; font:900 15px system-ui;' }, [`+🪙 ${rewardCoins.toLocaleString()} CP Coins`]) : null,
      h('button', {
        type: 'button',
        class: 'hub-claim',
        style: 'width:100%; background:linear-gradient(135deg,#0ea5e9,#7c3aed);',
        onclick: async () => {
          try { localStorage.setItem(seenKey, '1'); } catch {}
          if (rewardCoins > 0) {
            try {
              profile.addCoins(rewardCoins, { reason: 'Admin Reward' });
              window.dispatchEvent(new CustomEvent('chitplay:coins-changed'));
            } catch {}
          }
          await fb.markMyAdminNoticeRead?.(uid).catch(() => {});
          m.remove();
        }
      }, [rewardCoins > 0 ? `🎉 Claim +${rewardCoins.toLocaleString()} CP` : '✓ Got It']),
    ])
  ]);
  document.body.append(m);
}

/** Shows full-screen ban, maintenance, update banner, or direct Admin Notice, and watches live ban updates. */
export async function checkAndShowBanScreen(uid, email, cpid = '') {
  try {
    const fb = await import('./firebase.js?v=20261124-0040');
    const [ban, cfg, access] = await Promise.all([
      fb.checkBanStatus?.(uid, email, cpid).catch(() => null),
      fb.adminGetConfig?.().catch(() => null),
      getAdminAccess(email),
    ]);

    const supportEmail = cfg?.supportEmail || 'fine360official@gmail.com';
    fb.watchBanStatus?.(uid, email, cpid, (liveBan) => {
      renderBanOverlay(liveBan, email || liveBan?.email || '', fb, supportEmail);
    });

    if (ban?.banned) {
      renderBanOverlay(ban, email || ban?.email || '', fb, supportEmail);
      return true;
    }

    if (cfg?.maintenanceMode && !access.isAdmin) {
      if (document.querySelector('.hub-maint-screen')) return true;
      document.body.append(h('div', {
        class: 'hub-sheet hub-maint-screen',
        role: 'alertdialog',
        'aria-modal': 'true',
        style: 'z-index:9998; background:rgba(10,6,20,0.97);'
      }, [
        h('div', { class: 'hub-sheet__box', style: 'text-align:center; border:2px solid #38bdf8; max-width:380px;' }, [
          h('div', { style: 'font-size:46px; margin-bottom:8px;' }, ['🛠️']),
          h('h2', { style: 'margin:0 0 8px; color:#bae6fd; font:900 21px system-ui;' }, ['Maintenance in Progress']),
          h('p', { style: 'margin:0; color:#e2e8f0; font:600 13.5px/1.45 system-ui;' }, [
            cfg.maintenanceMsg || 'ChitPlay is upgrading servers. Please check back in a few minutes!'
          ]),
        ])
      ]));
      return true;
    }

    // Check for any Official Direct Admin Notice / Reward for this player
    if (uid) {
      fb.getMyAdminNotice?.(uid).then(notice => {
        if (notice) showOfficialAdminNoticeModal(notice, uid, fb);
      }).catch(() => {});
    }

    // Optional App Update Notice pushed from Admin Controls
    if (cfg?.updateBannerMsg && cfg?.forceUpdateUrl && !access.isAdmin) {
      const dismissKey = `chitplay.update.seen.${cfg.updateBannerMsg.slice(0, 24)}`;
      if (sessionStorage.getItem(dismissKey) !== '1' && !document.querySelector('.hub-update-notice')) {
        const um = h('div', { class: 'hub-sheet hub-update-notice', role: 'dialog', 'aria-modal': 'true', style: 'z-index:9980;' }, [
          h('div', { class: 'hub-sheet__box', style: 'text-align:center; max-width:370px; border:1.5px solid #fde047;' }, [
            h('div', { style: 'font-size:44px; margin-bottom:6px;' }, ['🚀']),
            h('h2', { style: 'margin:0 0 6px; color:#fde68a; font:900 20px system-ui;' }, ['New Update Available!']),
            h('p', { style: 'margin:0 0 14px; color:#e2e8f0; font:600 13px/1.45 system-ui;' }, [cfg.updateBannerMsg]),
            h('a', { href: cfg.forceUpdateUrl, target: '_blank', class: 'hub-claim', style: 'display:grid; place-items:center; text-decoration:none; margin-bottom:8px;' }, ['⬇️ Update Now']),
            h('button', { type: 'button', class: 'cp-btn-ghost', style: 'width:100%; height:40px;', onclick: () => { try { sessionStorage.setItem(dismissKey, '1'); } catch {} um.remove(); } }, ['Later']),
          ])
        ]);
        document.body.append(um);
      }
    }
    return false;
  } catch {
    return false;
  }
}

/** Opens Report modal where player picks category + types custom reason. */
export function openTypedReportModal({ targetUid = '', targetCpid = '', targetName = 'Player', context = 'chat', sampleText = '', onSubmitted = null } = {}) {
  let selectedKey = 'abuse';
  const reasonInput = h('textarea', {
    class: 'cp-field__textarea',
    rows: '3',
    maxlength: '240',
    placeholder: 'Briefly describe what happened…',
  });
  const charCount = h('span', { class: 'cp-field__count' }, ['0/240']);
  const msgEl = h('div', { class: 'cp-form-toast cp-form-toast--err', role: 'alert', style: 'margin-top:8px;' });
  const reasonField = h('div', { class: 'cp-field', style: 'margin-top:10px;' }, [
    h('div', { class: 'cp-field__head' }, [
      h('label', { class: 'cp-field__label' }, ['📝 Details']),
      charCount,
    ]),
    reasonInput,
  ]);
  reasonInput.addEventListener('input', () => {
    const len = reasonInput.value.length;
    charCount.textContent = `${len}/240`;
    reasonField.classList.toggle('cp-field--ok', reasonInput.value.trim().length > 0);
    reasonField.classList.remove('cp-field--err');
    msgEl.classList.remove('is-show');
  });

  const chipsWrap = h('div', { style: 'display:flex; flex-wrap:wrap; gap:6px; margin-top:4px;' });
  const paintChips = () => {
    chipsWrap.replaceChildren(...REPORT_CATEGORIES.map(([k, label]) => h('button', {
      type: 'button',
      class: 'hub-prof-id-pill',
      style: selectedKey === k
        ? 'background:rgba(239,68,68,0.28); border-color:#f87171; color:#fff; cursor:pointer; box-shadow:0 0 10px rgba(239,68,68,0.3);'
        : 'background:rgba(255,255,255,0.06); border-color:rgba(255,255,255,0.16); color:#cbd5e1; cursor:pointer;',
      onclick: () => { selectedKey = k; paintChips(); }
    }, [label])));
  };
  paintChips();

  const submitBtn = h('button', {
    type: 'button',
    class: 'cp-btn-primary',
    style: 'background:linear-gradient(135deg,#ef4444,#b91c1c); color:#fff; box-shadow:0 6px 18px rgba(220,38,38,0.42);',
    onclick: async () => {
      const typed = reasonInput.value.trim();
      if (!typed) {
        reasonField.classList.add('cp-field--err');
        msgEl.textContent = 'Please enter a short reason before submitting.';
        msgEl.classList.add('is-show');
        reasonInput.focus();
        return;
      }
      const rateKey = 'chitplay.report.rate';
      let attempts = [];
      try { attempts = JSON.parse(localStorage.getItem(rateKey) || '[]'); } catch {}
      const hourAgo = Date.now() - 60 * 60 * 1000;
      attempts = attempts.filter(t => Number(t) > hourAgo);
      if (attempts.length >= 5) {
        msgEl.textContent = 'Too many reports submitted recently. Please wait an hour and try again.';
        msgEl.classList.add('is-show');
        return;
      }
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting…';
      try {
        const fb = await import('./firebase.js?v=20261124-0040');
        const res = await fb.submitDetailedReport?.({
          targetUid,
          targetCpid,
          targetName,
          reasonKey: selectedKey,
          typedReason: typed,
          context,
          sampleText,
        });
        if (targetUid) await fb.block?.(targetUid).catch(() => {});
        try { localStorage.setItem(rateKey, JSON.stringify([...attempts, Date.now()])); } catch {}
        modal.remove();
        onSubmitted?.(res);
      } catch {
        submitBtn.disabled = false;
        submitBtn.textContent = '🚩 Report & Block';
        msgEl.textContent = 'Could not send report. Check your connection.';
        msgEl.classList.add('is-show');
      }
    }
  }, ['🚩 Report & Block']);

  const modal = h('div', { class: 'hub-sheet', role: 'dialog', 'aria-modal': 'true', style: 'z-index:220;' }, [
    h('div', { class: 'hub-sheet__box', style: 'max-width:400px;' }, [
      h('div', { class: 'hub-sheet__head' }, [
        h('div', { class: 'hub-sheet__who' }, [
          h('strong', { class: 'hub-league__title' }, [`🚩 Report ${targetName}`]),
          h('small', { class: 'hub-sheet__note' }, ['Also blocks this player immediately for your safety.']),
        ]),
        h('button', { type: 'button', class: 'hub-sheet__x', onclick: () => modal.remove() }, ['✕']),
      ]),
      h('div', { class: 'cp-field', style: 'margin-top:8px;' }, [
        h('div', { class: 'cp-field__head' }, [h('label', { class: 'cp-field__label' }, ['⚠️ Select Reason'])]),
        chipsWrap,
      ]),
      reasonField,
      msgEl,
      h('div', { class: 'cp-form-actions', style: 'margin-top:12px;' }, [
        h('button', { type: 'button', class: 'cp-btn-ghost', onclick: () => modal.remove() }, ['Cancel']),
        submitBtn,
      ]),
    ])
  ]);
  document.body.append(modal);
  setTimeout(() => reasonInput.focus(), 100);
}

/** Executive In-App Admin & Sub-Admin Command Center. */
export async function openAdminDashboard() {
  const access = await getAdminAccess();
  if (!access.isAdmin) return;

  const hasPerm = (p) => access.isMain || (Array.isArray(access.perms) && access.perms.includes(p));
  const tabDefs = [
    ...(hasPerm('lookup') ? [['overview', '📊 Overview'], ['players', '👥 Players']] : []),
    ...(hasPerm('reports') ? [['reports', '🚩 Reports']] : []),
    ...(hasPerm('bans') ? [['bans', '🚫 Bans']] : []),
    ...(hasPerm('cpf_gift') ? [['cpf_gift', '🎁 CPF Bonus']] : []),
    ...(hasPerm('influencers') ? [['influencers', '🌟 Influencers']] : []),
    ...(access.isMain ? [['promos', '🎟️ Promo Codes']] : []),
    ...(hasPerm('broadcast') ? [['controls', '🎛️ Controls']] : []),
    ...(access.isMain ? [['subs', '🛡️ Sub-Admins'], ['audit', '📜 Audit Log']] : []),
  ];

  let activeTab = tabDefs[0]?.[0] || 'reports';
  let pendingInspectQuery = '';
  let onlyFlagged = false;
  let reportsQuery = '';
  let bansQuery = '';
  let reportsLimit = 10;
  let bansLimit = 10;
  let subsLimit = 10;
  let auditLimit = 10;

  const healthBar = h('div', { class: 'cp-adm-health' });
  const tabsWrap = h('div', { class: 'cp-adm-tabs' });
  const statusEl = h('small', { style: 'display:block; color:#7dd3fc; font:800 12px system-ui; margin-top:4px; min-height:16px;' });
  const body = h('div', { class: 'cp-adm-body' });

  const setStatus = (msg, color = '#7dd3fc') => {
    statusEl.style.color = color;
    statusEl.textContent = msg;
  };

  const inspectPlayerTab = (q) => {
    if (!hasPerm('lookup')) return;
    pendingInspectQuery = q;
    activeTab = 'players';
    renderTab();
  };

  const modal = h('div', {
    class: 'hub-sheet',
    role: 'dialog',
    'aria-modal': 'true',
    style: 'z-index:210;',
    onclick: (e) => { if (e.target === modal) modal.remove(); }
  }, [
    h('div', { class: 'hub-sheet__box cp-adm-box' }, [
      h('div', { class: 'hub-sheet__head', style: 'padding-right:78px; margin-bottom:4px;' }, [
        h('div', { class: 'hub-sheet__who' }, [
          h('strong', { class: 'hub-league__title', style: 'font-size:18px;' }, ['🛡️ Admin Command Center']),
          h('span', { class: 'cp-adm-role-pill' }, [`${access.isMain ? '👑' : '🛡️'} ${access.role} · ${access.email}`]),
        ]),
        h('div', { class: 'cp-adm-head-acts' }, [
          h('button', { type: 'button', class: 'cp-adm-refresh', title: 'Refresh live data', onclick: () => { setStatus('Refreshing…'); renderTab(); } }, ['🔄']),
          h('button', { type: 'button', class: 'hub-sheet__x', style: 'position:static;', onclick: () => modal.remove() }, ['✕']),
        ]),
      ]),
      healthBar,
      tabsWrap,
      statusEl,
      body,
    ])
  ]);
  document.body.append(modal);

  function renderAvatar(photo, name, size = 40) {
    if (photo) {
      return h('img', { src: photo, alt: name || 'P', class: 'cp-adm-av', style: `width:${size}px; height:${size}px;` });
    }
    return h('div', { class: 'cp-adm-av', style: `width:${size}px; height:${size}px;` }, [(name || 'P')[0].toUpperCase()]);
  }

  function makeToggleSwitch(on, accent, onClick) {
    const sw = h('button', {
      type: 'button',
      role: 'switch',
      'aria-checked': String(!!on),
      class: `hub-prof-switch${on ? ' is-on' : ''}`,
      style: `--sw:${accent}`,
      onclick: async () => {
        sw.disabled = true;
        await onClick();
        sw.disabled = false;
      }
    }, [h('span', { class: 'hub-prof-switch__knob' })]);
    return sw;
  }

  async function renderTab() {
    tabsWrap.replaceChildren(...tabDefs.map(([id, label]) => h('button', {
      type: 'button',
      class: `cp-adm-tab${activeTab === id ? ' is-on' : ''}`,
      onclick: () => { activeTab = id; renderTab(); }
    }, [label])));

    body.replaceChildren(h('p', { class: 'hub-sheet__note', style: 'text-align:center; padding:18px 0;' }, ['Loading live cloud data…']));
    const fb = await import('./firebase.js?v=20261124-0040');
    const [dash, bcast, liveGames] = await Promise.all([
      fb.adminGetDashboardData?.().catch(() => ({ reports: [], bans: [], audit: [], config: { subAdmins: [] } })),
      fb.getAdminBroadcast?.().catch(() => null),
      fb.getGameControls?.().catch(() => ({ games: {}, updatedAt: 0 })),
    ]);
    const reports = dash.reports || [];
    const bans = dash.bans || [];
    const cfg = dash.config || { subAdmins: [] };

    healthBar.replaceChildren(...[
      h('span', { class: `cp-adm-hbadge ${cfg.maintenanceMode ? 'is-err' : 'is-ok'}` }, [cfg.maintenanceMode ? '🛠️ MAINTENANCE' : '🟢 APP LIVE']),
      h('span', { class: `cp-adm-hbadge ${cfg.onlineServicesDisabled ? 'is-warn' : 'is-ok'}` }, [cfg.onlineServicesDisabled ? '☁️ Firebase Paused' : '☁️ Firebase Live']),
      h('span', { class: `cp-adm-hbadge ${cfg.chatDisabled ? 'is-warn' : 'is-ok'}` }, [cfg.chatDisabled ? '💬 Chat Muted' : '💬 Chat Live']),
      bcast?.text ? h('span', { class: 'cp-adm-hbadge is-ok' }, ['📢 Broadcast Live']) : null,
    ].filter(Boolean));

    /* ─── 1. OVERVIEW TAB ─── */
    if (activeTab === 'overview') {
      const flaggedCount = reports.filter(r => (r.sameTypeCount || 1) >= 10).length;
      const promosCount = Array.isArray(cfg.promoCodes) ? cfg.promoCodes.length : 0;

      const myProfBox = h('div', { class: 'cp-adm-card', style: 'border-color:rgba(56,189,248,0.35); background:rgba(14,165,233,0.08);' }, [
        h('small', { class: 'hub-sheet__note' }, ['Loading your Admin profile…']),
      ]);
      const myUid = fb.currentUser?.()?.uid || '';
      fb.adminLookupPlayer?.(myUid || access.email).then(mp => {
        if (!document.body.contains(myProfBox)) return;
        if (!mp) { myProfBox.remove(); return; }
        myProfBox.replaceChildren(h('div', { style: 'display:flex; align-items:center; gap:10px;' }, [
          renderAvatar(mp.photo, mp.name, 46),
          h('div', { style: 'min-width:0; flex:1;' }, [
            h('strong', { style: 'color:#fff; display:block; font-size:13.5px;' }, [`${mp.name} (${mp.cpid || mp.uid})`]),
            h('small', { style: 'display:block; color:#bae6fd; font-size:11px;' }, [`${access.role} · ${mp.email || access.email}`]),
            h('small', { style: 'display:block; color:#fde047; font-size:11px; font-weight:800; margin-top:2px;' }, [`💎 ${mp.cpfBalance} CPF · 🪙 ${mp.coins.toLocaleString()} CP · 🌟 Inf: ${mp.cpfInfluence || 0}`]),
          ]),
        ]));
      }).catch(() => {});

      const kpiGrid = h('div', { class: 'cp-adm-kpis' }, [
        h('div', { class: 'cp-adm-kpi', style: 'border-color:rgba(251,191,36,0.35);' }, [h('strong', { style: 'color:#fde047;' }, [String(reports.length)]), h('small', {}, ['🚩 Pending Reports'])]),
        h('div', { class: 'cp-adm-kpi', style: 'border-color:rgba(248,113,113,0.4);' }, [h('strong', { style: 'color:#f87171;' }, [String(flaggedCount)]), h('small', {}, ['🔥 10+ Flagged'])]),
        h('div', { class: 'cp-adm-kpi', style: 'border-color:rgba(239,68,68,0.35);' }, [h('strong', { style: 'color:#fca5a5;' }, [String(bans.length)]), h('small', {}, ['🚫 Active Bans'])]),
        h('div', { class: 'cp-adm-kpi', style: 'border-color:rgba(56,189,248,0.35);' }, [h('strong', { style: 'color:#7dd3fc;' }, [`${(cfg.subAdmins || []).length} / ${promosCount}`]), h('small', {}, ['🛡️ Team / 🎟️ Promos'])]),
      ]);

      const quickActions = h('div', { class: 'cp-adm-card' }, [
        h('div', { class: 'cp-adm-card__title' }, ['⚡ Quick Actions']),
        h('div', { class: 'cp-adm-row' }, [
          h('button', { type: 'button', class: 'cp-adm-btn cp-adm-btn--blue', onclick: () => { activeTab = 'players'; renderTab(); } }, ['👥 Browse / Inspect Players']),
          hasPerm('reports') ? h('button', { type: 'button', class: 'cp-adm-btn cp-adm-btn--gold', onclick: () => { activeTab = 'reports'; renderTab(); } }, [`🚩 Review Reports (${reports.length})`]) : null,
          hasPerm('cpf_gift') ? h('button', { type: 'button', class: 'cp-adm-btn cp-adm-btn--pink', onclick: () => { activeTab = 'cpf_gift'; renderTab(); } }, ['🎁 Gift CPF Bonus']) : null,
          access.isMain ? h('button', { type: 'button', class: 'cp-adm-btn cp-adm-btn--green', onclick: () => { activeTab = 'promos'; renderTab(); } }, ['🎟️ Promo Codes']) : null,
          hasPerm('broadcast') ? h('button', { type: 'button', class: 'cp-adm-btn', onclick: () => { activeTab = 'controls'; renderTab(); } }, ['🎛️ Remote Controls']) : null,
        ].filter(Boolean)),
      ]);

      body.replaceChildren(myProfBox, kpiGrid, quickActions);
      return;
    }

    /* ─── 2. PLAYERS DIRECTORY & FULL MODERATION INSPECTOR ─── */
    if (activeTab === 'players') {
      const searchInp = h('input', {
        class: 'hub-onb__input',
        placeholder: 'CP ID (CP12345678), Email, or UID…',
        value: pendingInspectQuery || '',
        style: 'flex:1; height:42px; font-size:13.5px;'
      });
      const inspectorBox = h('div');

      const loadPlayerIntoInspector = async (queryStr) => {
        const q = String(queryStr || '').trim();
        if (!q) return;
        searchInp.value = q;
        inspectorBox.replaceChildren(h('p', { class: 'hub-sheet__note' }, ['Loading full player profile…']));
        const p = await fb.adminLookupPlayer?.(q).catch(() => null);
        if (!p) {
          inspectorBox.replaceChildren(h('p', { class: 'hub-sheet__note', style: 'color:#fca5a5;' }, ['Player not found. Check CP ID, Email, or UID.']));
          return;
        }

        // Economy Controls (Main Admin)
        const cpfDeltaInp = h('input', { type: 'number', class: 'hub-onb__input', placeholder: 'CPF (+/-)', style: 'width:98px; height:38px; font-size:13px;' });
        const coinsDeltaInp = h('input', { type: 'number', class: 'hub-onb__input', placeholder: 'CP Coins (+/-)', style: 'width:118px; height:38px; font-size:13px;' });

        const economyCard = access.isMain ? h('div', { class: 'cp-adm-card', style: 'padding:10px; background:rgba(250,204,21,0.06); border-color:rgba(250,204,21,0.28);' }, [
          h('div', { class: 'cp-adm-card__title', style: 'color:#fde68a; font-size:12px;' }, ['💰 Economy & Shining Badge (Main Admin)']),
          h('div', { class: 'cp-adm-row' }, [
            cpfDeltaInp,
            h('button', {
              type: 'button', class: 'cp-adm-btn cp-adm-btn--blue',
              onclick: async () => {
                const d = Number(cpfDeltaInp.value);
                if (!Number.isFinite(d) || d === 0) return;
                const nb = await fb.adminAdjustUserCpf?.(p.uid, d, access.email);
                setStatus(`✓ ${p.name} CPF -> ${nb} CPF`, '#86efac');
                loadPlayerIntoInspector(p.uid);
              }
            }, ['💎 Apply CPF']),
            coinsDeltaInp,
            h('button', {
              type: 'button', class: 'cp-adm-btn cp-adm-btn--gold',
              onclick: async () => {
                const d = Number(coinsDeltaInp.value);
                if (!Number.isFinite(d) || d === 0) return;
                const nc = await fb.adminAdjustUserCoins?.(p.uid, d, access.email);
                setStatus(`✓ ${p.name} CP Coins -> ${nc?.toLocaleString?.() || nc} CP`, '#fde047');
                loadPlayerIntoInspector(p.uid);
              }
            }, ['🪙 Apply CP']),
          ]),
          h('div', { class: 'cp-adm-row' }, [
            h('button', {
              type: 'button',
              class: `cp-adm-btn ${p.isInfluencer ? 'cp-adm-btn--red' : 'cp-adm-btn--pink'}`,
              onclick: async () => {
                const next = !p.isInfluencer;
                await fb.adminSetInfluencerBadge?.(p.uid, next, access.email);
                setStatus(next ? `🌟 Granted Shining CPF Badge to ${p.name}` : `Revoked CPF Badge from ${p.name}`, '#fbcfe8');
                loadPlayerIntoInspector(p.uid);
              }
            }, [p.isInfluencer ? '❌ Revoke Shining CPF Badge' : '🌟 Grant Shining CPF Badge']),
          ]),
        ]) : null;

        // Profile Moderation (Rename / Clear Avatar / Kick Session)
        const renameInp = h('input', { class: 'hub-onb__input', value: p.name, maxlength: '20', placeholder: 'New name…', style: 'flex:1; min-width:120px; height:38px; font-size:13px;' });
        const modCard = (access.isMain || hasPerm('players_mod')) ? h('div', { class: 'cp-adm-card', style: 'padding:10px;' }, [
          h('div', { class: 'cp-adm-card__title', style: 'font-size:12px;' }, ['🛠️ Profile & Session Moderation']),
          h('div', { class: 'cp-adm-row' }, [
            renameInp,
            h('button', {
              type: 'button', class: 'cp-adm-btn cp-adm-btn--blue',
              onclick: async () => {
                const nn = renameInp.value.trim();
                if (!nn) return;
                await fb.adminEditPlayerProfile?.(p.uid, { name: nn }, access.email);
                setStatus(`✓ Renamed player to "${nn}"`, '#86efac');
                loadPlayerIntoInspector(p.uid);
              }
            }, ['✏️ Rename']),
          ]),
          h('div', { class: 'cp-adm-row' }, [
            h('button', {
              type: 'button', class: 'cp-adm-btn cp-adm-btn--red',
              onclick: async () => {
                await fb.adminEditPlayerProfile?.(p.uid, { photo: '' }, access.email);
                setStatus(`🧹 Cleared profile photo for ${p.name}`, '#fde047');
                loadPlayerIntoInspector(p.uid);
              }
            }, ['🧹 Remove Photo']),
            h('button', {
              type: 'button', class: 'cp-adm-btn cp-adm-btn--gold',
              onclick: async () => {
                await fb.adminForceLogoutPlayer?.(p.uid, access.email);
                setStatus(`🚪 Force-kicked active session for ${p.name}`, '#fde047');
              }
            }, ['🚪 Force Kick Session']),
            h('button', {
              type: 'button', class: 'cp-adm-btn',
              onclick: async () => {
                await fb.adminResetPlayerStrikes?.(p.uid, p.cpid, access.email);
                setStatus(`🔄 Reset report strikes for ${p.name}`, '#7dd3fc');
              }
            }, ['🔄 Reset Strikes']),
          ]),
        ]) : null;

        // Ban / Unban Card
        const banDurSel = h('select', { class: 'hub-onb__input', style: 'width:auto; min-width:108px; height:38px; font-size:12.5px;' }, [
          h('option', { value: '24h' }, ['24 Hours']),
          h('option', { value: '7d' }, ['7 Days']),
          h('option', { value: 'permanent', selected: true }, ['Permanent']),
        ]);
        const banReasonInp = h('input', { class: 'hub-onb__input', placeholder: 'Ban reason…', style: 'flex:1; min-width:120px; height:38px; font-size:13px;' });
        const banCard = hasPerm('bans') ? h('div', { class: 'cp-adm-card', style: 'padding:10px; border-color:rgba(248,113,113,0.3);' }, [
          h('div', { class: 'cp-adm-card__title', style: 'color:#fecaca; font-size:12px;' }, ['🔨 Ban Control']),
          !p.ban?.banned ? h('div', { class: 'cp-adm-row' }, [banDurSel, banReasonInp]) : null,
          h('button', {
            type: 'button',
            class: `cp-adm-btn ${p.ban?.banned ? 'cp-adm-btn--green' : 'cp-adm-btn--red'}`,
            style: 'width:100%; padding:9px;',
            onclick: async () => {
              if (p.ban?.banned) {
                await fb.adminUnbanUser?.({ uid: p.uid, cpid: p.cpid, email: p.email });
                await fb.adminLogAudit?.('Unban', p.cpid || p.uid, access.email);
                setStatus(`✓ Unbanned ${p.name}`, '#86efac');
              } else {
                const bt = banDurSel.value;
                const exp = bt === '24h' ? Date.now() + 86400000 : (bt === '7d' ? Date.now() + 7 * 86400000 : null);
                const rs = banReasonInp.value.trim() || 'Banned by Admin';
                const res = await fb.adminBanUser?.({ uid: p.uid, cpid: p.cpid, email: p.email, reason: rs, banType: bt, expiresAt: exp, by: access.email });
                if (res?.ok === false) { setStatus(`🚫 ${res.error}`, '#fca5a5'); return; }
                await fb.adminLogAudit?.('Ban', `${p.cpid || p.uid} [${bt}] (${rs})`, access.email);
                setStatus(`✓ Banned ${p.name} (${bt})`, '#fca5a5');
              }
              loadPlayerIntoInspector(p.uid);
            }
          }, [p.ban?.banned ? '🔓 Unban Player Now' : '🔨 Ban Player']),
        ]) : null;

        // Direct Official Admin Notice Popup to this player
        const noticeTitleInp = h('input', { class: 'hub-onb__input', value: '🛡️ Official Admin Notice', placeholder: 'Notice title…', style: 'height:38px; font-size:13px;' });
        const noticeTextInp = h('textarea', { class: 'hub-onb__input', rows: '2', placeholder: 'Send warning, support reply, or message directly to player…', style: 'height:auto; padding:8px 10px; font-size:12.5px; resize:none;' });
        const noticeCard = (access.isMain || hasPerm('notices')) ? h('div', { class: 'cp-adm-card', style: 'padding:10px; border-color:rgba(56,189,248,0.3);' }, [
          h('div', { class: 'cp-adm-card__title', style: 'font-size:12px;' }, ['📨 Direct Admin Notice Popup']),
          noticeTitleInp,
          noticeTextInp,
          h('button', {
            type: 'button', class: 'cp-adm-btn cp-adm-btn--blue', style: 'width:100%; padding:9px;',
            onclick: async () => {
              const txt = noticeTextInp.value.trim();
              if (!txt) return;
              await fb.adminSendDirectNotice?.(p.uid, { title: noticeTitleInp.value.trim(), text: txt, by: access.email });
              noticeTextInp.value = '';
              setStatus(`📨 Official notice sent to ${p.name}!`, '#86efac');
            }
          }, ['📨 Send Direct Popup to Player']),
        ]) : null;

        inspectorBox.replaceChildren(h('div', { class: 'cp-adm-card', style: 'border-color:rgba(56,189,248,0.45); background:rgba(14,165,233,0.07);' }, [
          h('div', { style: 'display:flex; align-items:center; gap:10px;' }, [
            renderAvatar(p.photo, p.name, 48),
            h('div', { style: 'min-width:0; flex:1;' }, [
              h('strong', { style: 'color:#fff; display:block; font-size:14px;' }, [`${p.name} ${p.isInfluencer ? '💎' : ''}`]),
              h('small', { style: 'display:block; color:#bae6fd; font-size:11px;' }, [`${p.cpid || p.uid} · ${p.email || 'Guest'} · ${p.country}`]),
              h('small', { style: 'display:block; color:#fde047; font-size:11.5px; font-weight:800; margin-top:2px;' }, [
                `💎 ${p.cpfBalance} CPF · 🪙 ${p.coins.toLocaleString()} CP · Lv ${p.level} · 👥 ${p.meta.followersCount} · 🤝 ${p.meta.friendsCount}`
              ]),
            ]),
          ]),
          p.ban?.banned ? h('div', { style: 'padding:7px 10px; border-radius:10px; background:rgba(239,68,68,0.2); border:1px solid rgba(248,113,113,0.5); color:#fecaca; font:800 11.5px system-ui;' }, [`🚫 BANNED (${p.ban.banType || 'permanent'}): ${p.ban.reason}`]) : null,
          economyCard,
          modCard,
          banCard,
          noticeCard,
        ].filter(Boolean)));
      };

      const findBtn = h('button', { type: 'button', class: 'cp-adm-btn cp-adm-btn--blue', style: 'height:42px; padding:0 16px;', onclick: () => loadPlayerIntoInspector(searchInp.value) }, ['🔍 Inspect']);

      // Live Directory (10 per page)
      const dirWrap = h('div', { style: 'display:flex; flex-direction:column; gap:7px;' });
      const dirHdr = h('div', { class: 'cp-adm-card__title' }, ['🌐 Live Player Directory']);
      let dirCursor = null;
      let dirTotal = 0;
      const dirMoreBtn = h('button', { type: 'button', class: 'hub-more', style: 'display:none;', onclick: () => loadDirPage() }, ['Show 10 More Players']);

      async function loadDirPage() {
        dirMoreBtn.disabled = true;
        dirMoreBtn.textContent = 'Loading…';
        const res = await fb.adminFetchRecentPlayers?.(dirCursor, 10).catch(() => ({ items: [], cursor: null, hasMore: false }));
        const items = res?.items || [];
        dirCursor = res?.cursor || null;
        dirTotal += items.length;
        dirHdr.textContent = `🌐 Live Player Directory (${dirTotal} loaded)`;
        if (!dirTotal) {
          dirWrap.replaceChildren(h('p', { class: 'hub-sheet__note', style: 'text-align:center;' }, ['No cloud players found yet.']));
        } else {
          items.forEach(u => {
            dirWrap.append(h('div', { class: 'cp-adm-player-row' }, [
              renderAvatar(u.photo, u.name, 38),
              h('div', { style: 'min-width:0; flex:1;' }, [
                h('strong', { style: 'display:block; color:#fff; font-size:12.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;' }, [`${u.name} ${u.isInfluencer ? '💎' : ''}`]),
                h('small', { style: 'display:block; color:#94a3b8; font-size:11px;' }, [`${u.cpid || u.uid} · ${u.country}`]),
              ]),
              h('button', {
                type: 'button',
                class: 'cp-adm-btn cp-adm-btn--blue',
                onclick: () => {
                  loadPlayerIntoInspector(u.uid || u.cpid);
                  body.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }, ['Manage']),
            ]));
          });
        }
        dirMoreBtn.style.display = res?.hasMore ? 'block' : 'none';
        dirMoreBtn.disabled = false;
        dirMoreBtn.textContent = 'Show 10 More Players';
      }

      body.replaceChildren(
        h('div', { class: 'cp-adm-card' }, [
          h('div', { class: 'cp-adm-card__title' }, ['🔍 Player Lookup & Full Control']),
          h('div', { style: 'display:flex; gap:6px;' }, [searchInp, findBtn]),
          inspectorBox,
        ]),
        h('div', { class: 'cp-adm-card' }, [dirHdr, dirWrap, dirMoreBtn]),
      );
      loadDirPage();
      if (pendingInspectQuery) {
        const q = pendingInspectQuery;
        pendingInspectQuery = '';
        loadPlayerIntoInspector(q);
      }
      return;
    }

    /* ─── 3. REPORTS TAB ─── */
    if (activeTab === 'reports') {
      const repSearch = h('input', { class: 'hub-onb__input', placeholder: 'Filter reports by player, CP ID, reason…', value: reportsQuery, style: 'height:38px; font-size:13px;' });
      repSearch.addEventListener('input', () => { reportsQuery = repSearch.value; reportsLimit = 10; paintReportsList(); });
      const listWrap = h('div', { style: 'display:flex; flex-direction:column; gap:8px;' });

      const filterRow = h('div', { class: 'cp-adm-row' }, [
        h('button', { type: 'button', class: `cp-adm-btn ${!onlyFlagged ? 'cp-adm-btn--blue' : ''}`, onclick: () => { onlyFlagged = false; reportsLimit = 10; renderTab(); } }, [`All (${reports.length})`]),
        h('button', { type: 'button', class: `cp-adm-btn ${onlyFlagged ? 'cp-adm-btn--red' : ''}`, onclick: () => { onlyFlagged = true; reportsLimit = 10; renderTab(); } }, ['🔥 10+ Flagged']),
        ...(access.isMain && reports.length ? [
          h('button', {
            type: 'button',
            class: 'cp-adm-btn cp-adm-btn--red',
            style: 'margin-left:auto;',
            onclick: async () => {
              await fb.adminClearAllReports?.(access.email);
              setStatus('✓ Cleared all pending reports', '#86efac');
              renderTab();
            }
          }, ['🧹 Clear All'])
        ] : []),
      ]);

      const paintReportsList = () => {
        const q = reportsQuery.trim().toLowerCase();
        const list = reports.slice().reverse().filter(r => {
          if (onlyFlagged && (r.sameTypeCount || 1) < 10) return false;
          if (!q) return true;
          return `${r.targetName || ''} ${r.targetCpid || ''} ${r.reasonKey || ''} ${r.typedReason || ''}`.toLowerCase().includes(q);
        });
        const cards = list.length ? list.slice(0, reportsLimit).map(r => h('div', { class: 'cp-adm-card', style: 'padding:10px; gap:6px;' }, [
          h('div', { style: 'display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;' }, [
            h('strong', { style: 'color:#fff; font-size:13px;' }, [`${r.targetName || 'Player'} (${r.targetCpid || r.targetUid || '—'})`]),
            h('div', { style: 'display:flex; gap:4px; flex-wrap:wrap;' }, [
              hasPerm('lookup') && (r.targetCpid || r.targetUid) ? h('button', {
                type: 'button', class: 'cp-adm-btn cp-adm-btn--blue', style: 'padding:4px 8px; font-size:11px;',
                onclick: () => inspectPlayerTab(r.targetCpid || r.targetUid)
              }, ['🔍']) : null,
              h('button', {
                type: 'button', class: 'cp-adm-btn cp-adm-btn--gold', style: 'padding:4px 8px; font-size:11px;',
                onclick: async () => {
                  const res = await fb.adminBanUser?.({ uid: r.targetUid || '', cpid: r.targetCpid || '', email: r.targetEmail || '', reason: `${r.reasonKey}: ${r.typedReason || 'Reported'}`, banType: '24h', expiresAt: Date.now() + 86400000, by: access.email });
                  if (res?.ok === false) { setStatus(`🚫 ${res.error}`, '#fca5a5'); return; }
                  await fb.adminLogAudit?.('24h Ban from Report', `${r.targetCpid || r.targetUid}`, access.email);
                  setStatus(`✓ 24h Banned ${r.targetName || r.targetCpid}`, '#fde047');
                  renderTab();
                }
              }, ['⏳ 24h']),
              h('button', {
                type: 'button', class: 'cp-adm-btn cp-adm-btn--red', style: 'padding:4px 8px; font-size:11px;',
                onclick: async () => {
                  const res = await fb.adminBanUser?.({ uid: r.targetUid || '', cpid: r.targetCpid || '', email: r.targetEmail || '', reason: `${r.reasonKey}: ${r.typedReason || 'Reported'}`, banType: 'permanent', expiresAt: null, by: access.email });
                  if (res?.ok === false) { setStatus(`🚫 ${res.error}`, '#fca5a5'); return; }
                  await fb.adminLogAudit?.('Perm Ban from Report', `${r.targetCpid || r.targetUid}`, access.email);
                  setStatus(`✓ Permanently Banned ${r.targetName || r.targetCpid}`, '#fca5a5');
                  renderTab();
                }
              }, ['🔨 Perm']),
              h('button', {
                type: 'button', class: 'cp-adm-btn', style: 'padding:4px 8px; font-size:11px;',
                onclick: async () => {
                  await fb.adminDismissReport?.(r.at, r.targetUid || r.targetCpid || r.targetName);
                  setStatus('✓ Report dismissed', '#86efac');
                  renderTab();
                }
              }, ['✕']),
            ].filter(Boolean)),
          ]),
          h('small', { style: 'color:#fbbf24; font-weight:700;' }, [
            `Type: ${r.reasonKey || 'other'} · 7d Count: ${r.sameTypeCount || 1}/10 ${r.triggeredBanType ? `🔥 AUTO-${String(r.triggeredBanType).toUpperCase()}` : ''}`
          ]),
          h('p', { style: 'margin:0; color:#e2e8f0; font-size:12.5px;' }, [`"${r.typedReason || r.sampleText || '—'}"`]),
          h('small', { style: 'color:#94a3b8; font-size:11px;' }, [`By: ${r.byCpid || r.byUid || 'User'} · ${r.at ? new Date(r.at).toLocaleString() : ''}`]),
        ])) : [h('p', { class: 'hub-sheet__note', style: 'text-align:center;' }, ['No reports in this view.'])];

        if (list.length > reportsLimit) {
          cards.push(h('button', { type: 'button', class: 'hub-more', onclick: () => { reportsLimit += 10; paintReportsList(); } }, [`Show 10 more (${list.length - reportsLimit} left)`]));
        }
        listWrap.replaceChildren(...cards);
      };
      paintReportsList();
      body.replaceChildren(filterRow, repSearch, listWrap);
      return;
    }

    /* ─── 4. BANS TAB ─── */
    if (activeTab === 'bans') {
      const uidInp = h('input', { class: 'hub-onb__input', placeholder: 'Gmail, CPID (CP12345678), or UID…', style: 'height:40px; font-size:13px;' });
      const durSel = h('select', { class: 'hub-onb__input', style: 'width:120px; height:40px; font-size:12.5px;' }, [
        h('option', { value: '24h' }, ['⏳ 24 Hours']),
        h('option', { value: '7d' }, ['⚠️ 7 Days']),
        h('option', { value: 'permanent', selected: true }, ['🔴 Permanent']),
      ]);
      const reasonInp = h('input', { class: 'hub-onb__input', placeholder: 'Ban reason…', style: 'flex:1; height:40px; font-size:13px;' });
      const manualBanBtn = h('button', {
        type: 'button', class: 'cp-adm-btn cp-adm-btn--red', style: 'width:100%; padding:10px;',
        onclick: async () => {
          const v = uidInp.value.trim();
          const rs = reasonInp.value.trim() || 'Violated ChitPlay rules';
          if (!v) return;
          const bt = durSel.value;
          const exp = bt === '24h' ? Date.now() + 86400000 : (bt === '7d' ? Date.now() + 7 * 86400000 : null);
          const isEmail = v.includes('@');
          const isCpid = /^CP\d{8}$/i.test(v);
          let targetUid = (!isEmail && !isCpid) ? v : '';
          if (isCpid) {
            const found = await fb.findByCpid?.(v.toUpperCase()).catch(() => null);
            if (found?.uid) targetUid = found.uid;
          }
          const res = await fb.adminBanUser?.({ uid: targetUid, cpid: isCpid ? v.toUpperCase() : '', email: isEmail ? v : '', reason: rs, banType: bt, expiresAt: exp, by: access.email });
          if (res?.ok === false) { setStatus(`🚫 ${res.error}`, '#fca5a5'); return; }
          await fb.adminLogAudit?.('Manual Ban', `${v} [${bt}]: ${rs}`, access.email);
          setStatus(`✓ Banned ${v} (${bt})`, '#fca5a5');
          renderTab();
        }
      }, ['🔨 Ban Account / Gmail']);

      const banSearch = h('input', { class: 'hub-onb__input', placeholder: 'Search banned users…', value: bansQuery, style: 'height:38px; font-size:13px;' });
      const bansWrap = h('div', { style: 'display:flex; flex-direction:column; gap:8px;' });
      banSearch.addEventListener('input', () => { bansQuery = banSearch.value; bansLimit = 10; paintBansList(); });

      const banBadge = (b) => b.banType === '24h' ? '⏳ 24h Ban' : b.banType === '7d' ? '⚠️ 7 Days Ban' : '🔴 Permanent Ban';
      const paintBansList = () => {
        const q = bansQuery.trim().toLowerCase();
        const filtered = bans.filter(b => !q || `${b.email || ''} ${b.cpid || ''} ${b.uid || ''} ${b.reason || ''}`.toLowerCase().includes(q));
        const nodes = filtered.length ? filtered.slice(0, bansLimit).map(b => h('div', { class: 'cp-adm-card', style: 'padding:10px; background:rgba(239,68,68,0.1); border-color:rgba(239,68,68,0.32); flex-direction:row; align-items:center; justify-content:space-between;' }, [
          h('div', { style: 'min-width:0; flex:1;' }, [
            h('strong', { style: 'display:block; color:#fecaca; font-size:12.5px; word-break:break-all;' }, [b.email || b.cpid || b.uid]),
            h('small', { style: 'display:inline-block; margin:2px 0; padding:2px 6px; border-radius:6px; background:rgba(0,0,0,0.35); color:#fde047; font-weight:800; font-size:10.5px;' }, [
              `${banBadge(b)}${b.expiresAt ? ' · until ' + new Date(b.expiresAt).toLocaleDateString() : ''}`
            ]),
            h('small', { style: 'display:block; color:#e2e8f0;' }, [b.reason || 'Banned']),
            b.by ? h('small', { style: 'color:#94a3b8; font-size:10.5px;' }, [`By: ${b.by}`]) : null,
          ]),
          h('button', {
            type: 'button', class: 'cp-adm-btn cp-adm-btn--green', style: 'flex:none;',
            onclick: async () => {
              await fb.adminUnbanUser?.(b);
              await fb.adminLogAudit?.('Unban', b.email || b.cpid || b.uid, access.email);
              setStatus(`✓ Unbanned ${b.email || b.cpid || b.uid}`, '#86efac');
              renderTab();
            }
          }, ['🔓 Unban']),
        ])) : [h('p', { class: 'hub-sheet__note', style: 'text-align:center;' }, ['No banned accounts.'])];
        if (filtered.length > bansLimit) {
          nodes.push(h('button', { type: 'button', class: 'hub-more', onclick: () => { bansLimit += 10; paintBansList(); } }, [`Show 10 more (${filtered.length - bansLimit} left)`]));
        }
        bansWrap.replaceChildren(...nodes);
      };
      paintBansList();

      body.replaceChildren(
        h('div', { class: 'cp-adm-card' }, [
          h('div', { class: 'cp-adm-card__title', style: 'color:#fecaca;' }, ['🔨 Manual Account / Gmail Ban']),
          uidInp,
          h('div', { class: 'cp-adm-row' }, [durSel, reasonInp]),
          manualBanBtn,
        ]),
        banSearch,
        bansWrap,
      );
      return;
    }

    /* ─── 5. CPF BONUS GIFTING TAB ─── */
    if (activeTab === 'cpf_gift') {
      const qInp = h('input', { class: 'hub-onb__input', placeholder: 'Enter Player CP ID (CP12345678) or UID…', style: 'flex:1; height:42px;' });
      const giftBox = h('div');
      const findBtn = h('button', {
        type: 'button', class: 'cp-adm-btn cp-adm-btn--pink', style: 'height:42px; padding:0 16px;',
        onclick: async () => {
          const q = qInp.value.trim();
          if (!q) return;
          giftBox.replaceChildren(h('p', { class: 'hub-sheet__note' }, ['Looking up player…']));
          const p = await fb.adminLookupPlayer?.(q).catch(() => null);
          if (!p) { giftBox.replaceChildren(h('p', { class: 'hub-sheet__note', style: 'color:#fca5a5;' }, ['Player not found.'])); return; }
          const monthUsed = Number(p.cpfInfluenceMonthCpf || 0);
          const monthRem = Math.max(0, 100 - monthUsed);
          const amtInp = h('input', { type: 'number', class: 'hub-onb__input', min: '2', max: '100', step: '2', placeholder: 'Even CPF (2, 4, 8, 10 … 100)', style: 'height:40px;' });
          const noteInp = h('input', { class: 'hub-onb__input', placeholder: 'Promo note (e.g. YT Short #CPF #CHITPLAY)', style: 'height:40px;' });
          const presets = h('div', { class: 'cp-adm-row' },
            [10, 12, 16, 20, 30, 50, 100].map(v => h('button', {
              type: 'button', class: 'cp-adm-btn',
              style: v > monthRem ? 'opacity:0.35; cursor:not-allowed;' : 'border-color:#f472b6; color:#fbcfe8;',
              disabled: v > monthRem,
              onclick: () => { amtInp.value = String(v); }
            }, [`+${v}`]))
          );
          const sendBtn = h('button', {
            type: 'button', class: 'hub-claim', style: 'margin-top:4px; background:linear-gradient(135deg,#ec4899,#8b5cf6);',
            disabled: monthRem < 2,
            onclick: async () => {
              const val = Number(amtInp.value);
              if (!Number.isInteger(val) || val < 2 || val > 100 || val % 2 !== 0) {
                setStatus('⚠️ Only even numbers (2 to 100) allowed!', '#fde047'); return;
              }
              if (val > monthRem) { setStatus(`🚫 Remaining monthly cap: ${monthRem} CPF`, '#fca5a5'); return; }
              sendBtn.disabled = true;
              const res = await fb.adminGiftCpfBonus?.(p.uid, val, access.email, noteInp.value.trim());
              if (!res?.ok) { setStatus(`🚫 ${res?.error || 'Gift failed'}`, '#fca5a5'); sendBtn.disabled = false; return; }
              setStatus(res.isInfluencer ? `✓ Gifted +${val} CPF · 💎 Shining CPF Badge UNLOCKED!` : `✓ Gifted +${val} CPF to ${p.name} (${res.totalInfluenceCpf}/100)`, '#86efac');
              findBtn.click();
            }
          }, [monthRem < 2 ? '🚫 Monthly 100 CPF Cap Reached' : '🎁 Send CPF Bonus Gift']);

          giftBox.replaceChildren(h('div', { class: 'cp-adm-card', style: 'border-color:rgba(244,114,182,0.4);' }, [
            h('strong', { style: 'color:#fff;' }, [`${p.name} (${p.cpid || p.uid})`]),
            h('small', { style: 'color:#bae6fd;' }, [`Balance: 💎 ${p.cpfBalance} CPF · Total Influence: 🌟 ${p.cpfInfluence || 0}/100`]),
            h('small', { style: 'color:#fde047; font-weight:800;' }, [`This Month: ${monthUsed}/100 CPF (Rem: ${monthRem})`]),
            presets, amtInp, noteInp, sendBtn,
          ]));
        }
      }, ['Find']);

      body.replaceChildren(h('div', { class: 'cp-adm-card' }, [
        h('div', { class: 'cp-adm-card__title', style: 'color:#fbcfe8;' }, ['🎁 Influencer CPF Bonus Gifting']),
        h('small', { style: 'color:#cbd5e1; line-height:1.4;' }, ['Send even CPF (2–100). Max 100 CPF/month per player. Reaching 100 total Influence CPF unlocks the Shining CPF Badge!']),
        h('div', { style: 'display:flex; gap:6px;' }, [qInp, findBtn]),
        giftBox,
      ]));
      return;
    }

    /* ─── 6. INFLUENCERS TAB ─── */
    if (activeTab === 'influencers') {
      const renderInfCard = (p) => h('div', { class: 'cp-adm-player-row', style: 'border-color:rgba(56,189,248,0.3);' }, [
        renderAvatar(p.photo, p.name, 42),
        h('div', { style: 'min-width:0; flex:1;' }, [
          h('strong', { style: 'display:block; color:#fff; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;' }, [`${p.name} 💎 (${p.cpid || p.uid})`]),
          h('small', { style: 'display:block; color:#bae6fd; font-size:11px;' }, [p.email || 'Guest']),
          h('small', { style: 'display:block; color:#fde047; font-size:11px; font-weight:800;' }, [`🌟 Inf: ${p.cpfInfluence || 0} · Month: ${p.cpfInfluenceMonthCpf || 0}/100 · Bal: ${p.cpfBalance || 0}`]),
        ]),
        hasPerm('lookup') ? h('button', { type: 'button', class: 'cp-adm-btn cp-adm-btn--blue', onclick: () => inspectPlayerTab(p.uid || p.cpid) }, ['Manage']) : null,
      ].filter(Boolean));

      const searchInp = h('input', { class: 'hub-onb__input', placeholder: 'Search CP ID or Email…', style: 'flex:1; height:40px;' });
      const searchResult = h('div');
      const searchBtn = h('button', {
        type: 'button', class: 'cp-adm-btn cp-adm-btn--blue',
        onclick: async () => {
          const q = searchInp.value.trim();
          if (!q) { searchResult.replaceChildren(); return; }
          searchResult.replaceChildren(h('p', { class: 'hub-sheet__note' }, ['Searching…']));
          const p = await fb.adminLookupPlayer?.(q).catch(() => null);
          if (!p) { searchResult.replaceChildren(h('p', { class: 'hub-sheet__note' }, ['Not found.'])); return; }
          searchResult.replaceChildren(renderInfCard(p));
        }
      }, ['Find']);

      const countHdr = h('div', { class: 'cp-adm-card__title' }, ['🌟 Verified Influencers…']);
      const listWrap = h('div', { style: 'display:flex; flex-direction:column; gap:7px;' });
      let infCursor = null;
      let loadedTotal = 0;
      const loadMoreBtn = h('button', { type: 'button', class: 'hub-more', style: 'display:none;', onclick: () => loadInfPage() }, ['Show 10 More']);

      async function loadInfPage() {
        loadMoreBtn.disabled = true;
        const res = await fb.adminFetchInfluencersPage?.(infCursor, 10).catch(() => ({ items: [], cursor: null, hasMore: false }));
        const items = res?.items || [];
        infCursor = res?.cursor || null;
        loadedTotal += items.length;
        countHdr.textContent = `🌟 Verified Influencers (${loadedTotal} loaded)`;
        if (!loadedTotal) listWrap.replaceChildren(h('p', { class: 'hub-sheet__note', style: 'text-align:center;' }, ['No verified Influencers yet.']));
        else items.forEach(it => listWrap.append(renderInfCard(it)));
        loadMoreBtn.style.display = res?.hasMore ? 'block' : 'none';
        loadMoreBtn.disabled = false;
      }

      body.replaceChildren(
        h('div', { class: 'cp-adm-card' }, [
          h('div', { class: 'cp-adm-card__title' }, ['🔍 Find Influencer']),
          h('div', { style: 'display:flex; gap:6px;' }, [searchInp, searchBtn]),
          searchResult,
        ]),
        h('div', { class: 'cp-adm-card' }, [countHdr, listWrap, loadMoreBtn]),
      );
      loadInfPage();
      return;
    }

    /* ─── 7. PROMO CODES TAB (MAIN ADMIN) ─── */
    if (activeTab === 'promos' && access.isMain) {
      const codes = Array.isArray(cfg.promoCodes) ? cfg.promoCodes : [];
      const codeInp = h('input', { class: 'hub-onb__input', placeholder: 'CODE (e.g. CHITPLAY500)', style: 'width:100%; height:40px; text-transform:uppercase; font-family:monospace;' });
      const typeSel = h('select', { class: 'hub-onb__input', style: 'flex:1; min-width:120px; height:40px; font-size:12.5px;' }, [
        h('option', { value: 'cp' }, ['🪙 CP Coins']),
        h('option', { value: 'cpf' }, ['💎 CPF']),
      ]);
      const amtInp = h('input', { type: 'number', class: 'hub-onb__input', placeholder: 'Reward Amount (e.g. 500)', style: 'flex:1; min-width:130px; height:40px;' });
      const maxInp = h('input', { type: 'number', class: 'hub-onb__input', value: '100', placeholder: 'Max Uses (e.g. 100)', style: 'flex:1; min-width:110px; height:40px;' });

      const createBtn = h('button', {
        type: 'button', class: 'cp-adm-btn cp-adm-btn--green', style: 'width:100%; padding:10px;',
        onclick: async () => {
          const code = codeInp.value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
          const amt = Math.trunc(Number(amtInp.value));
          const maxUses = Math.max(1, Math.trunc(Number(maxInp.value) || 100));
          if (!code || code.length < 3 || !Number.isFinite(amt) || amt <= 0) {
            setStatus('⚠️ Enter valid code (3+ chars) & amount > 0.', '#fde047');
            return;
          }
          const next = codes.filter(c => c.code !== code);
          next.unshift({ code, type: typeSel.value, amount: amt, maxUses, usedCount: 0, createdAt: Date.now(), by: access.email });
          await fb.adminSavePromoCodes?.(next, access.email);
          setStatus(`✓ Promo code ${code} created!`, '#86efac');
          renderTab();
        }
      }, ['➕ Create Promo Code']);

      const listNodes = codes.length ? codes.map(c => h('div', { class: 'cp-adm-player-row' }, [
        h('div', { style: 'min-width:0; flex:1;' }, [
          h('strong', { style: 'display:block; color:#fde047; font-family:monospace; font-size:14px;' }, [c.code]),
          h('small', { style: 'display:block; color:#bae6fd; font-size:11.5px;' }, [
            `${c.type === 'cpf' ? `💎 +${c.amount} CPF` : `🪙 +${Number(c.amount).toLocaleString()} CP`} · Used ${c.usedCount || 0}/${c.maxUses || '∞'}`
          ]),
        ]),
        h('button', {
          type: 'button', class: 'cp-adm-btn',
          onclick: async () => { try { await navigator.clipboard.writeText(c.code); setStatus(`📋 Copied ${c.code}`); } catch {} }
        }, ['📋']),
        h('button', {
          type: 'button', class: 'cp-adm-btn cp-adm-btn--red',
          onclick: async () => {
            const next = codes.filter(x => x.code !== c.code);
            await fb.adminSavePromoCodes?.(next, access.email);
            setStatus(`Deleted promo code ${c.code}`, '#fca5a5');
            renderTab();
          }
        }, ['🗑️']),
      ])) : [h('p', { class: 'hub-sheet__note', style: 'text-align:center;' }, ['No active promo codes yet.'])];

      body.replaceChildren(
        h('div', { class: 'cp-adm-card' }, [
          h('div', { class: 'cp-adm-card__title', style: 'color:#86efac;' }, ['🎟️ Create Live Promo / Gift Code']),
          codeInp,
          h('div', { class: 'cp-adm-row' }, [typeSel, amtInp, maxInp]),
          createBtn,
        ]),
        h('div', { class: 'cp-adm-card' }, [
          h('div', { class: 'cp-adm-card__title' }, [`Active Codes (${codes.length})`]),
          ...listNodes,
        ]),
      );
      return;
    }

    /* ─── 8. REMOTE CONTROLS & BROADCAST TAB ─── */
    if (activeTab === 'controls') {
      const toneSel = h('select', { class: 'hub-onb__input', style: 'height:38px; font-size:12.5px;' }, [
        h('option', { value: 'info', selected: (bcast?.tone || 'info') === 'info' }, ['📢 Info Banner']),
        h('option', { value: 'event', selected: bcast?.tone === 'event' }, ['🎉 Event / Giveaway']),
        h('option', { value: 'urgent', selected: bcast?.tone === 'urgent' }, ['🚨 Urgent Alert']),
      ]);
      const msgInp = h('textarea', { class: 'hub-onb__input', rows: '3', placeholder: 'Live announcement banner for all players… (Leave blank to clear)', style: 'height:auto; padding:10px; resize:none; font-size:13px;' });
      if (bcast?.text) msgInp.value = bcast.text;

      const bcastCard = h('div', { class: 'cp-adm-card' }, [
        h('div', { class: 'cp-adm-card__title' }, ['📢 Live Global Broadcast Banner']),
        toneSel,
        msgInp,
        h('div', { class: 'cp-adm-row' }, [
          h('button', {
            type: 'button', class: 'cp-adm-btn cp-adm-btn--blue', style: 'flex:1; padding:10px;',
            onclick: async () => {
              await fb.adminPublishBroadcast?.(msgInp.value.trim(), access.email, toneSel.value);
              setStatus(msgInp.value.trim() ? '✓ Live Broadcast published!' : '✓ Broadcast cleared.', '#86efac');
              renderTab();
            }
          }, ['📢 Publish Broadcast']),
          h('button', {
            type: 'button', class: 'cp-adm-btn cp-adm-btn--red', style: 'padding:10px;',
            onclick: async () => {
              msgInp.value = '';
              await fb.adminPublishBroadcast?.('', access.email, 'info');
              setStatus('✓ Broadcast cleared.', '#fde047');
              renderTab();
            }
          }, ['Clear']),
        ]),
      ]);

      if (!access.isMain) {
        body.replaceChildren(bcastCard);
        return;
      }

      const saveToggle = async (key, nextVal, label) => {
        await fb.adminSaveAppSettings?.({ [key]: nextVal }, access.email);
        setStatus(`✓ ${label}: ${nextVal ? 'ON' : 'OFF'}`, '#86efac');
        renderTab();
      };

      const maintMsgInp = h('input', { class: 'hub-onb__input', placeholder: 'Maintenance message…', value: cfg.maintenanceMsg || 'Server upgrade in progress. Back soon!', style: 'height:40px; font-size:13px;' });
      const onlineServicesCard = h('div', { class: 'cp-adm-card cp-adm-card--online' }, [
        h('div', { class: 'cp-adm-card__title' }, ['☁️ Firebase & Online Services', h('span', { class: 'cp-adm-section-tag' }, ['ADMIN ONLY'])]),
        h('small', { class: 'hub-sheet__note' }, ['Keep admin access available while temporarily pausing player cloud traffic. Offline games remain available.']),
        h('div', { class: 'cp-adm-switch-row' }, [
          h('div', {}, [
            h('strong', {}, ['Firebase Online Services']),
            h('small', {}, [!cfg.onlineServicesDisabled ? 'ON · Players can use chat, matchmaking, presence and cloud sync.' : 'OFF · Player Firebase traffic is paused; Admin can still reconnect services.']),
          ]),
          makeToggleSwitch(!cfg.onlineServicesDisabled, '#22c55e', () => {
            const nextDisabled = !cfg.onlineServicesDisabled;
            return fb.adminSaveAppSettings?.({ onlineServicesDisabled: nextDisabled }, access.email)
              .then(() => {
                setStatus(`Firebase online services ${nextDisabled ? 'DISABLED for players' : 'ENABLED'}`, nextDisabled ? '#fde047' : '#86efac');
                renderTab();
              });
          }),
        ]),
        h('div', { class: 'cp-adm-switch-row' }, [
          h('div', {}, [h('strong', {}, ['🛠️ App Maintenance Lock']), h('small', {}, ['Blocks non-admin users during upgrades'])]),
          makeToggleSwitch(!!cfg.maintenanceMode, '#ef4444', () => fb.adminSaveAppSettings?.({ maintenanceMode: !cfg.maintenanceMode, maintenanceMsg: maintMsgInp.value.trim() }, access.email).then(() => { setStatus(`Maintenance ${!cfg.maintenanceMode ? 'ENABLED' : 'DISABLED'}`); renderTab(); })),
        ]),
        maintMsgInp,
        h('div', { class: 'cp-adm-switch-row' }, [
          h('div', {}, [h('strong', {}, ['💬 Global Player Chat']), h('small', {}, ['Emergency chat mute without pausing every Firebase feature'])]),
          makeToggleSwitch(!cfg.chatDisabled, '#a855f7', () => saveToggle('chatDisabled', !cfg.chatDisabled, 'Chat Disabled')),
        ]),
      ]);
      const ops = telemetrySummary();
      const diagnosticsCard = h('div', { class: 'cp-adm-card cp-adm-card--diagnostics' }, [
        h('div', { class: 'cp-adm-card__title' }, ['📊 Firebase Cost Diagnostics', h('span', { class: 'cp-adm-section-tag' }, ['LOCAL'])]),
        h('small', { class: 'hub-sheet__note' }, ['Live local counters help spot sudden read/write growth before Cloud Billing rises. Cloud usage remains in Firebase Console.']),
        h('div', { class: 'cp-adm-kpis' }, [
          h('div', { class: 'cp-adm-kpi' }, [h('strong', {}, [String(ops.firebaseReads || 0)]), h('small', {}, ['Firestore reads/queries'])]),
          h('div', { class: 'cp-adm-kpi' }, [h('strong', {}, [String(ops.firebaseWrites || 0)]), h('small', {}, ['Writes/transactions/deletes'])]),
          h('div', { class: 'cp-adm-kpi' }, [h('strong', {}, [String(ops.firebaseErrors || 0)]), h('small', {}, ['Firebase failures'])]),
          h('div', { class: 'cp-adm-kpi' }, [h('strong', {}, [String(ops.cloudFallbacks || 0)]), h('small', {}, ['Chat cloud fallbacks'])]),
        ]),
        h('div', { class: 'cp-adm-budget-note' }, [
          h('strong', {}, ['₹5,000 monthly billing alert is active.']),
          h('small', {}, ['Alerts already notify at 50%, 90%, and 100%. If Firestore spikes, use Firebase Online Services OFF; Cloud budgets cannot automatically stop Firebase usage without separate billing automation.']),
        ]),
      ]);

      const gameDraft = { ...(liveGames?.games || {}) };
      const gameRows = ALL_GAMES.map((game) => {
        const state = gameDraft[game.slug] || { enabled: true, reason: '' };
        const label = h('div', { style: 'min-width:0;' }, [
          h('strong', { style: 'display:block; color:#fff; font-size:12.5px;' }, [`${game.icon} ${game.name}`]),
          h('small', { style: 'color:#94a3b8; font-size:10.5px;' }, [game.slug]),
        ]);
        const reason = h('input', {
          class: 'hub-onb__input',
          value: state.reason || '',
          maxlength: '180',
          placeholder: 'Unavailable message (optional)',
          style: 'height:34px; min-width:150px; font-size:11px;',
        });
        const toggle = makeToggleSwitch(state.enabled !== false, '#22c55e', async () => {
          const nextOn = state.enabled === false;
          gameDraft[game.slug] = { enabled: nextOn, reason: reason.value.trim() };
          try {
            await fb.adminSaveGameControls?.(gameDraft, access.email);
            state.enabled = nextOn;
            setStatus(`✓ ${game.name} ${nextOn ? 'added back' : 'removed from all users'}`, nextOn ? '#86efac' : '#fca5a5');
            renderTab();
          } catch (e) {
            gameDraft[game.slug] = state;
            setStatus(`Could not update ${game.name}: ${e?.message || 'permission denied'}`, '#fca5a5');
          }
        });
        reason.addEventListener('change', async () => {
          gameDraft[game.slug] = { enabled: state.enabled !== false, reason: reason.value.trim() };
          try {
            await fb.adminSaveGameControls?.(gameDraft, access.email);
            setStatus(`✓ Saved message for ${game.name}`, '#86efac');
          } catch (e) {
            setStatus(`Could not save ${game.name}: ${e?.message || 'permission denied'}`, '#fca5a5');
          }
        });
        return h('div', {
          class: 'cp-adm-switch-row',
          style: 'align-items:center; gap:9px; padding:8px 0;',
        }, [label, reason, toggle]);
      });
      const gamesCard = h('div', { class: 'cp-adm-card cp-adm-card--games' }, [
        h('div', { class: 'cp-adm-card__title' }, [`🎮 Live Game Availability · ${ALL_GAMES.length} Games`, h('span', { class: 'cp-adm-section-tag' }, ['SEPARATE'])]),
        h('small', { class: 'hub-sheet__note' }, ['Switch OFF hides a game everywhere and blocks direct links. Switch ON adds it back instantly.']),
        h('div', { style: 'max-height:420px; overflow-y:auto; overscroll-behavior:contain; padding-right:4px;' }, gameRows),
      ]);

      const updMsgInp = h('input', { class: 'hub-onb__input', placeholder: 'Update message (leave blank to hide)…', value: cfg.updateBannerMsg || '', style: 'height:38px; font-size:13px;' });
      const updUrlInp = h('input', { class: 'hub-onb__input', placeholder: 'Play Store URL (https://play.google.com/…)', value: cfg.forceUpdateUrl || '', style: 'height:38px; font-size:13px;' });
      const supMailInp = h('input', { class: 'hub-onb__input', placeholder: 'Support / Ban Appeal Email', value: cfg.supportEmail || 'fine360official@gmail.com', style: 'height:38px; font-size:13px;' });

      const appCfgCard = h('div', { class: 'cp-adm-card' }, [
        h('div', { class: 'cp-adm-card__title' }, ['🚀 App Update Prompt & Support Config']),
        updMsgInp,
        updUrlInp,
        supMailInp,
        h('div', { class: 'cp-adm-row' }, [
          h('button', {
            type: 'button', class: 'cp-adm-btn cp-adm-btn--green', style: 'flex:1; padding:9px;',
            onclick: async () => {
              await fb.adminSaveAppSettings?.({
                updateBannerMsg: updMsgInp.value.trim(),
                forceUpdateUrl: updUrlInp.value.trim(),
                supportEmail: supMailInp.value.trim() || 'fine360official@gmail.com',
              }, access.email);
              setStatus('✓ App update & support settings saved!', '#86efac');
            }
          }, ['💾 Save App Config']),
          h('button', {
            type: 'button', class: 'cp-adm-btn', style: 'padding:9px;',
            onclick: async () => {
              try {
                const snap = JSON.stringify({ exportedAt: new Date().toISOString(), counts: { reports: reports.length, bans: bans.length, subAdmins: (cfg.subAdmins || []).length }, config: cfg, recentAudit: (dash.audit || []).slice(0, 20) }, null, 2);
                await navigator.clipboard.writeText(snap);
                setStatus('📋 Copied live Admin JSON snapshot!', '#86efac');
              } catch { setStatus('Could not copy JSON.', '#fca5a5'); }
            }
          }, ['📋 Export JSON']),
        ]),
      ]);

      body.replaceChildren(bcastCard, onlineServicesCard, diagnosticsCard, gamesCard, appCfgCard);
      return;
    }

    /* ─── 9. SUB-ADMINS DELEGATION TAB (MAIN ADMIN) ─── */
    if (activeTab === 'subs' && access.isMain) {
      const subs = Array.isArray(cfg?.subAdmins) ? cfg.subAdmins : [];
      const TASK_OPTIONS = [
        ['lookup', '🔍 Player Lookup'],
        ['players_mod', '🛠️ Rename / Photo / Kick'],
        ['reports', '🚩 Reports Review'],
        ['bans', '🚫 Ban / Unban Users'],
        ['cpf_gift', '🎁 CPF Bonus Gifting'],
        ['influencers', '🌟 Influencers List'],
        ['notices', '📨 Send Direct Notices'],
        ['broadcast', '📢 Publish Broadcast'],
      ];
      const selectedPerms = new Set(['reports', 'bans', 'lookup']);
      const emailInp = h('input', { class: 'hub-onb__input', placeholder: 'Sub-Admin Gmail (e.g. mod@gmail.com)', style: 'height:40px;' });
      const roleInp = h('input', { class: 'hub-onb__input', placeholder: 'Role Title (e.g. Senior Moderator)', style: 'height:40px;' });
      const taskPicker = h('div', { class: 'cp-adm-row' });
      const paintTaskPicker = () => {
        taskPicker.replaceChildren(...TASK_OPTIONS.map(([k, lbl]) => {
          const on = selectedPerms.has(k);
          return h('button', {
            type: 'button',
            class: `cp-adm-btn ${on ? 'cp-adm-btn--blue' : ''}`,
            style: 'font-size:11px; padding:5px 9px;',
            onclick: () => {
              if (selectedPerms.has(k)) { if (selectedPerms.size > 1) selectedPerms.delete(k); }
              else selectedPerms.add(k);
              paintTaskPicker();
            }
          }, [`${on ? '✓ ' : ''}${lbl}`]);
        }));
      };
      paintTaskPicker();

      const addBtn = h('button', {
        type: 'button', class: 'cp-adm-btn cp-adm-btn--green', style: 'width:100%; padding:10px;',
        onclick: async () => {
          const em = emailInp.value.trim().toLowerCase();
          if (!em.includes('@') || em === MAIN_ADMIN_EMAIL) { setStatus('⚠️ Enter a valid non-main Gmail.', '#fde047'); return; }
          const next = subs.filter(s => String(s.email).toLowerCase() !== em);
          const role = roleInp.value.trim() || 'Sub-Admin';
          const perms = [...selectedPerms];
          next.push({ email: em, role, perms, addedAt: Date.now() });
          await fb.adminSaveSubAdmins?.(next);
          await fb.adminLogAudit?.('Add Sub-Admin', `${em} [${perms.join(', ')}]`, access.email);
          setStatus(`✓ Saved Sub-Admin: ${em}`, '#86efac');
          renderTab();
        }
      }, ['➕ Save Sub-Admin & Permissions']);

      const subNodes = subs.length ? subs.slice(0, subsLimit).map(s => h('div', { class: 'cp-adm-player-row' }, [
        h('div', { style: 'min-width:0; flex:1;' }, [
          h('strong', { style: 'display:block; color:#fff; font-size:13px;' }, [s.email]),
          h('small', { style: 'display:block; color:#7dd3fc;' }, [s.role || 'Sub-Admin']),
          h('small', { style: 'display:block; color:#fde047; font-size:10.5px; margin-top:2px;' }, [
            `Access: ${(Array.isArray(s.perms) && s.perms.length ? s.perms : ['reports', 'bans']).join(', ')}`
          ]),
        ]),
        h('button', {
          type: 'button', class: 'cp-adm-btn cp-adm-btn--red',
          onclick: async () => {
            const next = subs.filter(x => x.email !== s.email);
            await fb.adminSaveSubAdmins?.(next);
            await fb.adminLogAudit?.('Remove Sub-Admin', s.email, access.email);
            setStatus(`✓ Removed ${s.email}`, '#fde047');
            renderTab();
          }
        }, ['Remove']),
      ])) : [h('p', { class: 'hub-sheet__note', style: 'text-align:center;' }, ['No sub-admins added yet.'])];

      if (subs.length > subsLimit) {
        subNodes.push(h('button', { type: 'button', class: 'hub-more', onclick: () => { subsLimit += 10; renderTab(); } }, [`Show 10 more (${subs.length - subsLimit} left)`]));
      }
      body.replaceChildren(
        h('div', { class: 'cp-adm-card' }, [
          h('div', { class: 'cp-adm-card__title' }, ['➕ Add / Update Sub-Admin Access']),
          emailInp, roleInp,
          h('small', { style: 'color:#bae6fd; font-weight:700;' }, ['Grant Specific Permissions:']),
          taskPicker, addBtn,
        ]),
        h('div', { class: 'cp-adm-card' }, [
          h('div', { class: 'cp-adm-card__title' }, [`Active Team (${subs.length})`]),
          ...subNodes,
        ]),
      );
      return;
    }

    /* ─── 10. AUDIT LOG TAB (MAIN ADMIN) ─── */
    if (activeTab === 'audit' && access.isMain) {
      const allLogs = dash.audit || [];
      let auditFilter = 'all';
      const filterWrap = h('div', { class: 'cp-adm-row' });
      const listContainer = h('div', { style: 'display:flex; flex-direction:column; gap:7px;' });
      const paintAudit = () => {
        const filters = [['all', 'All'], ['ban', '🚫 Bans & Mod'], ['cpf', '💰 CPF / Coins'], ['settings', '⚙️ Settings / Team']];
        filterWrap.replaceChildren(...filters.map(([fid, lbl]) => h('button', {
          type: 'button',
          class: `cp-adm-btn ${auditFilter === fid ? 'cp-adm-btn--blue' : ''}`,
          onclick: () => { auditFilter = fid; auditLimit = 10; paintAudit(); }
        }, [lbl])));
        const filtered = allLogs.filter(l => {
          const a = String(l.action || '').toLowerCase();
          if (auditFilter === 'ban') return a.includes('ban') || a.includes('strike') || a.includes('report') || a.includes('moderation') || a.includes('logout') || a.includes('notice');
          if (auditFilter === 'cpf') return a.includes('cpf') || a.includes('coin') || a.includes('promo') || a.includes('badge');
          if (auditFilter === 'settings') return a.includes('setting') || a.includes('sub-admin') || a.includes('broadcast');
          return true;
        });
        const logNodes = filtered.length ? filtered.slice(0, auditLimit).map(l => h('div', { class: 'cp-adm-card', style: 'padding:9px 10px; gap:3px;' }, [
          h('div', {}, [
            h('strong', { style: 'color:#7dd3fc; font-size:12px;' }, [`${l.action}: `]),
            h('span', { style: 'color:#e2e8f0; font-size:12px;' }, [l.detail || '']),
          ]),
          h('small', { style: 'color:#94a3b8; font-size:10.5px;' }, [`By ${l.by || 'admin'} · ${l.at ? new Date(l.at).toLocaleString() : ''}`]),
        ])) : [h('p', { class: 'hub-sheet__note', style: 'text-align:center;' }, ['No matching admin actions logged.'])];
        if (filtered.length > auditLimit) {
          logNodes.push(h('button', { type: 'button', class: 'hub-more', onclick: () => { auditLimit += 10; paintAudit(); } }, [`Show 10 more (${filtered.length - auditLimit} left)`]));
        }
        listContainer.replaceChildren(...logNodes);
      };
      paintAudit();
      body.replaceChildren(filterWrap, listContainer);
    }
  }

  renderTab();
}
