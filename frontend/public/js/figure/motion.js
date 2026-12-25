/* Move definitions -> pose at a moment in time. See tools/figure/MOVES.md for the format. */
import { mix, norm, slerpDir } from './math.js';

const DIRS = new Set(['dir', 'fore', 'elbow', 'knee', 'thumb', 'fingers', 'palm', 'look']);
const flip = (v, k) => (Array.isArray(v) && v.length === 3 && typeof v[0] === 'number' && k !== 'curl' ? [-v[0], v[1], v[2]] : v);
const mirror = (spec) => { const o = {}; for (const k in spec) o[k] = flip(spec[k], k); return o; };
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const merge = (a, b) => { const o = Object.assign({}, a); for (const k in b) o[k] = isObj(b[k]) && isObj(o[k]) ? merge(o[k], b[k]) : b[k]; return o; };

// base + key overrides -> one complete pose with separate left and right limbs
export const fullPose = (base, key) => {
  const p = merge({ rot: [0, 0, 0], spine: [0, 0, 0], neck: [0, 0, 0], shrug: [0, 0], ...(base || {}) }, key || {}); const o = {};
  for (const k in p) if (!['arms', 'legs'].includes(k)) o[k] = p[k];
  for (const [both, l, r] of [['arms', 'armL', 'armR'], ['legs', 'legL', 'legR']]) { const b = p[both]; if (b || p[l]) o[l] = merge(b || {}, p[l] || {}); if (b || p[r]) o[r] = merge(b ? mirror(b) : {}, p[r] || {}); }
  return o;
};
const blend = (a, b, t, key) => {
  if (a == null || b == null) return a == null ? b : a;
  if (typeof a === 'number') return a + (b - a) * t;
  if (Array.isArray(a)) return typeof a[0] !== 'number' ? a : DIRS.has(key) ? slerpDir(a, b, t) : mix(a, b, t);
  if (isObj(a)) { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = blend(a[k], b[k], t, k); return o; }
  return t < 0.5 ? a : b;
};
// smooth closed curve through cyclic keys (walking, cycling, rowing)
const spline = (q, t, key) => {
  const [a, b, c, d] = q; if (b == null) return b;
  if (typeof b === 'number') return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  if (Array.isArray(b)) { if (typeof b[0] !== 'number') return b; const v = b.map((_, i) => spline([a[i], b[i], c[i], d[i]], t)); return DIRS.has(key) ? norm(v) : v; }
  if (isObj(b)) { const o = {}; for (const k in b) o[k] = spline([a[k] ?? b[k], b[k], c[k] ?? b[k], d[k] ?? b[k]], t, k); return o; }
  return t < 0.5 ? b : c;
};
const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
const soft = (t) => 0.2 * t + 0.8 * ease(t); // some speed at the ends, so repetitions flow

export class Motion {
  constructor(move) {
    this.keys = move.keys.map((k) => fullPose(move.base, k)); const n = this.keys.length;
    this.loop = move.cycle === 'loop';
    if (this.loop) { this.steps = null; this.length = move.seconds || 2; }
    else {
      const [go, hold, back, rest] = move.tempo || [1.6, 0.25, 1.1, 0.35];
      this.steps = move.path ? move.path.map(([to, s, h]) => ({ to, s, h: h || 0 })) : n === 1 ? [{ to: 0, s: 0.01, h: 3 }] : [{ to: n - 1, s: go, h: hold }, { to: 0, s: back, h: rest }];
      this.through = !move.path && n > 2; // one stroke runs smoothly through the middle keys instead of slowing down at each
      this.length = this.steps.reduce((a, s) => a + s.s + s.h, 0);
    }
  }
  // seconds -> { pose, key progress 0..1 between first and last key }
  at(sec) {
    const n = this.keys.length;
    if (this.loop) { const u = (((sec / this.length) % 1) + 1) % 1 * n; const i = Math.floor(u); const k = (j) => this.keys[(j + n) % n]; return { pose: n < 3 ? blend(k(i), k(i + 1), ease(u - i)) : spline([k(i - 1), k(i), k(i + 1), k(i + 2)], u - i), u: u / n }; }
    let t = ((sec % this.length) + this.length) % this.length; let from = this.steps[this.steps.length - 1].to;
    for (const s of this.steps) { if (t <= s.s + s.h) { const e = s.s ? soft(Math.min(1, t / s.s)) : 1; if (this.through) { const v = from + (s.to - from) * e, i = Math.min(n - 2, Math.floor(v)), k = (j) => this.keys[Math.min(n - 1, Math.max(0, j))]; return { pose: spline([k(i - 1), k(i), k(i + 1), k(i + 2)], v - i), u: v / (n - 1) }; } return { pose: blend(this.keys[from], this.keys[s.to], e), u: (from + (s.to - from) * e) / Math.max(1, n - 1) }; } t -= s.s + s.h; from = s.to; }
    return { pose: this.keys[0], u: 0 };
  }
  key(i) { return this.keys[(i + this.keys.length) % this.keys.length]; }
  blend(i, t) { return blend(this.keys[i], this.keys[i + 1], t); }
}
