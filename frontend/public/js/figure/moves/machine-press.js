/* Seated machines for chest, shoulders and upper back. Every machine arm is a rigid part that turns about a fixed pivot and ends at the hand, so the middle key of each press lies on that arc; the weight stack rises with the arms. */
import { T, V, MAT, group, tube, beam, ball, pad, disc, line, register } from '../gear.js';

register({
  ...(() => {
    const D = Math.PI / 180, both = (f) => [f(1), f(-1)], side = (st, s) => st.side[s > 0 ? 'L' : 'R'];
    // moving machine arms would throw confusing shadows on the body; with soft (VSM) shadows a mesh that receives them also casts them
    const calm = (o) => { o.traverse((m) => { m.castShadow = m.receiveShadow = false; }); return o; };
    // upholstered board in the side plane: its face runs from a to b ([y, z]); k = 1 puts the padding below or in front of that line, -1 behind it
    const board = (a, b, w, th, k) => { const dy = b[0] - a[0], dz = b[1] - a[1], f = (k * th) / 2 / Math.hypot(dy, dz); return pad([0, (a[0] + b[0]) / 2 - dz * f, (a[1] + b[1]) / 2 + dy * f], [w, th, Math.hypot(dy, dz)], [Math.atan2(-dy, dz) / D, 0, 0]); };
    // tower with a weight stack at depth z; lift(h) raises the selected plates
    const tower = (z, h) => {
      const slice = (i) => pad([0, 0.11 + i * 0.05, z], [0.23, 0.044, 0.11], null, MAT.plate, 0.004), f = -0.085 * Math.sign(z), up = group([6, 7, 8, 9, 10, 11].map(slice), tube([0, 0.4, z], [0, 0.76, z], 0.011, MAT.chrome), tube([0, 0.41, z], [0, 0.41, z + f], 0.006, MAT.chrome), ball([0, 0.41, z + f], 0.013, MAT.ring)), cord = line(0.004);
      return { obj: group(both((s) => [beam([s * 0.17, 0, z], [s * 0.17, h, z], 0.055), tube([s * 0.075, 0.07, z], [s * 0.075, h, z], 0.009, MAT.chrome)]), [0, 1, 2, 3, 4, 5].map(slice), beam([-0.1975, h, z], [0.1975, h, z], 0.055), beam([-0.32, 0.03, z], [0.32, 0.03, z], 0.06), up, cord), lift: (d) => { up.position.y = d; cord.userData.set([0, 0.76 + d, z], [0, h, z]); } };
    };
    // two mirrored arms, modelled where they are in the first key (`home` = the point that the left arm carries), turning about `axis` through `pivot`. carried(arm state, s) gives that point; the grip by default
    const arms = (g, model, carried) => {
      const P0 = V(g.pivot), H0 = V(g.home), E0 = V(g.end), A0 = g.axis ? V(g.axis) : H0.clone().sub(P0).cross(E0.clone().sub(P0)).normalize();
      const flat = (p, P, A) => { const v = p.clone().sub(P); return v.addScaledVector(A, -v.dot(A)); }, turned = (P, A, a, b) => { const u = flat(a, P, A), v = flat(b, P, A); return [Math.atan2(A.dot(u.clone().cross(v)), u.dot(v)), v.length() / u.length()]; }, full = Math.abs(turned(P0, A0, H0, E0)[0]);
      const sides = both((s) => { const m = new T.Vector3(s, 1, 1), P = P0.clone().multiply(m), arm = group(model(s)); arm.position.copy(P).negate(); return { s, P, H: H0.clone().multiply(m), A: A0.clone().multiply(m), turn: group(arm) }; });
      return { obj: group(sides.map((q) => q.turn)), update: (st) => sides.reduce((sum, { s, P, H, A, turn }) => { const a = side(st, s), [w, k] = turned(P, A, H, V(carried ? carried(a, s) : a.gripW)); turn.position.copy(P); turn.quaternion.setFromAxisAngle(A, w); turn.scale.setScalar(k); return sum + Math.abs(w) / full / 2; }, 0) };
    };
    // seat, reclined back pad, head cushion standing `head` proud of it, and the post that carries them; hip = [y, z] of the hips, recline from vertical
    const chair = (g) => {
      const [hy, hz] = g.hip, c = Math.cos(g.recline * D), s = Math.sin(g.recline * D), f = -0.081, y = hy - 0.093, t = (g.tilt || 0) * D; const B = (u, d) => [hy + c * u + s * (f + d), hz - s * u + c * (f + d)], S = (d) => [y + Math.sin(t) * d, hz + Math.cos(t) * d], top = B(0.52, -0.095), X = (p) => [0, ...p];
      return { top: X(top), obj: group(board(S(-0.10), S(0.26), 0.36, 0.075, 1), board(B(-0.02, 0), B(0.58, 0), 0.30, 0.07, -1), g.head && [board(B(0.655, g.head), B(0.80, g.head), 0.20, 0.06, -1), beam(X(B(0.50, -0.09)), X(B(0.735, g.head - 0.075)), 0.045)], beam(X(B(-0.06, -0.095)), X(top), 0.055), beam([0, 0.03, hz + 0.08], [0, y - 0.07, hz + 0.08], 0.07), beam([0, y - 0.095, hz + 0.20], [0, y - 0.095, B(0, -0.095)[1]], 0.055)) };
    };
    // seat without a back for the machines with a chest pad ([[y, z] low, [y, z] high] of its face)
    const stool = (g) => { const y = g.hip[0] - 0.097, [a, b] = g.chest; return group(board([y, -0.14], [y, 0.13], 0.33, 0.075, 1), beam([0, 0.03, 0], [0, y - 0.07, 0], 0.07), board(a, b, 0.25, 0.07, 1)); };
    const bearing = (p, axis, w) => disc(p, axis, 0.043, w, MAT.light), elbow = (p, w = 0.05) => disc(p, [1, 0, 0], w / 2, w, MAT.frame), floor = (z0, z1) => [beam([0, 0.03, z0], [0, 0.03, z1], 0.06), beam([-0.26, 0.03, z1], [0.26, 0.03, z1], 0.06)];

    return {
      // chest press: the arms stand on low pivots beside the feet
      'machine-press-chest': (g) => {
        const c = chair(g), t = tower(g.tower, 1.5), [px, py, pz] = g.pivot, [hx, y, z] = g.home, rail = (x) => beam([x, 0.03, g.tower], [x, 0.03, pz + 0.12], 0.06), cross = (q) => beam([-px, 0.03, q], [px, 0.03, q], 0.06);
        const a = arms(g, (s) => [beam([s * px, py - 0.02, pz], [s * px, y - 0.10, z + 0.035], 0.044), beam([s * px, y - 0.10, z + 0.035], [s * px, y + 0.02, z], 0.044), elbow([s * px, y - 0.10, z + 0.035], 0.044), tube([s * px, y, z], [s * (hx + 0.06), y, z], 0.013, MAT.chrome)]);
        return { obj: group(c.obj, t.obj, a.obj, both((s) => [rail(s * px), bearing([s * px, py, pz], [1, 0, 0], 0.13), [-0.045, 0.045].map((d) => beam([s * px + d, 0.03, pz], [s * px + d, py + 0.03, pz], 0.035))]), cross(g.tower), cross(0.08), beam([0, 0.03, g.tower], [0, 0.03, 0.08], 0.06), beam(c.top, [0, 0.03, g.tower + 0.03], 0.055)), update: (st) => t.lift(0.3 * a.update(st)) };
      },
      // incline and shoulder press: the arms come forward past the head from a shaft on the tower
      'machine-press-over': (g) => {
        const c = chair(g), [px, py, pz] = g.pivot, z0 = pz - 0.06, t = tower(z0, py + 0.09), [hx, y, z] = g.home;
        const a = arms(g, (s) => [beam([s * px, py, pz], [s * px, ...g.bend], 0.05), beam([s * px, ...g.bend], [s * px, y, z], 0.05), elbow([s * px, ...g.bend]), elbow([s * px, y, z]), tube([s * px, y, z], [s * (hx + 0.06), y, z], 0.013, MAT.chrome)]);
        return { obj: group(c.obj, t.obj, calm(a.obj), tube([-px, py, pz], [px, py, pz], 0.022, MAT.chrome), both((s) => bearing([s * px, py, pz], [1, 0, 0], 0.09)), floor(z0, 0.10), beam(c.top, [0, 0.03, z0 + 0.2], 0.055)), update: (st) => t.lift(0.3 * a.update(st)) };
      },
      // pec deck: upright handles on arms that turn about the shoulders. The height of `pivot` puts the arms at the waist (handles stand on them) or above the head (handles hang). With `chest` the lifter faces the tower and leans on a chest pad
      'machine-press-deck': (g) => {
        const [px, py, pz] = g.pivot, [hx, y, z] = g.home, z0 = g.tower, over = py > y, k = over ? 1 : -1, t = tower(z0, over ? py - 0.03 : 1.36), c = g.chest ? null : chair(g);
        const a = arms({ ...g, axis: [0, 1, 0] }, (s) => [beam([s * px, py, pz], [s * hx, py, z], 0.042), disc([s * hx, py, z], [0, 1, 0], 0.03, 0.07, MAT.light)]), drops = both((s) => ({ s, o: group(tube([0, k * 0.07, 0], [0, py + k * 0.045 - y, 0], 0.016, MAT.chrome)) }));
        const swing = group(a.obj, drops.map((d) => d.o), both((s) => [beam([s * 0.17, py - 0.06, z0], [s * px, py - 0.06, pz], 0.05), bearing([s * px, py - 0.02, pz], [0, 1, 0], 0.13)]));
        return { obj: group(t.obj, calm(swing), c ? [c.obj, floor(z0, 0.10), beam(c.top, [0, 0.03, z0 + 0.1], 0.055)] : [stool(g), floor(z0, -0.06), beam([0, 0.03, g.chest[1][1] + 0.17], [0, g.chest[1][0] - 0.05, g.chest[1][1] + 0.095], 0.055)]), update: (st) => { t.lift(0.3 * a.update(st)); drops.forEach((d) => d.o.position.copy(V(side(st, d.s).gripW))); } };
      },
      // lateral raise: the arms turn about the shoulder joints and carry a roller just above the elbow and a handle for the hand
      'machine-press-lateral': (g) => {
        const c = chair(g), t = tower(g.tower, 1.28), [px, py, pz] = g.pivot, [hx, y, z] = g.home; const R = Math.hypot(hx - px, y - py), out = (a, s) => { const u = V(a.elbowW).sub(V(a.shoulderW)); return new T.Vector3(-u.y * s, u.x * s, 0).normalize(); };
        // the roller lies on the outside of the upper arm where the rigid lever of length R meets it
        const roll = (a, s) => { const n = out(a, s), u = new T.Vector3(n.y * s, -n.x * s, 0), q = V(a.shoulderW).addScaledVector(n, 0.085).sub(new T.Vector3(px * s, py, 0)).setZ(0), b = q.dot(u); return q.addScaledVector(u, Math.sqrt(Math.max(0, b * b - q.lengthSq() + R * R)) - b).add(new T.Vector3(px * s, py, z)); };
        const a = arms({ ...g, axis: [0, 0, 1] }, (s) => [beam([s * px, py, pz], [s * hx, y, pz], 0.045), tube([s * hx, y, pz - 0.02], [s * hx, y, z + 0.075], 0.014, MAT.chrome), tube([s * hx, y, z - 0.06], [s * hx, y, z + 0.06], 0.045, MAT.pad)], (q, s) => roll(q, s).toArray()), rods = both((s) => ({ s, l: [line(0.0135, MAT.frame), line(0.0135, MAT.frame), ball([0, 0, 0], 0.0135, MAT.frame)] }));
        return { obj: group(c.obj, t.obj, calm(group(a.obj, rods.map((r) => r.l))), both((s) => [bearing([s * px, py, pz - 0.02], [0, 0, 1], 0.09), beam([s * 0.17, py, g.tower], [s * px, py, pz - 0.05], 0.05)]), floor(g.tower, 0.10), beam(c.top, [0, 0.03, g.tower + 0.1], 0.055)), update: (st) => { t.lift(0.3 * a.update(st)); for (const { s, l } of rods) { const q = side(st, s), p = roll(q, s).setZ(z + 0.07), e = V(q.gripW).addScaledVector(V(q.thumbW), -0.075), k = e.clone().addScaledVector(out(q, s), 0.06); l[0].userData.set(p.toArray(), k.toArray()); l[1].userData.set(k.toArray(), e.toArray()); l[2].position.copy(k); } } };
      },
      // chest-supported row: the arms hang from a shaft in front of the lifter, the grips swivel at their upper end
      'machine-press-row': (g) => {
        const [px, py, pz] = g.pivot, [hx, y, z] = g.home, z0 = g.tower, t = tower(z0, py + 0.05), zp = (g.chest[0][1] + g.chest[1][1]) / 2 + 0.07, yp = (g.chest[0][0] + g.chest[1][0]) / 2;
        const a = arms(g, (s) => [beam([s * px, py, pz], [s * px, y, z], 0.05), elbow([s * px, y, z]), beam([s * px, y, z], [s * (hx - 0.02), y, z], 0.036)], (q) => V(q.gripW).addScaledVector(V(q.thumbW), 0.085).toArray());
        return { obj: group(calm(t.obj), calm(group(a.obj, tube([-px, py, pz], [px, py, pz], 0.022, MAT.chrome), both((s) => [bearing([s * px, py, pz], [1, 0, 0], 0.09), beam([s * 0.17, py + 0.05, z0], [s * 0.17, py, pz - 0.02], 0.05)]))), stool(g), floor(z0, -0.06), beam([0, 0.03, zp + 0.06], [0, yp, zp], 0.055)), update: (st) => t.lift(0.3 * a.update(st)) };
      },
    };
  })(),
});

const HAND = { curl: 0.8 }, PUSH = { ...HAND, wrist: 14 }, SIT = { hips: [0, 0.555, 0], legs: { foot: [0.17, 0, 0.44], yaw: 12 }, arms: HAND }, GRIPS = { type: 'handles', len: 0.15 }; // curl: the fingers close on the 33 mm grips without cutting into them; wrist: the palm sits behind the handle and pushes it
const CHEST_START = { arms: { grip: [0.355, 0.88, 0.095], thumb: [-1, 0, 0], elbow: [0.6, -0.7, -0.5] } }, CHEST_MID = { arms: { grip: [0.308, 0.938, 0.312], thumb: [-0.997, -0.048, 0.064], elbow: [0.6, -0.8, -0.2] } };
const PRESS_START = { arms: { grip: [0.40, 1.17, 0.04], thumb: [-0.998, -0.07, 0], elbow: [0.9, -1, 0.2] } }, PRESS_MID = { arms: { grip: [0.362, 1.427, 0.046], thumb: [-0.999, -0.029, -0.03], elbow: [0.85, -0.75, 0.45] } };
const INCLINE = [{ grip: [0.37, 0.975, -0.04], thumb: [-0.998, -0.07, 0] }, { grip: [0.331, 1.175, 0.129], thumb: [-1, 0.009, 0.006] }, { grip: [0.308, 1.424, 0.219], thumb: [-0.996, 0.085, -0.015] }], elbows = (dirs) => INCLINE.map((p, i) => ({ arms: { ...p, elbow: dirs[i] } }));
const DECK_OPEN = { arms: { dir: [0.988, -0.1, -0.156], fore: [0.156, 0.35, 0.988] } }, DECK_MID = { arms: { dir: [0.76, -0.1, 0.649], fore: [-0.649, 0.35, 0.76] } }, DECK_SHUT = { arms: { dir: [-0.03, -0.1, 1], fore: [-1, 0.35, 0] } };
const FLY_START = { shrug: [-6, 4], arms: { dir: [0.052, -0.05, 0.999], fore: [-0.999, 0.3, 0.052] } }, FLY_MID = { shrug: [-7, 0], arms: { dir: [0.755, -0.05, 0.656], fore: [-0.656, 0.3, 0.755] } };
const ROW_START = { shrug: [0, 16], arms: { grip: [0.216, 0.95, 0.748], thumb: [0, 0.998, -0.06], elbow: [0.45, -0.9, 0] } }, ROW_MID = { shrug: [-4, -2], arms: { grip: [0.206, 0.8, 0.478], thumb: [0, 0.993, -0.12], elbow: [0.55, -0.85, -0.3] } };

export const MOVES = {
  'machine-chest-press': {
    view: [44, 9], tempo: [1.1, 0.25, 1.8, 0.4], guide: ['elbowL'], gear: [GRIPS, { type: 'machine-press-chest', hip: [0.555, 0], recline: 12.5, head: 0.055, tower: -0.60, pivot: [0.5, 0.14, 0.4456], home: [0.355, 0.88, 0.095], end: [0.275, 0.935, 0.54] }],
    base: { ...SIT, rot: [-8, 0, 0], spine: [-6, 0, 0], neck: [4, 0, 0], shrug: [-6, -14], arms: PUSH },
    keys: [CHEST_START, CHEST_MID, { arms: { grip: [0.275, 0.935, 0.54], thumb: [-0.987, -0.111, 0.114], elbow: [0.6, -0.8, 0] } }],
    wrong: { text: 'Shoulders roll forward off the pad', guide: ['spine'], keys: [CHEST_START, { ...CHEST_MID, rot: [-7.5, 0, 0], spine: [-2, 0, 0], neck: [2, 0, 0], shrug: [-3, -4] }, { rot: [-6, 0, 0], spine: [9, 0, 0], neck: [-3, 0, 0], shrug: [6, 20], arms: { grip: [0.262, 0.893, 0.705], thumb: [-0.977, -0.164, 0.138], elbow: [0.8, -0.6, 0] } }] },
  },
  'machine-incline-chest-press': {
    view: [24, 7], tempo: [1.1, 0.25, 1.8, 0.4], guide: ['elbowL'], fit: [[0.46, 1.6, -0.15], [0.51, 1.58, -0.5]], gear: [GRIPS, { type: 'machine-press-over', hip: [0.555, 0], recline: 30.75, tilt: 3, head: 0.07, pivot: [0.46, 1.55, -0.49], bend: [1.34, -0.2245], home: [0.37, 0.975, -0.04], end: [0.308, 1.424, 0.219] }],
    base: { ...SIT, rot: [-26, 0, 0], spine: [-6, 0, 0], neck: [8, 0, 0], shrug: [-6, -14], arms: PUSH },
    keys: elbows([[0.6, -1, -0.2], [0.6, -1, 0.05], [0.6, -1, 0.3]]),
    wrong: { text: 'Elbows flared straight out to the sides', keys: elbows([[1, -0.3, -0.35], [1, -0.25, -0.15], [1, -0.5, 0.1]]) },
  },
  'machine-shoulder-press': {
    view: [38, 6], tempo: [1.1, 0.25, 1.8, 0.4], guide: ['elbowL'], fit: [[0.55, 1.36, -0.8]], gear: [GRIPS, { type: 'machine-press-over', hip: [0.555, 0], recline: 9.5, head: 0.063, pivot: [0.5, 1.322, -0.78], bend: [1.27, -0.16], home: [0.40, 1.17, 0.04], end: [0.336, 1.677, -0.028] }],
    base: { ...SIT, rot: [-6, 0, 0], spine: [-4, 0, 0], neck: [6, 0, 0], shrug: [-4, -6], arms: PUSH },
    keys: [PRESS_START, PRESS_MID, { arms: { grip: [0.336, 1.677, -0.028], thumb: [-0.998, 0.002, -0.07], elbow: [0.9, -0.3, 0.4] } }],
    wrong: { text: 'Arching the lower back off the pad', guide: ['spine'], keys: [PRESS_START, { ...PRESS_MID, hips: [0, 0.555, 0.035], rot: [2, 0, 0], spine: [-18, 0, 0], neck: [13, 0, 0] }, { hips: [0, 0.562, 0.085], rot: [14, 0, 0], spine: [-42, 0, 0], neck: [24, 0, 0], arms: { grip: [0.337, 1.665, -0.022], thumb: [-0.998, 0, -0.068], elbow: [0.9, 0, 0.3] } }] },
  },
  'pec-deck': {
    view: [26, 11], tempo: [1.3, 0.4, 1.9, 0.3], guide: ['elbowL'], gear: [GRIPS, { type: 'machine-press-deck', hip: [0.555, 0], recline: 7.5, head: 0.058, tower: -0.60, pivot: [0.19, 0.76, -0.04], home: [0.808, 1.002, -0.014], end: [0.048, 1.002, 0.561] }],
    base: { ...SIT, rot: [-4, 0, 0], spine: [-4, 0, 0], neck: [4, 0, 0], shrug: [-6, -14], arms: { ...HAND, thumb: [0, 1, 0], bend: 20 } },
    keys: [DECK_OPEN, DECK_MID, DECK_SHUT],
    wrong: { text: 'Leaning off the pad and bending the elbows', guide: ['spine', 'elbowL'], keys: [DECK_OPEN, { rot: [-1, 0, 0], spine: [2, 0, 0], neck: [1, 0, 0], shrug: [0, 0], arms: { dir: [0.924, -0.265, 0.274], bend: 52, fore: [-0.161, 0.381, 0.911] } }, { rot: [3, 0, 0], spine: [11, 0, 0], neck: [-5, 0, 0], shrug: [8, 10], arms: { dir: [0.483, -0.458, 0.747], bend: 94, fore: [-0.688, 0.33, 0.647] } }] },
  },
  'reverse-pec-deck': {
    view: [145, 11], tempo: [1.2, 0.35, 1.9, 0.3], guide: ['elbowL'], fit: [[0, 1.53, 0.1]], gear: [GRIPS, { type: 'machine-press-deck', hip: [0.555, 0], chest: [[0.80, 0.155], [1.12, 0.155]], tower: 0.84, pivot: [0.168, 1.46, 0.059], home: [0.113, 1.02, 0.696], end: [0.814, 1.02, 0.102] }],
    base: { ...SIT, rot: [2, 0, 0], arms: { ...HAND, thumb: [0, 1, 0], bend: 16 } },
    keys: [FLY_START, FLY_MID, { shrug: [-8, -4], arms: { dir: [0.996, -0.05, -0.087], fore: [0.087, 0.3, 0.996] } }],
    wrong: { text: 'Shrugging and pulling the arms far behind', keys: [FLY_START, { ...FLY_MID, shrug: [2, 0] }, { shrug: [20, -8], arms: { dir: [0.89, -0.11, -0.44], bend: 24, fore: [0.443, -0.12, 0.896] } }] },
  },
  'machine-lateral-raise': {
    view: [40, 19], tempo: [1.2, 0.35, 2.2, 0.3], guide: ['shoulderL'], gear: [GRIPS, { type: 'machine-press-lateral', hip: [0.555, 0], recline: 9.5, tower: -0.56, pivot: [0.19, 1.005, -0.27], home: [0.3305, 0.8106, -0.045], end: [0.411, 1.097, -0.045] }],
    base: { ...SIT, rot: [-6, 0, 0], spine: [-4, 0, 0], neck: [6, 0, 0], shrug: [-10, -6], arms: { ...HAND, bend: 38, fore: [0, 0, 1], hand: 'bar', turn: 0 } },
    keys: [{ arms: { dir: [0.24, -0.97, 0.05] } }, { arms: { dir: [1, -0.02, 0.08] } }],
    wrong: { text: 'Shrugging and lifting above the shoulders', keys: [{ arms: { dir: [0.24, -0.97, 0.05] } }, { shrug: [14, 0], neck: [8, 0, 0], arms: { dir: [0.9, 0.42, 0.08] } }] },
  },
  'machine-row': {
    view: [138, 8], tempo: [1.1, 0.35, 1.7, 0.3], guide: ['elbowL'], fit: [[0.36, 1.49, 0.32]], gear: [{ type: 'handles', len: 0.155, shift: 0.0125 }, { type: 'machine-press-row', hip: [0.555, 0], chest: [[0.78, 0.159], [1.08, 0.179]], tower: 1.0, pivot: [0.36, 1.45, 0.333], home: [0.216, 1.035, 0.743], end: [0.238, 0.889, 0.155] }],
    base: { ...SIT, rot: [4, 0, 0] },
    keys: [ROW_START, ROW_MID, { shrug: [-13, -20], arms: { grip: [0.238, 0.805, 0.145], thumb: [0, 0.992, 0.12], elbow: [0.45, -0.8, -0.65] } }],
    wrong: { text: 'Chest lifts off the pad to heave the weight', guide: ['spine'], keys: [ROW_START, { ...ROW_MID, rot: [-1, 0, 0], spine: [-4, 0, 0], neck: [3, 0, 0], shrug: [0, 4] }, { rot: [-14, 0, 0], spine: [-16, 0, 0], neck: [10, 0, 0], shrug: [6, -10], arms: { grip: [0.255, 0.837, 0.057], thumb: [0, 0.992, 0.12], elbow: [0.45, -0.8, -0.65] } }] },
  },
};
