import { MAT, group, tube, path, plate, pad, beam, at, alongX, register } from '../gear.js';
register({
  // hexagonal frame around the lifter with raised neutral handles; hangs level from the two hands
  'barbell-legs-trapbar': (g) => {
    const X = 0.31, up = 0.095, o = group();
    o.add(path([[-0.47, 0, 0], [-0.22, 0, 0.36], [0.22, 0, 0.36], [0.47, 0, 0], [0.22, 0, -0.36], [-0.22, 0, -0.36], [-0.47, 0, 0]], 0.0175, MAT.chrome));
    for (const s of [-1, 1]) {
      o.add(path([[s * X, 0, -0.216], [s * X, 0, 0.216]], 0.0155, MAT.chrome), path([[s * X, 0, -0.085], [s * X, up, -0.085], [s * X, up, 0.085], [s * X, 0, 0.085]], 0.0135, MAT.chrome), tube([s * X, up, -0.065], [s * X, up, 0.065], 0.0165, MAT.grip));
      o.add(tube([s * 0.46, 0, 0], [s * 0.86, 0, 0], 0.025, MAT.chrome), tube([s * 0.49, 0, 0], [s * 0.515, 0, 0], 0.036, MAT.chrome), plate(s * 0.544, 0.225, 0.052), plate(s * 0.600, 0.225, 0.052), tube([s * 0.628, 0, 0], [s * 0.656, 0, 0], 0.034, MAT.frame));
    }
    return { obj: o, update: (st) => { const l = st.side.L.gripW, r = st.side.R.gripW; at(o, [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2 - up, (l[2] + r[2]) / 2], alongX([l[0] - r[0], 0, l[2] - r[2]])); } };
  },
  // flat bench standing crosswise: the whole upper back lies on one pad
  'barbell-legs-bench': (g) => {
    const y = g.height, z = g.z, o = group(pad([0, y - 0.035, z], [1.2, 0.07, 0.27]), beam([-0.4, 0.03, z], [0.4, 0.03, z], 0.05));
    for (const s of [-1, 1]) o.add(beam([s * 0.4, 0.03, z], [s * 0.4, y - 0.06, z], 0.055), beam([s * 0.4, 0.025, z - 0.21], [s * 0.4, 0.025, z + 0.21], 0.05), beam([s * 0.4, y - 0.085, z - 0.1], [s * 0.4, y - 0.085, z + 0.1], 0.04));
    return { obj: o };
  },
  // foam sleeve around the middle of the bar
  'barbell-legs-barpad': (g) => { const o = group(tube([-0.2, 0, 0], [0.2, 0, 0], 0.042, MAT.pad)); return { obj: o, update: (st) => { if (st.bar) at(o, st.bar.p, alongX(st.bar.dir)); } }; },
});
export const MOVES = {
  'front-squat': {
    view: [48, 8], barFit: 0.7, tempo: [1.9, 0.2, 1.3, 0.5], guide: ['kneeL'], gear: [{ type: 'barbell', plates: 'medium' }],
    // arms crossed over the bar: the left forearm passes above the right one
    base: {
      bar: { in: 'chest', p: [0, 0.147, 0.086] }, legs: { foot: [0.17, 0, 0], yaw: 22, knee: [0.38, 0, 1] }, shrug: [-12, 14], neck: [-6, 0, 0],
      armL: { in: 'chest', flat: [-0.14, 0.168, 0.092], fingers: [-0.78, -0.35, -0.55], palm: [-0.15, -1, 0.25], elbow: [0.45, -0.1, 1], hand: 'bar', curl: 0.4 },
      armR: { in: 'chest', flat: [0.12, 0.150, 0.098], fingers: [0.78, 0.42, -0.5], palm: [0.2, -0.75, -0.6], elbow: [-0.45, -0.25, 1], hand: 'bar', curl: 0.45 },
    },
    keys: [{ hips: [0, 0.961, -0.03], rot: [2, 0, 0] }, { hips: [0, 0.69, -0.105], rot: [11, 0, 0], neck: [-9, 0, 0] }, { hips: [0, 0.42, -0.170], rot: [17.5, 0, 0], neck: [-12, 0, 0] }],
    wrong: { text: 'Elbows drop and the upper back rounds', guide: ['spine', 'elbowL'], keys: [{ hips: [0, 0.961, -0.03], rot: [2, 0, 0] }, { hips: [0, 0.46, -0.215], rot: [23, 0, 0], spine: [30, 0, 0], neck: [-20, 0, 0], armL: { flat: [-0.14, 0.176, 0.098], elbow: [1, -0.8, 0.8] }, armR: { elbow: [-0.2, -1.1, 0.9] } }] },
  },
  'conventional-deadlift': {
    view: [120, 7], barFit: 0.78, fit: [[0.79, 0, 0.30], [0.79, 0, -0.14]], tempo: [1.5, 0.35, 1.8, 0.35], guide: ['hipL'], gear: [{ type: 'barbell', plates: 'heavy' }],
    base: { legs: { foot: [0.12, 0, 0], yaw: 14, knee: [0.11, 0, 1] }, bar: { follow: 'hands' }, arms: { dir: [0.15, -1, 0.0], bend: 3, fore: [0, 0, 1], thumb: [-1, 0, 0], curl: 0.82 } },
    // floor, below the knees, mid-thigh, lockout: the trunk keeps its angle until the bar passes the knees
    keys: [{ hips: [0, 0.6317, -0.3139], rot: [58.2, 0, 0], neck: [-16, 0, 0], arms: { dir: [0.15, -1, -0.0297] } }, { hips: [0, 0.8418, -0.2712], rot: [54.5, 0, 0], neck: [-15, 0, 0], arms: { dir: [0.15, -1, -0.0455] } }, { hips: [0, 0.8944, -0.1665], rot: [32.9, 0, 0], neck: [-7, 0, 0], arms: { dir: [0.15, -1, 0.0119] } }, { hips: [0, 0.9635, -0.056], arms: { dir: [0.15, -1, 0.2623] } }],
    wrong: { text: 'Rounded back, bar drifts away from the legs', guide: ['spine'], keys: [{ hips: [0, 0.749, -0.270], rot: [42, 0, 0], spine: [44, 0, 0], neck: [-10, 0, 0], arms: { dir: [0.15, -1, -0.009] } }, { hips: [0, 0.864, -0.220], rot: [27, 0, 0], spine: [44, 0, 0], neck: [-10, 0, 0], arms: { dir: [0.15, -1, 0.011] } }, { hips: [0, 0.957, -0.030], rot: [3, 0, 0], spine: [18, 0, 0], neck: [-4, 0, 0], arms: { dir: [0.15, -1, 0.163] } }] },
  },
  'romanian-deadlift': {
    view: [120, 7], barFit: 0.75, tempo: [2.0, 0.3, 1.4, 0.4], guide: ['hipL'], gear: [{ type: 'barbell', plates: 'medium' }],
    base: { legs: { foot: [0.11, 0, 0], yaw: 8 }, bar: { follow: 'hands' }, arms: { dir: [0.13, -1, 0.0], bend: 3, fore: [0, 0, 1], thumb: [-1, 0, 0], curl: 0.82 } },
    keys: [{ hips: [0, 0.957, -0.052], rot: [0.7, 0, 0], arms: { dir: [0.13, -1, 0.2657] } }, { hips: [0, 0.9443, -0.1109], rot: [37.2, 0, 0], neck: [-8, 0, 0], arms: { dir: [0.13, -1, -0.1394] } }, { hips: [0, 0.9278, -0.1773], rot: [70.5, 0, 0], neck: [-16, 0, 0], arms: { dir: [0.13, -1, -0.3402] } }],
    wrong: { text: 'Knees bend too much: it turns into a squat', guide: ['kneeL'], keys: [{ hips: [0, 0.957, -0.052], rot: [0.7, 0, 0], arms: { dir: [0.13, -1, 0.2657] } }, { hips: [0, 0.8334, -0.1403], rot: [21.8, 0, 0], neck: [-8, 0, 0], arms: { dir: [0.13, -1, 0.2082] } }, { hips: [0, 0.7694, -0.2376], rot: [40.5, 0, 0], neck: [-14, 0, 0], arms: { dir: [0.13, -1, 0.1849] } }] },
  },
  'sumo-deadlift': {
    view: [18, 8], barFit: 0.78, fit: [[0.79, 0, 0.29], [0.79, 0, -0.15]], tempo: [1.5, 0.35, 1.8, 0.35], guide: ['kneeL', 'kneeR'], gear: [{ type: 'barbell', plates: 'heavy' }],
    base: { legs: { foot: [0.40, 0, 0], yaw: 45, knee: [0.75, 0.35, 1] }, bar: { follow: 'hands' }, arms: { dir: [-0.02, -1, 0.0], bend: 3, fore: [0, 0, 1], thumb: [-1, 0, 0], curl: 0.82 } },
    keys: [{ hips: [0, 0.5521, -0.2622], rot: [47.2, 0, 0], neck: [-18, 0, 0], arms: { dir: [-0.02, -1, -0.0481] } }, { hips: [0, 0.6916, -0.2497], rot: [48.1, 0, 0], neck: [-16, 0, 0], arms: { dir: [-0.02, -1, -0.065] } }, { hips: [0, 0.8055, -0.2207], rot: [43.9, 0, 0], neck: [-12, 0, 0], arms: { dir: [-0.02, -1, -0.037] } }, { hips: [0, 0.8533, -0.1585], rot: [26.3, 0, 0], neck: [-6, 0, 0], arms: { dir: [-0.02, -1, 0.0645] } }, { hips: [0, 0.9155, -0.062], arms: { dir: [-0.02, -1, 0.2704] } }],
    wrong: { text: 'Knees cave in instead of pushing out over the toes', guide: ['kneeL', 'kneeR'], keys: [{ hips: [0, 0.5521, -0.2622], rot: [47.2, 0, 0], neck: [-18, 0, 0], arms: { dir: [-0.02, -1, -0.0481] } }, { hips: [0, 0.7246, -0.3104], rot: [59.3, 0, 0], neck: [-16, 0, 0], arms: { dir: [-0.0489, -1, -0.056] }, legs: { knee: [0.109, 0.2, 1] } }, { hips: [0, 0.7923, -0.2774], rot: [47.4, 0, 0], neck: [-14, 0, 0], arms: { dir: [-0.051, -1, 0.0272] }, legs: { knee: [-0.311, 0.2, 1] } }, { hips: [0, 0.8268, -0.1854], rot: [26.6, 0, 0], neck: [-8, 0, 0], arms: { dir: [-0.0101, -1, 0.1228] }, legs: { knee: [0, 0.2, 1] } }, { hips: [0, 0.9155, -0.062], arms: { dir: [-0.02, -1, 0.2704] } }] },
  },
  'trap-bar-deadlift': {
    view: [42, 11], barFit: 0.7, fit: [[0.63, 0, 0.285], [0.63, 0, -0.165]], tempo: [1.3, 0.3, 1.7, 0.35], guide: ['kneeL'], gear: [{ type: 'barbell-legs-trapbar' }],
    base: { legs: { foot: [0.12, 0, 0], yaw: 8 }, bar: { follow: 'hands' }, arms: { dir: [0.215, -1, 0.0], bend: 3, fore: [0, 0, 1], thumb: [0, 0, 1], curl: 0.8 } },
    keys: [{ hips: [0, 0.6286, -0.262], rot: [46, 0, 0], neck: [-14, 0, 0], arms: { dir: [0.215, -1, -0.0997] } }, { hips: [0, 0.7927, -0.158], rot: [27, 0, 0], neck: [-8, 0, 0], arms: { dir: [0.215, -1, -0.0585] } }, { hips: [0, 0.9635, -0.012], arms: { dir: [0.215, -1, 0.0627] } }],
    wrong: { text: 'Rounding the back to reach the handles', guide: ['spine'], keys: [{ hips: [0, 0.800, -0.290], rot: [34, 0, 0], spine: [48, 0, 0], neck: [-6, 0, 0], arms: { dir: [0.215, -1, -0.105] } }, { hips: [0, 0.957, -0.030], rot: [3, 0, 0], spine: [16, 0, 0], arms: { dir: [0.215, -1, -0.049] } }] },
  },
  'good-morning': {
    view: [128, 8], barFit: 0.7, tempo: [2.0, 0.25, 1.5, 0.4], guide: ['hipL'], gear: [{ type: 'barbell', plates: 'light' }],
    base: { bar: { in: 'back', p: [0, 0.045, 0.013] }, shrug: [-4, -14], legs: { foot: [0.17, 0, 0], yaw: 12 },
      // the bar crosses the palms a little diagonally, which keeps the wrists in line with the forearms
      arms: { in: 'back', grip: [0.43, 0.045, 0.013], thumb: [-0.91, 0.41, 0], wrist: -15, elbow: [0.8, -1, -0.3], curl: 0.85 } },
    keys: [{ hips: [0, 0.956, 0.024], rot: [5, 0, 0] }, { hips: [0, 0.938, -0.138], rot: [38, 0, 0], neck: [-7, 0, 0] }, { hips: [0, 0.905, -0.254], rot: [74, 0, 0], neck: [-14, 0, 0] }],
    wrong: { text: 'Back rounds as the chest drops', guide: ['spine'], keys: [{ hips: [0, 0.956, 0.024], rot: [5, 0, 0] }, { hips: [0, 0.91, -0.19], rot: [44, 0, 0], spine: [50, 0, 0], neck: [-10, 0, 0] }] },
  },
  'barbell-hip-thrust': {
    view: [39, 12], barFit: 0.75, fit: [[0.80, 0.66, -0.33]], tempo: [1.0, 1.0, 1.7, 0.3], guide: ['hipL'], gear: [{ type: 'barbell-legs-bench', height: 0.42, z: -0.485 }, { type: 'barbell', plates: 'medium' }, { type: 'barbell-legs-barpad' }],
    base: { legs: { foot: [0.15, 0, 0.391], yaw: 12 }, bar: { in: 'hips', p: [0, 0.03, 0.17] }, arms: { bar: 0.36, elbow: [1, -0.4, 0], curl: 0.82 }, look: [0, 0.25, 1] },
    // the back turns about the edge of the bench, so the middle position lies on an arc
    keys: [{ hips: [0, 0.22, -0.105], rot: [-38, 0, 0], bar: { p: [0, 0.14, 0.175] } }, { hips: [0, 0.362, -0.048], rot: [-65, 0, 0], spine: [1.5, 0, 0], look: [0, 0.55, 1], bar: { p: [0, 0.085, 0.176] } }, { hips: [0, 0.525, -0.05], rot: [-93, 0, 0], spine: [3, 0, 0], look: [0, 0.95, 1] }],
    wrong: { text: 'Arching the lower back instead of using the glutes', guide: ['spine'], keys: [{ hips: [0, 0.22, -0.105], rot: [-38, 0, 0], bar: { p: [0, 0.14, 0.175] } }, { hips: [0, 0.545, -0.055], rot: [-72, 0, 0], spine: [-38, 0, 0], look: [0, 1, -0.1] }] },
  },
  'barbell-shrug': {
    view: [146, 6], barFit: 0.72, tempo: [0.9, 1.0, 1.6, 0.35], guide: ['elbowL'], gear: [{ type: 'barbell', plates: 'heavy' }],
    base: { hips: [0, 0.963, -0.05], legs: { foot: [0.11, 0, 0], yaw: 8 }, bar: { follow: 'hands' }, arms: { dir: [0.12, -1, 0.28], bend: 3, fore: [0, 0, 1], thumb: [-1, 0, 0], curl: 0.82 } },
    keys: [{ shrug: [-13, -2] }, { shrug: [17, 0] }],
    wrong: { text: 'Elbows bend and the legs bounce the weight up', guide: ['elbowL', 'kneeL'], keys: [{ hips: [0, 0.90, -0.05], rot: [8, 0, 0], shrug: [-5, 6] }, { shrug: [14, 4], arms: { dir: [0.42, -1, -0.15], bend: 48 } }] },
  },
};
