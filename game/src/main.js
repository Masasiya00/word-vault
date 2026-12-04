// Word Vault — the front door.
//
// This is the only file the page loads. It reads the address bar for a
// seed and a shot, fetches the dictionary, builds the world, the ears
// and the painter, and then runs the loop: sixty fixed steps a second,
// each one draining the input queues, letting the world age, and asking
// the painter for a fresh frame.
//
// The keyboard speaks in bits (see input.js): Space is confirm, Enter
// is submit, Backspace erases, Escape clears. On the title and
// game-over screens, confirm starts a run; on a live vault, Enter hands
// a word in and Space pauses; on the pause screen, confirm resumes.
//
// A shot in the address bar (?shot=start, play or end) stages that
// screenshot through shots.js and then holds the world still, so the
// frozen frame is exactly the staged one. The page raises
// window.__shotReady once the staged frame has been painted.

import { FIELD, STEP } from "./config.js";
import { createRandom } from "./random.js";
import { createWorld } from "./world.js";
import {
  ACTION_BACKSPACE,
  ACTION_CLEAR,
  ACTION_CONFIRM,
  ACTION_SUBMIT,
  createInput,
} from "./input.js";
import { buttonAt, drawGame, tileAt } from "./render.js";
import { END_SEED, stageShot } from "./shots.js";

// The dictionary lives beside the game, one word per line, and arrives
// as a same-origin fetch so the page never reaches for the network.
const WORDS_URL = "data/words.txt";

// The biggest real-time jump one frame may claim, so a backgrounded tab
// never fast-forwards the vault clock on its return.
const MAX_FRAME_SECONDS = 0.25;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusLine = document.getElementById("status");
const params = new URLSearchParams(window.location.search);
const shotName = params.get("shot");
const seedText = params.get("seed");

// A shot's seed is fixed so its frame never changes: the end shot plays
// on its searched seed, the play shot on the seed its address names. A
// plain visit rolls a fresh seed from the clock.
function pickSeed() {
  if (shotName === "end") return END_SEED;
  if (seedText !== null) return (Number(seedText) >>> 0) || 1;
  return (Date.now() % 2147483647) || 1;
}

async function loadDictionary() {
  try {
    const response = await fetch(WORDS_URL);
    if (!response.ok) throw new Error(`dictionary request ${response.status}`);
    const text = await response.text();
    const words = new Set();
    for (const line of text.split("\n")) {
      const word = line.trim().toUpperCase();
      if (word.length > 0) words.add(word);
    }
    return words;
  } catch (error) {
    console.warn("Word Vault: dictionary failed to load:", error);
    return new Set();
  }
}

// One sentence for the screen-reader line, rebuilt whenever the run's
// situation changes.
function describe(world) {
  if (world.screen === "title") {
    return `Word Vault. Press Space or click to start. Best score ${world.best}.`;
  }
  if (world.screen === "paused") {
    return "Paused. Press Space to resume.";
  }
  if (world.screen === "over") {
    const bestWord = world.bestOverall();
    const headline =
      bestWord === null ? "No words stolen." : `Best word ${bestWord.word} for ${bestWord.points} points.`;
    return `Game over. Total ${world.score}. ${headline} Press Space to play again.`;
  }
  const spoken = world.feedback === "" ? "Steal a word of 3 or more letters." : world.feedback;
  return `Vault ${world.vaultIndex + 1} of 3. Score ${world.score}. ${spoken}`;
}

function run() {
  loadDictionary().then((dictionary) => {
    const random = createRandom(pickSeed());
    const world = createWorld(dictionary, random);
    const input = createInput(canvas);

    // A staged shot plays its script before the first frame, through
    // the world's own verbs, and then never ages again.
    const frozen = shotName !== null;
    if (frozen) stageShot(world, shotName);

    let lastStatus = "";
    let lastTime = performance.now();
    let leftover = 0;
    let painted = false;

    // One fixed step: drain everything the player did since the last
    // step, route it at the screen the run is on, then let the world
    // age by exactly one sixtieth of a second.
    function step() {
      const actions = input.takeActions();
      const confirm = actions & (ACTION_SUBMIT | ACTION_CONFIRM);
      const letters = input.takeLetters();
      const clicks = input.takeClicks();

      // Taps go first: a click that starts the run must land before a
      // Space pressed in the same breath, or the Space would start the
      // run and the click would fall on a tile of the fresh vault.
      for (const click of clicks) {
        if (world.screen === "title" || world.screen === "over") {
          world.confirm();
        } else if (world.screen === "paused") {
          world.confirm();
        } else if (world.screen === "play") {
          const button = buttonAt(click);
          if (button === "steal") {
            world.submitEntry();
          } else if (button === "clear") {
            world.clearEntry();
          } else {
            const tile = tileAt(click, world.vaultWord.length);
            if (tile >= 0) world.tapTile(tile);
          }
        }
      }

      // Erase and clear go next: a Backspace or Escape pressed just
      // before a word was typed belongs to the entry that was there,
      // not to the word that follows it.
      if (world.screen === "play") {
        if ((actions & ACTION_BACKSPACE) !== 0) world.eraseLetter();
        if ((actions & ACTION_CLEAR) !== 0) world.clearEntry();
      }

      // Then the typed letters: a word typed and handed in between two
      // frames must be spelled before the hand-in is judged, or a fast
      // "BET" + Enter would be sentenced as an empty entry.
      for (const letter of letters) {
        if (world.screen === "play") world.typeLetter(letter);
      }

      if (world.screen === "title" || world.screen === "over") {
        if (confirm !== 0) world.confirm();
      } else if (world.screen === "paused") {
        if (confirm !== 0) world.confirm();
      } else if (world.screen === "play") {
        if ((actions & ACTION_SUBMIT) !== 0) world.submitEntry();
        if ((actions & ACTION_CONFIRM) !== 0) world.confirm();
      }

      if (!frozen) world.update(STEP);
    }

    function frame(now) {
      const elapsed = Math.min(MAX_FRAME_SECONDS, (now - lastTime) / 1000);
      lastTime = now;
      leftover += elapsed;
      while (leftover >= STEP) {
        step();
        leftover -= STEP;
      }

      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      drawGame(ctx, world);
      const spoken = describe(world);
      if (spoken !== lastStatus) {
        lastStatus = spoken;
        statusLine.textContent = spoken;
      }
      if (frozen && !painted) {
        painted = true;
        window.__shotReady = true;
      }
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  });
}

run();
