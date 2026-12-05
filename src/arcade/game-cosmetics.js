import { profile } from '../persistence/profile-store.js?v=20261120-0817';

/**
 * Tailored Themes & Skins for EVERY game in ChitPlay!
 * Each cosmetic carries a `swatch` ([c1, c2]) for the in-game Styles boutique preview,
 * an optional `accent` hex to re-tint the game's HUD/buttons live, and an optional
 * `canvasFilter` for studio color-graded arcade/puzzle games.
 */
export const GAME_STYLE_SLOTS = {
  // ─── Board & Strategy Games ───
  ludo: [
    { id: 'board', label: '🎲 Ludo Board Theme', defaultName: 'Classic Colors', defaultSwatch: ['#e53935', '#f2b705'] },
    { id: 'pieces', label: '♟️ Token Finish', defaultName: 'Glossy Tokens', defaultSwatch: ['#d32f2f', '#1565c0'] },
  ],
  chess: [
    { id: 'board', label: '♟️ Chess Board', defaultName: 'Tournament Wood', defaultSwatch: ['#c9a26f', '#6e4426'] },
    { id: 'pieces', label: '👑 Chess Pieces', defaultName: 'Ivory & Ebony', defaultSwatch: ['#fffaf0', '#231811'] },
  ],
  carrom: [
    { id: 'striker', label: '🎯 Striker Skin', defaultName: 'Ivory Striker', defaultSwatch: ['#fdf5e0', '#d4a359'] },
    { id: 'board', label: '🪵 Carrom Board', defaultName: 'Classic Birch', defaultSwatch: ['#f3dfb4', '#2b1709'] },
  ],
  checkers: [
    { id: 'board', label: '⛀ Checkers Board', defaultName: 'Classic Oak', defaultSwatch: ['#c9a26f', '#3f2a1c'] },
  ],
  'snakes-and-ladders': [
    { id: 'board', label: '🎢 Board Theme', defaultName: 'Classic Jungle', defaultSwatch: ['#4caf50', '#f5c518'] },
  ],
  'four-in-a-row': [
    { id: 'board', label: '🔴 Rack Theme', defaultName: 'Classic Blue', defaultSwatch: ['#1b4fa8', '#0c2758'] },
  ],
  'tic-tac-toe': [
    { id: 'board', label: '⭕ Board Theme', defaultName: 'Warm Wood', defaultSwatch: ['#e6cf9f', '#5a3a20'] },
  ],
  reversi: [
    { id: 'board', label: '⚫ Board Felt', defaultName: 'Tournament Green', defaultSwatch: ['#238a48', '#123d20'] },
  ],
  'dots-and-boxes': [
    { id: 'board', label: '🔳 Paper Theme', defaultName: 'Notebook Paper', defaultSwatch: ['#f4efe2', '#3949ab'] },
  ],
  mancala: [
    { id: 'board', label: '🌰 Board Wood', defaultName: 'Classic Teak', defaultSwatch: ['#b57b45', '#5a3818'] },
  ],
  'nine-mens-morris': [
    { id: 'board', label: '🧿 Board Theme', defaultName: 'Ancient Wood', defaultSwatch: ['#d9b983', '#3a2412'] },
  ],
  'memory-match': [
    { id: 'board', label: '🧠 Table Theme', defaultName: 'Classic Purple', defaultSwatch: ['#7c3aed', '#2a164c'] },
  ],

  // ─── Card & Dice Games ───
  'color-clash': [
    { id: 'table', label: '🌈 Table Felt', defaultName: 'Classic Emerald', defaultSwatch: ['#1d5e3c', '#0f3622'] },
  ],
  'call-break': [
    { id: 'table', label: '♠️ Card Table', defaultName: 'Classic Green', defaultSwatch: ['#1d5e3c', '#0e3220'] },
  ],
  'crazy-eights': [
    { id: 'table', label: '🃏 Card Table', defaultName: 'Classic Green', defaultSwatch: ['#1d5e3c', '#0e3220'] },
  ],
  dominoes: [
    { id: 'tiles', label: '✨ Domino Tiles', defaultName: 'Ivory & Gold', defaultSwatch: ['#fdf6e3', '#c9972c'] },
    { id: 'table', label: '🌿 Table Felt', defaultName: 'Classic Green', defaultSwatch: ['#1d5e3c', '#0e3220'] },
  ],
  yacht: [
    { id: 'tray', label: '🎰 Dice Tray', defaultName: 'Classic Maroon', defaultSwatch: ['#7b2d26', '#3a1410'] },
  ],
  pig: [
    { id: 'tray', label: '🐷 Dice Tray', defaultName: 'Classic Maroon', defaultSwatch: ['#7b2d26', '#3a1410'] },
  ],

  // ─── Party & Social Games ───
  'who-is-the-spy': [
    { id: 'theme', label: '🕵️ Secret Table', defaultName: 'Classic Parchment', defaultSwatch: ['#f3ead2', '#37474f'] },
  ],
  werewolf: [
    { id: 'theme', label: '🐺 Village Night', defaultName: 'Classic Village', defaultSwatch: ['#3b3f6b', '#1b1d36'] },
  ],
  'truth-or-dare': [
    { id: 'theme', label: '🗣️ Party Lounge', defaultName: 'Classic Party', defaultSwatch: ['#d84315', '#5d1c08'] },
  ],
  'riddle-chits': [
    { id: 'theme', label: '🧩 Riddle Desk', defaultName: 'Classic Scroll', defaultSwatch: ['#2c6e91', '#14384c'] },
  ],
  'majority-vote': [
    { id: 'theme', label: '🗳️ Studio Theme', defaultName: 'Classic Olive', defaultSwatch: ['#558b2f', '#264015'] },
  ],
  consequences: [
    { id: 'theme', label: '📜 Story Paper', defaultName: 'Classic Diary', defaultSwatch: ['#a1672b', '#4d3012'] },
  ],

  // ─── 3D Racing & Action Arcade Games ───
  'road-dash': [
    { id: 'vehicle', label: '🛺 Vehicle Skin', defaultName: 'Classic Auto', defaultSwatch: ['#facc15', '#c7502a'] },
    { id: 'highway', label: '🛣️ Highway Mood', defaultName: 'Sunny India', defaultSwatch: ['#7ec8ff', '#62a846'] },
  ],
  'turbo-tunnel': [
    { id: 'car', label: '🏎️ Supercar Skin', defaultName: 'Classic GT', defaultSwatch: ['#e0402a', '#18181b'] },
    { id: 'tunnel', label: '🚇 Tunnel Theme', defaultName: 'Neon City', defaultSwatch: ['#38bdf8', '#070b14'] },
  ],
  'tunnel-race': [
    { id: 'craft', label: '✈️ Your Craft', defaultName: 'Paper Plane', defaultSwatch: ['#ffffff', '#38bdf8'] },
    { id: 'tunnel', label: '🌀 Tunnel Theme', defaultName: 'Paper Blue', defaultSwatch: ['#4a6fae', '#0b1426'] },
  ],
  'flying-chit': [
    { id: 'chit', label: '📨 Flying Chit', defaultName: 'Classic Paper Wings', defaultSwatch: ['#fbf6ea', '#e8a317'] },
    { id: 'corridor', label: '🏫 Corridor Theme', defaultName: 'Warm Hall', defaultSwatch: ['#e8c99b', '#6d4b2b'] },
  ],
  'spin-duel': [
    { id: 'top', label: '🌀 Your Top', defaultName: 'Classic Top', defaultSwatch: ['#4268cf', '#ffd23f'] },
    { id: 'arena', label: '🏟️ Arena Theme', defaultName: 'Blue Arena', defaultSwatch: ['#28384d', '#38bdf8'] },
  ],
  'pen-fight': [
    { id: 'pen', label: '🖊️ Your Pen', defaultName: 'Classic Pen', defaultSwatch: ['#c34b55', '#141c26'] },
    { id: 'desk', label: '🪵 Desk Surface', defaultName: 'Classroom Wood', defaultSwatch: ['#d6b078', '#5e3b1f'] },
  ],
  'hungry-snake': [
    { id: 'theme', label: '🐍 Arena & Snake', defaultName: 'Garden Turf', defaultSwatch: ['#4c9a2a', '#245214'] },
  ],
  'backyard-rally': [
    { id: 'theme', label: '🎾 Court Theme', defaultName: 'Backyard Grass', defaultSwatch: ['#2f8f4a', '#1a522a'] },
  ],
  'hoop-flick': [
    { id: 'theme', label: '🏀 Court Theme', defaultName: 'Street Court', defaultSwatch: ['#e8742a', '#7c3208'] },
  ],
  'bull-fight': [
    { id: 'theme', label: '🐂 Ring Theme', defaultName: 'Sand Ring', defaultSwatch: ['#d9a05b', '#7a4414'] },
  ],
  'super-over': [
    { id: 'stadium', label: '🏟️ Stadium', defaultName: 'Daylight Stadium', defaultSwatch: ['#248f44', '#52a8f2'] },
    { id: 'bat', label: '🏏 Cricket Bat', defaultName: 'Kashmir Willow', defaultSwatch: ['#f0cf95', '#ef4444'] },
  ],
  'ghost-hostel': [
    { id: 'theme', label: '👻 Hostel Mood', defaultName: 'Haunted Night', defaultSwatch: ['#6b4fd8', '#1c1240'] },
  ],
  'pin-spin': [
    { id: 'theme', label: '📌 Wheel Theme', defaultName: 'Classic Cork', defaultSwatch: ['#2f7d5a', '#143c2a'] },
  ],
  'lapa-chupi': [
    { id: 'theme', label: '🙈 House Theme', defaultName: 'Warm Home', defaultSwatch: ['#5b8d48', '#2a4520'] },
  ],
  'baraf-pani': [
    { id: 'theme', label: '🧊 Hall Theme', defaultName: 'Frost Hall', defaultSwatch: ['#37a4c4', '#14475a'] },
  ],
  'pakda-padi': [
    { id: 'theme', label: '🏃 Arena Theme', defaultName: 'Sunset Hall', defaultSwatch: ['#da713c', '#632c10'] },
  ],

  // ─── Brain & Speed Puzzle Games ───
  'reaction-time': [
    { id: 'theme', label: '⚡ Studio Theme', defaultName: 'Classic Green', defaultSwatch: ['#1e9e48', '#0d4720'] },
  ],
  'stroop-test': [
    { id: 'theme', label: '🎨 Studio Theme', defaultName: 'Classic Violet', defaultSwatch: ['#7a3fd1', '#351763'] },
  ],
  'number-memory': [
    { id: 'theme', label: '🔢 Studio Theme', defaultName: 'Classic Cobalt', defaultSwatch: ['#2a74d6', '#103466'] },
  ],
  'word-guess': [
    { id: 'theme', label: '🔤 Studio Theme', defaultName: 'Classic Purple', defaultSwatch: ['#7a3fd1', '#32175c'] },
  ],
  'fast-typing': [
    { id: 'theme', label: '⌨️ Studio Theme', defaultName: 'Classic Mint', defaultSwatch: ['#1f9e7a', '#0c4736'] },
  ],
  bingo: [
    { id: 'theme', label: '🎱 Bingo Hall', defaultName: 'Classic Red', defaultSwatch: ['#d1453b', '#631b16'] },
  ],
  'unblock-puzzle': [
    { id: 'theme', label: '🛺 Parking Theme', defaultName: 'City Lot', defaultSwatch: ['#2f9e3a', '#154d1b'] },
  ],
};

export const GAME_COSMETICS = [
  // ═══ LUDO ═══
  { id: 'ludo-candy-board', game: 'ludo', slot: 'board', style: 'candy', name: 'Candy Board', icon: '🍬', price: 100, swatch: ['#e83973', '#1da878'], accent: '#e83973' },
  { id: 'ludo-sunset-board', game: 'ludo', slot: 'board', style: 'sunset', name: 'Sunset Board', icon: '🌅', price: 150, swatch: ['#ef8b2c', '#6256b5'], accent: '#ef8b2c' },
  { id: 'ludo-diwali-board', game: 'ludo', slot: 'board', style: 'diwali', name: 'Diwali Board', icon: '🪔', price: 200, swatch: ['#ff8f00', '#c2185b'], accent: '#ff8f00' },
  { id: 'ludo-night-board', game: 'ludo', slot: 'board', style: 'night', name: 'Night Board', icon: '🌙', price: 250, swatch: ['#1b1636', '#ff4d6d'], accent: '#7c3aed' },
  { id: 'ludo-royal-board', game: 'ludo', slot: 'board', style: 'royal', name: 'Royal Palace', icon: '👑', price: 280, swatch: ['#0f5132', '#f5c518'], accent: '#d4a017' },
  { id: 'ludo-frost-board', game: 'ludo', slot: 'board', style: 'frost', name: 'Frost Palace', icon: '❄️', price: 220, swatch: ['#0ea5e9', '#e0f2fe'], accent: '#0284c7' },
  { id: 'ludo-matte-tokens', game: 'ludo', slot: 'pieces', style: 'matte', name: 'Matte Tokens', icon: '🎨', price: 110, swatch: ['#fb7185', '#38bdf8'] },
  { id: 'ludo-metal-tokens', game: 'ludo', slot: 'pieces', style: 'metallic', name: 'Metallic Tokens', icon: '💎', price: 170, swatch: ['#94a3b8', '#f8fafc'] },
  { id: 'ludo-royal-tokens', game: 'ludo', slot: 'pieces', style: 'royal', name: 'Royal Gold', icon: '👑', price: 240, swatch: ['#ffd23f', '#b45309'] },

  // ═══ CHESS ═══
  { id: 'chess-jade-board', game: 'chess', slot: 'board', style: 'jade', name: 'Jade Board', icon: '🟩', price: 120, swatch: ['#28614f', '#d8e8ce'], accent: '#1f7a5a' },
  { id: 'chess-ocean-board', game: 'chess', slot: 'board', style: 'ocean', name: 'Ocean Board', icon: '🌊', price: 160, swatch: ['#245b78', '#d8eaf0'], accent: '#0284c7' },
  { id: 'chess-obsidian-board', game: 'chess', slot: 'board', style: 'obsidian', name: 'Obsidian Marble', icon: '🖤', price: 220, swatch: ['#1e293b', '#94a3b8'], accent: '#6366f1' },
  { id: 'chess-crimson-board', game: 'chess', slot: 'board', style: 'crimson', name: 'Royal Crimson', icon: '👑', price: 260, swatch: ['#7f1d1d', '#fde68a'], accent: '#dc2626' },
  { id: 'chess-royal-pieces', game: 'chess', slot: 'pieces', style: 'royal', name: 'Royal Pieces', icon: '👑', price: 140, swatch: ['#f2d18a', '#35204b'] },
  { id: 'chess-neon-pieces', game: 'chess', slot: 'pieces', style: 'neon', name: 'Neon Pieces', icon: '✨', price: 180, swatch: ['#2ed9cd', '#ff79de'] },
  { id: 'chess-crystal-pieces', game: 'chess', slot: 'pieces', style: 'crystal', name: 'Crystal Ice', icon: '💎', price: 240, swatch: ['#e0f2fe', '#1d4ed8'] },

  // ═══ CARROM ═══
  { id: 'carrom-tiger-striker', game: 'carrom', slot: 'striker', style: 'tiger', name: 'Tiger Striker', icon: '🐯', price: 100, swatch: ['#f5932a', '#2a1606'] },
  { id: 'carrom-ice-striker', game: 'carrom', slot: 'striker', style: 'ice', name: 'Ice Striker', icon: '❄️', price: 140, swatch: ['#bfe9ff', '#4aa6d6'] },
  { id: 'carrom-fire-striker', game: 'carrom', slot: 'striker', style: 'fire', name: 'Fire Striker', icon: '🔥', price: 180, swatch: ['#ffe36b', '#b3200f'] },
  { id: 'carrom-galaxy-striker', game: 'carrom', slot: 'striker', style: 'galaxy', name: 'Galaxy Striker', icon: '🌌', price: 220, swatch: ['#b583ff', '#120a35'] },
  { id: 'carrom-volt-striker', game: 'carrom', slot: 'striker', style: 'volt', name: 'Neon Volt', icon: '⚡', price: 250, swatch: ['#38f9d7', '#0f172a'] },
  { id: 'carrom-gold-striker', game: 'carrom', slot: 'striker', style: 'gold', name: 'Gold Striker', icon: '🏆', price: 300, swatch: ['#fff6c8', '#c99a2e'] },
  { id: 'carrom-emerald-board', game: 'carrom', slot: 'board', style: 'emerald', name: 'Royal Emerald', icon: '🌿', price: 160, swatch: ['#d9f2e1', '#14532d'], accent: '#16a34a' },
  { id: 'carrom-midnight-board', game: 'carrom', slot: 'board', style: 'midnight', name: 'Midnight Pro', icon: '🌙', price: 220, swatch: ['#1e2444', '#38bdf8'], accent: '#3b82f6' },
  { id: 'carrom-rosewood-board', game: 'carrom', slot: 'board', style: 'rosewood', name: 'Rosewood Gold', icon: '👑', price: 260, swatch: ['#f7e1b5', '#5c1a1b'], accent: '#d97706' },
  { id: 'carrom-frost-board', game: 'carrom', slot: 'board', style: 'frost', name: 'Arctic Frost', icon: '❄️', price: 200, swatch: ['#e0f2fe', '#0c4a6e'], accent: '#0ea5e9' },

  // ═══ ROAD DASH ═══
  { id: 'road-gold-auto', game: 'road-dash', slot: 'vehicle', style: 'gold', name: 'Golden Rickshaw', icon: '👑', price: 180, swatch: ['#fde047', '#b45309'] },
  { id: 'road-cyber-auto', game: 'road-dash', slot: 'vehicle', style: 'cyber', name: 'Cyber Neon Auto', icon: '⚡', price: 220, swatch: ['#38f9d7', '#7c3aed'] },
  { id: 'road-crimson-auto', game: 'road-dash', slot: 'vehicle', style: 'crimson', name: 'Crimson Turbo', icon: '🔥', price: 150, swatch: ['#ef4444', '#fbbf24'] },
  { id: 'road-carbon-auto', game: 'road-dash', slot: 'vehicle', style: 'carbon', name: 'Stealth Carbon', icon: '🖤', price: 200, swatch: ['#1f2937', '#38bdf8'] },
  { id: 'road-sunset-hwy', game: 'road-dash', slot: 'highway', style: 'sunset', name: 'Sunset Express', icon: '🌅', price: 140, swatch: ['#f97316', '#7c2d12'], accent: '#ea580c' },
  { id: 'road-midnight-hwy', game: 'road-dash', slot: 'highway', style: 'midnight', name: 'Midnight Neon', icon: '🌃', price: 200, swatch: ['#1e1b4b', '#ec4899'], accent: '#8b5cf6' },
  { id: 'road-desert-hwy', game: 'road-dash', slot: 'highway', style: 'desert', name: 'Desert Gold', icon: '🏜️', price: 160, swatch: ['#fcd34d', '#b45309'], accent: '#d97706' },

  // ═══ TURBO TUNNEL ═══
  { id: 'turbo-gold-car', game: 'turbo-tunnel', slot: 'car', style: 'gold', name: 'Gold Hypercar', icon: '👑', price: 200, swatch: ['#fde047', '#a16207'] },
  { id: 'turbo-plasma-car', game: 'turbo-tunnel', slot: 'car', style: 'plasma', name: 'Plasma Cyan', icon: '💠', price: 180, swatch: ['#22d3ee', '#1d4ed8'] },
  { id: 'turbo-crimson-car', game: 'turbo-tunnel', slot: 'car', style: 'crimson', name: 'Crimson Fury', icon: '🔥', price: 150, swatch: ['#ef4444', '#7f1d1d'] },
  { id: 'turbo-carbon-car', game: 'turbo-tunnel', slot: 'car', style: 'carbon', name: 'Carbon Stealth', icon: '🖤', price: 240, swatch: ['#18181b', '#f43f5e'] },
  { id: 'turbo-cyber-tunnel', game: 'turbo-tunnel', slot: 'tunnel', style: 'cyberpunk', name: 'Cyberpunk Neon', icon: '🌌', price: 160, swatch: ['#a855f7', '#06b6d4'], accent: '#9333ea' },
  { id: 'turbo-lava-tunnel', game: 'turbo-tunnel', slot: 'tunnel', style: 'lava', name: 'Lava Core', icon: '🌋', price: 200, swatch: ['#f97316', '#7f1d1d'], accent: '#ea580c' },
  { id: 'turbo-ice-tunnel', game: 'turbo-tunnel', slot: 'tunnel', style: 'ice', name: 'Cyber Ice', icon: '❄️', price: 180, swatch: ['#38bdf8', '#0c4a6e'], accent: '#0284c7' },

  // ═══ TUNNEL RACE ═══
  { id: 'tunnel-winged-chit', game: 'tunnel-race', slot: 'craft', style: 'winged-chit', name: 'Winged Chit', icon: '🎈', price: 120, swatch: ['#fbbf24', '#ef4444'] },
  { id: 'tunnel-gold-jet', game: 'tunnel-race', slot: 'craft', style: 'gold', name: 'Gold Origami Jet', icon: '👑', price: 200, swatch: ['#fde047', '#d97706'] },
  { id: 'tunnel-neon-jet', game: 'tunnel-race', slot: 'craft', style: 'neon', name: 'Neon Cyber Jet', icon: '💠', price: 220, swatch: ['#38f9d7', '#8b5cf6'] },
  { id: 'tunnel-cosmic', game: 'tunnel-race', slot: 'tunnel', style: 'cosmic', name: 'Cosmic Tunnel', icon: '🌌', price: 140, swatch: ['#7c3aed', '#06b6d4'], accent: '#7c3aed' },
  { id: 'tunnel-sunset', game: 'tunnel-race', slot: 'tunnel', style: 'sunset', name: 'Sunset Tunnel', icon: '🌅', price: 180, swatch: ['#f97316', '#be185d'], accent: '#ea580c' },
  { id: 'tunnel-emerald', game: 'tunnel-race', slot: 'tunnel', style: 'emerald', name: 'Matrix Emerald', icon: '💚', price: 180, swatch: ['#10b981', '#064e3b'], accent: '#059669' },
  { id: 'tunnel-solar', game: 'tunnel-race', slot: 'tunnel', style: 'solar', name: 'Solar Flare', icon: '🔥', price: 220, swatch: ['#f59e0b', '#dc2626'], accent: '#d97706' },

  // ═══ FLYING CHIT ═══
  { id: 'flying-blueprint', game: 'flying-chit', slot: 'chit', style: 'blueprint', name: 'Blueprint Glider', icon: '📘', price: 100, swatch: ['#3b82f6', '#dbeafe'] },
  { id: 'flying-rose', game: 'flying-chit', slot: 'chit', style: 'rose', name: 'Rose Kite', icon: '🌸', price: 140, swatch: ['#f472b6', '#be185d'] },
  { id: 'flying-golden', game: 'flying-chit', slot: 'chit', style: 'golden', name: 'Golden Origami', icon: '🌟', price: 160, swatch: ['#fde047', '#b45309'] },
  { id: 'flying-neon', game: 'flying-chit', slot: 'chit', style: 'neon', name: 'Neon Comet', icon: '💠', price: 220, swatch: ['#38f9d7', '#6366f1'] },
  { id: 'flying-starlight', game: 'flying-chit', slot: 'corridor', style: 'starlight', name: 'Starlight Hall', icon: '🌌', price: 160, swatch: ['#312e81', '#a855f7'], accent: '#6366f1' },
  { id: 'flying-sunset', game: 'flying-chit', slot: 'corridor', style: 'sunset', name: 'Golden Sunset', icon: '🌅', price: 160, swatch: ['#f97316', '#7c2d12'], accent: '#ea580c' },
  { id: 'flying-ice', game: 'flying-chit', slot: 'corridor', style: 'ice', name: 'Crystal Ice', icon: '❄️', price: 180, swatch: ['#38bdf8', '#0c4a6e'], accent: '#0284c7' },

  // ═══ SPIN DUEL ═══
  { id: 'spin-comet-top', game: 'spin-duel', slot: 'top', style: 'comet', name: 'Comet Top', icon: '☄️', price: 120, swatch: ['#38bdf8', '#f59e0b'] },
  { id: 'spin-prism-top', game: 'spin-duel', slot: 'top', style: 'prism', name: 'Prism Top', icon: '🔷', price: 180, swatch: ['#a855f7', '#38f9d7'] },
  { id: 'spin-inferno-top', game: 'spin-duel', slot: 'top', style: 'inferno', name: 'Inferno Blade', icon: '🔥', price: 220, swatch: ['#ef4444', '#fde047'] },
  { id: 'spin-cosmic-arena', game: 'spin-duel', slot: 'arena', style: 'cosmic', name: 'Cosmic Arena', icon: '🌌', price: 140, swatch: ['#4c1d95', '#42eaff'], accent: '#7c3aed' },
  { id: 'spin-sunset-arena', game: 'spin-duel', slot: 'arena', style: 'sunset', name: 'Sunset Arena', icon: '🌅', price: 180, swatch: ['#c2410c', '#ffe16a'], accent: '#ea580c' },
  { id: 'spin-emerald-arena', game: 'spin-duel', slot: 'arena', style: 'emerald', name: 'Emerald Bowl', icon: '🌿', price: 160, swatch: ['#047857', '#6ee7b7'], accent: '#059669' },

  // ═══ PEN FIGHT ═══
  { id: 'pen-gel-pen', game: 'pen-fight', slot: 'pen', style: 'gel', name: 'Gel Pen', icon: '🖊️', price: 100, swatch: ['#3b82f6', '#1e3a8a'] },
  { id: 'pen-metal-pen', game: 'pen-fight', slot: 'pen', style: 'metal', name: 'Metal Pen', icon: '🖋️', price: 160, swatch: ['#e2e8f0', '#475569'] },
  { id: 'pen-gold-pen', game: 'pen-fight', slot: 'pen', style: 'gold', name: 'Gold Fountain', icon: '👑', price: 220, swatch: ['#fde047', '#a16207'] },
  { id: 'pen-green-desk', game: 'pen-fight', slot: 'desk', style: 'green', name: 'Green Desk', icon: '🟩', price: 120, swatch: ['#4a7d5e', '#254634'], accent: '#15803d' },
  { id: 'pen-walnut-desk', game: 'pen-fight', slot: 'desk', style: 'walnut', name: 'Walnut Desk', icon: '🌰', price: 160, swatch: ['#704b31', '#3d281b'], accent: '#92400e' },
  { id: 'pen-slate-desk', game: 'pen-fight', slot: 'desk', style: 'slate', name: 'Midnight Slate', icon: '🌌', price: 180, swatch: ['#334155', '#0f172a'], accent: '#4f46e5' },

  // ═══ SUPER OVER CRICKET ═══
  { id: 'cricket-night', game: 'super-over', slot: 'stadium', style: 'night', name: 'Floodlight Night Stadium', icon: '🌙', price: 250, swatch: ['#081026', '#38bdf8'], accent: '#0ea5e9' },
  { id: 'cricket-gully', game: 'super-over', slot: 'stadium', style: 'gully', name: 'Gully Street', icon: '🏘️', price: 320, swatch: ['#f39f5a', '#7a7568'], accent: '#ea580c' },
  { id: 'cricket-gold', game: 'super-over', slot: 'stadium', style: 'gold', name: 'World Cup Gold', icon: '🏆', price: 500, swatch: ['#1d1038', '#ffd23f'], accent: '#d97706' },
  { id: 'cricket-bat-carbon', game: 'super-over', slot: 'bat', style: 'carbon', name: 'Carbon Beast', icon: '⚡', price: 180, swatch: ['#1e293b', '#38f9d7'] },
  { id: 'cricket-bat-flame', game: 'super-over', slot: 'bat', style: 'flame', name: 'Flame Striker', icon: '🔥', price: 280, swatch: ['#ea580c', '#ffd23f'] },
  { id: 'cricket-bat-gold', game: 'super-over', slot: 'bat', style: 'gold', name: 'Golden Legend', icon: '👑', price: 420, swatch: ['#facc15', '#7c2d12'] },

  // ═══ CHECKERS ═══
  { id: 'checkers-emerald', game: 'checkers', slot: 'board', style: 'emerald', name: 'Emerald Marble', icon: '🟩', price: 120, swatch: ['#1e6b4a', '#d8f3dc'], accent: '#15803d' },
  { id: 'checkers-ocean', game: 'checkers', slot: 'board', style: 'ocean', name: 'Ocean Slate', icon: '🌊', price: 150, swatch: ['#1d4e89', '#dbeafe'], accent: '#0284c7' },
  { id: 'checkers-obsidian', game: 'checkers', slot: 'board', style: 'obsidian', name: 'Obsidian Gold', icon: '🖤', price: 200, swatch: ['#18181b', '#eab308'], accent: '#d97706' },
  { id: 'checkers-cherry', game: 'checkers', slot: 'board', style: 'cherry', name: 'Royal Cherry', icon: '🍒', price: 180, swatch: ['#7f1d1d', '#fde68a'], accent: '#b91c1c' },

  // ═══ SNAKES & LADDERS ═══
  { id: 'snakes-night', game: 'snakes-and-ladders', slot: 'board', style: 'night', name: 'Night Temple', icon: '🌙', price: 160, swatch: ['#1e1b4b', '#fbbf24'], accent: '#6d28d9' },
  { id: 'snakes-sunset', game: 'snakes-and-ladders', slot: 'board', style: 'sunset', name: 'Sunset Kingdom', icon: '🌅', price: 140, swatch: ['#fb923c', '#9a3412'], accent: '#ea580c' },
  { id: 'snakes-candy', game: 'snakes-and-ladders', slot: 'board', style: 'candy', name: 'Candy Land', icon: '🍬', price: 150, swatch: ['#f472b6', '#38bdf8'], accent: '#db2777' },
  { id: 'snakes-royal', game: 'snakes-and-ladders', slot: 'board', style: 'royal', name: 'Royal Palace', icon: '👑', price: 220, swatch: ['#065f46', '#fde047'], accent: '#d97706' },

  // ═══ FOUR IN A ROW ═══
  { id: 'four-midnight', game: 'four-in-a-row', slot: 'board', style: 'midnight', name: 'Midnight Neon', icon: '🌙', price: 140, swatch: ['#1e1b4b', '#38bdf8'], accent: '#6366f1' },
  { id: 'four-emerald', game: 'four-in-a-row', slot: 'board', style: 'emerald', name: 'Emerald Rack', icon: '🌿', price: 120, swatch: ['#047857', '#064e3b'], accent: '#059669' },
  { id: 'four-crimson', game: 'four-in-a-row', slot: 'board', style: 'crimson', name: 'Royal Ruby', icon: '👑', price: 180, swatch: ['#991b1b', '#fbbf24'], accent: '#dc2626' },
  { id: 'four-gold', game: 'four-in-a-row', slot: 'board', style: 'gold', name: 'Golden Frame', icon: '🏆', price: 200, swatch: ['#b45309', '#fde047'], accent: '#d97706' },

  // ═══ TIC-TAC-TOE ═══
  { id: 'ttt-neon', game: 'tic-tac-toe', slot: 'board', style: 'neon', name: 'Cyber Neon', icon: '⚡', price: 120, swatch: ['#0f172a', '#38f9d7'], accent: '#06b6d4' },
  { id: 'ttt-emerald', game: 'tic-tac-toe', slot: 'board', style: 'emerald', name: 'Jade Stone', icon: '🟩', price: 100, swatch: ['#065f46', '#a7f3d0'], accent: '#059669' },
  { id: 'ttt-royal', game: 'tic-tac-toe', slot: 'board', style: 'royal', name: 'Royal Gold', icon: '👑', price: 160, swatch: ['#4c1d95', '#fde047'], accent: '#7c3aed' },

  // ═══ REVERSI ═══
  { id: 'reversi-ocean', game: 'reversi', slot: 'board', style: 'ocean', name: 'Deep Ocean', icon: '🌊', price: 140, swatch: ['#0369a1', '#0c4a6e'], accent: '#0284c7' },
  { id: 'reversi-crimson', game: 'reversi', slot: 'board', style: 'crimson', name: 'Velvet Crimson', icon: '🍒', price: 160, swatch: ['#991b1b', '#450a0a'], accent: '#dc2626' },
  { id: 'reversi-midnight', game: 'reversi', slot: 'board', style: 'midnight', name: 'Midnight Indigo', icon: '🌙', price: 180, swatch: ['#312e81', '#1e1b4b'], accent: '#6366f1' },

  // ═══ DOTS & BOXES ═══
  { id: 'dots-midnight', game: 'dots-and-boxes', slot: 'board', style: 'midnight', name: 'Blueprint Grid', icon: '📘', price: 120, swatch: ['#1e3a8a', '#38bdf8'], accent: '#2563eb' },
  { id: 'dots-chalk', game: 'dots-and-boxes', slot: 'board', style: 'chalk', name: 'Chalkboard', icon: '🖤', price: 140, swatch: ['#1f2937', '#fde047'], accent: '#10b981' },
  { id: 'dots-sunset', game: 'dots-and-boxes', slot: 'board', style: 'sunset', name: 'Warm Sunset', icon: '🌅', price: 150, swatch: ['#fff1e6', '#ea580c'], accent: '#ea580c' },

  // ═══ MANCALA ═══
  { id: 'mancala-mahogany', game: 'mancala', slot: 'board', style: 'mahogany', name: 'Royal Mahogany', icon: '👑', price: 140, swatch: ['#7c2d12', '#f59e0b'], accent: '#b45309' },
  { id: 'mancala-jade', game: 'mancala', slot: 'board', style: 'jade', name: 'Jade Stone', icon: '🟩', price: 160, swatch: ['#115e59', '#5eead4'], accent: '#0d9488' },
  { id: 'mancala-obsidian', game: 'mancala', slot: 'board', style: 'obsidian', name: 'Obsidian Gold', icon: '🖤', price: 180, swatch: ['#18181b', '#fbbf24'], accent: '#6366f1' },

  // ═══ NINE MEN'S MORRIS ═══
  { id: 'morris-marble', game: 'nine-mens-morris', slot: 'board', style: 'marble', name: 'Ivory Marble', icon: '🏛️', price: 140, swatch: ['#f1f5f9', '#475569'], accent: '#64748b' },
  { id: 'morris-emerald', game: 'nine-mens-morris', slot: 'board', style: 'emerald', name: 'Emerald Court', icon: '🌿', price: 150, swatch: ['#065f46', '#fde68a'], accent: '#059669' },
  { id: 'morris-night', game: 'nine-mens-morris', slot: 'board', style: 'night', name: 'Midnight Gold', icon: '🌙', price: 180, swatch: ['#1e1b4b', '#facc15'], accent: '#7c3aed' },

  // ═══ MEMORY MATCH ═══
  { id: 'memory-ocean', game: 'memory-match', slot: 'board', style: 'ocean', name: 'Ocean Deck', icon: '🌊', price: 120, swatch: ['#0284c7', '#082f49'], accent: '#0284c7' },
  { id: 'memory-emerald', game: 'memory-match', slot: 'board', style: 'emerald', name: 'Emerald Felt', icon: '🌿', price: 140, swatch: ['#059669', '#064e3b'], accent: '#059669' },
  { id: 'memory-gold', game: 'memory-match', slot: 'board', style: 'gold', name: 'Royal Gold', icon: '👑', price: 180, swatch: ['#d97706', '#451a03'], accent: '#d97706' },

  // ═══ CARD & TABLE GAMES (Color Clash, Call Break, Crazy Eights, Dominoes) ═══
  ...['color-clash', 'call-break', 'crazy-eights', 'dominoes'].flatMap((g) => [
    { id: `${g}-crimson-table`, game: g, slot: 'table', style: 'crimson', name: 'Royal Crimson', icon: '👑', price: 140, swatch: ['#881337', '#fbbf24'], accent: '#e11d48' },
    { id: `${g}-midnight-table`, game: g, slot: 'table', style: 'midnight', name: 'Midnight Navy', icon: '🌌', price: 160, swatch: ['#1e3a8a', '#38bdf8'], accent: '#2563eb' },
    { id: `${g}-violet-table`, game: g, slot: 'table', style: 'violet', name: 'Velvet Royale', icon: '🟣', price: 180, swatch: ['#581c87', '#e879f9'], accent: '#9333ea' },
    { id: `${g}-gold-table`, game: g, slot: 'table', style: 'gold', name: 'Golden Lounge', icon: '🏆', price: 220, swatch: ['#78350f', '#fde047'], accent: '#d97706' },
  ]),
  // ═══ 3D DOMINO TILE SKINS ═══
  { id: 'dominoes-obsidian', game: 'dominoes', slot: 'tiles', style: 'obsidian', name: 'Obsidian Gold', icon: '🖤', price: 200, swatch: ['#181c28', '#facc15'] },
  { id: 'dominoes-jade', game: 'dominoes', slot: 'tiles', style: 'jade', name: 'Royal Jade', icon: '💚', price: 280, swatch: ['#0f5c3a', '#fef08a'] },
  { id: 'dominoes-marble', game: 'dominoes', slot: 'tiles', style: 'marble', name: 'Rose Marble', icon: '🌸', price: 360, swatch: ['#fdf2f8', '#be185d'] },

  // ═══ DICE GAMES (Yacht, Pig) ═══
  ...['yacht', 'pig'].flatMap((g) => [
    { id: `${g}-emerald-tray`, game: g, slot: 'tray', style: 'emerald', name: 'Emerald Felt', icon: '🌿', price: 120, swatch: ['#065f46', '#34d399'], accent: '#059669' },
    { id: `${g}-midnight-tray`, game: g, slot: 'tray', style: 'midnight', name: 'Midnight Velvet', icon: '🌙', price: 150, swatch: ['#1e1b4b', '#60a5fa'], accent: '#4f46e5' },
    { id: `${g}-gold-tray`, game: g, slot: 'tray', style: 'gold', name: 'Royal Gold', icon: '👑', price: 200, swatch: ['#92400e', '#fde047'], accent: '#d97706' },
  ]),

  // ═══ PARTY GAMES ═══
  { id: 'spy-midnight', game: 'who-is-the-spy', slot: 'theme', style: 'midnight', name: 'Secret Agent Noir', icon: '🕶️', price: 140, swatch: ['#0f172a', '#38bdf8'], accent: '#0284c7' },
  { id: 'spy-crimson', game: 'who-is-the-spy', slot: 'theme', style: 'crimson', name: 'Red Dossier', icon: '🚨', price: 160, swatch: ['#7f1d1d', '#f87171'], accent: '#dc2626' },
  { id: 'spy-gold', game: 'who-is-the-spy', slot: 'theme', style: 'gold', name: 'VIP Lounge', icon: '👑', price: 200, swatch: ['#78350f', '#fbbf24'], accent: '#d97706' },

  { id: 'werewolf-blood', game: 'werewolf', slot: 'theme', style: 'blood', name: 'Blood Moon', icon: '🌕', price: 160, swatch: ['#7f1d1d', '#ef4444'], accent: '#dc2626' },
  { id: 'werewolf-forest', game: 'werewolf', slot: 'theme', style: 'emerald', name: 'Haunted Woods', icon: '🌲', price: 140, swatch: ['#064e3b', '#34d399'], accent: '#059669' },
  { id: 'werewolf-mystic', game: 'werewolf', slot: 'theme', style: 'violet', name: 'Mystic Night', icon: '🔮', price: 180, swatch: ['#4c1d95', '#c084fc'], accent: '#7c3aed' },

  { id: 'tod-neon', game: 'truth-or-dare', slot: 'theme', style: 'neon', name: 'Neon Club', icon: '🔥', price: 140, swatch: ['#ec4899', '#8b5cf6'], accent: '#db2777' },
  { id: 'tod-sunset', game: 'truth-or-dare', slot: 'theme', style: 'sunset', name: 'Sunset Lounge', icon: '🌅', price: 150, swatch: ['#f97316', '#facc15'], accent: '#ea580c' },
  { id: 'tod-royal', game: 'truth-or-dare', slot: 'theme', style: 'gold', name: 'Royal Party', icon: '👑', price: 180, swatch: ['#92400e', '#fde047'], accent: '#d97706' },

  ...['riddle-chits', 'majority-vote', 'consequences'].flatMap((g) => [
    { id: `${g}-midnight`, game: g, slot: 'theme', style: 'midnight', name: 'Midnight Study', icon: '🌙', price: 120, swatch: ['#1e1b4b', '#818cf8'], accent: '#4f46e5' },
    { id: `${g}-emerald`, game: g, slot: 'theme', style: 'emerald', name: 'Emerald Lounge', icon: '🌿', price: 140, swatch: ['#065f46', '#34d399'], accent: '#059669' },
    { id: `${g}-gold`, game: g, slot: 'theme', style: 'gold', name: 'Royal Parchment', icon: '👑', price: 180, swatch: ['#92400e', '#fde047'], accent: '#d97706' },
  ]),

  // ═══ ARCADE 3D / CANVAS GAMES (Studio Color-Graded Themes + Live UI Accents) ═══
  { id: 'snake-neon', game: 'hungry-snake', slot: 'theme', style: 'neon', name: 'Cyber Neon Grid', icon: '⚡', price: 140, swatch: ['#06b6d4', '#8b5cf6'], accent: '#06b6d4', canvasFilter: 'hue-rotate(120deg) saturate(1.38) contrast(1.08)' },
  { id: 'snake-desert', game: 'hungry-snake', slot: 'theme', style: 'desert', name: 'Golden Cobra', icon: '🏜️', price: 160, swatch: ['#f59e0b', '#92400e'], accent: '#d97706', canvasFilter: 'hue-rotate(-55deg) saturate(1.25) brightness(1.04)' },
  { id: 'snake-lava', game: 'hungry-snake', slot: 'theme', style: 'lava', name: 'Fire Dragon', icon: '🔥', price: 200, swatch: ['#ef4444', '#f97316'], accent: '#dc2626', canvasFilter: 'hue-rotate(-95deg) saturate(1.45) contrast(1.08)' },

  { id: 'rally-problue', game: 'backyard-rally', slot: 'theme', style: 'problue', name: 'Pro Blue Open', icon: '🎾', price: 140, swatch: ['#0284c7', '#38bdf8'], accent: '#0284c7', canvasFilter: 'hue-rotate(85deg) saturate(1.25)' },
  { id: 'rally-clay', game: 'backyard-rally', slot: 'theme', style: 'clay', name: 'Roland Clay', icon: '🧱', price: 160, swatch: ['#ea580c', '#fed7aa'], accent: '#ea580c', canvasFilter: 'hue-rotate(-78deg) saturate(1.32)' },
  { id: 'rally-cyber', game: 'backyard-rally', slot: 'theme', style: 'cyber', name: 'Midnight Neon', icon: '🌙', price: 200, swatch: ['#7c3aed', '#38f9d7'], accent: '#7c3aed', canvasFilter: 'hue-rotate(155deg) saturate(1.4) contrast(1.1)' },

  { id: 'hoop-sunset', game: 'hoop-flick', slot: 'theme', style: 'sunset', name: 'Venice Sunset', icon: '🌅', price: 140, swatch: ['#f97316', '#ec4899'], accent: '#db2777', canvasFilter: 'hue-rotate(-25deg) saturate(1.38)' },
  { id: 'hoop-midnight', game: 'hoop-flick', slot: 'theme', style: 'midnight', name: 'Midnight Arena', icon: '🌙', price: 180, swatch: ['#3b82f6', '#8b5cf6'], accent: '#4f46e5', canvasFilter: 'hue-rotate(185deg) saturate(1.3) contrast(1.08)' },
  { id: 'hoop-gold', game: 'hoop-flick', slot: 'theme', style: 'gold', name: 'Pro Gold Trophy', icon: '🏆', price: 220, swatch: ['#facc15', '#b45309'], accent: '#d97706', canvasFilter: 'hue-rotate(18deg) saturate(1.35) brightness(1.05)' },

  { id: 'bull-sunset', game: 'bull-fight', slot: 'theme', style: 'sunset', name: 'Sunset Plaza', icon: '🌅', price: 140, swatch: ['#f97316', '#9a3412'], accent: '#ea580c', canvasFilter: 'hue-rotate(-18deg) saturate(1.35)' },
  { id: 'bull-lava', game: 'bull-fight', slot: 'theme', style: 'lava', name: 'Lava Colosseum', icon: '🌋', price: 180, swatch: ['#dc2626', '#fbbf24'], accent: '#dc2626', canvasFilter: 'hue-rotate(-36deg) saturate(1.48) contrast(1.1)' },
  { id: 'bull-neon', game: 'bull-fight', slot: 'theme', style: 'neon', name: 'Cyber Arena', icon: '⚡', price: 200, swatch: ['#7c3aed', '#38f9d7'], accent: '#7c3aed', canvasFilter: 'hue-rotate(175deg) saturate(1.32)' },

  { id: 'ghost-blood', game: 'ghost-hostel', slot: 'theme', style: 'blood', name: 'Blood Moon', icon: '🩸', price: 160, swatch: ['#dc2626', '#450a0a'], accent: '#dc2626', canvasFilter: 'hue-rotate(95deg) saturate(1.4)' },
  { id: 'ghost-ecto', game: 'ghost-hostel', slot: 'theme', style: 'ecto', name: 'Ectoplasm Lab', icon: '🟢', price: 160, swatch: ['#10b981', '#064e3b'], accent: '#059669', canvasFilter: 'hue-rotate(-115deg) saturate(1.35)' },
  { id: 'ghost-astral', game: 'ghost-hostel', slot: 'theme', style: 'astral', name: 'Astral Cyan', icon: '🔮', price: 200, swatch: ['#06b6d4', '#1e1b4b'], accent: '#0891b2', canvasFilter: 'hue-rotate(-65deg) saturate(1.32)' },

  { id: 'pin-neon', game: 'pin-spin', slot: 'theme', style: 'neon', name: 'Midnight Neon', icon: '🌙', price: 140, swatch: ['#6366f1', '#38f9d7'], accent: '#6366f1', canvasFilter: 'hue-rotate(95deg) saturate(1.38)' },
  { id: 'pin-gold', game: 'pin-spin', slot: 'theme', style: 'gold', name: 'Royal Gold', icon: '👑', price: 180, swatch: ['#f59e0b', '#78350f'], accent: '#d97706', canvasFilter: 'hue-rotate(-95deg) saturate(1.32)' },
  { id: 'pin-ruby', game: 'pin-spin', slot: 'theme', style: 'ruby', name: 'Ruby Target', icon: '🍒', price: 160, swatch: ['#e11d48', '#4c0519'], accent: '#e11d48', canvasFilter: 'hue-rotate(195deg) saturate(1.42)' },

  // ═══ 3D PLAYGROUND TAG GAMES (Hide and Seek, Freeze Tag, Tag) ═══
  ...['lapa-chupi', 'baraf-pani', 'pakda-padi'].flatMap((g) => [
    { id: `${g}-sunset`, game: g, slot: 'theme', style: 'sunset', name: 'Golden Sunset', icon: '🌅', price: 140, swatch: ['#f97316', '#facc15'], accent: '#ea580c', canvasFilter: 'sepia(0.18) hue-rotate(-18deg) saturate(1.32)' },
    { id: `${g}-neon`, game: g, slot: 'theme', style: 'neon', name: 'Midnight Glow', icon: '🌙', price: 180, swatch: ['#7c3aed', '#38f9d7'], accent: '#7c3aed', canvasFilter: 'hue-rotate(155deg) saturate(1.3) contrast(1.08)' },
    { id: `${g}-frost`, game: g, slot: 'theme', style: 'frost', name: 'Winter Frost', icon: '❄️', price: 160, swatch: ['#38bdf8', '#e0f2fe'], accent: '#0284c7', canvasFilter: 'hue-rotate(70deg) saturate(1.22) brightness(1.04)' },
  ]),

  // ═══ BRAIN, TYPING, BINGO & PUZZLE STUDIO GAMES ═══
  ...['reaction-time', 'stroop-test', 'number-memory', 'word-guess', 'fast-typing', 'bingo', 'unblock-puzzle'].flatMap((g) => [
    { id: `${g}-cyber`, game: g, slot: 'theme', style: 'cyber', name: 'Cyber Neon', icon: '⚡', price: 120, swatch: ['#06b6d4', '#6366f1'], accent: '#06b6d4', canvasFilter: 'hue-rotate(80deg) saturate(1.25)' },
    { id: `${g}-gold`, game: g, slot: 'theme', style: 'gold', name: 'Royal Gold', icon: '👑', price: 160, swatch: ['#f59e0b', '#92400e'], accent: '#d97706', canvasFilter: 'sepia(0.22) saturate(1.35)' },
    { id: `${g}-ocean`, game: g, slot: 'theme', style: 'ocean', name: 'Deep Ocean', icon: '🌊', price: 140, swatch: ['#0284c7', '#1e3a8a'], accent: '#0284c7', canvasFilter: 'hue-rotate(140deg) saturate(1.2)' },
    { id: `${g}-crimson`, game: g, slot: 'theme', style: 'crimson', name: 'Sunset Pulse', icon: '🔥', price: 180, swatch: ['#f43f5e', '#f97316'], accent: '#e11d48', canvasFilter: 'hue-rotate(-45deg) saturate(1.3)' },
  ]),
];

const KEY = 'chitplay.game-cosmetics.v1';
const BY_ID = new Map(GAME_COSMETICS.map(item => [item.id, item]));
// Share a single live cache & preview map across any duplicate ES module query versions (?v=...) on the same page!
const CACHE_KEY = '__chitplayGameCosmeticsCache';
const PREVIEW_KEY = '__chitplayGameCosmeticsPreview';

const previewMap = () => (globalThis[PREVIEW_KEY] ||= {});

export function setPreviewCosmetic(game, slot, item = null) {
  const map = previewMap();
  if (!item) {
    if (map[game]) delete map[game][slot];
  } else {
    (map[game] ||= {})[slot] = item;
  }
  try { window.dispatchEvent(new CustomEvent('chitplay:cosmetic')); } catch {}
}

export function clearPreviewCosmetics(game = null) {
  if (game) {
    if (globalThis[PREVIEW_KEY]?.[game]) delete globalThis[PREVIEW_KEY][game];
  } else {
    globalThis[PREVIEW_KEY] = {};
  }
  try { window.dispatchEvent(new CustomEvent('chitplay:cosmetic')); } catch {}
}

export function previewedGameCosmetic(game, slot) {
  return previewMap()[game]?.[slot] || null;
}

function load() {
  if (globalThis[CACHE_KEY]) return globalThis[CACHE_KEY];
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { saved = {}; }
  const owned = Array.isArray(saved.owned) ? [...new Set(saved.owned.filter(id => BY_ID.has(id)))] : [];
  const equipped = {};
  for (const [game, slots] of Object.entries(GAME_STYLE_SLOTS)) {
    for (const slot of slots) {
      const id = saved.equipped?.[game]?.[slot.id];
      const item = BY_ID.get(id);
      if (item?.game === game && item.slot === slot.id && owned.includes(id)) {
        (equipped[game] ||= {})[slot.id] = id;
      }
    }
  }
  const state = { owned, equipped };
  globalThis[CACHE_KEY] = state;
  return state;
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(load()));
  try { window.dispatchEvent(new CustomEvent('chitplay:cosmetic')); } catch {}
}

export function gameStyleSlots(game) {
  return GAME_STYLE_SLOTS[game]?.slice() || [];
}

export function gameCosmeticsFor(game, slot) {
  return GAME_COSMETICS.filter(item => item.game === game && item.slot === slot);
}

export function gameCosmeticOwned(id) {
  return BY_ID.has(id) && load().owned.includes(id);
}

export function selectedGameCosmetic(game, slot) {
  const prev = previewMap()[game]?.[slot];
  if (prev !== undefined) return prev;
  const id = load().equipped[game]?.[slot];
  return BY_ID.get(id) || null;
}

/** Returns the actually equipped (saved) cosmetic ignoring any temporary preview. */
export function equippedGameCosmetic(game, slot) {
  const id = load().equipped[game]?.[slot];
  return BY_ID.get(id) || null;
}

/** Returns merged UI accent & optional canvas studio filter for a game's currently equipped cosmetics. */
export function activeGameThemeMeta(game) {
  const slots = GAME_STYLE_SLOTS[game] || [];
  let accent = null;
  let canvasFilter = '';
  for (const s of slots) {
    const item = selectedGameCosmetic(game, s.id);
    if (!item) continue;
    if (item.accent) accent = item.accent;
    if (item.canvasFilter) canvasFilter = item.canvasFilter;
  }
  return { accent, canvasFilter };
}

export function equipGameCosmetic(game, slot, id = null) {
  if (!GAME_STYLE_SLOTS[game]?.some(option => option.id === slot)) return false;
  if (id != null) {
    const item = BY_ID.get(id);
    if (!item || item.game !== game || item.slot !== slot || !gameCosmeticOwned(id)) return false;
  }
  const equipped = load().equipped;
  const previous = equipped[game]?.[slot];
  if (id == null) {
    if (equipped[game]) delete equipped[game][slot];
  } else {
    (equipped[game] ||= {})[slot] = id;
  }
  try {
    save();
  } catch (error) {
    if (previous) (equipped[game] ||= {})[slot] = previous;
    else if (equipped[game]) {
      delete equipped[game][slot];
      if (!Object.keys(equipped[game]).length) delete equipped[game];
    }
    throw error;
  }
  return true;
}

export function buyGameCosmetic(id) {
  const item = BY_ID.get(id);
  const state = load();
  if (!item || state.owned.includes(id) || profile.coins < item.price || !profile.spend(item.price, { reason: `${item.name} (${item.game})` })) return false;

  const previous = state.equipped[item.game]?.[item.slot];
  state.owned.push(id);
  (state.equipped[item.game] ||= {})[item.slot] = id;
  if (globalThis[PREVIEW_KEY]?.[item.game]) delete globalThis[PREVIEW_KEY][item.game][item.slot];
  try {
    save();
  } catch (error) {
    state.owned = state.owned.filter(ownedId => ownedId !== id);
    if (previous) state.equipped[item.game][item.slot] = previous;
    else delete state.equipped[item.game][item.slot];
    profile.addCoins(item.price, { reason: `${item.name} refund` });
    throw error;
  }
  return true;
}
