# lantern-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/LamMinhLoi/lantern-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/LamMinhLoi/lantern-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Lantern Duel** — a 1v1 festival card duel in the browser. Strike, guard and
mend with flame, chain three cards in a turn for a +2 bonus, turn your shield
into damage with Mirror Flame, and read your rival's telegraphed intent
before it lands. Three lantern keepers to challenge, from apprentice to
Master Hana, First Flame. First lantern to go dark loses.

- Four suits told apart by colour and shape: ▲ Flame strikes, ◆ Guard shields,
  ✚ Mend heals, ★ Star draws and kindles.
- Cards cost flame, which refills and grows each round; cheap cards combo
  into a finisher through the chain bonus.
- The opponent's intent is always shown, and it plays its hand face-up, one
  animated card at a time — every decision can be read and countered.
- Mouse (click a card) and keyboard (1-7, arrows, Enter, Space, H, M, R).
- Static files only, no network requests, no external assets; art is inline
  SVG and sound is synthesized with WebAudio.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` in a desktop browser.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
with the vendored make.fun library in `vendor/makefun-game.ts` (copied
unchanged from the bounty kit).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
