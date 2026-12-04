// Word Vault — the safes themselves.
// Every vault word is the letter bank for one round: eight to eleven
// letters, all everyday English, each long enough to hide several smaller
// words inside it. Nothing here is a guess the player can type; these are
// the safes to crack, not the loot.

// 8 letters
export const VAULT_WORDS = [
  "BACKDOOR",
  "COMPUTER",
  "ELEPHANT",
  "FIREWORK",
  "GOLDFISH",
  "HOSPITAL",
  "KEYBOARD",
  "MIDNIGHT",
  "MOUNTAIN",
  "PASSWORD",
  "SANDWICH",
  "TROMBONE",
  // 9 letters
  "ADVENTURE",
  "BUTTERFLY",
  "CHOCOLATE",
  "DISCOVERY",
  "GENTLEMAN",
  "HAMBURGER",
  "LIGHTHOUSE",
  "NEWSPAPER",
  "PINEAPPLE",
  "TELEPHONE",
  "SOMETHING",
  "WATERFALL",
  // 10 letters
  "BASKETBALL",
  "BLACKBERRY",
  "BLACKSMITH",
  "CHEESECAKE",
  "DRAGONFLY",
  "FRIENDSHIP",
  "GIRLFRIEND",
  "MOTORCYCLE",
  "PLAYGROUND",
  "TABLESPOON",
  "WATERMELON",
  "WONDERLAND",
  // 11 letters
  "CELEBRATION",
  "CHALLENGING",
  "COMFORTABLE",
  "COUNTRYSIDE",
  "DANGEROUSLY",
  "GRANDMOTHER",
  "HAIRDRESSER",
  "MARKETPLACE",
  "RESPONSIBLE",
  "BITTERSWEET",
  "FINGERPRINT",
  "HANDWRITING",
];

// Deal the next safe: a word this run has not cracked yet. When every word
// has been used the deck reshuffles itself and deals from the full list.
export function pickVaultWord(random, used) {
  const fresh = VAULT_WORDS.filter((word) => !hasWord(used, word));
  const pool = fresh.length > 0 ? fresh : VAULT_WORDS;
  return pool[Math.floor(random() * pool.length)];
}

function hasWord(used, word) {
  if (!used) return false;
  if (typeof used.has === "function") return used.has(word);
  return used.includes(word);
}

// Rig the alarm: two or three positions in the word, all different, so the
// player can see exactly which tiles are wired before touching them.
export function pickAlarmTiles(random, length) {
  const positions = [];
  for (let i = 0; i < length; i++) positions.push(i);
  const wired = 2 + (random() < 0.5 ? 1 : 0);
  const chosen = [];
  for (let n = 0; n < wired; n++) {
    const swap = n + Math.floor(random() * (positions.length - n));
    const held = positions[n];
    positions[n] = positions[swap];
    positions[swap] = held;
    chosen.push(positions[n]);
  }
  chosen.sort((a, b) => a - b);
  return new Set(chosen);
}
