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

upgradeGuideHead();
upgradeMoreGames();
upgradeCatalogCards();
