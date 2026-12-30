// The Monument: the game's emblem and the backdrop of the menus. A tower of 120
// bricks floats over dark water, one brick for every star in the campaign:
// five tiers for the five districts, eight bricks a course for the eight
// stages, three courses for the three stars. A brick is gilded once its star
// is earned. A ball circles it and knocks bricks loose; tapping aims the ball.
//
// Drawn with WebGL2 and no library. Without it, the same bricks are painted as
// flat quads on a 2D canvas. All sizes are in brick lengths.
import { makeRng } from '../core/rng.js';

const TAU = Math.PI * 2;
const { sin, cos, min, max, abs, hypot, exp } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3;

export const TIERS = 5;
const BH = 0.4; // brick height
const COURSE = BH + 0.035;
const TIER = COURSE * 3 + 0.34;
const WATER = -4.15;
const BASE = -(TIER * TIERS) / 2 + 0.1;
const STRIDE = 12; // floats per instance: position, yaw, half size, pitch, material, gilt, glow, roll
const MAX = 260;
const PLAIN = 0;
const METAL = 1;
const GOLD = 2;
const LIGHT = 3;
const FAR = 4;

// Where the camera stands for each page. x and y slide the tower on screen, in
// half screens; `tall` replaces values on an upright window.
const VIEWS = {
  home: { yaw: 0.55, up: 0.9, dist: 26, look: 0.1, x: 0.4, y: 0.02, tall: { x: 0, y: 0.095, dist: 45 } },
  modes: { yaw: 1.7, up: -1.6, dist: 13, look: 1.4, x: 0.5, y: 0, tall: { x: 0.35, y: 0 } },
  events: { yaw: 2.7, up: 4.6, dist: 13, look: 2.4, x: -0.4, y: 0, tall: { x: -0.2 } },
  ranks: { yaw: 3.8, up: 1.2, dist: 11, look: 3.1, x: 0.45, y: 0, tall: { x: 0.2 } },
  profile: { yaw: 5, up: -2.4, dist: 12, look: -1.6, x: -0.45, y: 0, tall: { x: -0.25 } },
};

const VERT = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n;
layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 c;
uniform mat4 vp; uniform float flip;
out vec3 wp, wn, lp, ln, hs; out vec4 m; flat out mat3 rot;
void main() {
  float cy = cos(a.w), sy = sin(a.w), cp = cos(b.w), sp = sin(b.w), cr = cos(c.w), sr = sin(c.w);
  mat3 Y = mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy), P = mat3(1., 0., 0., 0., cp, sp, 0., -sp, cp), R = mat3(cr, sr, 0., -sr, cr, 0., 0., 0., 1.);
  rot = Y * P * R; hs = b.xyz; lp = p * hs; ln = n; m = vec4(c.xyz, fract(sin(dot(b.xyz + a.yyw, vec3(12.9, 78.2, 37.7))) * 4375.5));
  wp = rot * lp + a.xyz; wn = rot * n;
  vec4 q = vec4(wp, 1.); if (flip > .5) q.y = 2. * ${WATER.toFixed(2)} - q.y;
  gl_Position = vp * q;
}`;
// A studio at night: one warm softbox, one cold strip, and the light inside the tower.
const FRAG = `#version 300 es
precision highp float;
in vec3 wp, wn, lp, ln, hs; in vec4 m; flat in mat3 rot;
uniform vec3 eye, ball; uniform float t, core, wave, flip; out vec4 o;
vec3 film(vec3 c) { c *= 1.05; return pow(clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.), vec3(.4545)); }
vec3 env(vec3 r, float k) {
  vec3 e = mix(vec3(.004, .006, .011), vec3(.050, .072, .125), smoothstep(-.5, 1., r.y));
  float key = dot(r, normalize(vec3(sin(t * .05) * .4 - .75, .62, .62)));
  e += vec3(2.5, 2.05, 1.5) * smoothstep(.62 - k, 1.02, key) * smoothstep(.62 - k, 1.02, key);
  float az = r.x * cos(t * .07) + r.z * sin(t * .07);
  e += vec3(.50, .60, .80) * smoothstep(.16 + k * .4, 0., abs(az - .72)) * smoothstep(-.9, .2, r.y) * .8;
  e += vec3(.60, .46, .28) * smoothstep(.12 + k * .3, 0., abs(r.y + .04)) * .28;
  return e;
}
void main() {
  if (flip > .5 && wp.y < ${WATER.toFixed(2)}) discard;
  vec3 d = hs - abs(lp), s = sign(lp), e = vec3(0.); float w = .045;
  vec3 off = 1. - abs(ln);
  e = off * s * smoothstep(vec3(w), vec3(0.), d);
  vec3 n = normalize(rot * (ln + e * .85));
  vec3 v = normalize(eye - wp), r = reflect(-v, n);
  float fr = pow(1. - max(dot(n, v), 0.), 5.), mat = m.x;
  if (mat > 3.5) { // far monoliths, lost in the haze
    float h = smoothstep(-4.2, 9., wp.y); vec3 f = mix(vec3(.0165, .0225, .038), vec3(.0050, .0070, .0125), h) * (flip > .5 ? .45 : 1.);
    o = vec4(film(f * (.72 + .7 * max(dot(n, vec3(-.6, .3, .5)), 0.))), 1.); return;
  }
  if (mat > 2.5) { o = vec4(film(vec3(5.2, 3.3, 1.75) * core), 1.); return; }
  float grain = sin(lp.x * 210. + m.w * 40.) * sin(lp.x * 73. + m.w * 9.) * step(.5, abs(ln.y) + abs(ln.z));
  vec3 gold = vec3(1.0, .66, .30), tit = vec3(.52, .58, .68);
  float g = clamp(max(m.y, wave * exp(-abs(wp.y - (wave * 12. - 6.)) * 1.4)), 0., 1.);
  vec3 f0 = mat < .5 ? vec3(.055, .064, .085) : mat < 1.5 ? tit : gold; float k = mat < .5 ? .10 : .22;
  f0 = mix(f0, gold, g); k = mix(k, .20, g); float metal = mat < .5 ? g : 1.;
  k += .03 * m.w; r = normalize(r + (rot * vec3(0., grain * .035, 0.)) * metal + vec3(wp.x, wp.y * .5, wp.z) * .15 + rot * (lp / hs) * vec3(.16, .13, .16));
  vec3 c = env(r, k) * (f0 + (1. - f0) * fr * .55);
  c += mix(vec3(.020, .026, .042), f0 * .05, metal) * (.35 + .65 * max(dot(n, normalize(vec3(-.7, .6, .6))), 0.));
  // The core: warm light on whatever faces the axis or an open gap.
  vec3 ax = vec3(-wp.x, 0., -wp.z); float ad = length(ax); ax /= max(ad, .01);
  float leak = max(dot(n, ax), 0.) * 1.5 + max(abs(n.y) - .55, 0.) * .75 * smoothstep(2., .6, ad);
  c += (f0 * .7 + .12) * vec3(1.6, 1.08, .56) * leak * core * 1.25 / (1. + ad * ad * .55);
  vec3 L = ball - wp; float ld = dot(L, L); c += (f0 * .8 + .10) * vec3(1.5, 1.2, .85) * max(dot(n, normalize(L)), 0.) * 1.5 / (.45 + ld);
  c += vec3(1.4, 1.02, .55) * m.z; // struck
  float edge = min(min(d.x + 9. * abs(ln.x), d.y + 9. * abs(ln.y)), d.z + 9. * abs(ln.z)); c *= .55 + .45 * smoothstep(0., .05, edge + .012);
  c *= .42 + .75 * smoothstep(-5., 4., wp.y);
  o = vec4(film(c), 1.);
  if (flip < .5 && o.r > 2.) o = vec4(1.);
}`;
const QUAD = `#version 300 es
out vec2 q; void main() { q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; q = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(q, 0.9999, 1.); }`;
// Night sky above the horizon; below it, water that repeats the scene.
const BACK = `#version 300 es
precision highp float; in vec2 q; out vec4 o;
uniform sampler2D mir; uniform mat4 vp; uniform vec3 eye, right, upv, fwd; uniform vec2 tanf, shift; uniform float t, core;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 film(vec3 c) { c *= 1.05; return pow(clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.), vec3(.4545)); }
void main() {
  vec3 d = normalize(fwd + right * (q.x - shift.x) * tanf.x + upv * (q.y - shift.y) * tanf.y);
  vec3 to = normalize(vec3(0., -.5, 0.) - eye); vec2 fl = normalize(to.xz); float side = d.x * fl.y - d.z * fl.x;
  float y = d.y;
  vec3 sky = mix(vec3(.0165, .0225, .038), vec3(.0022, .0031, .0060), smoothstep(-.03, .34, y));
  sky += vec3(.060, .038, .018) * exp(-side * side * 30.) * exp(-abs(y - .03) * 9.) * core;
  float beam = pow(max(0., sin(side * 9. + t * .06)), 6.) * .5 + pow(max(0., sin(side * 17. - t * .045 + 1.3)), 8.) * .35;
  sky += vec3(.009, .012, .019) * beam * smoothstep(-.02, .3, y) * smoothstep(.75, .1, y);
  vec3 c = sky;
  if (y < 0.) {
    float k = (${WATER.toFixed(2)} - eye.y) / y; vec3 w = eye + d * k; float far = exp(-k * .022);
    float rip = sin(w.x * 2.1 + w.z * 3.3 + t * .7) * .5 + sin(w.x * -3.7 + w.z * 1.9 - t * .9) * .3 + sin(w.z * 7.3 + t * 1.1) * .2;
    vec2 uv = q * .5 + .5; uv += vec2(rip * .006, rip * .012) * far;
    vec3 m = (texture(mir, uv).rgb * .4 + texture(mir, uv + vec2(0., .010)).rgb * .3 + texture(mir, uv - vec2(.003, .012)).rgb * .3);
    vec3 deep = vec3(.0018, .0026, .0052); float fres = pow(1. + d.y, 4.);
    c = mix(deep, sky, clamp(fres * .9, 0., 1.)) + m * m * (.34 + .2 * fres) * (1. + rip * .25);
    float ring = length(w.xz); c += vec3(.10, .064, .030) * core * exp(-ring * .55) * (.8 + .3 * rip);
  }
  float vig = 1. - .34 * dot(q * vec2(.55, .62), q * vec2(.55, .62)); c *= vig;
  o = vec4(film(c) + (h(gl_FragCoord.xy + t) - .5) / 160., 1.);
}`;
const PVERT = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 vp; uniform float px; out vec4 c;
void main() { gl_Position = vp * vec4(a.xyz, 1.); gl_PointSize = clamp(a.w * px / gl_Position.w, 1., 512.); c = b; }`;
const PFRAG = `#version 300 es
precision mediump float; in vec4 c; out vec4 o;
void main() { float r = length(gl_PointCoord - .5) * 2.; float g = max(0., 1. - r); o = vec4(c.rgb * c.a * (g * g * g + smoothstep(.22, .1, r) * .5 * step(.5, c.a)), 1.); }`;

const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const norm = v => { const l = hypot(...v) || 1; return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export class Monument {
  constructor(canvas) {
    this.canvas = canvas;
    this.rng = makeRng(20);
    this.t = 0;
    this.age = 0; // since the entrance began
    this.lag = 0;
    this.every = 1; // draw one frame in this many
    this.calm = false; // reduced motion: everything in place, nothing flying
    this.w = 0;
    this.core = 0;
    this.shock = 0;
    this.rally = 0; // taps in a row that sent the ball to a brick
    this.view = { ...VIEWS.home };
    this.name = 'home';
    this.drag = 0;
    this.spin = 0; // what is left of a drag
    this.lean = [0, 0];
    this.aim = [0, 0]; // where the pointer is, -1 to 1
    this.data = new Float32Array(MAX * STRIDE);
    this.dots = new Float32Array(400 * 8);
    this.sparks = [];
    this.trail = [];
    this.build();
    this.ball = { x: 3, y: 0, z: 0, k: 0, from: [3.4, 1, 1], to: null, aim: -1, wait: 1.6 };
    this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
    if (this.gl) {
      this.compile();
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
      canvas.addEventListener('webglcontextrestored', () => { this.compile(); this.lost = false; this.mirror = null; });
    } else this.g = canvas.getContext('2d');
  }

  // Bricks are laid round a square, each side covering the next one's end, and
  // every course turns the other way, as a mason would.
  build() {
    this.bricks = [];
    for (let tier = 0; tier < TIERS; tier++) {
      const r = [1.24, 1.13, 1.02, 1.1, 0.94][tier];
      for (let star = 0; star < 3; star++) {
        for (let stage = 0; stage < 8; stage++) {
          const side = stage >> 1;
          const hand = star % 2 ? -1 : 1;
          const along = ((stage % 2) - 0.75) * 1.0 * hand * r;
          const a = (side * TAU) / 4;
          this.bricks.push({
            tier, stage, star, half: [0.485 * r, BH / 2, 0.24 * r], rest: this.rng.range(-0.035, 0.045), yaw: a, lx: along * cos(a) + r * sin(a), lz: -along * sin(a) + r * cos(a),
            y: BASE + tier * TIER + star * COURSE + BH / 2, mat: (stage * 7 + star * 5 + tier * 3) % 9 < 2 ? METAL : PLAIN,
            gilt: 0, want: 0, out: 0, vel: 0, glow: 0, tilt: 0, late: 0.12 + tier * 0.2 + star * 0.07 + this.rng.next() * 0.12,
            sx: this.rng.range(-7, 7), sy: this.rng.range(-3, 6), sz: this.rng.range(-7, 3), spin: this.rng.range(-5, 5),
          });
        }
      }
    }
    // Loose stones hang around the tower; monoliths stand in the
    // distance, always farther out than the camera or one could block the view.
    this.loose = Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * TAU + this.rng.range(-0.2, 0.2); const r = this.rng.range(2.7, 5.6); const s = this.rng.range(0.22, 0.72); return { a, r, y: this.rng.range(-3.2, 4.6), half: [0.48 * s, 0.2 * s, 0.24 * s], mat: i % 5 === 0 ? GOLD : i % 3 === 0 ? METAL : PLAIN, f: this.rng.range(0.2, 0.6), p: this.rng.range(0, 6) }; });
    this.far = Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * TAU + this.rng.range(-0.16, 0.16); const r = this.rng.range(62, 92); return { x: sin(a) * r, z: cos(a) * r, h: this.rng.range(8, 30), w: this.rng.range(2.4, 5.6), yaw: a + this.rng.range(-0.5, 0.5) }; });
  }

  // Which stars are earned: `stars[level]` is 0 to 3.
  gild(stars) {
    this.earned = 0;
    for (const b of this.bricks) {
      b.want = (stars[b.tier * 8 + b.stage] ?? 0) > b.star ? 1 : 0;
      this.earned += b.want;
    }
  }

  // Play the entrance: scattered bricks fly in and the core lights.
  enter() {
    this.age = this.calm ? 9 : 0;
    this.core = this.calm ? 1 : 0;
  }

  go(name) { this.name = VIEWS[name] ? name : 'home'; }

  compile() {
    const { gl } = this;
    const program = (v, f) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      const at = {};
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
      return { p, at };
    };
    this.solid = program(VERT, FRAG);
    this.back = program(QUAD, BACK);
    this.points = program(PVERT, PFRAG);
    const box = [];
    for (let axis = 0; axis < 3; axis++) {
      for (const s of [-1, 1]) {
        const at = (u, v) => { const p = [0, 0, 0]; p[axis] = s; p[(axis + 1) % 3] = u; p[(axis + 2) % 3] = v * s; const n = [0, 0, 0]; n[axis] = s; return [...p, ...n]; };
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) box.push(...at(u, v));
      }
    }
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(box), gl.STATIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (const i of [0, 1, 2]) { gl.enableVertexAttribArray(i + 2); gl.vertexAttribPointer(i + 2, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(i + 2, 1); }
    this.dotVao = gl.createVertexArray();
    gl.bindVertexArray(this.dotVao);
    this.dotBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.dots.byteLength, gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }
    this.none = gl.createVertexArray();
  }

  resize(w, h, dpr) {
    if (!w || !h) return;
    // The fill cost is what a phone feels, so the picture has a pixel budget.
    const k = min(dpr, Math.sqrt((this.poor ? 5e5 : 1.5e6) / (w * h)));
    if (this.w === w && this.h === h && this.k === k) return;
    Object.assign(this, { w, h, k });
    this.canvas.width = Math.round(w * k);
    this.canvas.height = Math.round(h * k);
    this.mirror = null;
    if (!this.fixed) { this.view = this.goal(); this.fixed = true; }
  }

  goal() {
    const v = VIEWS[this.name];
    return this.w / this.h < 1 ? { ...v, ...v.tall } : v;
  }

  // Judge the machine by the length of its frames. If most are long the picture
  // gets a smaller budget, and if that is not enough, fewer frames.
  judge(dt) {
    this.lag += ((dt > 0.03 ? 1 : 0) - this.lag) * 0.03;
    if (this.lag < 0.7 || this.age < 4 || this.every === 4) return;
    this.lag = 0;
    if (this.poor) { this.every = 4; return; }
    this.poor = true;
    const { w, h } = this;
    this.w = 0;
    this.resize(w, h, 1);
  }

  // ---- Motion ----
  spot(b) { // centre of a brick, out of its place by b.out
    const th = this.turn(b.tier);
    const c = cos(th);
    const s = sin(th);
    const x = b.lx * c + b.lz * s;
    const z = -b.lx * s + b.lz * c;
    const l = hypot(x, z);
    const o = b.out + b.rest;
    return [x + (x / l) * o, b.y + this.lift(b.tier), z + (z / l) * o];
  }

  turn(tier) { return tier * 0.2 + this.t * 0.055 + sin(this.t * 0.17 + tier * 1.1) * 0.13 + (this.kick?.[tier] ?? 0); }
  lift(tier) { return sin(this.t * 0.5 + tier * 0.8) * 0.045 + (tier - 2) * this.shock * 0.3; }

  hit(i) {
    const b = this.bricks[i];
    Object.assign(b, { vel: 5.2, glow: 1.1 });
    for (const o of this.bricks) if (o !== b && o.tier === b.tier && abs(o.star - b.star) + min(abs(o.stage - b.stage), 8 - abs(o.stage - b.stage)) === 1) { o.vel = 1.5; o.glow = max(o.glow, 0.25); }
    this.kick ??= Array(TIERS).fill(0);
    this.push = { tier: b.tier, v: b.stage % 2 ? 0.5 : -0.5 };
    const p = this.spot(b);
    for (let k = 0; k < 16; k++) this.sparks.push({ p: [...p], v: [p[0] * 1.2 + this.rng.range(-2, 2), this.rng.range(-0.5, 3), p[2] * 1.2 + this.rng.range(-2, 2)], t: 0, d: this.rng.range(0.5, 1.1) });
    if (this.sparks.length > 120) this.sparks.splice(0, this.sparks.length - 120);
  }

  // A tap: find the brick under it and send the ball there. True if one was hit.
  tap(x, y) {
    const { vp } = this.camera();
    let best = null;
    this.bricks.forEach((b, i) => {
      const [px, py, pw] = this.project(vp, this.spot(b));
      const d = hypot(px - x, py - y);
      if (d < (b.half[0] * this.h * 1.9) / pw && (!best || pw < best.pw)) best = { i, pw };
    });
    if (!best) { this.rally = 0; return false; }
    this.launch(best.i, 0.2);
    this.onRally?.(++this.rally);
    return true;
  }

  launch(i, d) {
    const { ball } = this;
    Object.assign(ball, { from: [ball.x, ball.y, ball.z], aim: i, k: 0, d });
  }

  project(vp, [x, y, z]) {
    const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w * 0.5 + 0.5) * this.w, (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w * 0.5) * this.h, w];
  }

  turnBy(a) {
    this.drag += a;
    this.spin = clamp(a * 60, -4, 4);
  }

  charge() { if (!this.calm) this.shock = 1; }

  update(dt) {
    this.dt = dt;
    const slow = this.calm ? 0.25 : 1;
    this.t += dt * slow;
    this.age += dt;
    const goal = this.goal();
    const f = this.calm ? 1 : 1 - exp(-dt * 2.6);
    for (const k of ['up', 'dist', 'look', 'x', 'y']) this.view[k] += (goal[k] - this.view[k]) * f;
    let dy = (goal.yaw - this.view.yaw) % TAU;
    if (dy > Math.PI) dy -= TAU;
    if (dy < -Math.PI) dy += TAU;
    this.view.yaw += dy * f;
    this.core += ((this.age > 1.1 ? 1 : 0) - this.core) * (1 - exp(-dt * 3));
    this.shock *= exp(-dt * 2.2);
    this.drag += this.spin * dt;
    this.spin *= exp(-dt * 3);
    for (const i of [0, 1]) this.lean[i] += (this.aim[i] - this.lean[i]) * (1 - exp(-dt * 3));
    if (this.push) { this.kick[this.push.tier] += this.push.v * dt; this.push.v *= exp(-dt * 2.4); }
    for (const b of this.bricks) {
      b.gilt += (b.want - b.gilt) * min(1, dt * (this.calm ? 60 : 2.2));
      b.vel += (-b.out * 34 - b.vel * 5.2) * dt;
      b.out = max(-0.04, b.out + b.vel * dt);
      b.glow *= exp(-dt * 3.4);
      b.tilt = b.out * (b.stage % 2 ? 0.5 : -0.5);
    }
    for (const s of this.sparks) { s.t += dt; s.v[1] -= 5 * dt; for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt; }
    while (this.sparks[0]?.t > this.sparks[0]?.d) this.sparks.shift();
    this.fly(dt * slow);
  }

  // The ball coasts on a wide orbit, dives at a brick, and is thrown back out.
  fly(dt) {
    const { ball: b, t } = this;
    const orbit = [cos(t * 0.72) * 3, sin(t * 0.43) * 2.7 + 0.2, sin(t * 0.72) * 3];
    if (b.aim < 0) {
      const f = 1 - exp(-dt * 2.4);
      b.x += (orbit[0] - b.x) * f;
      b.y += (orbit[1] - b.y) * f;
      b.z += (orbit[2] - b.z) * f;
      if ((b.wait -= dt) < 0 && this.age > 2.4 && !this.calm) {
        // The nearest brick or so to where it already is, for a natural path.
        let best = 0;
        let near = 99;
        this.bricks.forEach((k, i) => { const p = this.spot(k); const d = hypot(p[0] - b.x, (p[1] - b.y) * 0.6, p[2] - b.z) + this.rng.next() * 1.4; if (d < near) { near = d; best = i; } });
        this.launch(best, 0.34);
      }
    } else {
      b.k = min(1, b.k + dt / b.d);
      const p = this.spot(this.bricks[b.aim]);
      const l = hypot(p[0], p[2]);
      const q = b.k * b.k;
      b.x = b.from[0] + (p[0] * (1 + 0.36 / l) - b.from[0]) * q;
      b.y = b.from[1] + (p[1] - b.from[1]) * b.k;
      b.z = b.from[2] + (p[2] * (1 + 0.36 / l) - b.from[2]) * q;
      if (b.k >= 1) { this.hit(b.aim); this.onHit?.(this.rally); b.aim = -1; b.wait = this.rng.range(1, 2.3); }
    }
    this.trail.push([b.x, b.y, b.z]);
    if (this.trail.length > 26) this.trail.shift();
  }

  // ---- Drawing ----
  camera() {
    const v = this.view;
    const near = this.calm ? 0 : (1 - ease(this.age / 2.4)) * 1; // the entrance pulls back
    const yaw = v.yaw + this.drag + this.lean[0] * 0.09 + near * 0.9;
    const dist = v.dist * (1 - near * 0.42) * (1 - this.shock * 0.12);
    const eye = [sin(yaw) * dist, v.up + v.look + this.lean[1] * 0.5 - near * 2.2, cos(yaw) * dist];
    eye[1] = max(eye[1], WATER + 0.5);
    const fwd = norm([-eye[0], v.look - eye[1], -eye[2]]);
    const right = norm(cross(fwd, [0, 1, 0]));
    const up = cross(right, fwd);
    const f = 1 / Math.tan(0.225);
    const asp = this.w / this.h;
    const n = 0.5;
    const far = 170;
    const P = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, -v.x, -v.y, (far + n) / (n - far), -1, 0, 0, (2 * far * n) / (n - far), 0]);
    const V = new Float32Array([right[0], up[0], -fwd[0], 0, right[1], up[1], -fwd[1], 0, right[2], up[2], -fwd[2], 0, -dot(right, eye), -dot(up, eye), dot(fwd, eye), 1]);
    return { eye, fwd, right, up, vp: mul(P, V), tan: [asp / f, 1 / f], shift: [v.x, v.y] };
  }

  fill() {
    const { data } = this;
    let n = 0;
    const put = (x, y, z, yaw, hx, hy, hz, pitch, mat, gilt = 0, glow = 0, roll = 0) => { data.set([x, y, z, yaw, hx, hy, hz, pitch, mat, gilt, glow, roll], STRIDE * n++); };
    for (const b of this.bricks) {
      const p = this.spot(b);
      const a = this.calm ? 1 : ease((this.age - b.late) / 1.15);
      const u = 1 - a;
      put(p[0] + b.sx * u, p[1] + b.sy * u, p[2] + b.sz * u, b.yaw + this.turn(b.tier) + b.spin * u, ...b.half, b.tilt + b.spin * u * 0.7, b.mat, b.gilt, b.glow + (u > 0 && u < 0.05 ? 0.12 : 0), 0);
    }
    const on = this.calm ? 1 : ease((this.age - 0.9) / 0.9);
    for (let i = 0; i <= TIERS; i++) { // thin gilded plates close each tier
      const r = i === TIERS ? 0.86 : [1.5, 1.36, 1.24, 1.32, 1.14][i];
      const tier = min(i, TIERS - 1);
      put(0, BASE + i * TIER - (i ? 0.17 : 0.1) + this.lift(tier), 0, this.turn(tier) + (i === TIERS ? 0.4 : 0), r * on, 0.028, r * on, 0, GOLD);
      if (i < TIERS) put(0, BASE + i * TIER + TIER / 2 - 0.1, 0, this.t * 0.2, 0.1 * on, TIER / 2 - 0.02, 0.1 * on, 0, LIGHT);
    }
    // The keystone
    const top = BASE + TIERS * TIER + 0.62 + sin(this.t * 0.8) * 0.07 + this.shock * 0.7;
    put(0, top + (1 - on) * 4, 0, this.t * 0.35, 0.36, 0.36, 0.36, 0.785, GOLD, 0, 0, 0.6155);
    for (const l of this.loose) { const a = l.a + this.t * 0.03 * l.f; put(sin(a) * l.r * (2 - on), l.y + sin(this.t * l.f + l.p) * 0.22, cos(a) * l.r * (2 - on), a + this.t * l.f * 0.3, ...l.half, this.t * l.f * 0.24 + l.p, l.mat, 0, 0, l.p); }
    for (const m of this.far) put(m.x, WATER + m.h / 2, m.z, m.yaw, m.w, m.h / 2 + 0.01, m.w * 0.5, 0, FAR);
    return n;
  }

  draw() {
    if (!this.w || this.lost) return;
    const cam = this.camera();
    const n = this.fill();
    if (this.gl) this.paint(cam, n);
    else this.flat(cam, n);
  }

  paint(cam, n) {
    const { gl, solid, back, points, ball } = this;
    const { width: W, height: H } = this.canvas;
    if (!this.mirror) {
      const w = max(1, W >> 1);
      const h = max(1, H >> 1);
      if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.tex); gl.deleteRenderbuffer(this.depth); }
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      this.fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
      this.mirror = [w, h];
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, n * STRIDE);
    const bricks = flip => {
      gl.useProgram(solid.p);
      gl.bindVertexArray(this.vao);
      gl.uniformMatrix4fv(solid.at.vp, false, cam.vp);
      gl.uniform3fv(solid.at.eye, cam.eye);
      gl.uniform3f(solid.at.ball, ball.x, ball.y, ball.z);
      gl.uniform1f(solid.at.t, this.t);
      gl.uniform1f(solid.at.core, this.core * (1 + this.shock * 1.6 + sin(this.t * 1.3) * 0.06));
      gl.uniform1f(solid.at.wave, this.calm ? 0 : clamp((this.age - 1.3) / 1.3, 0, 1) % 1);
      gl.uniform1f(solid.at.flip, flip);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, n);
    };
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, ...this.mirror);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    bricks(1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(back.p);
    gl.bindVertexArray(this.none);
    gl.depthMask(false);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    for (const [k, v] of [['eye', cam.eye], ['right', cam.right], ['upv', cam.up], ['fwd', cam.fwd]]) gl.uniform3fv(back.at[k], v);
    gl.uniform2fv(back.at.tanf, cam.tan);
    gl.uniform2fv(back.at.shift, cam.shift);
    gl.uniform1f(back.at.t, this.t);
    gl.uniform1f(back.at.core, this.core);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
    bricks(0);
    const d = this.lights();
    gl.useProgram(points.p);
    gl.bindVertexArray(this.dotVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.dots, 0, d * 8);
    gl.uniformMatrix4fv(points.at.vp, false, cam.vp);
    gl.uniform1f(points.at.px, H * 2.2);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    gl.drawArrays(gl.POINTS, 0, d);
    gl.depthMask(true);
  }

  // Everything that only adds light: the ball and its trail, sparks, dust.
  lights() {
    const { dots, ball, core, t } = this;
    let n = 0;
    const put = (x, y, z, s, r, g, b, a) => { dots.set([x, y, z, s, r, g, b, a], 8 * n++); };
    const on = this.calm ? 1 : clamp((this.age - 1.4) / 0.6, 0, 1);
    this.trail.forEach(([x, y, z], i) => { const f = i / this.trail.length; put(x, y, z, 0.1 + f * 0.26, 1, 0.74, 0.42, f * 0.3 * on); });
    put(ball.x, ball.y, ball.z, 1.7, 1, 0.76, 0.45, 0.4 * on);
    put(ball.x, ball.y, ball.z, 0.46, 1, 0.95, 0.85, 1.6 * on);
    for (const s of this.sparks) put(...s.p, 0.17, 1, 0.78, 0.45, (1 - s.t / s.d) * 0.9);
    for (let i = 0; i < TIERS; i++) put(0, BASE + i * TIER - 0.17, 0, 3.2, 1, 0.66, 0.32, 0.13 * core * (1 + this.shock * 3));
    for (let i = 0; i < 70; i++) { // dust in the light
      const a = i * 2.4 + t * 0.02;
      const r = 1.6 + ((i * 37) % 50) / 9;
      const y = ((((i * 53) % 90) / 10 + t * (0.05 + (i % 7) * 0.012)) % 9) - 4.1;
      put(sin(a) * r, y, cos(a) * r, 0.05 + (i % 5) * 0.018, 0.85, 0.82, 0.8, 0.4 * core * (0.5 + 0.5 * sin(t * 0.8 + i)));
    }
    return n;
  }

  // No WebGL2: the same boxes, nearest last, three faces each.
  flat(cam, n) {
    const { g, w, h, k, data } = this;
    g.setTransform(k, 0, 0, k, 0, 0);
    const f = g.createLinearGradient(0, 0, 0, h);
    for (const [i, c] of [[0, '#0b101b'], [0.62, '#26304a'], [0.64, '#0c111d'], [1, '#070a12']]) f.addColorStop(i, c);
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
    const list = [];
    for (let i = 0; i < n; i++) {
      const d = data.subarray(i * STRIDE, (i + 1) * STRIDE);
      if (d[8] === FAR) continue;
      const c = cos(d[3]);
      const s = sin(d[3]);
      const at = (x, y, z) => this.project(cam.vp, [d[0] + x * d[4] * c + z * d[6] * s, d[1] + y * d[5], d[2] - x * d[4] * s + z * d[6] * c]);
      const tone = d[8] === LIGHT ? [255, 214, 140] : d[8] === GOLD || d[9] > 0.5 ? [214, 176, 112] : d[8] === METAL ? [142, 153, 172] : [44, 52, 72];
      for (const [nx, ny, nz, q] of [[0, 1, 0, [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]], [1, 0, 0, [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]], [-1, 0, 0, [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]]], [0, 0, 1, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [0, 0, -1, [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]]]]) {
        const N = [nx * c + nz * s, ny, -nx * s + nz * c];
        const e = [cam.eye[0] - d[0] - N[0] * d[4], cam.eye[1] - d[1] - N[1] * d[5], cam.eye[2] - d[2] - N[2] * d[6]];
        if (dot(N, e) <= 0) continue;
        const pts = q.map(v => at(...v));
        const lit = 0.45 + 0.6 * max(0, dot(N, [-0.55, 0.62, 0.56])) + d[10] * 0.5;
        list.push([pts.reduce((a, p) => a + p[2], 0), pts, `rgb(${tone.map(v => min(255, v * lit) | 0).join()})`]);
      }
    }
    for (const [, pts, c] of list.sort((a, b) => b[0] - a[0])) {
      g.beginPath();
      for (const [x, y] of pts) g.lineTo(x, y);
      g.closePath();
      g.fillStyle = c;
      g.fill();
    }
    const [x, y, z] = this.project(cam.vp, [this.ball.x, this.ball.y, this.ball.z]);
    g.beginPath();
    g.arc(x, y, (this.h * 0.4) / z, 0, TAU);
    g.fillStyle = '#ffe9c4';
    g.fill();
  }
}
