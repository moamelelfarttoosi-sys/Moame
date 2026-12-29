# BrickMania

A brick-breaking arcade game set in a town of ceramic kilns. Every brick is a glazed tile, every hit rings like struck pottery, and the ball is an ember you can stoke.

**The twist is heat.** Breaking bricks fills a gauge. When it is full you choose the moment to spend it on **Mania**: six seconds in which the ball burns through everything, steel included, for double points.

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
| Launch, release, Mania | Click | Tap | Space, Enter or Up |
| Pause | Pause button | Pause button | P or Escape |

Move the paddle as the ball lands and the shot will curve. Land it on the very middle of the paddle and its next hit is critical.

## What is in it

- **Classic:** 40 stages in five worlds, each with its own mechanics and a multi-phase boss
- **Endless, Challenge** (12 missions), **Time attack, Boss** (with a gauntlet) and **Experimental** (6 altered-physics walls)
- **Every day:** a wall of the day with streaks, four tasks and a reward shelf
- **Every week:** a competition with its own rules, ranked against five bots that really play the same wall
- **Every two weeks:** one of five events (Frostfall, Neon Overdrive, Treasure Hunt, Cosmic Frontier, Championship Season), each with its own mechanic, five stages, missions and a reward track
- **Duels:** a finished run becomes a short code; a friend enters it and plays the same wall against your score
- Levels, 36 achievements, four secrets, and a collection of 66 paddles, balls, shatter effects, arenas, portraits, frames and titles, all earned by playing
- 17 brick types, 14 power-ups, rotors, bumpers, portals, wind, gravity wells, darkness and sinking walls
- Stars, statistics and high scores
- Synthesised sound effects and adaptive music, with separate volumes

Progress is stored in the browser's `localStorage`, on that device only. Settings has a code for moving it to another browser. There is no server, so there are no online rankings or accounts; [docs/DESIGN.md](docs/DESIGN.md) says what those would need.

## Development

See [CLAUDE.md](CLAUDE.md) for the code map, commands and conventions. Fonts are under the SIL Open Font License (`fonts/LICENSES.txt`).
