import { VIDEO_GAMES, GAMES, gameBySlug } from '../src/arcade/catalog.js';
import { logoSvg } from '../src/arcade/logo.js';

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
    const g = slug ? gameBySlug(slug) : null;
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
    const g = slug ? gameBySlug(slug) : null;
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

  // 3. Add a compact top Play-with-Logo card if the article has no interactive widget yet
  if (!main.querySelector('[id$="-widget"]') && !main.querySelector('.art-play-hero')) {
    const firstPlay = main.querySelector('a[href*="play/?game="]') || main.querySelector('a[href*="/games/"]');
    const href = firstPlay?.getAttribute('href') || '';
    const mPlay = href.match(/game=([a-z0-9-]+)/);
    const slug = mPlay ? mPlay[1] : extractSlug(href);
    const g = slug ? gameBySlug(slug) : null;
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
        <a class="btn btn--big" href="../../play/?game=${slug}&mode=play">▶ Play ${g.name}</a>
        <button type="button" class="art-share-btn" aria-label="Challenge a friend">🔗 Challenge</button>
      `;
      firstP.insertAdjacentElement('afterend', hero);
      const sBtn = hero.querySelector('.art-share-btn');
      if (sBtn) {
        sBtn.addEventListener('click', async () => {
          const shareData = { title: g.name + ' on ChitPlay', text: 'Think you can beat me at ' + g.name + '? Play free in your browser:', url: window.location.href };
          if (navigator.share) { try { await navigator.share(shareData); return; } catch {} }
          try { await navigator.clipboard.writeText(shareData.text + ' ' + shareData.url); sBtn.textContent = '✅ Link Copied!'; setTimeout(() => { sBtn.textContent = '🔗 Challenge'; }, 2000); } catch {}
        });
      }
    }
  }
}

function addRetentionBarsAndShelf() {
  const path = window.location.pathname;
  const isArticle = path.includes('/articles/') && !/\/articles\/?$/.test(path);
  const isGame = /\/games\/[a-z0-9-]+\/?$/.test(path);
  if (!isArticle && !isGame) return;
  const main = document.querySelector('main.guide');
  if (!main) return;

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
  const pg = primarySlug ? gameBySlug(primarySlug) : null;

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

upgradeGuideHead();
upgradeMoreGames();
upgradeCatalogCards();
enhanceArticleGameLinks();
addRetentionBarsAndShelf();
