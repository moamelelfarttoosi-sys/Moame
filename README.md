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

Move the paddle as the ball lands and the shot will curve.

## What is in it

- **Classic:** 40 stages in five worlds, each with its own mechanics and a multi-phase boss
- **Endless, Challenge** (12 missions), **Time attack, Boss** (with a gauntlet) and **Experimental** (6 altered-physics walls)
- **Daily challenge:** one wall per date, the same for everyone, with streaks
- 15 brick types, 13 power-ups, rotors, bumpers, portals, wind, gravity wells, darkness and sinking walls
- Stars, 24 achievements, statistics, high scores, and shards to spend on paddle and ball glazes
- Synthesised sound effects and adaptive music, with separate volumes

Progress is stored in the browser's `localStorage`, on that device only.

## Development

See [CLAUDE.md](CLAUDE.md) for the code map, commands and conventions. Fonts are under the SIL Open Font License (`fonts/LICENSES.txt`).
