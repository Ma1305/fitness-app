/* Flyes, push-up variants, bench dip, decline press machine and assisted dip machine. */
import { T, V, MAT, GEAR, group, tube, beam, path, ball, pad, disc, at, line, register } from '../gear.js';
import { add, sub, mul, dot, cross, len, norm, perp, qbasis } from '../math.js';

const D = Math.PI / 180, both = (f) => [f(1), f(-1)];
// parts between the light and the body must not throw stripes on it; with soft (VSM) shadows a mesh that receives them also casts them, hence both flags
const calm = (o) => { o.traverse((m) => { m.castShadow = m.receiveShadow = false; }); return o; };
// upholstered board in the side plane: its face runs from a to b ([y, z]); side 1 puts the padding below or in front of that line, -1 behind it
const board = (a, b, w, th, side) => { const dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz), k = (side * th) / 2 / l; return pad([0, (a[0] + b[0]) / 2 - dz * k, (a[1] + b[1]) / 2 + dy * k], [w, th, l], [Math.atan2(-dy, dz) / D, 0, 0]); };
// tower with a weight stack at depth z; lift(h) raises the selected plates
const tower = (z, h) => {
  const slice = (i) => pad([0, 0.11 + i * 0.05, z], [0.23, 0.044, 0.11], null, MAT.plate, 0.004), up = group([6, 7, 8, 9, 10, 11].map(slice), tube([0, 0.4, z], [0, 0.76, z], 0.011, MAT.chrome)), cord = line(0.004);
  return { obj: group(both((s) => [beam([s * 0.17, 0, z], [s * 0.17, h, z], 0.055), tube([s * 0.075, 0.07, z], [s * 0.075, h, z], 0.009, MAT.chrome)]), [0, 1, 2, 3, 4, 5].map(slice), beam([-0.1975, h, z], [0.1975, h, z], 0.055), beam([-0.32, 0.03, z], [0.32, 0.03, z], 0.06), up, cord), lift: (d) => { up.position.y = d; cord.userData.set([0, 0.76 + d, z], [0, h, z]); } };
};
// cable tower with the free end of its cable in our hands: pull(point, state) draws the cable to that point and lifts the pinned plates by what is drawn out beyond `rest` metres
const towerTo = (g) => {
  const end = [0, 1, 0], f = (g.face || 0) * D, [x, , z] = g.p, top = g.top || 2.2; const c = GEAR.cable({ ...g, to: end, attach: 'none' }); const pulley = [x + Math.sin(f) * 0.085, g.height, z + Math.cos(f) * 0.085];
  const pin = group([0, 1, 2].map((i) => pad([0, 0.588 + i * 0.052, 0], [0.17, 0.045, 0.075], null, MAT.plate)), tube([0, 0.7, 0], [0, 0.755, 0], 0.013, MAT.chrome)), wire = line(0.0035); pin.position.set(x, 0, z); pin.rotation.y = f;
  c.obj.traverse((m) => { if (m.isMesh && m.position.y > 0.1) calm(m); }); calm(pin); calm(wire); // only the base of the tower keeps its shadow
  return { obj: group(c.obj, pin, wire), pulley, pull: (p, st) => { end.splice(0, 3, ...p); c.update(st); const up = Math.max(0, len(sub(pulley, p)) - (g.rest || 0)); pin.position.y = up; wire.userData.set([x, 0.75 + up, z], [x, top, z]); } };
};

register({
  // flat bench in one piece, standing across the lifter
  'press-variants-flat-bench': (g) => {
    const y = 0.43, L = 1.1, x = L / 2 - 0.14; const legs = both((s) => [beam([s * (x - 0.03), y - 0.09, 0], [s * (x + 0.03), 0.03, 0], 0.05), beam([s * (x + 0.03), 0.025, -0.2], [s * (x + 0.03), 0.025, 0.2], 0.05)]);
    return { obj: at(group(pad([0, y - 0.035, 0], [L, 0.07, 0.28]), beam([-x, y - 0.092, 0], [x, y - 0.092, 0], 0.05), legs, beam([-x - 0.03, 0.03, 0], [x + 0.03, 0.03, 0], 0.045)), g.p) };
  },
  // decline bench in one piece: the pad slopes down to the head, the knees bend over one roll and the insteps hook under the other
  'press-variants-decline-bench': (g) => {
    const a = g.angle * D, [oy, oz] = g.at, [s0, s1] = g.span; const P = (s, h) => [0, oy + Math.sin(a) * s + Math.cos(a) * h, oz + Math.cos(a) * s - Math.sin(a) * h];
    const roll = (y, z, r) => tube([-0.23, y, z], [0.23, y, z], r, MAT.pad), foot = (z) => beam([-0.26, 0.025, z], [0.26, 0.025, z], 0.05); const [, ky, kz] = P(s1 + 0.055, 0.007), [fy, fz] = g.roll, zf = oz + 0.36, zb = oz - 0.70;
    return { obj: group(pad(P((s0 + s1) / 2, -0.035), [0.28, 0.07, s1 - s0], [-g.angle, 0, 0]), beam(P(s0 + 0.14, -0.093), P(s1 + 0.02, -0.093), 0.045), roll(ky, kz, 0.054), beam(P(s1 + 0.01, -0.093), [0, fy, fz], 0.04), roll(fy, fz, 0.046), beam([0, 0.03, zf], P(0.12, -0.1), 0.05), beam([0, 0.03, zb], P(-0.56, -0.1), 0.05), foot(zf), foot(zb), beam([0, 0.03, zb], [0, 0.03, zf], 0.05)) };
  },
  // D-handle: grip tube in the fist of `to`, a strap from both tube ends to the clip. Where the cable runs back along the arm, the strap lies taut around wrist and thumb instead of cutting through them
  'press-variants-cable-handle': (g) => {
    const t = towerTo(g), w = g.half || 0.066, L = g.strap || 0.17, N = 6, k = g.to === 'handR' ? 'R' : 'L'; const grip = group(tube([-w, 0, 0], [w, 0, 0], 0.0165, MAT.grip), tube([-w - 0.008, 0, 0], [-w, 0, 0], 0.02, MAT.chrome), tube([w, 0, 0], [w + 0.008, 0, 0], 0.02, MAT.chrome)), legs = [1, -1].map((e) => ({ e, parts: Array.from({ length: N }, () => line(0.0055, MAT.chrome)) })), cl = group(ball([0, 0, 0], 0.015, MAT.chrome), tube([0, 0, 0], [0, 0, 0.055], 0.0065, MAT.chrome)); const o = group(t.obj, grip, legs.map((l) => l.parts), cl);
    return { obj: o, update: (st) => {
      const s = st.side[k], c = s.gripW, x = s.thumbW, y = perp(s.palmW, x), arm = norm(sub(s.elbowW, s.wristW)), back = perp(mul(s.palmW, -1), arm);
      const away = (p, a, b, r) => { const e = sub(b, a), q = add(a, mul(e, Math.min(1, Math.max(0, dot(sub(p, a), e) / dot(e, e))))), v = sub(p, q); return len(v) < r ? add(q, mul(norm(v), r)) : p; };
      const T1 = st.rig.P['f11' + k], T2 = st.rig.P['f12' + k], over = (p) => { const u = Math.max(-0.03, dot(sub(p, s.wristW), arm)), q = add(s.wristW, mul(arm, u)), v = add(sub(p, q), mul(back, 0.012)), r = 0.038 + 0.08 * Math.max(0, u); return away(len(v) < r ? add(q, mul(v, r / len(v))) : p, T1, T2, 0.027); };
      let K = add(c, mul(norm(sub(t.pulley, c)), L)); K = add(K, mul(back, Math.max(0, 0.056 - dot(sub(K, s.wristW), back)))); const d = norm(sub(t.pulley, K));
      at(grip, c, qbasis(x, y, cross(x, y))); legs.forEach(({ e, parts }) => { const A = add(c, mul(x, w * e)), P = Array.from({ length: N + 1 }, (_, i) => add(A, mul(sub(K, A), i / N))); for (let n = 0; n < 8; n++) for (let i = 1; i < N; i++) P[i] = over(mul(add(P[i - 1], P[i + 1]), 0.5)); parts.forEach((l, i) => l.userData.set(P[i], P[i + 1])); });
      const cx = perp([1, 0, 0], d); at(cl, K, qbasis(cx, cross(d, cx), d)); t.pull(add(K, mul(d, 0.05)), st); } };
  },
  // decline press: reclined chair and two levers that hang from hinges in front of the head, so the handles travel forward, down and a little together. A lever ends ahead of the fist (g.bend) and a thin bent bar runs back to the grip, which keeps the near hand and the chest in view. The levers are modelled where the first key holds them (left hand at g.home) and turn about the axis that carries the hand to g.end
  'press-variants-decline-machine': (g) => {
    const [hy, hz] = g.hip, c = Math.cos(g.recline * D), s = Math.sin(g.recline * D), f = -0.081, y = hy - 0.093; const B = (u, d) => [hy + c * u + s * (f + d), hz - s * u + c * (f + d)], X = (p) => [0, ...p], top = B(0.52, -0.095);
    const [px, py, pz] = g.pivot, [hx, y0, z0] = g.home, zt = g.tower, t = tower(zt, py + 0.075), P0 = V(g.pivot), A0 = V(g.home).sub(P0).cross(V(g.end).sub(P0)).normalize(), full = V(g.home).sub(P0).angleTo(V(g.end).sub(P0));
    const levers = both((q) => {
      const m = new T.Vector3(q, 1, 1), p = V(g.pivot).multiply(m), k = [q * px, ...g.bend], arm = group(beam([q * px, py, pz], k, 0.05), disc(k, [1, 0, 0], 0.031, 0.056, MAT.light), path([k, [q * px, y0 + 0.035, z0 + 0.062], [q * (px - 0.012), y0 + 0.008, z0 + 0.018], [q * (hx + 0.07), y0, z0]], 0.0125, MAT.chrome)); arm.position.copy(p).negate(); const turn = group(arm); turn.position.copy(p); return { q, p, home: V(g.home).multiply(m).sub(p), axis: A0.clone().multiply(m), turn };
    });
    const chair = group(board([y, hz - 0.10], [y, hz + 0.26], 0.36, 0.075, 1), board(B(-0.02, 0), B(0.58, 0), 0.30, 0.07, -1), board(B(0.655, g.head), B(0.80, g.head), 0.20, 0.06, -1), beam(X(B(0.50, -0.09)), X(B(0.735, g.head - 0.075)), 0.045), beam(X(B(-0.06, -0.095)), X(top), 0.055), beam([0, 0.03, hz + 0.08], [0, y - 0.07, hz + 0.08], 0.07), beam([0, y - 0.095, hz + 0.20], [0, y - 0.095, B(0, -0.095)[1]], 0.055));
    const frame = group(both((q) => [beam([q * 0.17, py + 0.075, zt], [q * px, py + 0.075, zt], 0.055), beam([q * px, py + 0.075, zt - 0.0275], [q * px, py + 0.075, pz + 0.04], 0.055), beam([q * px, 0.03, zt], [q * px, py + 0.075, zt], 0.055), disc([q * px, py, pz], [1, 0, 0], 0.045, 0.10, MAT.light), beam([q * px, py + 0.06, pz], [q * px, py, pz], 0.03), beam([q * px, 0.03, zt], [q * px, 0.03, 0.12], 0.06)]), beam([-px, 0.03, zt], [px, 0.03, zt], 0.06), beam([-px, 0.03, 0.09], [px, 0.03, 0.09], 0.06), beam([0, 0.03, zt], [0, 0.03, 0.09], 0.06), beam([0, ...top], [0, 0.03, zt + 0.16], 0.055));
    return { obj: group(chair, frame, t.obj, calm(group(levers.map((l) => l.turn)))), update: (st) => {
      const w = levers.map(({ q, p, home, axis, turn }) => { const v = V(st.side[q > 0 ? 'L' : 'R'].gripW).sub(p), a = Math.atan2(axis.dot(home.clone().cross(v)), home.dot(v)); turn.quaternion.setFromAxisAngle(axis, a); turn.scale.setScalar(v.length() / home.length()); return Math.abs(a); }); t.lift(0.15 * (w[0] + w[1]) / full);
    } };
  },
  // assisted dip: two handles that reach from the tower to the lifter, a knee pad that rides on rails; the stack sinks as the pad helps the lifter up
  'press-variants-assist-dip': (g) => {
    const H = g.height, X = g.x, Z = 0.74, h1 = 1.6, zs = Z + 0.06, slice = (i) => pad([0, 0.11 + i * 0.05, zs], [0.22, 0.044, 0.1], null, MAT.plate, 0.004); const up = group([6, 7, 8, 9, 10].map(slice), tube([0, 0.12, zs], [0, 0.68, zs], 0.008, MAT.chrome)), cord = line(0.004);
    const sled = group(pad([0, -0.0375, -0.09], [0.40, 0.075, 0.48]), beam([0, -0.095, -0.24], [0, -0.095, 0.60], 0.06), beam([0, -0.12, 0.20], [0, -0.24, 0.58], 0.045), pad([0, -0.12, 0.60], [0.22, 0.30, 0.05], null, MAT.light, 0.01));
    const o = group(both((s) => [
      beam([s * X, 0, Z], [s * X, h1, Z], 0.06), beam([s * X, 0.03, Z + 0.2], [s * X, 0.03, -0.44], 0.06), tube([s * 0.07, 0.05, 0.62], [s * 0.07, h1 - 0.12, 0.62], 0.012, MAT.chrome),
      tube([s * X, H, Z], [s * X, H, -0.125], 0.0165, MAT.light), tube([s * X, H, -0.13], [s * X, H, 0.12], 0.0185, MAT.grip), beam([s * X, H - 0.36, Z], [s * X, H - 0.012, 0.36], 0.04),
      beam([s * X, 0.03, 0.06], [s * X, 0.18, 0.06], 0.045), pad([s * (X + 0.07), 0.19, 0.06], [0.22, 0.03, 0.20], null, MAT.rubber, 0.008),
    ]), beam([-X, h1, Z], [X, h1, Z], 0.06), beam([-X, h1 - 0.12, 0.64], [X, h1 - 0.12, 0.64], 0.05), beam([-X, 0.05, 0.62], [X, 0.05, 0.62], 0.05), beam([-X, 0.03, -0.42], [X, 0.03, -0.42], 0.05), both((s) => tube([s * 0.055, 0.08, zs], [s * 0.055, h1, zs], 0.009, MAT.chrome)), [0, 1, 2, 3, 4, 5].map(slice), up, cord, sled);
    return { obj: o, update: (st) => { const y = (st.side.L.kneeW[1] + st.side.R.kneeW[1]) / 2 - 0.045, d = Math.max(0, g.top - y); sled.position.y = y; up.position.y = d; cord.userData.set([0, 0.66 + d, zs], [0, h1, zs]); } };
  },
});

const PAIR = [{ type: 'dumbbell', hand: 'L' }, { type: 'dumbbell', hand: 'R' }], UP = [0, 1, 0];
const FLAT = { hips: [0, 0.506, -0.06], rot: [-79.8, 0, 0], spine: [-14, 0, 0], neck: [-14, 0, 0], shrug: [-6, -14], legs: { foot: [0.29, 0, 0.32], yaw: 16, knee: [0.4, 1, 0.3] } };

// n steps from pose a to pose b. A power above 1 leaves a slowly, one below 1 arrives slowly: used around straight arms, where a few millimetres of travel already bend the elbow a lot
const blend = (a, b, t) => (typeof a === 'number' ? a + (b - a) * t : Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * t) : Object.fromEntries(Object.keys(a).map((k) => [k, blend(a[k], b[k], t)])));
const ramp = (a, b, n, pow) => Array.from({ length: n + 1 }, (_, i) => blend(a, b, pow < 1 ? 1 - (1 - i / n) ** (1 / pow) : (i / n) ** pow));
// push-ups: the feet roll over the planted toes and the hips swing about the ankles, so the legs stay straight all the way. ball = [height, depth] of the toe contact; both ends give [foot pitch, trunk pitch, spine, neck, shoulder lift, shoulder reach, leg angle when it differs from the trunk]
const swing = ([y, z], a, b) => ramp(a, b, 4, 1.35).map(([p, th, spine, neck, lift, fwd, leg = th]) => {
  const c = Math.cos(p * D), s = Math.sin(p * D);
  return { hips: [0, y + 0.074 * c + 0.146 * s + 0.892 * Math.cos(leg * D), z + 0.074 * s - 0.146 * c + 0.892 * Math.sin(leg * D)], rot: [th, 0, 0], spine: [spine, 0, 0], neck: [neck, 0, 0], shrug: [lift, fwd], legs: { pitch: p } };
});
const toes = (y, z) => ({ foot: [0.08, y, z], at: 'ball', yaw: 0, knee: [0, -1, 0.1] });
// decline press: hinge of the left lever and the left hand at both ends of the stroke; the hand travels on the arc between them (t = 0..1, beyond 1 it goes on)
const HINGE = [0.46, 1.56, 0.4533], HOME = [0.35, 0.87, 0.045], REACH = [0.27, 0.7741, 0.4182];
const onArc = (t) => { const a = HOME.map((v, i) => v - HINGE[i]), b = REACH.map((v, i) => v - HINGE[i]), d = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], w = Math.acos(d(a, b) / Math.sqrt(d(a, a) * d(b, b))); return a.map((v, i) => HINGE[i] + (v * Math.sin((1 - t) * w) + b[i] * Math.sin(t * w)) / Math.sin(w)); };
const press = (a, b) => ramp(a, b, 4, 0.74).map(({ t, elbow, ...rest }) => ({ ...rest, arms: { grip: onArc(t), elbow } }));

export const MOVES = {
  'dumbbell-fly': {
    primary: ['chest'], secondary: ['front-delts', 'biceps'],
    view: [40, 17], tempo: [2.0, 0.3, 1.4, 0.3], guide: ['elbowL'], gear: [{ type: 'bench', back: 0 }, ...PAIR],
    base: { ...FLAT, arms: { bend: 26, curl: 0.8 } },
    keys: [{ arms: { dir: [0.095, 1, 0.13], fore: [-1, 0, 0], thumb: [0, 0.13, -1] } }, { arms: { dir: [1, -0.16, 0.18], fore: UP, thumb: [0.17, 0, -1] } }],
    wrong: { text: 'Straight arms dropped far below the chest', keys: [{ arms: { dir: [-0.05, 1, 0.13], fore: [-1, 0, 0], bend: 8, thumb: [0, 0.13, -1] } }, { arms: { dir: [1, -0.5, 0.05], fore: UP, bend: 8, thumb: [0.05, 0, -1] } }] },
  },
  'decline-dumbbell-fly': {
    primary: ['chest'], secondary: ['front-delts', 'biceps'],
    view: [145, 15], tempo: [2.0, 0.3, 1.4, 0.3], guide: ['elbowL'], gear: [{ type: 'press-variants-decline-bench', angle: 17, at: [0.53, 0], span: [-0.90, 0.272], roll: [0.494, 0.660] }, ...PAIR], fit: [[0.28, 0, 0.38], [-0.28, 0, 0.38], [0.28, 0, -0.72], [-0.28, 0, -0.72]],
    base: { hips: [0, 0.6033, -0.0224], rot: [-98, 0, 0], spine: [-12, 0, 0], neck: [-14, 0, 0], shrug: [-6, -14], legs: { dir: [0.06, 0.45, 1], bend: 80, knee: [0.05, 1, 0], ankle: -8 }, arms: { bend: 26, curl: 0.8 } },
    keys: [{ arms: { dir: [0.095, 1, 0.11], fore: [-1, 0, 0], thumb: [0, 0.11, -1] } }, { arms: { dir: [1, -0.12, 0.24], fore: UP, thumb: [0.23, 0, -1] } }],
    wrong: { text: 'Dumbbells drift back over the face', guide: ['shoulderL'], keys: [{ arms: { dir: [0.095, 1, -0.50], fore: [-1, 0, 0], thumb: [0, -0.5, -1] } }, { arms: { dir: [1, -0.05, -0.30], fore: UP, thumb: [-0.3, 0, -1] } }] },
  },
  'machine-decline-chest-press': {
    primary: ['chest'], secondary: ['triceps', 'front-delts'],
    view: [75, 8], tempo: [1.1, 0.25, 1.8, 0.4], guide: ['elbowL'], gear: [{ type: 'handles', len: 0.15 }, { type: 'press-variants-decline-machine', hip: [0.555, 0], recline: 22, head: 0.06, tower: -0.60, pivot: HINGE, bend: [0.985, 0.185], home: HOME, end: REACH }], fit: [[0.46, 1.66, 0.48], [-0.46, 1.66, 0.48], [0.46, 1.66, -0.63], [0.46, 0, -0.63]],
    base: { hips: [0, 0.555, 0], rot: [-17.5, 0, 0], spine: [-6, 0, 0], neck: [10, 0, 0], shrug: [-6, -14], legs: { foot: [0.17, 0, 0.44], yaw: 12 }, arms: { thumb: [-1, 0, 0], curl: 0.78 } },
    keys: press({ t: 0, elbow: [0.6, -0.7, -0.5] }, { t: 1, elbow: [0.6, -0.8, 0] }),
    wrong: { text: 'Shoulders roll forward, back leaves the pad', guide: ['spine'], keys: press({ t: 0, elbow: [0.6, -0.7, -0.5], rot: [-17.5, 0, 0], spine: [-6, 0, 0], neck: [10, 0, 0], shrug: [-6, -14] }, { t: 1.66, elbow: [0.9, -0.4, 0], rot: [-12, 0, 0], spine: [18, 0, 0], neck: [-6, 0, 0], shrug: [10, 22] }) },
  },
  'low-to-high-cable-fly': {
    primary: ['chest'], secondary: ['front-delts'],
    view: [20, 5], tempo: [1.2, 0.4, 1.9, 0.3], guide: ['elbowL'], fit: [[1.15, 0.2, -0.5], [-1.15, 0.2, -0.5], [0, 1.95, 0.37]], gear: [{ type: 'press-variants-cable-handle', p: [1.21, 0, -0.42], face: 270, height: 0.18, rest: 0.75, to: 'handL' }, { type: 'press-variants-cable-handle', p: [-1.21, 0, -0.42], face: 90, height: 0.18, rest: 0.75, to: 'handR' }],
    base: { hips: [0, 0.93, 0.03], rot: [8, 0, 0], neck: [-6, 0, 0], shrug: [-8, -10], legL: { foot: [0.12, 0, 0.22], yaw: 6 }, legR: { foot: [-0.12, 0, -0.18], yaw: 14 }, arms: { bend: 22, curl: 0.72 } },
    keys: [{ arms: { dir: [0.62, -0.75, -0.55], fore: [0, 0.2, 1], thumb: [0.8, 0.6, 0] } }, { arms: { dir: [0.66, -0.55, 0.52], fore: [-0.65, 0.5, 0.72], thumb: [0.75, 0.65, 0] } }, { arms: { dir: [-0.02, -0.11, 1], fore: [-0.85, 0.5, 0], thumb: [0.65, 0.75, 0] } }],
    wrong: { text: 'Hands swing above the head, torso rocks back', keys: [{ rot: [14, 0, 0], arms: { dir: [0.62, -0.75, -0.55], fore: [0, 0.2, 1], thumb: [0.8, 0.6, 0] } }, { rot: [-8, 0, 0], spine: [-14, 0, 0], arms: { dir: [-0.05, 0.6, 1], fore: [-0.75, 0.6, -0.4], thumb: [0.7, 0.6, -0.25] } }] },
  },
  'push-up': {
    primary: ['chest', 'triceps', 'front-delts'], secondary: ['abs'],
    view: [62, 12], tempo: [1.6, 0.2, 1.1, 0.35], guide: ['elbowL'], gear: [{ type: 'mat', p: [0, 0, -0.1] }],
    base: { arms: { flat: [0.27, 0.016, 0.47], fingers: [-0.1, 0, 1], palm: [0, -1, 0], elbow: [0.7, 0.3, -0.75] }, legs: toes(0.0376, -0.842) },
    keys: swing([0.0376, -0.842], [78, 72.3, 0, -10, 0, 6], [78, 89.4, 0, -14, -6, -10]),
    wrong: { text: 'Hips sag and elbows flare', guide: ['spine'], keys: swing([0.0376, -0.842], [78, 82, -34, -10, 0, 4], [78, 93, -34, 4, 4, 0]).map((k, i) => ({ ...k, arms: { elbow: [0.9 + i * 0.025, 0.4 + i * 0.1, -0.4 + i * 0.12] } })) },
  },
  'diamond-push-up': {
    primary: ['triceps', 'chest'], secondary: ['front-delts', 'abs'],
    view: [37, 15], tempo: [1.6, 0.2, 1.1, 0.35], guide: ['elbowL'], gear: [{ type: 'mat', p: [0, 0, -0.1] }],
    base: { arms: { flat: [0.1155, 0.016, 0.43], fingers: [-0.515, 0, 0.857], palm: [0, -1, 0], elbow: [0.5, 0.4, -1] }, legs: toes(0.0376, -0.842) },
    keys: swing([0.0376, -0.842], [78, 72.7, 0, -10, 0, 6], [78, 89.7, 0, -14, -6, -10]),
    wrong: { text: 'Elbows flare out to the sides', base: { arms: { flat: [0.134, 0.016, 0.43], fingers: [-0.766, 0, 0.643] } }, keys: swing([0.0376, -0.842], [78, 72.6, 0, -10, 4, 6], [78, 85, 0, -12, 12, 4]).map((k, i) => ({ ...k, arms: { elbow: [0.9 + i * 0.025, 0.4 + i * 0.1, -0.5 + i * 0.15] } })) },
  },
  'decline-push-up': {
    primary: ['chest', 'front-delts', 'triceps'], secondary: ['abs'],
    view: [62, 10], tempo: [1.6, 0.2, 1.1, 0.35], guide: ['elbowL'], gear: [{ type: 'press-variants-flat-bench', p: [0, 0, -0.86] }], fit: [[0.5, 0, -0.66], [0.5, 0, -1.06], [-0.5, 0, -0.66]],
    base: { arms: { flat: [0.29, 0.006, 0.505], fingers: [-0.1, 0, 1], palm: [0, -1, 0], elbow: [0.8, 0.5, -0.6] }, legs: toes(0.456, -0.86) },
    keys: swing([0.456, -0.86], [82, 89.8, 0, -10, 0, 6], [92, 107.3, -3, -30, -6, -12]),
    wrong: { text: 'Hips sag and the lower back arches', guide: ['spine'], keys: swing([0.456, -0.86], [82, 100.4, -42, 0, 0, 4], [90, 112.5, -42, 6, 4, -4]) },
  },
  'incline-push-up': {
    primary: ['chest', 'front-delts', 'triceps'], secondary: ['abs'],
    view: [62, 10], tempo: [1.6, 0.2, 1.1, 0.35], guide: ['elbowL'], gear: [{ type: 'press-variants-flat-bench', p: [0, 0, 0.435] }], fit: [[0.5, 0, 0.24], [0.5, 0, 0.64], [-0.5, 0, 0.64]],
    base: { arms: { flat: [0.27, 0.436, 0.42], fingers: [-0.1, 0, 1], palm: [0, -1, 0], elbow: [0.7, 0.3, -0.75] }, legs: toes(0.0164, -0.842) },
    keys: swing([0.0164, -0.842], [64, 51.5, 0, -8, 0, 6], [64, 70, 0, -12, -6, -12]),
    wrong: { text: 'Hips stick up, chest stops short of the bench', guide: ['hipL'], keys: swing([0.0164, -0.842], [64, 68.6, 0, -8, 0, 6, 40], [64, 82, 0, -12, 0, 0, 46]) },
  },
  'bench-dip': {
    primary: ['triceps'], secondary: ['chest', 'front-delts'],
    view: [96, 9], tempo: [1.8, 0.2, 1.1, 0.4], guide: ['elbowL'], gear: [{ type: 'press-variants-flat-bench', p: [0, 0, -0.14] }], fit: [[0.5, 0, -0.34], [-0.5, 0, -0.34], [0.5, 0, 0.06]],
    base: { arms: { flat: [0.24, 0.433, -0.051], fingers: [0, -0.18, 1], palm: [0, -1, -0.18], elbow: [0.15, 0, -1], hand: 'hook', curl: 0.6 }, legs: { foot: [0.10, -0.006, 0.85], at: 'heel', pitch: -18, yaw: 4, knee: [0.1, 1, 0.2] } },
    keys: ramp({ hips: [0, 0.521, 0.10], rot: [-4.5, 0, 0], neck: [2, 0, 0], shrug: [-8, -6] }, { hips: [0, 0.247, 0.104], rot: [-1.5, 0, 0], neck: [0, 0, 0], shrug: [-4, 0] }, 4, 1.35),
    wrong: { text: 'Hips drift away from the bench, shoulders shrug', keys: ramp({ hips: [0, 0.486, 0.165], rot: [-10, 0, 0], spine: [0, 0, 0], neck: [6, 0, 0], shrug: [2, 0] }, { hips: [0, 0.20, 0.32], rot: [-22, 0, 0], spine: [8, 0, 0], neck: [4, 0, 0], shrug: [18, 10] }, 4, 1.35) },
  },
  'assisted-dip-machine': {
    primary: ['chest', 'triceps', 'front-delts'], secondary: ['upper-back'],
    view: [60, 8], tempo: [1.8, 0.2, 1.1, 0.4], guide: ['elbowL'], gear: [{ type: 'press-variants-assist-dip', height: 0.98, x: 0.29, top: 0.68 }], fit: [[0.36, 0.05, 0], [0.3, 0.05, 0.8], [-0.3, 1.6, 0.74]],
    base: { arms: { grip: [0.29, 0.98, 0], thumb: [0, 0, 1], elbow: [0.35, 0, -1], curl: 0.76 }, legs: { ankle: 45 } },
    keys: ramp({ hips: [0, 1.151, -0.045], rot: [5, 0, 0], neck: [-3, 0, 0], shrug: [-8, 0], legs: { dir: [0.02, -0.989, 0.147], bend: 98.5 } }, { hips: [0, 0.898, -0.03], rot: [24, 0, 0], neck: [-10, 0, 0], shrug: [-4, -4], legs: { dir: [0.02, -0.993, 0.113], bend: 96.5 } }, 4, 1.35),
    wrong: { text: 'Dropping past parallel with shrugged shoulders', keys: ramp({ hips: [0, 1.151, -0.045], rot: [5, 0, 0], spine: [0, 0, 0], neck: [-3, 0, 0], shrug: [-8, 0], legs: { dir: [0.02, -0.989, 0.147], bend: 98.5 } }, { hips: [0, 0.772, -0.058], rot: [16, 0, 0], spine: [13, 0, 0], neck: [-4, 0, 0], shrug: [22, 14], legs: { dir: [0.02, -0.984, 0.177], bend: 100.2 } }, 4, 1.35) },
  },
};
