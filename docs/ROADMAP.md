# Roadmap

The product vision, checked against what the code does. An interface alone never counts.

- **Done:** works in play and is covered by a test
- **Partial:** the useful core works; what is missing is named
- **Not built**
- **Blocked:** needs infrastructure this project does not have

## Stage 1: Core fun

| Feature | Status | Notes |
| --- | --- | --- |
| Ball physics | Done | Steps of at most 3 units, so no tunnelling; capped speed; loops nudged; near-flat paths steepened |
| Paddle control: angle, spin | Done | |
| Strike, Perfect, edge save | Done | Mouse, keyboard, second finger, flick up |
| Combo with named steps | Done | Double to Legendary, each with a bonus, picture and sound |
| One-trip and chain bonuses | Done | |
| Chain bricks: powder, fuse, charged, prism, gilder, switch, lodestone, repeller | Done | Portals are part of the field, not bricks |
| Undercutting and falling bricks | Done | |
| Different break per material | Done | Special bricks break as glass, heavy or energy; plain ones as their universe's material, or as the chosen shatter effect |
| Power-ups | Done | 14, with opposites that cancel |
| Stages that teach one thing at a time | Done | The first seven |
| Colour layouts designed for glaze runs | Partial | Most walls are still horizontal stripes; few make colour a puzzle |
| Results with marks beaten, timing and advice | Done | Advice is a line of text; it does not start a suggested mode |
| Enjoyment, difficulty and sound judged by people | Not built | Only bots and screenshots so far |

## Stage 2: Discovery and variety

| Feature | Status | Notes |
| --- | --- | --- |
| Boss mode and gauntlet | Done | Five bosses and a hidden one |
| Environments with their own rule | Partial | Ice, wind, magnets, darkness, gravity, sinking walls. No underwater world or rotating temple |
| Chaos Run | Done | Twelve seeded walls, 21 abilities that stack and combine, saved between stages, shareable as a duel |
| Run bosses: Fortress, Core, Fracture, Overlord | Done | Each asks for something different |
| Daily Mystery with hints | Done | Seven rules that rotate. Someone who has met all seven will know what to look for |
| Secret rooms | Done | One in each district, behind a secret brick |
| Town map that changes as you play | Done | Lamps, road, light and bunting. Buildings are lit, not rebuilt |
| Perfect Run, One Ball | Partial | One-life missions only |

## Visual identity and surprises

| Feature | Status | Notes |
| --- | --- | --- |
| Each mode is its own place | Done | Nine universes in `js/data/universes.js`: scenery, brick material, break style, break sound, music, HUD and curtain. Weekly and event walls use the town's districts |
| Scenery with depth, light and reflections | Done | A shader for each of nine universes and ten versions of the town, with the drawn scenery as a stand-in |
| Scenery speed on real phones | Not built | Lowers its own resolution when frames are late; only tried on an emulated graphics card |
| Paddle follows the hand in the same frame | Done | Also in slow motion and while the picture is held |
| Living backdrops that react | Done | Combos, Perfect hits, chains, bosses, time left, rows climbed and progress |
| Endless changes as you climb | Done | Seven layers from the roofs to beyond the map |
| Time attack reacts to the clock | Done | Dial, gears, music tempo, stopped time |
| Chaos Run places | Partial | A new collage every stage. Ability combinations have their own bolts and words, not their own scenery |
| Boss entrances, lines, wear, destruction | Done | Ten bosses. One pattern of damage for all, painted over each |
| Surprises | Done | 17 in nine pools; never in competitions, mysteries or special missions |
| Hidden combinations | Done | Four corners, the giant powder ball, the kiln cat |
| Graded words: plain, rare, epic, legendary | Done | Slow motion for legendary only |
| Reward openings | Done | Pot, chest, level, secret and full set |
| Mode windows with live scenery | Done | Previews of the place, not of a game in progress |
| The Monument: a 3D tower that is your progress | Done | 120 bricks for 120 stars. Turns, takes hits, has a flat version without WebGL2 |
| One premium identity across menus, game art, app icon and share picture | Done | Tokens, wordmark, type, icons, palettes; a test keeps red out of the interface |
| Tower frame rate on real phones | Not built | Lowers its own resolution when frames are long; only tried on an emulated graphics card |
| Reduced motion and calm effects | Done | No curtains, waves, shake or slow motion |
| Look, sound and fairness judged by people | Not built | Screenshots, tests and bots only |

## Stage 3: Player identity

| Feature | Status | Notes |
| --- | --- | --- |
| Profile, levels, achievements, collection | Done | |
| Personal bests | Partial | Score per stage and four lifetime marks. No history over time |
| Mastery tracks | Not built | The figures they need are recorded |

## Stage 4: Social

| Feature | Status | Notes |
| --- | --- | --- |
| Duels by code, result picture | Done | Same wall, in turn |
| Weekly competition | Partial | Against labelled bots on the device |
| Ghosts | Not built | Needs recorded inputs; possible locally |
| Friends, teams, rankings of people, community goals | Blocked | Accounts and a server |

## Stage 5: Creative ecosystem

| Feature | Status | Notes |
| --- | --- | --- |
| Level editor with export and import | Not built | Possible locally; levels are already plain text |
| Browsing, rating and moderating shared levels | Blocked | A server and moderators |

## Stage 6: Live content

| Feature | Status | Notes |
| --- | --- | --- |
| Daily, weekly and fortnightly content from data | Done | Ships with the build |
| Content changed without a release | Blocked | A content service |
| Play figures for balancing | Partial | Kept on the device |

## Stage 7: Polish

| Feature | Status | Notes |
| --- | --- | --- |
| Keyboard, contrast, touch sizes, reduced motion, calm effects | Done | |
| Practice mode, difficulty help | Partial | Aim assist on the last bricks. Nothing to choose |
| Tried on real phones | Not built | Emulated sizes only |

## Pacing, measured

A slow-handed bot playing the 35 campaign stages without bosses, six runs each.

| | Before Stage 1 | Now, no Strikes | Now, 40% Strikes |
| --- | --- | --- | --- |
| Average time to clear | 99 s | 80 s | 58 s |
| Time spent on the last four bricks | 21 s | 12 s | 10 s |
| Time with nothing hit for 3 s | 31% | 25% | 24% |
