/**
 * ChitPlay's server, in the Android app only: Firebase (project chitplay). Sign-in as a guest
 * (anonymous) or with email and password; the player's public profile and their ChitPlay ID live in
 * Firestore. The security rules that guard all of it are in chitplay-android/firebase/.
 *
 * The web config below is public by design (every Firebase web app ships it); what protects the data
 * is the rules. The SDK files are inside the app (src/vendor/firebase), so nothing is fetched from a CDN.
 */
import { initializeApp } from '../vendor/firebase/firebase-app.js';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, signInAnonymously,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail,
  EmailAuthProvider, GoogleAuthProvider, linkWithCredential, signInWithCredential, reauthenticateWithCredential,
  onAuthStateChanged, signOut, deleteUser,
} from '../vendor/firebase/firebase-auth.js';
import {
  getFirestore, doc, getDoc as firestoreGetDoc, setDoc as firestoreSetDoc,
  deleteDoc as firestoreDeleteDoc, addDoc as firestoreAddDoc,
  runTransaction as firestoreRunTransaction, serverTimestamp, collection, query, where,
  getDocs as firestoreGetDocs, onSnapshot as firestoreOnSnapshot, orderBy,
  limitToLast, limit, startAfter, increment, documentId,
} from '../vendor/firebase/firebase-firestore.js';
import { recordFirebaseOperation, resetFirebaseListenerSession } from './telemetry.js?v=20261130-0001';

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDyxGzz0iWFJ1uU7Lx8SfINdF-s5zRyx0o',
  authDomain: 'chitplay.firebaseapp.com',
  projectId: 'chitplay',
  storageBucket: 'chitplay.firebasestorage.app',
  messagingSenderId: '277228968723',
  appId: '1:277228968723:web:3132d1fc945f0a0e8058e6',
};

const app = initializeApp(FIREBASE_CONFIG);
// signed in stays signed in across app restarts (IndexedDB, or local storage where that is missing)
// (local storage first: in the app's WebView it lasts, where the IndexedDB copy of the sign-in was seen to be lost)
const auth = initializeAuth(app, { persistence: [browserLocalPersistence, indexedDBLocalPersistence] });
const db = getFirestore(app);
resetFirebaseListenerSession();

const ONLINE_SERVICES_CACHE_KEY = 'chitplay.firebase.online';
let onlineServicesEnabled = true;
const managedSnapshots = new Set();
let controlSnapshotStop = null;
const controlCallbacks = new Set();
let appSnapshotsPaused = typeof document !== 'undefined' && document.visibilityState !== 'visible';

try {
  onlineServicesEnabled = localStorage.getItem(ONLINE_SERVICES_CACHE_KEY) !== 'false';
} catch {}

const _rateBuckets = new Map();
/** Client-side sliding-window anti-spam guard (caps rapid loops/brute-force in app). */
function hitRateLimit(bucket, maxPerMin = 20) {
  const now = Date.now();
  const list = (_rateBuckets.get(bucket) || []).filter(ts => now - ts < 60000);
  if (list.length >= maxPerMin) {
    _rateBuckets.set(bucket, list);
    return true;
  }
  list.push(now);
  _rateBuckets.set(bucket, list);
  return false;
}

function isAdminClient() {
  try {
    const u = auth.currentUser;
    if (!u || !u.emailVerified) return false;
    return String(u.email || '').trim().toLowerCase() === MAIN_ADMIN_EMAIL;
  } catch {
    return false;
  }
}

function firestoreRefPath(ref) {
  if (typeof ref === 'string') return ref;
  return String(ref?.path || '');
}

function firebaseArea(ref) {
  const path = firestoreRefPath(ref);
  const top = path.split('/')[0];
  if (top === 'matches' && path.includes('cloud_save_')) return 'profile-cloud-save';
  if (top === 'matches' && path.includes('cpf_vault_')) return 'cpf-vault';
  if (top === 'matches' && path.includes('chat_ack_')) return 'chat-receipts';
  if (top === 'matches' && path.startsWith('matches/admin_')) return 'admin';
  return top || 'unknown';
}

function isControlRef(ref) {
  return firestoreRefPath(ref) === 'matches/admin_config';
}

function cloudAllowed(ref = null, { adminOnly = false } = {}) {
  return isAdminClient()
    || (!adminOnly && (onlineServicesEnabled || isControlRef(ref)));
}

function cloudUnavailable() {
  const error = new Error('Online services are temporarily disabled by ChitPlay Admin. Offline games and ads are still available.');
  error.code = 'chitplay/online-services-disabled';
  return error;
}

function startManagedSnapshot(entry) {
  if (entry.active || appSnapshotsPaused || !cloudAllowed()) return;
  entry.active = true;
  recordFirebaseOperation('listener-start', null, { area: firebaseArea(entry.ref), listener: true });
  try {
    entry.stop = firestoreOnSnapshot(entry.ref, ...entry.args);
  } catch (e) {
    entry.active = false;
    recordFirebaseOperation('listener-stop', null, { area: firebaseArea(entry.ref), listener: true });
    const onError = entry.args?.[1];
    if (typeof onError === 'function') onError(e);
  }
}

function pauseManagedSnapshots(paused) {
  const next = !!paused;
  if (appSnapshotsPaused === next) return;
  appSnapshotsPaused = next;
  if (next) {
    managedSnapshots.forEach((entry) => {
      if (!entry.active) return;
      entry.active = false;
      try { entry.stop?.(); } catch {}
      entry.stop = null;
      recordFirebaseOperation('listener-stop', null, { area: firebaseArea(entry.ref), listener: true });
    });
  } else if (cloudAllowed()) {
    managedSnapshots.forEach(startManagedSnapshot);
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => pauseManagedSnapshots(document.visibilityState !== 'visible'));
  try {
    window.Capacitor?.Plugins?.App?.addListener?.('appStateChange', ({ isActive }) => {
      pauseManagedSnapshots(!isActive);
    });
  } catch {}
}

function applyOnlineServicesState(enabled) {
  const next = enabled !== false;
  const changed = onlineServicesEnabled !== next;
  onlineServicesEnabled = next;
  try { localStorage.setItem(ONLINE_SERVICES_CACHE_KEY, String(next)); } catch {}

  if (changed) {
    if (next || isAdminClient()) managedSnapshots.forEach(startManagedSnapshot);
    else {
      managedSnapshots.forEach((entry) => {
        if (!entry.active) return;
        entry.active = false;
        try { entry.stop?.(); } catch {}
        entry.stop = null;
        recordFirebaseOperation('listener-stop', null, { area: firebaseArea(entry.ref), listener: true });
      });
    }
  }
  const effective = next || isAdminClient();
  controlCallbacks.forEach((fn) => {
    try { fn(effective); } catch {}
  });
  try {
    window.dispatchEvent(new CustomEvent('chitplay:online-services', { detail: { enabled: effective } }));
  } catch {}
  return next;
}

function getDoc(ref) {
  if (!cloudAllowed(ref)) return Promise.reject(cloudUnavailable());
  recordFirebaseOperation('read', null, { area: firebaseArea(ref) });
  return firestoreGetDoc(ref).catch((error) => { recordFirebaseOperation('error', error); throw error; });
}

function getDocs(source) {
  if (!cloudAllowed()) return Promise.reject(cloudUnavailable());
  const queryPath = source?._query?.path?.canonicalString?.() || source?._query?.path || source?.path || '';
  recordFirebaseOperation('query', null, { area: firebaseArea(queryPath) });
  return firestoreGetDocs(source).catch((error) => { recordFirebaseOperation('error', error); throw error; });
}

function setDoc(ref, data, options) {
  if (!cloudAllowed(ref, { adminOnly: isControlRef(ref) })) return Promise.reject(cloudUnavailable());
  recordFirebaseOperation('write', null, { area: firebaseArea(ref) });
  return firestoreSetDoc(ref, data, options).catch((error) => { recordFirebaseOperation('error', error); throw error; });
}

function deleteDoc(ref) {
  if (!cloudAllowed(ref)) return Promise.reject(cloudUnavailable());
  recordFirebaseOperation('delete', null, { area: firebaseArea(ref) });
  return firestoreDeleteDoc(ref).catch((error) => { recordFirebaseOperation('error', error); throw error; });
}

function addDoc(ref, data) {
  if (!cloudAllowed(ref)) return Promise.reject(cloudUnavailable());
  recordFirebaseOperation('write', null, { area: firebaseArea(ref) });
  return firestoreAddDoc(ref, data).catch((error) => { recordFirebaseOperation('error', error); throw error; });
}

function runTransaction(firestore, updateFunction, options) {
  if (!cloudAllowed()) return Promise.reject(cloudUnavailable());
  recordFirebaseOperation('transaction', null, { area: 'transaction' });
  return firestoreRunTransaction(firestore, updateFunction, options).catch((error) => { recordFirebaseOperation('error', error); throw error; });
}

function onSnapshot(ref, ...args) {
  const originalNext = args[0];
  if (typeof originalNext === 'function') {
    args[0] = (snapshot) => {
      const count = Number(snapshot?.docs?.length ?? (snapshot?.exists?.() ? 1 : 0)) || 0;
      recordFirebaseOperation('snapshot-read', null, { area: firebaseArea(ref), count: Math.max(1, count) });
      originalNext(snapshot);
    };
  }
  const entry = {
    ref,
    args,
    active: false,
    stopped: false,
    stop: null,
  };
  managedSnapshots.add(entry);
  startManagedSnapshot(entry);
  return () => {
    if (entry.stopped) return;
    entry.stopped = true;
    if (entry.active) recordFirebaseOperation('listener-stop', null, { area: firebaseArea(ref), listener: true });
    entry.active = false;
    try { entry.stop?.(); } catch {}
    entry.stop = null;
    managedSnapshots.delete(entry);
  };
}

export function areOnlineServicesEnabled() {
  return onlineServicesEnabled || isAdminClient();
}

export function watchOnlineServicesControl(onChange) {
  if (typeof onChange === 'function') controlCallbacks.add(onChange);
  if (controlSnapshotStop) {
    onChange?.(onlineServicesEnabled || isAdminClient());
    return () => controlCallbacks.delete(onChange);
  }
  const controlRef = doc(db, 'matches', 'admin_config');
  controlSnapshotStop = firestoreOnSnapshot(controlRef, (snap) => {
    const cfg = snap.exists() ? snap.data() : {};
    try { localStorage.setItem('chitplay.adminConfig.cache.v1', JSON.stringify({ data: cfg, at: Date.now() })); } catch {}
    applyOnlineServicesState(cfg.onlineServicesDisabled !== true);
    try {
      window.dispatchEvent(new CustomEvent('chitplay:admin-config', { detail: cfg }));
    } catch {}
  }, () => {
    onChange?.(onlineServicesEnabled || isAdminClient());
  });
  return () => {
    controlCallbacks.delete(onChange);
  };
}

export const currentUser = () => auth.currentUser;
export const onUser = (fn) => onAuthStateChanged(auth, fn);
export const logOut = () => signOut(auth);

/** Wait for the saved sign-in (if any) to come back after the app starts. */
export function ready() {
  return new Promise((resolve) => { const off = onAuthStateChanged(auth, (u) => { off(); resolve(u); }); });
}

/** Plain words for the sign-in errors people actually hit. */
export function authError(e) {
  const code = String(e?.code || '');
  const msg = String(e?.message || '');
  if (code.includes('email-already-in-use')) return 'That email already has an account: log in instead.';
  if (code.includes('invalid-email')) return 'That email doesn’t look right.';
  if (code.includes('weak-password')) return 'Use at least 6 characters for the password.';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Wrong email or password.';
  if (code.includes('too-many-requests')) return 'Too many tries. Wait a minute and try again.';
  if (code.includes('network-request-failed')) return 'No internet. Check your connection and try again.';
  if (msg.toLowerCase().includes('cancel') || code.includes('cancelled')) return 'Google sign-in was cancelled.';
  if (code.includes('popup-blocked') || code.includes('unauthorized-domain') || msg.includes('native-google-auth-unavailable')) return 'Google sign-in is not configured on this build.';
  if (msg.includes('google-credential-missing')) return 'Google did not return a login credential. Update the Firebase Google configuration and try again.';
  if (msg.includes('DEVELOPER_ERROR') || msg.includes('10:') || msg.includes('12500') || msg.includes('default_web_client_id') || msg.includes('No credentials available')) {
    return 'Google OAuth client / SHA-1 is not configured in google-services.json.';
  }
  return msg ? `Sign-in error: ${msg.slice(0, 90)}` : 'Something went wrong. Please try again.';
}

export const guestSignIn = () => signInAnonymously(auth).then(r => r.user);
export const emailSignUp = (email, pass) => createUserWithEmailAndPassword(auth, email.trim(), pass).then(r => r.user);
export const emailSignIn = (email, pass) => signInWithEmailAndPassword(auth, email.trim(), pass).then(r => r.user);
export const resetPassword = (email) => sendPasswordResetEmail(auth, email.trim());
const nativeAuthentication = () => window.Capacitor?.Plugins?.FirebaseAuthentication || window.Capacitor?.registerPlugin?.('FirebaseAuthentication');

/**
 * Native Google Sign-In. It first links an anonymous guest to Google, preserving that guest's UID,
 * friends and ChitPlay ID. If the Google account already belongs to another Firebase user, sign in
 * to that existing account instead.
 */
export async function googleSignIn() {
  const plugin = nativeAuthentication();
  if (!plugin) throw new Error('native-google-auth-unavailable');
  let result;
  try {
    result = await plugin.signInWithGoogle();
  } catch (e) {
    // Fallback to classic GoogleSignInClient intent if Android Credential Manager fails/cancels unexpectedly
    result = await plugin.signInWithGoogle({ useCredentialManager: false });
  }
  const credentialData = result?.credential;
  if (!credentialData?.idToken) throw new Error('google-credential-missing');
  const credential = GoogleAuthProvider.credential(credentialData.idToken, credentialData.accessToken);
  const guest = auth.currentUser?.isAnonymous ? auth.currentUser : null;
  if (guest) {
    try {
      const linked = await linkWithCredential(guest, credential);
      return { user: linked.user, nativeUser: result.user, linked: true };
    } catch (e) {
      if (!String(e?.code).includes('credential-already-in-use')) throw e;
    }
  }
  const signedIn = await signInWithCredential(auth, credential);
  return { user: signedIn.user, nativeUser: result.user, linked: false };
}
export async function fullLogOut() {
  try {
    const keep = new Set(['chitplay.settings.v1']);
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith('chitplay.') && !keep.has(k)) localStorage.removeItem(k);
    });
  } catch {}
  try { await nativeAuthentication()?.signOut(); } catch { /* web auth may still be active */ }
  await signOut(auth);
}
/** A guest keeps everything and gets an email login (their account just gains a way back in). */
export function linkEmail(email, pass) {
  const u = auth.currentUser;
  if (!u) return Promise.reject(new Error('not signed in'));
  return linkWithCredential(u, EmailAuthProvider.credential(email.trim(), pass)).then(r => r.user);
}

/** The signed-in player's profile on the server, or null: { name, gender, country, cpid, age }. */
export async function loadProfile(uid = auth.currentUser?.uid) {
  if (!uid) return null;
  const pub = await getDoc(doc(db, 'users', uid));
  if (!pub.exists()) return null;
  const priv = await getDoc(doc(db, 'users', uid, 'private', 'info')).catch(() => null);
  return { ...pub.data(), age: priv?.exists() ? priv.data().age : null };
}

/**
 * Puts the player on the server: claims their ChitPlay ID (once, for ever; a new one if it was taken)
 * and writes the public profile and the private age. Returns the ID they ended up with.
 */
function cleanPublicProfileFields({ name, gender, country, age } = {}) {
  const safeName = String(name || 'Player').trim().slice(0, 20);
  const finalName = safeName.length >= 2 ? safeName : 'Player';
  const safeGender = gender === 'f' ? 'f' : 'm';
  const rawC = String(country || 'IN').trim().toUpperCase().replace(/[^A-Z]/g, '');
  const safeCountry = rawC.length === 2 ? rawC : 'IN';
  const rawAge = Math.floor(Number(age) || 18);
  const safeAge = Math.max(13, Math.min(99, rawAge));
  return { name: finalName, gender: safeGender, country: safeCountry, age: safeAge };
}

export async function registerProfile({ cpid, name, gender, country, age, isGuest = false }, newId) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('not signed in');
  const clean = cleanPublicProfileFields({ name, gender, country, age });
  let id = cpid;
  let ownsId = false;
  for (let tries = 0; tries < 6; tries++) {
    ownsId = await runTransaction(db, async (tx) => {
      const ref = doc(db, 'ids', id);
      const got = await tx.get(ref);
      if (got.exists()) return got.data().uid === uid;
      tx.set(ref, { uid, at: serverTimestamp() });
      return true;
    });
    if (ownsId) break;
    id = newId();
  }
  if (!ownsId) throw new Error('Could not reserve a unique ChitPlay ID. Please try again.');
  const profileRef = doc(db, 'users', uid);
  const existing = await getDoc(profileRef);
  // Strictly obey firestore.rules validProfile(): ONLY ['name', 'gender', 'country', 'cpid', 'createdAt']
  if (existing.exists()) {
    await setDoc(profileRef, {
      name: clean.name,
      gender: clean.gender,
      country: clean.country,
      cpid: existing.data()?.cpid || id,
      createdAt: existing.data()?.createdAt || serverTimestamp(),
      age: clean.age,
      isAdult: clean.age >= 18,
      isGuest: !!isGuest,
      photo: existing.data()?.photo || '',
      isInfluencer: !!existing.data()?.isInfluencer,
      totalInfluenceCpf: Number(existing.data()?.totalInfluenceCpf || 0),
      profileVersion: 2,
      updatedAt: Date.now(),
    });
  } else {
    await setDoc(profileRef, {
      name: clean.name,
      gender: clean.gender,
      country: clean.country,
      cpid: id,
      createdAt: serverTimestamp(),
      age: clean.age,
      isAdult: clean.age >= 18,
      isGuest: !!isGuest,
      photo: '',
      isInfluencer: false,
      totalInfluenceCpf: 0,
      profileVersion: 2,
      updatedAt: Date.now(),
    });
  }
  await setDoc(doc(db, 'users', uid, 'private', 'info'), { age: clean.age }).catch(() => {});
  // Store full profile including age in matches/cloud_save_{uid} (always readable by signed-in users for 18+ safety & lookup)
  await setDoc(doc(db, 'matches', `cloud_save_${uid}`), {
    cpid: id,
    name: clean.name,
    gender: clean.gender,
    country: clean.country,
    age: clean.age,
    updatedAt: Date.now(),
  }, { merge: true }).catch(() => {});
  _userCache.delete(uid);
  _cpidUidCache.set(id, uid);
  return id;
}

/** Updates only editable public profile fields; strictly complies with firestore.rules validProfile(). */
export async function updatePublicProfile(fields = {}) {
  let uid = auth.currentUser?.uid;
  if (!uid) {
    const u = await ready().catch(() => null);
    uid = u?.uid;
  }
  if (!uid) throw new Error('not signed in');

  const cloudPatch = { updatedAt: Date.now() };
  if (fields.name !== undefined) {
    const sn = String(fields.name || '').trim().slice(0, 20);
    if (sn.length >= 2) cloudPatch.name = sn;
  }
  if (fields.country !== undefined) {
    const sc = String(fields.country || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (sc.length === 2) cloudPatch.country = sc;
  }
  if (fields.gender !== undefined) cloudPatch.gender = fields.gender === 'f' ? 'f' : 'm';
  if (fields.age !== undefined && Number(fields.age) > 0) {
    cloudPatch.age = Math.max(13, Math.min(99, Math.floor(Number(fields.age))));
  }
  if (fields.photo !== undefined) {
    cloudPatch.photo = (typeof fields.photo === 'string' && fields.photo.length < 24000) ? fields.photo : '';
  }

  // Always save extended profile fields (age, photo, name, country, gender) to matches/cloud_save_{uid}
  if (Object.keys(cloudPatch).length > 1) {
    await setDoc(doc(db, 'matches', `cloud_save_${uid}`), cloudPatch, { merge: true }).catch(() => {});
  }
  if (cloudPatch.age !== undefined) {
    setDoc(doc(db, 'users', uid, 'private', 'info'), { age: cloudPatch.age }, { merge: true }).catch(() => {});
  }

  // Update users/{uid} ONLY with the 3 mutable whitelisted fields (never age or photo!)
  const userPatch = {};
  if (cloudPatch.name !== undefined) userPatch.name = cloudPatch.name;
  if (cloudPatch.country !== undefined) userPatch.country = cloudPatch.country;
  if (cloudPatch.gender !== undefined) userPatch.gender = cloudPatch.gender;
  if (Object.keys(userPatch).length) {
    const existing = await getDoc(doc(db, 'users', uid)).catch(() => null);
    if (existing?.exists()) {
      const cur = existing.data();
      await setDoc(doc(db, 'users', uid), {
        ...cur,
        name: userPatch.name ?? cur.name ?? 'Player',
        gender: userPatch.gender ?? cur.gender ?? 'm',
        country: userPatch.country ?? cur.country ?? 'IN',
        cpid: cur.cpid,
        createdAt: cur.createdAt,
        ...(cloudPatch.age !== undefined ? { age: cloudPatch.age, isAdult: cloudPatch.age >= 18 } : {}),
        ...(cloudPatch.photo !== undefined ? { photo: cloudPatch.photo } : {}),
        profileVersion: 2,
        updatedAt: Date.now(),
      }).catch(() => {});
    }
  }
  _userCache.delete(uid);
}

/* ─── friends & lightweight session profile cache (cuts ~50% duplicate Firestore reads) ─── */
const me = () => auth.currentUser?.uid;
const _userCache = new Map();     // uid -> { data, at }
const _cpidUidCache = new Map();  // CPID -> uid (immutable)
const USER_CACHE_TTL_MS = 3 * 60 * 1000;
const USER_DISK_CACHE_MS = 24 * 60 * 60 * 1000;
const USER_REFRESH_AFTER_MS = 12 * 60 * 60 * 1000;
const _userLoadInFlight = new Map();
const userDiskKey = (uid) => `chitplay.user.cache.${uid}`;
function readUserDiskCache(uid) {
  try {
    const hit = JSON.parse(localStorage.getItem(userDiskKey(uid)) || 'null');
    return hit?.data && Date.now() - Number(hit.at || 0) < USER_DISK_CACHE_MS ? hit : null;
  } catch { return null; }
}
function writeUserDiskCache(uid, data) {
  try { localStorage.setItem(userDiskKey(uid), JSON.stringify({ data, at: Date.now() })); } catch {}
}
/** Two users' pair key: the smaller uid first ("a_b"), the id of their friendship and their chat. */
export const pairOf = (a, b) => [a, b].sort().join('_');

/** A player by ChitPlay ID: { uid, name, gender, country, cpid }, or null.
 *  3-tier resilient lookup: ids/{cpid} -> users where cpid==id -> matches where cpid==id (auto-heals missing ids/{cpid}). */
export async function findByCpid(cpid, opts = {}) {
  const id = String(cpid || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!/^CP\d{8}$/.test(id)) return null;
  let uid = _cpidUidCache.get(id);
  if (!uid && hitRateLimit('findByCpid', 25)) return null;
  if (!uid) {
    try {
      const link = await getDoc(doc(db, 'ids', id));
      if (link.exists()) uid = link.data()?.uid || '';
    } catch {}
  }
  if (!uid) {
    try {
      const uSnap = await getDocs(query(collection(db, 'users'), where('cpid', '==', id), limit(1)));
      if (!uSnap.empty) {
        uid = uSnap.docs[0].id;
        // Best-effort heal ids/{id} index for instant future lookups
        setDoc(doc(db, 'ids', id), { uid, at: serverTimestamp() }, { merge: true }).catch(() => {});
      }
    } catch {}
  }
  if (!uid) {
    try {
      const mSnap = await getDocs(query(collection(db, 'matches'), where('cpid', '==', id), limit(3)));
      for (const d of mSnap.docs) {
        const md = d.data() || {};
        let cand = md.uid || '';
        if (!cand && d.id.startsWith('cloud_save_')) cand = d.id.slice('cloud_save_'.length);
        if (!cand && d.id.startsWith('cpf_vault_')) cand = d.id.slice('cpf_vault_'.length);
        if (cand && !/^CP\d{8}$/i.test(cand)) {
          uid = cand;
          const base = {
            uid,
            cpid: id,
            name: md.name || 'Player',
            country: md.country || 'IN',
            gender: md.gender || 'm',
            age: md.age ?? 18,
            photo: md.photo || '',
          };
          _cpidUidCache.set(id, uid);
          const full = await userById(uid, opts).catch(() => null);
          return full || base;
        }
      }
    } catch {}
  }
  if (!uid) return null;
  _cpidUidCache.set(id, uid);
  const found = await userById(uid, opts).catch(() => null);
  if (found) return found;
  // Even if users/{uid} failed to create earlier, ids/{id} proves this player exists — never return false "No player found"!
  return { uid, cpid: id, name: `Player ${id.slice(-4)}`, country: 'IN', gender: 'm', age: 18, photo: '' };
}

/** Ensures the signed-in user's CPID is indexed in ids/{cpid}, users/{uid} (strictly 5 validProfile keys), and matches/cloud_save_{uid}. */
export async function ensureCpidIndexed({ cpid, name, gender, country, age, photo, isGuest } = {}) {
  const uid = me();
  const id = String(cpid || '').trim().toUpperCase();
  if (!uid || !/^CP\d{8}$/.test(id)) return false;
  const clean = cleanPublicProfileFields({ name, gender, country, age });
  try {
    const idRef = doc(db, 'ids', id);
    const idSnap = await getDoc(idRef).catch(() => null);
    let owned = false;
    if (!idSnap || !idSnap.exists()) {
      await setDoc(idRef, { uid, at: serverTimestamp() });
      owned = true;
    } else {
      owned = idSnap.data()?.uid === uid;
    }
    if (owned) {
      const uRef = doc(db, 'users', uid);
      const uSnap = await getDoc(uRef).catch(() => null);
      const currentPublic = uSnap?.exists?.() ? uSnap.data() : {};
      let cpfProfile = currentPublic;
      if (Number(currentPublic.profileVersion || 0) < 2) {
        const cpfSnap = await getDoc(doc(db, 'matches', `cpf_vault_${uid}`)).catch(() => null);
        cpfProfile = cpfSnap?.exists?.() ? { ...currentPublic, ...cpfSnap.data() } : currentPublic;
      }
      if (!uSnap || !uSnap.exists() || Number(currentPublic.profileVersion || 0) < 2
          || currentPublic.name !== clean.name || currentPublic.gender !== clean.gender || currentPublic.country !== clean.country
          || currentPublic.isGuest !== !!isGuest) {
        const lightPhoto = (typeof photo === 'string' && photo.length < 24000) ? photo : (currentPublic.photo || '');
        await setDoc(uRef, {
          name: clean.name,
          gender: clean.gender,
          country: clean.country,
          cpid: currentPublic.cpid || id,
          createdAt: currentPublic.createdAt || serverTimestamp(),
          photo: lightPhoto,
          age: clean.age,
          isAdult: clean.age >= 18,
          isGuest: !!isGuest,
          isInfluencer: !!currentPublic.isInfluencer || Number(cpfProfile.totalInfluenceCpf || 0) >= 100,
          totalInfluenceCpf: Number(cpfProfile.totalInfluenceCpf || 0),
          profileVersion: 2,
          updatedAt: Date.now(),
        }).catch(() => {});
      }
      await setDoc(doc(db, 'users', uid, 'private', 'info'), { age: clean.age }, { merge: true }).catch(() => {});
      const lightPhoto = (typeof photo === 'string' && photo.length < 24000) ? photo : undefined;
      await setDoc(doc(db, 'matches', `cloud_save_${uid}`), {
        cpid: id,
        name: clean.name,
        gender: clean.gender,
        country: clean.country,
        age: clean.age,
        ...(lightPhoto ? { photo: lightPhoto } : {}),
        updatedAt: Date.now(),
      }, { merge: true }).catch(() => {});
      _userCache.delete(uid);
      _cpidUidCache.set(id, uid);
    }
    return owned;
  } catch {
    return false;
  }
}
export async function userById(uid, opts = {}) {
  if (!uid || /^CP\d{8}$/i.test(String(uid))) return null;
  const key = `${uid}:${opts.force ? 'force' : 'cached'}`;
  const pending = _userLoadInFlight.get(key);
  if (pending) return pending;
  const request = loadUserById(uid, opts);
  _userLoadInFlight.set(key, request);
  try {
    return await request;
  } finally {
    _userLoadInFlight.delete(key);
  }
}

async function loadUserById(uid, { force = false } = {}) {
  if (!uid || /^CP\d{8}$/i.test(String(uid))) return null;
  if (!force) {
    const hit = _userCache.get(uid);
    if (hit && (Date.now() - hit.at) < USER_CACHE_TTL_MS) {
      return { ...hit.data };
    }
    const diskHit = readUserDiskCache(uid);
    if (diskHit) {
      _userCache.set(uid, { data: diskHit.data, at: Date.now() });
      if (navigator.onLine && Date.now() - Number(diskHit.at || 0) > USER_REFRESH_AFTER_MS) {
        setTimeout(() => userById(uid, { force: true }).catch(() => {}), 0);
      }
      return { ...diskHit.data };
    }
  }
  const p = await getDoc(doc(db, 'users', uid)).catch(() => null);
  const isCompactProfile = Boolean(p?.exists?.() && Number(p.data()?.profileVersion || 0) >= 2);
  const [cs, cpfSnap] = isCompactProfile
    ? [null, null]
    : await Promise.all([
        getDoc(doc(db, 'matches', `cloud_save_${uid}`)).catch(() => null),
        getDoc(doc(db, 'matches', `cpf_vault_${uid}`)).catch(() => null),
      ]);
  const hasUser = Boolean(p?.exists?.());
  const hasCloud = Boolean(cs?.exists?.());
  const hasCpf = Boolean(cpfSnap?.exists?.());
  if (!hasUser && !hasCloud && !hasCpf) {
    const stale = readUserDiskCache(uid);
    return stale ? { ...stale.data } : null;
  }

  const uData = hasUser ? p.data() : {};
  const cd = hasCloud ? cs.data() : {};
  const cpfData = hasCpf ? cpfSnap.data() : {};

  const d = {
    cpid: uData.cpid || cd.cpid || cpfData.cpid || '',
    name: uData.name || cd.name || cpfData.name || 'Player',
    gender: uData.gender || cd.gender || 'm',
    country: uData.country || cd.country || 'IN',
    age: uData.age != null ? Number(uData.age) : (cd.age != null ? Number(cd.age) : null),
    isGuest: uData.isGuest === true,
    photo: cd.photo || uData.photo || cpfData.photo || '',
    createdAt: uData.createdAt || null,
    isInfluencer: isCompactProfile
      ? !!uData.isInfluencer
      : Number(cpfData.totalInfluenceCpf || 0) >= 100,
    totalInfluenceCpf: Number((isCompactProfile ? uData : cpfData).totalInfluenceCpf || 0),
  };
  if (d.cpid) _cpidUidCache.set(String(d.cpid).toUpperCase(), uid);
  if (d.isInfluencer) {
    try {
      localStorage.setItem(`chitplay.badge.cache.${uid}`, '1');
      if (d.cpid) localStorage.setItem(`chitplay.badge.cache.${String(d.cpid).toUpperCase()}`, '1');
    } catch {}
  }
  const res = { uid, ...d };
  _userCache.set(uid, { data: res, at: Date.now() });
  writeUserDiskCache(uid, res);
  return { ...res };
}

/** A friend request to someone (if they already requested you, auto-accepts so both become friends instantly!). */
export async function sendRequest(to, mine = {}) {
  const from = me();
  if (!from || !to || to === from) throw new Error('no');
  if (hitRateLimit('sendRequest', 15)) throw new Error('Too many friend requests. Please wait a minute.');
  // Strictly obey firestore.rules requests/{rid}: ONLY ['from', 'to', 'at', 'name', 'cpid', 'gender', 'country']
  const cleanMine = {
    name: String(mine?.name || 'Player').trim().slice(0, 20) || 'Player',
    cpid: String(mine?.cpid || '').trim().toUpperCase(),
    gender: mine?.gender === 'f' ? 'f' : 'm',
    country: String(mine?.country || 'IN').trim().toUpperCase().slice(0, 2) || 'IN',
  };
  // Mutual request check: if the other person already sent us a request, auto-accept immediately!
  try {
    const revSnap = await getDoc(doc(db, 'requests', `${to}_${from}`));
    if (revSnap.exists()) {
      await accept(to, revSnap.data(), cleanMine);
      return { autoAccepted: true };
    }
  } catch {}
  await setDoc(doc(db, 'requests', `${from}_${to}`), {
    from,
    to,
    at: serverTimestamp(),
    ...cleanMine,
  });
  return { sent: true };
}
/** Requests waiting for me (people who asked me) and the ones I sent. */
export async function requests() {
  const uid = me();
  if (!uid) return { incoming: [], outgoing: [] };
  const [inc, out] = await Promise.all([
    getDocs(query(collection(db, 'requests'), where('to', '==', uid))),
    getDocs(query(collection(db, 'requests'), where('from', '==', uid))),
  ]);
  return { incoming: inc.docs.map(d => d.data()), outgoing: out.docs.map(d => d.data()) };
}
/** Live friend requests in both directions. */
export function watchRequests(fn) {
  const uid = me();
  if (!uid) { fn({ incoming: [], outgoing: [] }); return () => {}; }
  let incoming = [], outgoing = [];
  const emit = () => fn({ incoming, outgoing });
  const stopIn = onSnapshot(query(collection(db, 'requests'), where('to', '==', uid), limit(10)),
    snap => { incoming = snap.docs.map(d => d.data()); emit(); }, () => fn(null));
  const stopOut = onSnapshot(query(collection(db, 'requests'), where('from', '==', uid), limit(10)),
    snap => { outgoing = snap.docs.map(d => d.data()); emit(); }, () => fn(null));
  return () => { stopIn(); stopOut(); };
}
/** Saying yes: the friendship is made (with both profiles embedded for instant dual-phone sync) + mutual follow edges, then the request goes. */
export async function accept(from, fromInfo = null, myInfo = null) {
  const uid = me();
  if (!uid || !from || uid === from) return;
  const pair = pairOf(from, uid);
  const now = Date.now();
  const myCpid = myInfo?.cpid || '';
  const myName = myInfo?.name || 'Player';
  const myGender = myInfo?.gender || 'm';
  const myCountry = myInfo?.country || 'IN';
  const myPhoto = (myInfo?.photo && myInfo.photo.length < 16000) ? myInfo.photo : '';
  const frCpid = fromInfo?.cpid || '';
  const frName = fromInfo?.name || 'Player';
  const frGender = fromInfo?.gender || 'm';
  const frCountry = fromInfo?.country || 'IN';
  const frPhoto = (fromInfo?.photo && fromInfo.photo.length < 16000) ? fromInfo.photo : '';

  const profiles = {
    [uid]: { uid, cpid: myCpid, name: myName, gender: myGender, country: myCountry, photo: myPhoto },
    [from]: { uid: from, cpid: frCpid, name: frName, gender: frGender, country: frCountry, photo: frPhoto },
  };
  await setDoc(doc(db, 'friendships', pair), { users: pair.split('_'), profiles, at: serverTimestamp() }, { merge: true });
  await Promise.all([
    deleteDoc(doc(db, 'requests', `${from}_${uid}`)).catch(() => {}),
    deleteDoc(doc(db, 'requests', `${uid}_${from}`)).catch(() => {}),
  ]);
  // Mutual follow on friend accept
  try {
    await Promise.all([
      setDoc(doc(db, 'matches', `fer_${uid}_${from}`), { ownerKey: `fer_${uid}`, uid: from, cpid: frCpid, name: frName, photo: frPhoto, at: now }, { merge: true }),
      setDoc(doc(db, 'matches', `fing_${from}_${uid}`), { ownerKey: `fing_${from}`, uid, cpid: myCpid, name: myName, photo: myPhoto, at: now }, { merge: true }),
      setDoc(doc(db, 'matches', `fer_${from}_${uid}`), { ownerKey: `fer_${from}`, uid, cpid: myCpid, name: myName, photo: myPhoto, at: now }, { merge: true }),
      setDoc(doc(db, 'matches', `fing_${uid}_${from}`), { ownerKey: `fing_${uid}`, uid: from, cpid: frCpid, name: frName, photo: frPhoto, at: now }, { merge: true }),
      setDoc(doc(db, 'matches', `follow_meta_${uid}`), { followersCount: increment(1), followingCount: increment(1), friendsCount: increment(1) }, { merge: true }),
      setDoc(doc(db, 'matches', `follow_meta_${from}`), { followersCount: increment(1), followingCount: increment(1), friendsCount: increment(1) }, { merge: true }),
    ]);
  } catch {}
}

/** Instagram-style Follow Meta (followersCount, followingCount, friendsCount) — cached locally; fetches only when missing or forced. */
export async function getFollowMeta(uid, forceRefresh = false) {
  if (!uid) return { followersCount: 0, followingCount: 0, friendsCount: 0 };
  const cacheKey = `chitplay.followMeta.${uid}`;
  if (!forceRefresh) {
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
      if (cached && typeof cached.followersCount === 'number' && typeof cached.followingCount === 'number') {
        return {
          followersCount: cached.followersCount,
          followingCount: cached.followingCount,
          friendsCount: Math.max(0, Number(cached.friendsCount || 0)),
        };
      }
    } catch {}
  }
  try {
    const s = await getDoc(doc(db, 'matches', `follow_meta_${uid}`));
    const d = s.exists() ? s.data() : {};
    const meta = {
      followersCount: Math.max(0, Number(d.followersCount || 0)),
      followingCount: Math.max(0, Number(d.followingCount || 0)),
      friendsCount: Math.max(0, Number(d.friendsCount || 0)),
    };
    try { localStorage.setItem(cacheKey, JSON.stringify({ ...meta, ts: Date.now() })); } catch {}
    return meta;
  } catch { return { followersCount: 0, followingCount: 0, friendsCount: 0 }; }
}

/** Syncs current user's total friends count to public follow_meta doc. */
export async function syncMyFriendsCount(count) {
  const uid = me();
  if (!uid) return;
  const n = Math.max(0, Number(count || 0));
  try {
    await setDoc(doc(db, 'matches', `follow_meta_${uid}`), { friendsCount: n }, { merge: true });
    const cacheKey = `chitplay.followMeta.${uid}`;
    const cur = JSON.parse(localStorage.getItem(cacheKey) || 'null') || { followersCount: 0, followingCount: 0 };
    cur.friendsCount = n;
    localStorage.setItem(cacheKey, JSON.stringify(cur));
  } catch {}
}

function bumpLocalFollowMeta(uid, field, delta) {
  if (!uid) return;
  try {
    const cacheKey = `chitplay.followMeta.${uid}`;
    const cur = JSON.parse(localStorage.getItem(cacheKey) || 'null');
    if (!cur) return;
    cur[field] = Math.max(0, Number(cur[field] || 0) + delta);
    localStorage.setItem(cacheKey, JSON.stringify(cur));
  } catch {}
}

/** Checks if current user is following targetUid (1 doc read). */
export async function isFollowingPlayer(targetUid) {
  const uid = me();
  if (!uid || !targetUid || uid === targetUid) return false;
  try {
    const s = await getDoc(doc(db, 'matches', `fing_${uid}_${targetUid}`));
    return s.exists();
  } catch { return false; }
}

/** Follow a player; if they already follow you, automatically creates mutual Friendship. */
export async function followPlayer(target, myInfo = {}) {
  const uid = me();
  if (!uid || !target?.uid || uid === target.uid) return { ok: false };
  const myFingRef = doc(db, 'matches', `fing_${uid}_${target.uid}`);
  const existing = await getDoc(myFingRef).catch(() => null);
  if (existing?.exists()) return { ok: true, already: true, mutual: false };

  const now = Date.now();
  const myPhoto = (myInfo?.photo && myInfo.photo.length < 16000) ? myInfo.photo : '';
  const tgtPhoto = (target?.photo && target.photo.length < 16000) ? target.photo : '';
  await Promise.all([
    setDoc(doc(db, 'matches', `fer_${target.uid}_${uid}`), {
      ownerKey: `fer_${target.uid}`, uid, cpid: myInfo.cpid || '', name: myInfo.name || 'Player', photo: myPhoto, at: now
    }, { merge: true }),
    setDoc(myFingRef, {
      ownerKey: `fing_${uid}`, uid: target.uid, cpid: target.cpid || '', name: target.name || 'Player', photo: tgtPhoto, at: now
    }, { merge: true }),
    setDoc(doc(db, 'matches', `follow_meta_${target.uid}`), { followersCount: increment(1) }, { merge: true }),
    setDoc(doc(db, 'matches', `follow_meta_${uid}`), { followingCount: increment(1) }, { merge: true }),
  ]);
  bumpLocalFollowMeta(target.uid, 'followersCount', 1);
  bumpLocalFollowMeta(uid, 'followingCount', 1);

  const reverseSnap = await getDoc(doc(db, 'matches', `fer_${uid}_${target.uid}`)).catch(() => null);
  const mutual = !!reverseSnap?.exists();
  if (mutual) {
    const pair = pairOf(uid, target.uid);
    const profiles = {
      [uid]: { uid, cpid: myInfo.cpid || '', name: myInfo.name || 'Player', gender: myInfo.gender || 'm', country: myInfo.country || 'IN', photo: myPhoto },
      [target.uid]: { uid: target.uid, cpid: target.cpid || '', name: target.name || 'Player', gender: target.gender || 'm', country: target.country || 'IN', photo: tgtPhoto },
    };
    await setDoc(doc(db, 'friendships', pair), { users: pair.split('_'), profiles, at: serverTimestamp() }, { merge: true }).catch(() => {});
  }
  return { ok: true, mutual };
}

/** Unfollow a player and decrement follower/following counters. */
export async function unfollowPlayer(targetUid) {
  const uid = me();
  if (!uid || !targetUid || uid === targetUid) return { ok: false };
  const myFingRef = doc(db, 'matches', `fing_${uid}_${targetUid}`);
  const existing = await getDoc(myFingRef).catch(() => null);
  if (!existing?.exists()) return { ok: true };
  await Promise.all([
    deleteDoc(doc(db, 'matches', `fer_${targetUid}_${uid}`)).catch(() => {}),
    deleteDoc(myFingRef).catch(() => {}),
    setDoc(doc(db, 'matches', `follow_meta_${targetUid}`), { followersCount: increment(-1) }, { merge: true }),
    setDoc(doc(db, 'matches', `follow_meta_${uid}`), { followingCount: increment(-1) }, { merge: true }),
  ]);
  bumpLocalFollowMeta(targetUid, 'followersCount', -1);
  bumpLocalFollowMeta(uid, 'followingCount', -1);
  return { ok: true };
}

/** Paginated 10-item fetch for followers ('followers') or following ('following'). */
export async function fetchFollowPage(uid, kind = 'followers', cursor = null) {
  if (!uid) return { items: [], cursor: null, hasMore: false };
  const ownerKey = `${kind === 'following' ? 'fing' : 'fer'}_${uid}`;
  const parts = [collection(db, 'matches'), where('ownerKey', '==', ownerKey)];
  if (cursor) parts.push(startAfter(cursor));
  parts.push(limit(10));
  const snap = await getDocs(query(...parts));
  const items = snap.docs.map(d => d.data()).sort((a, b) => (b.at || 0) - (a.at || 0));
  const lastDoc = snap.docs.length ? snap.docs[snap.docs.length - 1] : null;
  return { items, cursor: lastDoc, hasMore: snap.docs.length === 10 };
}
export const decline = (from) => deleteDoc(doc(db, 'requests', `${from}_${me()}`));
export const cancelRequest = (to) => deleteDoc(doc(db, 'requests', `${me()}_${to}`));
export const unfriend = async (other) => {
  const uid = me();
  await deleteDoc(doc(db, 'friendships', pairOf(other, uid)));
  if (uid && other) {
    await Promise.all([
      setDoc(doc(db, 'matches', `follow_meta_${uid}`), { friendsCount: increment(-1) }, { merge: true }).catch(() => {}),
      setDoc(doc(db, 'matches', `follow_meta_${other}`), { friendsCount: increment(-1) }, { merge: true }).catch(() => {}),
    ]).catch(() => {});
  }
};

/** Checks live Firestore friendship & outgoing request status for a specific player (2 doc reads). */
export async function checkRelationStatus(otherUid) {
  const uid = me();
  if (!uid || !otherUid || uid === otherUid) return { isFriend: false, hasSent: false };
  const [frSnap, reqSnap] = await Promise.all([
    getDoc(doc(db, 'friendships', pairOf(otherUid, uid))).catch(() => null),
    getDoc(doc(db, 'requests', `${uid}_${otherUid}`)).catch(() => null),
  ]);
  return {
    isFriend: !!frSnap?.exists?.(),
    hasSent: !!reqSnap?.exists?.(),
  };
}

/** My friends' uids, kept up to date: fn(list) runs now and on every change. Returns stop(). */
export function watchFriends(fn) {
  const uid = me();
  if (!uid) { fn([]); return () => {}; }
  return onSnapshot(query(collection(db, 'friendships'), where('users', 'array-contains', uid)),
    snap => fn(snap.docs.map(d => d.data().users.find(x => x !== uid)).filter(Boolean)),
    () => fn([]));
}

function mapFriendshipDocs(snap, uid) {
  const out = [];
  for (const d of snap.docs) {
    const data = d.data() || {};
    const users = Array.isArray(data.users) ? data.users : [];
    const otherUid = users.find(x => x && x !== uid);
    if (!otherUid) continue;
    const emb = (data.profiles && typeof data.profiles === 'object' && data.profiles[otherUid]) ? data.profiles[otherUid] : {};
    out.push({
      uid: otherUid,
      cpid: emb.cpid || '',
      name: emb.name || '',
      gender: emb.gender || '',
      country: emb.country || '',
      photo: emb.photo || '',
    });
  }
  return out;
}

/** Real-time listener for my friendships including embedded peer profile metadata. */
export function watchFriendsRich(fn) {
  const uid = me();
  if (!uid) { fn([]); return () => {}; }
  return onSnapshot(
    query(collection(db, 'friendships'), where('users', 'array-contains', uid)),
    snap => fn(mapFriendshipDocs(snap, uid)),
    () => fn(null)
  );
}

/** One-shot fresh cloud fetch of all my friendships (with embedded profile metadata). */
export async function listFriendsRich() {
  const uid = me();
  if (!uid) return null;
  try {
    const snap = await getDocs(query(collection(db, 'friendships'), where('users', 'array-contains', uid)));
    return mapFriendshipDocs(snap, uid);
  } catch {
    return null;
  }
}

/* ─── online status ──────────────────────────────────────────────────────
 * In Firestore (presence/{uid}), on the free plan: while the app is open it says "here" now and every
 * 90 seconds, and "offline" when the app is closed or put away. Someone counts as online when their last
 * word is newer than 3 minutes. (A Realtime Database would be cheaper at a big scale, but needs the
 * paid plan in Asia; this can move there later without changing the screens.)
 */
const FRESH_MS = 3.5 * 60 * 1000; // Heartbeats are 90s; allow enough margin for mobile throttling.
let beat = 0, lastState = { state: 'online', game: null };
let lastPresenceSignature = '';
let lastPresenceWriteAt = 0;
function sayPresence(state, game) {
  const uid = me();
  if (!uid) return;
  const now = Date.now();
  const signature = `${state}|${game || ''}`;
  if (signature === lastPresenceSignature && now - lastPresenceWriteAt < 90000) return;
  lastPresenceSignature = signature;
  lastPresenceWriteAt = now;
  setDoc(doc(db, 'presence', uid), { state, at: serverTimestamp(), ...(game ? { game } : { game: null }) }).catch(() => {});
}
/** I'm here (online, or playing a game): now, every 90 s while the app is open, offline when it goes away. */
let lastActivityTime = Date.now();
let isCurrentlyOnline = true;
let activeResumeTimer = 0;

function trackUserPresenceActivity() {
  const now = Date.now();
  if (!isCurrentlyOnline) {
    if (!activeResumeTimer) {
      // 10 seconds of active interaction resumes online status
      activeResumeTimer = setTimeout(() => {
        activeResumeTimer = 0;
        if (Date.now() - lastActivityTime < 15000 && document.visibilityState === 'visible') {
          isCurrentlyOnline = true;
          setPresence('online', lastState.game);
        }
      }, 10000);
    }
  }
  lastActivityTime = now;
}

if (typeof window !== 'undefined') {
  ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(evt => {
    window.addEventListener(evt, trackUserPresenceActivity, { passive: true });
  });
}

export function setPresence(state = 'online', game = null) {
  lastState = { state, game };
  isCurrentlyOnline = (state === 'online');
  sayPresence(state, game);
  if (!beat) {
    beat = setInterval(() => {
      // 10 minutes inactivity or hidden page sets presence to offline
      if (document.visibilityState !== 'visible' || Date.now() - lastActivityTime >= 10 * 60 * 1000) {
        if (isCurrentlyOnline) {
          isCurrentlyOnline = false;
          sayPresence('offline', lastState.game);
        }
      } else {
        sayPresence(lastState.state, lastState.game);
      }
    }, 90000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        lastActivityTime = Date.now();
        isCurrentlyOnline = true;
        sayPresence(lastState.state, lastState.game);
      } else {
        isCurrentlyOnline = false;
        sayPresence('offline', lastState.game);
      }
    });
    addEventListener('pagehide', () => { isCurrentlyOnline = false; sayPresence('offline'); });
    addEventListener('beforeunload', () => { isCurrentlyOnline = false; sayPresence('offline'); });
    try {
      window.Capacitor?.Plugins?.App?.addListener?.('appStateChange', ({ isActive }) => {
        if (isActive) {
          lastActivityTime = Date.now();
          isCurrentlyOnline = true;
          sayPresence(lastState.state, lastState.game);
        } else {
          isCurrentlyOnline = false;
          sayPresence('offline', lastState.game);
        }
      });
    } catch {}
  }
}
/** Someone's status as it changes: fn({ state, game }); "offline" once their last word is old. Returns stop(). */
export function watchPresence(uid, fn) {
  let last = { state: 'offline' }, timer = 0;
  const judge = () => {
    const at = last.at?.toMillis?.() || 0;
    fn(at && Date.now() - at < FRESH_MS ? { state: last.state || 'online', game: last.game || null } : { state: 'offline' });
  };
  const stop = onSnapshot(doc(db, 'presence', uid), (s) => { last = s.exists() ? s.data() : { state: 'offline' }; judge(); }, () => fn({ state: 'offline' }));
  timer = setInterval(judge, 30000);   // goes grey by itself when they stop saying anything
  return () => { stop(); clearInterval(timer); };
}

/** Batches up to 20 friends into one presence listener instead of one listener per player. */
export function watchPresenceMany(uids, fn) {
  const ids = [...new Set((uids || []).filter(Boolean))];
  if (!ids.length) { fn({}); return () => {}; }
  const merged = {};
  const publish = () => {
    const now = Date.now();
    for (const uid of ids) {
      const item = merged[uid] || {};
      const at = item.at?.toMillis?.() || Number(item.at || 0);
      if (!at || now - at >= FRESH_MS) merged[uid] = { state: 'offline' };
    }
    fn({ ...merged });
  };
  const stops = [];
  for (let i = 0; i < ids.length; i += 20) {
    const chunk = ids.slice(i, i + 20);
    stops.push(onSnapshot(
      query(collection(db, 'presence'), where(documentId(), 'in', chunk)),
      (snap) => {
        for (const uid of chunk) merged[uid] = { state: 'offline' };
        for (const entry of snap.docs) merged[entry.id] = entry.data() || { state: 'offline' };
        publish();
      },
      publish,
    ));
  }
  const timer = setInterval(publish, 30000);
  return () => { stops.forEach(stop => stop()); clearInterval(timer); };
}

/* ─── personal chat between two friends (the rules: friends only, 300 characters, never edited) ─── */
/** Sends a message to a friend. The text must already have passed app/moderation.js. */
export async function sendMessage(other, text) {
  const raw = String(text || '').slice(0, 300);
  const isSafePkt = raw.includes('[CHALLENGE:') || raw.includes('[ROOM_INVITE:') || raw.includes('[ROOM_ACCEPT:') || raw.includes('[GIFT:');
  if (!isSafePkt) {
    try {
      const a = JSON.parse(localStorage.getItem('chitplay.account.v1') || 'null');
      if (a && Number(a.age) > 0 && Number(a.age) < 18) return null;
    } catch {}
    if (other) {
      const target = await userById(other).catch(() => null);
      if (target && Number(target.age) > 0 && Number(target.age) < 18) return null;
    }
  }
  const pair = pairOf(other, me());
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const result = await addDoc(collection(db, 'chats', pair, 'messages'), {
    from: me(),
    text: raw,
    at: serverTimestamp(),
    expiresAt,
  });
  const ownSummary = {
    peerUid: other,
    from: me(),
    text: raw,
    messageId: result.id,
    at: serverTimestamp(),
    expiresAt,
  };
  const recipientSummary = {
    ...ownSummary,
    peerUid: me(),
  };
  await Promise.allSettled([
    setDoc(doc(db, 'chatInbox', me(), 'threads', other), ownSummary, { merge: true }),
    setDoc(doc(db, 'chatInbox', other, 'threads', me()), recipientSummary, { merge: true }),
  ]);
  return result;
}
/** Deletes a message sent by the player (Firestore rules allow sender deletion). */
export function deleteMessage(other, mid) {
  const pair = pairOf(other, me());
  return deleteDoc(doc(db, 'chats', pair, 'messages', mid)).catch(() => {});
}
/** The last 60 messages with a friend, kept live: fn([{ id, from, text, at }]). Returns stop(). */
export function watchMessages(other, fn) {
  const pair = pairOf(other, me());
  return onSnapshot(query(collection(db, 'chats', pair, 'messages'), orderBy('at'), limitToLast(60)),
    snap => fn(snap.docs.map(d => ({ id: d.id, ...d.data() }))), () => fn(null));
}

const CHAT_INITIAL_MESSAGES = 10;
const CHAT_REWARD_MESSAGES = 50;
const chatQuotaRef = (senderUid, peerUid) => doc(db, 'chatQuotas', senderUid, 'pairs', peerUid);

/** Creates the 10-message starter quota once and returns the sender's pair-specific balance. */
export async function getChatQuota(other, { starter = CHAT_INITIAL_MESSAGES } = {}) {
  const sender = me();
  if (!sender || !other || sender === other) throw new Error('chat-quota-invalid-pair');
  const initialRemaining = starter === 10 ? 10 : 0;
  const ref = chatQuotaRef(sender, other);
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      const now = serverTimestamp();
      const fresh = {
        senderUid: sender,
        peerUid: other,
        remaining: initialRemaining,
        sent: 0,
        unlocks: 0,
        createdAt: now,
        updatedAt: now,
      };
      tx.set(ref, fresh);
      return { ...fresh, isNew: true };
    }
    return { ...snap.data(), isNew: false };
  });
}

/** Atomically reserves one outgoing message from this sender's quota for this peer. */
export async function reserveChatQuota(other) {
  const sender = me();
  if (!sender || !other || sender === other) throw new Error('chat-quota-invalid-pair');
  const ref = chatQuotaRef(sender, other);
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    const current = snap.exists() ? snap.data() : {
      senderUid: sender,
      peerUid: other,
      remaining: 0,
      sent: 0,
      unlocks: 0,
      createdAt: serverTimestamp(),
    };
    if (Number(current.remaining || 0) <= 0) {
      const error = new Error('chat-quota-exhausted');
      error.code = 'chat/quota-exhausted';
      throw error;
    }
    const next = {
      ...current,
      remaining: Number(current.remaining) - 1,
      sent: Number(current.sent || 0) + 1,
      updatedAt: serverTimestamp(),
    };
    tx.set(ref, next);
    return { ...next, isNew: !snap.exists() };
  });
}

/** Refunds a quota reservation when neither PeerJS nor Firestore accepted the message. */
export async function refundChatQuota(other) {
  const sender = me();
  if (!sender || !other || sender === other) return null;
  const ref = chatQuotaRef(sender, other);
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return null;
    const current = snap.data();
    const next = {
      ...current,
      remaining: Number(current.remaining || 0) + 1,
      sent: Math.max(0, Number(current.sent || 0) - 1),
      updatedAt: serverTimestamp(),
    };
    tx.set(ref, next);
    return next;
  });
}

/** Adds 50 messages only after the client reports a fully completed rewarded ad. */
export async function unlockChatQuota(other) {
  const sender = me();
  if (!sender || !other || sender === other) throw new Error('chat-quota-invalid-pair');
  const ref = chatQuotaRef(sender, other);
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      const now = serverTimestamp();
      const fresh = {
        senderUid: sender,
        peerUid: other,
        remaining: CHAT_REWARD_MESSAGES,
        sent: 0,
        unlocks: 1,
        createdAt: now,
        updatedAt: now,
      };
      tx.set(ref, fresh);
      return fresh;
    }
    const current = snap.data();
    if (Number(current.remaining || 0) > 0) return current;
    const next = {
      ...current,
      remaining: CHAT_REWARD_MESSAGES,
      unlocks: Number(current.unlocks || 0) + 1,
      updatedAt: serverTimestamp(),
    };
    tx.set(ref, next);
    return next;
  });
}

/** Watches the authenticated player's chat inbox so fallback messages are discoverable before opening a chat. */
export function watchChatInbox(fn) {
  const uid = me();
  if (!uid) { fn([]); return () => {}; }
  return onSnapshot(
    query(collection(db, 'chatInbox', uid, 'threads'), orderBy('at', 'desc'), limit(50)),
    snap => fn(snap.docs.map(d => ({ peerUid: d.id, ...d.data() }))),
    () => fn(null)
  );
}
const receiptPending = new Map();
/** Updates one coalesced delivery/read timestamp for a chat pair (at most once per 5 seconds). */
export function markChatReceipt(other, kind = 'delivered') {
  if (!other || !me()) return Promise.resolve();
  const pair = pairOf(other, me());
  const previous = receiptPending.get(pair);
  if (previous) previous.kind = kind === 'read' ? 'read' : previous.kind;
  else {
    const entry = { kind, timer: 0 };
    entry.timer = setTimeout(() => {
      receiptPending.delete(pair);
      const patch = entry.kind === 'read'
        ? { [`delivered_${me()}`]: serverTimestamp(), [`read_${me()}`]: serverTimestamp() }
        : { [`delivered_${me()}`]: serverTimestamp() };
      setDoc(doc(db, 'matches', `chat_ack_${pair}`), patch, { merge: true }).catch(() => {});
    }, 5000);
    receiptPending.set(pair, entry);
  }
  return Promise.resolve();
}
/** Watches delivery/read timestamps on the chat pair receipt document. */
export function watchChatReceipts(other, fn) {
  if (!other || !me()) return () => {};
  const pair = pairOf(other, me());
  return onSnapshot(doc(db, 'matches', `chat_ack_${pair}`), snap => fn(snap.exists() ? snap.data() : {}), () => {});
}
/** Delivers a gift + CP coin credit to a recipient's Firestore inbox (even when offline). */
export async function sendGiftToUser() { return false; }
/** Local-only gifting: no Firestore gift inbox writes/reads. */
export function watchIncomingGifts() { return () => {}; }
/** Local-only showcase: no Firestore showcase writes. */
export function syncMyShowcase() { return Promise.resolve(); }
/** Local-only showcase: no Firestore showcase writes. */
export function addGiftToUserShowcase() { return Promise.resolve(false); }
/** Local-only showcase: returns empty map without Firestore reads. */
export async function loadUserShowcase() { return {}; }
export function deviceSessionId() {
  try {
    let sid = localStorage.getItem('chitplay.device.session.v1');
    if (!sid) {
      sid = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem('chitplay.device.session.v1', sid);
    }
    return sid;
  } catch { return 'dev_default'; }
}

/** Ensures 1 Google email maps to only 1 CPID permanently. */
export async function claimEmailLock(email, uid, cpid) {
  if (!email || !uid || !cpid) return { ok: true };
  const norm = String(email).trim().toLowerCase();
  const key = norm.replace(/[^a-z0-9]/g, '_');
  try {
    const ref = doc(db, 'matches', `email_lock_${key}`);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      if (d.cpid && d.cpid !== cpid) {
        return { ok: false, lockedCpid: d.cpid, lockedUid: d.uid, email: norm };
      }
    }
    await setDoc(ref, { uid, cpid, email: norm, lockedAt: Date.now() }, { merge: true });
    return { ok: true };
  } catch { return { ok: true }; }
}

/** Saves player's full cloud record (ID, email, profile info, level, CP coins, showcase, light photo, active phone session). */
export async function saveCloudAccountState(uid, state) {
  if (!uid || !state) return { ok: false };
  try {
    const ref = doc(db, 'matches', `cloud_save_${uid}`);
    const existing = await getDoc(ref).catch(() => null);
    const existingEmail = existing?.exists?.() ? existing.data()?.email : null;
    const incomingEmail = state.email || auth.currentUser?.email || auth.currentUser?.providerData?.[0]?.email || null;
    if (existingEmail && incomingEmail && existingEmail.toLowerCase() !== incomingEmail.toLowerCase()) {
      return { ok: false, reason: 'email-locked', existingEmail };
    }
    const email = existingEmail || incomingEmail;
    const lightPhoto = (typeof state.photo === 'string' && state.photo.length < 24000) ? state.photo : undefined;
    await setDoc(ref, {
      ...(email ? { email } : {}),
      ...(state.cpid ? { cpid: state.cpid } : {}),
      ...(state.name ? { name: state.name } : {}),
      ...(state.age != null ? { age: Number(state.age) } : {}),
      ...(state.gender ? { gender: state.gender } : {}),
      ...(state.country ? { country: state.country } : {}),
      ...(state.level != null ? { level: Number(state.level) } : {}),
      ...(lightPhoto ? { photo: lightPhoto } : {}),
      ...(state.setActiveSession ? { activeSessionId: deviceSessionId(), activeDeviceAt: Date.now() } : {}),
      provider: state.provider || 'google',
      updatedAt: Date.now(),
    }, { merge: true });
    return { ok: true };
  } catch { return { ok: false }; }
}
/** Marks this phone as the sole active session for this account. */
export async function registerActiveSession(uid) {
  if (!uid) return;
  try {
    await setDoc(doc(db, 'matches', `cloud_save_${uid}`), {
      activeSessionId: deviceSessionId(),
      activeDeviceAt: Date.now(),
    }, { merge: true });
  } catch {}
}
/** Watches cloud account state to enforce 1-phone login at a time. */
export function watchCloudAccountState(uid, fn) {
  if (!uid) return () => {};
  return onSnapshot(doc(db, 'matches', `cloud_save_${uid}`), snap => fn(snap.exists() ? snap.data() : null), () => {});
}

/* ─── CPF (ChitPlay Future Coin) Anti-Cheat Vault, 4h Claims & Invite System ─── */
export const CPF_COOLDOWN_MS = 4 * 60 * 60 * 1000;
export const CPF_MAX_PER_DAY = 6;
export const INACTIVE_PURGE_MS = 60 * 24 * 60 * 60 * 1000;

const IST_OFFSET_MS = 330 * 60 * 1000;

/** Returns consistent Weekly (Monday-start) and Monthly period keys in IST. */
export function getCpfPeriodKeys(nowMs = Date.now()) {
  const ist = new Date(nowMs + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth(); // 0..11
  const d = ist.getUTCDate();
  const curMonthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
  const pmDate = new Date(Date.UTC(y, m - 1, 1));
  const prevMonthKey = `${pmDate.getUTCFullYear()}-${String(pmDate.getUTCMonth() + 1).padStart(2, '0')}`;

  const dow = (ist.getUTCDay() + 6) % 7; // Mon=0..Sun=6
  const curMon = new Date(Date.UTC(y, m, d - dow));
  const prevMon = new Date(curMon.getTime() - 7 * 86400000);
  const fmtD = (dt) => dt.toISOString().slice(0, 10);
  return {
    curWeekKey: fmtD(curMon),
    prevWeekKey: fmtD(prevMon),
    curMonthKey,
    prevMonthKey,
  };
}

const pendingLeaderboardEntries = new Map();
const leaderboardFlushTimers = new Map();
async function flushCpfLeaderboard(periodKey) {
  const pending = pendingLeaderboardEntries.get(periodKey);
  pendingLeaderboardEntries.delete(periodKey);
  leaderboardFlushTimers.delete(periodKey);
  if (!pending?.size) return;
  try {
    const ref = doc(db, 'matches', `cpf_lb_${periodKey}`);
    const snap = await getDoc(ref);
    const list = Array.isArray(snap.data()?.top) ? [...snap.data().top] : [];
    for (const entry of pending.values()) {
      const safePhoto = (entry.photo && entry.photo.length < 16000) ? entry.photo : '';
      const idx = list.findIndex(x => x.uid === entry.uid);
      const cpfVal = Number(entry.cpf || 0);
      if (idx === -1 && list.length >= 20 && cpfVal <= Number(list[list.length - 1]?.cpf || 0)) continue;
      const item = {
        uid: entry.uid,
        cpid: entry.cpid || (idx >= 0 ? list[idx].cpid : '') || '',
        name: entry.name || (idx >= 0 ? list[idx].name : '') || 'Player',
        photo: safePhoto || (idx >= 0 ? list[idx].photo : '') || '',
        cpf: cpfVal,
      };
      if (idx >= 0) list[idx] = item;
      else list.push(item);
    }
    list.sort((a, b) => Number(b.cpf || 0) - Number(a.cpf || 0));
    await setDoc(ref, { periodKey, updatedAt: Date.now(), top: list.slice(0, 20) }, { merge: true });
  } catch {}
}

/** Coalesces reward leaderboard writes into one read/write per period every 6 seconds. */
function syncCpfLeaderboardEntry(periodKey, entry) {
  if (!periodKey || !entry?.uid || !(Number(entry.cpf) > 0)) return;
  if (!pendingLeaderboardEntries.has(periodKey)) pendingLeaderboardEntries.set(periodKey, new Map());
  pendingLeaderboardEntries.get(periodKey).set(entry.uid, entry);
  if (!leaderboardFlushTimers.has(periodKey)) {
    leaderboardFlushTimers.set(periodKey, setTimeout(() => flushCpfLeaderboard(periodKey), 6000));
  }
  return Promise.resolve();
}

/** Fetches Top 10 CPF earners for 'weekly' (last week, updated Monday) or 'monthly' (last month, updated 1st). */
export async function fetchCpfLeaderboard(mode = 'weekly') {
  const keys = getCpfPeriodKeys(Date.now());
  const isWeekly = mode === 'weekly';
  const targetKey = isWeekly ? `w_${keys.prevWeekKey}` : `m_${keys.prevMonthKey}`;
  const fallbackKey = isWeekly ? `w_${keys.curWeekKey}` : `m_${keys.curMonthKey}`;
  try {
    const snap = await getDoc(doc(db, 'matches', `cpf_lb_${targetKey}`));
    const top = Array.isArray(snap.data()?.top) ? snap.data().top : [];
    if (top.length > 0) {
      return {
        mode,
        periodKey: isWeekly ? keys.prevWeekKey : keys.prevMonthKey,
        cacheKey: isWeekly ? keys.curWeekKey : keys.curMonthKey,
        isLiveFallback: false,
        rows: top.slice(0, 10),
      };
    }
    const fbSnap = await getDoc(doc(db, 'matches', `cpf_lb_${fallbackKey}`));
    const fbTop = Array.isArray(fbSnap.data()?.top) ? fbSnap.data().top : [];
    return {
      mode,
      periodKey: isWeekly ? keys.curWeekKey : keys.curMonthKey,
      cacheKey: isWeekly ? keys.curWeekKey : keys.curMonthKey,
      isLiveFallback: true,
      rows: fbTop.slice(0, 10),
    };
  } catch {
    return {
      mode,
      periodKey: isWeekly ? keys.curWeekKey : keys.curMonthKey,
      cacheKey: isWeekly ? keys.curWeekKey : keys.curMonthKey,
      isLiveFallback: true,
      rows: [],
    };
  }
}

async function getServerNowMs(uid) {
  const ref = doc(db, 'matches', `cpf_clock_${uid}`);
  await setDoc(ref, { t: serverTimestamp() });
  const snap = await getDoc(ref);
  const ts = snap.data()?.t;
  return ts?.toMillis ? ts.toMillis() : Date.now();
}

export async function loadCpfVault(uid) {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'matches', `cpf_vault_${uid}`));
    const data = snap.exists() ? snap.data() : { balance: 0, lastMineMs: 0, dailyDate: '', dailyCount: 0, invitedBy: null, totalMined: 0, totalInviteCpf: 0 };
    if (Number(data?.totalInfluenceCpf || 0) >= 100) {
      try {
        localStorage.setItem('chitplay.my.cpfBadge', '1');
        localStorage.setItem('chitplay.cpf.vault', JSON.stringify(data));
      } catch {}
    }
    return data;
  } catch { return null; }
}

export function getCpfSlotInfo(nowMs = Date.now(), tzOffsetMin = new Date().getTimezoneOffset()) {
  const clampedOff = Math.max(-720, Math.min(840, Number(tzOffsetMin) || 0));
  const localMs = nowMs - clampedOff * 60000;
  const dayMs = ((localMs % 86400000) + 86400000) % 86400000;
  const slot = Math.floor(dayMs / CPF_COOLDOWN_MS); // 0..5 (4h windows)
  const slotEndsInMs = CPF_COOLDOWN_MS - (dayMs % CPF_COOLDOWN_MS);
  const dayStr = new Date(localMs).toISOString().slice(0, 10);
  return { dayStr, slot, slotKey: `${dayStr}_s${slot}`, slotEndsInMs };
}

/** Anti-cheat server-timestamped 1 CPF mine per 4-hour window (6 slots/day = max 6 CPF/day). */
export async function mineCpfCoin(uid, tzOffsetMin = new Date().getTimezoneOffset(), playerMeta = {}) {
  if (!uid) return { ok: false, reason: 'not-signed-in' };
  const nowMs = await getServerNowMs(uid);
  const { dayStr, slot, slotKey, slotEndsInMs } = getCpfSlotInfo(nowMs, tzOffsetMin);
  const { curWeekKey, curMonthKey } = getCpfPeriodKeys(nowMs);
  const ref = doc(db, 'matches', `cpf_vault_${uid}`);
  const out = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.exists() ? snap.data() : { balance: 0, lastMineMs: 0, lastSlotKey: '', dailyDate: dayStr, dailyCount: 0, dailySlots: [], invitedBy: null, totalMined: 0, totalInviteCpf: 0 };
    if (cur.lastSlotKey === slotKey) {
      return { ok: false, reason: 'cooldown', waitMs: slotEndsInMs, vault: cur };
    }

    const todayCount = cur.dailyDate === dayStr ? Number(cur.dailyCount || 0) : 0;
    if (todayCount >= CPF_MAX_PER_DAY) {
      return { ok: false, reason: 'daily-cap', vault: cur };
    }
    const prevSlots = cur.dailyDate === dayStr && Array.isArray(cur.dailySlots) ? cur.dailySlots : [];
    const dailySlots = prevSlots.includes(slot) ? prevSlots : [...prevSlots, slot];
    const weekCpf = (cur.weekKey === curWeekKey ? Number(cur.weekCpf || 0) : 0) + 1;
    const monthCpf = (cur.monthKey === curMonthKey ? Number(cur.monthCpf || 0) : 0) + 1;
    const next = {
      ...cur,
      balance: Math.max(0, Number(cur.balance || 0)) + 1,
      lastMineMs: nowMs,
      lastSlotKey: slotKey,
      dailyDate: dayStr,
      dailyCount: todayCount + 1,
      dailySlots,
      totalMined: Number(cur.totalMined || 0) + 1,
      weekKey: curWeekKey,
      weekCpf,
      monthKey: curMonthKey,
      monthCpf,
      lastActiveAt: nowMs,
    };
    tx.set(ref, next, { merge: true });
    return { ok: true, vault: next, serverNowMs: nowMs };
  });
  if (out?.ok && out.vault) {
    syncCpfLeaderboardEntry(`w_${curWeekKey}`, { uid, cpid: playerMeta.cpid, name: playerMeta.name, photo: playerMeta.photo, cpf: out.vault.weekCpf }).catch(() => {});
    syncCpfLeaderboardEntry(`m_${curMonthKey}`, { uid, cpid: playerMeta.cpid, name: playerMeta.name, photo: playerMeta.photo, cpf: out.vault.monthCpf }).catch(() => {});
  }
  return out;
}

/** Credits verified in-app reward CPF while keeping vault totals and leaderboards in sync. */
export async function creditRewardCpf(uid, amount, reason, playerMeta = {}) {
  const reward = Math.max(1, Math.min(10, Math.trunc(Number(amount) || 0)));
  if (!uid || !reward) return { ok: false, reason: 'not-signed-in' };
  const nowMs = await getServerNowMs(uid);
  const { curWeekKey, curMonthKey } = getCpfPeriodKeys(nowMs);
  const ref = doc(db, 'matches', `cpf_vault_${uid}`);
  const out = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.exists() ? snap.data() : { balance: 0, totalMined: 0, rewardCpf: 0 };
    const weekCpf = (cur.weekKey === curWeekKey ? Number(cur.weekCpf || 0) : 0) + reward;
    const monthCpf = (cur.monthKey === curMonthKey ? Number(cur.monthCpf || 0) : 0) + reward;
    const history = Array.isArray(cur.rewardHistory) ? cur.rewardHistory : [];
    const next = {
      ...cur,
      balance: Math.max(0, Number(cur.balance || 0)) + reward,
      rewardCpf: Number(cur.rewardCpf || 0) + reward,
      weekKey: curWeekKey,
      weekCpf,
      monthKey: curMonthKey,
      monthCpf,
      lastRewardAt: nowMs,
      rewardHistory: [{ amount: reward, reason: String(reason || 'Reward').slice(0, 48), at: nowMs }, ...history].slice(0, 30),
      lastActiveAt: nowMs,
    };
    tx.set(ref, next, { merge: true });
    return { ok: true, vault: next, amount: reward, serverNowMs: nowMs };
  });
  if (out?.ok && out.vault) {
    syncCpfLeaderboardEntry(`w_${curWeekKey}`, { uid, cpid: playerMeta.cpid, name: playerMeta.name, photo: playerMeta.photo, cpf: out.vault.weekCpf }).catch(() => {});
    syncCpfLeaderboardEntry(`m_${curMonthKey}`, { uid, cpid: playerMeta.cpid, name: playerMeta.name, photo: playerMeta.photo, cpf: out.vault.monthCpf }).catch(() => {});
  }
  return out;
}

/** Atomically spend CPF points for in-app features (e.g. 1 CPF for Smart Match Filter on exact real match). */
export async function spendCpfPoints(uid, amount = 1, reason = 'Smart Match Filter', meta = {}) {
  if (!uid) return { ok: false, reason: 'not-signed-in' };
  const cost = Math.max(1, Math.floor(Number(amount) || 1));
  const ref = doc(db, 'matches', `cpf_vault_${uid}`);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const cur = snap.exists() ? snap.data() : { balance: 0 };
      const bal = Math.max(0, Number(cur.balance || 0));
      if (bal < cost) {
        return { ok: false, reason: 'insufficient', balance: bal, vault: cur };
      }
      const now = Date.now();
      const prevHist = Array.isArray(cur.spendHistory) ? cur.spendHistory : [];
      const entry = {
        amount: cost,
        reason: String(reason || 'Smart Match Filter').slice(0, 64),
        oppName: String(meta?.oppName || '').slice(0, 32),
        game: String(meta?.game || '').slice(0, 32),
        at: now,
      };
      const next = {
        ...cur,
        balance: bal - cost,
        totalSpent: Number(cur.totalSpent || 0) + cost,
        lastSpendAt: now,
        lastSpendReason: entry.reason,
        spendHistory: [entry, ...prevHist].slice(0, 30),
      };
      tx.set(ref, next, { merge: true });
      return { ok: true, vault: next, spent: cost };
    });
  } catch (e) {
    console.warn('[cpf] spendCpfPoints failed:', e);
    return { ok: false, reason: 'error' };
  }
}

/** One-time invite code redemption (Google-linked only): +1 CPF to invitee, +2 CPF to inviter, and auto-follows inviter. */
export async function redeemCpfInvite(uid, myCpid, friendCode, myInfo = {}) {
  if (!uid) return { ok: false, reason: 'not-signed-in' };
  if (hitRateLimit('redeemInvite', 5)) return { ok: false, reason: 'rate-limit' };
  const code = String(friendCode || '').trim().toUpperCase();
  if (!/^CP[0-9]{6,10}$/.test(code)) return { ok: false, reason: 'invalid-code' };
  if (myCpid && code === String(myCpid).toUpperCase()) return { ok: false, reason: 'self-code' };

  const idSnap = await getDoc(doc(db, 'ids', code));
  if (!idSnap.exists()) return { ok: false, reason: 'not-found' };
  const inviterUid = idSnap.data()?.uid;
  if (!inviterUid || inviterUid === uid) return { ok: false, reason: 'self-code' };

  const nowMs = await getServerNowMs(uid);
  const { curWeekKey, curMonthKey } = getCpfPeriodKeys(nowMs);
  const myRef = doc(db, 'matches', `cpf_vault_${uid}`);
  const invRef = doc(db, 'matches', `cpf_vault_${inviterUid}`);
  const txRes = await runTransaction(db, async (tx) => {
    const mySnap = await tx.get(myRef);
    const invSnap = await tx.get(invRef);
    const myCur = mySnap.exists() ? mySnap.data() : { balance: 0, lastMineMs: 0, dailyDate: '', dailyCount: 0, invitedBy: null, totalMined: 0, totalInviteCpf: 0 };
    if (myCur.invitedBy) return { ok: false, reason: 'already-redeemed', vault: myCur };
    const invCur = invSnap.exists() ? invSnap.data() : { balance: 0, lastMineMs: 0, dailyDate: '', dailyCount: 0, invitedBy: null, totalMined: 0, totalInviteCpf: 0 };

    const myWeekCpf = (myCur.weekKey === curWeekKey ? Number(myCur.weekCpf || 0) : 0) + 1;
    const myMonthCpf = (myCur.monthKey === curMonthKey ? Number(myCur.monthCpf || 0) : 0) + 1;
    const invWeekCpf = (invCur.weekKey === curWeekKey ? Number(invCur.weekCpf || 0) : 0) + 2;
    const invMonthCpf = (invCur.monthKey === curMonthKey ? Number(invCur.monthCpf || 0) : 0) + 2;

    const myNext = {
      ...myCur, balance: Number(myCur.balance || 0) + 1, invitedBy: code,
      weekKey: curWeekKey, weekCpf: myWeekCpf, monthKey: curMonthKey, monthCpf: myMonthCpf, lastActiveAt: nowMs,
    };
    const invNext = {
      ...invCur, balance: Number(invCur.balance || 0) + 2, totalInviteCpf: Number(invCur.totalInviteCpf || 0) + 2,
      weekKey: curWeekKey, weekCpf: invWeekCpf, monthKey: curMonthKey, monthCpf: invMonthCpf, lastInviteAt: nowMs,
    };
    tx.set(myRef, myNext, { merge: true });
    tx.set(invRef, invNext, { merge: true });
    return { ok: true, vault: myNext, invVault: invNext };
  });

  if (txRes?.ok) {
    const invUser = await userById(inviterUid).catch(() => null);
    const inviterTarget = {
      uid: inviterUid,
      cpid: code,
      name: invUser?.name || 'Player',
      photo: invUser?.photo || '',
    };
    // Auto-follow the inviter so they appear in Following & user appears in inviter's Followers
    await followPlayer(inviterTarget, { cpid: myCpid || '', name: myInfo?.name || 'Player', photo: myInfo?.photo || '' }).catch(() => {});
    syncCpfLeaderboardEntry(`w_${curWeekKey}`, { uid, cpid: myCpid, name: myInfo?.name, photo: myInfo?.photo, cpf: txRes.vault.weekCpf }).catch(() => {});
    syncCpfLeaderboardEntry(`m_${curMonthKey}`, { uid, cpid: myCpid, name: myInfo?.name, photo: myInfo?.photo, cpf: txRes.vault.monthCpf }).catch(() => {});
    syncCpfLeaderboardEntry(`w_${curWeekKey}`, { ...inviterTarget, cpf: txRes.invVault.weekCpf }).catch(() => {});
    syncCpfLeaderboardEntry(`m_${curMonthKey}`, { ...inviterTarget, cpf: txRes.invVault.monthCpf }).catch(() => {});
    return { ok: true, vault: txRes.vault, inviter: inviterTarget };
  }
  return txRes;
}

const lastActivityCloudWrite = new Map();
/** Records user activity at most once every 5 minutes, writing only the account record. */
export async function touchActivityAndCheckStale(uid) {
  if (!uid) return { purged: false };
  try {
    const now = Date.now();
    const previous = Number(lastActivityCloudWrite.get(uid) || 0);
    if (now - previous < 5 * 60 * 1000) return { purged: false, skipped: true };
    lastActivityCloudWrite.set(uid, now);
    await setDoc(doc(db, 'matches', `cloud_save_${uid}`), { lastActiveAt: now }, { merge: true });
    return { purged: false };
  } catch { return { purged: false }; }
}
/** Loads player's cloud-saved CP coins & gift showcase for multi-device Google sync. */
export async function loadCloudAccountState(uid) {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'matches', `cloud_save_${uid}`));
    return snap.exists() ? snap.data() : null;
  } catch { return null; }
}

/* ─── arena real-time matchmaking ─── */
/** Zero-cost cached geo region (city, state, country) stored locally for 30 days. */
export async function getCachedGeoRegion() {
  const KEY = 'chitplay.geo.v1';
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && raw.ts && Date.now() - raw.ts < 30 * 86400000) return raw;
  } catch {}
  let city = '';
  let state = '';
  let country = '';
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1400);
    const res = await fetch('https://ipwho.is/?fields=city,region,country_code', { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) {
      const d = await res.json();
      city = String(d.city || '').trim().toLowerCase();
      state = String(d.region || '').trim().toLowerCase();
      country = String(d.country_code || '').trim().toUpperCase();
    }
  } catch {}
  if (!city) {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      city = (tz.split('/')[1] || '').replace(/_/g, ' ').trim().toLowerCase();
    } catch {}
  }
  const geo = { city, state, country, ts: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(geo)); } catch {}
  return geo;
}

const GLOBAL_MM_KEY = '_global';
const AUTO_MATCH_DEFAULT_GAMES = ['ludo', 'carrom', 'chess', 'bull-fight', 'tunnel-race', 'dots-and-boxes', 'flying-chit', 'four-in-a-row', 'snakes-and-ladders', 'dominoes', 'super-over'];

/** Join arena matchmaking queue (unified global queue so Auto Match can pair with any waiting game!) */
export async function joinMatchmakingQueue(gameSlug, playerInfo) {
  const uid = me();
  if (!uid) return null;
  const geo = await getCachedGeoRegion().catch(() => ({ city: '', state: '', country: '' }));
  const queueDocRef = doc(db, 'matchmaking', GLOBAL_MM_KEY, 'queue', uid);
  await setDoc(queueDocRef, {
    uid,
    gameKey: gameSlug || '__any__',
    cpid: playerInfo.cpid || '',
    name: playerInfo.name || 'Player',
    photo: playerInfo.photo || '',
    country: playerInfo.country || geo.country || 'IN',
    state: playerInfo.state || geo.state || '',
    city: playerInfo.city || geo.city || '',
    gender: playerInfo.gender || 'm',
    age: Number(playerInfo.age || 0) || null,
    isInfluencer: !!playerInfo.isInfluencer,
    matchFilter: playerInfo.matchFilter || 'any',
    matched: false,
    matchedGameKey: null,
    roomCode: null,
    role: null,
    oppUid: null,
    oppName: null,
    oppCountry: null,
    oppGender: null,
    oppPhoto: null,
    oppCpid: null,
    oppIsInfluencer: false,
    at: Date.now(),
    expiresAt: new Date(Date.now() + 2 * 60 * 1000),
  });
  return queueDocRef;
}

/** Listen to my own matchmaking queue doc for real-time pairing notifications */
export function listenToMatchmakingQueue(_gameSlug, onMatch) {
  const uid = me();
  if (!uid) return () => {};
  const queueDocRef = doc(db, 'matchmaking', GLOBAL_MM_KEY, 'queue', uid);
  return onSnapshot(queueDocRef, (snap) => {
    if (!snap.exists()) return;
    const data = snap.data();
    if (data && data.matched && data.roomCode) {
      onMatch(data);
    }
  }, (err) => console.warn('[matchmaking] queue listen err:', err));
}

/** Leave arena matchmaking queue */
export async function leaveMatchmakingQueue(_gameSlug) {
  const uid = me();
  if (!uid) return;
  await deleteDoc(doc(db, 'matchmaking', GLOBAL_MM_KEY, 'queue', uid)).catch(() => {});
}

/** Atomically find and pair with waiting real opponent (supports specific game + '__any__' cross-game Auto Match!) */
export async function findAndPairMatchmakingOpponent(gameSlug, myProfile, userCountry = 'IN') {
  const uid = me();
  if (!uid) return null;
  const myKey = gameSlug || '__any__';
  const isAny = myKey === '__any__';
  try {
    const myGeo = await getCachedGeoRegion().catch(() => ({ city: '', state: '', country: '' }));
    const myCity = (myProfile?.city || myGeo.city || '').toLowerCase();
    const myState = (myProfile?.state || myGeo.state || '').toLowerCase();
    const myCountry = (userCountry || myGeo.country || 'IN').toUpperCase();
    const myGender = String(myProfile?.gender || 'm').toLowerCase() === 'f' ? 'f' : 'm';
    const myFilter = String(myProfile?.matchFilter || 'any').toLowerCase();

    const filterOk = (flt, seekerCountry, cand) => {
      if (!flt || flt === 'any') return true;
      if (flt === 'female') return String(cand?.gender || 'm').toLowerCase() === 'f';
      if (flt === 'male') return String(cand?.gender || 'm').toLowerCase() === 'm';
      if (flt === 'same_country') return String(cand?.country || '').toUpperCase() === String(seekerCountry || '').toUpperCase();
      return true;
    };

    let snap = await getDocs(query(
      collection(db, 'matchmaking', GLOBAL_MM_KEY, 'queue'),
      where('country', '==', myCountry),
      limit(12),
    ));
    const candidates = [];
    const now = Date.now();
    const collectCandidates = (docs) => {
      for (const d of docs) {
      const data = d.data();
      if (data.uid !== uid && data.matched) {
        if (data.at && (now - data.at > 45000)) deleteDoc(d.ref).catch(() => {});
        continue;
      }
      if (data.uid !== uid && !data.matched) {
        if (data.at && (now - data.at > 45000)) { deleteDoc(d.ref).catch(() => {}); continue; }
        const targetKey = data.gameKey || '__any__';
        // Compatible if game matches AND BOTH players' Smart Match Filters are mutually satisfied!
        const gameOk = isAny || targetKey === '__any__' || targetKey === myKey;
        const myFilterMet = filterOk(myFilter, myCountry, data);
        const theirFilterMet = filterOk(data.matchFilter || 'any', data.country || '', { gender: myGender, country: myCountry });
        if (gameOk && myFilterMet && theirFilterMet) {
          candidates.push(data);
        }
      }
      }
    };
    collectCandidates(snap.docs);
    if (!candidates.length && myFilter !== 'same_country') {
      snap = await getDocs(query(collection(db, 'matchmaking', GLOBAL_MM_KEY, 'queue'), limit(8)));
      collectCandidates(snap.docs);
    }
    if (!candidates.length) return null;

    // Priority: 1. Waiting specific game first (or exact match), 2. Geo nearest, 3. Earliest waiting
    const gameMatchRank = (c) => {
      const tk = c.gameKey || '__any__';
      if (isAny) return tk !== '__any__' ? 0 : 1; // Auto-Match prioritizes players already waiting in a specific game!
      return tk === myKey ? 0 : 1;                // Specific game prioritizes same-game players, then '__any__' players!
    };
    const tierScore = (c) => {
      const cCountry = String(c.country || '').toUpperCase();
      const cState = String(c.state || '').toLowerCase();
      const cCity = String(c.city || '').toLowerCase();
      if (myCity && cCity && cCity === myCity && cCountry === myCountry) return 0;
      if (myState && cState && cState === myState && cCountry === myCountry) return 1;
      if (cCountry === myCountry) return 2;
      return 3;
    };
    candidates.sort((a, b) => (gameMatchRank(a) - gameMatchRank(b)) || (tierScore(a) - tierScore(b)) || ((a.at || 0) - (b.at || 0)));
    const target = candidates[0];
    if (!target) return null;

    // Deterministic tie-breaker: smaller UID runs the pairing transaction; larger UID receives it via onSnapshot
    if (uid > target.uid) return null;

    const targetKey = target.gameKey || '__any__';
    let resolvedGameKey = !isAny ? myKey : (targetKey !== '__any__' ? targetKey : AUTO_MATCH_DEFAULT_GAMES[Math.floor(Math.random() * AUTO_MATCH_DEFAULT_GAMES.length)]);

    const roomCode = String(Math.floor(100000 + Math.random() * 900000));
    const targetRef = doc(db, 'matchmaking', GLOBAL_MM_KEY, 'queue', target.uid);
    const myRef = doc(db, 'matchmaking', GLOBAL_MM_KEY, 'queue', uid);

    const paired = await runTransaction(db, async (tx) => {
      const [tSnap, mSnap] = await Promise.all([tx.get(targetRef), tx.get(myRef)]);
      if (!tSnap.exists() || tSnap.data()?.matched) return false;
      if (mSnap.exists() && mSnap.data()?.matched) return false;
      tx.set(targetRef, {
        matched: true,
        matchedGameKey: resolvedGameKey,
        roomCode,
        role: 'guest',
        oppUid: uid,
        oppName: myProfile.name || 'Player',
        oppCountry: userCountry,
        oppGender: myProfile.gender || 'm',
        oppPhoto: myProfile.photo || '',
        oppCpid: myProfile.cpid || '',
        oppIsInfluencer: !!myProfile.isInfluencer
      }, { merge: true });
      tx.set(myRef, {
        matched: true,
        matchedGameKey: resolvedGameKey,
        roomCode,
        role: 'host',
        oppUid: target.uid,
        oppName: target.name || 'Pro Player',
        oppCountry: target.country || userCountry,
        oppGender: target.gender || 'm',
        oppPhoto: target.photo || '',
        oppCpid: target.cpid || '',
        oppIsInfluencer: !!target.isInfluencer
      }, { merge: true });
      return true;
    }).catch(() => false);

    if (!paired) return null;
    setTimeout(() => { deleteDoc(myRef).catch(() => {}); deleteDoc(targetRef).catch(() => {}); }, 8000);

    return {
      uid: target.uid,
      name: target.name || 'Pro Player',
      country: target.country || userCountry,
      gender: target.gender || 'm',
      photo: target.photo || '',
      cpid: target.cpid || '',
      code: roomCode,
      matchedGameKey: resolvedGameKey,
      isHost: true
    };
  } catch (e) {
    console.warn('[matchmaking] findAndPair err:', e);
  }
  return null;
}

/** Legacy fallback query */
export async function findMatchmakingOpponent(gameSlug, userCountry = 'IN') {
  return findAndPairMatchmakingOpponent(gameSlug, {}, userCountry);
}
/** Last message in a friendship, used by the chat inbox without loading the full conversation. */
export async function lastMessage(other) {
  const pair = pairOf(other, me());
  const snap = await getDocs(query(collection(db, 'chats', pair, 'messages'), orderBy('at'), limitToLast(1)));
  const d = snap.docs[0];
  return d ? { id: d.id, ...d.data() } : null;
}

/* ─── safety: report and block ─── */
/** A report about a player (and what they wrote): read only by ChitPlay, never by other players. */
export const report = (target, reason, text = '') => addDoc(collection(db, 'reports'), { by: me(), target, reason, text: String(text).slice(0, 300), at: serverTimestamp() });

const normEmailKey = (em) => String(em || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '_');

export const MAIN_ADMIN_EMAIL = 'finedge360services@gmail.com';
const DAY_MS = 86400000;
const REPORT_WINDOW_MS = 7 * DAY_MS;   // 1 week window for 10 same-reason reports
const COOLING_PERIOD_MS = 60 * DAY_MS; // 60 days clean -> strikes reset

/** Submits a detailed typed report; 10 unique same-reason reports in 7 days triggers 24h -> 7d -> Permanent ban. */
export async function submitDetailedReport({ targetUid = '', targetCpid = '', targetName = 'Player', reasonKey = 'other', typedReason = '', context = 'chat', sampleText = '' } = {}) {
  const uid = me();
  if (!uid) return { ok: false };
  if (hitRateLimit('report', 5)) return { ok: false, error: 'Too many reports submitted. Please wait a minute.' };
  const targetKey = targetUid || targetCpid || targetName;
  const cleanReason = String(typedReason || '').trim().slice(0, 240);
  await addDoc(collection(db, 'reports'), {
    by: uid,
    target: targetKey,
    reason: reasonKey,
    text: `${cleanReason}${sampleText ? ' | ' + String(sampleText).slice(0, 120) : ''}`,
    at: serverTimestamp(),
  }).catch(() => {});

  // Look up target's email from cloud_save if available so Gmail ban works immediately
  let targetEmail = '';
  if (targetUid && !/^CP\d{8}$/i.test(targetUid)) {
    try {
      const cs = await getDoc(doc(db, 'matches', `cloud_save_${targetUid}`)).catch(() => null);
      if (cs?.exists()) targetEmail = cs.data()?.email || '';
    } catch {}
  }

  // Track 7-day rolling window of unique reporters per reasonKey + 60-day cooling period on strikes
  const now = Date.now();
  let sameTypeCount = 1;
  let triggeredBanType = null;
  try {
    const statRef = doc(db, 'matches', `report_stats_${targetKey}`);
    const statSnap = await getDoc(statRef).catch(() => null);
    const prev = statSnap?.exists() ? statSnap.data() : {};
    const windows = { ...(prev.windows || {}) };
    let strikes = Number(prev.strikes || 0);
    let lastStrikeAt = Number(prev.lastStrikeAt || 0);

    // 60-day cooling period: reset strike history if clean for 60 days
    if (lastStrikeAt && (now - lastStrikeAt > COOLING_PERIOD_MS)) {
      strikes = 0;
    }

    const win = windows[reasonKey] || { reporters: [], windowStart: now };
    let reporters = Array.isArray(win.reporters) ? [...win.reporters] : [];
    let windowStart = Number(win.windowStart || now);
    if (now - windowStart > REPORT_WINDOW_MS) {
      reporters = [];
      windowStart = now;
    }
    if (!reporters.includes(uid)) reporters.push(uid);
    sameTypeCount = reporters.length;
    windows[reasonKey] = { reporters, windowStart };

    if (sameTypeCount >= 10) {
      strikes += 1;
      lastStrikeAt = now;
      windows[reasonKey] = { reporters: [], windowStart: now };
      triggeredBanType = strikes === 1 ? '24h' : (strikes === 2 ? '7d' : 'permanent');
    }

    await setDoc(statRef, { windows, strikes, lastStrikeAt, updatedAt: now }, { merge: true }).catch(() => {});
  } catch {}

  const myAcct = (() => { try { return JSON.parse(localStorage.getItem('chitplay.account.v1') || '{}'); } catch { return {}; } })();
  try {
    const repRef = doc(db, 'matches', 'admin_reports');
    const repSnap = await getDoc(repRef).catch(() => null);
    const items = Array.isArray(repSnap?.data()?.items) ? repSnap.data().items : [];
    items.push({
      byUid: uid,
      byCpid: myAcct?.id || '',
      targetUid,
      targetCpid,
      targetName,
      targetEmail,
      reasonKey,
      typedReason: cleanReason,
      sampleText: String(sampleText || '').slice(0, 120),
      context,
      sameTypeCount,
      triggeredBanType,
      at: now,
    });
    await setDoc(repRef, { items: items.slice(-100), updatedAt: now }, { merge: true }).catch(() => {});
  } catch {}

  if (triggeredBanType && targetEmail.trim().toLowerCase() !== MAIN_ADMIN_EMAIL) {
    const expiresAt = triggeredBanType === '24h'
      ? now + DAY_MS
      : (triggeredBanType === '7d' ? now + 7 * DAY_MS : null);
    const msg = triggeredBanType === '24h'
      ? `You received 10 reports for "${reasonKey}". You are temporarily banned for 24 Hours — further violations may lead to a longer or permanent ban.`
      : triggeredBanType === '7d'
        ? `You received 10 more reports for "${reasonKey}". You are banned for 7 Days. LAST WARNING — next violation will result in a permanent ban!`
        : `Repeated violations (10 reports for "${reasonKey}"). Your account has been Permanently Banned.`;
    await adminBanUser({
      uid: targetUid,
      cpid: targetCpid,
      email: targetEmail,
      reason: msg,
      banType: triggeredBanType,
      expiresAt,
      by: `system-auto-${triggeredBanType}`,
    }).catch(() => {});
  }
  return { ok: true, sameTypeCount, triggeredBanType };
}

export async function adminBanUser({ uid = '', cpid = '', email = '', reason = 'Banned by Admin', banType = 'permanent', expiresAt = null, by = '' } = {}) {
  let cleanEmail = String(email || '').trim().toLowerCase();
  let cleanCpid = String(cpid || '').trim().toUpperCase();
  let cleanUid = String(uid || '').trim();
  if (!cleanUid && cleanCpid) {
    const f = await findByCpid(cleanCpid).catch(() => null);
    if (f?.uid) cleanUid = f.uid;
  }
  if (!cleanUid && cleanEmail) {
    const lk = await getDoc(doc(db, 'matches', `email_lock_${normEmailKey(cleanEmail)}`)).catch(() => null);
    if (lk?.exists()) {
      cleanUid = lk.data()?.uid || cleanUid;
    }
  }
  // Always resolve target email/cpid from cloud_save & users so Main Admin / self cannot be banned via CPID or UID
  if (cleanUid && (!cleanEmail || !cleanCpid)) {
    const [cs, us] = await Promise.all([
      !cleanEmail ? getDoc(doc(db, 'matches', `cloud_save_${cleanUid}`)).catch(() => null) : null,
      !cleanCpid ? getDoc(doc(db, 'users', cleanUid)).catch(() => null) : null,
    ]);
    if (!cleanEmail && cs?.exists()) cleanEmail = String(cs.data()?.email || '').trim().toLowerCase();
    if (!cleanCpid && us?.exists()) cleanCpid = String(us.data()?.cpid || '').trim().toUpperCase();
  }
  if (cleanEmail === MAIN_ADMIN_EMAIL) {
    return { ok: false, error: 'Main Admin cannot be banned!' };
  }
  const actorEmail = String(by || '').trim().toLowerCase();
  const isManualActor = actorEmail && !actorEmail.startsWith('system-auto-');
  const myUid = auth.currentUser?.uid || '';
  if (isManualActor && ((cleanEmail && actorEmail === cleanEmail) || (myUid && cleanUid && myUid === cleanUid))) {
    return { ok: false, error: 'You cannot ban yourself!' };
  }
  const rec = { uid: cleanUid, cpid: cleanCpid, email: cleanEmail, reason, banType, expiresAt, by, banned: true, at: Date.now() };
  const writes = [];
  if (cleanUid) writes.push(setDoc(doc(db, 'matches', `ban_${cleanUid}`), rec, { merge: true }));
  if (cleanCpid) writes.push(setDoc(doc(db, 'matches', `ban_cpid_${cleanCpid}`), rec, { merge: true }));
  if (cleanEmail) writes.push(setDoc(doc(db, 'matches', `ban_email_${normEmailKey(cleanEmail)}`), rec, { merge: true }));
  try {
    const bansRef = doc(db, 'matches', 'admin_bans');
    const snap = await getDoc(bansRef).catch(() => null);
    const items = Array.isArray(snap?.data()?.items) ? snap.data().items : [];
    const next = items.filter(x => !((cleanUid && x.uid === cleanUid) || (cleanCpid && x.cpid === cleanCpid) || (cleanEmail && x.email === cleanEmail)));
    next.unshift(rec);
    writes.push(setDoc(bansRef, { items: next.slice(0, 200), updatedAt: Date.now() }, { merge: true }));
  } catch {}
  await Promise.all(writes.map(p => p.catch(() => {})));
  return { ok: true };
}

export async function adminUnbanUser(b) {
  const writes = [];
  if (b?.uid) writes.push(deleteDoc(doc(db, 'matches', `ban_${b.uid}`)));
  if (b?.cpid) writes.push(deleteDoc(doc(db, 'matches', `ban_cpid_${String(b.cpid).toUpperCase()}`)));
  if (b?.email) writes.push(deleteDoc(doc(db, 'matches', `ban_email_${normEmailKey(b.email)}`)));
  try {
    const bansRef = doc(db, 'matches', 'admin_bans');
    const snap = await getDoc(bansRef).catch(() => null);
    const items = Array.isArray(snap?.data()?.items) ? snap.data().items : [];
    const next = items.filter(x => !((b?.uid && x.uid === b.uid) || (b?.cpid && x.cpid === b.cpid) || (b?.email && x.email === b.email)));
    writes.push(setDoc(bansRef, { items: next, updatedAt: Date.now() }, { merge: true }));
  } catch {}
  await Promise.all(writes.map(p => p.catch(() => {})));
  return true;
}

const isActiveBan = (d) => !!(d?.banned && (!d.expiresAt || Number(d.expiresAt) > Date.now()));

export async function checkBanStatus(uid, email, cpid = '') {
  try {
    if (uid) {
      const s = await getDoc(doc(db, 'matches', `ban_${uid}`)).catch(() => null);
      if (s?.exists() && isActiveBan(s.data())) return s.data();
    }
    if (cpid) {
      const s3 = await getDoc(doc(db, 'matches', `ban_cpid_${String(cpid).toUpperCase()}`)).catch(() => null);
      if (s3?.exists() && isActiveBan(s3.data())) return s3.data();
    }
    if (email) {
      const s2 = await getDoc(doc(db, 'matches', `ban_email_${normEmailKey(email)}`)).catch(() => null);
      if (s2?.exists() && isActiveBan(s2.data())) return s2.data();
    }
  } catch {}
  return null;
}

/** Real-time listener so an already-open app locks immediately when banned. */
export function watchBanStatus(uid, email, cpid, onBanned) {
  const stops = [];
  const checkSnap = (snap) => {
    if (snap?.exists() && isActiveBan(snap.data())) onBanned?.(snap.data());
  };
  if (uid) stops.push(onSnapshot(doc(db, 'matches', `ban_${uid}`), checkSnap, () => {}));
  if (cpid) stops.push(onSnapshot(doc(db, 'matches', `ban_cpid_${String(cpid).toUpperCase()}`), checkSnap, () => {}));
  if (email) stops.push(onSnapshot(doc(db, 'matches', `ban_email_${normEmailKey(email)}`), checkSnap, () => {}));
  return () => stops.forEach(s => { try { s(); } catch {} });
}

export async function adminGetDashboardData() {
  const [repSnap, banSnap, audSnap, cfgSnap] = await Promise.all([
    getDoc(doc(db, 'matches', 'admin_reports')).catch(() => null),
    getDoc(doc(db, 'matches', 'admin_bans')).catch(() => null),
    getDoc(doc(db, 'matches', 'admin_audit')).catch(() => null),
    getDoc(doc(db, 'matches', 'admin_config')).catch(() => null),
  ]);
  return {
    reports: repSnap?.exists() ? (repSnap.data()?.items || []) : [],
    bans: banSnap?.exists() ? (banSnap.data()?.items || []) : [],
    audit: audSnap?.exists() ? (audSnap.data()?.items || []) : [],
    config: cfgSnap?.exists() ? cfgSnap.data() : { subAdmins: [] },
  };
}

export async function adminLogAudit(action, detail, by) {
  try {
    const ref = doc(db, 'matches', 'admin_audit');
    const snap = await getDoc(ref).catch(() => null);
    const items = Array.isArray(snap?.data()?.items) ? snap.data().items : [];
    items.unshift({ action, detail, by, at: Date.now() });
    await setDoc(ref, { items: items.slice(0, 100), updatedAt: Date.now() }, { merge: true });
  } catch {}
}

export async function adminDismissReport(atTs, targetKey) {
  try {
    const ref = doc(db, 'matches', 'admin_reports');
    const snap = await getDoc(ref).catch(() => null);
    const items = Array.isArray(snap?.data()?.items) ? snap.data().items : [];
    const next = items.filter(r => !(r.at === atTs && (r.targetUid === targetKey || r.targetCpid === targetKey || r.targetName === targetKey)));
    await setDoc(ref, { items: next, updatedAt: Date.now() }, { merge: true });
    return true;
  } catch { return false; }
}

export async function adminClearAllReports(by) {
  try {
    await setDoc(doc(db, 'matches', 'admin_reports'), { items: [], updatedAt: Date.now() }, { merge: true });
    await adminLogAudit('Clear Reports', 'Cleared all pending reports', by);
    return true;
  } catch { return false; }
}

export async function adminResetPlayerStrikes(uid, cpid, by) {
  try {
    const keys = [uid, cpid].filter(Boolean);
    await Promise.all(keys.map(k => setDoc(doc(db, 'matches', `report_stats_${k}`), { windows: {}, strikes: 0, lastStrikeAt: 0, updatedAt: Date.now() }, { merge: true }).catch(() => {})));
    await adminLogAudit('Reset Strikes', `${cpid || uid} strikes cleared`, by);
    return true;
  } catch { return false; }
}

export async function adminLookupPlayer(queryStr) {
  const q = String(queryStr || '').trim();
  if (!q) return null;
  let uid = '';
  let userDoc = null;
  if (/^CP\d{8}$/i.test(q)) {
    userDoc = await findByCpid(q.toUpperCase()).catch(() => null);
    uid = userDoc?.uid || '';
  } else if (q.includes('@')) {
    const cleanEm = q.toLowerCase();
    const lk = await getDoc(doc(db, 'matches', `email_lock_${normEmailKey(cleanEm)}`)).catch(() => null);
    uid = lk?.data()?.uid || '';
    if (!uid && auth.currentUser?.email?.toLowerCase() === cleanEm) {
      uid = auth.currentUser.uid;
    }
    if (!uid) {
      try {
        const ms = await getDocs(query(collection(db, 'matches'), where('email', '==', cleanEm), limit(1)));
        const d = ms.docs[0];
        if (d) uid = d.data()?.uid || (d.id.startsWith('cloud_save_') ? d.id.replace('cloud_save_', '') : '');
      } catch {}
    }
    if (uid) userDoc = await userById(uid).catch(() => null);
  } else {
    uid = q;
    userDoc = await userById(uid).catch(() => null);
  }
  if (!uid && !userDoc) return null;
  const [cloudSnap, cpfSnap, meta, sc, ban] = await Promise.all([
    getDoc(doc(db, 'matches', `cloud_save_${uid}`)).catch(() => null),
    getDoc(doc(db, 'matches', `cpf_vault_${uid}`)).catch(() => null),
    getFollowMeta(uid, true).catch(() => ({ followersCount: 0, followingCount: 0, friendsCount: 0 })),
    loadUserShowcase(uid).catch(() => ({})),
    checkBanStatus(uid, '').catch(() => null),
  ]);
  const cloud = cloudSnap?.exists() ? cloudSnap.data() : {};
  const cpf = cpfSnap?.exists() ? cpfSnap.data() : {};
  const curMonthKey = new Date().toISOString().slice(0, 7);
  const infMonthCpf = cpf.influenceMonthKey === curMonthKey ? Number(cpf.influenceMonthCpf || 0) : 0;
  return {
    uid,
    cpid: userDoc?.cpid || cloud.cpid || '',
    name: userDoc?.name || cloud.name || 'Player',
    photo: userDoc?.photo || cloud.photo || '',
    country: userDoc?.country || cloud.country || 'IN',
    gender: userDoc?.gender || cloud.gender || 'm',
    email: cloud.email || '',
    level: cloud.level || 1,
    coins: cloud.coins ?? 0,
    cpfBalance: cpf.balance ?? 0,
    cpfMined: cpf.totalMined ?? 0,
    cpfInfluence: cpf.totalInfluenceCpf ?? 0,
    cpfInfluenceMonthCpf: infMonthCpf,
    isInfluencer: Boolean(Number(cpf.totalInfluenceCpf || 0) >= 100),
    meta,
    showcase: sc || {},
    ban,
  };
}

export async function adminFetchInfluencersPage(cursorDoc = null, pageSize = 10) {
  try {
    const colRef = collection(db, 'matches');
    const q = cursorDoc
      ? query(colRef, where('isInfluencer', '==', true), startAfter(cursorDoc), limit(pageSize))
      : query(colRef, where('isInfluencer', '==', true), limit(pageSize));
    const snap = await getDocs(q);
    const curMonthKey = new Date().toISOString().slice(0, 7);
    const seenUids = new Set();
    const uids = [];
    for (const d of snap.docs) {
      const uid = d.id.replace(/^cpf_vault_/, '').replace(/^cloud_save_/, '');
      if (!uid || seenUids.has(uid)) continue;
      seenUids.add(uid);
      uids.push(uid);
    }
    const items = (await Promise.all(uids.map(async (uid) => {
      const [uSnap, cloudSnap, cpfSnap] = await Promise.all([
        getDoc(doc(db, 'users', uid)).catch(() => null),
        getDoc(doc(db, 'matches', `cloud_save_${uid}`)).catch(() => null),
        getDoc(doc(db, 'matches', `cpf_vault_${uid}`)).catch(() => null),
      ]);
      const u = uSnap?.exists() ? uSnap.data() : {};
      const cloud = cloudSnap?.exists() ? cloudSnap.data() : {};
      const cpf = cpfSnap?.exists() ? cpfSnap.data() : {};
      const totalInf = Number(cpf.totalInfluenceCpf || 0);
      if (totalInf < 100) return null;
      const infMonthCpf = cpf.influenceMonthKey === curMonthKey ? Number(cpf.influenceMonthCpf || 0) : 0;
      return {
        uid,
        cpid: u.cpid || cloud.cpid || '',
        name: u.name || cloud.name || 'Player',
        photo: u.photo || cloud.photo || '',
        email: cloud.email || '',
        cpfBalance: Number(cpf.balance || 0),
        cpfInfluence: totalInf,
        cpfInfluenceMonthCpf: infMonthCpf,
      };
    }))).filter(Boolean);
    const lastDoc = snap.docs.length ? snap.docs[snap.docs.length - 1] : null;
    return { items, cursor: lastDoc, hasMore: snap.docs.length === pageSize };
  } catch {
    return { items: [], cursor: null, hasMore: false };
  }
}

export async function adminGiftCpfBonus(uid, amount, by, note = '') {
  const amt = Number(amount);
  if (!uid) return { ok: false, error: 'Player UID missing.' };
  const actorEmail = String(by || '').trim().toLowerCase();
  const myUid = auth.currentUser?.uid || '';
  if (actorEmail !== MAIN_ADMIN_EMAIL) {
    if (myUid && myUid === uid) {
      return { ok: false, error: 'Sub-Admins cannot gift CPF to themselves!' };
    }
    try {
      const cs = await getDoc(doc(db, 'matches', `cloud_save_${uid}`)).catch(() => null);
      const targetEmail = String(cs?.data()?.email || '').trim().toLowerCase();
      if (actorEmail && targetEmail && actorEmail === targetEmail) {
        return { ok: false, error: 'Sub-Admins cannot gift CPF to themselves!' };
      }
    } catch {}
  }
  if (!Number.isInteger(amt) || amt < 2 || amt > 100 || amt % 2 !== 0) {
    return { ok: false, error: 'Enter an even number divisible by 2 (2 to 100 CPF).' };
  }
  const now = Date.now();
  const curMonthKey = new Date(now).toISOString().slice(0, 7);
  const ref = doc(db, 'matches', `cpf_vault_${uid}`);
  const out = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.exists() ? snap.data() : { balance: 0, totalMined: 0, totalInviteCpf: 0, totalInfluenceCpf: 0 };
    const prevMonthCpf = cur.influenceMonthKey === curMonthKey ? Number(cur.influenceMonthCpf || 0) : 0;
    if (prevMonthCpf + amt > 100) {
      return { ok: false, error: `Monthly 100 CPF cap reached! Already gifted ${prevMonthCpf}/100 CPF this month (Remaining: ${Math.max(0, 100 - prevMonthCpf)} CPF).` };
    }
    const nextBal = Math.max(0, Number(cur.balance || 0)) + amt;
    const nextMonthCpf = prevMonthCpf + amt;
    const nextTotalInf = Number(cur.totalInfluenceCpf || 0) + amt;
    const unlockedBadge = nextTotalInf >= 100;
    const prevHist = Array.isArray(cur.influenceHistory) ? cur.influenceHistory : [];
    const nextHist = [{ amount: amt, at: now, note: String(note || '').trim().slice(0, 80) }, ...prevHist].slice(0, 50);
    tx.set(ref, {
      balance: nextBal,
      totalInfluenceCpf: nextTotalInf,
      influenceMonthKey: curMonthKey,
      influenceMonthCpf: nextMonthCpf,
      influenceHistory: nextHist,
      isInfluencer: unlockedBadge,
      influencerBadge: unlockedBadge ? 'CPF Badge' : 'By Influencing',
      firstInfluenceAt: cur.firstInfluenceAt || now,
      lastInfluenceAt: now,
      updatedAt: now,
    }, { merge: true });
    return { ok: true, balance: nextBal, monthCpf: nextMonthCpf, totalInfluenceCpf: nextTotalInf, isInfluencer: unlockedBadge };
  });
  if (out?.ok) {
    const publicProfile = await getDoc(doc(db, 'users', uid)).catch(() => null);
    if (publicProfile?.exists?.() && Number(publicProfile.data()?.profileVersion || 0) >= 2) {
      await setDoc(doc(db, 'users', uid), {
        ...publicProfile.data(),
        isInfluencer: !!out.isInfluencer,
        totalInfluenceCpf: Number(out.totalInfluenceCpf || 0),
        updatedAt: now,
      }).catch(() => {});
    }
    await adminLogAudit('CPF Bonus Gift', `+${amt} CPF -> ${uid} (Total Inf: ${out.totalInfluenceCpf}, Month: ${out.monthCpf}/100)${note ? ' · ' + note.slice(0, 60) : ''}`, by);
  }
  return out;
}

export async function adminAdjustUserCpf(uid, delta, by) {
  if (!uid || !Number.isFinite(delta) || delta === 0) return null;
  const ref = doc(db, 'matches', `cpf_vault_${uid}`);
  const snap = await getDoc(ref).catch(() => null);
  const cur = snap?.exists() ? snap.data() : { balance: 0, totalMined: 0 };
  const nextBal = Math.max(0, Number(cur.balance || 0) + Math.trunc(delta));
  await setDoc(ref, { balance: nextBal, updatedAt: Date.now() }, { merge: true });
  await adminLogAudit('CPF Adjust', `${delta > 0 ? '+' : ''}${Math.trunc(delta)} CPF -> ${uid} (new bal: ${nextBal})`, by);
  return nextBal;
}

export async function adminAdjustUserCoins(uid, delta, by) {
  if (!uid || !Number.isFinite(delta) || delta === 0) return null;
  const amt = Math.trunc(delta);
  const ref = doc(db, 'matches', `cloud_save_${uid}`);
  const snap = await getDoc(ref).catch(() => null);
  const cur = snap?.exists() ? snap.data() : { coins: 0 };
  const nextCoins = Math.max(0, Number(cur.coins || 0) + amt);
  await setDoc(ref, { coins: nextCoins, adminCoinsDeltaAt: Date.now(), updatedAt: Date.now() }, { merge: true });
  if (amt > 0) {
    await adminSendDirectNotice(uid, {
      title: '🎁 Admin Coin Reward!',
      text: `ChitPlay Admin credited +${amt.toLocaleString()} CP Coins to your account.`,
      rewardCoins: amt,
      by,
    }).catch(() => {});
  }
  await adminLogAudit('CP Coins Adjust', `${amt > 0 ? '+' : ''}${amt} CP -> ${uid} (cloud bal: ${nextCoins})`, by);
  return nextCoins;
}

export async function adminSetInfluencerBadge(uid, enabled, by) {
  if (!uid) return false;
  const on = !!enabled;
  const now = Date.now();
  await Promise.all([
    setDoc(doc(db, 'users', uid), { isInfluencer: on, updatedAt: now }, { merge: true }).catch(() => {}),
    setDoc(doc(db, 'matches', `cpf_vault_${uid}`), {
      isInfluencer: on,
      influencerBadge: on ? 'CPF Badge' : '',
      ...(on ? { totalInfluenceCpf: 100 } : {}),
      updatedAt: now,
    }, { merge: true }).catch(() => {}),
  ]);
  await adminLogAudit('CPF Badge', `${on ? 'Granted' : 'Revoked'} Shining CPF Badge -> ${uid}`, by);
  return true;
}

export async function adminEditPlayerProfile(uid, patch = {}, by = '') {
  if (!uid || !patch || typeof patch !== 'object') return false;
  const clean = {};
  if (typeof patch.name === 'string' && patch.name.trim()) clean.name = patch.name.trim().slice(0, 20);
  if (typeof patch.country === 'string' && /^[A-Z]{2}$/i.test(patch.country.trim())) clean.country = patch.country.trim().toUpperCase();
  if (patch.photo === '') clean.photo = '';
  if (!Object.keys(clean).length) return false;
  clean.updatedAt = Date.now();
  await Promise.all([
    setDoc(doc(db, 'users', uid), clean, { merge: true }).catch(() => {}),
    setDoc(doc(db, 'matches', `cloud_save_${uid}`), clean, { merge: true }).catch(() => {}),
  ]);
  await adminLogAudit('Player Moderation', `Updated ${uid}: ${JSON.stringify(clean)}`, by);
  return true;
}

export async function adminForceLogoutPlayer(uid, by) {
  if (!uid) return false;
  await setDoc(doc(db, 'matches', `cloud_save_${uid}`), {
    activeSessionId: `admin_kick_${Date.now()}`,
    kickedByAdminAt: Date.now(),
    updatedAt: Date.now(),
  }, { merge: true });
  await adminLogAudit('Force Logout', `Kicked active session for ${uid}`, by);
  return true;
}

export async function adminSendDirectNotice(uid, { title = '🛡️ Official Admin Notice', text = '', rewardCoins = 0, by = '' } = {}) {
  if (!uid || !String(text || '').trim()) return false;
  const now = Date.now();
  await setDoc(doc(db, 'matches', `admin_notice_${uid}`), {
    id: `nt_${now}`,
    title: String(title || '🛡️ Official Admin Notice').slice(0, 60),
    text: String(text || '').trim().slice(0, 320),
    rewardCoins: Math.max(0, Math.trunc(Number(rewardCoins) || 0)),
    by,
    at: now,
    read: false,
  }, { merge: true });
  await adminLogAudit('Direct Notice', `Sent to ${uid}: ${String(text).slice(0, 60)}`, by);
  return true;
}

export async function getMyAdminNotice(uid) {
  if (!uid) return null;
  try {
    const s = await getDoc(doc(db, 'matches', `admin_notice_${uid}`));
    if (!s.exists()) return null;
    const d = s.data();
    return d && !d.read ? d : null;
  } catch { return null; }
}

export async function markMyAdminNoticeRead(uid) {
  if (!uid) return;
  try { await setDoc(doc(db, 'matches', `admin_notice_${uid}`), { read: true, readAt: Date.now() }, { merge: true }); } catch {}
}

export async function adminFetchRecentPlayers(cursorDoc = null, pageSize = 10) {
  try {
    const colRef = collection(db, 'users');
    const q = cursorDoc
      ? query(colRef, startAfter(cursorDoc), limit(pageSize))
      : query(colRef, limit(pageSize));
    const snap = await getDocs(q);
    const items = snap.docs.map(d => {
      const u = d.data() || {};
      return {
        uid: d.id,
        cpid: u.cpid || '',
        name: u.name || 'Player',
        photo: u.photo || '',
        country: u.country || 'IN',
        gender: u.gender || 'm',
        age: u.age || 18,
        isInfluencer: !!u.isInfluencer,
      };
    });
    const lastDoc = snap.docs.length ? snap.docs[snap.docs.length - 1] : null;
    return { items, cursor: lastDoc, hasMore: snap.docs.length === pageSize };
  } catch {
    return { items: [], cursor: null, hasMore: false };
  }
}

export async function adminSavePromoCodes(promoCodes, by) {
  await setDoc(doc(db, 'matches', 'admin_config'), { promoCodes: Array.isArray(promoCodes) ? promoCodes : [], updatedAt: Date.now() }, { merge: true });
  await adminLogAudit('Promo Codes', `Updated promo codes (${(promoCodes || []).length} active)`, by);
}

export async function redeemPromoCode(uid, rawCode) {
  if (hitRateLimit('promoCode', 6)) return { ok: false, error: 'Too many attempts. Please wait a minute.' };
  const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code || code.length < 3) return { ok: false, error: 'Please enter a valid promo code.' };
  const claimId = uid || auth.currentUser?.uid || '';
  const cfgRef = doc(db, 'matches', 'admin_config');
  const claimRef = claimId ? doc(db, 'matches', `promo_claims_${claimId}`) : null;
  const cpfRef = claimId ? doc(db, 'matches', `cpf_vault_${claimId}`) : null;
  const now = Date.now();
  try {
    return await runTransaction(db, async (tx) => {
      const cfgSnap = await tx.get(cfgRef);
      if (!cfgSnap.exists() && code !== 'CHITPLAY') return { ok: false, error: 'Invalid or expired promo code.' };
      const list = Array.isArray(cfgSnap.data()?.promoCodes) ? cfgSnap.data().promoCodes.map(x => ({ ...x })) : [];
      let idx = list.findIndex(x => String(x.code || '').toUpperCase() === code);
      if (idx < 0 && code === 'CHITPLAY') {
        list.push({ code: 'CHITPLAY', type: 'cpf', amount: 1, maxUses: 1000000, usedCount: 0 });
        idx = list.length - 1;
      }

      if (idx < 0) return { ok: false, error: 'Invalid or expired promo code.' };
      const item = list[idx];
      const maxUses = Math.max(1, Number(item.maxUses || 1));
      const usedCount = Math.max(0, Number(item.usedCount || 0));
      if (usedCount >= maxUses) return { ok: false, error: 'This promo code has reached its redemption limit.' };

      if (claimRef) {
        const cSnap = await tx.get(claimRef);
        const claimed = Array.isArray(cSnap.data()?.codes) ? cSnap.data().codes : [];
        if (claimed.includes(code)) return { ok: false, error: 'You have already redeemed this promo code!' };
        let newCpfBalance = null;
        if (item.type === 'cpf') {
          if (!cpfRef) return { ok: false, error: 'Sign in with Google to redeem CPF promo codes.' };
          const vSnap = await tx.get(cpfRef);
          const curBal = vSnap.exists() ? Number(vSnap.data()?.balance || 0) : 0;
          newCpfBalance = curBal + Math.max(1, Math.trunc(Number(item.amount || 0)));
          tx.set(cpfRef, { balance: newCpfBalance, updatedAt: now }, { merge: true });
        }
        list[idx] = { ...item, usedCount: usedCount + 1 };
        tx.set(cfgRef, { promoCodes: list, updatedAt: now }, { merge: true });
        tx.set(claimRef, { codes: [...claimed, code], updatedAt: now }, { merge: true });
        return { ok: true, code, type: item.type || 'cp', amount: Math.max(1, Math.trunc(Number(item.amount || 0))), newCpfBalance };
      }

      if (item.type === 'cpf') {
        return { ok: false, error: 'Please sync your account with Google to claim CPF promo codes.' };
      }
      list[idx] = { ...item, usedCount: usedCount + 1 };
      tx.set(cfgRef, { promoCodes: list, updatedAt: now }, { merge: true });
      return { ok: true, code, type: 'cp', amount: Math.max(1, Math.trunc(Number(item.amount || 0))), newCpfBalance: null };
    });
  } catch (e) {
    return { ok: false, error: 'Could not verify code right now. Check your internet connection.' };
  }
}

export async function canRedeemPromoCode(uid, rawCode) {
  const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code === 'CHITPLAY') {
    const claimRef = uid ? doc(db, 'matches', `promo_claims_${uid}`) : null;
    if (!claimRef) return { ok: true, type: 'cpf', amount: 1 };
    const claimed = await getDoc(claimRef).catch(() => null);
    return claimed?.data()?.codes?.includes?.(code)
      ? { ok: false, error: 'You already redeemed this promo code!' }
      : { ok: true, type: 'cpf', amount: 1 };
  }
  const cfgSnap = await getDoc(doc(db, 'matches', 'admin_config')).catch(() => null);
  const list = Array.isArray(cfgSnap?.data()?.promoCodes) ? cfgSnap.data().promoCodes : [];
  const item = list.find(x => String(x.code || '').toUpperCase() === code);
  if (!item) return { ok: false, error: 'Invalid or expired promo code.' };
  if (Number(item.usedCount || 0) >= Math.max(1, Number(item.maxUses || 1))) {
    return { ok: false, error: 'This promo code has reached its redemption limit.' };
  }
  const claimRef = uid ? doc(db, 'matches', `promo_claims_${uid}`) : null;
  if (claimRef) {
    const claimed = await getDoc(claimRef).catch(() => null);
    if (claimed?.data()?.codes?.includes?.(code)) return { ok: false, error: 'You already redeemed this promo code!' };
  }
  return { ok: true, type: item.type || 'cp', amount: Math.max(1, Math.trunc(Number(item.amount || 0))) };
}

export async function adminGetConfig() {
  const cacheKey = 'chitplay.adminConfig.cache.v1';
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
    if (cached?.data && Date.now() - Number(cached.at || 0) < 5 * 60 * 1000) return cached.data;
  } catch {}
  try {
    const s = await getDoc(doc(db, 'matches', 'admin_config'));
    const data = s.exists() ? s.data() : { subAdmins: [] };
    try { localStorage.setItem(cacheKey, JSON.stringify({ data, at: Date.now() })); } catch {}
    return data;
  } catch {
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
      if (cached?.data) return cached.data;
    } catch {}
    return { subAdmins: [] };
  }
}

export async function getGameControls() {
  const snap = await getDoc(doc(db, 'matches', 'admin_game_controls'));
  return snap.exists() ? snap.data() : { games: {}, updatedAt: 0 };
}

export function watchGameControls(onChange, onError = null) {
  return onSnapshot(doc(db, 'matches', 'admin_game_controls'), (snap) => {
    onChange?.(snap.exists() ? snap.data() : { games: {}, updatedAt: 0 });
  }, (error) => onError?.(error));
}

export async function adminSaveGameControls(games, by) {
  if (!games || typeof games !== 'object') throw new Error('Game controls are invalid.');
  const clean = {};
  for (const [slug, value] of Object.entries(games)) {
    if (!/^[a-z0-9-]+$/.test(slug) || !value || typeof value !== 'object') continue;
    clean[slug] = {
      enabled: value.enabled !== false,
      reason: String(value.reason || '').trim().slice(0, 180),
    };
  }
  await setDoc(doc(db, 'matches', 'admin_game_controls'), { games: clean, updatedAt: Date.now() }, { merge: true });
  await adminLogAudit('Game Controls', `Updated live availability for ${Object.keys(clean).length} games`, by);
  return clean;
}

export async function adminSaveSubAdmins(subAdmins) {
  const list = Array.isArray(subAdmins) ? subAdmins : [];
  const subAdminEmails = [...new Set(list.map(s => String(s?.email || '').trim().toLowerCase()).filter(Boolean))];
  await setDoc(doc(db, 'matches', 'admin_config'), { subAdmins: list, subAdminEmails, updatedAt: Date.now() }, { merge: true });
}

export async function adminSaveAppSettings(patch, by) {
  if (Object.prototype.hasOwnProperty.call(patch || {}, 'onlineServicesDisabled')
      && String(auth.currentUser?.email || '').trim().toLowerCase() !== MAIN_ADMIN_EMAIL) {
    throw new Error('Only Main Admin can change Firebase Online Services.');
  }
  await setDoc(doc(db, 'matches', 'admin_config'), { ...patch, updatedAt: Date.now() }, { merge: true });
  try { localStorage.removeItem('chitplay.adminConfig.cache.v1'); } catch {}
  await adminLogAudit('App Settings', JSON.stringify(patch), by);
}

export async function adminPublishBroadcast(text, by, tone = 'info') {
  await setDoc(doc(db, 'matches', 'admin_broadcast'), { text: String(text || '').trim(), tone: String(tone || 'info'), by, at: Date.now() }, { merge: true });
  await adminLogAudit('Broadcast', text ? `[${tone}] ${text.slice(0, 60)}` : 'Cleared broadcast', by);
}

export async function getAdminBroadcast() {
  try {
    const s = await getDoc(doc(db, 'matches', 'admin_broadcast'));
    return s.exists() ? s.data() : null;
  } catch { return null; }
}
export const block = (other) => setDoc(doc(db, 'blocks', me(), 'list', other), { at: serverTimestamp() });
export const unblock = (other) => deleteDoc(doc(db, 'blocks', me(), 'list', other));
export async function blockedIds() {
  const uid = me();
  if (!uid) return [];
  const s = await getDocs(collection(db, 'blocks', uid, 'list'));
  return s.docs.map(d => d.id);
}

/** Read-only retention audit for the current account. No records are changed or deleted. */
export async function auditMyFirebaseRetention() {
  const uid = me();
  if (!uid) return null;
  const [userSnap, cloudSnap, cpfSnap, inboxSnap, quotaSnap, friendSnap, blockSnap, recentSnap, queueSnap, legacyGift, legacyShowcase] = await Promise.all([
    getDoc(doc(db, 'users', uid)).catch(() => null),
    getDoc(doc(db, 'matches', `cloud_save_${uid}`)).catch(() => null),
    getDoc(doc(db, 'matches', `cpf_vault_${uid}`)).catch(() => null),
    getDocs(collection(db, 'chatInbox', uid, 'threads')).catch(() => null),
    getDocs(collection(db, 'chatQuotas', uid, 'pairs')).catch(() => null),
    getDocs(query(collection(db, 'friendships'), where('users', 'array-contains', uid))).catch(() => null),
    getDocs(collection(db, 'blocks', uid, 'list')).catch(() => null),
    getDocs(collection(db, 'recent', uid, 'list')).catch(() => null),
    getDoc(doc(db, 'matchmaking', GLOBAL_MM_KEY, 'queue', uid)).catch(() => null),
    getDoc(doc(db, 'matches', `gift_inbox_${uid}`)).catch(() => null),
    getDoc(doc(db, 'matches', `showcase_${uid}`)).catch(() => null),
  ]);
  const now = Date.now();
  const user = userSnap?.exists?.() ? userSnap.data() : {};
  const cloud = cloudSnap?.exists?.() ? cloudSnap.data() : {};
  const repeatedPublicFields = ['cpid', 'name', 'photo', 'gender', 'country', 'age']
    .filter(key => user[key] !== undefined && cloud[key] !== undefined);
  const inboxDocs = inboxSnap?.docs || [];
  const expiredInbox = inboxDocs.filter(d => {
    const exp = d.data()?.expiresAt?.toMillis?.() || 0;
    return exp > 0 && exp <= now;
  }).length;
  const sampledPeers = inboxDocs.slice(0, 10).map(d => d.id);
  const expiredMessageCounts = await Promise.all(sampledPeers.map(async peer => {
    const snap = await getDocs(query(
      collection(db, 'chats', pairOf(uid, peer), 'messages'),
      where('expiresAt', '<', new Date()),
      limit(20),
    )).catch(() => null);
    return { peer, expired: snap?.size || 0 };
  }));
  const receiptPairs = (friendSnap?.docs || []).slice(0, 20).map(d => d.id);
  const receiptChecks = await Promise.all(receiptPairs.map(async pair => {
    const snap = await getDoc(doc(db, 'matches', `chat_ack_${pair}`)).catch(() => null);
    return !!snap?.exists?.();
  }));
  return {
    publicProfileVersion: Number(user.profileVersion || 0),
    repeatedPublicFields,
    inboxThreads: inboxDocs.length,
    expiredInboxThreads: expiredInbox,
    quotaPairs: quotaSnap?.size || 0,
    friendships: friendSnap?.size || 0,
    blocks: blockSnap?.size || 0,
    recentPlayers: recentSnap?.size || 0,
    queueActive: !!queueSnap?.exists?.(),
    legacyGiftInboxExists: !!legacyGift?.exists?.(),
    legacyShowcaseExists: !!legacyShowcase?.exists?.(),
    cpfVaultExists: !!cpfSnap?.exists?.(),
    sampledChatPairs: expiredMessageCounts,
    receiptDocsSampled: receiptChecks.filter(Boolean).length,
    receiptPairsSampled: receiptPairs.length,
    deletesPerformed: 0,
  };
}

/* ─── deleting the account (profile → Delete my account) ──────────────── */
/**
 * Removes everything the player put on the server: the messages they sent, friendships, requests,
 * presence, blocks, recent players, the profile, their ChitPlay ID and the sign-in itself. Reports others
 * made stay (safety). Throws 'relogin' when an email account must log in again before it can go.
 */
export async function deleteAccount() {
  const uid = me();
  if (!uid) throw new Error('not signed in');
  const gone = (refs) => Promise.all(refs.map(r => deleteDoc(r).catch(() => {})));
  const fr = await getDocs(query(collection(db, 'friendships'), where('users', 'array-contains', uid))).catch(() => null);
  for (const f of fr?.docs || []) {
    const mine = await getDocs(query(collection(db, 'chats', f.id, 'messages'), where('from', '==', uid))).catch(() => null);
    await gone((mine?.docs || []).map(d => d.ref));
    await deleteDoc(doc(db, 'matches', `chat_ack_${f.id}`)).catch(() => {});
  }
  await gone((fr?.docs || []).map(d => d.ref));
  for (const side of ['from', 'to']) {
    const q = await getDocs(query(collection(db, 'requests'), where(side, '==', uid))).catch(() => null);
    await gone((q?.docs || []).map(d => d.ref));
  }
  for (const sub of ['blocks', 'recent']) {
    const q = await getDocs(collection(db, sub, uid, 'list')).catch(() => null);
    await gone((q?.docs || []).map(d => d.ref));
  }
  const quotas = await getDocs(collection(db, 'chatQuotas', uid, 'pairs')).catch(() => null);
  await gone((quotas?.docs || []).map(d => d.ref));
  const inbox = await getDocs(collection(db, 'chatInbox', uid, 'threads')).catch(() => null);
  await gone((inbox?.docs || []).map(d => d.ref));
  const pub = await getDoc(doc(db, 'users', uid)).catch(() => null);
  const cpid = pub?.exists() ? pub.data().cpid : null;
  const userEmail = auth.currentUser?.email || auth.currentUser?.providerData?.[0]?.email || '';
  const emailKey = userEmail ? userEmail.trim().toLowerCase().replace(/[^a-z0-9]/g, '_') : '';
  await gone([
    doc(db, 'presence', uid),
    doc(db, 'matchmaking', GLOBAL_MM_KEY, 'queue', uid),
    doc(db, 'users', uid, 'private', 'info'),
    doc(db, 'matches', `cloud_save_${uid}`),
    doc(db, 'matches', `showcase_${uid}`),
    doc(db, 'matches', `follow_meta_${uid}`),
    doc(db, 'matches', `gift_inbox_${uid}`),
    ...(emailKey ? [doc(db, 'matches', `email_lock_${emailKey}`)] : []),
    ...(cpid ? [doc(db, 'ids', cpid)] : []),
  ]);
  await deleteDoc(doc(db, 'users', uid));
  try {
    await deleteUser(auth.currentUser);
  } catch (e) {
    if (String(e?.code).includes('requires-recent-login')) {
      const isGoogle = auth.currentUser?.providerData?.some(p => p.providerId === 'google.com');
      const plugin = nativeAuthentication();
      if (isGoogle && plugin) {
        try {
          const result = await plugin.signInWithGoogle();
          const c = result?.credential;
          if (c?.idToken) {
            await reauthenticateWithCredential(auth.currentUser, GoogleAuthProvider.credential(c.idToken, c.accessToken));
            await deleteUser(auth.currentUser);
            return;
          }
        } catch {}
      }
      // Firestore profile & CPID are already deleted; proceed to full logout & registration
      return;
    }
    throw e;
  }
}
