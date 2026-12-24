import { MAT, group, tube, beam, pad, register } from '../gear.js';
import { add, sub, mul, norm, qmul, qfrom, axis } from '../math.js';
/* Custom parts:
   core-crunch-decline  abdominal decline bench: sloping pad, a roll under the knees and one over the insteps
   core-crunch-cradle   bends fingers and thumbs so that both hands lie on the back of the head
   core-crunch-clasp    interlaces the fingers of both hands
   core-crunch-grip     closes fingers and thumbs round the pull-up bar
   core-crunch-effort   lets the muscle glow follow the pose's `effort`: for looped repetitions and for moves that work equally hard at both ends */
// fingers from index to little finger: [towards the thumb, bend at the base, middle and end joint] in degrees; thumb segments: [along the fingers, to the thumb side, out of the palm]
const shapeHand = (rig, s, fingers, thumb) => {
  const a = rig.side[s], R = rig.R['hand' + s], hinge = mul(a.t, -a.sg); let last;
  fingers.forEach(([side, ...bend], i) => { const aim = qmul(R, axis(a.p, side * a.sg)); let sum = 0; last = 'hand' + s; bend.forEach((deg, j) => { const b = `f${i + 2}${j + 1}${s}`; sum += deg; rig.child(b, last, qmul(aim, axis(hinge, sum))); last = b; }); });
  last = 'hand' + s; thumb.forEach(([h, t, p], j) => { const b = `f1${j + 1}${s}`, rest = norm(sub(rig.J[`f1${j + 2}${s}`], rig.J[b])); rig.child(b, last, qmul(R, qfrom(rest, norm(add(add(mul(a.h, h), mul(a.t, t)), mul(a.p, p)))))); last = b; });
};
const LACE = [[2, 30, 34, 20], [0, 34, 37, 20], [-1, 36, 37, 20], [-2, 36, 34, 20]], THUMBS = { L: [[0.53, 0.66, 0.53], [0.82, 0.24, 0.52], [0.91, -0.10, 0.41]], R: [[0.60, 0.75, 0.30], [0.92, 0.27, 0.29], [0.97, -0.11, 0.22]] };
const GRIP = [[[-6, 51, 44, 21], [0, 52, 54, 20], [4, 50, 43, 21], [6, 33, 32, 14]], [[0.19, 0.52, 0.79], [0.66, 0.28, 0.67], [0.94, -0.11, 0.18]]];
const CRADLE = [[[-10, 13, -7, -4], [2, -9, 18, 11], [8, -9, 9, 5], [12, -9, -9, -5]], [[0.62, 0.70, 0.35], [0.72, 0.62, 0.30], [0.85, 0.45, 0.28]]];
register({
  'core-crunch-decline': (g) => {
    const a = g.angle * Math.PI / 180, y0 = g.height, [s0, s1] = g.span, [ky, kz] = g.knee, [fy, fz] = g.foot; const P = (s, h) => [0, y0 + Math.sin(a) * s + Math.cos(a) * h, Math.cos(a) * s - Math.sin(a) * h];
    const roll = (y, z, r) => [tube([-0.24, y, z], [0.24, y, z], r, MAT.pad), tube([-0.255, y, z], [0.255, y, z], 0.016, MAT.chrome)], foot = (z) => beam([-0.27, 0.025, z], [0.27, 0.025, z], 0.05); const zf = 0.40, zb = -0.74, neck = P(s1 + 0.05, -0.093);
    return { obj: group(pad(P((s0 + s1) / 2, -0.035), [0.29, 0.07, s1 - s0], [-g.angle, 0, 0]), beam(P(s0 + 0.12, -0.093), neck, 0.045), beam(neck, [0, ky, kz], 0.045), beam(neck, [0, fy, fz], 0.04), roll(ky, kz, g.r), roll(fy, fz, 0.045), beam([0, 0.03, zf], P(0.09, -0.1), 0.05), beam([0, 0.03, zb], P(-0.72, -0.1), 0.05), foot(zf), foot(zb), beam([0, 0.03, zb], [0, 0.03, zf], 0.05)) };
  },
  'core-crunch-cradle': () => ({ obj: group(), update: ({ rig }) => { for (const s of ['L', 'R']) shapeHand(rig, s, ...CRADLE); rig.pack(); } }),
  'core-crunch-clasp': () => ({ obj: group(), update: ({ rig }) => { for (const s of ['L', 'R']) shapeHand(rig, s, LACE, THUMBS[s]); rig.pack(); } }),
  'core-crunch-grip': () => ({ obj: group(), update: ({ rig }) => { for (const s of ['L', 'R']) shapeHand(rig, s, ...GRIP); rig.pack(); } }),
  'core-crunch-effort': () => ({ obj: group(), update: (st) => { if (st.pose.effort != null) st.u = st.pose.effort; } }),
});

// hands behind the head, fitted to the skull together with the finger bends of core-crunch-cradle: palms and fingers touch it, the finger tips almost meet
const HEAD = { in: 'head', flat: [0.086, -0.013, -0.008], fingers: [-0.504, 0.340, -0.794], palm: [-0.862, -0.138, 0.488], elbow: [1, 0, 0.35], hand: 'relax', curl: 0 };
const S = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pick = (list, p) => { const x = p * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x)); return list[i] + (list[i + 1] - list[i]) * (x - i); };
// one repetition as a closed loop of 16 poses evenly spaced in time: pose(0) = start, pose(1) = end of the lift
const rep = ([up, hold, down, rest], pose) => { const T = up + hold + down + rest; return { cycle: 'loop', seconds: T, keys: [...Array(16).keys()].map((i) => { const t = (i / 16) * T; const p = t < up ? S(0, up, t) : t <= up + hold ? 1 : 1 - S(0, down, t - up - hold); return { ...pose(p), effort: p }; }) }; };

// the chest tips up evenly while the back leaves the floor from the top down; the pelvis rolls up last
const SITUP = (p) => { const flex = 2 + 24 * p + 44 * Math.sin(Math.PI * p); return { hips: [0, pick([0.098, 0.100, 0.101, 0.103, 0.103, 0.103, 0.102, 0.098, 0.096, 0.095, 0.100], p), 0.03 * S(0.4, 1, p)], rot: [-88 + 90 * p - flex, 0, 0], spine: [flex, 0, 0], neck: [-22 + 23 * S(0, 0.4, p) - 3 * S(0.5, 1, p), 0, 0] }; };
const RIGID = (p) => ({ hips: [0, pick([0.098, 0.097, 0.094, 0.094, 0.093, 0.093, 0.094, 0.094, 0.097, 0.100, 0.106], p), 0.03 * p], rot: [-90 + 76 * p, 0, 0], spine: [2 - 9 * S(0, 0.4, p), 0, 0], neck: [-22 + 18 * S(0, 0.5, p), 0, 0] });

// hanging raises: `a` = angle of the thighs from straight down. The hips follow the path that keeps the arms straight and the body balanced under the bar
const LEG = (a, bend, ankle, x) => { const r = a * Math.PI / 180; return { dir: [x, -Math.cos(r), Math.sin(r)], bend, knee: [0, Math.sin(r), Math.cos(r)], ankle }; };
const CURL = (p, tuck, curl) => ({ rot: [3 - 13 * S(0, 0.35, p) - tuck * S(0.3, 1.02, p), 0, 0], spine: [10 * S(0, 0.35, p) + curl * S(0.3, 1.02, p), 0, 0], neck: [6 * p, 0, 0] });
const KNEES = (p) => ({ ...CURL(p, 44, 38), hips: [0, pick([1.176, 1.175, 1.178, 1.184, 1.190, 1.201, 1.216, 1.235, 1.254, 1.267, 1.271], p), pick([-0.014, -0.038, -0.055, -0.071, -0.084, -0.089, -0.084, -0.073, -0.056, -0.037, -0.017], p)], legs: LEG(1 + 141 * p, 5 + 110 * p, 25, -0.06) });
const LEGS = (p) => ({ ...CURL(p, 44, 36), hips: [0, pick([1.176, 1.175, 1.178, 1.185, 1.192, 1.205, 1.223, 1.244, 1.265, 1.280, 1.284], p), pick([-0.009, -0.036, -0.057, -0.076, -0.095, -0.103, -0.102, -0.094, -0.081, -0.064, -0.045], p)], legs: LEG(-1 + 127 * p, 5, 30, -0.06) });
// pull-up station with the posts behind the body, so the side view stays open; the bar lies 5 mm in front of the grip point, where the palm touches it
const STATION = { type: 'shape', items: [['tube', [-0.66, 2.3, 0.005], [0.66, 2.3, 0.005], 0.0148, 'chrome'], ['beam', [-0.62, 2.3, -0.8], [0.62, 2.3, -0.8], 0.06], ['beam', [-0.62, 0.03, -1.1], [0.62, 0.03, -1.1], 0.06], ...[-0.62, 0.62].flatMap((x) => [['beam', [x, 0, -0.8], [x, 2.36, -0.8], 0.07], ['beam', [x, 2.3, -0.8], [x, 2.3, 0.035], 0.055], ['beam', [x, 1.92, -0.8], [x, 2.29, -0.4], 0.04], ['beam', [x, 0.03, -1.13], [x, 0.03, 0.1], 0.06]])] };
const HANG = { bar: { p: [0, 2.3, 0] }, arms: { bar: 0.25, elbow: [0.8, 0, 0.25], curl: 0.76 }, shrug: [-8, -4] };

// mistake: two swings of the whole body, 8 poses each (w = -1 behind the bar, +1 in front of it, the knees follow a little late)
const SWING = [...Array(16).keys()].map((i) => { const j = i % 8, ph = (j / 8) * 2 * Math.PI, w = -Math.cos(ph), k = 0.5 - 0.5 * Math.cos(ph - 0.35); return { hips: [0, [1.165, 1.146, 1.137, 1.158, 1.176, 1.155, 1.142, 1.159][j], [-0.263, -0.160, 0.027, 0.204, 0.287, 0.182, -0.048, -0.222][j]], shrug: [4, 0], rot: [-3 - 17 * w, 0, 0], spine: [-8 + 6 * k, 0, 0], neck: [4, 0, 0], legs: LEG(-26 + 122 * k, 20 + 78 * k, 25, -0.05), effort: k }; });
// mistake: bent knees, thighs stop below parallel, pelvis stays flat
const LAZY = (p) => ({ hips: [0, 1.122 + 0.02 * p * p, 0.004 - 0.106 * p * (1.35 - 0.35 * p)], shrug: [8, 2], rot: [2 - 6 * p, 0, 0], spine: [-6, 0, 0], neck: [4 + 6 * p, 0, 0], legs: LEG(-1 + 80 * p, 8 + 50 * p, 20, -0.06) });

// clasped hands in front of the chest: the fitted pair (see core-crunch-clasp) is moved to a point and turned as one block, so that both wrists stay straight
const TURN = ([x, y, z], yaw, pitch, roll) => { const [a, b, c] = [yaw, -pitch, roll].map((d) => d * Math.PI / 180); [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)]; [y, z] = [y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b)]; return [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)]; };
const CLASP = (at, ...turn) => { const hand = (g) => ({ in: 'chest', flat: TURN([g * 0.0404, g * 0.0087, 0], ...turn).map((v, i) => v + at[i]), fingers: TURN([g * -0.447, 0, 0.895], ...turn), palm: TURN([g * -0.885, 0.144, -0.442], ...turn), elbow: [g * 0.5, -1, 0], hand: 'relax', curl: 2.8 }); return { armL: hand(1), armR: hand(-1) }; };

export const MOVES = {
  crunch: {
    view: [82, 14], tempo: [1.1, 0.5, 1.7, 0.3], guide: ['spine'], gear: [{ type: 'mat', p: [0, 0, -0.12] }, { type: 'core-crunch-cradle' }],
    base: { legs: { foot: [0.12, 0.016, 0.48], yaw: 6 }, arms: HEAD },
    keys: [{ hips: [0, 0.099, 0], rot: [-90, 0, 0], spine: [2, 0, 0], neck: [-22, 0, 0] }, { hips: [0, 0.106, 0], rot: [-111, 0, 0], spine: [59, 0, 0], neck: [2, 0, 0], arms: { elbow: [1, 0, 0.5] } }],
    wrong: { text: 'Pulling the head forward with the hands', keys: [{ hips: [0, 0.099, 0], rot: [-90, 0, 0], spine: [2, 0, 0], neck: [-22, 0, 0] }, { hips: [0, 0.101, 0], rot: [-99, 0, 0], spine: [29, 0, 0], neck: [29, 0, 0], arms: { elbow: [0.5, 0, 1] } }] },
  },
  'sit-up': {
    view: [78, 13], ...rep([1.8, 0.3, 2.4, 0.3], SITUP), guide: ['spine'], gear: [{ type: 'mat', p: [0, 0, -0.12] }, { type: 'core-crunch-cradle' }, { type: 'core-crunch-effort' }],
    base: { legs: { foot: [0.12, 0.016, 0.50], yaw: 6 }, arms: HEAD },
    wrong: { text: 'Flat, rigid back: the hips do the lifting', keys: rep([1.8, 0.3, 2.4, 0.3], RIGID).keys },
  },
  'reverse-crunch': {
    view: [88, 14], tempo: [1.4, 0.4, 2.0, 0.3], guide: ['spine'], gear: [{ type: 'mat', p: [0, 0, -0.12], w: 0.74 }],
    base: { neck: [-26, 0, 0], arms: { flat: [0.30, 0.021, 0.105], fingers: [0.05, 0, 1], palm: [0, -1, 0], elbow: [1, 0.3, 0] }, legs: { bend: 90, ankle: 15 } },
    keys: [{ hips: [0, 0.102, 0], rot: [-90, 0, 0], spine: [2, 0, 0], legs: { dir: [-0.02, 1, 0], knee: [0, 0, -1] } }, { hips: [0, 0.200, -0.028], rot: [-123, 0, 0], spine: [35, 0, 0], legs: { dir: [-0.01, 0.793, -0.609], knee: [0, -0.609, -0.793] } }, { hips: [0, 0.279, -0.090], rot: [-156, 0, 0], spine: [68, 0, 0], legs: { dir: [0, 0.26, -0.966], knee: [0, -0.966, -0.26] } }],
    wrong: { text: 'Knees swing in, the hips never leave the mat', keys: [{ hips: [0, 0.102, 0], rot: [-90, 0, 0], spine: [2, 0, 0], legs: { dir: [-0.02, 0.8, 0.6], knee: [0, 0.6, -0.8] } }, { hips: [0, 0.102, 0], rot: [-90, 0, 0], spine: [2, 0, 0], legs: { dir: [0, 0.75, -0.66], knee: [0, -0.66, -0.75], bend: 125 } }] },
  },
  'decline-crunch': {
    view: [78, 12], tempo: [1.1, 0.5, 1.7, 0.3], guide: ['spine'], gear: [{ type: 'core-crunch-decline', angle: 18, height: 0.5, span: [-0.95, 0.16], knee: [0.745, 0.258], r: 0.055, foot: [0.746, 0.657] }, { type: 'core-crunch-cradle' }], fit: [[0.27, 0, 0.42], [0.27, 0, -0.76]],
    base: { legs: { foot: [0.147, 0.638, 0.629], at: 'ankle', pitch: -58, yaw: 12, roll: 10, knee: [0.02, 1, 0] }, arms: HEAD },
    keys: [{ hips: [0, 0.579, -0.026], rot: [-108, 0, 0], spine: [2, 0, 0], neck: [-22, 0, 0] }, { hips: [0, 0.586, -0.028], rot: [-129, 0, 0], spine: [59, 0, 0], neck: [2, 0, 0], arms: { elbow: [1, 0, 0.5] } }],
    wrong: { text: 'Sitting all the way up: the hip flexors take over', keys: [{ hips: [0, 0.579, -0.026], rot: [-108, 0, 0], spine: [2, 0, 0], neck: [-22, 0, 0] }, { hips: [0, 0.582, -0.027], rot: [-109, 0, 0], spine: [58, 0, 0], neck: [1, 0, 0] }, { hips: [0, 0.587, -0.028], rot: [-30, 0, 0], spine: [34, 0, 0], neck: [1, 0, 0] }] },
  },
  'russian-twist': {
    view: [26, 13], path: [[1, 0.9, 0.3], [2, 1.7, 0.3], [0, 0.9, 0]], guide: ['spine'], gear: [{ type: 'mat' }, { type: 'core-crunch-clasp' }, { type: 'core-crunch-effort' }],
    base: { effort: 1, hips: [0, 0.094, -0.1], rot: [-42, 0, 0], neck: [15, 0, 0], legs: { foot: [0.11, 0.010, 0.46], at: 'heel', pitch: -18, yaw: 6 } },
    keys: [{ spine: [1, 0, 0], ...CLASP([0, -0.11, 0.43], 0, 6, 0) }, { spine: [1, 0, 46], ...CLASP([0.13, -0.13, 0.42], 11, 1, -8) }, { spine: [1, 0, -46], ...CLASP([-0.13, -0.13, 0.42], -11, 1, 4) }],
    wrong: { text: 'Rounded back, only the arms swing', base: { rot: [-62, 0, 0], neck: [-2, 0, 0] }, keys: [{ spine: [44, 0, 0], ...CLASP([0, 0.05, 0.41], 0, 36, 0) }, { spine: [44, 0, 8], ...CLASP([0.28, 0.05, 0.32], 34, 30, -21) }, { spine: [44, 0, -8], ...CLASP([-0.28, 0.05, 0.32], -34, 30, 16) }] },
  },
  'bicycle-crunch': {
    view: [76, 14], tempo: [1.3, 0.3, 1.3, 0.3], guide: ['spine'], gear: [{ type: 'mat', p: [0, 0, -0.05] }, { type: 'core-crunch-cradle' }, { type: 'core-crunch-effort' }],
    base: { effort: 1, hips: [0, 0.109, 0], rot: [-109, 0, 0], neck: [2, 0, 0], arms: HEAD },
    keys: [{ spine: [58, -9, -43], armL: { elbow: [1, 0, 0.8] }, legL: { dir: [0.03, 0.26, 1], bend: 6, knee: [0, 1, 0], ankle: 25 }, legR: { dir: [0.06, 0.85, -0.53], bend: 112, knee: [0, 0, -1], ankle: 15 } }, { spine: [58, 9, 43], armR: { elbow: [-1, 0, 0.8] }, legR: { dir: [-0.03, 0.26, 1], bend: 6, knee: [0, 1, 0], ankle: 25 }, legL: { dir: [-0.06, 0.85, -0.53], bend: 112, knee: [0, 0, -1], ankle: 15 } }],
    wrong: { text: 'Pulling on the neck, only the elbows move', base: { hips: [0, 0.103, 0], rot: [-97, 0, 0], neck: [28, 0, 0] }, keys: [{ spine: [18, 0, -8], armL: { elbow: [0.3, 0, 1] }, legL: { dir: [0.03, 0.26, 1], bend: 6, knee: [0, 1, 0], ankle: 25 }, legR: { dir: [0.06, 0.9, -0.4], bend: 110, knee: [0, 0, -1], ankle: 15 } }, { spine: [18, 0, 8], armR: { elbow: [-0.3, 0, 1] }, legR: { dir: [-0.03, 0.26, 1], bend: 6, knee: [0, 1, 0], ankle: 25 }, legL: { dir: [-0.06, 0.9, -0.4], bend: 110, knee: [0, 0, -1], ankle: 15 } }] },
  },
  'hanging-knee-raise': {
    view: [66, 5], barFit: 0.45, ...rep([1.4, 0.4, 2.2, 0.5], KNEES), guide: ['hipL'], gear: [STATION, { type: 'core-crunch-grip' }, { type: 'core-crunch-effort' }],
    base: HANG, wrong: { text: 'Swinging the body to throw the knees up', guide: ['shoulderL'], keys: SWING },
  },
  'hanging-leg-raise': {
    view: [66, 5], barFit: 0.45, ...rep([1.5, 0.4, 2.5, 0.5], LEGS), guide: ['hipL'], gear: [STATION, { type: 'core-crunch-grip' }, { type: 'core-crunch-effort' }],
    base: HANG, wrong: { text: 'Knees bend and the pelvis never curls', guide: ['spine', 'kneeL'], keys: rep([1.5, 0.4, 2.5, 0.5], LAZY).keys },
  },
};
