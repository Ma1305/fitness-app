/* Barbell, landmine and Smith machine presses, plus the Smith machine squat. */
import { T, MAT, group, tube, beam, pad, plate, at, alongX, build, register, point } from '../gear.js';

let seeThrough = null; // one see-through copy of the frame colours per post of the Smith machine

register({
  // Smith machine: the bar slides on two vertical rails at depth z; posts stand behind the rails so nothing crosses the lifter from the front, and a post fades while it stands between the camera and the lifter
  'barbell-press-smith': (g) => {
    const x = g.x || 0.585, z = g.z || 0, H = g.height || 2.1, b = z - (g.behind || 0.25); const o = group(), ride = group(); let body = [[0, z]];
    seeThrough = seeThrough || [0, 1].map(() => [MAT.frame, MAT.chrome].map((m) => Object.assign(m.clone(), { transparent: true }))); const rows = Math.floor((H - 0.54) / 0.14) + 1;
    [-1, 1].forEach((s, i) => {
      const X = s * x, [frame, chrome] = seeThrough[i];
      o.add(beam([X, 0.03, b - 0.32], [X, 0.03, z + 0.34], 0.06), beam([X, H - 0.03, b], [X, H - 0.03, z + 0.03], 0.055), beam([X, 0.03, z], [X, 0.12, z], 0.07));
      o.add(tube([X, 0.1, z], [X, H - 0.05, z], 0.0155, MAT.chrome));
      if (g.stop) o.add(tube([X, g.stop - 0.035, z], [X, g.stop + 0.025, z], 0.034, MAT.frame), tube([X, g.stop + 0.025, z], [X, g.stop + 0.05, z], 0.029, MAT.rubber), beam([X, g.stop, z], [X, g.stop, b], 0.028));
      ride.add(tube([X, -0.055, 0], [X, 0.055, 0], 0.031, MAT.light), beam([X - s * 0.05, 0, 0], [X - s * 0.05, 0, -0.075], 0.02, MAT.light), beam([X - s * 0.05, -0.008, -0.075], [X - s * 0.05, 0.04, -0.095], 0.02, MAT.light));
      // the post with its hook pegs (drawn in one call)
      const post = beam([X, 0, b], [X, H, b], 0.07, frame), pegs = new T.InstancedMesh(new T.CylinderGeometry(0.01, 0.01, 0.06, 10).rotateX(Math.PI / 2), chrome, rows);
      for (let k = 0; k < rows; k++) pegs.setMatrixAt(k, new T.Matrix4().makeTranslation(X, 0.42 + k * 0.14, b + 0.06)); pegs.receiveShadow = true; o.add(post, pegs);
      const fade = (_r, _s, cam) => { // sideways distance on screen between the post and any part of the lifter that is farther away
        let near = 1; const cx = cam.position.x, cz = cam.position.z, px = X - cx, pz = b - cz, pl = Math.hypot(px, pz); for (const [bx, bz] of body) { const dx = bx - cx, dz = bz - cz, d = Math.hypot(dx, dz); if (pl < d) near = Math.min(near, Math.abs(px * dz - pz * dx) / d); }
        const t = Math.min(1, Math.max(0, (near - 0.1) / 0.2)); frame.opacity = chrome.opacity = 0.14 + 0.86 * t * t * (3 - 2 * t); };
      post.onBeforeRender = pegs.onBeforeRender = fade;
    });
    o.add(beam([-x, H - 0.03, b], [x, H - 0.03, b], 0.055), beam([-x, 0.03, b - 0.29], [x, 0.03, b - 0.29], 0.055), ride);
    return { obj: o, update: (st) => { if (st.bar) at(ride, [0, st.bar.p[1], z]); body = [st.rig.P.head, st.rig.P.spine01, st.rig.P.hips, st.side.L.shoulderW, st.side.R.shoulderW, st.side.L.kneeW, st.side.R.kneeW].map((p) => [p[0], p[2]]); } };
  },
  // flat bench that stands where the lifter lies: `hipZ` = depth of the hips when the bench is at its normal place
  'barbell-press-bench': (g) => { const b = build({ ...g, type: 'bench' }); return { obj: b.obj, update: (st) => { b.obj.position.z = st.pose.hips[2] - g.hipZ; } }; },
  // barbell with one end in a floor swivel at `pivot`; the other end lies in one hand. The bar slides a little inside the swivel sleeve, so the hand never slips along it
  'barbell-press-landmine': (g) => {
    const P = g.pivot, L = g.length || 2.07, s0 = L - 0.415, end = 0.055, R = 0.025; const o = group(), bar = group(), sleeve = group();
    o.add(pad([P[0], 0.012, P[2]], [0.36, 0.024, 0.36], null, MAT.frame, 0.006), tube([P[0] - 0.062, P[1], P[2]], [P[0] + 0.062, P[1], P[2]], 0.012, MAT.chrome));
    for (const s of [-1, 1]) o.add(beam([P[0] + s * 0.05, 0.02, P[2]], [P[0] + s * 0.05, P[1] + 0.028, P[2]], 0.014, MAT.frame, 0.07));
    sleeve.add(tube([-0.05, 0, 0], [0.32, 0, 0], 0.034, MAT.frame));
    bar.add(tube([0.06, 0, 0], [s0, 0, 0], 0.0142, MAT.chrome), tube([s0 - 0.03, 0, 0], [s0, 0, 0], 0.037, MAT.chrome), tube([s0, 0, 0], [L, 0, 0], R, MAT.chrome));
    let x = s0 + 0.002; for (const [r, w] of g.plates || [[0.19, 0.045]]) { bar.add(plate(x + w / 2, r, w)); x += w + 0.004; } bar.add(tube([x, 0, 0], [x + 0.026, 0, 0], 0.034, MAT.frame)); o.add(bar, sleeve);
    // the sleeve is thicker than the handle the hand is made for, so its middle lies a little farther from the palm
    return { obj: o, update: (st) => { const palm = st.side[(g.to || 'gripL').slice(-1)].palmW, h = point(st, g.to || 'gripL').map((v, i) => v + palm[i] * 0.011); const v = [h[0] - P[0], h[1] - P[1], h[2] - P[2]], d = Math.hypot(...v), q = alongX(v), k = (d + end - L) / d; at(sleeve, P, q); at(bar, [P[0] + v[0] * k, P[1] + v[1] * k, P[2] + v[2] * k], q); } };
  },
});

const FLAT = { hips: [0, 0.506, -0.06], rot: [-78.4, 0, 0], spine: [-18, 0, 0], neck: [-2, 0, 0], shrug: [-6, -14], legs: { foot: [0.3, 0, 0.32], yaw: 16, knee: [0.4, 1, 0.3] } };
// bar path of a press as [height, depth] from straight arms to the chest; `low` = where the elbow points with the bar on the chest
const press = (path, low) => path.map(([y, z], i) => ({ bar: { p: [0, y, z] }, ...(low && i === path.length - 1 ? { arms: { elbow: low } } : {}) }));

// push press, one row every quarter second: hip height, bar height, bar depth, spine, neck, shoulders forward, wrist, elbow direction. The bar rests on the front of the shoulders until the legs are almost straight
const PUSH = [
  [0.9615, 1.489, 0.08, -4, -9, 12, 70, -0.19, -0.98, 0.03], [0.905, 1.4325, 0.08, -4, -9, 12, 70, -0.19, -0.98, 0.03], [0.846, 1.3735, 0.08, -4, -9, 12, 70, -0.19, -0.98, 0.03], [0.946, 1.505, 0.097, -5, -14, 9, 64, -0.07, -0.98, 0.17],
  [0.9615, 1.835, 0.115, -6, -13, 1.2, 40, 0.52, -0.49, 0.7], [0.9615, 2.052, 0.052, -3, 0, 0, 20, 0.77, -0.21, 0.61], [0.9615, 2.0991, 0.03, 0, 6, 0, 12, 0.65, -0.14, 0.75], [0.9615, 2.1076, 0.03, 0, 6, 0, 12, 0.65, -0.14, 0.75],
  [0.9615, 2.1011, 0.03, 0, 6, 0, 12, 0.65, -0.14, 0.75], [0.9615, 2.025, 0.058, -2, -2, 0, 20, 0.7, -0.22, 0.68], [0.9615, 1.86, 0.109, -5, -10, 0, 34, 0.56, -0.44, 0.7], [0.9615, 1.69, 0.131, -6, -12, 2.4, 48, 0.35, -0.73, 0.59],
  [0.957, 1.545, 0.114, -5, -11, 8.4, 62, 0.03, -0.96, 0.28], [0.925, 1.4525, 0.08, -4, -9, 12, 70, -0.19, -0.98, 0.03], [0.942, 1.4695, 0.08, -4, -9, 12, 70, -0.19, -0.98, 0.03], [0.9595, 1.487, 0.08, -4, -9, 12, 70, -0.19, -0.98, 0.03],
];
// k = 0..1 tips the whole upper body, bar and arms forward over the hips, which move back
const pushRow = ([h, y, z, sp, n, f, w, ex, ey, ez], k) => { const a = 26 * k, c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), back = -0.11 * k; return { hips: [0, h, back], rot: [a, 0, 0], spine: [sp, 0, 0], neck: [n - 12 * k, 0, 0], shrug: [0, f], bar: { p: [0, h + (y - h) * c - z * s, back + (y - h) * s + z * c] }, arms: { wrist: w, elbow: [ex, ey * c - ez * s, ey * s + ez * c] } }; };

export const MOVES = {
  'incline-bench-press': {
    view: [48, 10], barFit: 0.78, fit: [[0.79, 1.36, -0.615], [0.79, 1.59, -0.385]], tempo: [1.9, 0.2, 1.2, 0.4], guide: ['elbowL'], gear: [{ type: 'bench', back: 30 }, { type: 'barbell', plates: 'heavy' }, { type: 'uprights', z: -0.74, height: 1.45, hook: 1.31, x: 0.52, reach: 0.12 }],
    base: { hips: [0, 0.508, 0.014], rot: [-49.7, 0, 0], spine: [-18, 0, 0], neck: [0, 0, 0], shrug: [-6, -14], legs: { foot: [0.3, 0, 0.43], yaw: 16, knee: [0.4, 1, 0.3] }, arms: { bar: 0.38, elbow: [0.66, -0.65, 0.37] } },
    keys: press([[1.3627, -0.388], [1.2627, -0.374], [1.038, -0.3055], [0.868, -0.3]], [0.37, -0.93, 0.04]),
    wrong: { text: 'Bar touches too low, elbows drop behind it', keys: press([[1.3627, -0.388], [1.1, -0.27], [0.784, -0.115]], [0.5, -1, -0.1]) },
  },
  'close-grip-bench-press': {
    view: [45, 13], barFit: 0.85, fit: [[0.79, 1.157, -0.74], [0.79, 1.387, -0.51]], tempo: [1.9, 0.2, 1.1, 0.4], guide: ['elbowL'], gear: [{ type: 'bench', back: 0 }, { type: 'barbell', plates: 'heavy' }, { type: 'uprights', z: -0.86, height: 1.15, hook: 1.02, x: 0.52 }],
    base: { ...FLAT, arms: { bar: 0.24, elbow: [0.48, -0.52, 0.71] } },
    keys: press([[1.1576, -0.514], [1.0676, -0.4716], [0.854, -0.345], [0.684, -0.345]], [0.32, -0.8, 0.5]),
    // bar: null frees the hands from the straight grip, so the bar can lie diagonally in the palms here too
    wrong: { text: 'Hands almost touching, wrists bent sideways', base: { arms: { bar: null, thumb: [-0.966, -0.259, 0], elbow: [1, -0.8, 0.3], wrist: 20 } }, keys: [[1.149, -0.51], [0.95, -0.43], [0.732, -0.355]].map(([y, z]) => ({ bar: { p: [0, y, z] }, arms: { grip: [0.082, y, z] } })) },
  },
  'decline-bench-press': {
    view: [55, 12], barFit: 0.86, fit: [[0.79, 1.15, -0.725], [0.79, 1.375, -0.495], [0.1, 0.08, 0.4]], tempo: [1.8, 0.2, 1.1, 0.4], guide: ['elbowL'], gear: [{ type: 'bench', back: -18, height: 0.6, backLength: 0.88, seat: 0.26, seatTilt: 18 }, { type: 'barbell', plates: 'heavy' }, { type: 'uprights', z: -0.88, height: 1.2, hook: 1.06, x: 0.52 }, { type: 'shape', items: [['tube', [-0.24, 0.717, 0.304], [0.24, 0.717, 0.304], 0.045, 'pad'], ['tube', [-0.255, 0.717, 0.304], [0.255, 0.717, 0.304], 0.015, 'chrome'], ['tube', [-0.24, 0.566, 0.664], [0.24, 0.566, 0.664], 0.045, 'pad'], ['tube', [-0.255, 0.566, 0.664], [0.255, 0.566, 0.664], 0.015, 'chrome'], ['beam', [0, 0.505, 0.17], [0, 0.566, 0.664], 0.045], ['beam', [0, 0.51, 0.304], [0, 0.717, 0.304], 0.04]] }],
    base: { hips: [0, 0.67, -0.05], rot: [-96.3, 0, 0], spine: [-18, 0, 0], neck: [-2, 0, 0], shrug: [-6, -14], legs: { dir: [0.05, 0.375, 0.927], bend: 74, knee: [0.05, 1, 0], ankle: 10 }, arms: { bar: 0.355, elbow: [0.62, -0.52, 0.59] } },
    keys: press([[1.1503, -0.495], [1.0503, -0.46], [0.9135, -0.3756], [0.7535, -0.36]], [0.36, -0.76, 0.54]),
    wrong: { text: 'Elbows flared, bar pressed back over the face', base: { arms: { elbow: [1, -0.7, -0.1] } }, keys: press([[1.137, -0.64], [0.95, -0.57], [0.71, -0.5]], [1, -0.7, -0.25]) },
  },
  'push-press': {
    view: [48, 5], barFit: 0.78, fit: [[0.72, 2.34, 0.03], [-0.72, 2.34, 0.03]], cycle: 'loop', seconds: 4, guide: ['kneeL', 'elbowL'], gear: [{ type: 'barbell', plates: 'medium' }],
    base: { legs: { foot: [0.14, 0, 0], yaw: 14, knee: [0.26, 0, 1] }, arms: { bar: 0.3 } },
    keys: PUSH.map((r) => pushRow(r, 0)),
    wrong: { text: 'Chest tips forward in the dip', guide: ['spine', 'kneeL'], keys: PUSH.map((r, i) => pushRow(r, [0, 0.6, 1, 0.75, 0.3, 0.08][i] || 0)) },
  },
  'landmine-press': {
    view: [64, 4], side: 'L', tempo: [1.1, 0.3, 1.8, 0.4], guide: ['elbowL'], gear: [{ type: 'barbell-press-landmine', pivot: [0.12, 0.07, 1.68] }], fit: [[0.12, 0, 1.84]],
    base: { armL: { elbow: [0.3, -1, 0], curl: 0.66 }, legL: { foot: [0.12, 0.004, -0.26], yaw: 10, at: 'ball', pitch: 26 }, legR: { foot: [-0.12, 0, 0.22], yaw: -4 } },
    keys: [{ hips: [0, 0.915, -0.01], rot: [9, 0, 0], neck: [-7, 0, 0], shrugL: [0, -4], armL: { grip: [0.21, 1.458, 0.243], thumb: [0.045, 0.53, -0.847] } }, { hips: [0, 0.915, 0.012], rot: [11, 0, 0], neck: [-9, 0, 0], shrugL: [3, 5], armL: { grip: [0.195, 1.654, 0.462], thumb: [0.037, 0.648, -0.761], elbow: [0.7, -1, 0] } }, { hips: [0, 0.915, 0.035], rot: [13, 0, 0], neck: [-10, 0, 0], shrugL: [6, 14], armL: { grip: [0.18, 1.82, 0.714], thumb: [0.03, 0.82, -0.572], elbow: [0.5, -1, 0] }, legL: { pitch: 31 } }],
    wrong: { text: 'Lower back arches to push the bar higher', guide: ['spine'], base: { legL: { foot: [0.12, 0.005, -0.2] } }, keys: [{ hips: [0, 0.915, -0.01], rot: [9, 0, 0], neck: [-7, 0, 0], shrugL: [0, -4], armL: { grip: [0.21, 1.458, 0.243], thumb: [0.045, 0.53, -0.847] } }, { hips: [0, 0.915, 0.085], rot: [4.5, 0, 0], spine: [-17, 0, 0], neck: [1, 0, 0], shrugL: [4, 0], armL: { grip: [0.195, 1.609, 0.405], thumb: [0.037, 0.62, -0.784], elbow: [0.6, -1, 0] }, legL: { pitch: 30 } }, { hips: [0, 0.912, 0.18], rot: [0, 0, 0], spine: [-34, 0, 0], neck: [9, 0, 0], shrugL: [8, 4], armL: { grip: [0.18, 1.741, 0.582], thumb: [0.03, 0.773, -0.633], elbow: [0.5, -1, 0] }, legL: { pitch: 34 } }] },
  },
  'behind-the-neck-press': {
    view: [132, 6], barFit: 0.62, fit: [[0.6, 2.18, -0.045], [-0.6, 2.18, -0.045]], tempo: [1.2, 0.25, 2.0, 0.35], guide: ['elbowR'], gear: [{ type: 'fixedbar', width: 0.52, r: 0.11 }],
    base: { hips: [0, 0.9615, 0], legs: { foot: [0.16, 0, 0], yaw: 12 }, arms: { bar: 0.41 } },
    keys: [{ bar: { p: [0, 1.5445, -0.088] }, arms: { elbow: [1, -0.9, -0.5] } }, { bar: { p: [0, 1.74, -0.081] }, arms: { elbow: [1, -0.8, -0.32] } }, { bar: { p: [0, 1.976, -0.053] }, arms: { elbow: [1, -0.65, -0.1] } }, { bar: { p: [0, 2.0664, -0.045] }, arms: { elbow: [1, -0.6, 0] } }],
    wrong: { text: 'Head pushed forward, upper back rounded', guide: ['spine'], keys: [{ hips: [0, 0.9615, -0.03], spine: [26, 0, 0], neck: [18, 0, 0], bar: { p: [0, 1.4645, -0.03] }, arms: { elbow: [1, -0.9, -0.5] } }, { hips: [0, 0.9615, -0.025], spine: [22, 0, 0], neck: [15, 0, 0], bar: { p: [0, 1.75, -0.02] }, arms: { elbow: [1, -0.75, -0.25] } }, { hips: [0, 0.9615, -0.02], spine: [18, 0, 0], neck: [12, 0, 0], bar: { p: [0, 2.0364, 0.03] }, arms: { elbow: [1, -0.6, 0] } }] },
  },
  'smith-machine-bench-press': {
    view: [44, 13], barFit: 0.85, fit: [[0.79, 1.108, -0.63], [0.79, 1.338, -0.4]], tempo: [1.8, 0.2, 1.1, 0.4], guide: ['elbowL'], gear: [{ type: 'barbell-press-bench', back: 0, hipZ: -0.06 }, { type: 'barbell', plates: 'heavy' }, { type: 'barbell-press-smith', z: -0.4, stop: 0.52 }],
    base: { ...FLAT, arms: { bar: 0.385, elbow: [0.62, -0.64, 0.45] } },
    keys: press([[1.1106, -0.4], [1.0306, -0.4], [0.8445, -0.4], [0.6845, -0.4]], [0.35, -0.88, 0.33]),
    wrong: { text: 'Bench in the wrong spot, bar lands on the neck', base: { hips: [0, 0.506, 0.12], legs: { foot: [0.3, 0, 0.5] } }, keys: press([[1.1258, -0.4], [0.9, -0.4], [0.624, -0.4]], [1, -0.7, -0.2]) },
  },
  'smith-machine-incline-press': {
    view: [44, 10], barFit: 0.78, fit: [[0.79, 1.391, -0.48], [0.79, 1.621, -0.25]], tempo: [2.3, 0.2, 1.2, 0.4], guide: ['elbowL'], gear: [{ type: 'bench', back: 35 }, { type: 'barbell', plates: 'heavy' }, { type: 'barbell-press-smith', z: -0.25, stop: 0.77 }],
    base: { hips: [0, 0.509, 0.014], rot: [-44.6, 0, 0], spine: [-18, 0, 0], neck: [0, 0, 0], shrug: [-6, -14], legs: { foot: [0.3, 0, 0.43], yaw: 16, knee: [0.4, 1, 0.3] }, arms: { bar: 0.355, elbow: [0.51, -0.66, 0.55] } },
    keys: press([[1.3943, -0.25], [1.3143, -0.25], [1.063, -0.25], [0.893, -0.25]], [0.33, -0.94, 0.09]),
    wrong: { text: 'Half reps: the bar never reaches the chest', keys: press([[1.3943, -0.25], [1.3443, -0.25], [1.18, -0.25]]) },
  },
  // the bar lies a little diagonally in the palms (thumb), otherwise the wrists would have to bend 45 degrees sideways
  'smith-machine-squat': {
    view: [48, 7], barFit: 0.8, tempo: [1.9, 0.2, 1.3, 0.5], guide: ['kneeL'], gear: [{ type: 'barbell', plates: 'heavy' }, { type: 'barbell-press-smith', z: 0, stop: 0.8 }],
    base: { bar: { in: 'back', p: [0, 0.085, 0.026] }, shrug: [0, -12], arms: { in: 'back', grip: [0.42, 0.085, 0.026], thumb: [-0.94, 0.342, 0], elbow: [-0.341, -0.94, 0.008], wrist: 24 }, legs: { foot: [0.18, 0, 0.12], yaw: 20, knee: [0.34, 0, 1] } },
    keys: [{ hips: [0, 0.959, 0.09], rot: [0, 0, 0] }, { hips: [0, 0.448, -0.0974], rot: [22, 0, 0], neck: [-10, 0, 0] }],
    wrong: { text: 'Feet under the bar: chest folds forward', guide: ['hipL'], base: { legs: { foot: [0.18, 0, -0.05] } }, keys: [{ hips: [0, 0.955, 0.039], rot: [6, 0, 0] }, { hips: [0, 0.74, -0.139], rot: [27, 0, 0], neck: [-11, 0, 0] }, { hips: [0, 0.53, -0.2987], rot: [48, 0, 0], neck: [-22, 0, 0] }] },
  },
};
