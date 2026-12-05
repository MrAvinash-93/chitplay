/**
 * Every game, as the home screen's list and the rules pages see it. Small on purpose: the home
 * screen loads this, and each game's own logic loads only when somebody opens that game.
 * `seats` is how many sit down by default when bots fill the table. All names are traditional or
 * plain descriptions, and every board and piece is drawn by us.
 */
import { LOCAL_NAMES } from './local-names.js?v=20261120-0817';
export const VIDEO_GAMES = [
  { slug: 'flying-chit', video: true, hot: true, aka: 'flappy chit wings endless udti bangle', name: 'Flying Chit', icon: '📨', min: 1, max: 2, seats: 1, minutes: '1–5', kind: 'Arcade', accent: '#e8a317', medals: [50, 200, 500, 1000], blurb: 'Steer a winged chit through classroom bangles, chain combos and earn coins for new 3D chit styles.' },
  { slug: 'tunnel-race', video: true, hot: true, aka: 'paper plane tunnel 3d endless race hawai jahaz', name: 'Tunnel Race', icon: '✈️', min: 1, max: 2, seats: 1, minutes: '1–5', kind: 'Arcade', accent: '#7b3fe4', medals: [50, 150, 300, 600], blurb: 'A paper plane in an endless tunnel. Steer round the walls and grab the gems.' },
  { slug: 'turbo-tunnel', video: true, hot: true, aka: 'car racing tunnel 3d endless race gaadi traffic nitro', name: 'Turbo Tunnel', icon: '🏎️', min: 1, max: 2, seats: 1, minutes: '1–5', kind: 'Arcade', accent: '#e0402a', medals: [100, 300, 700, 1500], blurb: 'Race a car round the inside of an endless tunnel. Dodge traffic, lasers and falling rocks, hit the nitro.' },
  { slug: 'reaction-time', video: true, hot: true, aka: 'reaction time test reflex test speed tap click green quick reflexes', name: 'Reaction Time', icon: '⚡', min: 1, max: 4, seats: 1, minutes: '1', kind: 'Arcade', accent: '#1e9e48', medals: [600, 900, 1100, 1300], blurb: 'Wait for green, then tap. Five rounds, fake-outs and fair timing on every phone: who has the fastest reflexes?' },
  { slug: 'stroop-test', video: true, hot: true, aka: 'stroop test colour color word test brain game focus ink', name: 'Stroop Test', icon: '🎨', min: 1, max: 4, seats: 1, minutes: '1–2', kind: 'Puzzle', accent: '#7a3fd1', medals: [600, 1200, 1700, 2100], blurb: 'The word says RED, the ink is blue: tap the ink. A quick brain game for focus and speed, fair timing on every phone.' },
  { slug: 'number-memory', video: true, hot: true, aka: 'number memory test digit span memory game brain remember numbers', name: 'Number Memory', icon: '🔢', min: 1, max: 4, seats: 1, minutes: '2–5', kind: 'Puzzle', accent: '#2a74d6', medals: [70, 150, 250, 400], blurb: 'A number flashes, then hides. Type it back. One digit longer every round: how many can you hold?' },
  { slug: 'word-guess', video: true, hot: true, aka: 'word guess game guess the word clue letters vocabulary spelling', name: 'Word Guess', icon: '🔤', min: 1, max: 4, seats: 1, minutes: '1–3', kind: 'Puzzle', accent: '#7a3fd1', medals: [80, 160, 240, 320], blurb: 'A hidden word, a clue, one letter at a time. Guess it early for big points, but you only get one try.' },
  { slug: 'fast-typing', video: true, hot: true, aka: 'fast typing test speed typing game type race keyboard wpm', name: 'Fast Typing', icon: '⌨️', min: 1, max: 4, seats: 1, minutes: '1–3', kind: 'Puzzle', accent: '#1f9e7a', medals: [120, 200, 280, 360], blurb: 'A word pops up: type it exactly, as fast as you can. Ten words, each one longer. One wrong letter scores nothing.' },
  { slug: 'bingo', video: true, hot: true, aka: 'bingo game online friends 5x5 card 1 to 25 call numbers lines b-i-n-g-o paper game', name: 'Bingo', icon: '🎱', min: 2, max: 4, seats: 2, minutes: '3–5', kind: 'Puzzle', accent: '#d1453b', blurb: 'Your own 5 × 5 card of 1 to 25. Take turns calling numbers; the first to finish five lines shouts BINGO.' },
  { slug: 'unblock-puzzle', video: true, hot: true, skill: true, aka: 'unblock puzzle parking jam car escape sliding block logic brain traffic', name: 'Unblock Puzzle', icon: '🛺', min: 1, max: 4, seats: 1, minutes: '3–8', kind: 'Puzzle', accent: '#2f9e3a', medals: [200, 300, 400, 470], blurb: 'An auto-rickshaw stuck in a packed parking lot. Slide the cars and trucks aside and drive it out of the gate.' },
  { slug: 'hoop-flick', video: true, hot: true, aka: 'basketball dunk shot hoop throw swish ball endless', name: 'Hoop Flick', icon: '🏀', min: 1, max: 2, seats: 1, minutes: '1–5', kind: 'Arcade', accent: '#e8742a', medals: [20, 50, 100, 200], blurb: 'Pull back, let go, and drop the ball through the next hoop. Swish them in a row for combos.' },
  { slug: 'ghost-hostel', video: true, hot: true, aka: 'haunted dorm ghost defense survive night bed door upgrade tower', name: 'Ghost Hostel', icon: '👻', min: 1, max: 4, seats: 4, minutes: '3', kind: 'Arcade', accent: '#6b4fd8', blurb: 'One night in a haunted hostel. Sleep for coins, build up your door and fans, and last till sunrise.' },
  { slug: 'pin-spin', video: true, aka: 'pin spin push pin corkboard spinning board timing levels stars', name: 'Pin Spin', icon: '📌', min: 1, max: 4, seats: 1, minutes: '1–5', kind: 'Arcade', accent: '#2f7d5a', medals: [25, 60, 120, 250], blurb: 'Push pins into a spinning corkboard without touching the others. Fill board after board.' },
  { slug: 'bull-fight', video: true, hot: true, skill: true, aka: 'bull saand sumo push ring jallikattu', name: 'Bull Fight', icon: '🐂', min: 2, max: 2, seats: 2, minutes: '2–5', kind: 'Arcade', accent: '#b5651d', blurb: 'Two bulls, one sand ring. Charge, lock horns and push the other one out.' },
  { slug: 'spin-duel', video: true, hot: true, aka: 'spinning top schoolyard duel', name: 'Spin Duel', icon: '🌀', min: 2, max: 2, seats: 2, minutes: '2–5', kind: 'Arcade', accent: '#4268cf', blurb: 'Flick spinning tops into a 3D arena. Strong launches hit harder; first to three rounds wins.' },
  { slug: 'pen-fight', video: true, hot: true, aka: 'pen fight desk flick school game', name: 'Pen Fight', icon: '🖊️', min: 2, max: 2, seats: 2, minutes: '2–5', kind: 'Arcade', accent: '#c34b55', blurb: 'Flick your pen across a school desk. Knock your rival off the edge or outlast them.' },
  { slug: 'lapa-chupi', video: true, hot: true, skill: true, aka: 'hide and seek lapa chupi chhupan chupai luka chhipi लपा छुपी लुका-छिपी escondite esconde-esconde cache-cache verstecken petak umpet saklambaç nascondino kakurenbo かくれんぼ 숨바꼭질 sumbakkokjil 捉迷藏 zhuo micang прятки pryatki چھپن چھپائی लुकामारी lukamari লুকোচুরি lukochuri', name: 'Hide and Seek', icon: '🙈', min: 2, max: 4, seats: 2, minutes: '2–5', kind: 'Arcade', accent: '#5b8d48', blurb: 'Hide behind the sofa, the beds or the TV in a big 3D house, or be the seeker and find everyone.' },
  { slug: 'baraf-pani', video: true, hot: true, skill: true, aka: 'freeze tag baraf pani ice water बर्फ पानी बर्फ़-पानी pilla congelado pega-gelo chat glacé einfrier-fangen tag beku don-ebelemece acchiapparella congelata koori-oni 氷鬼 얼음땡 eoreum ttaeng 冰冻人 колдунчики замри-отомри برف پانی बरफ पानी বরফ পানি borof pani', name: 'Freeze Tag', icon: '🧊', min: 3, max: 4, seats: 4, minutes: '2–5', kind: 'Arcade', accent: '#37a4c4', blurb: 'Freeze tag in a big 3D hall: tag runners to freeze them, and teammates unfreeze each other.' },
  { slug: 'pakda-padi', video: true, hot: true, skill: true, aka: 'tag chase pakda pakdi pakda padi pakdam pakdai पकड़ा पकड़ी पकड़म-पकड़ाई pilla-pilla pega-pega jeu du chat fangen kejar-kejaran ebelemece acchiapparella onigokko 鬼ごっこ 술래잡기 sullaejapgi 抓人游戏 салки догонялки salki پکڑم پکڑائی पक्डापक्डी ছোঁয়াছুঁয়ি', name: 'Tag', icon: '🏃', min: 2, max: 4, seats: 2, minutes: '1–3', kind: 'Arcade', accent: '#da713c', blurb: 'A quick 3D chase round a big hall: pass the tag and avoid being IT when time runs out.' },
  { slug: 'road-dash', video: true, hot: true, aka: 'auto rickshaw car lane endless race', name: 'Road Dash', icon: '🛺', min: 1, max: 2, seats: 1, minutes: '1–5', kind: 'Arcade', accent: '#c7502a', medals: [50, 150, 300, 600], blurb: 'An auto-rickshaw on a road that never ends. Dodge cows and buses, grab the coins.' },
  { slug: 'backyard-rally', video: true, skill: true, aka: 'pong tennis bat ball paddle', name: 'Backyard Rally', icon: '🎾', min: 2, max: 2, seats: 2, minutes: '2–4', kind: 'Arcade', accent: '#2f8f4a', blurb: 'Bat and ball in the backyard. The rally keeps getting faster. First to seven.' },
  { slug: 'super-over', video: true, skill: true, aka: 'cricket super over gully batting bowling six four stadium match', name: 'Super Over Cricket', icon: '🏏', min: 2, max: 2, seats: 2, minutes: '1–3', kind: 'Arcade', accent: '#16a34a', blurb: 'Fast 3D stadium cricket duel! Smash sixes with gold-zone timing, then bowl Fast, Yorker & Spin to defend your score.',
    modes: [['1over', 'Super Over', '1 Over (6 balls) · 2 wickets per side. Pure nail-biting 1-Over Super Over thrill!'], ['target', 'Target Chase', '6 balls, 1 smart target tuned to Easy, Normal or Hard. Chase it before the final ball or two wickets!'], ['2over', '2 Overs', '2 Overs (12 balls) · 3 wickets per side. Quick T2 batting & bowling shootout!'], ['5over', '5 Overs', '5 Overs (30 balls) · 5 wickets per side. Full mini-T5 championship match!']] },
  { slug: 'hungry-snake', video: true, aka: 'snake saanp samosa', name: 'Hungry Snake', icon: '🐍', min: 1, max: 4, seats: 1, minutes: '1–5', kind: 'Arcade', accent: '#4c9a2a', medals: [10, 25, 50, 80], blurb: 'Eat the snacks, grow longer, and don’t bite anything. Faster with every bite.' },
];
export const GAMES = [
  { slug: 'ludo', aka: 'pachisi goti pasa', skill: true, name: 'Ludo', icon: '🎲', min: 2, max: 4, seats: 2, minutes: '2–5', kind: 'Board', accent: '#c62828', blurb: 'Race your four tokens home. Roll a six to start, and send rivals back.',
    modes: [
      ['normal', 'Normal', 'First to bring all four tokens home wins.'],
      ['quick', 'Quick', 'Everyone starts with a token out, and the first token home wins. About five minutes.'],
      ['score', 'Score', 'Every square, capture and token home scores points. Most points when the 5 minutes run out wins.'],
      ['moves', '10 Moves', 'Everyone gets 10 rolls and all four tokens start on the board. Every square, capture and token home scores points: most points after 10 moves wins.'],
    ],
    rules: [['block', '🧱 Blockades', 'Two of your tokens on one square block everyone else.'], ['capture', '⚔️ Capture to go home', 'A token can only go up its home path after you have captured one.'], ['quick', '⚡ Quick start', 'Everyone starts with one token already out.'], ['places', '🥈 Play on for places', 'After the winner, the others play on for second and third place (3–4 players).']] },
  // the computer's level (Easy/Normal/Hard): the Android app only, for now
  { slug: 'carrom', aka: 'carom karam striker', skill: typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.(), name: 'Carrom', icon: '🎯', min: 2, max: 2, seats: 2, minutes: '10–20', kind: 'Board', accent: '#a9713a', blurb: 'Flick the striker, pocket your coins, and cover the queen.',
    // Classic and Freestyle modes (the Android app only, for now)
    ...(typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.() ? { modes: [['classic', 'Classic', 'Pocket your own colour and cover the queen. Clear your coins first to win.'], ['free', 'Freestyle', 'Any coin counts: white 20, black 10, the queen 50 once covered. A foul costs 10. Most points wins.']] } : {}) },
  { slug: 'chess', aka: 'shatranj', skill: true, name: 'Chess', icon: '♟️', min: 2, max: 2, seats: 2, minutes: '10–40', kind: 'Board', accent: '#6d5a3f', blurb: 'The full game: castling, en passant, promotion and checkmate.' },
  { slug: 'snakes-and-ladders', aka: 'saap seedi saanp sidi moksha patam', name: 'Snakes and Ladders', icon: '🎢', min: 2, max: 4, seats: 2, minutes: '10–20', kind: 'Board', accent: '#2e7d32', blurb: 'Climb the ladders, dodge the snakes, land exactly on 100.',
    rules: [['six', '🎲 Start with a 6', 'A token needs a 6 to come onto the board.'], ['bounce', '↩️ Bounce back', 'Roll past 100 and you bounce back by the squares left over.'], ['three', '🚫 Three sixes', 'Three sixes in a row send you back to where your turn began.']] },
  { slug: 'call-break', aka: 'callbreak taash cards spades', skill: true, name: 'Call Break', icon: '♠️', min: 4, max: 4, seats: 4, minutes: '15–25', kind: 'Cards', accent: '#1f3f77', blurb: 'Call your tricks, then make them. Spades are always trumps.' },
  { slug: 'crazy-eights', aka: 'mau taash cards', skill: true, name: 'Crazy Eights', icon: '🃏', min: 2, max: 4, seats: 2, minutes: '10–15', kind: 'Cards', accent: '#8e244d', blurb: 'Match the suit or rank, and use wild eights to empty your hand first.',
    rules: [['twos', '✌️ Twos pick up two', 'A 2 makes the next player draw two, unless they pass it on with a 2.'], ['jacks', '⏭️ Jacks skip', 'A jack skips the next player.'], ['aces', '🔄 Aces turn round', 'An ace turns the direction round. With two players, you go again.']] },
  { slug: 'checkers', aka: 'draughts dama', skill: true, name: 'Checkers', icon: '⛀', min: 2, max: 2, seats: 2, minutes: '10–20', kind: 'Board', accent: '#7b1f1f', blurb: 'Jump the other side’s pieces and crown your kings.' },
  { slug: 'four-in-a-row', aka: 'connect discs', skill: true, name: 'Four in a Row', icon: '🔴', min: 2, max: 2, seats: 2, minutes: '5–10', kind: 'Board', accent: '#1565c0', blurb: 'Drop discs and line up four before the other player does.' },
  { slug: 'tic-tac-toe', aka: 'noughts crosses zero kata katam', skill: true, name: 'Tic-Tac-Toe', icon: '⭕', min: 2, max: 2, seats: 2, minutes: '1–3', kind: 'Puzzle', accent: '#00796b', blurb: 'Three in a line. A minute to learn, and always ready for a rematch.' },
  { slug: 'reversi', aka: 'flip discs', skill: true, name: 'Reversi', icon: '⚫', min: 2, max: 2, seats: 2, minutes: '10–15', kind: 'Board', accent: '#2f6b3a', blurb: 'Trap the other colour between yours and flip it to your side.' },
  { slug: 'dots-and-boxes', aka: 'dabba line pen paper', skill: true, name: 'Dots and Boxes', icon: '🔳', min: 2, max: 4, seats: 2, minutes: '5–10', kind: 'Puzzle', accent: '#3949ab', blurb: 'Draw lines, close boxes, and take another turn each time you do.' },
  { slug: 'mancala', aka: 'pallanguzhi seeds', skill: true, name: 'Mancala', icon: '🌰', min: 2, max: 2, seats: 2, minutes: '5–15', kind: 'Board', accent: '#8d5a2b', blurb: 'Sow your seeds round the board, and capture to fill your store.' },
  { slug: 'nine-mens-morris', aka: 'navakankari mill', skill: true, name: 'Nine Men’s Morris', icon: '🧿', min: 2, max: 2, seats: 2, minutes: '10–20', kind: 'Board', accent: '#5d4037', blurb: 'Make lines of three to take pieces in this very old strategy game.' },
  { slug: 'dominoes', aka: 'domino tiles ivory pips muggins draw block all fives bones', skill: true, name: '3D Dominoes', icon: '🎲', min: 2, max: 4, seats: 2, minutes: '5–12', kind: 'Board', accent: '#b45309', blurb: 'Match glowing 3D ivory & gold tiles end-to-end. Play Classic Draw, strategic Block, or high-scoring All Fives!',
    modes: [['draw', 'Draw', 'Classic Draw Dominoes: draw from the 3D boneyard if you have no match. First to 50 points wins.'], ['block', 'Block', 'Strategic Block Dominoes: no drawing — pass when stuck! Lowest remaining pips wins a blocked board.'], ['all5', 'All Fives', 'Score instant bonus points every time the open ends add up to a multiple of 5! First to 60 points wins.']] },
  { slug: 'memory-match', aka: 'pairs jodi', skill: true, name: 'Memory Match', icon: '🧠', min: 2, max: 4, seats: 2, minutes: '5–10', kind: 'Puzzle', accent: '#6a1b9a', blurb: 'Turn two tiles and remember what you saw. Pairs go to the sharpest.' },
  { slug: 'yacht', aka: 'dice paasa', name: 'Yacht', icon: '🎰', min: 2, max: 4, seats: 2, minutes: '10–20', kind: 'Dice', accent: '#00695c', blurb: 'Five dice, three rolls, twelve categories. Pick your scores wisely.',
    rules: [['bonus', '⭐ Upper bonus', '63 or more in Ones to Sixes scores 35 extra points.']] },
  { slug: 'pig', aka: 'dice paasa', name: 'Pig', icon: '🐷', min: 2, max: 4, seats: 2, minutes: '5–10', kind: 'Dice', accent: '#ad5a78', blurb: 'Keep rolling or bank your points, but a 1 loses the whole turn.',
    modes: [['quick', 'Quick', 'First to 50. Everyone gets the same number of turns.'], ['classic', 'Classic', 'First to 100, the traditional game.'], ['two', 'Two dice', 'Roll a pair to 100. One 1 loses the turn; two 1s lose everything banked; doubles must roll again.']] },
  { slug: 'who-is-the-spy', aka: 'jasoos undercover word', name: 'Who Is the Spy?', icon: '🕵️', min: 4, max: 10, seats: 4, minutes: '10–20', kind: 'Party', accent: '#37474f', blurb: 'Everyone shares a secret word except the spy. Find them from the clues.' },
  { slug: 'werewolf', aka: 'werewolf mafia village seer doctor night day vote social deduction', name: 'Werewolf Night', icon: '🐺', min: 5, max: 10, seats: 6, minutes: '10–20', kind: 'Party', accent: '#3b3f6b', blurb: 'Secret roles, quiet nights and loud mornings. Find the werewolves before they take the village.' },
  { slug: 'truth-or-dare', aka: 'sach himmat', name: 'Truth or Dare', icon: '🗣️', min: 2, max: 10, seats: 2, minutes: '10–30', kind: 'Party', accent: '#d84315', blurb: 'Friendly truths and fun dares for every age. Skip any prompt.' },
  { slug: 'riddle-chits', aka: 'paheli paheliyan', name: 'Riddle Chits', icon: '🧩', min: 2, max: 10, seats: 2, minutes: '5–15', kind: 'Party', accent: '#2c6e91', blurb: 'Open a riddle and pick the answer. A hint costs you a point.' },
  { slug: 'majority-vote', aka: 'poll vote', name: 'Majority Vote', icon: '🗳️', min: 3, max: 10, seats: 4, minutes: '5–10', kind: 'Party', accent: '#558b2f', blurb: 'Guess what most of the table will choose. Think like the crowd.' },
  { slug: 'consequences', aka: 'kahani story paper', name: 'Consequences', icon: '📜', min: 3, max: 8, seats: 4, minutes: '5–10', kind: 'Party', accent: '#a1672b', blurb: 'Write a story one folded line at a time, then unfold the whole tale.' },
];
/** Everything on the home screen. */
export const ALL_GAMES = [...VIDEO_GAMES, ...GAMES];
/** Old names that links or saved lists may still use. */
const RENAMED = { 'gully-rally': 'backyard-rally', 'knife-throw': 'pin-spin' };
export const gameBySlug = (slug) => ALL_GAMES.find(g => g.slug === (RENAMED[slug] || slug)) || null;
/** The categories, in the order the home screen shows them. Cops and Robbers is in Party too. */
/** The Hot row on a first visit: five quick, come-back-for-more games. Players can change it. */
// the hot games everyone sees first on the home screen
export const HOT_DEFAULT = ['ludo', 'pen-fight', 'bingo', 'chess', 'carrom', 'tunnel-race', 'dots-and-boxes', 'tic-tac-toe', 'crazy-eights', 'call-break'];
export const CATEGORIES = ['Arcade', 'Board', 'Cards', 'Dice', 'Party', 'Puzzle'];

/**
 * The playground games have their own name in every language (the name people grew up with); the
 * catalog name is the English one. localName() gives the name to show in the chosen language.
 */
const PLAYGROUND_NAMES = {
  'lapa-chupi': { hindi: 'लपा छुपी', hinglish: 'Lapa Chupi', urdu: 'Lapa Chupi', nepali: 'Lukamari', bangla: 'Lukochuri', spanish: 'Escondite', portuguese: 'Esconde-esconde', french: 'Cache-cache', german: 'Verstecken', indonesian: 'Petak Umpet', turkish: 'Saklambaç', italian: 'Nascondino', romaji: 'Kakurenbo', korean_roman: 'Sumbakkokjil', pinyin: 'Zhuo Micang', russian_latin: 'Pryatki' },
  'pakda-padi': { hindi: 'पकड़ा पकड़ी', hinglish: 'Pakda Pakdi', urdu: 'Pakda Pakdi', nepali: 'Pakdapakdi', bangla: 'Chhoyachhuyi', spanish: 'Pilla-pilla', portuguese: 'Pega-pega', french: 'Jeu du chat', german: 'Fangen', indonesian: 'Kejar-kejaran', turkish: 'Ebelemece', italian: 'Acchiapparella', romaji: 'Onigokko', korean_roman: 'Sullaejapgi', pinyin: 'Zhuaren Youxi', russian_latin: 'Salki' },
  'baraf-pani': { hindi: 'बर्फ पानी', hinglish: 'Baraf Pani', urdu: 'Baraf Pani', nepali: 'Baraf Pani', bangla: 'Borof Pani', spanish: 'Pilla congelado', portuguese: 'Pega-gelo', french: 'Chat glacé', german: 'Einfrier-Fangen', indonesian: 'Tag Beku', turkish: 'Don-Ebelemece', italian: 'Acchiapparella congelata', romaji: 'Koori-oni', korean_roman: 'Eoreum-ttaeng', pinyin: 'Bingdong Ren', russian_latin: 'Zamri-otomri' },
};
export const localName = (slug, lang) => PLAYGROUND_NAMES[slug]?.[lang] || LOCAL_NAMES[slug]?.[lang] || gameBySlug(slug)?.name || slug;
/** Every name a game goes by, in every language, for search. */
export const allNames = (slug) => [...new Set([...Object.values(LOCAL_NAMES[slug] || {}), ...Object.values(PLAYGROUND_NAMES[slug] || {})])].join(' ');

/**
 * Dynamic Game Type, Player Count & Estimated Match Duration based on the selected
 * mode, player count, chess clock, AI level/rating, and house rules.
 */
export function gameSummaryMeta(g, opts = {}) {
  if (!g) return { kindText: 'Game', modeLabel: '', seats: 1, playersIcon: '👤', playersText: '1 player', minutesRange: '5', minutesText: '5 min' };
  const minP = g.min || 1;
  const maxP = g.max || minP;
  const seats = Math.min(maxP, Math.max(minP, Number(opts.seats) || g.seats || minP));
  const style = opts.style || g.modes?.[0]?.[0] || '';
  const clock = String(opts.clock || '');
  const level = opts.level || 'normal';
  const rating = opts.rating || 'intermediate';
  const rules = Array.isArray(opts.rules) ? opts.rules : [];
  const hasRule = (k) => rules.includes(k);

  let modeLabel = '';
  if (g.slug === 'chess') {
    if (clock === '180') modeLabel = 'Blitz 3m';
    else if (clock === '300') modeLabel = 'Blitz 5m';
    else if (clock === '600') modeLabel = 'Rapid 10m';
    else modeLabel = 'Classical';
  } else if (g.modes && style) {
    const found = g.modes.find(m => m[0] === style);
    if (found?.[1]) modeLabel = found[1];
  } else if (g.video && seats === 1) {
    modeLabel = 'Solo';
  } else if (g.video && seats > 1 && minP === 1) {
    modeLabel = 'Vs Battle';
  }
  const kindText = modeLabel ? `${g.kind} · ${modeLabel}` : g.kind;
  const playersIcon = seats === 1 ? '👤' : '👥';
  const playersText = seats === 1 ? '1 player (Solo)' : `${seats} players`;

  const fmt = (lo, hi) => {
    const a = Math.max(1, Math.round(lo));
    const b = Math.max(a, Math.round(hi));
    return a === b ? `${a}` : `${a}–${b}`;
  };

  let minutesRange = g.minutes || '5';
  const slug = g.slug;

  if (slug === 'super-over') {
    if (style === '5over') minutesRange = '5–8';
    else if (style === '2over') minutesRange = '3–5';
    else if (style === 'target') minutesRange = '1–2';
    else minutesRange = '1–3';
  } else if (slug === 'ludo') {
    if (style === 'score') {
      minutesRange = '5';
    } else if (style === 'moves') {
      const [lo, hi] = { 2: [2, 4], 3: [3, 5], 4: [4, 6] }[seats] || [3, 5];
      minutesRange = fmt(lo, hi);
    } else if (style === 'quick') {
      let [lo, hi] = { 2: [3, 5], 3: [4, 6], 4: [5, 8] }[seats] || [4, 6];
      if (hasRule('places') && seats >= 3) { lo += 1; hi += 2; }
      minutesRange = fmt(lo, hi);
    } else {
      let [lo, hi] = { 2: [12, 20], 3: [18, 30], 4: [20, 40] }[seats] || [20, 40];
      if (hasRule('quick')) { lo = Math.round(lo * 0.72); hi = Math.round(hi * 0.72); }
      if (hasRule('capture')) { lo += 2; hi += 4; }
      if (hasRule('block')) { lo += 1; hi += 3; }
      if (hasRule('places') && seats >= 3) { lo += 4; hi += 8; }
      minutesRange = fmt(lo, hi);
    }
  } else if (slug === 'chess') {
    if (clock === '180') minutesRange = '3–6';
    else if (clock === '300') minutesRange = '5–10';
    else if (clock === '600') minutesRange = '10–20';
    else {
      const rMap = {
        beginner: [8, 18], novice: [10, 22], intermediate: [12, 26], good: [15, 30],
        advanced: [18, 35], expert: [20, 40], master: [25, 45], grandmaster: [25, 50],
      };
      const [lo, hi] = rMap[rating] || [10, 40];
      minutesRange = fmt(lo, hi);
    }
  } else if (slug === 'carrom') {
    let [lo, hi] = style === 'free' ? [6, 12] : [10, 20];
    if (level === 'easy') { lo -= 2; hi -= 3; }
    else if (level === 'hard') { lo += 2; hi += 4; }
    minutesRange = fmt(lo, hi);
  } else if (slug === 'dominoes') {
    const map = style === 'block'
      ? { 2: [4, 7], 3: [6, 10], 4: [7, 12] }
      : style === 'all5'
        ? { 2: [6, 10], 3: [8, 13], 4: [10, 15] }
        : { 2: [5, 9], 3: [7, 12], 4: [8, 14] };
    let [lo, hi] = map[seats] || [5, 12];
    if (level === 'hard') { lo += 1; hi += 2; }
    minutesRange = fmt(lo, hi);
  } else if (slug === 'pig') {
    const map = style === 'quick'
      ? { 2: [2, 4], 3: [3, 5], 4: [4, 7] }
      : style === 'two'
        ? { 2: [6, 10], 3: [8, 14], 4: [10, 18] }
        : { 2: [5, 8], 3: [6, 10], 4: [8, 14] };
    const [lo, hi] = map[seats] || [5, 10];
    minutesRange = fmt(lo, hi);
  } else if (slug === 'snakes-and-ladders') {
    let [lo, hi] = { 2: [6, 12], 3: [8, 16], 4: [10, 20] }[seats] || [10, 20];
    if (hasRule('six')) { lo += 2; hi += 3; }
    if (hasRule('bounce')) { lo += 2; hi += 4; }
    if (hasRule('three')) { lo += 1; hi += 2; }
    minutesRange = fmt(lo, hi);
  } else if (slug === 'crazy-eights') {
    let [lo, hi] = { 2: [5, 8], 3: [8, 12], 4: [10, 15] }[seats] || [10, 15];
    if (hasRule('twos')) hi += 2;
    if (level === 'hard') { lo += 1; hi += 2; }
    minutesRange = fmt(lo, hi);
  } else if (slug === 'dots-and-boxes') {
    let [lo, hi] = { 2: [5, 8], 3: [6, 10], 4: [8, 12] }[seats] || [5, 10];
    if (level === 'hard') { lo += 1; hi += 2; }
    minutesRange = fmt(lo, hi);
  } else if (slug === 'memory-match') {
    let [lo, hi] = { 2: [4, 7], 3: [5, 9], 4: [6, 10] }[seats] || [5, 10];
    if (level === 'hard') hi += 1;
    minutesRange = fmt(lo, hi);
  } else if (slug === 'yacht') {
    let [lo, hi] = { 2: [8, 14], 3: [12, 18], 4: [15, 22] }[seats] || [10, 20];
    if (hasRule('bonus')) hi += 1;
    minutesRange = fmt(lo, hi);
  } else if (slug === 'who-is-the-spy') {
    minutesRange = fmt(4 + seats * 1.2, 7 + seats * 1.8);
  } else if (slug === 'werewolf') {
    minutesRange = fmt(4 + seats * 1.3, 8 + seats * 2.0);
  } else if (slug === 'truth-or-dare') {
    minutesRange = fmt(4 + seats * 1.6, 8 + seats * 2.8);
  } else if (slug === 'riddle-chits') {
    minutesRange = fmt(3 + seats * 0.9, 6 + seats * 1.5);
  } else if (slug === 'majority-vote') {
    minutesRange = fmt(3 + seats * 0.6, 5 + seats * 1.0);
  } else if (slug === 'consequences') {
    minutesRange = fmt(3 + seats * 0.8, 5 + seats * 1.2);
  } else if (slug === 'bingo') {
    const [lo, hi] = { 2: [2, 4], 3: [3, 5], 4: [4, 7] }[seats] || [3, 5];
    minutesRange = fmt(lo, hi);
  } else if (slug === 'ghost-hostel') {
    minutesRange = '3';
  } else if (slug === 'reaction-time') {
    minutesRange = seats > 1 ? '1–2' : '1';
  } else if (slug === 'stroop-test' || slug === 'word-guess' || slug === 'fast-typing') {
    minutesRange = seats > 1 ? fmt(1 + (seats >= 3 ? 1 : 0), 2 + Math.ceil(seats * 0.5)) : g.minutes;
  } else if (slug === 'number-memory') {
    minutesRange = seats > 1 ? fmt(2, 4 + Math.ceil(seats * 0.5)) : '2–5';
  } else if (slug === 'unblock-puzzle') {
    let [lo, hi] = seats > 1 ? [3 + Math.floor(seats / 2), 6 + seats] : [3, 8];
    if (level === 'easy') { lo = Math.max(2, lo - 1); hi = Math.max(4, hi - 2); }
    else if (level === 'hard') { lo += 1; hi += 2; }
    minutesRange = fmt(lo, hi);
  } else if (['flying-chit', 'tunnel-race', 'turbo-tunnel', 'road-dash', 'hungry-snake', 'hoop-flick', 'pin-spin'].includes(slug)) {
    minutesRange = seats === 1 ? '1–4' : (seats === 2 ? '2–5' : '2–6');
  } else if (['lapa-chupi', 'baraf-pani', 'pakda-padi'].includes(slug)) {
    let [lo, hi] = slug === 'pakda-padi' ? [1, 3] : [2, 4];
    if (seats >= 4) hi += 1;
    if (level === 'hard') hi += 1;
    minutesRange = fmt(lo, hi);
  } else {
    const m = String(g.minutes || '5').match(/^(\d+)(?:[–-](\d+))?$/);
    if (m) {
      let lo = Number(m[1]), hi = Number(m[2] || m[1]);
      if (g.skill && level === 'easy') { lo = Math.max(1, Math.round(lo * 0.8)); hi = Math.max(lo, Math.round(hi * 0.8)); }
      else if (g.skill && level === 'hard') { lo = Math.round(lo * 1.15); hi = Math.max(lo + 1, Math.round(hi * 1.2)); }
      minutesRange = fmt(lo, hi);
    }
  }

  return {
    kindText,
    modeLabel,
    seats,
    playersIcon,
    playersText,
    minutesRange,
    minutesText: `${minutesRange} min`,
  };
}
