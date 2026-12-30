// Daily tasks. One is drawn from each category every day.
//   metric  a figure from runFacts() in js/meta/progress.js
//   how     'sum' adds up over the day, 'max' keeps the best single run
// Every task can be finished from the first stages onwards.
export const QUESTS = {
  skill: [
    { id: 'combo18', name: 'Keep it hot', about: 'Reach a combo of 18 in one run', metric: 'combo', how: 'max', n: 18 },
    { id: 'flawless', name: 'Safe hands', about: 'Win a run without losing a life', metric: 'flawless', how: 'sum', n: 1 },
    { id: 'crits', name: 'Dead centre', about: 'Land 5 critical hits', metric: 'crits', how: 'sum', n: 5 },
    { id: 'hoops', name: 'Ringer', about: 'Send a ball through 2 gold hoops', metric: 'hoops', how: 'sum', n: 2 },
    { id: 'manias', name: 'Hot hands', about: 'Trigger Mania 2 times', metric: 'manias', how: 'sum', n: 2 },
  ],
  progress: [
    { id: 'wins2', name: 'Two down', about: 'Win 2 runs in any mode', metric: 'wins', how: 'sum', n: 2 },
    { id: 'stars5', name: 'Star polish', about: 'Earn 5 stars, on new stages or old ones', metric: 'stars', how: 'sum', n: 5 },
    { id: 'wall', name: 'Wall of the day', about: "Clear today's daily wall", metric: 'dailyWin', how: 'sum', n: 1 },
    { id: 'classic', name: 'On the road', about: 'Clear 2 Classic stages', metric: 'classicWin', how: 'sum', n: 2 },
  ],
  collect: [
    { id: 'shards', name: 'Sweepings', about: 'Catch 15 shards', metric: 'shards', how: 'sum', n: 15 },
    { id: 'powers', name: 'Power hungry', about: 'Catch 8 power-ups', metric: 'powerups', how: 'sum', n: 8 },
    { id: 'special', name: 'Connoisseur', about: 'Break 20 special bricks', metric: 'specials', how: 'sum', n: 20 },
    { id: 'boom', name: 'Short fuse', about: 'Set off 10 explosions', metric: 'explosions', how: 'sum', n: 10 },
    { id: 'bricks', name: 'Day shift', about: 'Break 150 bricks', metric: 'bricks', how: 'sum', n: 150 },
  ],
  perform: [
    { id: 'score', name: 'Five figures', about: 'Score 10,000 in one run', metric: 'score', how: 'max', n: 10000 },
    { id: 'quick', name: 'Flash fire', about: 'Win a run in under 90 seconds', metric: 'quick', how: 'sum', n: 1 },
    { id: 'thrift', name: 'Make it count', about: 'Win with 3 bricks broken per paddle touch', metric: 'perTouch', how: 'max', n: 3 },
    { id: 'boards', name: 'Beat the clock', about: 'Clear 1 wall in Time attack', metric: 'timeBoards', how: 'max', n: 1 },
  ],
};
export const QUEST_LABEL = { skill: 'Skill', progress: 'Progress', collect: 'Collection', perform: 'Performance' };
export const QUEST_PAY = { shards: 20, xp: 80 };
export const ALL_DONE_PAY = { shards: 50, xp: 120 };

// The seven-day reward shelf. Missing a day never moves you back.
export const CALENDAR = [{ shards: 20 }, { shards: 30 }, { xp: 150 }, { shards: 40 }, { shards: 50 }, { xp: 300 }, { shards: 150, item: 'f-week' }];
