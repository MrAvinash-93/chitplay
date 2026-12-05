const KEY = 'chitplay.telemetry.v1';

function read() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || 'null');
    return value && typeof value === 'object' ? value : { deliveries: {}, firebase: {}, errors: [], updatedAt: 0 };
  } catch {
    return { deliveries: {}, firebase: {}, errors: [], updatedAt: 0 };
  }
}

function write(value) {
  value.updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(value)); } catch {}
  window.dispatchEvent?.(new CustomEvent('chitplay:telemetry', { detail: value }));
}

export function recordDelivery(route, outcome = 'success') {
  const state = read();
  state.deliveries[route] ||= { success: 0, failed: 0, fallback: 0 };
  if (outcome === 'fallback') state.deliveries[route].fallback += 1;
  else if (outcome === 'failed') state.deliveries[route].failed += 1;
  else state.deliveries[route].success += 1;
  write(state);
}

export function recordClientError(source, error) {
  const state = read();
  state.errors = [{
    source: String(source || 'app').slice(0, 40),
    message: String(error?.message || error || 'Unknown error').slice(0, 180),
    at: Date.now(),
  }, ...(Array.isArray(state.errors) ? state.errors : [])].slice(0, 40);
  write(state);
}

export function resetFirebaseListenerSession() {
  const state = read();
  state.listeners ||= { starts: 0, stops: 0, active: 0 };
  state.listeners.active = 0;
  state.firebaseSessionStartedAt = Date.now();
  state.firebaseSession = {};
  state.firebaseSessionAreas = {};
  write(state);
}

export function recordFirebaseOperation(operation, error = null, details = {}) {
  const state = read();
  state.firebase ||= {};
  const key = String(operation || 'unknown').slice(0, 20);
  const amount = Math.max(1, Number(details.count || 1));
  state.firebase[key] = Number(state.firebase[key] || 0) + amount;
  state.firebaseSession ||= {};
  state.firebaseSession[key] = Number(state.firebaseSession[key] || 0) + amount;
  const area = String(details.area || 'unknown').slice(0, 32);
  if (area !== 'unknown') {
    state.firebaseAreas ||= {};
    state.firebaseAreas[area] ||= {};
    state.firebaseAreas[area][key] = Number(state.firebaseAreas[area][key] || 0) + amount;
    state.firebaseSessionAreas ||= {};
    state.firebaseSessionAreas[area] ||= {};
    state.firebaseSessionAreas[area][key] = Number(state.firebaseSessionAreas[area][key] || 0) + amount;
  }
  if (details.listener) {
    state.listeners ||= { starts: 0, stops: 0, active: 0 };
    if (key === 'listener-start') {
      state.listeners.starts += 1;
      state.listeners.active += 1;
    } else if (key === 'listener-stop') {
      state.listeners.stops += 1;
      state.listeners.active = Math.max(0, state.listeners.active - 1);
    }
  }
  if (error) {
    const code = String(error?.code || error?.message || 'firebase-error').slice(0, 120);
    state.firebaseErrors ||= {};
    state.firebaseErrors[code] = Number(state.firebaseErrors[code] || 0) + 1;
  }
  write(state);
}

export function getTelemetry() {
  return read();
}

export function telemetrySummary() {
  const data = getTelemetry();
  return {
    peerSent: data.deliveries.peer?.success || 0,
    peerFailed: data.deliveries.peer?.failed || 0,
    cloudFallbacks: data.deliveries.cloud?.fallback || 0,
    firebaseReads: (data.firebase.read || 0) + (data.firebase.query || 0),
    firebaseWrites: (data.firebase.write || 0) + (data.firebase.transaction || 0) + (data.firebase.delete || 0),
    firebaseErrors: Object.values(data.firebaseErrors || {}).reduce((sum, n) => sum + Number(n || 0), 0),
    firebaseAreas: data.firebaseAreas || {},
    listeners: data.listeners || { starts: 0, stops: 0, active: 0 },
    sessionFirebase: data.firebaseSession || {},
    sessionFirebaseAreas: data.firebaseSessionAreas || {},
    sessionStartedAt: data.firebaseSessionStartedAt || 0,
    recentErrors: data.errors?.length || 0,
    updatedAt: data.updatedAt || 0,
  };
}
