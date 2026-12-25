/* Barbell and EZ-bar arm work plus the two free barbell rows. */
import { MAT, group, tube, path, plate, pad, at, register } from '../gear.js';
import { add, sub, mul, dot, cross, len, norm, perp, qbasis } from '../math.js';

register({
  // pre-loaded bar that turns with the forearms, so the bends of an EZ bar stay in the palms: { width: half length of the shaft, r, ez }
  'bar-arms-bar': (g) => {
    const h = g.width || 0.5, r = g.r || 0.11, a = g.ez ? 0.018 : 0, o = group();
    if (g.ez) o.add(path([[-h, a, 0], [-0.235, a, 0], [-0.15, -a, 0], [-0.13, -a, 0], [-0.045, a, 0], [0.045, a, 0], [0.13, -a, 0], [0.15, -a, 0], [0.235, a, 0], [h, a, 0]], 0.0142, MAT.chrome)); else o.add(tube([-h, 0, 0], [h, 0, 0], 0.0145, MAT.chrome));
    for (const s of [-1, 1]) { const w = plate(s * (h + 0.04), r, 0.07); w.position.y = a; o.add(w, tube([s * (h - 0.016), a, 0], [s * (h + 0.004), a, 0], 0.03, MAT.frame), tube([s * h, a, 0], [s * (h + 0.09), a, 0], 0.027, MAT.chrome)); }
    return { obj: o, update: (st) => { if (!st.bar) return; const { L, R } = st.side, x = st.bar.dir; const y = perp(mul(add(L.palmW, R.palmW), dot(L.thumbW, x) > 0 ? 1 : -1), x); at(o, st.bar.p, qbasis(x, y, cross(x, y))); } };
  },
  // landmine row: a barbell from a floor socket behind the lifter, between the legs, to a V-handle in both hands: { pivot, r, plates, drop }
  'bar-arms-tbar': (g) => {
    const piv = g.pivot, drop = g.drop || 0.05, R = g.reach || 1.50, r = g.r || 0.15, o = group(), bar = group(), grip = group();
    bar.add(tube([0, 0, -0.02], [0, 0, 0.36], 0.025, MAT.chrome), tube([0, 0, 0.36], [0, 0, 0.39], 0.036, MAT.chrome), tube([0, 0, 0.39], [0, 0, R + 0.12], 0.0142, MAT.chrome), tube([0, 0, R + 0.12], [0, 0, R + 0.15], 0.036, MAT.chrome), tube([0, 0, R + 0.15], [0, 0, R + 0.41], 0.025, MAT.chrome), tube([0, 0, -0.06], [0, 0, 0.16], 0.034, MAT.frame));
    const discs = group(); let x = R + 0.155; for (let i = 0; i < (g.plates || 2); i++) { discs.add(plate(x + 0.024, r, 0.046)); x += 0.05; } discs.add(tube([x, 0, 0], [x + 0.03, 0, 0], 0.034, MAT.frame)); discs.rotation.y = -Math.PI / 2; bar.add(discs);
    for (const s of [-1, 1]) { const w = g.w || 0.07; grip.add(tube([s * w, 0, -0.06], [s * w, 0, 0.06], 0.0155, MAT.grip)); for (const z of [-0.06, 0.06]) grip.add(path([[s * w, 0, z], [s * 0.03, -drop - 0.018, z], [0, -drop - 0.026, z]], 0.0075, MAT.chrome)); }
    grip.add(tube([0, -drop - 0.026, -0.06], [0, -drop - 0.026, 0.06], 0.0075, MAT.chrome)); o.add(bar, grip, pad([piv[0], 0.012, piv[2]], [0.34, 0.024, 0.34], null, MAT.frame, 0.005), pad([piv[0] - 0.055, piv[1], piv[2]], [0.02, 0.10, 0.09], null, MAT.frame, 0.004), pad([piv[0] + 0.055, piv[1], piv[2]], [0.02, 0.10, 0.09], null, MAT.frame, 0.004), tube([piv[0] - 0.075, piv[1], piv[2]], [piv[0] + 0.075, piv[1], piv[2]], 0.012, MAT.chrome));
    return { obj: o, update: (st) => { const c = mul(add(st.side.L.gripW, st.side.R.gripW), 0.5), v = sub(c, piv), d = len(v), u = norm(v), X = [1, 0, 0], up = cross(u, X), k = Math.asin(Math.min(0.9, drop / d)); const z = norm(sub(mul(u, Math.cos(k)), mul(up, Math.sin(k)))), q = qbasis(X, cross(z, X), z); at(bar, piv, q); at(grip, c, q); } };
  },
});

export const MOVES = {
  'barbell-curl': {
    view: [31, 6], tempo: [1.1, 0.3, 2.0, 0.3], guide: ['elbowL'], barFit: 0.62, gear: [{ type: 'bar-arms-bar', width: 0.53, r: 0.115 }],
    base: { hips: [0, 0.957, 0], bar: { follow: 'hands' }, shrug: [-5, -6], legs: { foot: [0.13, 0, 0], yaw: 10 }, arms: { thumb: [1, 0, 0] } },
    keys: [{ arms: { dir: [0.06, -1, 0.15], bend: 7, fore: [0.021, 0, 1] } }, { arms: { dir: [0.06, -1, 0.13], bend: 74, fore: [0.042, 0, 1] } }, { arms: { dir: [0.06, -1, 0.11], bend: 140, fore: [0.153, 0, 1] } }],
    wrong: { text: 'Leaning back to swing the bar up', guide: ['spine'], keys: [{ hips: [0, 0.957, -0.03], rot: [10, 0, 0], arms: { dir: [0.063, -1, 0.10], bend: 7, fore: [-0.041, 0, 1] } }, { hips: [0, 0.95, 0.07], rot: [-7, 0, 0], spine: [-24, 0, 0], neck: [14, 0, 0], arms: { dir: [0.08, -1, 0.35], bend: 118, fore: [0.088, 0.3, 1] } }] },
  },
  'ez-bar-curl': {
    view: [31, 6], tempo: [1.1, 0.3, 2.0, 0.3], guide: ['elbowL'], barFit: 0.6, gear: [{ type: 'bar-arms-bar', ez: true, width: 0.50, r: 0.115 }],
    base: { hips: [0, 0.957, 0], bar: { follow: 'hands' }, shrug: [-5, -6], legs: { foot: [0.13, 0, 0], yaw: 10 }, arms: { hand: 'bar', turn: -69 } },
    keys: [{ arms: { dir: [0.005, -1, 0.185], bend: 7, fore: [0, 0, 1] } }, { arms: { dir: [0.005, -1, 0.13], bend: 140, fore: [0.014, 0, 1] } }],
    wrong: { text: 'Elbows drift forward at the top', guide: ['shoulderL'], keys: [{ arms: { dir: [0.005, -1, 0.185], bend: 7, fore: [0, 0, 1] } }, { shrug: [6, 8], arms: { dir: [0.005, -0.62, 0.78], bend: 118, fore: [-0.016, 1, 0.4] } }] },
  },
  'preacher-curl': {
    view: [30, 9], tempo: [1.2, 0.3, 2.2, 0.3], guide: ['elbowL'], barFit: 0.6, gear: [{ type: 'bar-arms-bar', ez: true, width: 0.50, r: 0.105 }, { type: 'shape', items: [
      ['pad', [0, 0.80, 0.10], [0.56, 0.07, 0.28], [45, 0, 0]], ['pad', [0, 0.498, -0.25], [0.30, 0.07, 0.28], [8, 0, 0]],
      ['beam', [0, 0.03, -0.27], [0, 0.47, -0.255], 0.055], ['beam', [0, 0.03, 0.13], [0, 0.76, 0.065], 0.06], ['beam', [0, 0.03, -0.46], [0, 0.03, 0.42], 0.055], ['beam', [-0.24, 0.025, -0.46], [0.24, 0.025, -0.46], 0.05], ['beam', [-0.28, 0.025, 0.42], [0.28, 0.025, 0.42], 0.05]] }],
    base: { hips: [0, 0.65, -0.25], rot: [18, 0, 0], spine: [8, 0, 0], neck: [-14, 0, 0], shrug: [-3, 18], bar: { follow: 'hands' }, legs: { foot: [0.24, 0, 0.10], yaw: 16 }, arms: { hand: 'bar', turn: -69, dir: [0.019, -0.809, 0.588] } },
    keys: [{ arms: { bend: 12, fore: [-0.018, 1, 0.6] } }, { arms: { bend: 132, fore: [0.035, 1, 0.6] } }],
    wrong: { text: 'Elbows lift off the pad', keys: [{ arms: { bend: 12, fore: [-0.014, 1, 0.6] } }, { shrug: [8, 22], arms: { dir: [0.02, -0.42, 1], bend: 113, fore: [0.042, 1, 0.2] } }] },
  },
  'skull-crusher': {
    view: [68, 20], tempo: [2.2, 0.2, 1.2, 0.4], guide: ['elbowL'], barFit: 0.6, gear: [{ type: 'bench', back: 0 }, { type: 'bar-arms-bar', ez: true, width: 0.47, r: 0.115 }],
    base: { hips: [0, 0.513, -0.06], rot: [-87, 0, 0], spine: [-4, 0, 0], neck: [-20, 0, 0], bar: { follow: 'hands' }, legs: { foot: [0.27, 0, 0.32], yaw: 14, knee: [0.4, 1, 0.3] }, arms: { dir: [-0.21, 1, -0.19] } },
    keys: [{ arms: { bend: 8, fore: [-0.094, 0, -1], thumb: [-0.921, -0.126, -0.369] } }, { arms: { bend: 60, fore: [-0.16, 0, -1], thumb: [-0.921, -0.371, -0.119] } }, { arms: { bend: 112, fore: [-0.36, 0, -1], thumb: [-0.921, -0.314, 0.232] } }],
    wrong: { text: 'Upper arms swing, turning it into a press', keys: [{ arms: { dir: [-0.21, 1, -0.06], bend: 10, fore: [-0.072, 0, -1], thumb: [-0.921, -0.092, -0.379] } }, { arms: { dir: [-0.18, 1, 0.38], bend: 75, fore: [-0.125, 0, -1], thumb: [-0.921, -0.323, -0.219] } }, { arms: { dir: [-0.15, 0.80, 0.60], bend: 132, fore: [-0.331, 0, -1], thumb: [-0.921, -0.384, 0.07] } }] },
  },
  'reverse-curl': {
    view: [31, 6], tempo: [1.2, 0.3, 2.0, 0.3], guide: ['elbowL'], barFit: 0.62, gear: [{ type: 'bar-arms-bar', width: 0.53, r: 0.10 }],
    base: { hips: [0, 0.957, 0], bar: { follow: 'hands' }, shrug: [-5, -6], legs: { foot: [0.13, 0, 0], yaw: 10 }, arms: { thumb: [-1, 0, 0] } },
    keys: [{ arms: { dir: [0.06, -1, 0.225], bend: 8, fore: [0.029, 0, 1] } }, { arms: { dir: [0.06, -1, 0.172], bend: 73, fore: [0.044, 0, 1] } }, { arms: { dir: [0.06, -1, 0.12], bend: 138, fore: [0.147, 0, 1] } }],
    wrong: { text: 'Shoulders creep up, wrists bend back', guide: ['shoulderL'], keys: [{ arms: { dir: [0.065, -1, 0.225], bend: 8, fore: [-0.04, 0, 1], wrist: 0 } }, { spine: [10, 0, 0], neck: [-8, 0, 0], shrug: [30, 16], arms: { dir: [0.016, -1, 0.55], bend: 106, fore: [0.098, 0, 1], wrist: 52 } }] },
  },
  'barbell-overhead-triceps-extension': {
    view: [48, 5], tempo: [2.1, 0.2, 1.2, 0.4], guide: ['elbowL'], barFit: 0.6, fit: [[0.5, 2.24, 0.05], [-0.5, 2.24, 0.05]], secondary: ['front-delts', 'abs'], gear: [{ type: 'bar-arms-bar', width: 0.50, r: 0.115 }],
    base: { hips: [0, 0.957, 0], bar: { follow: 'hands' }, legs: { foot: [0.17, 0, 0], yaw: 12 }, arms: { dir: [-0.12, 1, 0.04], thumb: [-1, 0, 0] } },
    keys: [{ arms: { bend: 6, fore: [-0.021, 0, -1] } }, { arms: { bend: 69, fore: [-0.064, 0, -1] } }, { arms: { bend: 132, fore: [-0.254, 0, -1] } }],
    wrong: { text: 'Elbows flare out, lower back arches', guide: ['elbowL', 'spine'], keys: [{ arms: { dir: [-0.11, 1, 0.04], bend: 8, fore: [-0.186, 0, -1] } }, { hips: [0, 0.953, 0.03], spine: [-14, 0, 0], arms: { dir: [0.048, 1, 0.04], bend: 62, fore: [-0.375, 0, -1] } }, { hips: [0, 0.95, 0.06], spine: [-28, 0, 0], arms: { dir: [0.36, 1, 0.04], bend: 116, fore: [-0.618, 0, -1] } }] },
  },
  'barbell-row': {
    view: [116, 17], tempo: [1.0, 0.4, 1.7, 0.3], guide: ['elbowL'], barFit: 0.85, fit: [[0.72, 0.10, 0.13]], gear: [{ type: 'barbell', plates: 'medium' }],
    base: { hips: [0, 0.85, -0.32], rot: [68, 0, 0], spine: [-9, 0, 0], neck: [-9, 0, 0], legs: { foot: [0.14, 0, 0], yaw: 10 }, arms: { bar: 0.30, elbow: [0.22, 1, -0.6] } },
    keys: [{ bar: { p: [0, 0.403, 0.13] }, shrug: [0, 5] }, { bar: { p: [0, 0.81, -0.03] }, shrug: [-6, -16] }],
    wrong: { text: 'Back rounds and the torso jerks up', guide: ['spine'], keys: [{ rot: [44, 0, 0], spine: [40, 0, 0], neck: [-22, 0, 0], bar: { p: [0, 0.30, 0.15] }, shrug: [4, 16] }, { hips: [0, 0.89, -0.24], rot: [24, 0, 0], spine: [34, 0, 0], neck: [-18, 0, 0], bar: { p: [0, 0.925, 0.0] }, shrug: [10, 6] }] },
  },
  't-bar-row': {
    view: [118, 12], tempo: [1.0, 0.4, 1.7, 0.3], guide: ['elbowL'], fit: [[0, 0.02, -1.40]], gear: [{ type: 'bar-arms-tbar', pivot: [0, 0.06, -1.29], w: 0.08 }],
    base: { hips: [0, 0.85, -0.26], rot: [46, 0, 0], spine: [-8, 0, 0], neck: [-11, 0, 0], legs: { foot: [0.28, 0, 0], yaw: 22 }, arms: { elbow: [0.5, 0.6, -1] } },
    keys: [{ arms: { grip: [0.08, 0.575, 0.119], thumb: [0, 0.312, 0.950] }, shrug: [0, 8] }, { arms: { grip: [0.08, 0.713, 0.060], thumb: [0, 0.405, 0.914] }, shrug: [-3, -4] }, { arms: { grip: [0.08, 0.838, -0.008], thumb: [0, 0.490, 0.872] }, shrug: [-6, -16] }],
    wrong: { text: 'Standing up to heave the weight', guide: ['spine'], keys: [{ rot: [40, 0, 0], spine: [30, 0, 0], arms: { grip: [0.08, 0.410, 0.169], thumb: [0, 0.201, 0.980] }, shrug: [2, 14] }, { hips: [0, 0.878, -0.248], rot: [26, 0, 0], spine: [23, 0, 0], neck: [-9, 0, 0], shrug: [7, 9], arms: { grip: [0.08, 0.616, 0.103], thumb: [0, 0.339, 0.941] } }, { hips: [0, 0.905, -0.235], rot: [13, 0, 0], spine: [16, 0, 0], neck: [-8, 0, 0], shrug: [12, 4], arms: { grip: [0.08, 0.810, 0.009], thumb: [0, 0.471, 0.882] } }] },
  },
};
