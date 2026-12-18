import { gameBySlug } from '../src/arcade/catalog.js';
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
      `;
      firstP.insertAdjacentElement('afterend', hero);
    }
  }
}

upgradeGuideHead();
upgradeMoreGames();
upgradeCatalogCards();
enhanceArticleGameLinks();
