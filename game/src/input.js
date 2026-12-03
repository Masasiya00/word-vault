// Keyboard and pointer input. One-shot presses (start or restart, pause, steal, erase) are
// queued as bit flags and taken once by the loop, so a press between two frames is never lost
// and never counted twice; typed letters and clicks queue in order the same way.

import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_SUBMIT = 4;
export const ACTION_BACKSPACE = 8;
export const ACTION_CLEAR = 16;

const CONFIRM = new Set(['Space']);
const SUBMIT = new Set(['Enter', 'NumpadEnter']);
const BACKSPACE = new Set(['Backspace']);
const CLEAR = new Set(['Escape']);

// NOTE: there is deliberately no letter key for pause. Every A-Z key types a letter,
// so Space pauses (and resumes) instead; P is just the letter P.

export function createInput(target) {
  let actions = 0;
  const letters = [];
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' && event.shiftKey) return;
    if (SUBMIT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SUBMIT;
    } else if (BACKSPACE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BACKSPACE;
    } else if (CLEAR.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CLEAR;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (event.code.startsWith('Key') && event.code.length === 4) {
      if (!event.repeat) letters.push(event.code.slice(3));
    } else {
      return;
    }
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: nothing here is held, so
  // there is nothing to let go of on blur.
  // A click only queues a position: the loop decides what it means (start the game on
  // the title screen, a tile or a button during play), so a tile click never pauses.
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clicks.push({
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    });
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Typed letters since the last call, in order. */
    takeLetters() {
      return letters.splice(0, letters.length);
    },
    /** Canvas clicks since the last call, in 1280x720 logical coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
