/**
 * On-device checks for chat (no server, no cost): abuse and sexual talk in English and Hindi/Hinglish,
 * written plainly or dressed up (sp@ced, l33t, stretched letters), and contact details that strangers
 * should not swap in a game chat (phone numbers, emails, links, "add me on WhatsApp/Insta").
 *
 * check(text) → { ok, reason, clean }: ok=false means the message is not sent; clean is the text with
 * the bad words starred out, for the rare place where showing a softened copy is better than nothing.
 * The lists are short on purpose: the words people actually use, not every spelling of everything.
 */

// root words; a message is caught when one appears as a word or the start of one (after normalising)
const ABUSE = [
  // English
  'fuck', 'fck', 'fuk', 'shit', 'bitch', 'bastard', 'asshole', 'dick', 'cunt', 'slut', 'whore', 'motherfucker', 'retard', 'nigga', 'nigger', 'faggot', 'wanker', 'bollocks', 'prick', 'twat',
  // Hindi / Hinglish
  'madarchod', 'mc', 'bc', 'behenchod', 'bhenchod', 'bhosdi', 'bhosdike', 'bhosda', 'chutiya', 'chutiye', 'chut', 'lund', 'lauda', 'loda', 'laude', 'gaand', 'gand', 'gandu', 'randi', 'harami', 'haramkhor', 'kamina', 'kutta', 'kutti', 'saala', 'saali', 'jhatu', 'tatte', 'bhadwa', 'bhadwe', 'chod', 'chodu', 'gaandu', 'mkc', 'bkl', 'bsdk', 'lodu',
];
const SEXUAL = ['sex', 'sexy', 'nude', 'nudes', 'naked', 'boobs', 'boob', 'tits', 'pussy', 'porn', 'horny', 'blowjob', 'xxx', 'cum', 'condom', 'nangi', 'nanga', 'sexting', 'dick pic', 'send pic', 'bra', 'panty', 'chudai', 'chudi', 'sambhog'];
// short words that are also parts of ordinary words: only caught as whole words
const WHOLE_ONLY = new Set(['mc', 'bc', 'cum', 'bra', 'gand', 'chut', 'chod', 'dick', 'prick', 'sex', 'xxx', 'loda', 'mkc', 'bkl', 'kutta', 'kutti', 'saala', 'saali', 'kamina']);

const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i', '|': 'i', '+': 't' };

/** Lower case, l33t and look-alikes back to letters, accents off, letters stretched three times or more cut to one. */
export function normalise(text) {
  return String(text || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[0134578@$!|+]/g, c => LEET[c] || c)
    .replace(/(\p{L})\1{2,}/gu, '$1');
}
/** The same text with everything but letters taken out, so "f u c k" and "f.u.c.k" are caught too. */
const squash = (t) => t.replace(/[^\p{L}]+/gu, '');

const words = (t) => t.split(/[^\p{L}]+/u).filter(Boolean);
function hits(list, norm) {
  const ws = words(norm);
  const joined = squash(norm);
  for (const w of list) {
    if (w.includes(' ')) { if (norm.includes(w)) return w; continue; }
    if (WHOLE_ONLY.has(w)) { if (ws.includes(w)) return w; continue; }
    if (ws.some(x => x.startsWith(w))) return w;
    // spelled out with gaps ("f u c k"): only for longer words, so short ones don't match inside others
    if (w.length >= 4 && joined.includes(w) && /(\p{L}[^\p{L}]+){3}/u.test(norm)) return w;
  }
  return null;
}

const PHONE = /(?:\+?\d[\s\-().]?){8,}/;                       // 8+ digits, however spaced
const EMAIL = /[a-z0-9._%+-]+\s*(?:@|\(at\)|\[at\])\s*[a-z0-9.-]+\s*(?:\.|dot)\s*[a-z]{2,}/i;
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|in|net|org|io|me|ly|app|xyz|link)\b)/i;
const CONTACT_ASK = /\b(whats\s*app|watsapp|wp\s*no|insta(gram)?|snap(chat)?|telegram|facebook|fb\s*id|number\s*(do|de|dena|bhejo)|mobile\s*(no|number)|call\s*me|dm\s*me)\b/i;

/**
 * Is this message all right to send?
 * reason: 'abuse' | 'sexual' | 'contact' | 'empty' | 'long'.
 */
export function check(text, { maxLength = 300 } = {}) {
  const raw = String(text || '').trim();
  if (!raw) return { ok: false, reason: 'empty', clean: '' };

  // Game challenges, pokes, and gifts are internal system messages and should bypass safety checks
  if (raw.includes('[CHALLENGE:') || raw.includes('[GIFT:') || raw.includes('[POKE]') || raw.includes('[CHAT_REQUEST_ACCEPTED]')) {
    return { ok: true, reason: null, clean: raw };
  }

  if (raw.length > maxLength) return { ok: false, reason: 'long', clean: raw.slice(0, maxLength) };
  const norm = normalise(raw);
  if (hits(ABUSE, norm)) return { ok: false, reason: 'abuse', clean: starOut(raw) };
  if (hits(SEXUAL, norm)) return { ok: false, reason: 'sexual', clean: starOut(raw) };
  if (PHONE.test(raw.replace(/[o]/gi, '0')) || EMAIL.test(raw) || LINK.test(raw) || CONTACT_ASK.test(norm)) return { ok: false, reason: 'contact', clean: raw };
  return { ok: true, reason: null, clean: raw };
}

/** What to tell the sender when a message is held back. */
export const WHY = {
  abuse: 'That message has words that hurt people, so it was not sent.',
  sexual: 'Adult talk is not allowed in ChitPlay chat, so it was not sent.',
  contact: 'For your safety, phone numbers, links and other apps can’t be shared here.',
  long: 'That message is too long.',
  empty: '',
};

function starOut(raw) {
  return raw.split(/(\s+)/).map((w) => {
    const n = normalise(w);
    return hits(ABUSE, n) || hits(SEXUAL, n) ? w[0] + '*'.repeat(Math.max(1, w.length - 1)) : w;
  }).join('');
}
