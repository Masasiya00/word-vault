// Keyboard and pointer input. One-shot presses (start or restart, pause, steal, erase)
// are queued as bit flags and taken once by the loop, so a press that lands between two
// frames is never lost and never counted twice; typed letters and clicks queue in order
// the same way.

import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_SUBMIT = 4;
export const ACTION_BACKSPACE = 8;
export const ACTION_CLEAR = 16;

const CONFIRM_KEYS = new Set(['Space']);
const SUBMIT_KEYS = new Set(['Enter', 'NumpadEnter']);
const ERASE_KEYS = new Set(['Backspace']);
const CLEAR_KEYS = new Set(['Escape']);

// NOTE: there is deliberately no letter key for pause. Every A-Z key types a letter,
// so Space pauses (and resumes) instead; P is just the letter P.

export function createInput(target) {
  let queuedActions = 0;
  const queuedLetters = [];
  const queuedClicks = [];

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' && event.shiftKey) return;
    if (SUBMIT_KEYS.has(event.code)) {
      if (!event.repeat) queuedActions |= ACTION_SUBMIT;
    } else if (ERASE_KEYS.has(event.code)) {
      if (!event.repeat) queuedActions |= ACTION_BACKSPACE;
    } else if (CLEAR_KEYS.has(event.code)) {
      if (!event.repeat) queuedActions |= ACTION_CLEAR;
    } else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) queuedActions |= ACTION_CONFIRM;
    } else if (event.code.startsWith('Key') && event.code.length === 4) {
      if (!event.repeat) queuedLetters.push(event.code.slice(3));
    } else {
      return;
    }
    event.preventDefault();
  });

  // A key released while the tab is hidden never sends keyup: nothing here is held, so
  // there is nothing to let go of on blur.
  //
  // A click only queues a position: the loop decides what it means (start the game on
  // the title screen, a tile or a button during play), so a tile click never pauses.
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    queuedClicks.push({
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    });
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = queuedActions;
      queuedActions = 0;
      return taken;
    },
    /** Typed letters since the last call, in order. */
    takeLetters() {
      return queuedLetters.splice(0, queuedLetters.length);
    },
    /** Canvas clicks since the last call, in 1280x720 logical coordinates. */
    takeClicks() {
      return queuedClicks.splice(0, queuedClicks.length);
    },
  };
}
