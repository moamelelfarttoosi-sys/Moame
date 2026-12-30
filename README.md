# BrickMania

A brick-breaking arcade game. Its front page is a floating tower of 120 bricks, and every star you earn turns one to gold. Every brick is a glazed tile, every hit rings like struck pottery, and the ball is an ember you can stoke.

**The twist is heat.** Breaking bricks fills a gauge. When it is full you choose the moment to spend it on **Mania**: six seconds in which the ball burns through everything, steel included, for double points.

**The skill is in the wrists.** Three moves, one button:

- **Strike.** Press as the ball lands. The next hit runs through every touching brick of the same glaze, so colour matters.
- **Perfect.** Strike from the middle of the paddle. The run doubles, and an *echo* ball leaves from the opposite side of the field for one flight.
- **Undercut.** The wall hangs from its top row. Cut a piece off and it falls, breaking what it lands on. Catch it for more.

## Play

```sh
npm start        # then open http://localhost:8080
```

Or build one self-contained file that opens with a double-click:

```sh
npm install && npm run build    # writes dist/brickmania.html
```

| | Mouse | Touch | Keyboard |
|---|---|---|---|
| Move | Move | Drag anywhere | Arrow keys or A / D |
| Launch, Mania | Click | Tap | Space, Enter or Up |
| Strike | Click as the ball lands | Flick up, or tap with a second finger | Space, Enter or Up |
| Pause | Pause button | Pause button | P or Escape |

Move the paddle as the ball lands and the shot will curve. Land it on the very middle of the paddle and its next hit is critical.

## Android app

`npm run apk` wraps the game in an Android app, `dist/brickmania.apk` (Android 8 or later). It works offline and asks for no permissions. `tools/apk.mjs` lists the packages it needs. The signing key is made on the first build and is not in git: keep a copy, because an update only installs over an app signed with the same key. Raise `version` in `package.json` for each update.

## What is in it

- **Classic:** 40 stages in five worlds, each with its own mechanics and a multi-phase boss
- **Endless, Challenge** (12 missions), **Time attack, Boss** (with a gauntlet) and **Experimental** (6 altered-physics walls)
- **Every day:** a wall of the day with streaks, four tasks and a reward shelf
- **Every week:** a competition with its own rules, ranked against five bots that really play the same wall
- **Every two weeks:** one of five events (Frostfall, Neon Overdrive, Treasure Hunt, Cosmic Frontier, Championship Season), each with its own mechanic, five stages, missions and a reward track
- **Duels:** a finished run becomes a short code; a friend enters it and plays the same wall against your score
- **Chaos Run:** twelve random walls and four bosses, choosing an ability after each stage
- **Daily Mystery:** a wall with one rule nobody tells you
- **A different place for every mode:** its own moving scenery, brick material, music, sounds and curtain, with surprises that only ever help
- Levels, 47 achievements, eight secrets, and a collection of 74 paddles, balls, shatter effects, arenas, portraits, frames and titles, all earned by playing
- 20 brick types, 14 power-ups, rotors, bumpers, portals, wind, gravity wells, darkness and sinking walls
- Stars, statistics and high scores
- Synthesised sound effects and adaptive music, with separate volumes

Progress is stored in the browser's `localStorage`, on that device only. Settings has a code for moving it to another browser. There is no server, so there are no online rankings or accounts; [docs/DESIGN.md](docs/DESIGN.md) says what those would need, and [docs/ROADMAP.md](docs/ROADMAP.md) tracks what is built and what is not.

## Development

See [CLAUDE.md](CLAUDE.md) for the code map, commands and conventions. Fonts are under the SIL Open Font License (`fonts/LICENSES.txt`).
