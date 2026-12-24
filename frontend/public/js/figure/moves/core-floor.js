import { T, MAT, group, tube, disc, at, mesh, register } from '../gear.js';
/* Custom parts:
   core-floor-wheel   ab wheel on the pose's bar; it turns as it rolls along the floor
   core-floor-effort  ties the muscle glow to how far the wheel is out, for a loop that has no first and last key */
register({
  'core-floor-wheel': (g) => {
    const r = g.r || 0.095, o = group(tube([-0.205, 0, 0], [0.205, 0, 0], 0.009, MAT.chrome)); const roll = group(disc([0, 0, 0], [1, 0, 0], r, 0.05, MAT.rubber));
    for (const s of [-1, 1]) { const ring = mesh(new T.TorusGeometry(r * 0.74, 0.0055, 8, 40), MAT.ring); ring.rotation.y = Math.PI / 2; ring.position.x = s * 0.026; roll.add(ring, disc([s * 0.027, 0, 0], [1, 0, 0], 0.024, 0.012, MAT.light)); for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; roll.add(tube([s * 0.027, Math.cos(a) * 0.02, Math.sin(a) * 0.02], [s * 0.027, Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72], 0.006, MAT.light)); } o.add(tube([s * 0.058, 0, 0], [s * 0.20, 0, 0], 0.018, MAT.grip), tube([s * 0.196, 0, 0], [s * 0.208, 0, 0], 0.0225, MAT.grip)); }
    o.add(roll); return { obj: o, update: (st) => { at(o, [st.bar.p[0], r, st.bar.p[2]]); roll.rotation.x = st.bar.p[2] / r; } };
  },
  'core-floor-effort': (g) => ({ obj: group(), update: (st) => { st.u = Math.min(1, Math.max(0, (st.bar.p[2] - g.from) / (g.to - g.from))); } }),
});
// rows of the rollout, evenly spaced in time: thigh angle over the floor, pelvis pitch, spine, neck, direction of the left upper arm. The hips swing round planted knees and the hands stay at axle height
const rollout = (rows) => rows.map(([thigh, pitch, spine, neck, ...dir]) => { const a = (thigh * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a); return { hips: [0, 0.07 + 0.441 * s, 0.441 * c], rot: [pitch, 0, 0], spine: [spine, 0, 0], neck: [neck, 0, 0], arms: { dir }, legs: { dir: [0, -s, -c], bend: 0.2 + thigh, knee: [0, -c, s] } }; });
// the same pose with left and right swapped, for moves that alternate sides
const other = (k) => { const limb = (l) => Object.fromEntries(Object.entries(l).map(([a, v]) => [a, Array.isArray(v) ? [-v[0], v[1], v[2]] : v])); const o = {}; for (const a in k) { const m = /^(arm|leg)([LR])$/.exec(a); if (m) o[m[1] + (m[2] === 'L' ? 'R' : 'L')] = limb(k[a]); else o[a] = a === 'hips' ? [-k[a][0], k[a][1], k[a][2]] : /^(rot|spine|neck)$/.test(a) ? [k[a][0], -k[a][1], -k[a][2]] : k[a]; } return o; };
const both = (k) => [{}, k, other(k)];
const HIP_HAND = { in: 'hips', flat: [-0.163, 0.097, 0.04], fingers: [0.15, -0.77, 0.58], palm: [0.98, -0.02, -0.2], elbow: [-1, 0.3, -0.5], hand: 'relax', curl: 0 };
// lying face down at rest: legs on the mat, palms on the bare floor in front of it
const PRONE = { hips: [0, 0.168, 0], rot: [91.7, 0, 0], spine: [-1, 0, 0], neck: [-10, 0, 0], arms: { dir: [0.36, -0.218, 1], wrist: 5, curl: 0.8 }, legs: { dir: [0.05, -0.188, -1], bend: 9.2, ankle: 60 } };
const REACH = { dir: [0.05, 0.05, 1], bend: 4, fore: [-1, 0.15, 0], thumb: [-0.5, 0.85, 0], wrist: 0, curl: 0 };
export const MOVES = {
  'plank': {
    view: [60, 3], tempo: [1.9, 0.2, 1.9, 0.2], guide: ['spine'], gear: [{ type: 'mat', p: [0, 0, 0.02], l: 2.0 }], fit: [[0.14, 0.03, 1.04], [-0.14, 0.03, 1.04]],
    base: { arms: { flat: [0.175, 0.02, 0.858], fingers: [-0.18, 0, 1], palm: [0, -1, 0], elbow: [0.05, -1, -0.1], curl: 0.65 }, legs: { foot: [0.085, 0.037, -0.879], at: 'ball', pitch: 80, yaw: 0, knee: [0, -1, 0.1] }, neck: [-8, 0, 0], shrug: [-4, 6] },
    keys: [{ hips: [0, 0.328, 0.05], rot: [76.8, 0, 0], spine: [7.5, 0, 0] }, { hips: [0, 0.335, 0.049], rot: [78.5, 0, 0], spine: [6.1, 0, 0] }],
    wrong: { text: 'Hips sag and the lower back arches', tempo: [1.5, 1.2, 1.3, 0.5], keys: [{ hips: [0, 0.328, 0.05], rot: [76.8, 0, 0], spine: [7.5, 0, 0] }, { hips: [0, 0.228, 0.003], rot: [88, 0, 0], spine: [-23, 0, 0], neck: [-4, 0, 0], shrug: [12, 4], legs: { foot: [0.085, 0.027, -0.879], pitch: 60 } }] },
  },
  'side-plank': {
    view: [18, 8], side: 'L', tempo: [1.9, 0.2, 1.9, 0.2], guide: ['spine'], gear: [{ type: 'mat', p: [0.2, 0, 0.13], w: 1.1, l: 0.8 }],
    base: {
      armL: { flat: [0.505, 0.02, 0.37], fingers: [0, 0, 1], palm: [0, -1, 0], elbow: [0, -1, -1], curl: 0.65 }, armR: HIP_HAND,
      legL: { foot: [-0.8338, 0.059, 0], at: 'ankle', roll: 82, yaw: 0, knee: [0, 0, 1] }, legR: { foot: [-0.857, 0.143, 0], at: 'ankle', roll: -82, yaw: 0, knee: [0, 0, 1] }, shrugL: [-6, 4],
    },
    keys: [{ hips: [0, 0.379, 0], rot: [0, 0, 72.9] }, { hips: [0, 0.386, 0], rot: [0, 0, 73.7], legR: { foot: [-0.8523, 0.143, 0] } }],
    wrong: { text: 'Hips sag toward the floor', tempo: [1.5, 1.2, 1.3, 0.5], keys: [{ hips: [0, 0.379, 0], rot: [0, 0, 72.9] }, { hips: [0.027, 0.259, 0], rot: [0, 0, 77.7], spine: [0, -22.4, 0], neck: [0, 4, 0], shrugL: [10, 4], armL: { elbow: [-0.23, -0.67, -0.71] } }] },
  },
  'copenhagen-plank': {
    view: [346, 4], side: { arms: 'L' }, tempo: [1.9, 0.2, 1.9, 0.2], guide: ['spine'], fit: [[-1.0, 0, 0.3], [-1.0, 0.43, 0.3]],
    gear: [{ type: 'mat', p: [0.43, 0, 0.13], w: 0.68, l: 0.8 }, { type: 'shape', items: [['pad', [-0.86, 0.395, -0.325], [0.29, 0.07, 1.25]], ['beam', [-0.86, 0.345, -0.86], [-0.86, 0.345, 0.2], 0.04], ['beam', [-0.86, 0.025, -0.17], [-0.86, 0.36, -0.17], 0.045], ['beam', [-1.03, 0.025, -0.17], [-0.69, 0.025, -0.17], 0.045], ['beam', [-0.86, 0.025, -0.8], [-0.86, 0.36, -0.8], 0.045], ['beam', [-1.03, 0.025, -0.8], [-0.69, 0.025, -0.8], 0.045]] }],
    base: {
      armL: { flat: [0.493, 0.02, 0.37], fingers: [0, 0, 1], palm: [0, -1, 0], elbow: [0, -1, -1], curl: 0.65 }, armR: HIP_HAND,
      legL: { foot: [-0.868, 0.22, 0], at: 'ankle', roll: 84, yaw: 0, knee: [0, 0, 1] }, legR: { foot: [-0.8995, 0.459, 0], at: 'ankle', roll: -84, pitch: -6, yaw: 0, knee: [0, 0, 1] }, shrugL: [-6, 4],
    },
    keys: [{ hips: [0, 0.464, 0], rot: [0, 0, 82.6] }, { hips: [0.002, 0.459, 0], rot: [0, 0, 82], legL: { foot: [-0.8657, 0.22, 0] } }],
    wrong: { text: 'Hips sag: the top leg is not pressing down', tempo: [1.5, 1.2, 1.3, 0.5], keys: [{ hips: [0, 0.464, 0], rot: [0, 0, 82.6] }, { hips: [-0.007, 0.344, 0], rot: [0, 0, 88], spine: [0, -25.2, 0], neck: [0, 4, 0], shrugL: [10, 4], armL: { elbow: [-0.18, -0.68, -0.71] }, legL: { foot: [-0.8925, 0.165, 0] } }] },
  },
  'hollow-hold': {
    view: [66, 11], tempo: [1.6, 0.2, 1.6, 0.2], guide: ['spine'], gear: [{ type: 'mat', p: [0, 0, 0.05], l: 1.95 }], fit: [[0.2, 0.55, -1.14], [-0.2, 0.55, -1.14]],
    base: { arms: { dir: [0.02, 0.5, -0.87], bend: 5, fore: [-1, 0, 0], thumb: [-0.8, -0.5, -0.3], hand: 'flat', curl: 0.5 }, legs: { bend: 4, knee: [0, 1, 0], ankle: 38 } },
    keys: [{ hips: [0, 0.107, 0], rot: [-112, 0, 0], spine: [46, 0, 0], neck: [22, 0, 0], legs: { dir: [-0.075, 0.185, 1] } }, { hips: [0, 0.107, 0], rot: [-112, 0, 0], spine: [47.5, 0, 0], neck: [22, 0, 0], legs: { dir: [-0.075, 0.2, 1] } }],
    wrong: { text: 'Lower back peels off the floor', tempo: [1.5, 1.2, 1.3, 0.5], keys: [{ hips: [0, 0.107, 0], rot: [-112, 0, 0], spine: [46, 0, 0], neck: [22, 0, 0], legs: { dir: [-0.075, 0.185, 1] } }, { hips: [0, 0.0909, 0], rot: [-69.3, 0, 0], spine: [-32, 0, 0], neck: [22, 0, 0], arms: { dir: [0.02, 0.34, -0.94] }, legs: { dir: [-0.075, 0.07, 1] } }] },
  },
  'dead-bug': {
    view: [64, 11], path: [[1, 1.7, 0.45], [0, 1.4, 0.2], [2, 1.7, 0.45], [0, 1.4, 0.2]], guide: ['spine'], gear: [{ type: 'mat', p: [0, 0, 0], l: 1.95 }], fit: [[0.25, 0.2, -1.16], [-0.25, 0.2, -1.16], [0.14, 0.2, 1.06]],
    base: { hips: [0, 0.0925, 0], rot: [-88.7, 0, 0], neck: [-26, 0, 0], arms: { dir: [0, 1, 0], bend: 5, fore: [-0.6, 0, -0.8], thumb: [0, 0, -1], hand: 'flat', curl: 0.4 }, legs: { dir: [0.03, 1, 0], bend: 90, knee: [0, 0, -1], ankle: 5 } },
    keys: both({ legL: { dir: [0.02, 0.07, 1], bend: 5, knee: [0, 1, 0] }, armR: { dir: [-0.06, 0.03, -1], fore: [1, 0, 0], thumb: [0.7, -0.7, 0] } }),
    wrong: { text: 'Lower back arches as the leg drops', keys: both({ hips: [0, 0.0873, 0], rot: [-63.9, 0, 0], spine: [-41, 0, 0], neck: [17, 0, 0], legL: { dir: [0.02, 0.048, 1], bend: 5, knee: [0, 1, 0] }, armR: { dir: [-0.06, 0.03, -1], fore: [1, 0, 0], thumb: [0.7, -0.7, 0] } }) },
  },
  'bird-dog': {
    view: [68, 13], path: [[1, 1.3, 1.6], [0, 1.2, 0.25], [2, 1.3, 1.6], [0, 1.2, 0.25]], guide: ['spine'], gear: [{ type: 'mat', p: [0, 0, 0], l: 1.95 }], fit: [[0.24, 0.62, 1.27], [-0.24, 0.62, 1.27]],
    base: { hips: [0, 0.5105, 0], rot: [75.2, 0, 0], neck: [-6, 0, 0], shrug: [-4, -4], arms: { dir: [0, -1, 0], bend: 5, fore: [-0.5, 0, 1], thumb: [-1, 0, 0.1], wrist: 80, hand: 'flat', curl: 1 }, legs: { dir: [0, -1, 0], bend: 90.2, knee: [0, 0, 1], ankle: 60, yaw: 0 } },
    keys: both({ armL: REACH, legR: { dir: [0, 0, -1], bend: 4, knee: [0, -1, 0], ankle: 8 } }),
    wrong: { text: 'Leg kicked high: back arches and hips twist', keys: both({ hips: [0.001, 0.5292, -0.008], rot: [78.1, -58.3, 54.3], spine: [-13.3, -0.8, 20.3], neck: [-14, 0, 0], armL: REACH, armR: { dir: [-0.047, -1, -0.085], bend: 16.4, wrist: 74.9 }, legR: { dir: [-0.12, 0.42, -1], bend: 14, knee: [0, -1, 0], ankle: 8 } }) },
  },
  'superman': {
    view: [108, 13], tempo: [1.1, 2.0, 1.5, 0.5], guide: ['spine'], gear: [{ type: 'mat', p: [0, 0, -0.14], l: 1.95 }], fit: [[0.42, 0.05, 1.27], [-0.42, 0.3, 1.24]],
    base: { arms: { bend: 14, fore: [-1, 0.2, 0], thumb: [-1, 0, 0], hand: 'flat' }, legs: { knee: [0, -1, 0], yaw: 0 } },
    keys: [PRONE, { hips: [0, 0.149, 0], rot: [89, 0, 0], spine: [-21, 0, 0], neck: [-6, 0, 0], arms: { dir: [0.34, 0.16, 1], wrist: 0, curl: 0.4 }, legs: { dir: [0.07, 0.12, -1], bend: 8, ankle: 42 } }],
    wrong: { text: 'Looking up and lifting as high as possible', keys: [PRONE, { hips: [0, 0.149, 0], rot: [88, 0, 0], spine: [-40, 0, 0], neck: [-36, 0, 0], arms: { dir: [0.34, 0.5, 1], wrist: 0, curl: 0.4 }, legs: { dir: [0.12, 0.34, -1], bend: 24, ankle: 52 } }] },
  },
  'ab-wheel-rollout': {
    view: [66, 7], cycle: 'loop', seconds: 5.2, barFit: 0.2, guide: ['spine'], gear: [{ type: 'mat', p: [0, 0, -0.21], l: 1.08 }, { type: 'core-floor-wheel' }, { type: 'core-floor-effort', from: 0.503, to: 1.513 }], fit: [[0, 0.1, 1.63]],
    base: { bar: { follow: 'hands' }, shrug: [0, 4], arms: { bend: 10, fore: [-0.75, 0.55, 0.35], thumb: [-1, 0, 0], curl: 0.82 }, legs: { ankle: 60, yaw: 0 } },
    keys: rollout([[90, 47, 16, -10, -0.078, -0.99, 0.121], [88.1, 47.8, 15.8, -10.1, -0.079, -0.979, 0.186], [83.9, 49.7, 15.3, -10.4, -0.081, -0.958, 0.276], [76.4, 53, 14.6, -10.8, -0.085, -0.913, 0.4], [66.3, 57.4, 13.5, -11.4, -0.089, -0.831, 0.549], [54.8, 62.5, 12.3, -12.1, -0.092, -0.713, 0.695], [43.6, 67.4, 11.1, -12.8, -0.095, -0.58, 0.809], [34.4, 71.5, 10.1, -13.4, -0.098, -0.459, 0.883], [28.1, 74.2, 9.4, -13.7, -0.099, -0.372, 0.923], [25, 75.6, 9.1, -13.9, -0.099, -0.326, 0.94], [24, 76, 9, -14, -0.099, -0.312, 0.945], [24.1, 76, 9, -14, -0.099, -0.313, 0.945], [27.1, 74.6, 9.3, -13.8, -0.099, -0.357, 0.929], [34.9, 71.2, 10.2, -13.3, -0.098, -0.466, 0.879], [47.7, 65.6, 11.5, -12.6, -0.094, -0.631, 0.77], [62.9, 58.9, 13.1, -11.6, -0.09, -0.799, 0.595], [76.5, 52.9, 14.6, -10.8, -0.085, -0.914, 0.398], [85.6, 48.9, 15.5, -10.3, -0.08, -0.967, 0.243], [89.5, 47.2, 15.9, -10, -0.078, -0.987, 0.143], [90, 47, 16, -10, -0.078, -0.99, 0.121]]),
    wrong: { text: 'Hips drop and the lower back sags into an arch', keys: rollout([[90, 47, 16, -10, -0.078, -0.99, 0.121], [88, 48.1, 14.9, -9.9, -0.079, -0.985, 0.152], [83.4, 50.4, 12.3, -9.6, -0.08, -0.973, 0.216], [75.4, 54.6, 7.8, -9.2, -0.082, -0.944, 0.32], [64.5, 60.3, 1.6, -8.6, -0.086, -0.884, 0.459], [52.1, 66.8, -5.4, -7.9, -0.089, -0.789, 0.608], [40.1, 73, -12.1, -7.2, -0.091, -0.671, 0.736], [30.1, 78.2, -17.7, -6.6, -0.093, -0.558, 0.825], [23.4, 81.7, -21.5, -6.3, -0.094, -0.475, 0.875], [20, 83.5, -23.4, -6.1, -0.094, -0.432, 0.897], [19, 84, -24, -6, -0.094, -0.419, 0.903], [19.1, 84, -24, -6, -0.094, -0.42, 0.903], [22.3, 82.3, -22.1, -6.2, -0.094, -0.461, 0.882], [30.7, 77.9, -17.4, -6.7, -0.093, -0.564, 0.82], [44.5, 70.7, -9.6, -7.4, -0.091, -0.717, 0.691], [60.8, 62.2, -0.4, -8.4, -0.087, -0.859, 0.504], [75.5, 54.5, 7.8, -9.2, -0.082, -0.944, 0.318], [85.3, 49.5, 13.3, -9.7, -0.079, -0.978, 0.191], [89.4, 47.3, 15.7, -10, -0.078, -0.988, 0.13], [90, 47, 16, -10, -0.078, -0.99, 0.121]]) },
  },
};
