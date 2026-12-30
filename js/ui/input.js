// Mouse, touch and keyboard, reduced to: paddle target, direction, one action.
import { W } from '../core/config.js';

export class Input {
  constructor(stage, app) {
    this.keys = new Set();
    let drag = null;
    const isControl = e => e.target.closest?.('button');

    stage.addEventListener('pointerdown', e => {
      if (isControl(e) || !app.playing) return;
      if (e.pointerType === 'mouse') {
        if (e.button === 0) app.act();
        return;
      }
      // A second finger acts at once, so a Strike can be timed without letting go.
      if (drag) {
        app.act();
        return;
      }
      drag = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, t: e.timeStamp, fy: e.clientY, ft: e.timeStamp, flicked: false };
    });
    window.addEventListener('pointermove', e => {
      if (!app.playing) return;
      const { fx, fw } = app.layout;
      if (e.pointerType === 'mouse') app.sim.setTarget(((e.clientX - fx) / fw) * W);
      else if (drag?.id === e.pointerId) {
        // Dragging is relative, so a thumb never has to cover the paddle.
        const d = ((e.clientX - drag.x) / fw) * W * app.save.data.settings.sens;
        drag.x = e.clientX;
        app.nudge(d);
        // A quick flick upwards is the one-thumb way to press.
        if (e.timeStamp - drag.ft > 110 || e.clientY > drag.fy) {
          if (e.clientY > drag.fy) drag.flicked = false;
          drag.fy = e.clientY;
          drag.ft = e.timeStamp;
        } else if (!drag.flicked && drag.fy - e.clientY > 24) {
          drag.flicked = true;
          app.act();
        }
      }
    });
    const end = e => {
      if (drag?.id !== e.pointerId) return;
      const tap = !drag.flicked && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 12 && e.timeStamp - drag.t < 280;
      drag = null;
      if (tap && e.type === 'pointerup' && app.playing) app.act();
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    stage.addEventListener('contextmenu', e => e.preventDefault());

    const LEFT = ['ArrowLeft', 'KeyA'];
    const RIGHT = ['ArrowRight', 'KeyD'];
    window.addEventListener('keydown', e => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat) app.escape(e.code);
        return;
      }
      if (!app.playing) return;
      if (LEFT.includes(e.code) || RIGHT.includes(e.code)) {
        this.keys.add(e.code);
        this.apply(app);
        e.preventDefault();
      } else if (['Space', 'Enter', 'ArrowUp'].includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) app.act();
      }
    });
    window.addEventListener('keyup', e => {
      this.keys.delete(e.code);
      if (app.sim) this.apply(app);
      if (app.playing && e.code === 'Space') e.preventDefault(); // do not click a focused button
    });
    this.dir = () => +RIGHT.some(k => this.keys.has(k)) - +LEFT.some(k => this.keys.has(k));
    this.cancel = () => {
      drag = null;
      this.keys.clear();
      app.sim?.setKeys(0);
    };
  }

  apply(app) {
    app.sim.setKeys(this.dir());
  }
}
