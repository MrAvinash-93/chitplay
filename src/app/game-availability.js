const CACHE_KEY = 'chitplay.gameControls.v1';

let controls = readCache();

function readCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    return raw && typeof raw.games === 'object' ? raw : { games: {}, updatedAt: 0 };
  } catch {
    return { games: {}, updatedAt: 0 };
  }
}

export function applyGameControls(next) {
  const clean = {
    games: next?.games && typeof next.games === 'object' ? next.games : {},
    updatedAt: Number(next?.updatedAt || 0),
  };
  controls = clean;
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(clean)); } catch {}
  return clean;
}

export function gameControl(slug) {
  return controls.games?.[slug] || {};
}

export function isGameEnabled(slug) {
  return gameControl(slug).enabled !== false;
}

export function gameDisabledReason(slug) {
  const reason = String(gameControl(slug).reason || '').trim();
  return reason || 'This game is temporarily unavailable. Please try another game.';
}

export function currentGameControls() {
  return controls;
}

export async function refreshGameControls() {
  const fb = await import('./firebase.js?v=20261124-0040');
  return applyGameControls(await fb.getGameControls());
}

export async function watchGameAvailability(fn) {
  const fb = await import('./firebase.js?v=20261124-0040');
  fn?.(readCache());
  return fb.watchGameControls((next) => fn?.(applyGameControls(next)), () => fn?.(readCache()));
}
