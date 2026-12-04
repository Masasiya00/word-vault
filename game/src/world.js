// Word Vault — the heist itself.
//
// This file owns every rule of the game and nothing else: it never touches
// the canvas, the keyboard, or the network. It keeps the run state (which
// screen the player is on, which vault is open, what has been stolen, how
// loud the alarm is) and answers the questions the loop and the painter
// ask it: what happens when a letter is typed, when a word is handed in,
// when the clock runs out.
//
// A run is three vaults. Each vault hides one word; its letters are the
// loot. The player builds words from the letters that are still on the
// table. A handed-in word spends its letters, pays points, and may trip
// the alarm. The vault ends when the clock dies, when the alarm maxes
// out, or when the whole letter bank is empty. The run ends after the
// third vault, and the best total is remembered in local storage.

import {
  ALARM_PER_LETTER,
  BEST_KEY,
  BONUS_HUGE,
  BONUS_HUGE_AT,
  BONUS_LONG,
  BONUS_LONG_AT,
  COMBO_STEP,
  ALARM_POINTS_MULT,
  GETAWAY_BONUS,
  MIN_WORD,
  POINTS_PER_LETTER,
  VAULTS_PER_GAME,
  VAULT_TIME,
} from "./config.js";
import { pickAlarmTiles, pickVaultWord } from "./vaults.js";

// How long a rejected word makes the entry tremble, in seconds.
const SHAKE_SECONDS = 0.35;

// How long a points popup hangs in the air before it fades away.
const POPUP_SECONDS = 1.4;

// The four ways a vault can close. Time and alarm close it empty-handed;
// an empty bank closes it with the getaway bonus.
const END_TIME = "time";
const END_ALARM = "busted";
const END_EMPTY = "getaway";

// Count how many of each letter a word holds, so the bank can be checked
// letter by letter instead of by eye.
function tallyLetters(word) {
  const counts = new Map();
  for (const letter of word) {
    counts.set(letter, (counts.get(letter) ?? 0) + 1);
  }
  return counts;
}

// Read the best total the browser remembers, or zero when nothing was
// ever saved or the storage is out of reach.
function readBest() {
  try {
    const saved = window.localStorage.getItem(BEST_KEY);
    const parsed = saved === null ? 0 : Number.parseInt(saved, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

// Put a new best total away for the next visit. A failure here is never
// worth breaking the game over.
function writeBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // The run still counts; only the souvenir is lost.
  }
}

export function createWorld(dictionary, random) {
  // The words the house has already dealt this run, so no vault repeats.
  let dealtVaults = new Set();

  // Everything the painter and the loop read lives on this one object.
  const world = {
    screen: "title",
    vaultIndex: 0,
    vaultWord: "",
    alarmTiles: new Set(),
    spentTiles: new Set(),
    entry: [],
    timeLeft: VAULT_TIME,
    alarm: 0,
    score: 0,
    vaultScore: 0,
    streak: 0,
    bestStreak: 0,
    stolenByVault: [[], [], []],
    feedback: "",
    feedbackKind: "info",
    shakeLeft: 0,
    popup: null,
    best: readBest(),
  };

  // Deal one vault from the word pool and wire its alarm tiles. The set
  // passed in is the run's own record of dealt words; a fresh set means
  // the deal does not count against the run that follows.
  function openVault(dealt) {
    const word = pickVaultWord(random, dealt);
    dealt.add(word);
    world.vaultWord = word;
    world.alarmTiles = pickAlarmTiles(random, word.length);
    world.spentTiles = new Set();
    world.entry = [];
    world.timeLeft = VAULT_TIME;
    world.alarm = 0;
  }

  // The house dresses one vault the moment the world exists, so the table
  // is never bare. Starting a run deals a fresh set of vaults on top of
  // it; the opening deal is simply the vault nobody plays.
  openVault(new Set());

  // Letters still on the table, counted, for typing and tapping to test
  // against. A letter whose tiles are all spent or all spoken for by the
  // entry is gone.
  function bankCounts() {
    const counts = tallyLetters(world.vaultWord);
    for (const index of world.spentTiles) {
      const letter = world.vaultWord[index];
      counts.set(letter, counts.get(letter) - 1);
    }
    return counts;
  }

  // How many copies of one letter the player may still add to the entry:
  // the copies left on the table minus the copies already in the entry.
  function copiesOpen(letter) {
    const onTable = bankCounts().get(letter) ?? 0;
    let inEntry = 0;
    for (const typed of world.entry) {
      if (typed === letter) inEntry += 1;
    }
    return onTable - inEntry;
  }

  // Say something to the player under the tiles. Kind picks the colour:
  // good news green, bad news red, plain news muted.
  function announce(message, kind) {
    world.feedback = message;
    world.feedbackKind = kind;
  }

  // The tiles the entry is pointing at, matched greedily from the
  // right: the last free tile for each typed letter, in typed order.
  // When a letter sits on the table twice, the entry takes the later
  // copy first, so a wired tile survives a word that could have been
  // spelled without it. The painter lights exactly these up, and a
  // handed-in word spends exactly these.
  function entryTiles() {
    const claimed = new Set(world.spentTiles);
    const picked = [];
    for (const letter of world.entry) {
      for (let index = world.vaultWord.length - 1; index >= 0; index -= 1) {
        if (!claimed.has(index) && world.vaultWord[index] === letter) {
          claimed.add(index);
          picked.push(index);
          break;
        }
      }
    }
    return picked;
  }

  // The letters the alarm is wired to: the letters sitting on wired
  // tiles. A word trips the alarm when it spends any of these letters,
  // whichever copy of the letter it took.

  // Words stolen from the vault currently open, newest last.
  function wordsHere() {
    return world.stolenByVault[world.vaultIndex];
  }

  // The best-paying word of the open vault, or null when it is still
  // untouched.
  function bestHere() {
    let best = null;
    for (const stolen of wordsHere()) {
      if (best === null || stolen.points > best.points) best = stolen;
    }
    return best;
  }

  // Every word stolen in the whole run, vault by vault.
  function wordsTotal() {
    let count = 0;
    for (const shelf of world.stolenByVault) count += shelf.length;
    return count;
  }

  // The single best-paying word of the run, or null when nothing was
  // stolen yet.
  function bestOverall() {
    let best = null;
    for (const shelf of world.stolenByVault) {
      for (const stolen of shelf) {
        if (best === null || stolen.points > best.points) best = stolen;
      }
    }
    return best;
  }

  // Close the open vault and either open the next one or end the run.
  // A busted vault pays no getaway bonus even when its bank is empty;
  // the alarm got there first.
  function closeVault(ending) {
    if (ending === END_EMPTY) {
      world.score += GETAWAY_BONUS;
      world.vaultScore += GETAWAY_BONUS;
      announce(`CLEAN GETAWAY! +${GETAWAY_BONUS}`, "good");
    } else if (ending === END_ALARM) {
      announce("BUSTED! The alarm hit 100%.", "bad");
    } else {
      announce("Time's up — the vault locks.", "bad");
    }
    if (world.vaultIndex + 1 < VAULTS_PER_GAME) {
      world.vaultIndex += 1;
      world.vaultScore = 0;
      openVault(dealtVaults);
      return;
    }
    world.screen = "over";
    if (world.score > world.best) {
      world.best = world.score;
      writeBest(world.best);
    }
  }

  // The value of one stolen word before the alarm multiplier: ten per
  // letter, with a little extra for long words and a lot for very long
  // ones.
  function baseValue(word) {
    let value = word.length * POINTS_PER_LETTER;
    if (word.length >= BONUS_HUGE_AT) value += BONUS_HUGE;
    else if (word.length >= BONUS_LONG_AT) value += BONUS_LONG;
    return value;
  }

  // The run's own verbs, hung on the state object itself so the loop,
  // the painter and the autopilot all read the same live numbers.
  world.beginRun = function beginRun() {
    dealtVaults = new Set();
    world.vaultIndex = 0;
    world.score = 0;
    world.vaultScore = 0;
    world.streak = 0;
    world.bestStreak = 0;
    world.stolenByVault = [[], [], []];
    world.popup = null;
    world.shakeLeft = 0;
    world.feedback = "";
    world.feedbackKind = "info";
    openVault(dealtVaults);
    world.screen = "play";
  };

  // The one-button answer to every screen: start from the title, play
  // again from the game-over panel, pause a live vault, resume a paused
  // one.
  world.confirm = function confirm() {
    if (world.screen === "title" || world.screen === "over") {
      world.beginRun();
    } else if (world.screen === "paused") {
      world.screen = "play";
    } else if (world.screen === "play") {
      world.screen = "paused";
    }
  };

  // Add one typed letter to the entry, when a copy of it is still free.
  // A letter with no free copy is refused out loud, and the entry is
  // left exactly as it was.
  world.typeLetter = function typeLetter(raw) {
    if (world.screen !== "play") return false;
    const letter = String(raw).toUpperCase();
    if (copiesOpen(letter) <= 0) {
      announce("Letters not in the vault.", "bad");
      return false;
    }
    world.entry.push(letter);
    return true;
  };

  // Tap a tile to spell with it. A spent tile is dead wood; a live one
  // behaves exactly like typing its letter.
  world.tapTile = function tapTile(index) {
    if (world.screen !== "play") return false;
    if (world.spentTiles.has(index)) return false;
    return world.typeLetter(world.vaultWord[index]);
  };

  // Drop the last letter of the entry.
  world.eraseLetter = function eraseLetter() {
    if (world.screen !== "play") return;
    world.entry.pop();
  };

  // Throw the whole entry away.
  world.clearEntry = function clearEntry() {
    if (world.screen !== "play") return;
    world.entry = [];
  };

  // Hand the entry in. A short word, a word the dictionary never heard
  // of, a word already stolen, or a word the bank cannot spell are all
  // refused — and the entry stays on the table so the player can fix
  // it. A good word spends its letters, pays, and may trip the alarm.
  world.submitEntry = function submitEntry() {
    if (world.screen !== "play") return { ok: false, reason: "idle" };
    const word = world.entry.join("");
    if (word.length < MIN_WORD) {
      world.streak = 0;
      world.shakeLeft = SHAKE_SECONDS;
      announce("Too short — steal at least 3 letters.", "bad");
      return { ok: false, reason: "short" };
    }
    if (!dictionary.has(word)) {
      world.streak = 0;
      world.shakeLeft = SHAKE_SECONDS;
      announce("Not in the word list.", "bad");
      return { ok: false, reason: "unknown" };
    }
    for (const shelf of world.stolenByVault) {
      if (shelf.some((stolen) => stolen.word === word)) {
        world.streak = 0;
        world.shakeLeft = SHAKE_SECONDS;
        announce("Already stolen.", "bad");
        return { ok: false, reason: "repeat" };
      }
    }
    const wanted = tallyLetters(word);
    const onTable = bankCounts();
    for (const [letter, count] of wanted) {
      if ((onTable.get(letter) ?? 0) < count) {
        world.streak = 0;
        world.shakeLeft = SHAKE_SECONDS;
        announce("Letters not in the vault.", "bad");
        return { ok: false, reason: "unspellable" };
      }
    }

    // Spend the letters, last free tile for each, in typed order.
    const spent = entryTiles();
    const wiredLetters = new Set();
    for (const index of world.alarmTiles) wiredLetters.add(world.vaultWord[index]);
    const tripped = [...word].some((letter) => wiredLetters.has(letter));
    for (const index of spent) {
      world.spentTiles.add(index);
    }

    // The payout: the word's base value, lifted by the streak and by
    // the alarm when the word touched a wired letter.
    let points = baseValue(word);
    points *= 1 + COMBO_STEP * world.streak;
    if (tripped) points *= ALARM_POINTS_MULT;
    points = Math.floor(points);

    world.streak += 1;
    if (world.streak > world.bestStreak) world.bestStreak = world.streak;
    world.score += points;
    world.vaultScore += points;
    wordsHere().push({ word, points, alarmed: tripped });
    world.popup = { text: `+${points}`, alarmed: tripped, age: 0 };
    announce(
      tripped
        ? `${word} — STOLEN! +${points} (alarm letter!)`
        : `${word} — STOLEN! +${points}`,
      "good",
    );
    world.entry = [];

    // One wired letter in the word lifts the meter one notch. A full
    // meter busts the vault on the spot, getaway or not.
    if (tripped) {
      world.alarm = Math.min(100, world.alarm + ALARM_PER_LETTER);
      if (world.alarm >= 100) {
        closeVault(END_ALARM);
        return { ok: true, word, points, alarmed: true, busted: true };
      }
    }
    // An empty bank is the clean getaway.
    if (world.spentTiles.size >= world.vaultWord.length) {
      closeVault(END_EMPTY);
      return { ok: true, word, points, alarmed: tripped, getaway: true };
    }
    return { ok: true, word, points, alarmed: tripped };
  };

  // Let the clock and the little animations run. Only a live vault
  // ages; everything else stands still.
  world.update = function update(dt) {
    if (world.popup !== null) {
      world.popup.age += dt;
      if (world.popup.age >= POPUP_SECONDS) world.popup = null;
    }
    if (world.shakeLeft > 0) {
      world.shakeLeft = Math.max(0, world.shakeLeft - dt);
    }
    if (world.screen !== "play") return;
    world.timeLeft -= dt;
    if (world.timeLeft <= 0) {
      world.timeLeft = 0;
      closeVault(END_TIME);
    }
  };

  // The painter's view of the run: which tiles the entry lights up,
  // what this vault has yielded, and the run's headline numbers.
  world.entryTiles = entryTiles;
  world.wordsHere = wordsHere;
  world.bestHere = bestHere;
  world.wordsTotal = wordsTotal;
  world.bestOverall = bestOverall;

  // Staging hooks for the screenshot autopilot. The clock can be wound
  // to any second, and a vault can be closed as if its time ran out —
  // the scoring and the screens stay exactly the ones a player sees.
  world.debugSetClock = function debugSetClock(seconds) {
    world.timeLeft = seconds;
  };
  world.debugEndVault = function debugEndVault() {
    if (world.screen === "play") closeVault(END_TIME);
  };

  return world;
}
