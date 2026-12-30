# CLAUDE.md

Guidance for AI assistants (Claude Code and others) working in this repository.

## 1. Project overview

- **Name:** BrickMania (repository: Moame)
- **Purpose:** a brick-breaking arcade game for the browser, for desktop, tablet and phone.
- **Stack:** plain ES modules, Canvas 2D, Web Audio and DOM. No runtime dependencies. `esbuild` is the only dev dependency, used for the single-file build.

## 2. Repository structure

```
index.html          page shell: canvases, HUD, header, screen container, dialog
css/                style.css imports tokens, base, components, screens, play, universes
docs/DESIGN.md      how play works, navigation, visual system, reward systems, what is not included
docs/ROADMAP.md     checklist against the product vision: what is built, partly built, missing or blocked
android/            the Android app around the build: manifest, icon, two Java classes
fonts/              Big Shoulders Display and Instrument Sans (OFL), served locally
js/main.js          App: loop, navigation, dialogs, claims, layout, current run
js/core/            constants, collision primitives, seeded RNG, save data
js/data/            content: levels, secret rooms, pars, modes, run abilities, mysteries, bricks, power-ups, daily tasks, weekly contests, events, items, achievements, universes, boss lines
js/game/sim.js      the simulation (no DOM, audio or clock access)
js/game/boss.js     boss definitions and attacks
js/game/chaos.js    Chaos Run: stages, offers and the saved run
js/game/surprises.js  unexpected events, one pool per mode, and hidden combinations
js/game/session.js  mode spec -> Sim config; finished Sim -> result
js/game/bot.js      automatic player: weekly rivals and tests
js/meta/            dates, levels, progress rules and claims, results advice, duel codes, weekly rivals
js/render/          renderer, spectacle (big words, guests, boss damage), sprites, materials, particles, bosses, vista (a shader for each place), universes (the scenery's state, and the drawn stand-in for vista), scene (town backdrop, field frame), monument (the WebGL2 tower behind the menus)
js/audio/audio.js   synthesised effects and the music sequencer
js/ui/              kit (components), wordmark, art, hub and screens (pages, dialogs), HUD, input, preview, share picture
tests/              node tests, helpers, browser tests
tools/              dev server, single-file build, Android build, par measurement
```

## 3. Development workflow

Needs Node 22 or later.

| Task | Command |
| --- | --- |
| Install (build only) | `npm install` |
| Run / dev | `npm start` (port 8080, or `PORT`) |
| Unit and content tests | `npm test` |
| Browser tests | `npm run e2e` (needs Playwright with Chromium) |
| Browser tests on the build | `npm run build && npm run e2e -- dist` |
| Build | `npm run build` (writes `dist/brickmania.html`, git-ignored) |
| Android app | `npm run apk` (writes `dist/brickmania.apk`; needs the packages named in `tools/apk.mjs`) |
| Re-measure third-star scores | `node tools/pars.mjs > js/data/pars.js` |

There is no linter, formatter or type-checker.

## 4. Conventions

- **Keep `Sim` pure.** It runs at a fixed 120 Hz step, takes input through `setTarget`, `setKeys` and `action`, and reports through `events`. Effects and sounds belong in `Renderer.handle` and `AudioEngine.sound`, keyed by event name.
- **A restart is a new `Sim`.** Never reset one in place.
- **Reward rules live in `js/meta/progress.js`.** Screens are functions that return HTML and never change data. Buttons describe what they do in `data-go`, `data-play`, `data-claim`, `data-act`, `data-flip` or `data-set`, and `js/main.js` acts on it.
- Days are local `YYYY-MM-DD` strings; use `js/meta/dates.js` for arithmetic.
- Colours, sizes and durations come from `css/tokens.css`. Champagne means something to take or play. Red is not used in the interface; a browser test checks it.
- The Monument has one brick for each campaign star. If the number of stages changes, change its tiers and courses too.
- Never show invented players or rankings: bots are labelled as bots.
- A mode's look and sound come from its universe in `js/data/universes.js`. A new mode needs an entry there and a line in `HOME`.
- A surprise may only help the player. It needs a test of its trigger and its outcome.
- Animations hidden at rest: the base CSS state is always the finished one, because reduced motion turns every animation off.
- In the Android app the page talks to the phone through `window.BrickApp` (`leave`, `save`, `share`, `copy`), and the phone calls `brickmania.back()`. Never commit the signing key.
- The paddle never lags the hand: movement goes through `Sim.steer`, which the page also calls while the world is slowed or held.
- Scenery shaders must hold on strict phone drivers: use `S`, `sq` and `pw` from `js/render/vista.js`, not `smoothstep` with reversed edges or `pow` of a value that may be negative.
- Use `sim.rng`, not `Math.random`, for anything that affects play.
- The playfield is always 720 × 960 logical units; only the renderer knows about pixels.
- Level rows are 12 characters, or 6 that are mirrored. Codes are in `js/data/bricks.js`.
- After changing levels, scoring or physics, run `npm test` (the bot must still clear everything) and re-measure pars.
- Mark a feature done in `docs/ROADMAP.md` only when it works in play and has a test, and update the file with the change.
- Save data is merged over `defaults()` in `js/core/save.js`. Add new fields there and keep existing keys, so old saves still load. If a field changes meaning, raise `VERSION` and extend `migrate`.
- Two-space indent, single quotes, semicolons. Comments explain why.

## 5. Git & contribution workflow

- Use clear, descriptive commit messages (imperative mood, e.g. "Add user model").
- Do not open a pull request unless explicitly asked.
- Keep this file current: when you change structure, commands or conventions, update the relevant section in the same commit.

## 6. Notes for AI assistants

- **Verify before documenting.** This file must describe what is actually in the repo.
- **Don't invent.** Never add commands, paths or conventions you haven't confirmed exist.
