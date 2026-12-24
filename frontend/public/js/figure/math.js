/* Small vector and quaternion helpers on plain arrays. Quaternions are [x, y, z, w]. Angles are degrees. */
export const D = Math.PI / 180;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// component of a perpendicular to unit vector n; falls back to any perpendicular when they are parallel
export const perp = (a, n) => { const p = sub(a, mul(n, dot(a, n))); if (len(p) > 1e-5) return norm(p); return norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); };
export const nlerp = (a, b, t) => norm(mix(a, b, t));
// great-circle blend of two directions
export const slerpDir = (a, b, t) => { a = norm(a); b = norm(b); const c = clamp(dot(a, b), -1, 1); if (c > 0.9995 || c < -0.9995) return nlerp(a, b, t); const w = Math.acos(c), s = Math.sin(w); return add(mul(a, Math.sin((1 - t) * w) / s), mul(b, Math.sin(t * w) / s)); };

export const ID = [0, 0, 0, 1];
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qinv = (q) => [-q[0], -q[1], -q[2], q[3]];
export const qrot = (q, v) => { const u = [q[0], q[1], q[2]]; const t = mul(cross(u, v), 2); return add(add(v, mul(t, q[3])), cross(u, t)); };
export const axis = (n, deg) => { const h = deg * D / 2, s = Math.sin(h); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(h)]; };
export const X = (d) => axis([1, 0, 0], d), Y = (d) => axis([0, 1, 0], d), Z = (d) => axis([0, 0, 1], d);
export const qnorm = (q) => { const l = Math.hypot(...q) || 1; return q.map((x) => x / l); };
export const qslerp = (a, b, t) => { let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (c < 0) { b = b.map((x) => -x); c = -c; } if (c > 0.9995) return qnorm(a.map((x, i) => x + (b[i] - x) * t)); const w = Math.acos(c), s = Math.sin(w); return a.map((x, i) => (x * Math.sin((1 - t) * w) + b[i] * Math.sin(t * w)) / s); };
// shortest rotation taking unit a to unit b
export const qfrom = (a, b) => { const c = dot(a, b); if (c < -0.99999) { const p = perp([1, 0, 0], a); return [p[0], p[1], p[2], 0]; } const v = cross(a, b); return qnorm([v[0], v[1], v[2], 1 + c]); };
// rotation whose columns are the orthonormal axes x, y, z
export const qbasis = (x, y, z) => {
  const t = x[0] + y[1] + z[2]; let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
  return qnorm(q);
};
// rotation taking the frame (main axis a0, hinge h0) to (a1, h1); hinges need not be exactly perpendicular
export const qframe = (a0, h0, a1, h1) => { const f = (a, h) => { const y = perp(h, a); return qbasis(a, y, cross(a, y)); }; return qmul(f(a1, h1), qinv(f(a0, h0))); };
// signed twist (degrees) of q about unit axis n
export const twistOf = (q, n) => { let a = 2 * Math.atan2(q[0] * n[0] + q[1] * n[1] + q[2] * n[2], q[3]); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; return a / D; };
