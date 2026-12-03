# Word Vault

Crack the safe. Steal the letters. Dodge the alarm.

Word Vault is a small word game that runs in a desktop browser with no install
and no network. Each game opens **3 vaults**. Every vault hides one word — its
letters are the bank you steal from.

## How to play

- **Build a word** from the vault's letters: click the tiles, or type the
  letters on your keyboard. A word needs at least **3 letters**.
- **ENTER steals it.** The word must be in the word list, and you cannot steal
  the same word twice. A stolen word spends its letters — spent tiles are gone.
- **BACKSPACE** takes back the last letter, **ESC** clears the word you are
  building, **SPACE** pauses.
- **Empty the whole bank** before the clock or the alarm ends the vault and you
  score a **CLEAN GETAWAY: +100**.

## Scoring

- **10 points per letter**, +25 for a word of 6 or more letters, +50 for 8 or
  more. Stealing words in a row without a mistake builds a **combo**: each
  word after the first pays +25% more.
- **The twist — alarmed letters.** Two or three letters in every vault are
  ringed in red with a `!` badge. Stealing a word that uses one pays **+50%
  points**, but each alarmed letter also pushes the **alarm meter up 20%**. If
  the alarm reaches 100%, you are **BUSTED** and the vault seals shut.
- **90 seconds per vault.** When the clock runs out, the vault seals shut.
- At the end of the third vault you get your total score, the words you stole,
  your best word, and a rank — from ROOKIE PICKPOCKET up to LEGEND OF THE VAULT.

## Run it

```sh
node serve.ts
```

Then open <http://localhost:8901/> in a desktop browser. Press SPACE or click
to start.

## Hand it in

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into `out/` and writes
`out/dossier.json`, the entry the make.fun judge reads.
