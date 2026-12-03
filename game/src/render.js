// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes and canvas text for the HUD, the letter tiles and the panels. The
// bank tiles and the buttons live at fixed logical spots, so the same rectangles answer
// clicks.

import { FIELD, FONT, PALETTE, VAULTS_PER_GAME, rankTitle } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE = { size: 62, gap: 10, y: 300 };
const PANEL = { width: 1000, line: 32 };
export const STEAL_RECT = { x: 480, y: 420, width: 140, height: 54 };
export const CLEAR_RECT = { x: 660, y: 420, width: 140, height: 54 };

/** A label whose text is rebuilt only when its number changes. */
function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

/** The bank tile rectangles for this vault, in 1280x720 logical coordinates. */
export function bankTileRects(state) {
  const count = state.tiles.length;
  const total = count * TILE.size + (count - 1) * TILE.gap;
  const x0 = (FIELD.width - total) / 2;
  return state.tiles.map((tile, index) => ({
    x: x0 + index * (TILE.size + TILE.gap),
    y: TILE.y,
    width: TILE.size,
    height: TILE.size,
    tile,
    index,
  }));
}

/** Which bank tile, if any, holds the logical point (x, y). */
export function tileAt(state, x, y) {
  for (const rect of bankTileRects(state)) {
    if (x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height) {
      return rect.index;
    }
  }
  return -1;
}

/** Which button, if any, holds the logical point (x, y): 'steal', 'clear' or null. */
export function buttonAt(x, y) {
  for (const [name, rect] of [['steal', STEAL_RECT], ['clear', CLEAR_RECT]]) {
    if (x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height) {
      return name;
    }
  }
  return null;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const finalLabel = cachedLabel('TOTAL ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function drawBackdrop() {
    context.fillStyle = PALETTE.felt;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // A faint vault door behind everything: rings and spokes, barely there.
    context.strokeStyle = 'rgba(242, 201, 76, 0.07)';
    context.lineWidth = 10;
    context.beginPath();
    context.arc(640, 360, 300, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(640, 360, 210, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 4;
    for (let spoke = 0; spoke < 8; spoke += 1) {
      const angle = (spoke / 8) * Math.PI * 2;
      context.beginPath();
      context.moveTo(640 + Math.cos(angle) * 210, 360 + Math.sin(angle) * 210);
      context.lineTo(640 + Math.cos(angle) * 300, 360 + Math.sin(angle) * 300);
      context.stroke();
    }
  }

  function drawAlarmMeter(state) {
    const x = 200;
    const y = 76;
    const width = 880;
    const height = 22;
    text('ALARM', x - 14, y + 18, 20, state.alarm >= 60 ? PALETTE.danger : PALETTE.muted, 'right', true);
    context.fillStyle = PALETTE.tileUsed;
    roundRect(x, y, width, height, 6);
    context.fill();
    const fill = Math.max(0, Math.min(1, state.alarm / 100));
    if (fill > 0) {
      const pulse = state.alarm >= 60 ? 0.75 + 0.25 * Math.sin(performance.now() / 120) : 1;
      context.globalAlpha = pulse;
      context.fillStyle = state.alarm >= 60 ? PALETTE.alarm : state.alarm >= 40 ? PALETTE.gold : PALETTE.ok;
      roundRect(x, y, width * fill, height, 6);
      context.fill();
      context.globalAlpha = 1;
    }
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, width, height, 6);
    context.stroke();
    text(`${Math.round(state.alarm)}%`, x + width + 14, y + 18, 20, state.alarm >= 60 ? PALETTE.danger : PALETTE.muted, 'left', true);
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 28, PALETTE.text, 'left', true);
    text(`VAULT ${state.vaultIndex + 1} / ${VAULTS_PER_GAME}`, FIELD.width / 2, 18, 28, PALETTE.vault, 'center', true);
    const seconds = Math.ceil(state.timeLeft);
    const timeText = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    text(timeText, FIELD.width - 24, 18, 28, seconds <= 15 ? PALETTE.danger : PALETTE.text, 'right', true);
    drawAlarmMeter(state);
    // The vault word itself, so the bank tiles below read as its letters at a glance.
    text(`VAULT: ${state.vaultWord}`, FIELD.width / 2, 108, 20, PALETTE.vault, 'center', true);
    context.textBaseline = 'alphabetic';
    if (state.combo >= 2) {
      text(`COMBO x${state.combo}  (+${Math.round((state.combo - 1) * 25)}% points)`, FIELD.width - 24, 140, 22, PALETTE.gold, 'right', true);
    }
    text(`VAULT SCORE ${state.vaultScore}`, 24, 140, 22, PALETTE.muted, 'left');
  }

  function drawTiles(state) {
    const shake = state.shake > 0 ? Math.sin(performance.now() / 40) * state.shake * 7 : 0;
    for (const rect of bankTileRects(state)) {
      const { tile, index } = rect;
      const selected = state.input.includes(index);
      const x = rect.x + (selected ? 0 : shake);
      const y = rect.y + (selected ? -14 : 0);
      context.fillStyle = tile.used ? PALETTE.tileUsed : selected ? PALETTE.tileSelected : PALETTE.tile;
      roundRect(x, y, rect.width, rect.height, 8);
      context.fill();
      context.lineWidth = tile.alarm && !tile.used ? 4 : 2;
      context.strokeStyle = tile.alarm && !tile.used ? PALETTE.alarm : selected ? PALETTE.gold : PALETTE.panelEdge;
      roundRect(x, y, rect.width, rect.height, 8);
      context.stroke();
      if (!tile.used) {
        text(tile.letter, x + rect.width / 2, y + rect.height / 2 + 15, 34, selected ? '#141826' : PALETTE.text, 'center', true);
        if (tile.alarm) {
          // The alarm badge: a red dot with a white bang, top-right of the tile.
          context.fillStyle = PALETTE.alarm;
          context.beginPath();
          context.arc(x + rect.width - 8, y + 8, 11, 0, Math.PI * 2);
          context.fill();
          text('!', x + rect.width - 8, y + 12, 16, '#ffffff', 'center', true);
        }
      }
    }
  }

  function drawCurrentWord(state) {
    const word = state.input.map((index) => state.tiles[index].letter).join('');
    const shown = word === '' ? 'type or click letters…' : word;
    text(shown, FIELD.width / 2, 236, 46, word === '' ? PALETTE.muted : PALETTE.gold, 'center', true);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(FIELD.width / 2 - 260, 252);
    context.lineTo(FIELD.width / 2 + 260, 252);
    context.stroke();
  }

  function drawButtons() {
    for (const [label, rect, fill, color] of [
      ['STEAL', STEAL_RECT, PALETTE.gold, '#141826'],
      ['CLEAR', CLEAR_RECT, PALETTE.panel, PALETTE.text],
    ]) {
      context.fillStyle = fill;
      roundRect(rect.x, rect.y, rect.width, rect.height, 8);
      context.fill();
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 2;
      roundRect(rect.x, rect.y, rect.width, rect.height, 8);
      context.stroke();
      text(label, rect.x + rect.width / 2, rect.y + 36, 24, color, 'center', true);
    }
  }

  function drawFound(state) {
    // Left: the words stolen so far, newest first. Right: this vault's tally.
    text('STOLEN', 24, 190, 20, PALETTE.muted, 'left', true);
    const shown = state.found.slice(-9).reverse();
    shown.forEach((entry, index) => {
      text(`${entry.word}  +${entry.points}`, 24, 220 + index * 28, 22, index === 0 ? PALETTE.gold : PALETTE.text, 'left');
    });
    text('THIS VAULT', FIELD.width - 24, 190, 20, PALETTE.muted, 'right', true);
    text(`${state.vaultFound} words`, FIELD.width - 24, 220, 22, PALETTE.text, 'right');
    text(`best ${state.bestWord === '' ? '—' : `${state.bestWord} +${state.bestWordPoints}`}`, FIELD.width - 24, 250, 22, PALETTE.muted, 'right');
  }

  function drawMessage(state) {
    if (state.messageTimer <= 0 || state.message === '') return;
    const color = state.messageKind === 'good' ? PALETTE.ok : PALETTE.danger;
    context.globalAlpha = Math.min(1, state.messageTimer);
    text(state.message, FIELD.width / 2, 540, 26, color, 'center', true);
    context.globalAlpha = 1;
  }

  function drawFloats(state) {
    for (const float of state.floats) {
      const age = 1 - float.life / float.max;
      context.globalAlpha = Math.max(0, float.life / float.max);
      text(float.text, FIELD.width / 2, 280 - age * 46, 30, float.color, 'center', true);
    }
    context.globalAlpha = 1;
  }

  function drawVaultEnd(state) {
    context.fillStyle = 'rgba(13, 15, 22, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const lines = {
      getaway: ['CLEAN GETAWAY!', `Every letter stolen. Vault bonus +${state.vaultScore >= 0 ? '100' : ''} — vault score ${state.vaultScore}.`],
      busted: ['BUSTED!', 'The alarm hit 100%. The vault seals — your vault score stays.'],
      time: ["TIME'S UP!", 'The vault seals shut — your vault score stays.'],
    }[state.vaultResult ?? 'time'];
    text(lines[0], FIELD.width / 2, 330, 64, state.vaultResult === 'getaway' ? PALETTE.ok : PALETTE.danger, 'center', true);
    text(lines[1], FIELD.width / 2, 390, 24, PALETTE.text, 'center');
    text(state.vaultIndex + 1 >= VAULTS_PER_GAME ? 'Final tally coming…' : 'Next vault opening…', FIELD.width / 2, 440, 22, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt, width = PANEL.width, top = null, lineHeight = PANEL.line) {
    const height = 150 + lines.length * lineHeight + 76;
    const x = (FIELD.width - width) / 2;
    const y = top === null ? (FIELD.height - height) / 2 : top;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, width, height, 12);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 48, PALETTE.gold, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      text(line.text, FIELD.width / 2, y + 130 + index * lineHeight, line.size ?? 21, line.color ?? PALETTE.text, 'center', line.bold);
    }
    text(prompt, FIELD.width / 2, y + height - 34, 24, PALETTE.gold, 'center', true);
  }

  const TITLE_LINES = [
    { text: 'Crack 3 vaults. Each vault hides one word — its letters are your loot.', size: 21 },
    { text: 'Type or click letters, then ENTER to steal a word (3+ letters).', size: 21 },
    { text: 'A stolen word spends its letters. Empty the bank: CLEAN GETAWAY +100.', size: 21 },
    { text: 'TWIST — red-ringed letters are ALARMED: +50% points, +20% alarm each.', size: 21, color: '#ff9d94', bold: true },
    { text: 'Alarm at 100% and you are BUSTED. 90 seconds per vault.', size: 21 },
    { text: 'Word points: 10 per letter (+25 at 6 letters, +50 at 8). Combos pay +25% a word.', size: 21 },
    { text: 'CONTROLS — type / click letters · ENTER steal · BACKSPACE undo · ESC clear · SPACE pause', size: 20, color: '#9aa3b5' },
  ];

  /** Paint one frame: the backdrop, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackdrop();
    if (screen === SCREEN_TITLE) {
      text('WORD VAULT', FIELD.width / 2, 92, 68, PALETTE.gold, 'center', true);
      text('Crack the safe. Steal the letters. Dodge the alarm.', FIELD.width / 2, 128, 24, PALETTE.muted, 'center');
      const lines = [...TITLE_LINES, { text: bestLabel(best), size: 21, color: PALETTE.vault }];
      drawPanel('HOW TO PLAY', lines, 'Press SPACE or click to start', PANEL.width, 152);
      return;
    }
    if (screen === SCREEN_OVER) {
      // Game over: the panel alone, no HUD behind it.
      const words = state.found.map((entry) => `${entry.word} +${entry.points}`);
      const left = words.filter((_, index) => index % 2 === 0).slice(0, 8);
      const right = words.filter((_, index) => index % 2 === 1).slice(0, 8);
      const lines = [
        { text: rankTitle(state.score), size: 30, color: PALETTE.gold, bold: true },
        { text: finalLabel(state.score), size: 40, bold: true },
        { text: `${state.found.length} words stolen · best combo x${state.bestCombo} · best word ${state.bestWord === '' ? '—' : `${state.bestWord} +${state.bestWordPoints}`}`, size: 21 },
        { text: left.join('   '), size: 20, color: PALETTE.muted },
        { text: right.join('   '), size: 20, color: PALETTE.muted },
        { text: bestLabel(best), size: 21, color: PALETTE.vault },
      ];
      drawPanel('GAME OVER', lines, 'Press SPACE or click to play again', 860, null, 40);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawFound(state);
      drawCurrentWord(state);
      drawTiles(state);
      // While a vault-end banner is up, the buttons, the message line and the floating
      // points stay hidden: the banner carries the result on its own.
      if (!state.vaultOver) {
        drawButtons();
        drawMessage(state);
        drawFloats(state);
      }
      if (state.vaultOver) drawVaultEnd(state);
      if (screen === SCREEN_PAUSED) {
        drawPanel('PAUSED', [{ text: 'The vault will wait for you.', size: 22 }], 'Press SPACE to resume', 600);
      }
      return;
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
