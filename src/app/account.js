/**
 * The player's ChitPlay account in the Android app: guest or email sign-in, their unique ChitPlay ID,
 * country, age and selected profile mark. Google sign-in is shown in onboarding when it is configured.
 *
 * The ID is made here (CP + 8 digits) and atomically claimed in Firebase. Everything social reads the
 * same account record from this module.
 */
import { profile } from '../persistence/profile-store.js?v=20261120-0817';
import { generateDefaultAvatar } from '../arcade/photo.js?v=20261120-0817';

const KEY = 'chitplay.account.v1';

/** The same free-message allowance for every adult account (20 free messages per person). */
export const MESSAGE_ALLOWANCE = 20;
/** Voice chat runs this long before a rewarded ad keeps it going. */
export const VOICE_FREE_MS = 3 * 60 * 1000;
/** Chatting and talking with people you don't know is for grown-ups only (Google Play's rules). */
export const ADULT_AGE = 18;
export const MIN_AGE = 13;

const isApp = () => !!window.Capacitor?.isNativePlatform?.();

export function calcAgeFromDob(dob) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dob || ''))) return null;
  const [year, month, day] = dob.split('-').map(Number);
  const birth = new Date(year, month - 1, day);
  if (birth.getFullYear() !== year || birth.getMonth() !== month - 1 || birth.getDate() !== day) return null;
  const now = new Date();
  let age = now.getFullYear() - year;
  if (now.getMonth() < month - 1 || (now.getMonth() === month - 1 && now.getDate() < day)) age--;
  return age >= 0 && age <= 120 ? age : null;
}

export function isBirthdayToday(dob) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dob || ''))) return false;
  const [, month, day] = dob.split('-').map(Number);
  const now = new Date();
  return now.getMonth() + 1 === month && now.getDate() === day;
}

export function canChangeDobThisMonth(a = account()) {
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const used = Number(a?.dobEditMonth === ym ? a?.dobEditCount || 0 : 0);
  return { allowed: used < 3, remaining: Math.max(0, 3 - used), ym, used };
}

export function validateGamerName(value) {
  const name = String(value || '').replace(/\s+/g, ' ').trim();
  if (name.length < 2) return { ok: false, name, reason: 'Name must be at least 2 characters.' };
  if (name.length > 20) return { ok: false, name, reason: 'Name must be 20 characters or fewer.' };
  if (!/[\p{L}\p{N}]/u.test(name)) return { ok: false, name, reason: 'Name must contain a letter or number.' };
  return { ok: true, name, reason: '' };
}

export function account() {
  try {
    const a = JSON.parse(localStorage.getItem(KEY));
    if (a && /^CP\d{8}$/.test(a.id) && a.country && a.gender) return a;
  } catch { /* none yet */ }
  return null;
}
function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* storage full: still works this visit */ } return a; }

/** A new ChitPlay ID: CP and eight digits, from the phone's secure random numbers. */
export function newId() {
  const n = new Uint32Array(1);
  (globalThis.crypto || window.crypto).getRandomValues(n);
  return `CP${String(10000000 + (n[0] % 90000000))}`;
}

/**
 * Signing up: name, country (ISO code), age and gender; provider 'guest' or 'email', with the server's
 * user id (uid) and email when signed in there. id: the ChitPlay ID the server confirmed, if any.
 */
export function createGuest({ name, country, age, gender, provider = 'guest', uid = null, email = null, id = null }) {
  const clean = String(name || '').trim();
  if (clean) profile.setName(clean);
  profile.setGender(gender);
  try {
    if (!localStorage.getItem('chitplay.photo')) {
      generateDefaultAvatar(clean || gender || 'Gamer');
    }
  } catch {}
  return save({
    v: 1, id: id && /^CP\d{8}$/.test(id) ? id : newId(), provider, uid, email, synced: false, country: String(country || 'IN').toUpperCase(),
    age: Math.max(MIN_AGE, Math.min(99, Math.floor(Number(age) || 0))), gender: gender === 'f' ? 'f' : 'm',
    createdAt: Date.now(),
  });
}

/** Changes to the account after sign-up (country, age, gender). */
export function updateAccount(change) {
  const a = account();
  if (!a) return null;
  if (change.gender) profile.setGender(change.gender);
  const clean = { ...a, ...change };
  clean.country = /^[A-Z]{2}$/.test(String(clean.country || '').toUpperCase()) ? clean.country.toUpperCase() : a.country;
  clean.gender = (change.gender ?? a.gender) === 'f' ? 'f' : 'm';
  return save(clean);
}

/** Is Google sign-in available yet? (Needs the app's Firebase project: see chitplay-android/README.) */
/** Forgets the account on this phone (after it was deleted on the server). */
export function forgetAccount() { try { localStorage.removeItem(KEY); } catch { /* fine */ } }

export const googleReady = () => isApp() && !!(window.Capacitor?.Plugins?.FirebaseAuthentication || window.Capacitor?.registerPlugin);

/** Grown-ups only for chat and voice with people outside your friends. */
export const canChat = (a = account()) => !!a && a.age >= ADULT_AGE && a.provider !== 'guest';

/** A country's flag, from its two-letter code. */
export const flagOf = (code) => String(code || '').toUpperCase().replace(/[A-Z]/g, c => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65));
/** The selected profile mark shown next to a name in games and chat. */
export const genderMark = (g) => (g === 'f' ? { icon: '♀', color: '#ff5fa8', label: 'Female' } : { icon: '♂', color: '#3d8bff', label: 'Male' });

/** Countries to choose from, localized in English for consistent app UI. */
export function countryList() {
  const CODES = 'AF AL DZ AR AM AU AT AZ BH BD BY BE BJ BT BO BA BW BR BN BG BF KH CM CA CL CN CO CR HR CU CY CZ DK DO EC EG SV EE ET FJ FI FR GA GE DE GH GR GT GN HT HN HK HU IS IN ID IR IQ IE IL IT CI JM JP JO KZ KE KW KG LA LV LB LR LY LT LU MO MG MW MY MV ML MT MU MX MD MN ME MA MZ MM NA NP NL NZ NI NE NG MK NO OM PK PS PA PG PY PE PH PL PT QA RO RU RW SA SN RS SG SK SI SO ZA KR SS ES LK SD SE CH SY TW TJ TZ TH TG TT TN TR TM UG UA AE GB US UY UZ VE VN YE ZM ZW'.split(' ');
  let names = null;
  try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch { /* old phone */ }
  return CODES.map(code => ({ code, name: names?.of(code) || code, flag: flagOf(code) })).sort((a, b) => a.name.localeCompare(b.name));
}
