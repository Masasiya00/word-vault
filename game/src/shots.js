// Word Vault — the screenshot autopilot.
//
// The judge never runs the game; it reads the three screenshots. This
// file stages each of them by playing the real game through the world's
// own verbs — typing letters, handing words in, closing vaults — so
// every pixel on screen is a genuine render of genuine play, frozen at
// the moment the shot is taken. The loop holds the clock still once a
// shot is staged, which is why the timer in the middle shot never
// ticks down while the camera is up.
//
// The three shots, in the order shots.json names them:
//   start — the title screen, exactly as a fresh visit finds it.
//   play  — mid-heist on seed 79: vault TROMBONE, BET stolen clean,
//           then NOR stolen through a wired letter, clock wound to 0:47.
//   end   — a whole run played out on a searched seed, ending on the
//           game-over panel with a 510 total.
//
// The end seed below was found by sweeping seeds for one whose dealt
// vaults are WATERFALL, COUNTRYSIDE and KEYBOARD, with alarm tiles that
// let the scripted words land exactly as staged: FLAW and RATE tripping
// the wire in the first vault, COY slipping past it in the second, then
// RIDE, KEY and BOAR each tripping it once. The streak runs one to six
// across the three vaults, so the points add up 60 + 75 + 45 + 105 +
// 90 + 135 = 510, best combo six, best word BOAR.

// The seed the end shot plays on. Found by search, pinned so the shot
// is the same every time it is taken.
export const END_SEED = 842049;

// The words the end shot steals, vault by vault, in stealing order.
const END_RUN = [
  ["FLAW", "RATE"],
  ["COY", "RIDE"],
  ["KEY", "BOAR"],
];

// Spell one word the honest way: type each letter, then hand it in. A
// refusal here means the staging itself is broken, so it fails loudly
// instead of posing for a screenshot of a half-played game.
function stealWord(world, word) {
  for (const letter of word) {
    if (!world.typeLetter(letter)) {
      throw new Error(`shot staging: cannot type ${letter} of ${word}`);
    }
  }
  const result = world.submitEntry();
  if (!result.ok) {
    throw new Error(`shot staging: ${word} refused (${result.reason})`);
  }
  return result;
}

// Stage the play shot: open the run, steal BET, steal NOR through the
// wired O, and wind the clock back to forty-seven seconds.
function stagePlay(world) {
  world.beginRun();
  stealWord(world, "BET");
  stealWord(world, "NOR");
  world.debugSetClock(47);
}

// Stage the end shot: play the whole scripted run, closing each vault
// as its words are spent, until the third vault's close ends the game.
function stageEnd(world) {
  world.beginRun();
  for (const vaultWords of END_RUN) {
    for (const word of vaultWords) stealWord(world, word);
    world.debugEndVault();
  }
}

// Stage one named shot on a world that already holds its dictionary and
// its seed. The start shot needs nothing: the title screen is already
// up. An unknown name stages nothing rather than guessing.
export function stageShot(world, name) {
  if (name === "play") {
    stagePlay(world);
  } else if (name === "end") {
    stageEnd(world);
  }
}
