// House bots for the weekly competition. They really play: each runs the same
// wall and rules as the player, a few milliseconds at a time between frames.
import { STEP } from '../core/config.js';
import { BOTS } from '../data/weekly.js';
import { buildSession, resultOf, contestOf } from '../game/session.js';
import { makeBot } from '../game/bot.js';

const LONGEST = 600; // seconds of play before a bot is called off

export class Rivals {
  constructor(progress) {
    this.progress = progress;
    this.job = null;
  }

  // Returns true when a new score has come in.
  tick(week, ms) {
    const { house } = this.progress.data;
    if (this.job?.week !== week) this.job = null;
    if (!this.job) {
      const i = BOTS.findIndex((_, k) => house[`${week}:${k}`] === undefined);
      if (i < 0) return false;
      const session = buildSession({ mode: 'weekly', week });
      this.job = { week, i, session, step: makeBot(session.sim, BOTS[i]), n: 0 };
    }
    const { job } = this;
    const { sim } = job.session;
    const end = performance.now() + ms;
    while (sim.state === 'play' && job.n < LONGEST / STEP) {
      for (let k = 0; k < 40; k++) job.step();
      job.n += 40;
      sim.events.length = 0;
      if (performance.now() > end) return false;
    }
    house[`${week}:${job.i}`] = contestOf(week).value(resultOf(job.session)) ?? -1;
    this.job = null;
    this.progress.write();
    return true;
  }
}
