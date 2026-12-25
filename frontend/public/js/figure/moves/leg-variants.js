/* Free-weight, Smith machine and bodyweight leg moves added later, plus the mountain climber. */
import { T, MAT, group, tube, beam, at, register } from '../gear.js';

register({
  // Smith machine: the bar slides on two vertical rails at z = 0. `posts` = depth of the uprights behind (-) or in front of (+) the rails, so that they never stand between the camera and the lifter; `stop` = height of the safety stops; `open` = no cross beam on the floor, where a bench stands
  'leg-variants-smith': (g) => {
    const x = g.x || 0.585, H = g.height || 2.1, b = g.posts || -0.25, f = b < 0 ? 1 : -1; const o = group(), up = group(), ride = group();
    for (const s of [-1, 1]) {
      const X = s * x;
      o.add(beam([X, 0.03, b < 0 ? b - 0.32 : -0.42], [X, 0.03, b < 0 ? 0.34 : b + 0.24], 0.06), beam([X, 0.03, 0], [X, 0.12, 0], 0.07));
      up.add(beam([X, 0, b], [X, H, b], 0.07), beam([X, H - 0.03, b], [X, H - 0.03, 0.03 * f], 0.055), tube([X, 0.1, 0], [X, H - 0.05, 0], 0.0155, MAT.chrome));
      if (g.stop) up.add(tube([X, g.stop - 0.035, 0], [X, g.stop + 0.025, 0], 0.034, MAT.frame), tube([X, g.stop + 0.025, 0], [X, g.stop + 0.05, 0], 0.029, MAT.rubber), beam([X, g.stop, 0], [X, g.stop, b], 0.028));
      ride.add(tube([X, -0.055, 0], [X, 0.055, 0], 0.031, MAT.light), beam([X - s * 0.05, 0, 0], [X - s * 0.05, 0, -0.075 * f], 0.02, MAT.light), beam([X - s * 0.05, -0.008, -0.075 * f], [X - s * 0.05, 0.04, -0.095 * f], 0.02, MAT.light));
    }
    // hook pegs up both posts, drawn in one call
    const rows = Math.floor((H - 0.54) / 0.14) + 1, pegs = new T.InstancedMesh(new T.CylinderGeometry(0.01, 0.01, 0.06, 10).rotateX(Math.PI / 2), MAT.chrome, rows * 2);
    for (let i = 0; i < rows * 2; i++) pegs.setMatrixAt(i, new T.Matrix4().makeTranslation(i % 2 ? x : -x, 0.42 + (i >> 1) * 0.14, b + 0.06 * f)); pegs.receiveShadow = true;
    up.add(pegs, beam([-x, H - 0.03, b], [x, H - 0.03, b], 0.055)); if (b > 0) up.traverse((m) => { m.castShadow = m.receiveShadow = false; }); // posts in front of the lifter would draw stripes across him
    if (!g.open) o.add(beam([-x, 0.03, b - 0.29 * f], [x, 0.03, b - 0.29 * f], 0.055));
    o.add(up, ride); return { obj: o, update: (st) => { if (st.bar) at(ride, [0, st.bar.p[1], 0]); } };
  },
  // brightens the muscles where the work is hardest in loops, which have no first and last key: from hip height `top` (rest) down to `bottom`, or by how far either knee is drawn in, up to `drive` degrees at the hip
  'leg-variants-effort': (g) => ({ obj: group(), update: (st) => { const j = st.rig.info.joints, y = (st.side.L.hipW[1] + st.side.R.hipW[1]) / 2; st.u = Math.min(1, Math.max(0, g.drive ? (Math.max(j.hipL, j.hipR) - 40) / (g.drive - 40) : (g.top - y) / (g.top - g.bottom))); } }),
});

// ---- loops: each moving part has its own curve of [second, value] points
// smooth repeating curve that never swings past its points, so a planted foot stays exactly where it landed
const curve = (span, points) => {
  const p = [...points.slice(-2).map(([t, v]) => [t - span, v]), ...points, ...points.slice(0, 2).map(([t, v]) => [t + span, v])], rise = p.slice(1).map(([t, v], i) => (v - p[i][1]) / (t - p[i][0]));
  const slope = p.map(([t], i) => { const a = rise[i - 1], b = rise[i]; if (!(a * b > 0)) return 0; const h = t - p[i - 1][0], k = p[i + 1][0] - t; return (3 * (h + k)) / ((2 * k + h) / a + (k + 2 * h) / b); });
  return (t) => { let i = 1; while (p[i + 1][0] <= t) i++; const h = p[i + 1][0] - p[i][0], u = (t - p[i][0]) / h, v = 1 - u; return v * v * ((1 + 2 * u) * p[i][1] + u * h * slope[i]) + u * u * ((1 + 2 * v) * p[i + 1][1] - v * h * slope[i + 1]); };
};
// n poses at equal time steps; `pose` gets a function that reads any curve at that moment
const loop = (span, n, parts, pose) => { const c = {}; for (const k in parts) c[k] = curve(span, parts[k]); return [...Array(n).keys()].map((i) => pose((k) => c[k]((i * span) / n))); };
// height and depth of the ball of the foot that keep the toes (heel up, p > 0) or the heel (toes up, p < 0) on their spot while the foot rolls
const roll = (y, z, p) => { const a = (p * Math.PI) / 180; return p > 0 ? [y + 0.031 * (1 - Math.cos(a)), z - 0.031 * Math.sin(a)] : [y - 0.195 * Math.sin(a), z - 0.195 * (1 - Math.cos(a))]; };

// barbell lunge: x, y, z = hips. The right foot stays down at depth 0 (`up` = its heel lift); the left one (ly, lz, `lift` = its heel lift) steps 0.97 forward, lands on the heel, pushes until the leg is nearly straight and steps back.
// Only in the mistake: `line` = how far it goes over to the line of the right foot, `tip` = trunk and bar swaying to the left (+) and right (-)
const LUNGE = {
  x: [[0.05, 0], [0.55, -0.03], [0.9, -0.042], [1.36, -0.018], [1.8, 0], [3.05, 0], [3.45, -0.02], [3.8, -0.042], [4.15, -0.03], [4.55, 0]],
  y: [[0.1, 0.96], [0.6, 0.957], [0.95, 0.94], [1.2, 0.88], [1.4, 0.812], [1.8, 0.685], [2.15, 0.593], [2.45, 0.545], [2.7, 0.54], [2.95, 0.6], [3.2, 0.72], [3.42, 0.815], [3.65, 0.892], [3.9, 0.937], [4.15, 0.955], [4.4, 0.96]],
  z: [[0.1, -0.125], [0.6, -0.112], [0.95, 0.01], [1.2, 0.215], [1.4, 0.355], [1.8, 0.445], [2.15, 0.468], [2.45, 0.477], [2.75, 0.477], [3, 0.462], [3.2, 0.413], [3.42, 0.317], [3.65, 0.15], [3.9, -0.01], [4.15, -0.095], [4.5, -0.125]],
  lean: [[0, 2], [1, 3], [1.5, 6], [2.1, 9], [2.6, 10], [3.1, 10], [3.6, 6], [4.15, 2]], turn: [[0, 0], [0.75, 0], [1.6, -4], [3.2, -4], [4.05, 0]],
  ly: [[0.6, 0], [0.8, 0.075], [1, 0.115], [1.2, 0.06], [1.4, 0], [3.42, 0], [3.56, 0.05], [3.72, 0.095], [3.92, 0.06], [4.1, 0]],
  lz: [[0.6, 0], [0.8, 0.09], [1, 0.42], [1.2, 0.79], [1.4, 0.97], [3.42, 0.97], [3.56, 0.85], [3.74, 0.49], [3.92, 0.135], [4.08, 0]],
  lift: [[0.2, 0], [0.4, 12], [0.6, 36], [0.8, 26], [1, 2], [1.2, -13], [1.4, -14], [1.58, 0], [3.08, 0], [3.25, 7], [3.42, 25], [3.56, 24], [3.76, 9], [4.1, 6], [4.28, 0]],
  up: [[1, 0], [1.2, 12], [1.4, 27], [1.8, 46], [2.12, 54], [2.45, 58], [2.7, 57], [3, 53], [3.25, 43], [3.5, 25], [3.75, 7], [3.95, 0]],
  line: [[0.62, 0], [1.3, 1], [3.42, 1], [4.05, 0]], tip: [[1, 0], [1.75, 0.9], [2.35, -0.7], [2.9, 0.9], [3.5, -0.25], [4.1, 0]],
};
const lunge = (wrong) => loop(4.8, 96, LUNGE, (g) => {
  const w = wrong ? g('line') : 0, q = wrong ? g('tip') : 0, lean = g('lean'), [ly, lz] = roll(g('ly'), g('lz') - 0.42, g('lift')), [ry, rz] = roll(0, -0.42, g('up'));
  return { hips: [g('x') - 0.055 * w + 0.035 * q, g('y') - 0.008 * w, g('z') - 0.42], rot: [lean, g('turn'), 5 * q], spine: [0, 9 * q, -g('turn')], neck: [-0.6 * lean, -8 * q, 0], legL: { foot: [0.1 - 0.19 * w, ly, lz], pitch: g('lift'), knee: [0.12 * q, 0, 1] }, legR: { foot: [-0.1, ry, rz], pitch: g('up') } };
});

// lateral lunge: x, y, z = hips. The right foot stays down; the left one (lx, ly, `lift` = its heel lift) steps out to the side and pushes back
const SIDE = {
  x: [[0.1, -0.39], [0.4, -0.4], [0.7, -0.435], [0.95, -0.36], [1.18, -0.17], [1.4, 0.045], [1.7, 0.189], [2.1, 0.3], [2.45, 0.334], [2.7, 0.334], [2.95, 0.268], [3.2, 0.12], [3.42, -0.075], [3.68, -0.285], [3.92, -0.395], [4.15, -0.418], [4.45, -0.39]],
  y: [[0.2, 0.96], [0.65, 0.955], [0.95, 0.938], [1.18, 0.895], [1.4, 0.838], [1.7, 0.74], [2.1, 0.62], [2.45, 0.572], [2.7, 0.572], [2.95, 0.66], [3.2, 0.79], [3.42, 0.878], [3.68, 0.934], [3.92, 0.952], [4.15, 0.957], [4.45, 0.96]],
  z: [[0.2, 0.02], [0.7, 0.01], [1.18, -0.005], [1.4, -0.02], [1.7, -0.07], [2.1, -0.125], [2.45, -0.148], [2.7, -0.148], [2.95, -0.12], [3.2, -0.065], [3.5, -0.015], [3.9, 0.01], [4.3, 0.02]],
  lean: [[0.2, 2], [0.9, 4], [1.4, 12], [1.7, 22], [2.1, 34], [2.45, 39], [2.7, 39], [2.95, 33], [3.2, 21], [3.5, 9], [3.9, 3], [4.3, 2]],
  lx: [[0.6, -0.28], [0.8, -0.21], [1, 0.055], [1.2, 0.375], [1.38, 0.53], [3.32, 0.53], [3.48, 0.42], [3.68, 0.1], [3.86, -0.17], [4.05, -0.28]], ly: [[0.6, 0], [0.8, 0.045], [1, 0.075], [1.2, 0.045], [1.4, 0], [3.32, 0], [3.48, 0.045], [3.68, 0.075], [3.88, 0.045], [4.08, 0]],
  lift: [[0.4, 0], [0.6, 14], [0.8, 16], [1.05, 6], [1.4, 2], [1.56, 0], [3.02, 0], [3.18, 6], [3.32, 17], [3.5, 15], [3.75, 8], [4.08, 3], [4.25, 0]],
};
// its mistake, a step that is too wide: `in` = how far the knee falls in
const WIDE = { ...SIDE, in: [[1.2, 0], [1.7, 0.6], [2.3, 1], [2.75, 1], [3.15, 0.6], [3.5, 0]],
  x: [[0.1, -0.39], [0.4, -0.4], [0.7, -0.435], [0.95, -0.34], [1.18, -0.13], [1.4, 0.085], [1.7, 0.2], [2.1, 0.29], [2.45, 0.32], [2.7, 0.32], [2.95, 0.272], [3.2, 0.165], [3.42, 0.01], [3.68, -0.21], [3.92, -0.37], [4.15, -0.418], [4.45, -0.39]],
  y: [[0.2, 0.96], [0.65, 0.955], [0.95, 0.93], [1.18, 0.868], [1.4, 0.79], [1.7, 0.71], [2.1, 0.615], [2.45, 0.58], [2.7, 0.58], [2.95, 0.64], [3.2, 0.748], [3.42, 0.845], [3.68, 0.925], [3.92, 0.951], [4.15, 0.957], [4.45, 0.96]],
  lx: [[0.6, -0.28], [0.8, -0.2], [1, 0.12], [1.2, 0.47], [1.38, 0.665], [3.32, 0.665], [3.48, 0.53], [3.68, 0.15], [3.86, -0.16], [4.05, -0.28]] };
// hands clasped in front of the chest, at height y and depth z from it
const clasp = (y, z) => ({ armL: { in: 'chest', flat: [0.028, y + 0.005, z], fingers: [-0.6, 0.45, 0.7], palm: [-0.75, 0, -0.65], hand: 'relax', curl: 2.8, elbow: [0.5, -1, 0] }, armR: { in: 'chest', flat: [-0.028, y - 0.005, z], fingers: [0.6, 0.45, 0.7], palm: [0.75, 0, -0.65], hand: 'relax', curl: 2.8, elbow: [-0.5, -1, 0] } });
const side = (parts, wrong) => loop(4.7, 94, parts, (g) => { const w = wrong ? g('in') : 0, lean = g('lean'), [y, z] = roll(g('ly'), 0.145, g('lift')); return { hips: [g('x'), g('y'), g('z')], rot: [lean, 0, 0], spine: [10 * w - lean / 13, 0, 0], neck: [-0.5 * lean, 0, 0], legL: { foot: [g('lx'), y, z], pitch: g('lift'), knee: [0.22 - 0.72 * w, 0, 1] }, ...clasp(0.0026 * lean, 0.3 + 0.0012 * lean) }; });

// mountain climber, sixteen keys: ankle y, z, pitch and toes of the left leg, starting with the knee drawn in; the right leg is half a loop behind. Hips y, z and trunk pitch repeat every half loop
const CLIMB = [
  [0.198, -0.215, 126, -5], [0.209, -0.262, 124, -7], [0.238, -0.408, 114, -11], [0.254, -0.66, 99, -23],
  [0.228, -0.838, 85, -55], [0.199, -0.875, 74, -74], [0.199, -0.875, 74, -74], [0.199, -0.875, 74, -74],
  [0.199, -0.874, 74, -74], [0.199, -0.872, 75, -75], [0.199, -0.869, 76, -76], [0.198, -0.859, 80, -80],
  [0.249, -0.801, 92, -37], [0.26, -0.574, 106, -12], [0.231, -0.354, 117, -7], [0.205, -0.246, 124, -5],
], CLIMB_HIPS = [
  [0.514, -0.047, 69.8], [0.516, -0.047, 69.9], [0.52, -0.048, 70.4], [0.524, -0.049, 70.9], [0.526, -0.049, 71.1], [0.524, -0.049, 70.9], [0.52, -0.048, 70.5], [0.516, -0.047, 70],
];
const PIKE = [
  [0.248, -0.262, 126, -5], [0.259, -0.292, 124, -7], [0.288, -0.386, 114, -11], [0.304, -0.546, 99, -23],
  [0.278, -0.661, 85, -55], [0.203, -0.684, 74, -74], [0.199, -0.684, 74, -74], [0.199, -0.684, 74, -74],
  [0.199, -0.683, 74, -74], [0.199, -0.681, 75, -75], [0.199, -0.678, 76, -76], [0.205, -0.668, 80, -80],
  [0.3, -0.638, 92, -37], [0.31, -0.492, 106, -12], [0.281, -0.351, 117, -7], [0.255, -0.282, 124, -5],
], PIKE_HIPS = [
  [0.811, -0.09, 105], [0.815, -0.088, 105.5], [0.825, -0.083, 106.8], [0.835, -0.078, 108], [0.839, -0.076, 108.6], [0.835, -0.078, 108.1], [0.825, -0.083, 106.9], [0.815, -0.088, 105.6],
];
const climb = (legs, hips) => legs.map((_, i) => { const leg = (j, x) => { const [y, z, pitch, toes] = legs[j % 16]; return { foot: [x, y, z], pitch, toes }; }; const [y, z, lean] = hips[i % 8]; return { hips: [-0.012 * Math.cos((i * Math.PI) / 8), y, z], rot: [lean, 0, 0], legL: leg(i, 0.1), legR: leg(i + 8, -0.1) }; });

// Smith machine deadlift: [hip height, bar height] at equal steps of the hinge; everything else changes evenly from the first to the last value given. The bar can only go straight down, so its height is set for every key
const hinge = (rows, D) => rows.map(([y, bar], i) => { const g = (k) => D[k][0] + ((D[k][1] - D[k][0]) * i) / (rows.length - 1); return { hips: [0, y, g('z')], rot: [g('lean'), 0, 0], spine: [g('back'), 0, 0], neck: [-0.2 * g('lean'), 0, 0], shrug: [g('up'), g('forward')], bar: { p: [0, bar, 0] } }; });
const HINGE = hinge([[0.9505, 0.8068], [0.9492, 0.7927], [0.9478, 0.7765], [0.9462, 0.7583], [0.9446, 0.7377], [0.943, 0.7148], [0.9412, 0.6894], [0.9393, 0.6612], [0.9373, 0.6301], [0.9352, 0.5957], [0.933, 0.558], [0.9307, 0.5167], [0.9284, 0.472]], { z: [-0.19, -0.295], lean: [3, 70], back: [0, -3], up: [-6, -4], forward: [-6, -4] });
const FAR = hinge([[0.9587, 0.8304], [0.9578, 0.8042], [0.9569, 0.7759], [0.9559, 0.7451], [0.9548, 0.7116], [0.9537, 0.6751], [0.9524, 0.6354], [0.9511, 0.5926], [0.9497, 0.5467], [0.9482, 0.4982], [0.9466, 0.4481], [0.945, 0.3977], [0.9432, 0.3475]], { z: [-0.3, -0.39], lean: [4, 47], back: [6, 44], up: [0, 6], forward: [6, 16] });

export const MOVES = {
  'dumbbell-squat': {
    view: [36, 7], tempo: [1.9, 0.2, 1.3, 0.45], guide: ['kneeL'], primary: ['quads', 'glutes'], secondary: ['hip-adductors', 'lower-back', 'calves'], gear: [{ type: 'dumbbell', hand: 'L', r: 0.062, w: 0.09 }, { type: 'dumbbell', hand: 'R', r: 0.062, w: 0.09 }],
    base: { shrug: [-6, -6], legs: { foot: [0.15, 0, 0], yaw: 12, knee: [0.21, 0, 1] }, arms: { dir: [0.17, -1, 0], bend: 7, fore: [0, 0, 1], thumb: [-0.1, 0, 1] } },
    keys: [{ hips: [0, 0.957, 0.01], rot: [2, 0, 0] }, { hips: [0, 0.445, -0.183], rot: [36.5, 0, 0], spine: [-4, 0, 0], neck: [-18, 0, 0], arms: { dir: [0.31, -1, 0.02] } }],
    wrong: { text: 'Chest drops and the back rounds', guide: ['spine'], keys: [{ hips: [0, 0.957, 0.01], rot: [2, 0, 0] }, { hips: [0, 0.57, -0.205], rot: [32, 0, 0], spine: [39, 0, 0], neck: [-6, 0, 0], shrug: [0, 8], arms: { dir: [0.4, -1, 0.02] } }] },
  },
  'barbell-lunge': {
    view: [56, 7], barFit: 0.72, cycle: 'loop', seconds: 4.8, thumb: 0.52, guide: ['kneeL'], primary: ['quads', 'glutes'], secondary: ['hamstrings', 'hip-adductors', 'abs'], gear: [{ type: 'barbell', plates: 'medium' }, { type: 'leg-variants-effort', top: 0.955, bottom: 0.54 }],
    base: { bar: { in: 'back', p: [0, 0.085, 0.031] }, arms: { bar: 0.37, elbow: [0.35, -1, 0] }, legs: { at: 'ball', yaw: 5, knee: [0, 0, 1] } },
    keys: lunge(),
    wrong: { text: 'Feet on one line, so you wobble and the bar tips', guide: ['spine'], keys: lunge(true) },
  },
  'lateral-lunge': {
    view: [338, 8], cycle: 'loop', seconds: 4.7, thumb: 0.55, guide: ['kneeL'], primary: ['quads', 'glutes'], secondary: ['hip-adductors'], gear: [{ type: 'leg-variants-effort', top: 0.955, bottom: 0.575 }],
    base: { legL: { at: 'ball', yaw: 3 }, legR: { foot: [-0.5, 0, 0], yaw: 3, knee: [-0.05, 0, 1] } },
    keys: side(SIDE),
    wrong: { text: 'Step too wide: the knee falls inside the foot', keys: side(WIDE, true) },
  },
  'smith-machine-bulgarian-split-squat': {
    view: [48, 7], barFit: 0.8, tempo: [1.9, 0.2, 1.3, 0.45], side: { legs: 'L' }, guide: ['kneeL'], primary: ['quads', 'glutes'], secondary: ['hamstrings', 'hip-adductors'], gear: [{ type: 'barbell', plates: 'medium' }, { type: 'leg-variants-smith', posts: -0.25, open: true, stop: 0.86 }, { type: 'bench', back: 0, p: [-0.05, 0, -0.88] }],
    base: { bar: { in: 'back', p: [0, 0.085, 0.031] }, arms: { bar: 0.37, elbow: [0.35, -1, 0] }, legL: { foot: [0.09, 0, 0.35], yaw: 5, knee: [0.02, 0, 1] }, legR: { foot: [-0.10, 0.472, -0.45], at: 'ankle', pitch: 155, yaw: 0, knee: [0, -1, 0.5] } },
    keys: [{ hips: [0, 0.91, 0.051], rot: [4, 0, 0], neck: [-2, 0, 0] }, { hips: [0, 0.495, -0.034], rot: [14, 0, 0], neck: [-8, 0, 0] }],
    wrong: { text: 'Front foot too close: heel lifts, knee shoots forward', base: { legL: { at: 'ball', foot: [0.09, 0, 0.18], pitch: 0 } }, keys: [{ hips: [0, 0.945, 0.06], rot: [3, 0, 0], neck: [-2, 0, 0] }, { hips: [0, 0.53, -0.08], rot: [17, 0, 0], spine: [4, 0, 0], neck: [-10, 0, 0], legL: { foot: [0.09, 0.003, 0.167], pitch: 26 } }] },
  },
  'smith-machine-romanian-deadlift': {
    view: [138, 7], barFit: 0.8, tempo: [2.4, 0.25, 1.4, 0.4], guide: ['hipL'], primary: ['hamstrings', 'glutes'], secondary: ['lower-back', 'upper-back', 'forearms'], gear: [{ type: 'barbell', plates: 'medium' }, { type: 'leg-variants-smith', posts: 0.25, stop: 0.3 }],
    base: { legs: { foot: [0.12, 0, -0.095], yaw: 8 }, arms: { bar: 0.29, elbow: [1, -0.2, -0.5] } },
    keys: HINGE,
    wrong: { text: 'Standing too far from the bar, so the back rounds', guide: ['spine'], base: { legs: { foot: [0.12, 0, -0.27] } }, keys: FAR },
  },
  'single-leg-romanian-deadlift': {
    view: [98, 8], side: { legs: 'L', arms: 'R' }, tempo: [2.2, 0.3, 1.5, 0.4], guide: ['hipL'], primary: ['hamstrings', 'glutes'], secondary: ['lower-back', 'hip-adductors', 'upper-back', 'forearms'], gear: [{ type: 'dumbbell', hand: 'R', r: 0.062, w: 0.09 }],
    base: { legL: { foot: [0, 0, 0], yaw: 4, knee: [0.05, 0, 1] }, legR: { in: 'hips', dir: [-0.02, -1, 0.06], bend: 56, knee: [0, 0, 1], ankle: 8 }, armR: { dir: [-0.05, -1, 0.17], bend: 5, fore: [0, 0, 1], thumb: [0.4, 0, 0.9] }, armL: { dir: [0.2, -1, -0.1], bend: 14, fore: [0, 0, 1] } },
    keys: [{ hips: [0.02, 0.94, 0.01], rot: [2, 0, 0], spine: [0, 1.5, 0] }, { hips: [0.012, 0.936, -0.06], rot: [40, 0, 0], spine: [-1, 1.5, 0], neck: [-6, 0, 0], legR: { dir: [-0.02, -1, 0.01], bend: 26, ankle: 12 }, armR: { dir: [0.05, -1, -0.13], thumb: [0.55, 0, 0.8] }, armL: { dir: [0.31, -1, -0.1], bend: 15 } }, { hips: [0.005, 0.927, -0.13], rot: [78, 0, 0], spine: [-2, 1.5, 0], neck: [-12, 0, 0], legR: { dir: [-0.02, -1, -0.03], bend: 9, ankle: 15 }, armR: { dir: [0.16, -1, -0.3], thumb: [0.7, 0, 0.7] }, armL: { dir: [0.42, -1, -0.1], bend: 16 } }],
    wrong: { text: 'Hip of the free leg rolls open to the side', guide: ['hipR'], keys: [
      { hips: [0.02, 0.94, 0.01], rot: [2, 0, 0], spine: [0, 0, 0], neck: [0, 0, 0], legR: { dir: [-0.02, -1, 0.06], bend: 56, ankle: 8 }, armR: { dir: [-0.05, -1, 0.17], thumb: [0.4, 0, 0.9] }, armL: { dir: [0.2, -1, -0.1] } },
      { hips: [0.016, 0.937, -0.036], rot: [18.5, -3.4, 1.1], spine: [3, 0, 1.1], neck: [-2.5, 0, 0.5], legR: { dir: [-0.07, -1, 0.055], bend: 49, ankle: 8 }, armR: { dir: [-0.02, -1, 0.115], thumb: [0.475, 0, 0.85] }, armL: { dir: [0.25, -1, -0.1] } },
      { hips: [0.015, 0.944, -0.091], rot: [34, -15.7, 9], spine: [6, 0, 4.5], neck: [-5, 0, 2], legR: { dir: [-0.12, -1, 0.05], bend: 42, ankle: 8 }, armR: { dir: [0.005, -1, 0.06], thumb: [0.55, 0, 0.8] }, armL: { dir: [0.3, -1, -0.1] } },
      { hips: [0.023, 0.968, -0.144], rot: [43.1, -42, 31.6], spine: [9, 0, 10.1], neck: [-7.5, 0, 4.5], legR: { dir: [-0.17, -1, 0.045], bend: 35, ankle: 8 }, armR: { dir: [0.03, -1, 0.005], thumb: [0.625, 0, 0.75] }, armL: { dir: [0.35, -1, -0.1] } },
      { hips: [0.048, 1.002, -0.183], rot: [34.8, -73.7, 62.9], spine: [12, 0, 18], neck: [-10, 0, 8], legR: { dir: [-0.22, -1, 0.04], bend: 28, ankle: 8 }, armR: { dir: [0.06, -1, -0.05], thumb: [0.7, 0, 0.7] }, armL: { dir: [0.4, -1, -0.1] } },
    ] },
  },
  'mountain-climber': {
    view: [61, 3], cycle: 'loop', seconds: 1.3, thumb: 0, guide: ['hipL'], primary: ['abs'], secondary: ['obliques', 'shoulders', 'quads'], gear: [{ type: 'mat', p: [0, 0, -0.17], l: 1.8 }, { type: 'leg-variants-effort', drive: 110 }],
    base: { spine: [4, 0, 0], neck: [-8, 0, 0], shrug: [0, 10], legs: { at: 'ankle', yaw: 0, knee: [0, -0.7, 0.7] }, arms: { flat: [0.215, 0.021, 0.50], fingers: [-0.04, 0, 1], palm: [0, -1, 0], elbow: [0.7, 0.3, -0.75] } },
    keys: climb(CLIMB, CLIMB_HIPS),
    wrong: { text: 'Hips rise into an upside-down V, so the abs rest', keys: climb(PIKE, PIKE_HIPS) },
  },
};
