// The game's rules and state, with no drawing and no browser in it: the vaults and their
// letter banks, the word the player is building, the dictionary check, the alarm meter, the
// clock, the combo and the score. step() advances one fixed step and returns what happened as
// bit flags, so the caller can react without the world knowing about screens or sound.

import {
  ALARM_PER_LETTER,
  ALARM_POINTS_MULT,
  BONUS_HUGE,
  BONUS_HUGE_AT,
  BONUS_LONG,
  BONUS_LONG_AT,
  COMBO_STEP,
  GETAWAY_BONUS,
  MIN_WORD,
  POINTS_PER_LETTER,
  VAULTS_PER_GAME,
  VAULT_TIME,
} from './config.js';
import { pickAlarmTiles, pickVaultWord } from './vaults.js';

export const EVENT_WORD = 1;
export const EVENT_INVALID = 2;
export const EVENT_VAULT_END = 4;
export const EVENT_OVER = 8;

export const VAULT_END_GETAWAY = 'getaway';
export const VAULT_END_BUSTED = 'busted';
export const VAULT_END_TIME = 'time';

function countLetters(word) {
  const counts = new Map();
  for (const letter of word) counts.set(letter, (counts.get(letter) ?? 0) + 1);
  return counts;
}

/** A word as 26 letter counts, for fast "can the bank build this?" checks. */
function signature(word) {
  const sig = new Uint8Array(26);
  for (const letter of word) sig[letter.charCodeAt(0) - 65] += 1;
  return sig;
}

function fitsSignature(sig, counts) {
  for (let index = 0; index < 26; index += 1) if (sig[index] > counts[index]) return false;
  return true;
}

export function createWorld(random) {
  let dictionarySet = new Set();
  // The dictionary as (word, signature) pairs, sorted longest-first, so the autopilot
  // finds the richest word first and one scan can list every word a bank can build.
  let dictionaryEntries = [];

  const usedVaultWords = new Set();
  const state = {
    vaultIndex: 0,
    vaultWord: '',
    tiles: [],
    input: [],
    found: [],
    vaultFound: 0,
    score: 0,
    vaultScore: 0,
    combo: 0,
    bestCombo: 0,
    alarm: 0,
    timeLeft: VAULT_TIME,
    vaultOver: false,
    vaultResult: null,
    gameOver: false,
    message: '',
    messageKind: '',
    messageTimer: 0,
    floats: [],
    shake: 0,
    bestWord: '',
    bestWordPoints: 0,
  };

  function setDictionary(words) {
    dictionarySet = new Set(words);
    dictionaryEntries = words
      .map((word) => ({ word: word.toUpperCase(), sig: signature(word.toUpperCase()) }))
      .sort((a, b) => b.word.length - a.word.length || (a.word < b.word ? -1 : 1));
  }

  /** Letter counts of the unspent bank, split into plain and alarmed tiles. */
  function bankCounts() {
    const all = new Uint8Array(26);
    const alarmed = new Uint8Array(26);
    for (const tile of state.tiles) {
      if (tile.used) continue;
      const at = tile.letter.charCodeAt(0) - 65;
      all[at] += 1;
      if (tile.alarm) alarmed[at] += 1;
    }
    return { all, alarmed };
  }

  /** Alarmed tiles a word would spend, if plain tiles of each letter are spent first. */
  function alarmSpent(sig, bank) {
    let spent = 0;
    for (let index = 0; index < 26; index += 1) {
      const plain = bank.all[index] - bank.alarmed[index];
      spent += Math.max(0, sig[index] - plain);
    }
    return spent;
  }

  /** How many dictionary words the counts can still build (up to `cap`, for speed). */
  function formableCount(counts, cap) {
    let total = 0;
    for (const entry of dictionaryEntries) {
      if (entry.word.length < MIN_WORD) continue;
      if (fitsSignature(entry.sig, counts)) {
        total += 1;
        if (total >= cap) return total;
      }
    }
    return total;
  }

  /** The word the player is building right now, from the selected tiles. */
  function currentWord() {
    return state.input.map((index) => state.tiles[index].letter).join('');
  }

  function showMessage(text, kind) {
    state.message = text;
    state.messageKind = kind;
    state.messageTimer = 2.2;
  }

  function addFloat(text, color) {
    state.floats.push({ text, life: 1.4, max: 1.4, color });
    if (state.floats.length > 6) state.floats.shift();
  }

  function openVault() {
    const word = pickVaultWord(random, usedVaultWords);
    const alarmTiles = pickAlarmTiles(random, word.length);
    state.vaultWord = word;
    state.tiles = [...word].map((letter, index) => ({
      letter,
      alarm: alarmTiles.has(index),
      used: false,
    }));
    state.input = [];
    state.vaultFound = 0;
    state.vaultScore = 0;
    state.alarm = 0;
    state.timeLeft = VAULT_TIME;
    state.vaultOver = false;
    state.vaultResult = null;
    state.floats = [];
    state.message = '';
    state.messageTimer = 0;
    state.shake = 0;
  }

  function reset() {
    usedVaultWords.clear();
    state.vaultIndex = 0;
    state.found = [];
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.gameOver = false;
    state.bestWord = '';
    state.bestWordPoints = 0;
    openVault();
  }

  /** Move to the next vault; returns true when the game is over instead. */
  function advanceVault() {
    if (state.vaultIndex + 1 >= VAULTS_PER_GAME) {
      state.gameOver = true;
      return true;
    }
    state.vaultIndex += 1;
    openVault();
    return false;
  }

  /** End the open vault at once (the clock ran out, or the autopilot is out of words). */
  function endVault(result) {
    if (state.vaultOver) return;
    state.vaultOver = true;
    state.vaultResult = result;
    state.input = [];
    if (result === VAULT_END_BUSTED) showMessage('BUSTED! The alarm caught you.', 'bad');
    else if (result === VAULT_END_TIME) showMessage("TIME'S UP — the vault seals shut.", 'bad');
  }

  function reject(text) {
    state.combo = 0;
    state.shake = 1;
    showMessage(text, 'bad');
    return EVENT_INVALID;
  }

  /**
   * Steal the word the player built. A word counts when it is at least 3 letters, in the
   * dictionary, and not stolen before; the tiles it is built from are already the bank's
   * unspent letters, so it always fits the vault. Returns EVENT_WORD, EVENT_INVALID, or
   * EVENT_WORD | EVENT_VAULT_END when the vault closes on this word.
   */
  function submitWord() {
    if (state.vaultOver || state.gameOver) return 0;
    const word = currentWord();
    if (word.length < MIN_WORD) return reject('Too short — steal at least 3 letters.');
    if (!dictionarySet.has(word.toLowerCase())) return reject('Not in the word list.');
    if (state.found.some((entry) => entry.word === word)) return reject('Already stolen.');

    let alarmLetters = 0;
    for (const index of state.input) {
      state.tiles[index].used = true;
      if (state.tiles[index].alarm) alarmLetters += 1;
    }
    state.input = [];

    let base = POINTS_PER_LETTER * word.length;
    if (word.length >= BONUS_HUGE_AT) base += BONUS_HUGE;
    else if (word.length >= BONUS_LONG_AT) base += BONUS_LONG;
    if (alarmLetters > 0) base = Math.round(base * ALARM_POINTS_MULT);
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const points = Math.round(base * (1 + COMBO_STEP * (state.combo - 1)));
    state.score += points;
    state.vaultScore += points;
    state.found.push({ word, points, vault: state.vaultIndex + 1 });
    state.vaultFound += 1;
    if (points > state.bestWordPoints) {
      state.bestWordPoints = points;
      state.bestWord = word;
    }
    state.alarm = Math.min(100, state.alarm + ALARM_PER_LETTER * alarmLetters);
    addFloat(`+${points}`, alarmLetters > 0 ? '#ff8a7a' : '#f2c94c');
    showMessage(
      alarmLetters > 0
        ? `${word} — STOLEN! +${points} (alarm letter!)`
        : `${word} — STOLEN! +${points}`,
      'good',
    );

    let events = EVENT_WORD;
    if (state.tiles.every((tile) => tile.used)) {
      state.score += GETAWAY_BONUS;
      state.vaultScore += GETAWAY_BONUS;
      addFloat(`CLEAN GETAWAY +${GETAWAY_BONUS}`, '#58c98a');
      showMessage(`CLEAN GETAWAY! Every letter stolen. +${GETAWAY_BONUS}`, 'good');
      state.vaultOver = true;
      state.vaultResult = VAULT_END_GETAWAY;
      events |= EVENT_VAULT_END;
    } else if (state.alarm >= 100) {
      endVault(VAULT_END_BUSTED);
      events |= EVENT_VAULT_END;
    }
    return events;
  }

  /** Type one letter: take the first unspent, unselected tile holding it. */
  function typeLetter(letter) {
    if (state.vaultOver || state.gameOver) return 0;
    const wanted = letter.toUpperCase();
    for (let index = 0; index < state.tiles.length; index += 1) {
      const tile = state.tiles[index];
      if (!tile.used && !state.input.includes(index) && tile.letter === wanted) {
        state.input.push(index);
        return 0;
      }
    }
    state.shake = 1;
    showMessage('Letters not in the vault.', 'bad');
    return EVENT_INVALID;
  }

  /** Click a bank tile: select it, or take it back out of the word being built. */
  function toggleTile(index) {
    if (state.vaultOver || state.gameOver) return;
    const tile = state.tiles[index];
    if (!tile || tile.used) return;
    const at = state.input.indexOf(index);
    if (at === -1) state.input.push(index);
    else state.input.splice(at, 1);
  }

  function backspace() {
    state.input.pop();
  }

  function clearInput() {
    state.input = [];
  }

  /**
   * The best dictionary word the unspent letters can still build, for the autopilot: the
   * longest one whose alarmed letters number `wantAlarm` (or at most `maxAlarm` when
   * `wantAlarm` is null), skipping words already stolen. `wantAlarm` counts alarmed tiles
   * a greedy pick of the word's letters would spend, preferring plain tiles first.
   */
  function findWord({ wantAlarm = null, maxAlarm = 99, minLength = MIN_WORD, exclude = null } = {}) {
    const bank = bankCounts();
    const stolen = new Set(state.found.map((entry) => entry.word));
    for (const entry of dictionaryEntries) {
      if (entry.word.length < minLength || stolen.has(entry.word)) continue;
      if (exclude !== null && exclude.has(entry.word)) continue;
      if (!fitsSignature(entry.sig, bank.all)) continue;
      const alarmUsed = alarmSpent(entry.sig, bank);
      if (wantAlarm !== null && alarmUsed !== wantAlarm) continue;
      if (alarmUsed > maxAlarm) continue;
      return entry.word;
    }
    return null;
  }

  /**
   * The autopilot's careful pick: among the longest words the bank can build, the one that
   * leaves the most dictionary words buildable from what remains — a long word that strands
   * dead letters scores less than a shorter one that keeps the vault open. Ties keep the
   * longest word (the list is length-ordered). A word that empties the bank wins outright:
   * it is the CLEAN GETAWAY.
   */
  function findWordBest({ maxAlarm = 99, minLength = MIN_WORD, exclude = null } = {}) {
    const bank = bankCounts();
    const stolen = new Set(state.found.map((entry) => entry.word));
    const candidates = [];
    for (const entry of dictionaryEntries) {
      if (candidates.length >= 30) break;
      if (entry.word.length < minLength || stolen.has(entry.word)) continue;
      if (exclude !== null && exclude.has(entry.word)) continue;
      if (!fitsSignature(entry.sig, bank.all)) continue;
      if (alarmSpent(entry.sig, bank) > maxAlarm) continue;
      candidates.push(entry);
    }
    let best = null;
    let bestOptions = -1;
    for (const entry of candidates) {
      const rest = new Uint8Array(bank.all);
      let empties = true;
      for (let index = 0; index < 26; index += 1) {
        rest[index] -= entry.sig[index];
        if (rest[index] > 0) empties = false;
      }
      if (empties) return entry.word;
      const options = formableCount(rest, 40);
      if (options > bestOptions) {
        bestOptions = options;
        best = entry;
      }
    }
    return best === null ? null : best.word;
  }

  /** Pick a word's tiles (plain tiles first) and leave them selected, without stealing it. */
  function stageWord(word, count = word.length) {
    const need = countLetters(word);
    const picked = [];
    for (const [letter, total] of need) {
      let left = total;
      for (let index = 0; index < state.tiles.length && left > 0; index += 1) {
        const tile = state.tiles[index];
        if (!tile.used && !picked.includes(index) && tile.letter === letter && !tile.alarm) {
          picked.push(index);
          left -= 1;
        }
      }
      for (let index = 0; index < state.tiles.length && left > 0; index += 1) {
        const tile = state.tiles[index];
        if (!tile.used && !picked.includes(index) && tile.letter === letter && tile.alarm) {
          picked.push(index);
          left -= 1;
        }
      }
    }
    if (picked.length !== word.length) return false;
    state.input = picked.slice(0, count);
    return true;
  }

  /** Play a word the autopilot found: select its tiles (plain tiles first) and steal it. */
  function playWord(word) {
    const need = countLetters(word);
    const picked = [];
    for (const [letter, count] of need) {
      let left = count;
      for (let index = 0; index < state.tiles.length && left > 0; index += 1) {
        const tile = state.tiles[index];
        if (!tile.used && !picked.includes(index) && tile.letter === letter && !tile.alarm) {
          picked.push(index);
          left -= 1;
        }
      }
      for (let index = 0; index < state.tiles.length && left > 0; index += 1) {
        const tile = state.tiles[index];
        if (!tile.used && !picked.includes(index) && tile.letter === letter && tile.alarm) {
          picked.push(index);
          left -= 1;
        }
      }
    }
    if (picked.length !== word.length) return 0;
    state.input = picked;
    return submitWord();
  }

  /** One fixed step: the clock, the floating points and the shake decay. */
  function step(dt) {
    if (state.messageTimer > 0) state.messageTimer = Math.max(0, state.messageTimer - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
    for (let index = state.floats.length - 1; index >= 0; index -= 1) {
      state.floats[index].life -= dt;
      if (state.floats[index].life <= 0) state.floats.splice(index, 1);
    }
    if (state.vaultOver || state.gameOver) return 0;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endVault(VAULT_END_TIME);
      return EVENT_VAULT_END;
    }
    return 0;
  }

  reset();
  return {
    state,
    setDictionary,
    reset,
    advanceVault,
    endVault,
    submitWord,
    typeLetter,
    toggleTile,
    backspace,
    clearInput,
    currentWord,
    findWord,
    findWordBest,
    playWord,
    stageWord,
    step,
  };
}
