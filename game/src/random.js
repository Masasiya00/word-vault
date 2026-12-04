// Word Vault — the seeded dice for the whole heist.
// One tiny generator, written so a ?seed=N link always replays the same
// vaults, the same alarm letters and the same tile order.

// Mulberry32 in a fresh coat: a 32-bit state, a golden-ratio step, and a
// scramble that turns the state into a float in [0, 1).
export function createRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
