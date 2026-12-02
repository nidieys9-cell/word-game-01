# Letterfall — Catch the Rain, Spell the Word

[![make.fun bounty](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/nidieys9-cell/word-game-01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/nidieys9-cell/word-game-01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A small, complete, original word game for make.fun's
[**Build a Word Game People Want to Play**](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
bounty ($100 in USDC).

## The twist

**Words rain down letter by letter.** Each word's letters fall from the sky
mixed in with decoy letters — catch the letters **in order** before a needed
one splashes on the ground. Type the letter on your keyboard or click the
falling tile. Chain catches to grow your combo multiplier, grab golden tiles
for double points, and don't let a needed letter splash: each splash costs
one of your 3 lives. 12 words, rain gets faster every 3 words.

## How to play

1. Watch the word at the top — its next letter glows gold.
2. Type the letter (A–Z) or click its falling tile. Only the next letter counts.
3. A needed letter that hits the ground costs a life. Decoy letters splash free.
4. Complete all 12 words to win. Golden tiles score double.

## Controls

- **A–Z** — catch the next letter
- **Esc** — pause
- **Enter** — start / restart
- **Mouse** — click a falling tile to catch it; 🔊 button mutes

## Running it

Serve `game/` with any static server and open `index.html` in desktop Chrome.
No install, no network, no sign-up:

```sh
node tools/serve.mjs   # serves game/ on http://localhost:8932
```

Or: `python3 -m http.server` inside `game/`. The game is plain static files
(`game/index.html`, no libraries). Sounds are synthesised with WebAudio.

## Screenshots

`?shot=start|play|word|end&seed=7` stages deterministic scenes of the game's
own code for screenshots; they are real renders captured in a headless
browser in-session: `node tools/harness.mjs shot <scene> screenshots/<n>-<scene>.jpg`.
`node tools/harness.mjs playtest` plays the game with real keyboard events.

## Layout

- `game/index.html` — the whole game (HTML + CSS + JS, no dependencies)
- `main.ts` — hands `game/` and `screenshots/` in with a dossier
- `vendor/makefun-game.ts` — the dossier library, unchanged from the kit
- `screenshots/` — 4 real renders of the game
- `tools/harness.mjs` — local playtest + screenshot harness (dev only)

---
*Entered on [make.fun](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).*
