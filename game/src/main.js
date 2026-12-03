// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over. The
// dictionary loads first, from game/data/words.txt over the same origin, so no shot or
// game ever starts without it.
//
// ?seed=N fixes the vaults and the alarmed letters. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_INVALID, EVENT_VAULT_END, EVENT_WORD } from './world.js';
import {
  ACTION_BACKSPACE,
  ACTION_CLEAR,
  ACTION_CONFIRM,
  ACTION_SUBMIT,
  createInput,
} from './input.js';
import {
  buttonAt,
  createRenderer,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  tileAt,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Seconds the vault-end banner stays up before the next vault opens. */
const VAULT_END_PAUSE = 1.8;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
// A handle for live playtests (and nothing else): the page's own state, readable from the console.
window.__wordVault = world;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

async function loadDictionary() {
  const response = await fetch('data/words.txt');
  if (!response.ok) throw new Error(`dictionary fetch failed: ${response.status}`);
  const text = await response.text();
  const words = text
    .split('\n')
    .map((line) => line.trim().toLowerCase())
    .filter((word) => word !== '');
  world.setDictionary(words);
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let vaultEndTimer = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each steal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    vaultEndTimer = 0;
    input.takeClicks();
    screen = SCREEN_PLAY;
    announce(`Playing. Vault 1 of 3. ${world.state.vaultWord.length} letters in the vault.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function stealByKeyboard() {
    const events = world.submitWord();
    if (events & EVENT_VAULT_END) vaultEndTimer = VAULT_END_PAUSE;
    if (events & EVENT_WORD) {
      const lastWord = world.state.found[world.state.found.length - 1];
      announce(`${lastWord.word} stolen for ${lastWord.points} points.`);
    } else if (events & EVENT_INVALID) {
      announce(world.state.message);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const confirm = actions & (ACTION_CONFIRM | ACTION_SUBMIT);
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (confirm || input.takeClicks().length > 0) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (confirm || input.takeClicks().length > 0) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // SCREEN_PLAY. Space pauses; a click is a tile or a button, never a pause.
    if (actions & ACTION_CONFIRM) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (!world.state.vaultOver) {
      for (const letter of input.takeLetters()) world.typeLetter(letter);
      if (actions & ACTION_SUBMIT) stealByKeyboard();
      if (actions & ACTION_BACKSPACE) world.backspace();
      if (actions & ACTION_CLEAR) world.clearInput();
    } else {
      input.takeLetters();
    }
    for (const click of input.takeClicks()) {
      if (world.state.vaultOver) continue;
      const tile = tileAt(world.state, click.x, click.y);
      if (tile !== -1) {
        world.toggleTile(tile);
        continue;
      }
      const button = buttonAt(click.x, click.y);
      if (button === 'steal') {
        const events = world.submitWord();
        if (events & EVENT_VAULT_END) vaultEndTimer = VAULT_END_PAUSE;
        if (events & EVENT_WORD) announce('Word stolen.');
        else if (events & EVENT_INVALID) announce(world.state.message);
      } else if (button === 'clear') {
        world.clearInput();
      }
    }
  }

  function step() {
    const events = world.step(STEP);
    if (events & EVENT_VAULT_END) vaultEndTimer = VAULT_END_PAUSE;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += dt;
    handleActions();
    if (screen === SCREEN_PLAY) {
      if (world.state.vaultOver) {
        vaultEndTimer -= dt;
        if (vaultEndTimer <= 0) {
          if (world.advanceVault()) endGame();
          else announce(`Vault ${world.state.vaultIndex + 1} of 3.`);
        }
      } else {
        while (accumulator >= STEP && screen === SCREEN_PLAY && !world.state.vaultOver) {
          step();
          accumulator -= STEP;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Word Vault. Press Space or click to start.');
  requestAnimationFrame(frame);
}

loadDictionary()
  .then(() => {
    if (shot) runShot(shot);
    else runGame();
  })
  .catch((error) => {
    status.textContent = `Word Vault could not load its dictionary: ${error.message}`;
    console.error(error);
  });
