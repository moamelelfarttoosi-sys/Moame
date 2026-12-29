# Design notes

How the interface and the reward systems fit together, and what is deliberately missing.

## Navigation

Five places, always one press away: a bar along the bottom under 700px, part of the header above that.

| Place | Holds | Pages in `js/ui` |
| --- | --- | --- |
| Home | the next thing to play, today's tasks, reward shelf, current event | `home`, `daily` |
| Play | the six modes and their stages, field guide | `modes`, `stages`, `missions`, `bosses`, `lab`, `guide` |
| Events | the current event: stages, reward track, missions, what is next | `events` |
| Compete | weekly competition, duels, your records | `ranks`, `duels`, `records` |
| Profile | overview, achievements, collection, statistics | `profile`, `achievements`, `collection`, `stats` |

A run returns to the page it was started from. Settings opens from the header or from pause.

The large button on Home is chosen by `heroFor` in `js/ui/hub.js`: the campaign first; after a win today, the daily wall, then the next event stage, then the weekly competition.

## Visual system

The town makes ceramics, so every control is a glazed brick: a lit top edge, a dark lower lip, and it moves down when pressed.

- **Tokens** (`css/tokens.css`): surfaces, glazes, meaning colours, type sizes, spacing, corners, depth, motion.
- **Components** (`css/components.css`): the markup for each comes from `js/ui/kit.js`.
- **Pictures** (`js/ui/art.js`): `<canvas data-art="kind" data-id="…">`, painted by `paintArt` with the same drawing code as the game, so an icon always matches the real thing.
- **Type:** Bowlby One for names and large figures, Outfit for everything else.
- **Rarity** is told by the word and by one to four marks, never by colour alone.

Rules the browser tests check: text contrast of 4.5:1 (3:1 when large), touch targets at least 44px high, a visible focus ring, every control reachable by Tab, and no overflow at ten sizes from 320×568 to 1920×1080. `prefers-reduced-motion` stops menu animation.

Small rewards show a line at the top. A dialog opens only for a new piece, a level, an achievement or the daily shelf.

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
