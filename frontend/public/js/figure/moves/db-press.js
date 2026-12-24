/* Dumbbell presses, incline fly and pullover. The arms are given by joint angles (upper arm direction and elbow bend), so the dumbbells travel in their natural arc with the elbows under the wrists. */
import { GEAR, group, tube, beam, pad, at, alongX, qrot, MAT, register } from '../gear.js';
import { add, sub, mul, norm, qmul, qfrom } from '../math.js';

register({
  // decline bench in one piece: the pad slopes down to the head, the knees bend over one roll and the insteps hook under the other
  'db-press-decline': (g) => {
    const a = g.angle * Math.PI / 180, [oy, oz] = g.at, [s0, s1] = g.span; const P = (s, h) => [0, oy + Math.sin(a) * s + Math.cos(a) * h, oz + Math.cos(a) * s - Math.sin(a) * h];
    const roll = (y, z, r) => [tube([-0.23, y, z], [0.23, y, z], r, MAT.pad), tube([-0.245, y, z], [0.245, y, z], r * 0.3, MAT.chrome)], foot = (z) => beam([-0.26, 0.025, z], [0.26, 0.025, z], 0.05); const [, ky, kz] = P(s1 + 0.055, 0.007), [fy, fz] = g.roll, zf = oz + 0.36, zb = oz - 0.70;
    return { obj: group(pad(P((s0 + s1) / 2, -0.035), [0.28, 0.07, s1 - s0], [-g.angle, 0, 0]), beam(P(s0 + 0.14, -0.093), P(s1 + 0.02, -0.093), 0.045), roll(ky, kz, 0.054), beam(P(s1 + 0.01, -0.093), [0, fy, fz], 0.04), roll(fy, fz, 0.046), beam([0, 0.03, zf], P(0.12, -0.1), 0.05), beam([0, 0.03, zb], P(-0.56, -0.1), 0.05), foot(zf), foot(zb), beam([0, 0.03, zb], [0, 0.03, zf], 0.05)) };
  },
  // one dumbbell held on end: the palms carry the inner face of the top head, the thumbs lie against the index fingers and the handle runs down between them.
  // The rig has no such thumb, so it is set here before the hands are drawn
  'db-press-plate-grip': (g) => {
    const d = GEAR.dumbbell2(g), thumb = [[0.88, 0.45, 0.12], [0.95, 0.30, 0.05], [0.97, 0.25, 0]]; return { obj: d.obj, update: ({ rig }) => {
      let c = [0, 0, 0], n = c, f = c; for (const s of ['L', 'R']) { const a = rig.side[s], R = rig.R['hand' + s]; let last = 'hand' + s;
        thumb.forEach(([h, t, p], i) => { const b = `f1${i + 1}${s}`, rest = norm(sub(rig.J[`f1${i + 2}${s}`], rig.J[b])); rig.child(b, last, qmul(R, qfrom(rest, norm(add(add(mul(a.h, h), mul(a.t, t)), mul(a.p, p)))))); last = b; });
        c = add(c, mul(a.wristW, 0.5)); n = add(n, a.palmW); f = add(f, qrot(R, a.h)); }
      rig.pack(); n = norm(n); at(d.obj, add(add(c, mul(norm(f), 0.085)), mul(n, -0.04)), alongX(n, [0, 0, 1])); } };
  },
});

const PAIR = [{ type: 'dumbbell', hand: 'L' }, { type: 'dumbbell', hand: 'R' }];
const FLAT = { hips: [0, 0.506, -0.06], rot: [-79.8, 0, 0], spine: [-14, 0, 0], neck: [-14, 0, 0], shrug: [-6, -14], legs: { foot: [0.29, 0, 0.32], yaw: 16, knee: [0.4, 1, 0.3] } };
const INCLINE = { hips: [0, 0.514, -0.011], rot: [-50, 0, 0], spine: [-14, 0, 0], neck: [-12, 0, 0], shrug: [-6, -14], legs: { foot: [0.25, 0, 0.49], yaw: 14, knee: [0.3, 0.4, 1] } };
const SEATED = { hips: [0, 0.53, 0.045], rot: [-6.8, 0, 0], spine: [-4, 0, 0], legs: { foot: [0.22, 0, 0.49], yaw: 14 } };
// forearms bend towards the ceiling; the slightly opened wrists put the handles right above the forearms
const UP = [0, 1, 0], PRESS = { fore: UP, wrist: 12 }, TOP = { dir: [0.05, 1, 0.027], bend: 11, thumb: [-1, 0, -0.08] };
const ARNOLD = { dir: [0.30, -0.81, 0.50], bend: 146, fore: [-0.2, 1, 0], thumb: [1, 0, -0.25], wrist: 0 };
// pullover arms are solved numerically: palms flat under the plate, wrists 11 cm either side of the handle, elbow angle fixed
const OVER_CHEST = { dir: [-0.026, 0.912, 0.41], fore: [-0.836, 0.205, -0.51], thumb: [-0.966, -0.071, 0.249], wrist: 80.5 };

export const MOVES = {
  'dumbbell-bench-press': {
    view: [120, 15], tempo: [1.8, 0.2, 1.1, 0.4], guide: ['elbowL'], gear: [{ type: 'bench', back: 0 }, ...PAIR], fit: [[0.24, 0, -0.73], [-0.24, 0, -0.73]],
    base: { ...FLAT, arms: PRESS },
    keys: [{ arms: TOP }, { arms: { dir: [0.80, -0.42, 0.44], bend: 115, thumb: [-0.9, 0, -0.42] } }],
    wrong: { text: 'Elbows flared straight out from the shoulders', keys: [{ arms: { ...TOP, dir: [0.055, 1, -0.009] } }, { arms: { dir: [0.9, -0.42, -0.15], bend: 115, thumb: [-1, 0, 0] } }] },
  },
  'incline-dumbbell-press': {
    view: [35, 10], tempo: [1.8, 0.2, 1.1, 0.4], guide: ['elbowL'], gear: [{ type: 'bench', back: 30, seatTilt: 8 }, ...PAIR],
    base: { ...INCLINE, arms: PRESS },
    keys: [{ arms: { ...TOP, dir: [0.05, 1, 0.022] } }, { arms: { dir: [0.76, -0.54, 0.34], bend: 123, thumb: [-0.9, 0, -0.38] } }],
    wrong: { text: 'Half reps: stopping well above the chest', keys: [{ arms: { ...TOP, dir: [0.05, 1, 0.022] } }, { arms: { dir: [0.86, 0.3, 0.30], bend: 72, thumb: [-0.95, 0, -0.25] } }] },
  },
  'decline-dumbbell-press': {
    primary: ['chest'], secondary: ['triceps', 'front-delts'],
    view: [120, 14], tempo: [1.8, 0.2, 1.1, 0.4], guide: ['elbowL'], gear: [{ type: 'db-press-decline', angle: 17, at: [0.53, 0], span: [-0.90, 0.272], roll: [0.494, 0.660] }, ...PAIR], fit: [[0.26, 0, -0.73], [-0.26, 0, -0.73]],
    base: { hips: [0, 0.6033, -0.0224], rot: [-98, 0, 0], spine: [-12, 0, 0], neck: [-14, 0, 0], shrug: [-6, -14], legs: { dir: [0.06, 0.45, 1], bend: 80, knee: [0.05, 1, 0], ankle: -8 }, arms: PRESS },
    keys: [{ arms: { ...TOP, dir: [0.05, 1, 0.036] } }, { arms: { dir: [0.79, -0.285, 0.54], bend: 106.5, thumb: [-0.9, 0, -0.42] } }],
    wrong: { text: 'Pressing back over the face, not straight up', keys: [{ arms: { dir: [0.05, 1, -0.5], fore: [-0.5, 1, -0.5], bend: 11, thumb: [-1, 0, -0.08] } }, { arms: { dir: [0.79, -0.285, 0.54], bend: 106.5, thumb: [-0.9, 0, -0.42] } }] },
  },
  'dumbbell-floor-press': {
    view: [114, 13], tempo: [1.1, 0.3, 1.8, 0.5], guide: ['elbowL'], gear: [{ type: 'mat', l: 1.72, p: [0, 0, -0.06] }, ...PAIR], fit: [[0.31, 0, -0.90], [-0.31, 0, -0.90], [0.31, 0, 0.78]],
    base: { hips: [0, 0.095, 0], rot: [-80.1, 0, 0], spine: [-14, 0, 0], neck: [-14, 0, 0], shrug: [-6, -10], legs: { foot: [0.16, 0.016, 0.56], yaw: 8, knee: [0.1, 1, 0] }, arms: PRESS },
    keys: [{ arms: { dir: [0.70, -0.246, 0.68], bend: 104, thumb: [-0.85, 0, -0.5] } }, { arms: { ...TOP, dir: [0.05, 1, 0.049], thumb: [-1, 0, -0.15] } }],
    wrong: { text: 'Elbows flared straight out to the sides', keys: [{ arms: { dir: [0.97, -0.246, -0.1], bend: 104, thumb: [-1, 0, 0] } }, { arms: { ...TOP, dir: [0.055, 1, -0.006] } }] },
  },
  'seated-dumbbell-shoulder-press': {
    view: [46, 6], tempo: [1.1, 0.25, 1.7, 0.35], guide: ['elbowL'], gear: [{ type: 'bench', back: 80, backLength: 0.66 }, ...PAIR],
    base: { ...SEATED, arms: PRESS },
    keys: [{ arms: { dir: [0.88, -0.36, 0.28], bend: 111, thumb: [-0.95, 0, -0.3] } }, { arms: { ...TOP, dir: [0.06, 1, 0.019] } }],
    wrong: { text: 'Arching the lower back to press more', guide: ['spine'], keys: [{ arms: { dir: [0.88, -0.36, 0.28], bend: 111, thumb: [-0.95, 0, -0.3] } }, { arms: { dir: [0.08, 1, 0.2], bend: 11, thumb: [-1, 0, -0.1] }, hips: [0, 0.538, 0.113], rot: [10, 0, 0], spine: [-48, 0, 0], neck: [14, 0, 0] }] },
  },
  'arnold-press': {
    view: [15, 6], tempo: [1.3, 0.25, 1.8, 0.35], guide: ['elbowL'], gear: [{ type: 'bench', back: 80, backLength: 0.66 }, ...PAIR],
    base: { ...SEATED, arms: PRESS },
    keys: [{ arms: ARNOLD }, { arms: { dir: [0.14, 1, -0.04], bend: 12, thumb: [-1, 0, -0.2] } }],
    // half turn, full turn at shoulder height, then the press; the extra keys keep the turn even
    wrong: { text: 'Rotating first, then pressing: two separate moves', tempo: [2.2, 0.25, 2.5, 0.35], keys: [ARNOLD, { dir: [0.64, -0.71, 0.36], bend: 135, thumb: [-0.02, 0, -1] }, { dir: [0.88, -0.5, 0.15], bend: 120, thumb: [-1, 0, -0.2] }, { dir: [0.75, 0.55, 0.12], bend: 60, thumb: [-1, 0, -0.2] }, { dir: [0.14, 1, -0.04], bend: 12, thumb: [-1, 0, -0.2] }].map((arms) => ({ arms })) },
  },
  'incline-dumbbell-fly': {
    view: [32, 10], tempo: [2.0, 0.3, 1.4, 0.3], guide: ['elbowL'], gear: [{ type: 'bench', back: 30, seatTilt: 8 }, ...PAIR],
    base: { ...INCLINE, arms: { bend: 26, thumb: [0, 0, -1] } },
    keys: [{ arms: { dir: [0.085, 1, 0.02], fore: [-1, 0, 0] } }, { arms: { dir: [1, -0.16, 0.05], fore: UP } }],
    wrong: { text: 'Bending the elbows, turning it into a press', keys: [{ arms: { dir: [0.085, 1, 0.02], fore: [-1, 0, 0] } }, { arms: { dir: [0.9, -0.4, 0.2], fore: UP, bend: 112 } }] },
  },
  'dumbbell-pullover': {
    view: [78, 10], tempo: [2.0, 0.3, 1.4, 0.35], guide: ['elbowL'], gear: [{ type: 'bench', back: 0 }, { type: 'db-press-plate-grip', r: 0.082, w: 0.085 }], fit: [[0.1, 0.36, -1.27], [0, 1.2, -0.45]],
    base: { ...FLAT, arms: { bend: 22, hand: 'flat' } },
    keys: [{ arms: OVER_CHEST }, { arms: { dir: [-0.052, 0.867, -0.496], fore: [-0.77, -0.351, -0.533], thumb: [-0.966, 0.038, 0.256], wrist: 50.8 } }, { arms: { dir: [-0.034, 0.079, -0.996], fore: [-0.815, -0.58, -0.018], thumb: [-0.966, 0.141, 0.217], wrist: 22.8 } }],
    wrong: { text: 'Elbows bend, so it becomes a triceps extension', keys: [{ arms: OVER_CHEST }, { arms: { dir: [-0.032, 0.961, 0.275], bend: 38, fore: [-0.47, 0.229, -0.852], thumb: [-0.966, -0.014, 0.258], wrist: 64.3 } }, { arms: { dir: [-0.043, 0.995, -0.087], bend: 73, fore: [-0.339, -0.097, -0.936], thumb: [-0.966, 0.045, 0.255], wrist: 20.9 } }] },
  },
};
