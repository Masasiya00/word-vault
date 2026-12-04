// Word Vault — the vaults themselves.
// Forty-eight words a safecracker might find behind a vault door, grouped
// by length: a dozen eight-letter words, a dozen nine-letter ones, a dozen
// ten-letter ones and a dozen eleven-letter ones. Every word is uppercase,
// because the dictionary the game checks against is uppercase too — a
// lowercase vault word could never be stolen, so the case is load-bearing.
// The pool is the only data here; the two helpers below are the only logic.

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

// Deal the next vault word: any pool word the game has not used yet. The
// caller tracks what is used — as a Set when it keeps one, as an array
// when it keeps a list — so both shapes are honoured here. Should the
// caller ever exhaust the pool, the whole pool becomes fair game again
// rather than the deal coming back empty.
export function pickVaultWord(random, used) {
  const alreadyUsed = (word) => {
    if (used instanceof Set) return used.has(word);
    if (Array.isArray(used)) return used.includes(word);
    return false;
  };
  const fresh = VAULT_WORDS.filter((word) => !alreadyUsed(word));
  const shelf = fresh.length > 0 ? fresh : VAULT_WORDS;
  return shelf[Math.floor(random() * shelf.length)];
}

// Rig a vault word with its alarm tiles: two or three distinct positions,
// returned as a Set so the world can test membership with .has(). A word
// shorter than the rig is simply wired at every position it has.
export function pickAlarmTiles(random, length) {
  const wanted = Math.min(length, random() < 0.5 ? 2 : 3);
  const wired = new Set();
  while (wired.size < wanted) {
    wired.add(Math.floor(random() * length));
  }
  return wired;
}
