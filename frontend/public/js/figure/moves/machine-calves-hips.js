import { MAT, group, tube, beam, pad, disc, plate, register } from '../gear.js';

register({
  ...(() => {
    const D = Math.PI / 180, add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
    const both = (f) => [f(1), f(-1)];
    // directions in the side plane: degrees from straight ahead (+z) upwards
    const dir = (deg) => [0, Math.sin(deg * D), Math.cos(deg * D)], X = (p, x) => [x, p[1], p[2]];
    // smooth oval cushion around the line a-b: r = half its height, k = width / height, side = the axis it is stretched along
    const cushion = (a, b, r, k, side) => { const o = tube(a, b, r, MAT.pad); o.scale[side] = k; return o; };
    // weight stack: n plates from height y up, and the frame around it
    const stack = (y, n, z) => [...Array(n).keys()].map((i) => pad([0, y + i * 0.05, z], [0.25, 0.044, 0.11], null, MAT.plate, 0.004));
    const tower = (w, h, z) => [both((s) => [beam([s * w, 0, z], [s * w, h, z], 0.055), tube([s * 0.07, 0.08, z], [s * 0.07, h - 0.02, z], 0.009, MAT.chrome)]), beam([-w - 0.027, h, z], [w + 0.027, h, z], 0.055)];
    // steel in front of the lifter would darken the body; with soft shadows a mesh that receives them also casts them
    const noShadow = (...kids) => { const o = group(...kids); o.traverse((m) => { m.castShadow = m.receiveShadow = false; }); return o; };

    return {
      // standing calf raise: step for the balls of the feet, shoulder pads on a yoke that slides up a weight stack tower
      'machine-calves-hips-standing': () => {
        const z = 0.62, w = 0.215; const yoke = noShadow(both((s) => [
          cushion([s * 0.137, 0.118, -0.105], [s * 0.137, 0.118, 0.115], 0.041, 1.5, 'x'), disc([s * 0.137, 0.118, -0.106], [0, 0, 1], 0.022, 0.006, MAT.light), beam([s * 0.14, 0.122, 0.11], [s * 0.14, 0.122, z - 0.03], 0.042), beam([s * 0.14, 0.12, 0.27], [s * 0.14, 0.045, 0.27], 0.032),
          tube([s * 0.14, 0.06, 0.27], [s * 0.305, 0.06, 0.27], 0.0165, MAT.grip), beam([s * w, 0.045, z], [s * w, 0.205, z], 0.075, MAT.light)]), beam([-w, 0.122, z - 0.045], [w, 0.122, z - 0.045], 0.05), stack(-1.05, 4, z));
        const o = group(noShadow(tower(w, 2.0, z), stack(0.1, 6, z)), pad([0, 0.142, 0.068], [0.5, 0.036, 0.176], null, MAT.frame, 0.008), pad([0, 0.157, 0.068], [0.47, 0.008, 0.17], null, MAT.rubber, 0.003), both((s) => [beam([s * w, 0, 0.01], [s * w, 0.13, 0.01], 0.045), beam([s * w, 0.03, -0.015], [s * w, 0.03, z + 0.26], 0.05)]), beam([-w, 0.03, z + 0.24], [w, 0.03, z + 0.24], 0.05), yoke);
        return { obj: o, update: (st) => yoke.position.set(0, st.carry('spine01', [0, 1.42, 0])[1], 0) };
      },
      // seated calf raise: foot bar, lever with knee pad and plates that turns about a pivot under the back of the seat
      'machine-calves-hips-seated': () => {
        const P = [0, 0.45, -0.16], c = [0.40, 0.44], R = Math.hypot(...c), REF = Math.atan2(...c), REST = 0.128; const load = group(plate(0.05, 0.19, 0.05), plate(0.106, 0.19, 0.05)); load.rotation.z = Math.PI / 2; load.position.set(0, 0.02, 0.95);
        const arm = group(beam([0, 0, -0.03], [0, 0, 1.03], 0.05), disc([0, 0, 0], [1, 0, 0], 0.045, 0.09, MAT.light), beam([0, 0, 0.44], [0, 0.41, 0.44], 0.034), cushion([-0.205, ...c], [0.205, ...c], 0.05, 1.5, 'z'), both((s) => disc([s * 0.206, ...c], [1, 0, 0], 0.024, 0.006, MAT.light)), pad([0, 0.455, 0.44], [0.25, 0.018, 0.12], null, MAT.frame, 0.004), both((s) => tube([s * 0.08, 0.46, 0.452], [s * 0.08, 0.61, 0.43], 0.0165, MAT.grip)), tube([0, 0, 0.95], [0, 0.29, 0.95], 0.022, MAT.chrome), load); arm.position.set(...P);
        const o = group(pad([0, 0.53, -0.02], [0.36, 0.07, 0.32]), beam([0, 0.485, -0.17], [0, 0.485, 0.1], 0.05), beam([0, 0.03, -0.24], [0, 0.49, -0.16], 0.065), beam([0, 0.03, -0.32], [0, 0.03, 0.82], 0.06), beam([-0.24, 0.03, -0.3], [0.24, 0.03, -0.3], 0.06), beam([-0.2, 0.03, 0.8], [0.2, 0.03, 0.8], 0.06), beam([0, 0.03, 0.525], [0, 0.09, 0.525], 0.06), pad([0, 0.105, 0.527], [0.46, 0.05, 0.085], null, MAT.rubber, 0.012), arm);
        // the arm turns until the pad rests on the thighs
        return { obj: o, update: (st) => { const H = st.side.L.hipW, K = st.side.L.kneeW; const a = Math.atan2(K[1] - H[1], K[2] - H[2]); const n = Math.cos(a) * (P[1] - H[1]) - Math.sin(a) * (P[2] - H[2]); arm.rotation.x = REF - a - Math.asin((REST - n) / R); } };
      },
      // hip abduction and adduction: each leg rides on a lever that swings about the hip joint. inside = pads between the knees, stack = [x, z] of the weight stack
      'machine-calves-hips-legs': (g) => {
        const k = g.inside ? -1 : 1, c = g.inside ? 0.096 : 0.062, e = c + 0.0275; const arms = both((s) => { const x = (v) => s * k * v; const a = group(pad([x(c), 0.575, 0.385], [0.045, 0.15, 0.17], null, null, 0.02), beam([x(e), 0.42, 0.385], [x(e), 0.62, 0.385], 0.01, MAT.light, 0.10), beam([x(e - 0.005), 0.04, 0.385], [x(e - 0.005), 0.50, 0.385], 0.018, null, 0.05), beam([0, 0.36, 0], [0, 0.36, 0.385], 0.04), beam([0, 0.36, 0.385], [x(e), 0.36, 0.385], 0.04), pad([0, 0.043, 0.51], [0.13, 0.02, 0.29], null, MAT.frame, 0.006), beam([x(e), 0.036, 0.40], [0, 0.036, 0.40], 0.03, null, 0.05), disc([0, 0.36, 0], [0, 1, 0], 0.05, 0.08, MAT.light)); a.position.set(s * 0.112, 0, 0); return a; });
        const back = add([0, 0.52, -0.066], mul(dir(105), 0.33)); const load = group(stack(0.31, 4, 0)), rack = group(tower(0.17, 1.42, 0), stack(0.1, 4, 0), beam([-0.25, 0.025, 0], [0.25, 0.025, 0], 0.06), load); rack.position.set(g.stack[0], 0, g.stack[1]);
        const o = group(arms, rack, pad([0, 0.45, 0.02], [0.40, 0.07, 0.36]), pad(add(back, mul(dir(195), 0.035)), [0.34, 0.62, 0.07], [-15, 0, 0]), beam([0, 0.03, -0.24], add(back, mul(dir(195), 0.09)), 0.06), beam([0, 0.03, -0.02], [0, 0.41, -0.02], 0.08), beam([-0.14, 0.32, 0], [0.14, 0.32, 0], 0.05), beam([0, 0.03, -0.42], [0, 0.03, 0.16], 0.06), beam([-0.28, 0.03, -0.42], [0.28, 0.03, -0.42], 0.06), beam([0, 0.03, -0.42], [g.stack[0], 0.03, g.stack[1]], 0.06), beam([-0.22, 0.03, 0.14], [0.22, 0.03, 0.14], 0.06), both((s) => [tube([s * 0.29, 0.458, -0.069], [s * 0.29, 0.482, 0.069], 0.0165, MAT.grip), beam([s * 0.29, 0.46, -0.058], [s * 0.1, 0.40, -0.058], 0.03)]));
        return { obj: o, update: (st) => { let sum = 0; arms.forEach((a, i) => { const q = st.side[i ? 'R' : 'L'], s = i ? -1 : 1, t = Math.atan2(s * (q.kneeW[0] - q.hipW[0]), q.kneeW[2] - q.hipW[2]); a.rotation.y = s * t; sum += t; }); load.position.y = 0.01 + Math.max(0, g.inside ? 0.644 - sum / 2 : sum / 2 + 0.02) * 0.24; } };
      },
      // 45 degree back extension bench; the body line runs through H
      'machine-calves-hips-hyper': () => {
        const H = [0, 0.90, 0], P = (s, d, x) => add([x || 0, 0, 0], add(H, add(mul(dir(45), s), mul(dir(-45), d)))); const low = P(-0.95, 0.25), up = P(-0.12, 0.25), roll = P(-0.825, -0.081);
        return { obj: group(both((s) => pad(P(-0.205, 0.168, s * 0.107), [0.2, 0.075, 0.25], [-45, 0, 0])), pad(P(-0.205, 0.214), [0.36, 0.02, 0.2], [-45, 0, 0], MAT.frame, 0.004), beam(low, up, 0.06), beam(up, P(-0.112, 0.25), 0.061, MAT.rubber), pad(P(-0.979, 0.055), [0.44, 0.024, 0.30], [45, 0, 0], MAT.frame, 0.008), pad(P(-0.970, 0.055), [0.40, 0.01, 0.27], [45, 0, 0], MAT.rubber, 0.003),
          tube(X(roll, -0.25), X(roll, 0.25), 0.048, MAT.pad), tube(X(roll, -0.28), X(roll, 0.28), 0.0145, MAT.chrome), both((s) => beam(X(roll, s * 0.265), P(-0.985, -0.07, s * 0.20), 0.03)), beam([0, 0.03, low[2] - 0.06], [0, 0.03, 0.5], 0.06), beam([0, 0.03, low[2]], low, 0.06), beam([0, 0.03, 0.42], P(-0.3, 0.25), 0.055), beam([-0.28, 0.03, low[2] - 0.05], [0.28, 0.03, low[2] - 0.05], 0.06), beam([-0.28, 0.03, 0.5], [0.28, 0.03, 0.5], 0.06)) };
      },
      // glute-ham bench: two half-round knee pads, ankles between rollers, soles against a plate. The knee joint stays at height y
      'machine-calves-hips-ghd': () => {
        const y = 0.78, r = 0.14, base = 0.40; const c = [0, y - 0.184, 0.038], f = [0, y + 0.05, -0.4509]; const roller = (p) => [tube(X(p, -0.26), X(p, 0.26), 0.046, MAT.pad), tube(X(p, -0.29), X(p, 0.29), 0.014, MAT.chrome)]; const top = add(f, [0, 0.08, 0.05]), low = add(f, [0, -0.075, 0.07]), q = top[2] - 0.01;
        return { obj: group(both((s) => [tube(X(c, s * 0.015), X(c, s * 0.27), r, MAT.pad), disc(X(c, s * 0.272), [1, 0, 0], r * 0.55, 0.008, MAT.light), beam([s * 0.12, base, c[2]], [s * 0.12, c[1] - 0.1, c[2]], 0.05), beam([s * 0.275, top[1], q], [s * 0.275, base + 0.1, q], 0.03)]), beam([-0.2, base, c[2]], [0.2, base, c[2]], 0.06), beam([-0.29, base + 0.1, q], [0.29, base + 0.1, q], 0.04), roller(top), roller(low),
          pad(add(f, [0, -0.06, -0.085]), [0.46, 0.32, 0.024], null, MAT.frame, 0.008), beam([0, base, 0.10], [0, base, -0.58], 0.06), beam([0, base, -0.545], add(f, [0, -0.1, -0.11]), 0.05), beam([0, base, q], [0, base + 0.1, q], 0.05), beam([0, 0.03, c[2]], [0, base, c[2]], 0.07), beam([0, 0.03, -0.5], [0, base, -0.5], 0.07), beam([0, 0.03, -0.62], [0, 0.03, 0.3], 0.06), beam([-0.3, 0.03, 0.28], [0.3, 0.03, 0.28], 0.06), beam([-0.3, 0.03, -0.6], [0.3, 0.03, -0.6], 0.06)) };
      },
      // low Nordic bench: knee pad on a board, padded roller that holds the ankles down
      'machine-calves-hips-nordic': () => {
        const roll = [0, 0.261, -0.41];
        return { obj: group(pad([0, 0.045, -0.02], [0.5, 0.05, 0.3], null, MAT.pad, 0.02), beam([-0.2, 0.012, -0.25], [0.2, 0.012, -0.25], 0.02), both((s) => [beam([s * 0.225, 0.015, 0.1], [s * 0.225, 0.015, -0.62], 0.035), beam([s * 0.225, 0.02, roll[2]], [s * 0.225, 0.30, roll[2]], 0.035)]), tube(X(roll, -0.2), X(roll, 0.2), 0.05, MAT.pad), tube(X(roll, -0.26), X(roll, 0.26), 0.014, MAT.chrome)) };
      },
    };
  })(),
});

const D = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, sweep = (n, f) => [...Array(n).keys()].map((i) => f(i / (n - 1)));
const between = (a, b, t) => (typeof a === 'number' ? mix(a, b, t) : Array.isArray(a) ? a.map((x, i) => mix(x, b[i], t)) : Object.fromEntries(Object.keys(a).map((k) => [k, between(a[k], b[k], t)])));
// Kneeling moves turn about the knee, so the keys are sampled along that arc: knee joint at height y, thigh from a to b degrees above the horizon, the rest evenly from one pose to the other.
const kneel = (y, a, b, from, to) => sweep(13, (t) => { const q = mix(a, b, t) * D; return { ...between(from, to, t), hips: [0, y + 0.4406 * Math.sin(q), 0.4406 * Math.cos(q)] }; });
// Standing calf raise: the ankle swings about the ball of the foot, the straight body leans just enough to keep the shoulders under the pads, the hands ride up with the yoke.
const calf = (t) => {
  const p = mix(-16, 46, t), q = mix(5.6, 1.4, t), y = 0.16 + 0.031 * (1 - Math.cos(p * D)), s = Math.sin(q * D), c = Math.cos(q * D); const hz = 0.074 * Math.sin(p * D) - 0.146 * Math.cos(p * D) + 0.89 * s, reach = 0.27 - hz - 0.458 * s - 0.004 * c;
  return { hips: [0, y + 0.074 * Math.cos(p * D) + 0.146 * Math.sin(p * D) + 0.89 * c, hz], rot: [q, 0, 0], neck: [-q * 0.9, 0, 0], legs: { foot: [0.11, y, 0], pitch: p }, arms: { grip: [0.232, 0.06 + 0.06 * c + reach * s, -0.02 - 0.06 * s + reach * c] } };
};

// Seated calf raise, one row per key: foot pitch, height of the ball of the foot | hand on the lever's handle y z, handle direction y z
const SEATED = [[-14, 0.131, 0.893, 0.383, 0.998, 0.062], [0.5, 0.13, 0.926, 0.354, 1, -0.001], [15, 0.131, 0.955, 0.325, 0.998, -0.058], [29.5, 0.134, 0.977, 0.301, 0.994, -0.106], [44, 0.139, 0.992, 0.283, 0.99, -0.138]].map(([pitch, y, gy, gz, ty, tz]) => ({ legs: { foot: [0.135, y, 0.51], pitch }, arms: { grip: [0.08, gy, gz], thumb: [0, ty, tz] } }));
// Arms crossed over the chest, right forearm on top
const CROSSED = { armL: { in: 'chest', flat: [-0.147, 0.043, 0.124], fingers: [-0.899, 0.433, 0.07], palm: [-0.149, -0.609, -0.779], elbow: [0.208, -0.763, 0.612], hand: 'relax', curl: 0.16 }, armR: { in: 'chest', flat: [0.059, 0.023, 0.137], fingers: [0.899, 0.436, -0.049], palm: [-0.398, -0.353, -0.847], elbow: [-0.384, -0.654, 0.651], hand: 'relax', curl: 0.58 } };
// Hands behind the head: the left one flat on the skull, the right one over it
const BEHIND_HEAD = { armL: { in: 'head', flat: [0.081, 0.037, -0.044], fingers: [-0.999, -0.012, -0.035], palm: [-0.566, -0.394, 0.724], elbow: [1, 0.979, 0.34], hand: 'relax', curl: 0.16 }, armR: { in: 'head', flat: [-0.068, 0.029, -0.083], fingers: [0.974, 0.109, -0.197], palm: [0.51, -0.131, 0.85], elbow: [-1, 0.829, 0.561], hand: 'relax', curl: 0.52 } };
// Hip machines: back on the pad, hands on the handles beside the seat
const CHAIR = { hips: [0, 0.58, 0], rot: [-15, 0, 0], spine: [2, 0, 0], neck: [8, 0, 0], legs: { bend: 90, knee: [0, 1, 0] }, arms: { grip: [0.29, 0.47, 0], thumb: [0, 0.174, 0.985], elbow: [0.5, 0, -1], curl: 0.86 } };
// Nordic curl: palms ready to catch the body, relative to the chest
const READY = { flat: [0.20, -0.03, 0.27], palm: [0, -0.292, 0.956], fingers: [-0.1, 0.952, 0.291] };

export const MOVES = {
  'standing-calf-raise': {
    view: [128, 5], tempo: [1.1, 0.6, 2.0, 1.0], guide: ['ankleL'], gear: [{ type: 'machine-calves-hips-standing' }], fit: [[0.24, 0, 0]],
    base: { legs: { at: 'ball', yaw: 5 }, arms: { in: 'chest', thumb: [-1, 0, 0], elbow: [0.4, -1, -0.1], curl: 0.86 } },
    keys: sweep(7, calf),
    wrong: { text: 'Bending the knees to push the weight up', guide: ['kneeL'], keys: [{ hips: [0, 1.0386, -0.13], rot: [10, 0, 0], neck: [-8, 0, 0], legs: { foot: [0.11, 0.16, 0], pitch: -8 }, arms: { grip: [0.232, 0.174, 0.281] } }, { hips: [0, 1.1496, -0.0576], rot: [4.5, 0, 0], neck: [-3, 0, 0], legs: { foot: [0.11, 0.16, 0], pitch: 12 }, arms: { grip: [0.232, 0.142, 0.262] } }] },
  },
  'seated-calf-raise': {
    view: [108, 8], tempo: [1.0, 0.6, 1.9, 1.0], guide: ['ankleL'], gear: [{ type: 'machine-calves-hips-seated' }], fit: [[0, 0.3, 0.98], [0.2, 0.02, -0.3]],
    base: { hips: [0, 0.66, 0], legs: { at: 'ball', yaw: 4, knee: [0.05, 1, 0.8] }, arms: { elbow: [0.4, -1, -0.5], curl: 0.86 } },
    keys: SEATED,
    wrong: { text: 'Leaning forward and pushing with the hands, half reps', guide: ['spine'], keys: [{ rot: [6, 0, 0], spine: [13, 0, 0], legs: { foot: [0.135, 0.13, 0.51], pitch: 0 }, arms: { grip: [0.08, 0.925, 0.355], thumb: [0, 1, 0.001], elbow: [1, -0.5, -0.7] } }, { rot: [10, 0, 0], spine: [20, 0, 0], legs: { foot: [0.135, 0.13, 0.51], pitch: 18 }, arms: { grip: [0.08, 0.959, 0.321], thumb: [0, 0.998, -0.067], elbow: [1, -0.5, -0.7] } }] },
  },
  'hip-abduction-machine': {
    view: [58, 14], tempo: [1.2, 0.6, 2.0, 0.3], guide: ['hipL', 'hipR'], gear: [{ type: 'machine-calves-hips-legs', stack: [-0.1, -0.7] }], fit: [[0.1, 1.2, -0.7]],
    base: CHAIR,
    keys: [{ legs: { dir: [-0.02, 0, 1] } }, { legs: { dir: [0.64, 0, 0.768] } }],
    wrong: { text: 'Torso rocks side to side, legs barely open', guide: ['spine'], keys: [{ rot: [-12, 0, 0], spine: [4, -11, 0], neck: [6, 3, 0], shrugL: [-8, 0], shrugR: [0, 0], legs: { dir: [-0.02, 0, 1] } }, { rot: [-5, 0, 0], spine: [11, 14, 0], neck: [2, -4, 0], shrugL: [0, 0], shrugR: [-10, 0], legs: { dir: [0.24, 0, 0.971] } }] },
  },
  'hip-adduction-machine': {
    view: [22, 15], tempo: [1.2, 0.6, 2.0, 0.3], guide: ['hipL', 'hipR'], gear: [{ type: 'machine-calves-hips-legs', inside: true, stack: [0.3, -0.7] }], fit: [[0.5, 1.2, -0.7]],
    base: CHAIR,
    keys: [{ legs: { dir: [0.60, 0, 0.8] } }, { legs: { dir: [0.046, 0, 1] } }],
    wrong: { text: 'Torso crunches forward, pads never meet', guide: ['spine'], keys: [{ legs: { dir: [0.60, 0, 0.8] } }, { rot: [2, 0, 0], spine: [30, 0, 0], legs: { dir: [0.34, 0, 0.94] } }] },
  },
  'back-extension': {
    view: [112, 7], tempo: [2.2, 0.5, 1.5, 0.5], guide: ['hipL'], gear: [{ type: 'machine-calves-hips-hyper' }], fit: [[-0.22, 0.27, -0.76], [0.28, 0.03, -0.55]],
    base: { hips: [0, 0.90, 0], legs: { foot: [0.11, 0.27, -0.63], at: 'ankle', pitch: 45, yaw: 6, knee: [0, 0, 1] }, ...CROSSED },
    keys: [{ rot: [45, 0, 0], neck: [-4, 0, 0] }, { rot: [118, 0, 0], spine: [10, 0, 0], neck: [-6, 0, 0] }],
    wrong: { text: 'Rising past the line and overarching the back', guide: ['spine'], keys: [{ rot: [39, 0, 0], spine: [-28, 0, 0], neck: [-14, 0, 0] }, { rot: [112, 0, 0], spine: [18, 0, 0], neck: [-8, 0, 0] }] },
  },
  'glute-ham-raise': {
    view: [114, 7], tempo: [1.8, 0.5, 3.0, 0.5], guide: ['kneeL'], gear: [{ type: 'machine-calves-hips-ghd' }], fit: [[0.3, 0.06, 0.28], [0.3, 0.06, -0.6]],
    base: { legs: { foot: [0.112, 0.83, -0.4509], at: 'ankle', pitch: 88, yaw: 0, knee: [0, -1, 0.6] }, ...BEHIND_HEAD },
    keys: kneel(0.78, 4, 87, { rot: [86, 0, 0] }, { rot: [3, 0, 0] }),
    wrong: { text: 'Folding at the hips on the way up', guide: ['hipL'], keys: kneel(0.78, 4, 70, { rot: [112, 0, 0], spine: [8, 0, 0] }, { rot: [62, 0, 0], spine: [12, 0, 0] }) },
  },
  'nordic-hamstring-curl': {
    view: [112, 8], tempo: [3.2, 0.4, 1.7, 0.5], guide: ['kneeL'], gear: [{ type: 'machine-calves-hips-nordic' }], fit: [[0.225, 0, -0.62]],
    base: { legs: { foot: [0.104, 0.024, -0.4964], at: 'ball', pitch: 80, yaw: 0, knee: [0, -1, 0.6] }, arms: { in: 'chest', elbow: [0.6, -1, -0.4] } },
    keys: kneel(0.115, 88, 17, { rot: [2, 0, 0], neck: [0, 0, 0], arms: READY }, { rot: [73, 0, 0], neck: [-8, 0, 0], arms: { ...READY, flat: [0.27, 0.019, 0.352] } }),
    wrong: { text: 'Breaking at the hips as you lower', guide: ['hipL'], keys: kneel(0.115, 88, 50, { rot: [2, 0, 0], neck: [0, 0, 0], arms: READY }, { rot: [88, 0, 0], neck: [-8, 0, 0], arms: { flat: [0.25, 0.103, 0.44], palm: [0, -0.035, 0.999], fingers: [-0.1, 0.994, 0.035] } }) },
  },
};
