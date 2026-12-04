// Word Vault — ears and fingertips.
// Listens to the keyboard and the canvas, and hands the game loop three
// drained queues every frame: a bitmask of actions, the letters typed, and
// tile taps in logical field coordinates. It never decides what a key means
// for the game; it only reports that it happened.
//
// Actions travel as bits, so several keys pressed between two frames arrive
// together: confirm is 1, submit is 4, erase is 8 and clear is 16. The
// loop tests them with a bitwise AND, which is why the mask — not a list
// of words — is the contract here.

import { FIELD } from "./config.js";

// One bit per action, as the game loop expects them.
export const ACTION_CONFIRM = 1;
export const ACTION_SUBMIT = 4;
export const ACTION_BACKSPACE = 8;
export const ACTION_CLEAR = 16;

// Which physical keys raise each action.
const SUBMIT_KEYS = ["Enter"];
const CONFIRM_KEYS = [" "];
const ERASE_KEYS = ["Backspace", "Delete"];
const CLEAR_KEYS = ["Escape"];

export function createInput(target) {
  let queuedBits = 0;
  const queuedClicks = [];
  const queuedLetters = [];

  function onKeyDown(event) {
    if (event.repeat) return;
    const key = event.key;
    if (SUBMIT_KEYS.includes(key)) {
      queuedBits |= ACTION_SUBMIT;
      event.preventDefault();
    } else if (CONFIRM_KEYS.includes(key)) {
      queuedBits |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (ERASE_KEYS.includes(key)) {
      queuedBits |= ACTION_BACKSPACE;
      event.preventDefault();
    } else if (CLEAR_KEYS.includes(key)) {
      queuedBits |= ACTION_CLEAR;
      event.preventDefault();
    } else if (key.length === 1 && /[a-z]/i.test(key)) {
      queuedLetters.push(key.toUpperCase());
    }
  }

  function onPointerDown(event) {
    const rect = target.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    queuedClicks.push({
      x: ((event.clientX - rect.left) * FIELD.width) / rect.width,
      y: ((event.clientY - rect.top) * FIELD.height) / rect.height,
    });
  }

  window.addEventListener("keydown", onKeyDown);
  target.addEventListener("pointerdown", onPointerDown);

  function drain(queue) {
    const taken = queue.slice();
    queue.length = 0;
    return taken;
  }

  return {
    takeActions() {
      const bits = queuedBits;
      queuedBits = 0;
      return bits;
    },
    takeClicks() {
      return drain(queuedClicks);
    },
    takeLetters() {
      return drain(queuedLetters);
    },
  };
}
