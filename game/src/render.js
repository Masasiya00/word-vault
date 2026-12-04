// Word Vault — the painter.
//
// Everything the player sees comes from here, and only from here. It
// takes the world's state and a canvas context and draws one frame: the
// felt table and the vault-door wheel behind everything, then whichever
// screen the run is on. It never changes the state it is given, and it
// never keeps secrets from the loop: the tile and button rectangles it
// draws are the same rectangles it hands back for click-testing, so a
// tap can never land somewhere the eye did not promise.
//
// The look is a night heist: deep green felt, brass gold, warm paper
// text, alarm red. The title screen carries the whole how-to-play, the
// play screen carries the score, the clock, the alarm meter, the letter
// tiles and the stolen words, and the game-over panel carries the total,
// the rank and every word of the run.

import { FIELD, FONT, PALETTE, rankTitle } from "./config.js";

// --- measurements, all in logical field pixels ---------------------------

const TILE_SIDE = 64;
const TILE_GAP = 8;
const TILE_TOP = 300;
const TILE_RADIUS = 10;

const BUTTON_WIDTH = 152;
const BUTTON_HEIGHT = 50;
const BUTTON_TOP = 422;
const BUTTON_GAP = 12;
const BUTTON_RADIUS = 10;

const ENTRY_BASELINE = 232;
const ENTRY_RULE_Y = 256;
const ENTRY_RULE_HALF = 200;
const POPUP_START_Y = 282;
const POPUP_RISE = 55;
const FEEDBACK_BASELINE = 530;

const PANEL_RADIUS = 16;

const ALARM_BAR = { x: 200, y: 78, width: 890, height: 22 };
const ALARM_LABEL_RIGHT = 190;
const ALARM_PERCENT_X = 1102;

const LIST_LEFT_X = 24;
const LIST_RIGHT_X = 1256;
const LIST_HEAD_Y = 184;
const LIST_FIRST_Y = 214;
const LIST_STEP_Y = 30;

// --- small drawing helpers ------------------------------------------------

function traceRoundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function writeLine(ctx, text, x, y, font, colour, align = "center") {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, y);
}

function clockText(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

// --- hit areas the loop click-tests (identical to what is drawn) ----------

export function tileRects(count) {
  const rowWidth = count * TILE_SIDE + (count - 1) * TILE_GAP;
  const left = (FIELD.width - rowWidth) / 2;
  const rects = [];
  for (let index = 0; index < count; index += 1) {
    rects.push({
      x: left + index * (TILE_SIDE + TILE_GAP),
      y: TILE_TOP,
      width: TILE_SIDE,
      height: TILE_SIDE,
    });
  }
  return rects;
}

export function stealRect() {
  const span = BUTTON_WIDTH * 2 + BUTTON_GAP;
  const left = (FIELD.width - span) / 2;
  return { x: left, y: BUTTON_TOP, width: BUTTON_WIDTH, height: BUTTON_HEIGHT };
}

export function clearRect() {
  const span = BUTTON_WIDTH * 2 + BUTTON_GAP;
  const left = (FIELD.width - span) / 2 + BUTTON_WIDTH + BUTTON_GAP;
  return { x: left, y: BUTTON_TOP, width: BUTTON_WIDTH, height: BUTTON_HEIGHT };
}

function pointInRect(point, rect) {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

// Which tile, if any, a logical point falls on. The loop asks this before
// it asks about buttons, and buttons before tiles never overlap anyway.
export function tileAt(point, count) {
  const rects = tileRects(count);
  for (let index = 0; index < rects.length; index += 1) {
    if (pointInRect(point, rects[index])) return index;
  }
  return -1;
}

export function buttonAt(point) {
  if (pointInRect(point, stealRect())) return "steal";
  if (pointInRect(point, clearRect())) return "clear";
  return null;
}

// --- the table every screen sits on ---------------------------------------

function drawBackdrop(ctx) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // The felt disc and the vault-door wheel: two rings, a hub, and eight
  // spokes, all barely there, so the game sits on a safe door.
  const centreX = FIELD.width / 2;
  const centreY = 360;
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = PALETTE.felt;
  ctx.beginPath();
  ctx.arc(centreX, centreY, 340, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "rgba(201, 162, 39, 0.10)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(centreX, centreY, 330, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(centreX, centreY, 232, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (let spoke = 0; spoke < 8; spoke += 1) {
    const angle = (spoke * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(centreX + Math.cos(angle) * 58, centreY + Math.sin(angle) * 58);
    ctx.lineTo(centreX + Math.cos(angle) * 330, centreY + Math.sin(angle) * 330);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(centreX, centreY, 58, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPanel(ctx, x, y, width, height) {
  traceRoundRect(ctx, x, y, width, height, PANEL_RADIUS);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
}

// --- title -----------------------------------------------------------------

const HOW_TO_LINES = [
  { text: "Crack 3 vaults. Each vault hides one word — its letters are your loot.", red: false },
  { text: "Type or click letters, then ENTER to steal a word (3+ letters).", red: false },
  { text: "A stolen word spends its letters. Empty the bank: CLEAN GETAWAY +100.", red: false },
  { text: "TWIST — red-ringed letters are ALARMED: +50% points, +20% alarm each.", red: true },
  { text: "Alarm at 100% and you are BUSTED. 90 seconds per vault.", red: false },
  { text: "Word points: 10 per letter (+25 at 6 letters, +50 at 8). Combos pay +25% a word.", red: false },
  { text: "CONTROLS — type / click letters · ENTER steal · BACKSPACE undo · ESC clear · SPACE pause", red: false },
];

function drawTitle(ctx, world) {
  writeLine(ctx, "WORD VAULT", FIELD.width / 2, 80, `bold 76px ${FONT}`, PALETTE.gold);
  writeLine(
    ctx,
    "Crack the safe. Steal the letters. Dodge the alarm.",
    FIELD.width / 2,
    114,
    `26px ${FONT}`,
    PALETTE.muted,
  );
  drawPanel(ctx, 112, 150, 1056, 462);
  writeLine(ctx, "HOW TO PLAY", FIELD.width / 2, 216, `bold 46px ${FONT}`, PALETTE.gold);
  HOW_TO_LINES.forEach((line, index) => {
    writeLine(
      ctx,
      line.text,
      FIELD.width / 2,
      268 + index * 30,
      `24px ${FONT}`,
      line.red ? PALETTE.danger : PALETTE.text,
    );
  });
  writeLine(ctx, `BEST ${world.best}`, FIELD.width / 2, 508, `bold 26px ${FONT}`, PALETTE.gold);
  writeLine(
    ctx,
    "Press SPACE or click to start",
    FIELD.width / 2,
    590,
    `bold 30px ${FONT}`,
    PALETTE.gold,
  );
}

// --- play ------------------------------------------------------------------

function alarmColour(alarm) {
  if (alarm >= 80) return PALETTE.alarm;
  if (alarm >= 50) return PALETTE.gold;
  return PALETTE.ok;
}

function drawHud(ctx, world) {
  writeLine(ctx, `SCORE ${world.score}`, 24, 32, `bold 28px ${FONT}`, PALETTE.text, "left");
  writeLine(
    ctx,
    `VAULT ${world.vaultIndex + 1} / 3`,
    FIELD.width / 2,
    32,
    `bold 28px ${FONT}`,
    PALETTE.gold,
  );
  writeLine(ctx, clockText(world.timeLeft), 1256, 32, `bold 28px ${FONT}`, PALETTE.text, "right");

  writeLine(ctx, "ALARM", ALARM_LABEL_RIGHT, 100, `bold 20px ${FONT}`, PALETTE.muted, "right");
  traceRoundRect(ctx, ALARM_BAR.x, ALARM_BAR.y, ALARM_BAR.width, ALARM_BAR.height, 11);
  ctx.fillStyle = PALETTE.tileUsed;
  ctx.fill();
  if (world.alarm > 0) {
    traceRoundRect(
      ctx,
      ALARM_BAR.x,
      ALARM_BAR.y,
      Math.max(22, (ALARM_BAR.width * world.alarm) / 100),
      ALARM_BAR.height,
      11,
    );
    ctx.fillStyle = alarmColour(world.alarm);
    ctx.fill();
  }
  writeLine(
    ctx,
    `${Math.round(world.alarm)}%`,
    ALARM_PERCENT_X,
    100,
    `20px ${FONT}`,
    PALETTE.text,
    "left",
  );

  writeLine(ctx, `VAULT SCORE ${world.vaultScore}`, 24, 122, `20px ${FONT}`, PALETTE.muted, "left");
  writeLine(
    ctx,
    `VAULT: ${world.vaultWord}`,
    FIELD.width / 2,
    122,
    `bold 20px ${FONT}`,
    PALETTE.gold,
  );
  if (world.streak >= 2) {
    writeLine(
      ctx,
      `COMBO x${world.streak} (+${(world.streak - 1) * 25}% points)`,
      1256,
      122,
      `bold 20px ${FONT}`,
      PALETTE.gold,
      "right",
    );
  }
}

function drawStolenLists(ctx, world) {
  writeLine(ctx, "STOLEN", LIST_LEFT_X, LIST_HEAD_Y, `bold 18px ${FONT}`, PALETTE.muted, "left");
  const stolen = [...world.wordsHere()].reverse();
  stolen.forEach((entry, index) => {
    const y = LIST_FIRST_Y + index * LIST_STEP_Y;
    writeLine(ctx, entry.word, LIST_LEFT_X, y, `22px ${FONT}`, PALETTE.gold, "left");
    const wordWidth = ctx.measureText(entry.word).width;
    writeLine(ctx, `+${entry.points}`, LIST_LEFT_X + wordWidth + 10, y, `22px ${FONT}`, PALETTE.text, "left");
  });

  writeLine(ctx, "THIS VAULT", LIST_RIGHT_X, LIST_HEAD_Y, `bold 18px ${FONT}`, PALETTE.muted, "right");
  const here = world.wordsHere();
  writeLine(ctx, `${here.length} words`, LIST_RIGHT_X, LIST_FIRST_Y, `22px ${FONT}`, PALETTE.text, "right");
  const best = world.bestHere();
  writeLine(
    ctx,
    best === null ? "best —" : `best ${best.word} +${best.points}`,
    LIST_RIGHT_X,
    LIST_FIRST_Y + LIST_STEP_Y,
    `20px ${FONT}`,
    PALETTE.muted,
    "right",
  );
}

function drawEntry(ctx, world) {
  if (world.entry.length === 0) {
    writeLine(
      ctx,
      "type or click letters…",
      FIELD.width / 2,
      ENTRY_BASELINE,
      `italic 44px Georgia, 'Times New Roman', serif`,
      PALETTE.muted,
    );
  } else {
    writeLine(
      ctx,
      world.entry.join(""),
      FIELD.width / 2,
      ENTRY_BASELINE,
      `bold 44px ${FONT}`,
      PALETTE.gold,
    );
  }
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(FIELD.width / 2 - ENTRY_RULE_HALF, ENTRY_RULE_Y);
  ctx.lineTo(FIELD.width / 2 + ENTRY_RULE_HALF, ENTRY_RULE_Y);
  ctx.stroke();
}

function drawPopup(ctx, world) {
  if (world.popup === null) return;
  const lift = world.popup.age * POPUP_RISE;
  const alpha = Math.max(0, 1 - world.popup.age / 1.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  writeLine(
    ctx,
    world.popup.text,
    FIELD.width / 2,
    POPUP_START_Y - lift,
    `bold 30px ${FONT}`,
    world.popup.alarmed ? PALETTE.danger : PALETTE.gold,
  );
  ctx.restore();
}

function drawTiles(ctx, world) {
  const rects = tileRects(world.vaultWord.length);
  const lit = new Set(world.entryTiles());
  rects.forEach((rect, index) => {
    const letter = world.vaultWord[index];
    const spent = world.spentTiles.has(index);
    const wired = world.alarmTiles.has(index);
    const chosen = lit.has(index);

    traceRoundRect(ctx, rect.x, rect.y, rect.width, rect.height, TILE_RADIUS);
    if (spent) {
      ctx.fillStyle = PALETTE.tileUsed;
      ctx.fill();
    } else if (chosen) {
      ctx.fillStyle = PALETTE.tileSelected;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = PALETTE.gold;
      ctx.stroke();
    } else {
      ctx.fillStyle = PALETTE.tile;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.stroke();
    }
    if (wired && !spent) {
      traceRoundRect(ctx, rect.x, rect.y, rect.width, rect.height, TILE_RADIUS);
      ctx.lineWidth = 3;
      ctx.strokeStyle = PALETTE.alarm;
      ctx.stroke();
      // The little warning badge on the tile's corner.
      const badgeX = rect.x + rect.width - 2;
      const badgeY = rect.y + 2;
      ctx.fillStyle = PALETTE.alarm;
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, 11, 0, Math.PI * 2);
      ctx.fill();
      writeLine(ctx, "!", badgeX, badgeY + 6, `bold 16px ${FONT}`, "#ffffff");
    }
    if (!spent) {
      writeLine(
        ctx,
        letter,
        rect.x + rect.width / 2,
        rect.y + 45,
        `bold 34px ${FONT}`,
        chosen ? "#16283a" : "#ffffff",
      );
    }
  });
}

function drawButtons(ctx) {
  const steal = stealRect();
  const clear = clearRect();
  traceRoundRect(ctx, steal.x, steal.y, steal.width, steal.height, BUTTON_RADIUS);
  ctx.fillStyle = PALETTE.gold;
  ctx.fill();
  writeLine(ctx, "STEAL", steal.x + steal.width / 2, steal.y + 34, `bold 24px ${FONT}`, "#16283a");
  traceRoundRect(ctx, clear.x, clear.y, clear.width, clear.height, BUTTON_RADIUS);
  ctx.fillStyle = PALETTE.tile;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  writeLine(ctx, "CLEAR", clear.x + clear.width / 2, clear.y + 34, `bold 24px ${FONT}`, PALETTE.text);
}

function drawFeedback(ctx, world) {
  if (world.feedback === "") return;
  const colour =
    world.feedbackKind === "good"
      ? PALETTE.ok
      : world.feedbackKind === "bad"
        ? PALETTE.danger
        : PALETTE.muted;
  writeLine(ctx, world.feedback, FIELD.width / 2, FEEDBACK_BASELINE, `bold 26px ${FONT}`, colour);
}

function drawPlay(ctx, world) {
  drawHud(ctx, world);
  drawStolenLists(ctx, world);
  // A rejected word shakes the spelling line and the tiles with it.
  ctx.save();
  if (world.shakeLeft > 0) {
    const wobble = Math.sin(world.shakeLeft * 60) * 6 * (world.shakeLeft / 0.35);
    ctx.translate(wobble, 0);
  }
  drawEntry(ctx, world);
  drawPopup(ctx, world);
  drawTiles(ctx, world);
  ctx.restore();
  drawButtons(ctx);
  drawFeedback(ctx, world);
}

// --- paused ------------------------------------------------------------------

function drawPaused(ctx, world) {
  drawPlay(ctx, world);
  ctx.fillStyle = "rgba(14, 26, 36, 0.55)";
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawPanel(ctx, 400, 228, 480, 264);
  writeLine(ctx, "PAUSED", FIELD.width / 2, 312, `bold 52px ${FONT}`, PALETTE.gold);
  writeLine(ctx, "The vault will wait for you.", FIELD.width / 2, 372, `22px ${FONT}`, PALETTE.text);
  writeLine(ctx, "Press SPACE to resume", FIELD.width / 2, 452, `bold 26px ${FONT}`, PALETTE.gold);
}

// --- game over ---------------------------------------------------------------

function drawOver(ctx, world) {
  drawPanel(ctx, 210, 150, 860, 452);
  writeLine(ctx, "GAME OVER", FIELD.width / 2, 212, `bold 64px ${FONT}`, PALETTE.gold);
  writeLine(ctx, rankTitle(world.score), FIELD.width / 2, 264, `bold 36px ${FONT}`, PALETTE.gold);
  writeLine(ctx, `TOTAL ${world.score}`, FIELD.width / 2, 314, `bold 48px ${FONT}`, PALETTE.text);
  const bestWord = world.bestOverall();
  const bestLine =
    bestWord === null ? "best word —" : `best word ${bestWord.word} +${bestWord.points}`;
  writeLine(
    ctx,
    `${world.wordsTotal()} words stolen · best combo x${world.bestStreak} · ${bestLine}`,
    FIELD.width / 2,
    354,
    `22px ${FONT}`,
    PALETTE.text,
  );
  // One column per vault, so the columns read in the order the vaults
  // were cracked. The rows squeeze together when a vault gave up many
  // words, so the list never runs into the best-score line below it.
  const columns = [460, 640, 820];
  let tallest = 0;
  for (const shelf of world.stolenByVault) {
    if (shelf.length > tallest) tallest = shelf.length;
  }
  const gridTop = 384;
  const gridStep = tallest <= 2 ? 34 : Math.min(34, 78 / (tallest - 1));
  world.stolenByVault.forEach((shelf, column) => {
    shelf.forEach((stolen, row) => {
      writeLine(
        ctx,
        `${stolen.word} +${stolen.points}`,
        columns[column],
        gridTop + row * gridStep,
        `22px ${FONT}`,
        PALETTE.muted,
      );
    });
  });
  writeLine(ctx, `BEST ${world.best}`, FIELD.width / 2, 472, `bold 24px ${FONT}`, PALETTE.gold);
  writeLine(
    ctx,
    "Press SPACE or click to play again",
    FIELD.width / 2,
    544,
    `bold 28px ${FONT}`,
    PALETTE.gold,
  );
}

// --- the frame ---------------------------------------------------------------

export function drawGame(ctx, world) {
  drawBackdrop(ctx);
  if (world.screen === "title") {
    drawTitle(ctx, world);
  } else if (world.screen === "play") {
    drawPlay(ctx, world);
  } else if (world.screen === "paused") {
    drawPaused(ctx, world);
  } else {
    drawOver(ctx, world);
  }
}
