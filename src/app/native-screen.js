/**
 * ChitPlay Mobile: ALL games (Board, TV, Arcade like Bull Fight, Tunnel Race, Pakda Padi)
 * run strictly in PORTRAIT mode to prevent unwanted device tilting and landscape disruption.
 * Uses @capacitor/screen-orientation.
 */
const isApp = () => !!window.Capacitor?.isNativePlatform?.();
const plugin = () => window.Capacitor?.Plugins?.ScreenOrientation || null;
const SIDEWAYS = 'chitplay.sideways';

/** TV games now stay strictly locked in portrait mode. */
export async function landscape() {
  if (!isApp() || !plugin()) return;
  try { sessionStorage.removeItem(SIDEWAYS); } catch { /* fine */ }
  try { await plugin().lock({ orientation: 'portrait' }); } catch (e) { console.warn('[screen] lock portrait', e); }
}

/**
 * The app stays locked to portrait so rotating the phone never rotates or tilts the app.
 */
export async function anyWay() {
  if (!isApp() || !plugin()) return;
  try {
    sessionStorage.removeItem(SIDEWAYS);
    await plugin().lock({ orientation: 'portrait' });
  } catch (e) { console.warn('[screen] lock portrait', e); }
}
