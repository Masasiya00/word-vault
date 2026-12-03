// The vault words: one 8-11 letter word is the letter bank of each vault. Every word here
// is in game/data/words.txt (so the vault word itself can be stolen for a CLEAN GETAWAY)
// and was picked for how many smaller words its letters can build (33+ each).

export const VAULT_WORDS = ["CELEBRATION", "DANGEROUS", "SOMETHING", "UNDERSTAND", "HELICOPTER", "EDUCATION", "TELEVISION", "GENERATION", "PLAYGROUND", "REACTION", "TRADITIONAL", "INFORMATION", "HEADPHONES", "DEVELOPMENT", "IMPORTANT", "FRIENDSHIP", "RESTAURANT", "FIREPLACE", "HOSPITAL", "ADVENTURE", "UNIVERSITY", "MATERIAL", "YESTERDAY", "PASSENGER", "BASKETBALL", "TECHNOLOGY", "SEPARATE", "GOVERNMENT", "THOUSAND", "TELESCOPE", "STRATEGY", "HAPPINESS", "DIAMONDS", "COMPUTER", "SANDWICH", "TEMPERATURE", "STATEMENT", "QUESTION", "DIFFERENT", "SECURITY", "IMAGINATION", "KNOWLEDGE", "BEAUTIFUL", "CHOCOLATE", "ELEPHANT", "SOLUTION", "MOTORCYCLE", "TREATMENT"];

/** How many alarmed letters a vault hides (2 or 3, rolled per vault). */
export const ALARM_MIN = 2;
export const ALARM_MAX = 3;

/** Pick a vault word the game has not used yet; when all are used, the list restarts. */
export function pickVaultWord(random, used) {
  const fresh = VAULT_WORDS.filter((word) => !used.has(word));
  const pool = fresh.length > 0 ? fresh : VAULT_WORDS;
  if (fresh.length === 0) used.clear();
  const word = pool[Math.floor(random() * pool.length)];
  used.add(word);
  return word;
}

/** Pick distinct tile positions for the alarmed letters of a vault of `length` letters. */
export function pickAlarmTiles(random, length) {
  const count = ALARM_MIN + Math.floor(random() * (ALARM_MAX - ALARM_MIN + 1));
  const tiles = new Set();
  while (tiles.size < count) tiles.add(Math.floor(random() * length));
  return tiles;
}
