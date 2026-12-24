import { T, group, mesh, ball, disc, at, alongX, materials, register } from '../gear.js';

register({
  // cross lines on the ground that pass under the walker exactly as fast as the planted foot; stride = metres walked per loop. The phase comes from the pose's `beat` ([cos, sin]), because st.u of a loop only swells and fades
  'db-shoulders-ground': (g) => {
    const n = 9, gap = g.stride / 2; const lines = [...Array(n)].map(() => { const p = new T.PlaneGeometry(0.8, 0.022); p.rotateX(-Math.PI / 2); const m = new T.Mesh(p, new T.MeshBasicMaterial({ color: 0x8fa6c8, transparent: true, depthWrite: false })); m.position.y = 0.002; return m; });
    return { obj: group(lines), update: (st) => { const [c, s] = st.pose.beat, far = ((Math.atan2(s, c) / Math.PI) + 2) % 1; lines.forEach((m, i) => { const z = ((n - 1) / 2 - i - far) * gap; m.position.z = z; m.material.opacity = 0.4 * Math.min(1, Math.max(0, (1.4 - Math.abs(z)) / 0.6)); }); } };
  },
  // kettlebell with a rounded handle wide enough for two fists side by side; it swings in line with the arms
  'db-shoulders-kettlebell': () => {
    const horn = [[0.074, -0.135], [0.103, -0.090], [0.116, -0.047], [0.111, -0.016], [0.094, -0.001], [0.062, 0]]; const line = [...horn.map(([x, y]) => [-x, y]), [0, 0], ...horn.slice().reverse()].map(([x, y]) => new T.Vector3(x, y, 0));
    const o = group(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(line), 60, 0.0165, 14), materials.light), ball([0, -0.195, 0], 0.118, materials.rubber), [-1, 1].map((s) => disc([0, -0.195, s * 0.111], [0, 0, 1], 0.045, 0.012, materials.light)), disc([0, -0.306, 0], [0, 1, 0], 0.063, 0.018, materials.rubber));
    const mid = (st, k) => st.side.L[k].map((v, i) => (v + st.side.R[k][i]) / 2);
    return { obj: o, update: (st) => { const hands = mid(st, 'gripW'), shoulders = mid(st, 'shoulderW'); at(o, hands, alongX([1, 0, 0], shoulders.map((v, i) => v - hands[i]))); } };
  },
});

const DB = (o) => [{ type: 'dumbbell', hand: 'L', ...o }, { type: 'dumbbell', hand: 'R', ...o }];

// ankle of one foot over a walking cycle in twelve equal time steps, from heel strike: [z, height, pitch, toes]
const STEP = [[0.199, 0.083, -12, 0], [0.148, 0.074, 0, 0], [0.082, 0.074, 0, 0], [0.015, 0.074, 0, 0], [-0.052, 0.074, 0, 0], [-0.111, 0.087, 5, -5], [-0.154, 0.117, 19, -19], [-0.176, 0.150, 38, -38], [-0.155, 0.190, 46, -27], [-0.045, 0.182, 28, 0], [0.082, 0.142, 5, 0], [0.180, 0.105, -11, 0]];
const step = (i, x) => { const [z, y, pitch, toes] = STEP[i % 12]; return { foot: [x, y, z], pitch, toes }; };
const walk = (more) => STEP.map((_, i) => {
  const a = (i / 12) * 2 * Math.PI, sway = Math.sin(a), turn = Math.cos(a);
  return { beat: [turn, sway], hips: [0.018 * sway, 0.944 - 0.012 * Math.cos(2 * a - 0.5), 0], rot: [2, -4 * turn, -1.5 * sway], spine: [0, 1.5 * sway, 6 * turn], legL: step(i, 0.085), legR: step(i + 6, -0.085), ...(more ? more(sway, turn) : {}) };
});

// hip hinge in equal steps: [hip height, hip z, trunk pitch, arm z]; the arms are drawn back as the trunk drops, so the weights stay a finger's width off the thighs and shins
const hinge = (rows) => rows.map(([y, z, pitch, arm]) => ({ hips: [0, y, z], rot: [pitch, 0, 0], spine: [-0.026 * pitch, 0, 0], neck: [-0.18 * pitch, 0, 0], shrug: [-6 + 0.026 * pitch, -6 + 0.078 * pitch], arms: { dir: [-0.02, -1, arm] } }));

// two-hand swing in twelve equal time steps, from the hike: [hip height, hip z, trunk pitch, arm angle from hanging]; the arms hang like ropes, so they are set by angle
const swing = (rows) => rows.map(([y, z, pitch, arm]) => ({ hips: [0, y, z], rot: [pitch, 0, 0], neck: [-0.32 * pitch, 0, 0], arms: { dir: [-0.248, -Math.cos(arm * Math.PI / 180), Math.sin(arm * Math.PI / 180)], bend: 5, fore: [-1, 0, 0] } }));
// the same cycle done as a squat and an arm lift: [hip height, hip z, trunk pitch, grip height, grip z, back bend]
const squatSwing = (rows) => rows.map(([y, z, pitch, gy, gz, back]) => ({ hips: [0, y, z], rot: [pitch, 0, 0], spine: [back || 0, 0, 0], neck: [-0.32 * pitch, 0, 0], arms: { grip: [0.055, gy, gz] } }));

export const MOVES = {
  'dumbbell-lateral-raise': {
    view: [38, 10], thumb: 0.85, tempo: [1.3, 0.35, 2.2, 0.3], guide: ['elbowL'], gear: DB({ r: 0.052, w: 0.07 }),
    base: { hips: [0, 0.957, 0], legs: { foot: [0.11, 0, 0], yaw: 8 }, shrug: [-6, -4] },
    keys: [{ arms: { dir: [0.17, -1, 0.05], bend: 14, fore: [0, 0, 1], thumb: [0, 0, 1] } }, { arms: { dir: [1, 0.0, 0.24], bend: 18, fore: [0, -0.12, 1], thumb: [-0.45, 0, 0.88] } }],
    wrong: { text: 'Shrugging and swinging the weights above the shoulders', guide: ['spine'], keys: [{ rot: [12, 0, 0], spine: [6, 0, 0], arms: { dir: [0.17, -1, 0.05], bend: 14, fore: [0, 0, 1], thumb: [0, 0, 1] } }, { hips: [0, 0.957, 0.05], rot: [-8, 0, 0], spine: [-16, 0, 0], shrug: [24, 0], arms: { dir: [1, 0.38, 0.2], bend: 30, fore: [0, -0.25, 1], thumb: [-0.45, 0, 0.88] } }] },
  },
  'dumbbell-front-raise': {
    view: [44, 14], thumb: 0.85, tempo: [1.3, 0.3, 2.2, 0.3], guide: ['elbowL'], gear: DB({ r: 0.052, w: 0.07 }),
    base: { hips: [0, 0.957, 0], legs: { foot: [0.12, 0, 0], yaw: 10 }, shrug: [-6, -4] },
    keys: [{ arms: { dir: [0.09, -1, 0.27], bend: 12, fore: [-0.2, 0, 1], thumb: [-1, 0, 0] } }, { arms: { dir: [0.13, 0, 1], bend: 12, fore: [-0.5, 0.4, 0], thumb: [-0.94, 0.34, 0] } }],
    wrong: { text: 'Leaning back and swinging the weights too high', guide: ['spine'], keys: [{ rot: [10, 0, 0], spine: [4, 0, 0], arms: { dir: [0.09, -1, 0.20], bend: 12, fore: [-0.2, 0, 1], thumb: [-1, 0, 0] } }, { hips: [0, 0.957, 0.06], rot: [-10, 0, 0], spine: [-18, 0, 0], shrug: [18, 0], arms: { dir: [0.13, 0.34, 1], bend: 12, fore: [-0.5, 0.4, 0], thumb: [-0.94, 0.34, 0] } }] },
  },
  'bent-over-rear-delt-fly': {
    view: [146, 14], thumb: 0.85, tempo: [1.2, 0.35, 2.0, 0.3], guide: ['elbowL'], gear: DB({ r: 0.05, w: 0.062 }),
    base: { hips: [0, 0.905, -0.22], rot: [74, 0, 0], spine: [-4, 0, 0], neck: [-8, 0, 0], legs: { foot: [0.13, 0, 0], yaw: 8 } },
    keys: [{ shrug: [0, 8], arms: { dir: [0.15, -1, -0.03], bend: 17, fore: [-0.86, 0, 0.5], thumb: [-0.3, 0, 1] } }, { shrug: [-6, -14], arms: { dir: [1, 0.06, 0], bend: 17, fore: [0, -0.87, 0.5], thumb: [-0.15, -0.18, 1] } }],
    wrong: { text: 'Bending the elbows, so the fly turns into a row', keys: [{ shrug: [0, 8], arms: { dir: [0.15, -1, -0.03], bend: 20, fore: [-0.86, 0, 0.5], thumb: [-0.3, 0, 1] } }, { shrug: [2, -10], arms: { dir: [0.72, 0.15, -0.68], bend: 95, fore: [0, -1, 0.5], thumb: [-0.35, 0.1, 1] } }] },
  },
  'dumbbell-shrug': {
    view: [142, 6], thumb: 1, tempo: [1.0, 1.0, 1.7, 0.4], guide: ['elbowL'], gear: DB({ r: 0.075, w: 0.105 }), primary: ['traps'], secondary: ['upper-back', 'forearms'],
    base: { hips: [0, 0.958, 0], legs: { foot: [0.11, 0, 0], yaw: 8 }, arms: { dir: [0.17, -1, 0.02], bend: 4, fore: [0, 0, 1], thumb: [0, 0, 1] } },
    keys: [{ shrug: [-10, 0] }, { shrug: [18, 0] }],
    wrong: { text: 'Bending the elbows and jutting the head forward', keys: [{ shrug: [-6, 6], neck: [10, 0, 0] }, { shrug: [18, 14], spine: [10, 0, 0], neck: [24, 0, 0], arms: { dir: [0.30, -1, -0.30], bend: 52, thumb: [0, 0.34, 1] } }] },
  },
  'chest-supported-dumbbell-row': {
    view: [112, 14], thumb: 0.9, tempo: [1.1, 0.4, 1.9, 0.3], guide: ['elbowL'], gear: [{ type: 'bench', back: 35, seat: 0, yaw: 180 }, { type: 'shape', items: [['beam', [0, 0.345, -0.07], [0, 0.345, 0.135], 0.045], ['beam', [0, 0.383, 0.114], [0, 0.6585, 0.507], 0.045]] }, ...DB({ r: 0.065, w: 0.09 })],
    base: { hips: [0, 0.70, 0.15], rot: [56, 0, 0], neck: [-14, 0, 0], legs: { foot: [0.14, 0.012, -0.56], at: 'ball', pitch: 60, yaw: 4 } },
    keys: [{ shrug: [0, 14], arms: { dir: [0.06, -1, 0.02], bend: 5, fore: [0, 0, 1], thumb: [-0.25, 0, 1] } }, { shrug: [-8, -16], arms: { dir: [0.62, 0.0, -0.85], bend: 90, fore: [0, -1, 0], thumb: [-0.1, 0, 1] } }],
    wrong: { text: 'Chest lifts off the pad to heave the weight', guide: ['spine'], keys: [{ shrug: [0, 14], arms: { dir: [0.06, -1, 0.02], bend: 5, fore: [0, 0, 1], thumb: [-0.25, 0, 1] } }, { rot: [40, 0, 0], spine: [-24, 0, 0], shrug: [14, -8], arms: { dir: [0.62, -0.3, -0.85], bend: 80, fore: [0, -1, 0.4], thumb: [-0.1, 0, 1] } }] },
  },
  'farmers-carry': {
    view: [50, 7], thumb: 0.3, cycle: 'loop', seconds: 1.15, guide: ['spine'], gear: [{ type: 'db-shoulders-ground', stride: 0.8 }, ...DB({ r: 0.08, w: 0.115 })],
    base: { shrug: [-6, -8], legs: { at: 'ankle', yaw: 6 }, arms: { dir: [0.19, -1, 0], bend: 6, fore: [0, 0, 1], thumb: [0, 0, 1] } },
    keys: walk(),
    wrong: { text: 'Leaning to one side with rolled shoulders', keys: walk((sway, turn) => ({ rot: [6, -4 * turn, -4 - 1.5 * sway], spine: [16, -11 + 1.5 * sway, 6 * turn], neck: [6, 6, 0], shrug: [10, 16], armL: { dir: [0.34, -1, 0.04] }, armR: { dir: [-0.10, -1, 0] } })) },
  },
  'dumbbell-romanian-deadlift': {
    view: [114, 7], thumb: 0.75, tempo: [2.4, 0.25, 1.3, 0.35], guide: ['hipL'], gear: DB({ r: 0.062, w: 0.085 }),
    base: { legs: { foot: [0.12, 0, 0], yaw: 6 }, arms: { dir: [-0.02, -1, 0.3], bend: 5, fore: [0, 0, 1], thumb: [-0.99, 0, 0.12] } },
    keys: hinge([[0.954, 0, 0, 0.357], [0.951, -0.052, 19.3, 0.121], [0.945, -0.105, 38.5, -0.067], [0.936, -0.158, 57.8, -0.193], [0.923, -0.21, 77, -0.283]]),
    wrong: { text: 'Rounding the back and letting the weights drift forward', guide: ['spine'], keys: [{ hips: [0, 0.954, 0], arms: { dir: [-0.02, -1, 0.357] } }, { hips: [0, 0.90, -0.17], rot: [46, 0, 0], spine: [54, 0, 0], neck: [-14, 0, 0], arms: { dir: [0.0, -1, 0.24] } }] },
  },
  'kettlebell-swing': {
    view: [98, 8], thumb: 0.36, fit: [[0, 1.39, 1.0], [0, 0.42, -0.52]], cycle: 'loop', seconds: 1.8, guide: ['hipL'], gear: [{ type: 'db-shoulders-kettlebell' }],
    base: { legs: { foot: [0.31, 0, 0], yaw: 28, knee: [1.15, 0, 1] }, shrug: [-4, 8], arms: { thumb: [-1, 0, 0], elbow: [0.7, -1, -0.2], hand: 'hook' } },
    keys: swing([[0.874, -0.186, 72, -50], [0.883, -0.16, 62, -41], [0.91, -0.088, 35, -12], [0.933, -0.012, 8, 25], [0.941, 0.004, 0, 58], [0.942, 0.004, 0, 81], [0.942, 0.002, 0, 89], [0.942, 0.002, 0, 81], [0.941, 0.002, 0, 55], [0.939, 0, 3, 19], [0.91, -0.088, 34, -12], [0.883, -0.16, 62, -41]]),
    wrong: { text: 'Squatting down and lifting with the arms', keys: squatSwing([[0.62, -0.17, 34, 0.395, 0.088], [0.636, -0.161, 32.3, 0.419, 0.138], [0.74, -0.098, 21.1, 0.59, 0.256], [0.866, -0.014, 5.7, 0.841, 0.368, -3], [0.935, 0.05, -5.4, 1.119, 0.465, -9], [0.935, 0.07, -9, 1.373, 0.447, -15], [0.935, 0.07, -9, 1.478, 0.429, -15], [0.935, 0.07, -9, 1.391, 0.449, -15], [0.935, 0.05, -5.4, 1.154, 0.485, -9], [0.897, 0.006, 2.3, 0.875, 0.36, -3], [0.778, -0.075, 17, 0.635, 0.227], [0.658, -0.147, 29.9, 0.452, 0.136]]) },
  },
};
