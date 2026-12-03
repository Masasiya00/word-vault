// The vaults a game can open. Each entry is an everyday word, eight to eleven
// letters long, whose letters can build at least twenty words from the game's
// dictionary — so every vault has enough loot to steal, whichever three the game
// deals. A game opens three different vaults, one after another, and never deals
// the same word twice in one game.

const VAULT_WORDS = [
  'ADVENTURE',
  'BASKETBALL',
  'BEAUTIFUL',
  'CELEBRATION',
  'CHOCOLATE',
  'COMPUTER',
  'DANGEROUS',
  'DEVELOPMENT',
  'DIAMONDS',
  'DIFFERENT',
  'EDUCATION',
  'ELEPHANT',
  'FIREPLACE',
  'FRIENDSHIP',
  'GENERATION',
  'GOVERNMENT',
  'HEADPHONES',
  'HELICOPTER',
  'IMAGINATION',
  'IMPORTANT',
  'INFORMATION',
  'KNOWLEDGE',
  'MATERIAL',
  'PASSENGER',
  'PATIENCE',
  'PLAYGROUND',
  'QUESTION',
  'REACTION',
  'RESTAURANT',
  'SANDWICH',
  'SECURITY',
  'SEPARATE',
  'SOMETHING',
  'STATEMENT',
  'STRAIGHT',
  'STRATEGY',
  'TECHNOLOGY',
  'TELESCOPE',
  'TEMPERATURE',
  'TELEVISION',
  'THOUSAND',
  'TRADITIONAL',
  'TREATMENT',
  'ULTIMATE',
  'UNDERSTAND',
  'UNIVERSAL',
  'UNIVERSITY',
  'YESTERDAY',
];

/**
 * Deal one vault word the game has not opened yet. `random` is the game's seeded
 * roll (a function returning a number from 0 up to but not including 1) and `used`
 * is the set of words already dealt this game; the dealt word is recorded in it,
 * so the next deal cannot repeat it. When every word has been dealt (a game only
 * ever deals three), the pool starts over.
 */
export function pickVaultWord(random, used) {
  const fresh = VAULT_WORDS.filter((word) => !used.has(word));
  const pool = fresh.length > 0 ? fresh : VAULT_WORDS;
  const word = pool[Math.floor(random() * pool.length)];
  used.add(word);
  return word;
}

/**
 * Choose which tiles of a vault word are alarmed: two or three positions, picked
 * at random. An alarmed letter pays half as many points again when stolen, but
 * pushes the alarm meter up — the gamble at the heart of every vault.
 */
export function pickAlarmTiles(random, length) {
  const positions = [];
  for (let index = 0; index < length; index += 1) positions.push(index);
  // A shuffle of the positions, so the alarmed ones land anywhere in the word.
  for (let index = positions.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const held = positions[index];
    positions[index] = positions[swap];
    positions[swap] = held;
  }
  const alarmed = 2 + (random() < 0.5 ? 1 : 0);
  return new Set(positions.slice(0, alarmed));
}
