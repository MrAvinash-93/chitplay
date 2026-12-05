import { createApp } from './lifecycle.js?v=20261124-0100';
import { GAME_PHASES } from './config.js?v=20261124-0100';
import { audioManager } from '../audio/audio-manager.js';
import { loadWorld } from '../world/world-loader.js?v=20261124-0100';
import { GameScreen } from '../ui/screens/game-screen.js?v=20261124-0100';
import { mountParty } from '../net/party.js?v=20261124-0100';
import { maybeShowIntro } from '../ui/intro.js?v=20261124-0100';

/**
 * ChitPlay is now a single 3D game: one screen (the 3D room) that hosts the
 * start sheet, the country editions and the auto-played match.
 */
function boot() {
  // the Android app's home is a games hub, no room (src/app/hub.js); the chit game's page still plays here
  if (window.Capacitor?.isNativePlatform?.() && !window.__chitplayCopsPage) {
    import('./hub.js?v=20261124-0100').then(m => m.mountHub()).catch((e) => console.error('[hub]', e));
    import('./native-ads.js?v=20261124-0100').then(m => m.listBanner(true)).catch(() => {});
    import('./native-screen.js?v=20261124-0100').then(m => m.anyWay()).catch(() => {});
    const unlockHub = () => audioManager.unlock();
    document.addEventListener('pointerdown', unlockHub, { once: true });
    return null;
  }
  // the address as the page opened: the game screen removes ?game= as soon as it starts
  const openedWith = location.search;
  const root = document.getElementById('app');
  const app = createApp(root);

  // Start loading the 3D world before the screen asks for it.
  loadWorld(app);

  app.router.register(GAME_PHASES.HOME, GameScreen);

  // Unlock audio on first user interaction
  const unlock = () => {
    audioManager.unlock();
    document.removeEventListener('pointerdown', unlock);
    document.removeEventListener('keydown', unlock);
  };
  document.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('keydown', unlock, { once: true });

  app.transition(GAME_PHASES.HOME);

  // Play with Friends: a party that follows its host from game to game (src/net/party.js)
  try { mountParty({ root: '', place: 'home' }); } catch (e) { console.warn('[party]', e); }
  // the first visit: a few short screens about ChitPlay, skippable (src/ui/intro.js)
  try { maybeShowIntro(openedWith); } catch (e) { console.warn('[intro]', e); }
  // the Android app: AdMob's banner under the games list, never on a game (src/app/native-ads.js)
  if (window.Capacitor?.isNativePlatform?.()) {
    import('./native-ads.js?v=20261124-0100').then(m => m.listBanner(!window.__chitplayCopsPage)).catch(() => {});
    // back from a TV game: the list follows the phone again (src/app/native-screen.js)
    import('./native-screen.js?v=20261124-0100').then(m => m.anyWay()).catch(() => {});
  }

  // Expose for debugging (non-enumerable, dev-only)
  Object.defineProperty(window, '__chitplay', {
    value: app,
    writable: false,
    enumerable: false,
    configurable: false,
  });

  return app;
}

// Never let one bad frame or promise take the whole game down.
window.addEventListener('error', (e) => {
  console.error('[ChitPlay] error:', e.error || e.message);
  import('./telemetry.js?v=20261124-0040').then(m => m.recordClientError('window', e.error || e.message)).catch(() => {});
});
window.addEventListener('unhandledrejection', (e) => {
  if (e.reason && typeof e.reason === 'symbol') { e.preventDefault(); return; }   // our own cancellations
  console.error('[ChitPlay] unhandled:', e.reason);
  import('./telemetry.js?v=20261124-0040').then(m => m.recordClientError('promise', e.reason)).catch(() => {});
});

// Offline + instant repeat visits in production (skipped on localhost so edits show up right away).
if ('serviceWorker' in navigator && !/^(localhost|127\.|\[::1\]|0\.0\.0\.0|192\.168\.|10\.)/.test(location.hostname)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('[ChitPlay] service worker:', e));
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
