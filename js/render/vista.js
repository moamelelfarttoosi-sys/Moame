// The places, painted by the graphics chip. Each universe is one fragment
// shader: a sky, land in depth, light that scatters in the air, and usually
// water that returns it all. They read the same numbers about the run as the 2D
// scenery in universes.js, which stands in where there is no WebGL2 or the
// graphics are emulated by the processor.
//
// One canvas serves every backdrop on the page: it paints into its corner and
// the caller copies that out. No pixel is worked out twice: a reflection is the
// same scene looked up from the mirrored point.
import { THEMES } from './theme.js';

const HEAD = `#version 300 es
precision highp float;
uniform vec2 R; uniform float t, heat, jolt, left, depth, done, seed, hurt, bossx, hp;
uniform int world; uniform vec3 K[7]; out vec4 o;
#define PI 3.14159265
#define TAU 6.2831853
// Written out, because phones may do as they like with the built-in forms when
// the edges run backwards or the base is below zero, and both happen here.
float S(float a, float b, float x) { x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
vec2 S(vec2 a, vec2 b, vec2 x) { x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
float sq(float x) { return x * x; }
float pw(float x, float y) { return pow(max(x, 0.), y); }
float h1(float n) { return fract(sin(n * 127.1 + 11.7) * 43758.5453); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
const mat2 M = mat2(1.6, 1.2, -1.2, 1.6);
float fb(vec2 p) { return ns(p) * .5333 + ns(p = M * p) * .2667 + ns(p = M * p) * .1333 + ns(M * p) * .0667; }
float f3(vec2 p) { return ns(p) * .571 + ns(p = M * p) * .286 + ns(M * p) * .143; }
float ridge(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { float n = 1. - abs(ns(p) * 2. - 1.); s += n * n * a; a *= .46; p = M * p; } return s; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float glow(float d, float r) { return r * r / (d * d + r * r); }
vec3 stars(vec2 p, float n) { vec2 q = p * n, i = floor(q), f = fract(q) - .5; float h = h2(i); vec2 c = (vec2(h2(i + 7.), h2(i + 3.)) - .5) * .7; float tw = .6 + .4 * sin(t * (1. + h * 3.) + h * 40.); return vec3(.8, .9, 1.) * S(.09, 0., length(f - c)) * step(.72, h) * (h - .6) * 4. * tw; }
// Specks in the air, in three depths.
float specks(vec2 p, vec2 v, float n, float r) { float s = 0.; for (float k = 1.; k < 4.; k++) { vec2 q = (p - v * t * (.5 + k * .3)) * n / k + k * 7.3; q.x += sin(t * .5 + q.y * 1.3) * .25; vec2 i = floor(q); float h = h2(i); vec2 c = (vec2(h, h2(i + 5.)) - .5) * .6; float d = length(fract(q) - .5 - c); s += step(.55, h) * S(r, 0., d) * (.5 + .5 * sin(t * 2. * h + h * 30.)) * (.4 + k * .3); } return s; }
float beam(vec2 p, vec2 from, float a, float w) { vec2 q = rot(-a) * (p - from); float l = max(-q.y, 0.); return exp(-sq(q.x / (w * (l + .06)))) * S(0., .05, l) / (1. + l * 1.6); }
`;
const TAIL = `
void main() {
  vec2 u = gl_FragCoord.xy / R, p = vec2((u.x - .5) * R.x / R.y, u.y);
  vec3 c = scene(p) * EXPOSURE; c = max(mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.22), 0.);
  vec2 v = u - .5; c *= (1. - .75 * dot(v, v)) * (1. - .4 * S(.86, 1., u.y));
  c *= 1. + jolt * .35; c = max(c, 0.);
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  c = pow(clamp(c, 0., 1.), vec3(.4545));
  o = vec4(c + (h2(gl_FragCoord.xy + fract(t) * 91.) - .5) / 110., 1.);
}`;

// The districts of the town and the lands of the events. K holds the theme:
// zenith, horizon, sun, three depths of land, and the colour of lit windows.
const TOWN = `
const float H = .345;
bool built() { return world == 0 || world == 3 || world == 6 || world == 9; }
vec2 sunAt() { float a = R.x / R.y; return world == 3 ? vec2(a * .27, .8) : world == 8 ? vec2(-a * .2, .74) : vec2(-a * (world == 7 ? -.2 : .19), H + (world == 4 ? .13 : .17)); }
// Height of a row of buildings at x. y returns a number for the building, z where in it we are.
vec3 roofs(float x, float n, float k) {
  float q = x * n + k * 3.7, i = floor(q), f = fract(q) - .5, h = h1(i + k * 31. + seed), g = h1(i * 3. + k);
  float top = .28 + .72 * h; if (abs(f) > .36 + .13 * g) top *= .55;
  if (world == 0 && g > .42) { float d = abs(f); top = d < .1 ? 1. : .16 + .72 * pw(1. - S(.1, .5, d), 1.5); top *= .62 + h * .5; }
  else if (world == 3 && g > .5) top += max(0., .22 - abs(f) * .6);
  else if (world == 6 || world == 9) { top *= 1.15 + .6 * S(.6, 1., h); if (abs(f) < .02) top += .16; }
  return vec3(top, i + k * 17., f);
}
float peaks(float x, float k) {
  if (world == 7) return .22 + .5 * (.5 + .5 * sin(x * 2.1 + k * 2. + sin(x * 1.3 + k)));
  if (world == 4 && k > .5 && k < 1.5) return .28 + .95 * exp(-pw(abs(x + .16) * 3.1, .9)) * (1. - .16 * S(.05, 0., abs(x + .16))) + .1 * ridge(vec2(x * 3., 2.));
  return .1 + ridge(vec2(x * (1.1 + k * .5) + k * 9. + seed * .01, k)) * (world == 2 ? .6 : .95);
}
vec3 sky(vec2 p, vec2 sun) {
  float y = max(p.y - H, 0.) / (1. - H);
  vec3 c = mix(K[1] * .9, K[0] * .62, pw(y, .55)); vec2 d = p - sun; float r = length(d);
  if (world == 3 || world >= 5) c += stars(p, 34.) * S(.1, .5, y);
  float up = world == 3 ? .3 : 1.;
  c += K[2] * (glow(r, .05) * .55 + glow(r, .2) * .34) * up;
  if (world == 1 || world == 5 || world == 8) { // curtains of light
    for (float k = 0.; k < 3.; k++) { float b = .60 + k * .085 + .06 * sin(p.x * (3. + k) + t * .13 + k * 2.) + .03 * sin(p.x * 11. - t * .21); float a = p.y - b; float f = S(-.012, .02, a) * exp(-max(a, 0.) * 7.) * (.45 + .55 * f3(vec2(p.x * 16. + k * 5., t * .22))); c += mix(vec3(.10, .75, .48), vec3(.42, .22, .85), clamp(a * 5. + k * .2, 0., 1.)) * f * (.42 + heat * .5) * (world == 8 ? .4 : 1.); }
  }
  if (world == 8) {
    vec2 q = p * 2.4 + vec2(t * .008, 0.); float n = fb(q + fb(q * 1.7 + 4.) * 1.5); c += mix(vec3(.30, .14, .62), vec3(.95, .42, .30), S(.4, .75, n)) * pw(n, 3.) * 1.9;
    float pr = .15; if (r < pr) { vec3 N = vec3(d, sqrt(pr * pr - r * r)) / pr; float l = max(dot(N, normalize(vec3(-.6, .5, .5))), 0.); float bands = f3(vec2(N.y * 9. + f3(N.xy * 4. + t * .02) * 1.5, 3.)); c = mix(vec3(.55, .28, .22), vec3(1., .78, .5), bands) * (l * 1.5 + .015) + vec3(.3, .4, 1.) * pw(1. - N.z, 3.) * .5 * l; }
    vec2 e = rot(.38) * d; e.y *= 3.6; float rr = length(e); float ring = S(.19, .2, rr) * S(.31, .3, rr) * (.4 + .6 * ns(vec2(rr * 130., 1.))); if (r > pr || (rot(.38) * d).y < 0.) c = mix(c, vec3(1., .8, .58) * .9, ring * .75);
    return c;
  }
  float disc = S(.048, .045, r); vec3 face = K[2] * (world == 3 ? 1.5 - .7 * f3(d * 55. + 4.) : 2.6);
  vec2 q = vec2(p.x / (y + .22), 1.4 / (y + .22)) * 1.25 + vec2(t * .012, 0.);
  float n = fb(q + seed), lit = n - fb(q + seed + normalize(sun - p) * .16);
  float cover = S(.44, .74, n) * S(0., .14, y) * (world == 7 ? .3 : 1.);
  c = mix(c + face * disc, mix(K[3] * .5 + K[1] * .3, K[1] * .7 + K[2] * .55, clamp(lit * 4. + .42, 0., 1.)) * (.75 + glow(r, .3)), cover * .8);
  float ang = atan(d.y, d.x); c += K[2] * f3(vec2(ang * 5., t * .05)) * f3(vec2(ang * 11. + 3., 2. - t * .03)) * glow(r, .3) * .5 * up; // rays through the cloud
  return c;
}
vec3 scene(vec2 p) {
  vec2 s = p, sun = sunAt(); float wet = S(H + .002, H - .002, p.y), dep = H - p.y, rip = 0.;
  if (p.y < H) { float z = .09 / (dep + .012); rip = (ns(vec2(p.x * z * 26., z * 30. + t * .8)) - .5) + (ns(vec2(p.x * z * 60. + t * .5, z * 80. - t * 1.2)) - .5) * .5 + (ns(vec2(p.x * z * 130. - t * .7, z * 190. + t * 1.6)) - .5) * .4; float calm = dep * exp(-dep * 5.); p.y = H + dep * 1.12 + rip * calm * .34; p.x += rip * calm * .10; }
  vec3 c = sky(p, sun), haze = K[1] * .75 + K[2] * .13 * glow(p.x - sun.x, .4);
  float drift = t * .0016;
  for (float k = 0.; k < 4.; k++) {
    float near = k / 3., x = p.x + (k + 1.) * drift, tall = .19 - .012 * k, a; vec3 land = mix(K[3], K[5], near);
    if (built() && k > .5) {
      vec3 b = roofs(x, 13. - k * 2.6, k); a = H + b.x * (tall - .03 + k * .012); float m = S(.0012, -.0012, p.y - a);
      vec2 w = vec2(b.z * (12. + 6. * h1(b.y)), (p.y - H) * (world == 6 ? 210. : 185. - k * 22.)), i = floor(w), f = abs(fract(w) - .5);
      float lamp = step(.70 - (world == 9 ? .14 : 0.), h2(i + b.y * 7.)) * S(.36, .28, f.x) * S(.34, .26, f.y) * step(abs(b.z), .4) * step(p.y, a - .012) * (.55 + .45 * h2(i + b.y)) * step(.04, fract(h2(i) * 9. + t * .03));
      vec3 col = land * (.42 + .3 * S(.5, -.5, b.z * sign(p.x - sun.x + .001))) * (1. + .15 * ns(p * vec2(300., 200.)));
      col += K[2] * S(.007, 0., a - p.y) * .32 * glow(p.x - sun.x, .35);
      vec3 lampc = world == 6 ? mix(vec3(.15, 1., .9), vec3(1., .25, .85), step(.5, h1(b.y))) : K[6]; col += lampc * lamp * (2.6 + heat * 2.) * (.35 + near * .8);
      if (world == 6) col += lampc * S(.05, .03, abs(b.z - .3)) * step(.62, h1(b.y + 3.)) * S(H, a, p.y) * .8;
      c = mix(c, mix(haze, col, .30 + near * .62), m);
    } else if (world == 2 && k > .5) { // rocks that a magnet holds in the air
      for (float j = 0.; j < 3.; j++) { float id = j + k * 5.; vec2 q = p - vec2((h1(id) - .5) * 1.7 * max(R.x / R.y, .62), H + .10 + .34 * h1(id + 9.) + .009 * sin(t * .5 + id)); float z = (.05 + .07 * h1(id + 4.)) * (.6 + near * .6); q /= z; float n = f3(q * 2.6 + id) - .5; float body = q.y > 0. ? length(q * vec2(1., 3.4)) - 1. + n * .5 : abs(q.x) * (1. + .2 * n) + pw(-q.y, .8) * .75 - 1. + n * .55; float m = S(.03, -.02, body); vec3 col = land * (.5 + 1.1 * f3(q * vec2(3., 7.) + id)) + K[2] * S(-.1, .25, q.y) * (.18 + .4 * n + .2) + K[6] * S(-.35, -1.25, q.y) * .35 * (1. + heat); c = mix(c, mix(haze, col, .35 + near * .55), m); c += K[6] * .09 * exp(-abs(q.x) * 2.) * S(.2, -1., q.y) * exp(q.y * .5) * (1. - m); }
    } else {
      a = H + peaks(x, k) * (tall + (k < .5 ? .06 : 0.)) * (1. - near * .45); float m = S(.0014, -.0014, p.y - a), e = a - (H + peaks(x + .006, k) * (tall + (k < .5 ? .06 : 0.)) * (1. - near * .45));
      float dn = a - p.y; vec2 w = vec2(x * 7. + dn * 4. + k * 4., p.y * 11. - x * 2.); float side = clamp((sun.x - p.x) * 5., -1., 1.), tex = ridge(w), face = S(-.13, .16, tex - ridge(w + vec2(side * .16, .13))) * (.55 + .45 * S(-.004, .004, -e * side));
      vec3 col = land * (.35 + .5 * tex) + (K[1] * .4 + K[2] * .5) * face * (.25 + .35 * tex);
      if (world == 1 || world == 5) col = mix(col, vec3(.55, .70, .88) * (.28 + .9 * face * (.6 + .5 * tex)) * (K[1] * .6 + .55), S(.42, .55, tex + S(.10, 0., dn) * .5));
      if (world == 7) { float crest = S(0., .10, dn); col = mix(vec3(1., .66, .30), vec3(.34, .16, .07), S(.2, .8, crest * .6 + (1. - face) * .55)) * (.75 + .3 * ns(vec2(x * 60. + p.y * 90., p.y * 260.))); }
      if (world == 4 && k > .5 && k < 1.5) { float wv = x + .16, g = S(0., .05, dn); float run = min(abs(wv - .018 * g * sin(dn * 55.) - .02 * ns(vec2(dn * 70., 1.)) * g), abs(wv + dn * .55 + .014 * g * sin(dn * 42. + 1.))); float hot = S(.0065, .0005, run) * S(-.01, .01, dn); col += vec3(3.2, .75, .12) * hot * (.55 + .6 * ns(vec2(x * 40., p.y * 40. + t * .8))) * (1. + heat); col += vec3(.9, .2, .03) * glow(run, .022) * .35; }
      c = mix(c, mix(haze, col, .26 + near * .66), m);
    }
    float mist = f3(vec2(p.x * 3.5 - t * .02 * (k + 1.), p.y * 14. + k * 3.)); c = mix(c, haze * (1. + .4 * mist), S(.085, -.01, p.y - H) * (.25 + .6 * mist) * (.62 - near * .32));
  }
  if (world == 4) { vec2 v = p - vec2(-.16, H + .2); float n = fb(vec2(v.x * 5. + sin(v.y * 6.) * .4, v.y * 4. - t * .07)); float plume = S(.42, .8, n + .22 - abs(v.x) / (.09 + max(v.y, 0.) * 1.1) * .32) * S(-.01, .05, v.y); c = mix(c, mix(vec3(.05, .035, .035), vec3(1.6, .5, .12), exp(-max(v.y, 0.) * 9.)), plume * .8); c += vec3(1.5, .45, .08) * glow(length(v), .05) * (.5 + .2 * sin(t * 2.)); }
  if (world == 9) for (float k = 0.; k < 4.; k++) c += vec3(1., .86, .6) * beam(vec2(p.x, 2. * H - p.y), vec2((k - 1.5) * .34, H - .03), PI * 0. + sin(t * .35 + k * 1.9) * .55, .035) * .55;
  if (wet > 0.) {
    float far = exp(-dep * 5.); vec3 deep = K[4] * .10 + K[1] * .02; c = mix(deep, c, .34 + .5 * far);
    float path = exp(-sq((s.x - sun.x) / (.03 + dep * .34))); c += K[2] * path * sq(S(.05, .55, rip + .18)) * (world == 3 ? .8 : 1.5) * (.35 + far);
    if (world == 4) { float cr = ridge(vec2(s.x / (dep + .1) * 1.1, 1.2 / (dep + .1) - t * .06)); c += vec3(2.8, .6, .08) * sq(S(.52, .86, cr)) * (.8 + heat); }
    if (world == 7) c = mix(c, vec3(.62, .36, .15) * (.35 + .5 * f3(vec2(s.x * 8., dep * 40.))) , S(.02, .12, dep));
  }
  if (world == 1 || world == 5) c = c * .7 + specks(s, vec2(-.03, -.07), 13., .09) * vec3(.85, .93, 1.) * .8;
  else if (world == 6) { vec2 q = vec2(s.x * 46. + s.y * 5., s.y * 3.2 + t * 2.6); float i = floor(q.x); c += vec3(.4, .7, 1.) * S(.12, 0., abs(fract(q.x) - .5)) * S(.9, 1., fract(q.y + h1(i) * 9.)) * step(.55, h1(i + 2.)) * .35; }
  else c += (world == 0 || world == 4 ? vec3(1.8, .72, .2) : world == 2 ? K[6] : vec3(1.2, .95, .55)) * specks(s, vec2(.012, world == 4 ? .07 : .03 + heat * .05), 9., .06) * .9;
  return c;
}`;

const SCENES = {
  town: TOWN,

  // Climbing: dusk over the roofs, a sea of cloud, thin blue, night, the edge of space.
  ascent: `
vec3 ramp(vec3 a, vec3 b, vec3 c, vec3 d, float k) { return k < 1. ? mix(a, b, k) : k < 2. ? mix(b, c, k - 1.) : mix(c, d, min(k - 2., 1.)); }
vec3 scene(vec2 p) {
  float k = depth < 28. ? depth / 28. : depth < 66. ? 1. + (depth - 28.) / 38. : 2. + (depth - 66.) / 40.;
  vec3 zen = ramp(vec3(.050, .040, .150), vec3(.040, .150, .420), vec3(.012, .020, .085), vec3(.002, .003, .012), k), hor = ramp(vec3(1.05, .42, .20), vec3(.78, .80, .82), vec3(.20, .16, .42), vec3(.05, .16, .40), k), key = ramp(vec3(1.5, .82, .42), vec3(1.3, 1.15, .95), vec3(.65, .70, 1.1), vec3(.8, .9, 1.2), k);
  float a = R.x / R.y, y = p.y; vec2 sun = vec2(a * .22, .60 + .05 * sin(k)); float r = length(p - sun);
  float lim = .30 + .03 * p.x - .12 * p.x * p.x;
  vec3 c = mix(hor, zen, pw(clamp((y - .28) / .72, 0., 1.), .6)); c += stars(p + vec2(0., depth * .003), 40.) * S(1.3, 2.6, k) * 1.5 + stars(p * 1.7, 40.) * S(2., 3., k);
  c += key * (glow(r, .045) * 1.1 + glow(r, .2) * .32) + key * 2. * S(.036, .033, r);
  float au = S(1.5, 2.3, k) * (1. - S(2.7, 3., k)); if (au > 0.) for (float j = 0.; j < 3.; j++) { float d = y - (.56 + j * .09 + .07 * sin(p.x * (3. + j) + t * .15 + j)); c += mix(vec3(.08, .85, .5), vec3(.5, .2, .9), clamp(d * 5., 0., 1.)) * S(-.01, .02, d) * exp(-max(d, 0.) * 7.) * (.4 + .6 * f3(vec2(p.x * 17. + j * 4., t * .25))) * au * .7; }
  vec2 q = vec2(p.x / (y + .1), 1. / (y + .1)) * 1.3; float ci = S(.5, .85, fb(q * vec2(.7, 2.) + vec2(t * .02, depth * .05))) * S(.3, .6, y) * (1. - S(1.8, 2.6, k)); c = mix(c, hor * .55 + key * .4, ci * .5);
  for (float j = 0.; j < 6.; j++) {
    float n = j / 5., z = 1.7 - n * 1.1, x = p.x * z * 3.2 + j * 7.1 + t * .022 * (1. + j * .5), lift = mix(.44, .02, n) - S(1.6, 2.8, k) * (.10 + n * .15);
    vec2 w = vec2(x, y * z * 3.2 + depth * .02 * (1. + n)); float puff = fb(w * vec2(1., 1.)) , top = lift + (fb(vec2(x * .9, j * 3.)) - .35) * .30 * (1. - .2 * n) + (puff - .5) * .10;
    float d = top - y, m = S(0., .022 + .01 * n, d); float light = S(.16, 0., d) * .75 + (puff - fb(w + vec2(.16, .22))) * 2.2; vec3 col = mix(mix(zen, hor, .45) * .7, key * .62 + hor * .36, clamp(light + .16, 0., 1.)); col += key * S(.02, 0., d) * .22 * glow(p.x - sun.x, .35);
    c = mix(c, mix(col, hor * .8, (1. - n) * .45), m * (.94 - S(2.4, 3., k) * .5));
  }
  if (k > 2.) { float e = y - (lim - .02), s = S(2., 3., k); vec3 ea = mix(vec3(.01, .05, .14), vec3(.55, .65, .8), S(.5, .8, fb(vec2(p.x * 5. + t * .01, y * 14.)))) * S(-.4, .05, e); c = mix(c, e < 0. ? ea * .7 : c, s * S(.004, -.004, e)); c += vec3(.25, .6, 1.5) * exp(-abs(e) * 34.) * s; }
  return c + key * specks(p, vec2(.03, -.05 - heat * .05), 8., .05) * .35;
}`,

  // Brass wheels the size of houses, in a shaft of dusty light.
  clockwork: `
vec4 cog(vec2 p, float r, float n, float a) { // height, edge, and the direction of the slope
  vec2 q = rot(a) * p; float l = length(q), an = atan(q.y, q.x), tooth = S(-.35, .35, cos(an * n)) * r * .15, d = l - (r * .93 + tooth);
  float f = abs(fract(an / TAU * 5.) - .5) * TAU / 5. * l, hole = max(max(r * .30 - l, l - r * .70), r * .10 - (TAU / 10. * l - f)); d = max(d, -hole); d = max(d, r * .09 - l);
  float rim = min(abs(l - r * .78), abs(l - r * .24)); return vec4(d, rim, l, an); }
vec3 brass(vec4 g, vec2 p, float r, vec2 L, vec3 tone) {
  float e = S(-.012, 0., g.x), an = atan(p.y, p.x), li = atan(L.y - p.y, L.x - p.x), an2 = pw(.5 + .5 * cos(2. * (an - li) + 1.2), 5.);
  float grain = .82 + .3 * ns(vec2(g.z * 420., 1.)) * .7; vec3 c = tone * (.16 + an2 * .95) * grain; float edge = dot(normalize(p + 1e-4), normalize(L - p)); c += tone * e * (.35 + 1.1 * max(edge, 0.)); c *= 1. - .6 * S(.004, 0., g.y); c += vec3(1., .8, .5) * S(.004, 0., abs(g.y - .006)) * max(edge, 0.) * .5; return c; }
vec3 scene(vec2 p) {
  float a = R.x / R.y; vec2 L = vec2(-a * .5 - .1, 1.15); float T = left < -.5 ? t : t; vec3 c = mix(vec3(.010, .024, .026), vec3(.05, .085, .082), S(1.3, .1, length(p - L)));
  c *= .75 + .5 * f3(p * 7.); vec2 g = p * vec2(3.2, 4.4); g.x += floor(g.y) * .5; vec2 gf = abs(fract(g) - .5); c *= 1. - .5 * S(.485, .5, max(gf.x, gf.y)); c += vec3(.25, .18, .08) * S(.025, .015, length(gf - .43)) * .5;
  for (float k = 0.; k < 3.; k++) for (float j = 0.; j < 3.; j++) {
    float id = j + k * 3., r = (.12 + .13 * h1(id + 2.)) * (.8 + k * .28), dir = mod(id, 2.) < .5 ? 1. : -1.; vec2 at = vec2((mod(j, 2.) < .5 ? -1. : 1.) * (a * .5 - .03 + .06 * h1(id)) * (.55 + .22 * k), .12 + .36 * j + .14 * (h1(id + 7.) - .5));
    vec2 q = p - at; vec4 w = cog(q, r, floor(r * 90.), dir * T * .16 / r * .25 + id); float sh = S(.05, -.02, cog(q + vec2(-.018, .024) * (1. + k), r, floor(r * 90.), dir * T * .04 / r + id).x); c *= 1. - .5 * sh * (1. - S(.0015, -.0015, w.x)); vec3 b = brass(w, q, r, L - at, mix(vec3(.55, .34, .13), vec3(1.05, .66, .25), h1(id + 5.))); c = mix(c, mix(vec3(.03, .055, .055), b, .30 + .33 * k), S(.0015, -.0015, w.x));
  }
  vec2 q = p - vec2(0., .43); float R0 = min(.25, a * .43), l = length(q); // the dial
  if (l < R0 * 1.14) { float an = atan(q.x, q.y); vec3 f = vec3(.92, .78, .54) * (.30 + .5 * S(.45, -.1, length(q - (L - vec2(0., .43)) * .12))) * (.85 + .25 * f3(q * 26.)); float hr = abs(fract(an / TAU * 12. + .5) - .5) / 12. * TAU * l, mi = abs(fract(an / TAU * 60. + .5) - .5) / 60. * TAU * l; f = mix(f, vec3(.05, .03, .015), S(.005, .003, hr) * S(R0 * .74, R0 * .76, l) * S(R0 * .93, R0 * .91, l) + S(.0018, .001, mi) * S(R0 * .86, R0 * .87, l) * S(R0 * .93, R0 * .91, l));
    float gone = left < -.5 ? fract(t / 60.) : 1. - left, wa = mod(an + TAU, TAU) / TAU; f = mix(f, f * vec3(.85, .42, .16), step(wa, gone) * .55 * S(R0 * .72, R0 * .7, l)); f *= 1. - .5 * S(.012, 0., abs(l - R0 * .97));
    vec2 hv = rot(gone * TAU) * q; float hand = max(abs(hv.x) - .007 * (1. - hv.y / R0) - .001, abs(hv.y - R0 * .36) - R0 * .5); vec2 h3 = rot(gone * TAU) * (q + vec2(-.006, .010)); f *= 1. - .45 * S(.010, 0., max(abs(h3.x) - .006, abs(h3.y - R0 * .36) - R0 * .5)); f = mix(f, vec3(.05, .045, .05), S(.0015, 0., hand)); f = mix(f, vec3(1., .7, .3), S(.014, .012, l));
    float bez = S(R0, R0 * 1.004, l); vec2 nn = q / l; f = mix(f, vec3(1.05, .68, .28) * (.2 + pw(max(dot(nn, normalize(L)), 0.), 3.) * 1.6 + .4 * pw(max(-dot(nn, normalize(L)), 0.), 6.)), bez); c = mix(c, f * .85, S(R0 * 1.14, R0 * 1.135, l)); }
  float sh = 0.; for (float k = 0.; k < 4.; k++) sh += beam(p, L, .50 + k * .17 + .02 * sin(t * .2 + k), .045) * (.6 + .4 * sin(k * 3.)); c += vec3(1., .78, .44) * sh * .55 * (.6 + .6 * fb(p * 3. + vec2(t * .03, -t * .02))) * (1. + heat);
  return c + vec3(1., .75, .4) * specks(p, vec2(.01, .012), 11., .05) * (.4 + sh);
}`,

  // A pop-up book lit from inside: sheets of paper, each with its own shadow.
  carnival: `
vec3 pal(float i) { i = mod(floor(i + seed), 6.); return i < 1. ? vec3(.30, .13, .55) : i < 2. ? vec3(.06, .33, .38) : i < 3. ? vec3(.93, .56, .18) : i < 4. ? vec3(.13, .16, .46) : i < 5. ? vec3(.55, .25, .62) : vec3(.10, .42, .52); }
float edge(float x, float k) { float b = .60 - k * .092, s = h1(k + seed) * 9.; float hill = sin(x * (2.6 + k * .7) + s + t * .01 * k) * .04 + sin(x * 6.1 + s * 2.) * .014; if (mod(k + floor(seed), 2.) < .5) { float n = 6. + k, i = floor(x * n + s), f = abs(fract(x * n + s) - .5), h = h1(i + k * 9.); hill += h > .62 ? max(0., .055 * (1. - f * 3.2)) + step(f, .3) * .05 : h > .3 ? .055 * sqrt(max(0., 1. - f * f * 5.)) : 0.; } return b + hill; }
vec3 scene(vec2 p) {
  float a = R.x / R.y; vec2 m = vec2(a * (.22 * (h1(seed) < .5 ? -1. : 1.)), .70); vec2 d = p - m; float an = atan(d.y, d.x), l = length(d); vec3 A = pal(0.), B = pal(3.);
  float ray = S(-.12, .12, sin(an * 12. + t * .06)); vec3 c = mix(A * .32, mix(A, B, .4) * .62, ray) * (.55 + 1.4 * glow(l, .34)); c *= .88 + .24 * ns(p * 330.);
  for (float k = 3.; k > 0.; k--) { float r = .05 + k * .032, sh = S(r + .035, r - .01, length(d + vec2(-.006, .010))); c *= 1. - .35 * sh * step(r, l); c = mix(c, mix(vec3(1., .80, .46), vec3(.95, .50, .22), k / 3.) * (1.35 - k * .22), S(r + .001, r - .001, l)); }
  vec2 w = p - vec2(-m.x * .9, .58); float r = min(.17, a * .30), wl = length(w), wa = atan(w.y, w.x) + t * .09; float wheel = min(abs(wl - r) - .004, abs(wl - r * .82) - .002); wheel = min(wheel, max(abs(sin(wa * 5.)) * wl / 5. - .0016, wl - r)); wheel = min(wheel, max(abs(abs(w.x) + w.y * .42) - .005, max(w.y, -w.y - .3))); c *= 1. - .4 * S(.012, 0., wheel - .003); c = mix(c, vec3(.96, .86, .68) * .75, S(.0015, 0., wheel));
  float ca = (floor(wa / TAU * 10.) + .5) / 10. * TAU - t * .09; vec2 cb = w - r * vec2(cos(ca), sin(ca)) + vec2(0., .018); float cab = length(cb * vec2(1., 1.15)) - .017; c = mix(c, pal(floor(wa / TAU * 10.) + 2.) * 1.5 + .06, S(.0015, 0., cab)); c += vec3(1., .7, .3) * glow(length(cb), .008) * .8 * (1. + heat);
  for (float k = 0.; k < 6.; k++) { float e = edge(p.x, k), y = p.y; float under = e - y; c *= 1. - .62 * exp(-max(-under, 0.) * 34.) * step(under, 0.); vec3 s = mix(pal(k + 1.), vec3(.045, .035, .12), k * .125) * (.50 + .55 * exp(-under * 8.)) * (.9 + .2 * ns(p * vec2(300., 340.) + k * 30.)); s += vec3(1., .93, .78) * S(.0045, .0015, under) * .55; float win = step(.7, h2(floor(vec2(p.x * 52., y * 44.) + k * 5.))) * S(.32, .22, max(abs(fract(p.x * 52.) - .5), abs(fract(y * 44.) - .5))) * S(.02, .03, under) * S(.075, .06, under) * step(mod(k + floor(seed), 2.), .5); s += vec3(1.3, .72, .25) * win; c = mix(c, s, S(-.0006, .0006, under)); c += vec3(1., .62, .30) * .085 * exp(-abs(under + .02) * 16.) * (1. + heat); }
  for (float k = 0.; k < 3.; k++) { float y0 = .985 - k * .07, sag = .07 + .02 * k, n = 7. + k * 2., x = (p.x + .03 * k) * n, i = floor(x) + .5, yy = y0 - sag * (1. - sq(cos(p.x * 3.4 + k))); c = mix(c, vec3(.05, .04, .08), S(.0022, .001, abs(p.y - yy))); vec2 b = vec2(i / n - .03 * k, 0.); b.y = y0 - sag * (1. - sq(cos(b.x * 3.4 + k))) - .013; float bl = length(p - b); vec3 lc = mix(vec3(1., .62, .22), pal(i + k) * 2.4, .45); c += lc * (glow(bl, .010) * 1.7 + S(.008, .005, bl) * 1.5) * (.8 + .25 * sin(t * 2. + i * 2.)) * (1. + heat * .6); }
  vec2 cq = p * vec2(11., 7.) + vec2(sin(t * .4 + p.y * 9.) * .3, t * .33), ci = floor(cq); float ch = h2(ci); vec2 cf = rot(t * (ch - .5) * 3. + ch * 9.) * (fract(cq) - .5 - (ch - .5) * .4); c = mix(c, pal(ch * 40.) * 1.7 + .08, step(.8, ch) * S(.055, .04, max(abs(cf.x), abs(cf.y) * 2.2)));
  return c;
}`,

  // An empty house, a wet stage and the lights finding the star.
  theatre: `
vec3 scene(vec2 p) {
  float a = R.x / R.y, fl = .235, sx = (bossx - .5) * min(a, .72) * .8; vec2 s = p; float wet = step(p.y, fl), dep = fl - p.y; if (wet > .5) { p.y = fl + dep * 1.25 + (ns(vec2(p.x * 90., dep * 300.)) - .5) * .012 * (1. + dep * 14.); }
  vec3 c = vec3(.010, .011, .026) + vec3(.05, .055, .12) * glow(length(p - vec2(sx, .5)), .3) * (.6 + .5 * fb(p * 4. + t * .02));
  float ar = length((p - vec2(0., .34)) * vec2(1., .85)); for (float k = 0.; k < 4.; k++) { float r = .30 + k * .075, e = abs(ar - r); c += vec3(.55, .36, .14) * S(.006, 0., e) * .32 * (.5 + .5 * sin(atan(p.y - .34, p.x) * 40.)) + vec3(.9, .6, .25) * glow(e, .004) * .10; }
  float open = min(a * .5, .46) - .13 - .05 * S(.3, 1., p.y) + .035 * S(.62, .3, p.y) - .02 * S(.3, .22, p.y), ax = abs(p.x);
  for (float k = 0.; k < 2.; k++) { float at = open + k * .065, in_ = S(at - .001, at + .002, ax + .006 * sin(p.y * 16. + k * 3. + t * .4)); float u = (ax - at) * (30. - k * 6.) + sin(p.y * 5. + k * 2.) * .5 + .35 * f3(vec2(ax * 12., p.y * 3.)) + sin(t * .35 + p.y * 3.) * .10; float f = .5 + .5 * sin(u * 3.2), n = cos(u * 3.2); vec3 v = mix(vec3(.010, .012, .050), vec3(.085, .10, .36), pw(f, 1.6)); v += vec3(.42, .46, 1.) * pw(max(n * -sign(p.x - sx) * sign(p.x) * .5 + f * .5, 0.), 5.) * .34 * glow(ax - at, .16); v *= .5 + .7 * S(1.05, .25, p.y) + .35 * k * .0; v += vec3(1., .68, .30) * S(.008, .003, abs(p.y - (fl + .035 + .012 * f))) * .55; c *= 1. - .55 * S(at - .05, at, ax); c = mix(c, v, in_); }
  float vy = .955 - .055 * abs(sin(p.x * 7.5)), val = S(vy - .001, vy + .001, p.y); float vf = .5 + .5 * sin(p.x * 95. + sin(p.x * 15.) * 6. * (1. - p.y)); c *= 1. - .6 * S(vy - .05, vy, p.y) * (1. - val); c = mix(c, mix(vec3(.012, .014, .055), vec3(.11, .13, .42), vf), val); c += vec3(1.1, .72, .3) * S(.0045, .002, abs(p.y - vy)) * .9;
  if (wet > .5) { vec3 wood = vec3(.055, .038, .026) * (.6 + .7 * ns(vec2(s.x / (dep + .16) * 5., 3.))) * (1. - .5 * S(.47, .5, abs(fract(s.x / (dep + .16) * 1.6) - .5))); c = wood + c * .42 * exp(-dep * 2.); }
  float z = 0.; for (float k = 0.; k < 5.; k++) { vec2 from = vec2((k - 2.) * .26 * min(1., a + .3), 1.04); vec2 aim = k == 2. ? vec2(sx, fl) : vec2((k - 2.) * .10 + sin(t * .33 + k * 1.7) * .16, fl - .055); float an = atan(aim.x - from.x, from.y - aim.y); vec3 col = k == 2. ? vec3(1., .88, .66) : mod(k, 2.) < .5 ? vec3(.45, .52, 1.) : vec3(1., .62, .30); float b = beam(vec2(s.x, max(s.y, fl)), from, an, k == 2. ? .115 : .07); c += col * b * (k == 2. ? .60 : .34) * (.55 + .7 * fb(s * 3.5 + vec2(t * .04, k))) * (1. + hurt * .8 + heat * .4) * step(fl, s.y); vec2 e = (s - aim) * vec2(1., 3.6); c += col * exp(-dot(e, e) * (k == 2. ? 70. : 110.)) * .55 * wet; }
  float i = floor(s.x * 12.) + .5; vec2 b = s - vec2(i / 12., .055); c += vec3(1., .72, .36) * (glow(length(b), .012) * 1.3 + S(.008, .005, length(b)) * 2.) * (.8 + .3 * sin(t * 1.5 + i * 2.));
  float hx = s.x * 15., hi = floor(hx); vec2 hd = vec2(fract(hx) - .5, (s.y + .012 - .02 * h1(hi)) * 15.); c *= 1. - .97 * S(.02, -.02, min(length(hd - vec2(0., .32)) - .26, length(hd * vec2(.85, 1.) + vec2(0., .25)) - .42));
  return c + vec3(1., .85, .6) * specks(s, vec2(.006, .008), 10., .05) * .35;
}`,

  // A drawing that builds itself as the wall comes down.
  office: `
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float ln(float d, float w) { return S(w, w * .3, abs(d)) + .22 * glow(d, w * 3.); }
vec3 scene(vec2 p) {
  float a = R.x / R.y, H = .30, px = 1.6 / R.y; vec3 c = mix(vec3(.020, .085, .25), vec3(.006, .022, .085), length(p - vec2(-.1, .8))) * (.88 + .24 * f3(p * 5.) + .08 * ns(p * 420.)); vec3 ink = vec3(.52, .78, 1.);
  vec2 g = abs(fract(p * 40.) - .5), G = abs(fract(p * 8.) - .5); c += ink * (S(.5 - px * 40., .5, max(g.x, g.y)) * .045 + S(.5 - px * 8., .5, max(G.x, G.y)) * .11);
  if (p.y < H) { float z = .16 / (H - p.y + .004); vec2 f = vec2(p.x * z * 5., z * 3. + t * .12); vec2 q = abs(fract(f) - .5), w = vec2(5. * z, 18.75 * z * z) / R.y; vec2 L = S(.5 - w * 1.4, vec2(.5), q); c = mix(c, vec3(.008, .035, .13), .6); c += ink * max(L.x, L.y) * .55 * exp(-z * .06) * S(0., .05, H - p.y); }
  for (float k = 0.; k < 3.; k++) { float n = 5.4 - k * 1.1, x = p.x * n + k * 2.3 + t * .003 * (k + 1.), i = floor(x), f = fract(x) - .5, h = h1(i + k * 13. + seed), hh = (.10 + .34 * h * h1(i + 4.)) * (.75 + k * .25), grown = hh * clamp(.45 + done * 1.1 - h1(i * 5. + k) * .25, .25, 1.); vec2 q = vec2(f / n, p.y - H); float w = (.30 + .13 * h1(i + 8.)) / n, d = box(q - vec2(0., grown * .5 - .02), vec2(w, grown * .5 + .02)), side = box(q - vec2(w * 1.2, grown * .5 - .02 - w * .1), vec2(w * .2, grown * .5 + .02 - w * .1)); float up = step(H, p.y); c = mix(c, vec3(.010, .045, .16) + vec3(.02, .07, .17) * k, S(px, -px, min(d, side)) * .86 * up); float e = ln(d, px * 1.5) + ln(side, px * 1.2) * .6; vec2 wq = q * vec2(110., 85.), wf = abs(fract(wq) - .5); float win = S(.36, .30, max(wf.x, wf.y)) - S(.28, .22, max(wf.x, wf.y)); e += win * S(0., -.006, d) * .42; e += S(0., -.002, side) * S(.35, .5, abs(fract((q.x + q.y) * 95.) - .5)) * .35; c += ink * e * (.25 + .32 * k) * up; c += vec3(1., .82, .5) * S(.24, .18, max(wf.x, wf.y)) * S(0., -.006, d) * step(.86, h2(floor(wq) + i * 7.)) * up * (.7 + heat); float top = q.y - grown; c += ink * S(px * 1.4, 0., abs(top - .018)) * step(abs(q.x), w) * .5 * up; if (h > .6) { vec2 cr = q - vec2(0., grown); c += ink * (ln(max(abs(cr.x), abs(cr.y - .045) - .045), px) + ln(max(abs(cr.y - .08), abs(cr.x - .03 * cos(t * .2 + i)) - .06), px)) * .55 * step(0., cr.y) * up; } }
  vec2 q = p - vec2(a * .26, .76); float l = length(q), r = .115, an = atan(q.y, q.x) + t * .05; float e = ln(l - r, px * 1.4) + ln(l - r * .72, px) + ln(l - r * .22, px) + S(.5 - .05, .5, abs(fract(an / TAU * 72.) - .5)) * S(r * .9, r * .91, l) * S(r, r * .99, l) + ln(max(min(abs(q.x), abs(q.y)), l - r * 1.25), px * .8) * .7; vec2 m = rot(t * .12) * q; e += ln(max(abs(m.y), l - r), px * 1.4); c += ink * e * .5;
  vec2 q2 = p - vec2(-a * .30, .66); float hx = 0.; for (float k = 0.; k < 3.; k++) { vec2 w = rot(t * .07 * (k + 1.) + k) * q2; hx += ln(box(w, vec2(.05 + .022 * k)), px * 1.1); } c += ink * hx * .30;
  float sweep = fract(t * .06) * 1.6 - .3; c += ink * glow(p.y - sweep, .006) * .10; c += vec3(1., .86, .6) * glow(length(p - vec2(-a * .5, 1.05)), .34) * .13;
  return c + ink * specks(p, vec2(.01, .01), 9., .04) * .3;
}`,

  // A signal seen as a landscape.
  phosphor: `
vec3 scene(vec2 p) {
  float a = R.x / R.y, px = 1.5 / R.y; vec3 ph = mix(vec3(.10, 1., .50), vec3(.55, 1., .45), heat); vec3 c = vec3(.001, .010, .008) + vec3(.004, .055, .036) * glow(length(p - vec2(0., .62)), .32);
  vec2 g = abs(fract(p * 9.) - .5); c += ph * S(.5 - px * 9., .5, max(g.x, g.y)) * .035; vec2 m = p - vec2(0., .70); float l = length(m), r = min(.16, a * .30);
  float band = step(.5, fract((p.y - .70) * 34. - t * .3)) * S(.0, -.12, m.y) ; vec3 sun = mix(vec3(.75, 1., .55), vec3(.05, .55, .32), S(r, -r, m.y)); c += sun * S(r, r - .003, l) * (1. - band) * .75 + ph * glow(max(l - r, 0.), .05) * .30; c += stars(p, 30.) * ph * .7 * S(.45, .8, p.y) * step(r, l);
  float best = 0.; vec3 land = c;
  for (float i = 0.; i < 30.; i++) { float f = fract(i / 30. - t * .012), z = 1. - f, y0 = .47 - .50 * pw(z, 1.7), persp = .35 + z * 1.5; float x = p.x / persp, row = floor(i / 30. - t * .012) * 30. + i; row = i - floor(i / 30. - t * .012) * 30.; float mid = S(.10, .55, abs(x)); float h = (ridge(vec2(x * 3.1 + 4., row * .19)) * (.05 + .30 * mid) + f3(vec2(x * 24., t * 1.5 + row)) * .012 * (1. + heat * 3. + jolt * 5.)) * persp * .62; float y = y0 + h, d = p.y - y; if (i < 0.) break; float w = px * (.7 + z * 1.2), line = S(w, w * .2, abs(d)) * 1.25 + glow(d, .0035 + z * .003) * .30; float fog = S(0., .30, z) * .85 + .10; float key = z; if (d < 0. && key > best) { land = vec3(.001, .012, .009) * (1. - z) + ph * .012 * exp(d * 14.); best = key; } if (key >= best) { land += ph * line * fog; } }
  c = land; float sy = .885 + .02 * sin(p.x * 22. + t * 2.6) * sin(p.x * 5. - t) * (1. + heat * 2.) * S(a * .5, 0., abs(p.x)); c += ph * (S(px * 1.5, 0., abs(p.y - sy)) + glow(p.y - sy, .006) * .35) * .7;
  c *= .82 + .18 * sin(gl_FragCoord.y * 1.6); c += ph * glow(fract(p.y + t * .05) - .5, .02) * .025; return c + ph * specks(p, vec2(0., .03), 9., .04) * .35;
}`,

  // Sun through coloured glass into a dark nave.
  glasshouse: `
vec3 gem(float h) { h = fract(h + seed * .137); return h < .28 ? vec3(.03, .09, .62) : h < .44 ? vec3(.78, .34, .05) : h < .62 ? vec3(.02, .30, .27) : h < .80 ? vec3(.24, .06, .52) : h < .9 ? vec3(.70, .56, .34) : vec3(.10, .30, .62); }
vec4 pane(vec2 p, float n) { vec2 i = floor(p * n), f = fract(p * n); float a = 9., b = 9.; vec2 w = i; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y); vec2 o_ = g + .5 + .42 * (vec2(h2(i + g), h2(i + g + 9.)) * 2. - 1.) - f; float d = dot(o_, o_); if (d < a) { b = a; a = d; w = i + g; } else b = min(b, d); } float e = sqrt(b) - sqrt(a), h = h2(w + seed); return vec4(gem(h) * (.55 + .7 * h2(w + 3.)) * (.75 + .4 * f3(p * n * 2.6)) * S(.05, .13, e), e); }
vec3 rose(vec2 q, float r) { float l = length(q) / r, an = atan(q.y, q.x) + .13; if (l > 1.) return vec3(0.); float ringN = l < .24 ? 0. : l < .58 ? 1. : 2., n = ringN < .5 ? 6. : ringN < 1.5 ? 12. : 24., k = floor(an / TAU * n), f = abs(fract(an / TAU * n) - .5); vec3 c = gem(h1(mod(k, ringN < 1.5 ? 3. : 4.) + ringN * 7.)) * (.85 + .5 * f3(q * 60.)); float lead = S(.5 - .035 / max(l * n / 8., .3), .5, f); lead = max(lead, S(.022, .010, min(min(abs(l - .24), abs(l - .58)), abs(l - .97)))); vec2 pt = vec2(f * TAU / n * l, l - (ringN > 1.5 ? .78 : .42)); lead = max(lead, S(.02, .008, abs(length(pt) - (ringN > 1.5 ? .085 : .10)))); if (length(pt) < .09) c = gem(h1(k + ringN) + .4) * 1.2; return c * (1. - lead); }
float lancet(vec2 q, float w, float h) { q.x = abs(q.x); return q.y < h ? q.x - w : length(q - vec2(-w * .6, h)) - w * 1.6; }
vec3 scene(vec2 p) {
  float a = R.x / R.y, fl = .21; vec2 s = p; float dep = fl - p.y, wet = step(p.y, fl); if (wet > .5) { p.y = fl + dep * 1.15; p.x += (ns(vec2(p.x * 40., dep * 160.)) - .5) * .02; }
  vec2 rc = vec2(0., .70); float rr = min(.215, a * .40); vec3 stone = vec3(.030, .027, .050) * (.6 + .6 * f3(p * 9.)); vec2 b = p * vec2(11., 17.); b.x += .5 * floor(b.y); vec2 bf = abs(fract(b) - .5); stone *= 1. - .35 * S(.46, .5, max(bf.x, bf.y)); vec3 c = stone; float glowT = 1.5 + heat + .25 * done;
  c += rose(p - rc, rr) * glowT; float rl = length(p - rc) - rr; c += vec3(.20, .16, .16) * S(.022, .0, abs(rl - .012)) * (.5 + .5 * dot(normalize(p - rc), vec2(-.5, .8)));
  for (float k = 0.; k < 3.; k++) { float x0 = min(a * .5 - .055, .30) + k * .23, w = .055; vec2 q = vec2(abs(p.x) - x0, p.y - .31); float d = lancet(q, w, .27); if (d < 0. && q.y > 0.) { vec4 g = pane(q + vec2(k * 3. + step(0., p.x) * 9., 0.), 34.); float bar = S(.0035, .0015, min(abs(q.x), abs(fract(q.y * 7.) - .5) / 7.)); c = g.rgb * glowT * .85 * (1. - bar); } else c += vec3(.17, .14, .15) * S(.013, 0., abs(d - .006)) * step(-.012, q.y); }
  for (float k = 0.; k < 2.; k++) { float x0 = min(a * .5, .42) * (k < .5 ? .60 : 1.12), w = .021 + .010 * k, d = abs(abs(p.x) - x0) / w; if (d < 1.) { float n = sin(d * PI * .5), fl_ = .7 + .3 * cos((abs(p.x) - x0) / w * 14.); c = vec3(.085, .075, .11) * (1. - n * .8) * fl_ + vec3(.30, .20, .35) * pw(n, 6.) * .18; } }
  if (wet > .5) { vec2 t_ = vec2(s.x / (dep + .15), 1. / (dep + .15)) * 1.7; float ch = mod(floor(t_.x) + floor(t_.y), 2.); c = c * .33 * exp(-dep * 1.5) + vec3(.020, .018, .034) * (.6 + ch); vec2 q = vec2((s.x - .02) / (.55 + dep), (dep - .085) * 2.6 / (.7 + dep)); c += rose(q, .24) * .42 * (1. + heat) * S(1., .4, length(q) / .24); }
  vec2 d = s - rc; float an = atan(d.x, -d.y), l = length(d); float sh = S(.95, .0, abs(an)) * S(rr * .7, rr * 1.6, l) * exp(-l * 1.1); vec3 sc = vec3(0.); for (float k = 0.; k < 7.; k++) { float o_ = (k - 3.) * .22 + .03 * sin(t * .15 + k); sc += (gem(h1(k + 2.)) * .7 + .3) * exp(-sq((an - o_) / .075)); } c += sc * sh * .30 * (.55 + .7 * fb(vec2(an * 6., l * 3. - t * .03))) * (1. + heat * .7);
  for (float k = -4.; k < 5.; k++) { vec2 q = s - vec2(k * .115, .10 + .018 * abs(k)); float fk = .85 + .2 * sin(t * 7. + k * 9.) * sin(t * 3.1 + k); c += vec3(1., .55, .16) * (glow(length(q * vec2(1.5, .8)), .0065) * 1.6 * fk + glow(length(q), .05) * .05); c = mix(c, vec3(.55, .46, .34) * .45, S(.0045, .0035, abs(q.x)) * step(q.y, -.008) * step(-.05, q.y)); }
  return c + vec3(1., .85, .65) * specks(s, vec2(.006, -.008), 10., .045) * (.25 + sh);
}`,

  // Under a sky that somebody drew and then set turning.
  tent: `
float arc(float d, float w) { return S(w, w * .2, abs(d)) + .3 * glow(d, w * 3.); }
vec3 scene(vec2 p) {
  float a = R.x / R.y, px = 1.5 / R.y; vec2 q = p * 1.9 + vec2(t * .006, 1.); vec2 w = vec2(fb(q), fb(q + 5.2)); float n = fb(q + w * 1.9 + t * .01), m = fb(q * 1.6 - w * 1.4 + 8.); vec3 c = vec3(.006, .007, .034); c += vec3(.16, .09, .62) * pw(n, 2.2) * 1.5 + vec3(.80, .26, .55) * sq(S(.42, .85, n * w.x * 2.1)) * .55 + vec3(.05, .42, .62) * sq(S(.45, .8, m)) * .5; c *= .7 + .6 * ns(q * 1.1); c += (stars(p, 26.) * 1.4 + stars(p + 3., 55.) * .8 + stars(p + 9., 95.) * .5) * (.6 + n);
  vec2 o_ = p - vec2(0., .60); float l = length(o_), r = min(.30, a * .56); vec3 au = vec3(1.05, .72, .34); float e = arc(l - r, px * 1.7) + arc(l - r * .93, px) + arc(l - r * .52, px * 1.2); float an = atan(o_.y, o_.x) + t * .02; e += S(.42, .5, abs(fract(an / TAU * 72.) - .5)) * S(r * .935, r * .94, l) * S(r, r * .995, l) * .8;
  for (float k = 0.; k < 3.; k++) { vec2 v = rot(k * 1.05 + t * .05 * (k - 1.3)) * o_; v.y *= 2.3 + k * .7; float d = length(v) - r * (.86 - k * .13); e += arc(d * .55, px * 1.2) * .75; float pa = t * (.16 + k * .07) + k * 2.; vec2 pl = v - r * (.86 - k * .13) * vec2(cos(pa), sin(pa)); pl.y /= 2.3 + k * .7; float z = .013 + .006 * k, pd = length(pl); c = mix(c, mix(vec3(.12, .20, .75), vec3(1., .66, .36), h1(k + 3.)) * (.15 + 1.3 * S(-z, z, pl.y - pl.x * .5)), S(z, z - .002, pd)); c += au * glow(max(pd - z, 0.), .008) * .35; }
  float sa = abs(fract(an / TAU * 12.) - .5) * 2.; float sr = r * (.13 + .11 * sq(1. - sa)); c += au * (S(sr + .002, sr - .002, l) * 1.3 + glow(l, .05) * .9 * (1. + heat)); c = mix(c, vec3(1.6, 1.25, .75), S(r * .10, r * .095, l)); c += au * e * .62;
  float ps = mod(t * .07, 5.); for (float k = 0.; k < 9.; k++) { vec2 A = vec2((h1(k + seed) - .5) * a * .96, .16 + .80 * h1(k * 3. + seed)), B = vec2((h1(k + 1. + seed) - .5) * a * .96, .16 + .80 * h1(k * 3. + 3. + seed)); vec2 ab = B - A, ap = p - A; float h = clamp(dot(ap, ab) / dot(ab, ab), 0., 1.); if (length(ab) < .42) c += vec3(.55, .65, 1.) * S(px, 0., length(ap - ab * h)) * .28; c += vec3(.8, .88, 1.) * (glow(length(ap), .0035) * 1.3 + glow(ap.x, .0016) * glow(ap.y, .016) * .6 + glow(ap.y, .0016) * glow(ap.x, .016) * .6); }
  float dr = abs(p.x) - (a * .5 - .02 - .16 * pw(S(.30, 1.05, p.y), 1.6) - .05 * S(.35, 0., p.y)); float f = .5 + .5 * sin((abs(p.x) * 60. + p.y * 9.) + sin(p.y * 7.) * 1.5); vec3 cl = mix(vec3(.018, .012, .07), vec3(.20, .12, .46), pw(f, 1.7)) * (.4 + .8 * glow(l, .4)); c = mix(c * (1. - .5 * S(-.05, 0., dr)), cl, S(-.001, .001, dr)); c += au * S(.0035, .001, abs(dr)) * .6;
  float gy = .095 + .02 * sin(p.x * 4.); vec2 bq = p - vec2(0., .125); float bl = length(bq), br = .085; c = mix(c, vec3(.03, .018, .075) * (.5 + f * .5), S(.002, -.002, p.y - gy + .02)); if (bl < br) { vec3 N = vec3(bq, sqrt(br * br - bl * bl)) / br; float sw = fb(N.xy * 2.6 + vec2(t * .10, -t * .06) + fb(N.xy * 3. - t * .05) * 1.6); c = mix(vec3(.05, .04, .26), vec3(.65, .55, 1.4), S(.3, .8, sw)) * (.35 + .8 * N.z) + vec3(1.) * pw(max(dot(N, normalize(vec3(-.5, .6, .62))), 0.), 40.) * 1.6 + au * pw(1. - N.z, 3.) * .6; } c += vec3(.45, .38, 1.) * glow(max(bl - br, 0.), .035) * .4 * (1. + heat);
  return c + au * specks(p, vec2(.004, .014), 9., .05) * .6;
}`,
};

// How much light each picture lets in: they sit behind a game, in the dark.
const LIGHT = { town: 0.36, ascent: 0.34, clockwork: 0.4, carnival: 0.42, theatre: 0.55, office: 0.42, phosphor: 0.75, glasshouse: 0.75, tent: 0.62 };

const QUAD = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
const lin = c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2);

// Pixels worked out for one picture. Mist and light are soft, so few will do.
const BUDGET = [560e3, 300e3, 150e3];

let one = null;
export function vista() { return (one ??= new Vista()); }

class Vista {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = 16;
    this.made = {};
    this.on = false;
    this.level = 0;
    const gl = this.gl = this.canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) return;
    // Software rendering would take longer over one picture than a frame lasts.
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    this.on = !/swiftshader|llvmpipe|software|basic render/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '');
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.on = false; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.made = {}; this.on = true; });
  }

  // One step lighter. False if there is none left.
  ease() {
    if (this.level === BUDGET.length - 1) return false;
    this.level++;
    return true;
  }

  program(id) {
    if (this.made[id]) return this.made[id];
    const { gl } = this;
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, HEAD + `const float EXPOSURE = ${LIGHT[id] ?? 0.42};` + SCENES[id] + TAIL]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.error(id, gl.getShaderInfoLog(gl.getAttachedShaders(p)[1]));
      this.on = false; // the 2D scenery takes over
      return null;
    }
    const at = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
    return (this.made[id] = { p, at });
  }

  // Paint a place and copy it over the whole of `g`. False if it could not.
  paint(g, id, w, h, s, budget = BUDGET[this.level]) {
    if (!this.on) return false;
    const made = this.program(id);
    if (!made) return false;
    const { gl, canvas } = this;
    const k = min(1, Math.sqrt(budget / (w * h)));
    const [W, H] = [max(1, Math.round(w * k)), max(1, Math.round(h * k))];
    if (canvas.width < W) canvas.width = W;
    if (canvas.height < H) canvas.height = H;
    gl.viewport(0, 0, W, H);
    gl.useProgram(made.p);
    const { at } = made;
    const set = (n, v) => gl.uniform1f(at[n], v);
    const T = THEMES[s.world];
    gl.uniform2f(at.R, W, H);
    set('t', s.t + 20);
    set('heat', s.heat);
    set('jolt', s.jolt);
    set('left', s.left ?? -1);
    set('depth', s.depth);
    set('done', s.done);
    set('seed', s.seed % 97);
    set('hurt', s.boss?.hurt ?? 0);
    set('bossx', (s.boss?.x ?? 360) / 720);
    set('hp', s.boss?.hp ?? 1);
    gl.uniform1i(at.world, s.world);
    gl.uniform3fv(at['K[0]'], [T.sky[0], T.sky[1], T.sun, ...T.layers, T.light].flatMap(lin));
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    g.drawImage(canvas, 0, canvas.height - H, W, H, 0, 0, w, h);
    return true;
  }
}
const { min, max } = Math;
