// Word Vault — one place for every number, colour and rank the game uses.
// Nothing in here knows about the canvas or the game loop; it only states
// the rules of the heist so world, render and main can all agree on them.

// Logical playfield. The canvas backing store and every layout in render.js
// are measured against this rectangle.
export const FIELD = { width: 1280, height: 720 };

// One fixed update per frame: the loop advances the world by this slice.
export const STEP = 1 / 60;

// A game is a run of three safes, ninety seconds on the clock for each one.
export const VAULTS_PER_GAME = 3;
export const VAULT_TIME = 90;

// A stolen word must be at least this long, and every letter scores this.
export const MIN_WORD = 3;
export const POINTS_PER_LETTER = 10;

// Long-word bonuses: six letters or more earns a little extra, eight or
// more earns a lot extra.
export const BONUS_LONG_AT = 6;
export const BONUS_LONG = 25;
export const BONUS_HUGE_AT = 8;
export const BONUS_HUGE = 50;

// Streaks pay: each unbroken chain of good words adds a quarter more.
export const COMBO_STEP = 0.25;

// Alarm letters are the gamble. One in a word lifts that word's points by
// half, and each alarmed letter spent pushes the meter up by this much.
export const ALARM_POINTS_MULT = 1.5;
export const ALARM_PER_LETTER = 20;

// Empty the whole letter bank before the clock or the alarm ends the vault
// and the getaway bonus is yours.
export const GETAWAY_BONUS = 100;

// Where the best run is remembered between visits.
export const BEST_KEY = "word-vault.best";

// The typeface for every word on screen, canvas and DOM alike.
export const FONT = "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";

// Night-heist palette: deep green felt, brass, warm paper and alarm red.
export const PALETTE = {
  backdrop: "#0e1a24",
  felt: "#123524",
  panel: "#16283a",
  panelEdge: "#2c4a63",
  gold: "#f2c14e",
  goldDim: "#8a6d2b",
  text: "#f5edd8",
  muted: "#9db3a8",
  tile: "#22303f",
  tileUsed: "#55636a",
  tileSelected: "#8a6d2b",
  alarm: "#ff5346",
  alarmDim: "#7a2a24",
  ok: "#58c98a",
  danger: "#ff6b5e",
  vault: "#c9a227",
};

// Titles handed out on the game-over screen, first match wins.
export const RANKS = [
  { at: 0, title: "Petty Pickpocket" },
  { at: 250, title: "Back-Alley Burglar" },
  { at: 500, title: "Safecracker" },
  { at: 800, title: "Vault Runner" },
  { at: 1100, title: "Master of the Vault" },
  { at: 1500, title: "Legend of the Underworld" },
];

export function rankTitle(score) {
  let title = RANKS[0].title;
  for (const rank of RANKS) {
    if (score >= rank.at) title = rank.title;
  }
  return title;
}
