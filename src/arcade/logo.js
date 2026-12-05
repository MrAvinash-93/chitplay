/**
 * Every game's logo, drawn in code: a glossy tile in the game's own colour, a pattern for its kind
 * (dice dots, card suits, paper lines, arcade stars), the game's emblem, its name on a ribbon, and
 * the little ChitPlay mark in the top right corner. Plain SVG text: no image files to download.
 */
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// the ChitPlay icon (assets/icon.svg), made small
const MARK = '<rect width="512" height="512" rx="104" fill="#b5341f"/><g transform="rotate(-7 256 256)"><path d="M86 118h340v262l-28 14-30-12-32 14-30-14-30 14-32-12-30 12-30-14-30 12-28-10z" fill="#f6ecd2"/><path d="M238 182a68 68 0 1 0 0 124" fill="none" stroke="#24357f" stroke-width="40" stroke-linecap="round"/><path d="M290 332V168h44a50 50 0 0 1 0 100h-44" fill="none" stroke="#c8272d" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/></g>';
const PATTERN = {
  Board: (id) => `<pattern id="p${id}" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="2.6" fill="#fff" opacity=".13"/><circle cx="19" cy="19" r="2.6" fill="#fff" opacity=".13"/></pattern>`,
  Cards: (id) => `<pattern id="p${id}" width="34" height="34" patternUnits="userSpaceOnUse"><text x="4" y="16" font-size="13" fill="#fff" opacity=".14">♠</text><text x="20" y="32" font-size="13" fill="#fff" opacity=".14">♥</text></pattern>`,
  Dice: (id) => `<pattern id="p${id}" width="30" height="30" patternUnits="userSpaceOnUse"><rect x="4" y="4" width="14" height="14" rx="3" fill="none" stroke="#fff" stroke-width="1.6" opacity=".15"/><circle cx="11" cy="11" r="1.8" fill="#fff" opacity=".2"/></pattern>`,
  Party: (id) => `<pattern id="p${id}" width="200" height="16" patternUnits="userSpaceOnUse"><path d="M0 15h200" stroke="#fff" stroke-width="1.4" opacity=".14"/></pattern>`,
  Puzzle: (id) => `<pattern id="p${id}" width="28" height="28" patternUnits="userSpaceOnUse"><rect x="3" y="3" width="22" height="22" rx="5" fill="none" stroke="#fff" stroke-width="1.5" opacity=".14"/></pattern>`,
  Arcade: (id) => `<pattern id="p${id}" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M10 6l1.6 3.4 3.6.4-2.7 2.4.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.7-2.4 3.6-.4z" fill="#fff" opacity=".18"/><path d="M0 30h40" stroke="#fff" stroke-width="1" opacity=".08"/></pattern>`,
};
const DETAIL = {
  Board: '<g fill="#fff" opacity=".25"><path d="M18 45h28v28H18zM18 45h14v14H18zM32 59h14v14H32zM154 45h28v28h-28zM154 45h14v14h-14zM168 59h14v14h-14z"/></g>',
  Cards: '<g fill="none" stroke="#fff" stroke-width="2" opacity=".3"><path d="M19 54l15-7 11 19-15 7zM155 66l11-19 15 7-11 19z"/><path d="M29 61h5m-2.5-2.5v5M164 60h5m-2.5-2.5v5" stroke-linecap="round"/></g>',
  Dice: '<g fill="none" stroke="#fff" stroke-width="2" opacity=".3"><rect x="18" y="51" width="25" height="25" rx="6"/><rect x="157" y="51" width="25" height="25" rx="6"/></g><g fill="#fff" opacity=".45"><circle cx="25" cy="58" r="2"/><circle cx="36" cy="69" r="2"/><circle cx="164" cy="58" r="2"/><circle cx="175" cy="69" r="2"/></g>',
  Party: '<g fill="#fff" opacity=".38"><path d="M25 49l5 8-8-2zM170 48l-2 9 8-4zM35 86l2 7-7-3zM163 87l7 3-6 4z"/><circle cx="42" cy="51" r="2"/><circle cx="158" cy="54" r="2"/></g>',
  Puzzle: '<g fill="none" stroke="#fff" stroke-width="2" opacity=".28"><rect x="18" y="48" width="28" height="28" rx="5"/><path d="M32 48v28M18 62h28"/><rect x="154" y="48" width="28" height="28" rx="5"/><path d="M168 48v28M154 62h28"/></g>',
  Arcade: '<g fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".3"><path d="M17 56h23M22 65h18M17 74h23M160 56h23M160 65h18M160 74h23"/><path d="M32 42l3 5 6 1-4 4 1 6-6-3-5 3 1-6-5-4 6-1zM168 42l3 5 6 1-4 4 1 6-6-3-5 3 1-6-5-4 6-1z"/></g>',
};
let n = 0;

/** Crisp custom vector emblems centered inside the r=42 medallion (100, 85) for games whose Unicode emoji is missing or plain on Android. */
const CUSTOM_EMBLEM = {
  dominoes: (id) => `<g filter="none">
<g transform="translate(112 88) rotate(20)">
  <rect x="-13" y="-25" width="26" height="50" rx="5.5" fill="#92400e" opacity=".75" transform="translate(2 3)"/>
  <rect x="-13" y="-25" width="26" height="50" rx="5.5" fill="#f4e4be" stroke="#d97706" stroke-width="2"/>
  <line x1="-9" y1="0" x2="9" y2="0" stroke="#b45309" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="0" cy="-12" r="2.4" fill="#1d4ed8"/>
  <circle cx="-5.5" cy="7.5" r="2.2" fill="#15803d"/>
  <circle cx="5.5" cy="17.5" r="2.2" fill="#15803d"/>
  <circle cx="0" cy="12.5" r="2.2" fill="#15803d"/>
</g>
<g transform="translate(92 83) rotate(-15)">
  <rect x="-16" y="-30" width="32" height="60" rx="6.5" fill="#451a03" opacity=".48" transform="translate(3 4.5)"/>
  <rect x="-16" y="-30" width="32" height="60" rx="6.5" fill="#b45309" transform="translate(1.8 2.2)"/>
  <rect x="-16" y="-30" width="32" height="60" rx="6.5" fill="url(#di${id})" stroke="#f59e0b" stroke-width="2.2"/>
  <path d="M-12 -27h24" stroke="#fff" stroke-opacity=".85" stroke-width="1.8" stroke-linecap="round"/>
  <line x1="-11.5" y1="0" x2="11.5" y2="0" stroke="#b45309" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="0" cy="0" r="2.4" fill="#fbbf24" stroke="#92400e" stroke-width="1"/>
  <circle cx="-7.2" cy="-21" r="2.5" fill="#1e293b"/>
  <circle cx="7.2" cy="-21" r="2.5" fill="#1e293b"/>
  <circle cx="-7.2" cy="-13.5" r="2.5" fill="#1e293b"/>
  <circle cx="7.2" cy="-13.5" r="2.5" fill="#1e293b"/>
  <circle cx="-7.2" cy="-6" r="2.5" fill="#1e293b"/>
  <circle cx="7.2" cy="-6" r="2.5" fill="#1e293b"/>
  <circle cx="-7.2" cy="8.5" r="2.8" fill="#dc2626"/>
  <circle cx="7.2" cy="8.5" r="2.8" fill="#dc2626"/>
  <circle cx="-7.2" cy="21.5" r="2.8" fill="#dc2626"/>
  <circle cx="7.2" cy="21.5" r="2.8" fill="#dc2626"/>
</g>
</g>`,
  'super-over': (id) => `<g>
<g opacity=".95">
  <rect x="85.5" y="55" width="4.8" height="56" rx="2.4" fill="#fde047" stroke="#92400e" stroke-width="1.3"/>
  <rect x="97.6" y="55" width="4.8" height="56" rx="2.4" fill="#fde047" stroke="#92400e" stroke-width="1.3"/>
  <rect x="109.7" y="55" width="4.8" height="56" rx="2.4" fill="#fde047" stroke="#92400e" stroke-width="1.3"/>
  <rect x="84.5" y="52" width="15" height="3.8" rx="1.9" fill="#ef4444" stroke="#7f1d1d" stroke-width=".9"/>
  <rect x="100.5" y="52" width="15" height="3.8" rx="1.9" fill="#ef4444" stroke="#7f1d1d" stroke-width=".9"/>
</g>
<g transform="translate(95 85) rotate(-36)">
  <rect x="-3" y="-36" width="6" height="19" rx="2.5" fill="#0f172a" stroke="#facc15" stroke-width="1.2"/>
  <line x1="-2.5" y1="-30" x2="2.5" y2="-30" stroke="#facc15" stroke-width="1.4"/>
  <line x1="-2.5" y1="-24" x2="2.5" y2="-24" stroke="#facc15" stroke-width="1.4"/>
  <path d="M-7.5 -17h15l1.5 46a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6z" fill="url(#cb${id})" stroke="#92400e" stroke-width="1.8"/>
  <path d="M0 -15v48" stroke="#d97706" stroke-opacity=".55" stroke-width="1.4"/>
  <path d="M-6.5 -4l6.5 7 6.5-7v7l-6.5 7-6.5-7z" fill="#dc2626"/>
  <path d="M-6.5 5l6.5 6 6.5-6v4l-6.5 6-6.5-6z" fill="#1d4ed8"/>
</g>
<g transform="translate(115 97)">
  <circle r="13.5" fill="#450a0a" opacity=".45" transform="translate(1.5 2.5)"/>
  <circle r="13" fill="url(#bl${id})" stroke="#7f1d1d" stroke-width="1.5"/>
  <path d="M-8.5 -8.5A13.5 13.5 0 0 1 8.5 8.5" fill="none" stroke="#fff7ed" stroke-width="1.9" stroke-dasharray="2.4 2.1" stroke-linecap="round"/>
  <circle cx="-4.5" cy="-4.5" r="3" fill="#fff" opacity=".45"/>
</g>
<path d="M121 63l2.2 5.2 5.2 2.2-5.2 2.2-2.2 5.2-2.2-5.2-5.2-2.2 5.2-2.2z" fill="#fef08a"/>
</g>`,
};

const CUSTOM_DEFS = {
  dominoes: (id) => `<linearGradient id="di${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffef9"/><stop offset="1" stop-color="#f3e1b6"/></linearGradient>`,
  'super-over': (id) => `<linearGradient id="cb${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fef3c7"/><stop offset=".5" stop-color="#fde68a"/><stop offset="1" stop-color="#f59e0b"/></linearGradient><radialGradient id="bl${id}" cx="32%" cy="28%" r="72%"><stop offset="0" stop-color="#ff6b6b"/><stop offset=".45" stop-color="#dc2626"/><stop offset="1" stop-color="#7f1d1d"/></radialGradient>`,
};

/** Small standalone vector icon for custom-emblem games (used in Arena, Pause Menu, Lobby & Splash). Returns '' if normal emoji should be used. */
export function gameIconSvg(slug, size = 24) {
  if (!slug || !CUSTOM_EMBLEM[slug]) return '';
  const id = `i${slug.replace(/[^a-z0-9]/gi, '')}${n++}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="56 41 88 88" width="${size}" height="${size}" style="display:inline-block;vertical-align:middle" aria-hidden="true"><defs>${CUSTOM_DEFS[slug](id)}</defs>${CUSTOM_EMBLEM[slug](id)}</svg>`;
}

/** The logo as an SVG string, size in CSS pixels. */
export function logoSvg(game, size = 96) {
  const id = `${(game.slug || 'g').replace(/[^a-z0-9]/gi, '')}${n++}`;
  const accent = game.accent || '#b5341f';
  const name = String(game.name || '');
  const fontSize = name.length > 18 ? 13 : name.length > 13 ? 16 : 19;
  const textWidth = Math.min(160, Math.round(name.length * fontSize * .57));
  const pattern = (PATTERN[game.kind] || PATTERN.Board)(id);
  const customDef = CUSTOM_DEFS[game.slug] ? CUSTOM_DEFS[game.slug](id) : '';
  const emblem = CUSTOM_EMBLEM[game.slug]
    ? CUSTOM_EMBLEM[game.slug](id)
    : `<text x="100" y="108" font-size="68" text-anchor="middle" font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">${esc(game.icon || '🎲')}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="${esc(name)}">
<defs>
<radialGradient id="g${id}" cx="35%" cy="28%" r="85%"><stop offset="0" stop-color="${accent}" stop-opacity="1"/><stop offset=".55" stop-color="${accent}"/><stop offset="1" stop-color="#140806"/></radialGradient>
<linearGradient id="s${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="r${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1509"/><stop offset="1" stop-color="#120804"/></linearGradient>
<radialGradient id="m${id}" cx="35%" cy="25%" r="85%"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#120804" stop-opacity=".62"/></radialGradient>
${pattern}${customDef}
</defs>
<rect x="4" y="4" width="192" height="192" rx="40" fill="url(#g${id})"/>
<rect x="4" y="4" width="192" height="192" rx="40" fill="url(#p${id})"/>
${DETAIL[game.kind] || DETAIL.Board}
<path d="M44 4h112a40 40 0 0 1 40 40v14C140 86 70 52 4 70V44A40 40 0 0 1 44 4z" fill="url(#s${id})"/>
<circle cx="100" cy="86" r="53" fill="#090609" opacity=".28"/>
<circle cx="100" cy="85" r="49" fill="url(#m${id})" stroke="#fff" stroke-opacity=".48" stroke-width="2"/>
<circle cx="100" cy="85" r="42" fill="none" stroke="${accent}" stroke-opacity=".85" stroke-width="2"/>
<path d="M64 71a42 42 0 0 1 58-19" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>
${emblem}
<path d="M14 142h172l-8 14 8 14H14l8-14z" fill="url(#r${id})" stroke="${accent}" stroke-width="3"/>
<path d="M25 145h150" stroke="#fff" stroke-opacity=".24" stroke-width="1.5"/>
<text x="100" y="162" textLength="${textWidth}" lengthAdjust="spacingAndGlyphs" font-size="${fontSize}" font-weight="900" text-anchor="middle" fill="#ffe7a8" font-family="system-ui,'Segoe UI',sans-serif" letter-spacing=".5">${esc(name.toUpperCase())}</text>
<g transform="translate(154 12) scale(.066)">${MARK}</g>
<rect x="4" y="4" width="192" height="192" rx="40" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3"/>
<rect x="9" y="9" width="182" height="182" rx="36" fill="none" stroke="${accent}" stroke-opacity=".45" stroke-width="1.5"/>
</svg>`;
}
