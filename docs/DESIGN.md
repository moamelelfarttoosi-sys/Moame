# Design notes

How the interface and the reward systems fit together, and what is deliberately missing.

## How play works

One button does everything, so skill lies in when and where it is pressed. The rules are in `js/game/sim.js`, the numbers in `js/core/config.js`.

| Move | Rule | Why it is there |
| --- | --- | --- |
| Strike | Press up to 0.16 s before the bounce or 0.07 s after. The next hit spreads to 5 more touching clay bricks of its colour, or does +1 damage to anything else. With six bricks or fewer left it also seeks one out | Gives every return a decision and makes colour part of aiming |
| Missed press | No second press for 0.3 s | Mashing must not beat timing |
| Perfect and echo | A Strike within 24% of the middle: 11 more bricks, +2 damage, and a mirrored ball for one flight that cannot cost a life | Rewards placing as well as timing; symmetrical walls make the echo predictable |
| Undercut | A piece no longer joined to its top row, or to steel, falls. More than 18 bricks settle instead | Turns the wall into something to take apart, and clears stragglers |
| Edge save | Returning off the outer 16% pays points and heat | The risky catch is worth something |
| One trip | Six or more bricks between two returns pay `5 × n²`, up to 30 | Rewards sending the ball where it will stay |
| Combo | Six bricks per multiplier step, named Double, Triple, Super, Mega, Legendary | A Strike keeps the combo alive across empty air |

The paddle is where the hand is, in the same frame: no smoothing, and it turns in one step. Slow motion and held pictures slow the ball, never the hand (`Sim.steer`). A drag moves it 1.8 times as far as the finger, and the setting goes from 0.8 to 3. Keys move at once, gather speed and stop dead. It leans into its movement, lunges on a press and springs back.

The paddle's rim lights while a press would count. Players with fewer than three Strikes also see the words. Stages 1 to 7 introduce angle, Strike, powder, Mania, undercutting, Perfect and the switch, one each.

Feedback order: the ball, drops and hazards are always drawn above banners, and points earned close together add up in one figure.

## Navigation

Five places, always one press away: a floating dock under 700px, part of the header above that. The light over the current place slides to the next one.

| Place | Holds | Pages in `js/ui` |
| --- | --- | --- |
| Home | the next thing to play, today's tasks, reward shelf, current event | `home`, `daily` |
| Play | a gallery of the eight modes, their stages, field guide | `modes`, `stages`, `missions`, `bosses`, `lab`, `guide` |
| Events | the current event: stages, reward track, missions, what is next | `events` |
| Compete | weekly competition, duels, your records | `ranks`, `duels`, `records` |
| Profile | overview, achievements, collection, statistics | `profile`, `achievements`, `collection`, `stats` |

A run returns to the page it was started from. Settings opens from the header or from pause.

The large button on Home is chosen by `heroFor` in `js/ui/hub.js`: the campaign first; after a win today, the daily wall, then the next event stage, then the weekly competition.

## Visual system

The identity is gilt, titanium and obsidian over black water.

- **The Monument** (`js/render/monument.js`) is the emblem and the backdrop of the menus: a floating tower drawn in real time with WebGL2. It has 120 bricks because the campaign has 120 stars: five tiers are the districts, the eight bricks of a course are the stages, and the three courses are the stars. A star gilds its brick, so the tower is the player's progress. Drag turns it, a tap sends the ball at a brick, and ten in a row finds a secret. Each menu page sees it from another side. Without WebGL2 the same bricks are painted flat.
- **Cost.** The picture has a pixel budget, runs at half rate behind other pages, stops during play, and halves its budget if frames are long.
- **Champagne** means "yours to take or play". It is not used as decoration on things that do nothing. Red is not an interface colour: danger is amber and errors are peach.
- **Controls** are machined plates: a hairline of light on the top edge, tight corners, and they sink when pressed. Play is the one gilded brick, with the ball in its socket and a highlight that follows the pointer.
- **Windows.** A mode is chosen through a window onto its place, in its own accent (`.m-*` in the tokens). On a wide screen they stand side by side and the one looked at opens. The same accent marks the mode's own pages.
- **Motion** says where things come from: the bricks arrive, the core lights, the name locks along its mortar line, then Play rises. Buttons work from the first frame. After that, pages rise 18px, the camera moves round the tower, and only prizes bounce.

- **Tokens** (`css/tokens.css`): surfaces, metals, meaning colours, mode accents, type sizes, spacing, corners, depth, motion.
- **Components** (`css/components.css`): the markup for each comes from `js/ui/kit.js`.
- **Pictures** (`js/ui/art.js`): `<canvas data-art="kind" data-id="…">`, painted by `paintArt` with the same drawing code as the game, so an icon always matches the real thing.
- **Type:** Big Shoulders for names and large figures, Instrument Sans for everything else. The name itself is drawn from outlines in `js/ui/wordmark.js`.
- **Rarity** is told by the word and by one to four marks, never by colour alone.

Rules the browser tests check: no red in the interface, text contrast of 4.5:1 (3:1 when large), touch targets at least 44px high, a visible focus ring, every control reachable by Tab, and no overflow at ten sizes from 320×568 to 1920×1080. `prefers-reduced-motion` stops menu animation.

Small rewards show a line at the top. A dialog opens only for a new piece, a level, an achievement or the daily shelf.

### Places

Each mode is a universe. `js/data/universes.js` names its colours, brick material, break style, voice and curtain; `js/render/universes.js` paints it; `css/universes.css` dresses its HUD.

| Place | Mode | Bricks | What it reacts to |
| --- | --- | --- | --- |
| The town, ten palettes | Classic, events, weekly | Glazed clay | Heat, combos |
| The Ascent | Endless | Cut stone | Rows climbed |
| The Clockwork | Time attack | Brass and enamel | Time left |
| The Paper Carnival | Chaos Run | Torn paper | A new collage each stage |
| The Theatre | Every boss | Onyx | The boss, the crowd's mood |
| The Drawing Office | Challenge | Blueprint | Progress |
| The Phosphor Lab | Experimental | Lit screen | Combo |
| The Glass Chapel | Daily wall | Stained glass | Progress lights the window |
| The Fortune Teller's Tent | Daily Mystery | Card backs | Watches the ball; opens when the secret is out |

The scenery is one fragment shader for each universe (`js/render/vista.js`): sky, land in depth, light in the air and usually water that returns it. The town has ten versions, one for each district and event. It works out at most 560,000 pixels a picture and steps down to 300,000 and 150,000 when frames come late. Without WebGL2, or when a processor emulates it, or if the lightest step is still too slow, the drawn scenery in `universes.js` takes over. Over the shader the field is smoked glass at 60%, so the place shows behind the ball.

Three canvases are stacked: the scenery (about 30 pictures a second, fewer on a slow machine), the frame and ground of the field (painted once), and the field itself. The ground covers 82% of the drawn scenery, so the ball and bricks always stand out. Plain bricks keep their six colours in every material, because colour matters to play.

### Surprises

`js/game/surprises.js` holds them, with one pool per mode. The first comes after at least twelve seconds of play, the next at least twenty-four seconds later, and never the same one twice running. A surprise may help and may never cost anything: no lost points, balls or time. Third-star scores are measured without them. Weekly competitions, mysteries and missions with a special goal have none.

Hidden combinations are in the same file. The game does not explain them beyond the hint on the secrets page.

## Reward systems

All rules are in `js/meta/progress.js`; screens only read from it and call it.

- **Daily tasks:** one from each of four categories, drawn from the date.
- **Reward shelf:** seven days. Missing a day does not reset it.
- **Events:** five, two weeks each, in rotation. Progress is kept until the event returns.
- **Weekly competition:** five contests in rotation, against bots that play the same seeded wall on the device.
- Finished but unclaimed tasks and competition rewards are paid when the day or week ends.
- Cosmetic pieces never affect play, and nothing costs real money.

## Not included, and what it would need

There is no server, so these are absent rather than imitated:

| Feature | Needs |
| --- | --- |
| Rankings against other people | A score service that replays or otherwise checks runs. `Sim` is deterministic for a seed and its inputs, but inputs are not recorded yet. `Progress.standing` is where other players' rows would join |
| Accounts and progress on several devices | Sign-in and storage. `Save` takes any object with `getItem` and `setItem`; the backup code moves progress by hand until then |
| Friends, teams, live matches | Accounts, plus a real-time service for matches. Duel codes cover playing the same wall in turn |
| Notifications outside the game | A push service and the player's permission |

A duel code carries the wall, a score and a name. Its checksum catches typing mistakes, not cheating.

Play figures under Profile, Statistics (win rate by mode, stages lost most often, runs left early) stay in the browser. They are meant for judging difficulty.
