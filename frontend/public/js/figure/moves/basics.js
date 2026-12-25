/* The basic lifts: a good place to see how a movement is written (tools/figure/MOVES.md). */
export const MOVES = {
  'back-squat': {
    view: [48, 8], tempo: [1.9, 0.2, 1.3, 0.5], guide: ['kneeL'], gear: [{ type: 'barbell', plates: 'heavy' }],
    base: { bar: { in: 'back', p: [0, 0.085, 0.031] }, arms: { bar: 0.37, elbow: [0.35, -1, 0], curl: 0.82 }, legs: { foot: [0.18, 0, 0], yaw: 18, knee: [0.42, 0, 1] } },
    keys: [{ hips: [0, 0.957, 0.02], rot: [3, 0, 0] }, { hips: [0, 0.50, -0.17], rot: [40, 0, 0], spine: [-6, 0, 0], neck: [-20, 0, 0] }],
    wrong: { text: 'Knees cave in and the back rounds', guide: ['kneeL', 'spine'], keys: [{ hips: [0, 0.957, 0.02], rot: [3, 0, 0] }, { hips: [0, 0.58, -0.22], rot: [48, 0, 0], spine: [34, 0, 0], neck: [-26, 0, 0], legs: { knee: [-0.75, 0, 1] } }] },
  },
  'bench-press': {
    view: [55, 14], barFit: 0.78, tempo: [1.8, 0.2, 1.1, 0.4], guide: ['elbowL'], gear: [{ type: 'bench', back: 0 }, { type: 'barbell', plates: 'heavy' }, { type: 'uprights', z: -0.86, height: 1.15, hook: 1.02, x: 0.52 }],
    base: { hips: [0, 0.506, -0.06], rot: [-78.4, 0, 0], spine: [-18, 0, 0], neck: [-2, 0, 0], shrug: [-6, -14], legs: { foot: [0.27, 0, 0.32], yaw: 14, knee: [0.4, 1, 0.3] }, arms: { bar: 0.38, elbow: [0.75, -1, 0.55], curl: 0.82 } },
    keys: [{ bar: { p: [0, 1.129, -0.51] } }, { bar: { p: [0, 0.70, -0.39] } }],
    wrong: { text: 'Elbows flared straight out, bar over the neck', keys: [{ bar: { p: [0, 1.125, -0.54] } }, { bar: { p: [0, 0.70, -0.55] }, arms: { elbow: [1, -0.7, -0.25] } }] },
  },
  'overhead-press': {
    view: [42, 5], barFit: 0.78, tempo: [1.1, 0.25, 1.7, 0.35], guide: ['elbowL'], gear: [{ type: 'barbell', plates: 'medium' }],
    base: { hips: [0, 0.957, 0], legs: { foot: [0.14, 0, 0], yaw: 10 }, arms: { bar: 0.27, elbow: [0.3, -1, 0.4], curl: 0.82 } },
    keys: [{ bar: { p: [0, 1.475, 0.17] }, spine: [-6, 0, 0], neck: [-8, 0, 0] }, { bar: { p: [0, 1.74, 0.155] }, spine: [-5, 0, 0], neck: [-11, 0, 0] }, { bar: { p: [0, 2.108, 0.01] } }],
    wrong: { text: 'Leaning back and arching the lower back', guide: ['spine'], keys: [{ bar: { p: [0, 1.46, 0.17] }, spine: [-8, 0, 0] }, { bar: { p: [0, 2.0, -0.02] }, hips: [0, 0.95, 0.09], rot: [-4, 0, 0], spine: [-34, 0, 0], neck: [10, 0, 0] }] },
  },
  'pull-up': {
    view: [148, 4], barFit: 0.7, tempo: [1.1, 0.3, 1.9, 0.4], guide: ['elbowR'], gear: [{ type: 'pullupbar', height: 2.3 }],
    base: { bar: { p: [0, 2.3, 0] }, arms: { bar: 0.36, elbow: [0.8, -1, -0.1], curl: 0.82 }, legs: { dir: [0.03, -1, 0.05], bend: 75, ankle: 35 } },
    keys: [{ hips: [0, 1.172, -0.02] }, { hips: [0, 1.70, -0.11], rot: [-6, 0, 0], spine: [-16, 0, 0], neck: [-6, 0, 0], shrug: [-14, -12] }],
    wrong: { text: 'Half reps with shrugged shoulders', keys: [{ hips: [0, 1.34, -0.02] }, { hips: [0, 1.56, -0.04], spine: [14, 0, 0], neck: [-24, 0, 0], shrug: [16, 14] }] },
  },
  'lying-leg-raise': {
    view: [66, 14], tempo: [1.2, 0.2, 1.8, 0.25], guide: ['hipL'], gear: [{ type: 'mat' }],
    base: { hips: [0, 0.100, 0], rot: [-84, 0, 0], spine: [-8, 0, 0], neck: [-15, 0, 0], arms: { flat: [0.30, 0.02, 0], fingers: [0.1, 0, 1], palm: [0, -1, 0], elbow: [1, 0.2, 0] } },
    keys: [{ legs: { dir: [0.04, 0.03, 1], bend: 6, knee: [0, 1, 0], ankle: 25 } }, { legs: { dir: [0.04, 1, 0.12], bend: 8, knee: [0, 0, -1], ankle: 25 } }],
    wrong: { text: 'Lower back arches off the floor', guide: ['spine'], keys: [{ hips: [0, 0.125, 0], rot: [-68, 0, 0], spine: [-34, 0, 0], neck: [16, 0, 0], legs: { dir: [0.04, 0.02, 1], bend: 6, knee: [0, 1, 0], ankle: 25 } }, { hips: [0, 0.112, 0], legs: { dir: [0.04, 0.8, 0.6], bend: 8, knee: [0, 0.6, -0.8], ankle: 25 } }] },
  },
};
