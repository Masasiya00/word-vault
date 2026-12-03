// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (search the dictionary for
// the longest word the unspent letters can still build), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { EVENT_VAULT_END, EVENT_WORD, VAULT_END_TIME } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * Steal words until `stop` says enough, or no word is left. `pick` chooses each word
 * from the dictionary search; the vault ends early when the alarm or the letters run out.
 */
function autopilotVault(world, pick) {
  let guard = 0;
  while (guard < 40) {
    guard += 1;
    if (world.state.vaultOver) return;
    const word = pick(world);
    if (word === null) return;
    const events = world.playWord(word);
    if (events & EVENT_VAULT_END) return;
    if (!(events & EVENT_WORD)) return;
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Mid-vault one: a careful thief steals up to four words — an alarmed letter while
    // the alarm can take it — and leaves the clock half-run, so the frame reads as a
    // round in progress. The vault word itself is held back, and so is any word that
    // would spend the bank's last letters, so the bank is never emptied in this scene.
    const keep = new Set([world.state.vaultWord]);
    const unspent = () => world.state.tiles.filter((tile) => !tile.used).length;
    let stolen = 0;
    while (stolen < 4 && !world.state.vaultOver) {
      const skip = new Set(keep);
      let word = null;
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const candidate = world.findWordBest({ maxAlarm: world.state.alarm < 40 ? 1 : 0, exclude: skip });
        if (candidate === null) break;
        if (candidate.length <= unspent() - 2) {
          word = candidate;
          break;
        }
        skip.add(candidate);
      }
      if (word === null) break;
      world.playWord(word);
      stolen += 1;
    }
    // Leave the next word half-built, so the frame reads as a round in progress.
    // (No alarm limit here: it is only a preview, nothing is stolen yet.)
    if (!world.state.vaultOver) {
      const next = world.findWord({ exclude: keep });
      if (next !== null) world.stageWord(next, 2);
    }
    world.state.timeLeft = 47;
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // End: play every vault with a careful thief — the pick that keeps the most words
  // open, an alarmed letter only while the alarm can take it — and seal a vault when
  // its words run out.
  for (let vault = 0; vault < 3; vault += 1) {
    autopilotVault(world, (w) => w.findWordBest({ maxAlarm: world.state.alarm < 40 ? 1 : 0 }));
    if (!world.state.vaultOver) world.endVault(VAULT_END_TIME);
    if (vault < 2) world.advanceVault();
    else world.state.gameOver = true;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
