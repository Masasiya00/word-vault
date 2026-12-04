[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Masasiya00/word-vault/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Masasiya00/word-vault/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# Word Vault — crack the safe, steal the letters

A word game about burglary. Each game hides three safes. Every safe is one
long word, and its letters are the bank you steal from: type or tap letters
to build words of three letters or more, and every good word spends the
letters it used. Empty a safe before the clock runs out and the getaway
bonus is yours.

## The twist: alarm letters

Two or three letters in every safe are wired. They glow red and carry a
little alarm mark. Spending one pays half as many points again — and pushes
the alarm meter up a fifth of the way. Fill the meter and the vault slams
shut: busted, no getaway bonus, on to the next safe.

## Scoring

- Each letter in a good word is worth 10 points.
- Words of six letters or more add 25; eight or more add 50.
- Good words in a row build a combo: every step in the streak adds a
  quarter to the multiplier.
- Clearing a whole letter bank pays a 100-point getaway bonus.
- The best run is kept in the browser and shown on the title screen.

## How to play

- Click letter tiles, or just type on the keyboard.
- Enter steals the word you built; Backspace takes a letter back; Escape
  clears it.
- A word only counts when it is in the dictionary, can be spelled from the
  letters still in the safe, and has not been stolen before.
- Wrong words shake the board and tell you why: not in the word list,
  letters not in the vault, or already stolen.
- Space pauses; the title screen explains the rules before every run.

## Running it

Start the local server with `node serve.ts`, then open
`http://localhost:8080/`. A seeded link such as `?seed=7` replays the same
safes and alarm letters, and `?shot=start`, `?shot=play` or `?shot=end`
stages one of the three screenshots.

Build the submission bundle with `MAKEFUN_OUTPUT_DIR=out node main.ts`,
which copies `game/` and `screenshots/` into `out/` and writes the
`dossier.json` the judges check.

## Files

- `game/index.html` — the page and the canvas.
- `game/src/main.js` — the loop, the screens and the shot staging hook.
- `game/src/world.js` — the rules: vaults, scoring, alarm and timer.
- `game/src/render.js` — everything drawn on the canvas.
- `game/src/input.js` — keyboard and tile taps, reported as queues.
- `game/src/config.js` — every number, colour and rank title.
- `game/src/random.js` — the seeded generator behind every deal.
- `game/src/vaults.js` — the forty-eight safe words and the alarm rig.
- `game/src/shots.js` — the autopilot that stages the three screenshots.
- `game/data/words.txt` — the ten-thousand-word dictionary.
