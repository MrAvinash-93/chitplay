import { VIDEO_GAMES, GAMES, gameBySlug } from '../src/arcade/catalog.js';
import { logoSvg } from '../src/arcade/logo.js';

const resolveGame = (slug) => gameBySlug(slug) || (slug === 'cops-and-robbers'
  ? { slug: 'cops-and-robbers', name: 'Cops & Robbers', icon: '👑', kind: 'Party', accent: '#b45309' }
  : null);

function upgradeGuideHead() {
  const head = document.querySelector('.gamehead');
  if (!head) return;
  const img = head.querySelector('img');
  const m = window.location.pathname.match(/\/games\/([a-z0-9-]+)\//);
  const g = m ? gameBySlug(m[1]) : null;
  if (!g || !img) return;
  const box = document.createElement('span');
  box.className = 'gamehead-ico';
  box.style.setProperty('--accent', g.accent || '#f59e0b');
  box.innerHTML = logoSvg(g, 88);
  img.replaceWith(box);
}

function upgradeMoreGames() {
  const links = document.querySelectorAll('.more-games li a');
  if (!links.length) return;
  for (const a of links) {
    const img = a.querySelector('img');
    if (!img) continue;
    const href = a.getAttribute('href') || '';
    const slug = href.replace(/^\.\.\//, '').replace(/\/$/, '').split('/').pop();
    const g = gameBySlug(slug);
    if (!g) continue;
    const box = document.createElement('span');
    box.className = 'more-games-ico';
    box.style.setProperty('--accent', g.accent || '#f59e0b');
    box.innerHTML = logoSvg(g, 68);
    img.replaceWith(box);
  }
}

function upgradeCatalogCards() {
  const cards = document.querySelectorAll('.cards .card');
  if (!cards.length) return;
  for (const card of cards) {
    const link = card.querySelector('.card__link');
    const img = link?.querySelector('img');
    if (!link || !img) continue;
    const href = link.getAttribute('href') || '';
    const slug = href.replace(/^\.\//, '').replace(/\/$/, '').split('/').pop();
    const g = gameBySlug(slug);
    if (!g) continue;
    const box = document.createElement('span');
    box.className = 'card__ico';
    box.style.setProperty('--accent', g.accent || '#f59e0b');
    box.innerHTML = logoSvg(g, 96);
    img.replaceWith(box);
  }
}

function enhanceArticleGameLinks() {
  if (!window.location.pathname.includes('/articles/')) return;
  const main = document.querySelector('main.guide');
  if (!main) return;

  const extractSlug = (href) => {
    const m = (href || '').match(/\/games\/([a-z0-9-]+)\/?/);
    return m ? m[1] : null;
  };

  // 1. Enhance game links inside comparison tables with 28px SVG logo + Play button
  for (const a of main.querySelectorAll('table a[href*="/games/"]')) {
    if (a.closest('.art-game-cell')) continue;
    const slug = extractSlug(a.getAttribute('href'));
    const g = slug ? resolveGame(slug) : null;
    if (!g) continue;
    const wrap = document.createElement('span');
    wrap.className = 'art-game-cell';
    const ico = document.createElement('span');
    ico.className = 'art-game-ico';
    ico.innerHTML = logoSvg(g, 28);
    const play = document.createElement('a');
    play.className = 'art-mini-play';
    play.href = `../../play/?game=${slug}&mode=play`;
    play.textContent = '▶ Play';
    play.setAttribute('aria-label', `Play ${g.name} free`);
    a.parentNode.insertBefore(wrap, a);
    wrap.appendChild(ico);
    wrap.appendChild(a);
    wrap.appendChild(play);
  }

  // 2. Enhance game links inside .ways lists with 24px SVG logo + Play pill if missing
  for (const li of main.querySelectorAll('ul.ways li')) {
    const a = li.querySelector('a[href*="/games/"]');
    if (!a || a.querySelector('.art-game-ico') || li.querySelector('.art-game-ico')) continue;
    const slug = extractSlug(a.getAttribute('href'));
    const g = slug ? resolveGame(slug) : null;
    if (!g) continue;
    const ico = document.createElement('span');
    ico.className = 'art-game-ico';
    ico.innerHTML = logoSvg(g, 24);
    a.prepend(ico);
    if (!li.querySelector('a[href*="play/?game="]')) {
      const play = document.createElement('a');
      play.className = 'art-mini-play';
      play.href = `../../play/?game=${slug}&mode=play`;
      play.textContent = '▶ Play';
      li.appendChild(document.createTextNode(' '));
      li.appendChild(play);
    }
  }

  // 2b. Enhance .btn game CTAs with 24px official SVG game logo
  for (const btn of main.querySelectorAll('a.btn[href*="play/?game="], a.btn[href*="/games/"]')) {
    if (btn.closest('.art-play-hero') || btn.querySelector('.art-btn-ico')) continue;
    const href = btn.getAttribute('href') || '';
    const mPlay = href.match(/game=([a-z0-9-]+)/);
    const slug = mPlay ? mPlay[1] : extractSlug(href);
    const g = slug ? resolveGame(slug) : null;
    if (!g) continue;
    const ico = document.createElement('span');
    ico.className = 'art-btn-ico';
    ico.innerHTML = logoSvg(g, 24);
    btn.prepend(ico);
  }

  // 3. Add a compact top Play-with-Logo card if the article has no interactive widget yet
  if (!main.querySelector('[id$="-widget"]') && !main.querySelector('.art-play-hero')) {
    const firstPlay = main.querySelector('a[href*="play/?game="]') || main.querySelector('a[href*="/games/"]');
    const href = firstPlay?.getAttribute('href') || '';
    const mPlay = href.match(/game=([a-z0-9-]+)/);
    const slug = mPlay ? mPlay[1] : extractSlug(href);
    const g = slug ? resolveGame(slug) : null;
    const firstP = main.querySelector('p');
    if (g && firstP) {
      const hero = document.createElement('div');
      hero.className = 'art-play-hero';
      hero.innerHTML = `
        <span class="art-play-hero__ico">${logoSvg(g, 56)}</span>
        <div class="art-play-hero__body">
          <div class="art-play-hero__eyebrow">🎮 PLAY FREE IN YOUR BROWSER · NO SIGN-UP</div>
          <div class="art-play-hero__title">${g.name} — Instant 3D &amp; AI Match</div>
        </div>
        <div class="art-play-hero__actions">
          <a class="btn btn--big" href="../../play/?game=${slug}&mode=play">▶ Play ${g.name}</a>
          <button type="button" class="art-share-btn" aria-label="Challenge a friend">🔗 Challenge</button>
        </div>
      `;
      firstP.insertAdjacentElement('afterend', hero);
      const sBtn = hero.querySelector('.art-share-btn');
      if (sBtn) {
        sBtn.addEventListener('click', async () => {
          const u = new URL(window.location.href);
          u.searchParams.set('ref', 'challenge');
          const shareData = { title: g.name + ' on ChitPlay', text: 'Think you can beat me at ' + g.name + '? Play free in your browser:', url: u.toString() };
          if (navigator.share) { try { await navigator.share(shareData); return; } catch {} }
          try { await navigator.clipboard.writeText(shareData.text + ' ' + shareData.url); sBtn.textContent = '✅ Link Copied!'; setTimeout(() => { sBtn.textContent = '🔗 Challenge'; }, 2000); } catch {}
        });
      }
    }
  }
}

function initResponsiveGuideHeader() {
  const topbar = document.querySelector('.guide-topbar');
  const links = topbar?.querySelector('.guide-topbar__links');
  if (!topbar || !links || topbar.querySelector('.guide-menu-btn')) return;
  if (!document.getElementById('guide-nav-css')) {
    const st = document.createElement('style');
    st.id = 'guide-nav-css';
    st.textContent = `
      .game-guide .guide-topbar{position:relative;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:nowrap;padding:10px 14px;margin-bottom:18px;border-radius:16px;background:var(--guide-panel,#15131b);border:1px solid var(--guide-line,rgba(253,224,71,.2));z-index:70}
      .game-guide .guide-topbar__links{display:flex;align-items:center;gap:10px;flex-wrap:nowrap}
      .game-guide .guide-topbar__links a{white-space:nowrap;text-decoration:none !important;padding:7px 12px;border-radius:999px;background:rgba(255,255,255,.08);color:#fafaf9 !important;font:800 13px/1.2 system-ui,sans-serif;border:1px solid rgba(255,255,255,.12)}
      .game-guide .guide-topbar__links a.is-app{background:linear-gradient(135deg,#fde047,#f59e0b) !important;color:#1c1002 !important;border-color:transparent}
      .game-guide .guide-menu-btn{display:none;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border-radius:10px;border:1px solid rgba(253,224,71,.35);background:rgba(255,255,255,.06);color:#fde047;cursor:pointer;flex:none}
      .game-guide .guide-menu-btn.is-open{background:rgba(253,224,71,.16);border-color:rgba(253,224,71,.7)}
      .game-guide .gamehead{display:grid;grid-template-columns:88px minmax(0,1fr);align-items:center;gap:16px;margin:22px 0 12px}
      .game-guide .gamehead h1{min-width:0;margin:0}
      .game-guide .gamehead-ico{display:grid;place-items:center;width:88px;height:88px;border-radius:22px;border:1px solid rgba(253,224,71,.3);background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--accent,#f59e0b) 35%,transparent),#15131b 75%);padding:8px;flex:none}
      .game-guide .gamehead-ico svg{width:100%;height:100%;display:block}
      .game-guide .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;margin:4px 8px 4px 0;padding:11px 18px;border-radius:14px;background:linear-gradient(180deg,#b45309,#9a3412);border:1px solid #f59e0b;color:#fff !important;font:800 15px/1.25 system-ui,sans-serif;text-decoration:none !important;white-space:normal;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;text-align:center}
      .game-guide .playtop,.game-guide p:has(> .btn){display:flex;flex-wrap:wrap;gap:12px;align-items:center}
      .game-guide p:has(> .btn) .btn,.game-guide .playtop .btn{margin:0}
      .art-btn-ico{display:inline-flex;width:24px;height:24px;border-radius:6px;overflow:hidden;flex:none}
      .art-play-hero{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin:18px 0;padding:14px 16px;border-radius:16px;background:linear-gradient(135deg,rgba(253,224,71,.12),rgba(245,158,11,.06));border:1.5px solid rgba(253,224,71,.35)}
      .art-play-hero__ico{display:inline-flex;width:56px;height:56px;border-radius:12px;overflow:hidden;flex:none}
      .art-play-hero__body{flex:1;min-width:180px}
      .art-play-hero__eyebrow{font-size:11px;font-weight:800;color:#fde047;letter-spacing:.05em}
      .art-play-hero__title{font-size:17px;font-weight:800;color:#fff;margin-top:2px}
      .art-play-hero__actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
      .art-share-btn{display:inline-flex;align-items:center;gap:6px;padding:10px 14px;border-radius:12px;border:1px solid rgba(253,224,71,.45);background:rgba(255,255,255,.08);color:#fde047;font:800 13.5px system-ui,sans-serif;cursor:pointer;white-space:nowrap}
      .art-share-btn:hover{background:rgba(253,224,71,.16)}
      .art-game-cell{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap}
      .art-game-ico{display:inline-flex;align-items:center;vertical-align:middle;border-radius:6px;overflow:hidden;flex:none;margin-right:6px}
      .art-mini-play{display:inline-flex;align-items:center;padding:3px 9px;margin-left:6px;border-radius:999px;background:linear-gradient(180deg,#fde047,#f59e0b);color:#08070a !important;font:800 11.5px/1.3 system-ui,sans-serif;text-decoration:none !important;white-space:nowrap;vertical-align:middle}
      .art-mini-play:hover{filter:brightness(1.08)}
      .read-progress{position:fixed;top:0;left:0;height:3px;width:0%;background:linear-gradient(90deg,#fde047,#f59e0b);z-index:60;pointer-events:none;transition:width .08s linear}
      .sticky-play-bar{position:fixed;bottom:12px;left:50%;transform:translateX(-50%) translateY(120%);width:min(520px,calc(100vw - 24px));z-index:55;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-radius:16px;background:rgba(17,15,22,.96);border:1.5px solid rgba(253,224,71,.45);box-shadow:0 14px 36px rgba(0,0,0,.72);backdrop-filter:blur(12px);transition:transform .22s ease,opacity .22s ease;opacity:0;pointer-events:none}
      .sticky-play-bar.is-visible{transform:translateX(-50%) translateY(0);opacity:1;pointer-events:auto}
      .sticky-play-bar__left{display:flex;align-items:center;gap:10px;min-width:0}
      .sticky-play-bar__ico{width:36px;height:36px;border-radius:9px;overflow:hidden;flex:none;display:inline-flex}
      .sticky-play-bar__title{font:800 14px/1.2 system-ui,sans-serif;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .sticky-play-bar__actions{display:flex;align-items:center;gap:8px;flex:none}
      .sticky-play-bar__cta{padding:8px 14px;border-radius:10px;background:linear-gradient(180deg,#fde047,#f59e0b);color:#08070a !important;font:800 13px system-ui,sans-serif;text-decoration:none !important;white-space:nowrap}
      .sticky-play-bar__close{width:28px;height:28px;border-radius:8px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#d6d3d1;font:700 15px/1 system-ui,sans-serif;cursor:pointer}
      body.has-sticky-play main.guide{padding-bottom:92px}
      .next-games-shelf{margin:28px 0 18px;padding:18px;border-radius:18px;background:#15131b;border:1px solid rgba(253,224,71,.25)}
      .next-games-shelf h2{margin:0 0 14px;font-size:19px;color:#fde047}
      .next-games-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
      .next-game-card{display:flex;align-items:center;gap:12px;padding:12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.11);text-decoration:none !important;color:#fff !important;transition:border-color .15s ease,transform .15s ease}
      .next-game-card:hover{border-color:rgba(253,224,71,.55);transform:translateY(-2px)}
      .next-game-card__ico{width:44px;height:44px;border-radius:10px;overflow:hidden;flex:none;display:inline-flex}
      .next-game-card__name{font:800 14px/1.25 system-ui,sans-serif;color:#fde047;display:block}
      .next-game-card__cta{font:700 12px system-ui,sans-serif;color:#d6d3d1;display:block;margin-top:3px}
      .live-lab-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:rgba(74,222,128,.14);border:1px solid rgba(74,222,128,.45);color:#4ade80;font:800 11px/1 system-ui,sans-serif;letter-spacing:.04em;margin-bottom:10px}
      .live-lab-badge::before{content:"";width:7px;height:7px;border-radius:50%;background:#4ade80}
      .challenge-banner{margin:12px 0 16px;padding:12px 14px;border-radius:14px;background:linear-gradient(135deg,rgba(245,158,11,.18),rgba(244,63,94,.14));border:1px solid rgba(253,224,71,.45);color:#fde68a;font:700 14px/1.45 system-ui,sans-serif}
      .quick-jump-bar{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 16px}
      .quick-jump-bar a{padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#e7e5e4 !important;font:700 12.5px system-ui,sans-serif;text-decoration:none !important}
      .quick-jump-bar a:hover{border-color:rgba(253,224,71,.45);color:#fde047 !important}
      .art-meta{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:10px 0 18px;font-size:13px;color:#d6d3d1}
      .art-cat{padding:4px 12px;border-radius:999px;background:rgba(251,146,60,.14);border:1px solid rgba(251,146,60,.45);color:#fdba74;font-weight:800;font-size:12px;text-transform:uppercase;letter-spacing:.04em}
      .art-mini-lab{margin:20px 0;padding:18px;border-radius:18px;background:#15131b;border:1.5px solid rgba(253,224,71,.28)}
      .art-mini-lab__head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
      .art-mini-lab__title{display:flex;align-items:center;gap:10px;font:800 17px/1.25 system-ui,sans-serif;color:#fff}
      .art-diff-group{display:inline-flex;gap:6px}
      .art-diff-btn{padding:5px 11px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#e7e5e4;font:800 12px system-ui,sans-serif;cursor:pointer}
      .art-diff-btn.is-on{background:rgba(253,224,71,.18);border-color:rgba(253,224,71,.55);color:#fde047}
      .art-lab-pad{margin:12px 0;padding:20px 14px;border-radius:14px;background:#1f1b29;border:1.5px dashed rgba(253,224,71,.35);text-align:center;font:800 15px/1.4 system-ui,sans-serif;color:#fde68a;cursor:pointer;user-select:none;transition:background .12s ease}
      .art-lab-pad.is-wait{background:#450a0a;border-color:#ef4444;color:#fecaca}
      .art-lab-pad.is-go{background:#064e3b;border-color:#4ade80;color:#bbf7d0}
      .art-lab-toolbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.1);font:700 13px system-ui,sans-serif;color:#d6d3d1}
      .art-lab-actions{display:flex;flex-wrap:wrap;gap:8px}
      .art-wa-btn{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:10px;background:rgba(74,222,128,.14);border:1px solid rgba(74,222,128,.45);color:#4ade80 !important;font:800 12.5px system-ui,sans-serif;text-decoration:none !important;cursor:pointer}
      @media (max-width:679px){
        .game-guide .guide-topbar{padding:9px 12px}
        .game-guide .guide-menu-btn{display:inline-flex}
        .game-guide .guide-topbar__links{display:none;position:absolute;top:calc(100% + 8px);left:0;right:0;z-index:80;padding:12px;border-radius:16px;background:#15131b !important;border:1.5px solid rgba(253,224,71,.42);box-shadow:0 20px 44px rgba(0,0,0,.92);grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
        .game-guide .guide-topbar__links.is-open{display:grid}
        .game-guide .guide-topbar__links a{display:flex;align-items:center;justify-content:center;padding:10px 12px;border-radius:12px;background:#231f2e;border:1px solid rgba(255,255,255,.14)}
      }
      @media (max-width:520px){
        .game-guide .gamehead{grid-template-columns:68px minmax(0,1fr);gap:14px}
        .game-guide .gamehead-ico,.game-guide .gamehead img{width:68px;height:68px;border-radius:18px}
      }
      @media (max-width:768px){.next-games-grid{grid-template-columns:1fr}.game-guide input,.game-guide select,.game-guide textarea{font-size:16px}}
      @media (prefers-reduced-motion:reduce){.read-progress,.sticky-play-bar,.next-game-card{transition:none !important}.live-lab-badge::before{animation:none !important}}
    `;
    document.head.appendChild(st);
  }
  if (!links.id) links.id = 'guide-nav-drawer';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'guide-menu-btn';
  btn.setAttribute('aria-label', 'Open navigation menu');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', links.id);
  btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>';
  topbar.appendChild(btn);
  const setOpen = (open) => {
    links.classList.toggle('is-open', open);
    btn.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  };
  btn.addEventListener('click', (e) => { e.stopPropagation(); setOpen(!links.classList.contains('is-open')); });
  links.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('click', (e) => { if (links.classList.contains('is-open') && !topbar.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && links.classList.contains('is-open')) setOpen(false); });
  window.addEventListener('resize', () => { if (window.innerWidth >= 680 && links.classList.contains('is-open')) setOpen(false); });
}

function addRetentionBarsAndShelf() {
  const path = window.location.pathname;
  const isArticle = path.includes('/articles/') && !/\/articles\/?$/.test(path);
  const isGame = /\/games\/[a-z0-9-]+\/?$/.test(path);
  if (!isArticle && !isGame) return;
  const main = document.querySelector('main.guide');
  if (!main) return;

  // 0a. Challenge Mode banner if opened via ?ref=challenge (with optional &score=...)
  const qs = new URLSearchParams(window.location.search);
  if (qs.get('ref') === 'challenge' && !main.querySelector('.challenge-banner')) {
    const h1 = main.querySelector('h1');
    if (h1) {
      const sc = qs.get('score');
      const cb = document.createElement('div');
      cb.className = 'challenge-banner';
      cb.textContent = sc
        ? `🔥 Friend Challenge Mode! They scored ${sc} ms — try the live lab below to beat them!`
        : '🔥 Friend Challenge Mode! Try the live game below and see if you can beat their score.';
      h1.insertAdjacentElement('afterend', cb);
    }
  }

  // 0a1. Record recently visited article & daily ChitPlay visit streak
  try {
    const today = new Date().toISOString().slice(0, 10);
    const lastDay = localStorage.getItem('cp_streak_day');
    let streak = Number(localStorage.getItem('cp_visit_streak') || '0');
    if (lastDay !== today) {
      const yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      streak = (lastDay === yest) ? streak + 1 : 1;
      localStorage.setItem('cp_streak_day', today);
      localStorage.setItem('cp_visit_streak', String(streak));
    }
    if (isArticle) {
      const h1t = (main.querySelector('h1')?.textContent || document.title).trim();
      const rec = JSON.parse(localStorage.getItem('cp_recent_articles') || '[]').filter((x) => x.href !== path);
      rec.unshift({ href: path, title: h1t });
      localStorage.setItem('cp_recent_articles', JSON.stringify(rec.slice(0, 3)));
    }
  } catch {}

  // 0a2. Category & Read-Time badges on any article missing .art-meta
  if (isArticle && !main.querySelector('.art-meta')) {
    const h1 = main.querySelector('h1');
    if (h1) {
      const words = (main.textContent || '').trim().split(/\s+/).length;
      const mins = Math.max(4, Math.round(words / 180));
      const meta = document.createElement('div');
      meta.className = 'art-meta';
      meta.innerHTML = `<span class="art-cat">Strategy &amp; Play Guide</span><span>Updated Dec 2026</span><span>·</span><span>${mins} min read</span>`;
      h1.insertAdjacentElement('afterend', meta);
    }
  }

  // 0b. LIVE LAB badge + Share/Personal-Best toolbar on existing interactive article widgets
  const widget = main.querySelector('[id$="-widget"]');
  if (widget) {
    if (!widget.querySelector('.live-lab-badge')) {
      const badge = document.createElement('div');
      badge.className = 'live-lab-badge';
      badge.textContent = 'LIVE INTERACTIVE LAB';
      widget.prepend(badge);
    }
    if (!widget.querySelector('.art-lab-toolbar')) {
      const key = 'cp_lab_runs_' + path.replace(/[^a-z0-9]/gi, '_');
      const runs = Number(localStorage.getItem(key) || '0') + 1;
      try { localStorage.setItem(key, String(runs)); } catch {}
      const u = new URL(window.location.href);
      u.searchParams.set('ref', 'challenge');
      const shareTxt = 'Try this interactive ChitPlay lab & beat my score: ' + u.toString();
      const tb = document.createElement('div');
      tb.className = 'art-lab-toolbar';
      tb.innerHTML = `<span>🏆 Lab Sessions: <strong>${runs}</strong></span><div class="art-lab-actions"><a class="art-wa-btn" href="https://wa.me/?text=${encodeURIComponent(shareTxt)}" target="_blank" rel="noopener noreferrer">📲 WhatsApp Challenge</a><button type="button" class="art-share-btn">🔗 Copy Challenge</button></div>`;
      widget.appendChild(tb);
      const cpBtn = tb.querySelector('.art-share-btn');
      cpBtn.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(shareTxt); cpBtn.textContent = '✅ Copied!'; setTimeout(() => { cpBtn.textContent = '🔗 Copy Challenge'; }, 2000); } catch {}
      });
    }
  }

  // 0c. Quick Jump bar on long articles
  const h2s = Array.prototype.slice.call(main.querySelectorAll('h2'));
  if (isArticle && h2s.length >= 3 && !main.querySelector('.quick-jump-bar')) {
    const anchorTarget = main.querySelector('.art-meta') || main.querySelector('h1');
    if (anchorTarget) {
      const qb = document.createElement('div');
      qb.className = 'quick-jump-bar';
      h2s.slice(0, 3).forEach((h, i) => {
        if (!h.id) h.id = 'sec-' + (i + 1);
        const a = document.createElement('a');
        a.href = '#' + h.id;
        a.textContent = '⚡ ' + h.textContent.replace(/^[\d.\s]+/, '').slice(0, 28);
        qb.appendChild(a);
      });
      anchorTarget.insertAdjacentElement('afterend', qb);
    }
  }

  // 1. Reading progress bar
  if (isArticle && !document.querySelector('.read-progress')) {
    const bar = document.createElement('div');
    bar.className = 'read-progress';
    document.body.appendChild(bar);
    const updateProg = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) + '%' : '0%';
    };
    window.addEventListener('scroll', updateProg, { passive: true });
    updateProg();
  }

  // 2. Detect primary game for sticky bar & next-games shelf
  let primarySlug = null;
  if (isGame) {
    const m = path.match(/\/games\/([a-z0-9-]+)\/?/);
    primarySlug = m ? m[1] : null;
  } else {
    const el = main.querySelector('a[href*="play/?game="]') || main.querySelector('a[href*="/games/"]');
    const href = el?.getAttribute('href') || '';
    const m1 = href.match(/game=([a-z0-9-]+)/);
    const m2 = href.match(/\/games\/([a-z0-9-]+)\/?/);
    primarySlug = m1 ? m1[1] : (m2 ? m2[1] : 'reaction-time');
  }
  const pg = primarySlug ? resolveGame(primarySlug) : null;

  // 2b. Interactive Mini-Lab for any article that doesn't already have a custom #-widget
  if (isArticle && !widget && !main.querySelector('.art-mini-lab')) {
    const gLab = pg || gameBySlug('reaction-time');
    const bestKey = 'cp_minilab_best_' + (gLab ? gLab.slug : 'reflex');
    let bestMs = Number(localStorage.getItem(bestKey) || '0');
    let mode = 'easy';
    const lab = document.createElement('section');
    lab.className = 'art-mini-lab';
    lab.innerHTML = `
      <div class="live-lab-badge">LIVE INTERACTIVE LAB</div>
      <div class="art-mini-lab__head">
        <div class="art-mini-lab__title">${gLab ? logoSvg(gLab, 34) : ''}<span>Quick Focus &amp; Timing Drill (${gLab ? gLab.name : 'ChitPlay'})</span></div>
        <div class="art-diff-group">
          <button type="button" class="art-diff-btn is-on" data-mode="easy">Easy</button>
          <button type="button" class="art-diff-btn" data-mode="pro">Pro</button>
        </div>
      </div>
      <div class="art-lab-pad" role="button" tabindex="0" aria-live="polite">⚡ Tap here to start Quick Focus Drill</div>
      <div class="art-lab-toolbar">
        <span class="art-lab-best">🏆 Personal Best: <strong>${bestMs ? bestMs + ' ms' : 'Not set yet'}</strong></span>
        <div class="art-lab-actions">
          <a class="art-wa-btn" href="https://wa.me/?text=${encodeURIComponent('Beat my ' + (gLab ? gLab.name : 'ChitPlay') + ' focus drill on ChitPlay! ' + window.location.origin + window.location.pathname + '?ref=challenge')}" target="_blank" rel="noopener noreferrer">📲 WhatsApp</a>
          <a class="btn" href="../../play/?game=${gLab ? gLab.slug : 'reaction-time'}&mode=play" style="padding:7px 12px;font-size:12.5px;border-radius:10px;">▶ Play Full Game</a>
        </div>
      </div>
    `;
    const anchor = main.querySelector('.art-play-hero') || main.querySelector('p');
    if (anchor) anchor.insertAdjacentElement('afterend', lab);
    const pad = lab.querySelector('.art-lab-pad');
    const bestEl = lab.querySelector('.art-lab-best strong');
    const waEl = lab.querySelector('.art-wa-btn');
    let state = 'idle', tStart = 0, timer = null;
    lab.querySelectorAll('.art-diff-btn').forEach((b) => {
      b.addEventListener('click', () => {
        mode = b.dataset.mode;
        lab.querySelectorAll('.art-diff-btn').forEach((x) => x.classList.toggle('is-on', x === b));
      });
    });
    const handleTap = () => {
      if (state === 'idle') {
        state = 'wait';
        pad.className = 'art-lab-pad is-wait';
        pad.textContent = 'Wait for GREEN... (' + (mode === 'pro' ? 'Pro Speed' : 'Easy') + ')';
        const delay = mode === 'pro' ? (900 + Math.random() * 1400) : (1200 + Math.random() * 2000);
        timer = setTimeout(() => {
          state = 'go';
          tStart = performance.now();
          pad.className = 'art-lab-pad is-go';
          pad.textContent = '🟢 TAP NOW!';
        }, delay);
      } else if (state === 'wait') {
        clearTimeout(timer);
        state = 'idle';
        pad.className = 'art-lab-pad';
        pad.textContent = '❌ Too early! Tap to try again';
      } else if (state === 'go') {
        const ms = Math.round(performance.now() - tStart);
        state = 'idle';
        pad.className = 'art-lab-pad';
        if (!bestMs || ms < bestMs) {
          bestMs = ms;
          try { localStorage.setItem(bestKey, String(bestMs)); } catch {}
          bestEl.textContent = bestMs + ' ms';
          waEl.href = 'https://wa.me/?text=' + encodeURIComponent('I scored ' + bestMs + ' ms on ' + (gLab ? gLab.name : 'ChitPlay') + ' drill! Beat me: ' + window.location.origin + window.location.pathname + '?ref=challenge&score=' + bestMs);
        }
        pad.textContent = '⚡ ' + ms + ' ms! Tap to play again';
      }
    };
    pad.addEventListener('click', handleTap);
    pad.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleTap(); } });
  }

  // 3. Bottom 3-Game Shelf on articles without .more-games
  if (isArticle && !main.querySelector('.more-games') && !main.querySelector('.next-games-shelf')) {
    const pool = [...VIDEO_GAMES, ...GAMES].filter((g) => g.slug !== primarySlug);
    const start = (primarySlug ? primarySlug.length * 7 : 3) % Math.max(1, pool.length - 3);
    const picks = pool.slice(start, start + 3);
    if (picks.length) {
      const shelf = document.createElement('section');
      shelf.className = 'next-games-shelf';
      shelf.innerHTML = '<h2>🎮 Try These Free Games Next</h2><div class="next-games-grid"></div>';
      const grid = shelf.querySelector('.next-games-grid');
      for (const g of picks) {
        const card = document.createElement('a');
        card.className = 'next-game-card';
        card.href = `../../play/?game=${g.slug}&mode=play`;
        card.innerHTML = `<span class="next-game-card__ico">${logoSvg(g, 42)}</span><span><span class="next-game-card__name">${g.name}</span><span class="next-game-card__cta">▶ Play Free Now</span></span>`;
        grid.appendChild(card);
      }
      const footer = main.querySelector('footer');
      if (footer) footer.insertAdjacentElement('beforebegin', shelf);
      else main.appendChild(shelf);
    }
  }

  // 4. Dismissible Sticky Bottom Play Bar (appears only after scrolling 280px)
  if (pg && !document.querySelector('.sticky-play-bar')) {
    document.body.classList.add('has-sticky-play');
    const bar = document.createElement('div');
    bar.className = 'sticky-play-bar';
    bar.innerHTML = `
      <div class="sticky-play-bar__left">
        <span class="sticky-play-bar__ico">${logoSvg(pg, 36)}</span>
        <span class="sticky-play-bar__title">${pg.name}</span>
      </div>
      <div class="sticky-play-bar__actions">
        <a class="sticky-play-bar__cta" href="../../play/?game=${pg.slug}&mode=play">▶ Play Free</a>
        <button type="button" class="sticky-play-bar__close" aria-label="Dismiss play bar">×</button>
      </div>
    `;
    document.body.appendChild(bar);
    let dismissed = false;
    bar.querySelector('.sticky-play-bar__close').addEventListener('click', () => {
      dismissed = true;
      bar.classList.remove('is-visible');
    });
    const toggleBar = () => {
      if (dismissed) return;
      bar.classList.toggle('is-visible', window.scrollY > 280);
    };
    window.addEventListener('scroll', toggleBar, { passive: true });
  }
}

initResponsiveGuideHeader();
upgradeGuideHead();
upgradeMoreGames();
upgradeCatalogCards();
enhanceArticleGameLinks();
addRetentionBarsAndShelf();
