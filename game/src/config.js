// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the clock when a vault opens; the vault ends when it reaches zero. */
export const VAULT_TIME = 90;

/** Vaults (rounds) in one game. */
export const VAULTS_PER_GAME = 3;

/** A stolen word must be at least this long. */
export const MIN_WORD = 3;

/** Points for a stolen word: 10 per letter, plus a length bonus. */
export const POINTS_PER_LETTER = 10;
export const BONUS_LONG = 25;
export const BONUS_LONG_AT = 6;
export const BONUS_HUGE = 50;
export const BONUS_HUGE_AT = 8;

/** An alarmed letter in a stolen word multiplies that word's points by this. */
export const ALARM_POINTS_MULT = 1.5;

/** Each alarmed letter stolen raises the alarm meter by this many percent. */
export const ALARM_PER_LETTER = 20;

/** Each further word in a row without a miss multiplies points by 1 + this per word. */
export const COMBO_STEP = 0.25;

/** Bonus for spending every letter of a vault's bank before the clock or the alarm ends it. */
export const GETAWAY_BONUS = 100;

/** Rank titles for the game-over screen, by total score. */
export const RANKS = [
  { at: 1800, title: 'LEGEND OF THE VAULT' },
  { at: 1200, title: 'MASTER THIEF' },
  { at: 800, title: 'VAULT BREAKER' },
  { at: 400, title: 'SAFE CRACKER' },
  { at: 0, title: 'ROOKIE PICKPOCKET' },
];

export function rankTitle(score) {
  for (const rank of RANKS) if (score >= rank.at) return rank.title;
  return RANKS[RANKS.length - 1].title;
}

export const PALETTE = {
  backdrop: '#0d0f16',
  felt: '#141826',
  panel: '#1d2334',
  panelEdge: '#3a4560',
  gold: '#f2c94c',
  goldDim: '#a8873a',
  text: '#eef1f5',
  muted: '#9aa3b5',
  tile: '#232c42',
  tileUsed: '#171c2b',
  tileSelected: '#f2c94c',
  alarm: '#e5534b',
  alarmDim: '#7a2e2a',
  ok: '#58c98a',
  danger: '#ff6b5e',
  vault: '#4fc3f7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'word-vault.best';
