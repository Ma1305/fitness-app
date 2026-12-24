/* Dumbbell arm work and the one-arm row. */
import { T, GEAR, group, at, alongX, register } from '../gear.js';
import { add, sub, mul, dot, norm, qmul, qrot, qfrom, axis } from '../math.js';

// Sets the fingers of a solved hand: [towards the thumb, then the bend at the base, middle and end joint] in degrees from index to little finger, and the three thumb segments as
// [along the fingers, to the thumb side, out of the palm]. Call rig.pack() afterwards.
const shapeHand = (rig, s, fingers, thumb) => {
  const a = rig.side[s], R = rig.R['hand' + s], hinge = mul(a.t, -a.sg);
  fingers.forEach(([side, ...bend], i) => { const aim = qmul(R, axis(a.p, side * a.sg)); let last = 'hand' + s, sum = 0; bend.forEach((deg, j) => { const b = `f${i + 2}${j + 1}${s}`; sum += deg; rig.child(b, last, qmul(aim, axis(hinge, sum))); last = b; }); });
  let last = 'hand' + s; (thumb || []).forEach(([h, t, p], j) => { const b = `f1${j + 1}${s}`, rest = norm(sub(rig.J[`f1${j + 2}${s}`], rig.J[b])); rig.child(b, last, qmul(R, qfrom(rest, norm(add(add(mul(a.h, h), mul(a.t, t)), mul(a.p, p)))))); last = b; });
};
// closed round a handle, open with the handle hanging in the fingers, and cupped round the rim of a plate
const CLOSED = [[0, 52, 74, 44], [0, 54, 78, 46], [0, 55, 80, 46], [0, 56, 80, 46]], OPEN = [[0, 4, 54, 42], [0, 4, 56, 42], [0, 6, 58, 42], [0, 10, 60, 42]];
const THUMB_ON = [[0.35, 0.42, 0.80], [0.78, 0.10, 0.60], [0.97, -0.28, 0.02]], THUMB_OFF = [[0.35, 0.42, 0.80], [0.72, 0.22, 0.66], [0.90, 0, 0.44]];
const CUPPED = [[-18, -20, 6, 4], [-6, -14, 52, 32], [0, 0, 55, 35], [6, 8, 50, 32]];
const THUMBS = { L: [[0.6, 0.74, 0.3], [0.6, 0.8, 0.08], [0.8, 0.6, 0]], R: [[0.6, 0.74, -0.25], [0.6, 0.8, -0.05], [0.8, 0.6, 0]] };

register({
  // One dumbbell on end. The inner face of the top head lies on both palms, the fingers close round its rim and the thumbs cross in front of the handle.
  'db-arms-cup': (g) => {
    const d = GEAR.dumbbell2(g); return { obj: d.obj, update: ({ rig }) => {
      let c = [0, 0, 0], n = c; for (const s of ['L', 'R']) { shapeHand(rig, s, CUPPED, THUMBS[s]); const a = rig.side[s], h = qrot(rig.R['hand' + s], a.h); c = add(c, mul(add(add(a.wristW, mul(h, 0.105)), add(mul(a.thumbW, 0.065), mul(a.palmW, 0.0245))), 0.5)); n = add(n, add(mul(a.palmW, 0.9925), mul(h, 0.1219))); }
      rig.pack(); n = norm(n); at(d.obj, sub(c, mul(n, 0.068)), alongX(n, [0, 0, 1]));
    } };
  },
  // Dumbbell for the wrist curl: as the wrist bends back the fingers open and the handle rolls from the palm into them, on the way up the hand closes again.
  'db-arms-roll': (g) => {
    const s = g.hand, d = GEAR.dumbbell(g), mix = (a, b, k) => a.map((v, i) => (Array.isArray(v) ? mix(v, b[i], k) : v + (b[i] - v) * k)); return { obj: d.obj, update: ({ rig }) => {
      const a = rig.side[s], back = Math.asin(dot(norm(sub(a.wristW, a.elbowW)), a.palmW)) * 57.3, t = Math.min(1, Math.max(0, (back + 5) / 55)), k = t * t * (3 - 2 * t);
      shapeHand(rig, s, mix(CLOSED, OPEN, k), mix(THUMB_ON, THUMB_OFF, k)); rig.pack(); at(d.obj, add(a.gripW, mul(qrot(rig.R['hand' + s], a.h), 0.029 * k)), alongX(a.thumbW, a.palmW));
    } };
  },
  // no equipment, only a supporting hand whose fingers and thumb are bent to lie on what it rests on
  'db-arms-rest': (g) => ({ obj: group(), update: ({ rig }) => { shapeHand(rig, g.hand, g.fingers, g.thumb); rig.pack(); } }),
  // The stage has guide lines for shoulder, elbow, hip, knee and ankle but none for the wrist. This one continues the elbow guide over the wrist into the hand:
  // it borrows the layers of the stage's own line, so it always has the same look and colour and is absent when guides are off.
  'db-arms-wrist-guide': (g) => {
    const obj = group(), up = new T.Vector3(0, 1, 0), hand = g.hand || 'L'; let source; return { obj, update: (st) => {
      const scene = obj.parent && obj.parent.parent, line = scene ? scene.children.find((c) => c !== obj.parent && c.children[0] && c.children[0].userData.r) : undefined;
      if (line !== source) { source = line; obj.clear(); if (line) for (const m of line.children.slice(0, line.children.length / 2)) { const copy = new T.Mesh(m.geometry, m.material); copy.renderOrder = m.renderOrder; copy.userData.r = m.userData.r; obj.add(copy); } }
      const w = st.side[hand].wristW, d = sub(st.rig.P['f31' + hand], w), l = Math.hypot(...d); for (const m of obj.children) { m.position.set(...add(w, mul(d, 0.5))); m.scale.set(m.userData.r, l, m.userData.r); m.quaternion.setFromUnitVectors(up, new T.Vector3(...mul(d, 1 / l))); }
    } };
  },
});

const PAIR = [{ type: 'dumbbell', hand: 'L' }, { type: 'dumbbell', hand: 'R' }];
const LIGHT = PAIR.map((d) => ({ ...d, w: 0.07 }));
// flat bench with one long pad, 0.43 high, from z = back to z = front
const flatBench = (x, back, front) => ({ type: 'shape', items: [['pad', [x, 0.395, (back + front) / 2], [0.27, 0.07, front - back]], ['beam', [x, 0.335, back + 0.10], [x, 0.335, front - 0.10], 0.05], ...[back + 0.13, front - 0.13].flatMap((z, i) => { const foot = z + (i ? 0.04 : -0.04); return [['beam', [x, 0.335, z], [x, 0.03, foot], 0.05], ['beam', [x - 0.21, 0.025, foot], [x + 0.21, 0.025, foot], 0.05]]; })] });
// right knee and hand on a flat bench, left foot on the floor, back flat
const BENCH_SUPPORT = { hips: [0, 0.92, 0], rot: [76, 0, 0], neck: [-12, 0, 0], legR: { dir: [-0.03, -1, 0.02], bend: 88.5, knee: [0, 0, 1], ankle: 38 }, legL: { foot: [0.19, 0, -0.22], yaw: 10 }, armR: { flat: [-0.17, 0.434, 0.50], fingers: [0.05, 0, 1], palm: [0, -1, 0], elbow: [-0.6, 0, -1] } };
const SIDE_BENCH = flatBench(-0.14, -0.36, 0.80);
const ON_BENCH = { type: 'db-arms-rest', hand: 'R', fingers: [[0, 1, -14, -8], [0, 1, -14, -8], [0, 1, -6, -4], [0, 1, -6, -4]], thumb: [[0.62, 0.78, 0.2], [0.78, 0.62, 0.3], [0.86, 0.5, -0.1]] };
// sitting on the end of a flat bench whose front edge is at z = 0.12
const END_BENCH = flatBench(0, -1.06, 0.12);
const ON_KNEE = { type: 'db-arms-rest', hand: 'L', fingers: [[-4, 8, 26, 16], [0, -10, 0, 0], [3, -10, -8, -5], [8, -4, -8, -5]], thumb: [[0.62, 0.78, 0.8], [0.78, 0.62, 1.4], [0.86, 0.5, 1.4]] };

export const MOVES = {
  'dumbbell-biceps-curl': {
    view: [50, 6], tempo: [1.15, 0.25, 1.8, 0.3], guide: ['elbowL'], gear: PAIR,
    base: { hips: [0, 0.957, 0], shrug: [-4, -6], legs: { foot: [0.11, 0, 0], yaw: 10 }, arms: { hand: 'bar' } },
    // palms face the body at the bottom and are turned up by the time the forearm is level
    keys: [{ arms: { dir: [0.18, -1, -0.02], bend: 8, fore: [0.16, 0, 1], turn: 4 } }, { arms: { dir: [0.20, -1, 0.02], bend: 77, fore: [0.16, 0, 1], turn: -70 } }, { arms: { dir: [0.17, -1, 0.10], bend: 137, fore: [0.05, 0, 1], turn: -90 } }],
    wrong: { text: 'Leaning back and swinging the elbows forward', keys: [{ rot: [6, 0, 0], arms: { dir: [0.18, -1, -0.02], bend: 8, fore: [0.16, 0, 1], turn: 4 } }, { hips: [0, 0.957, 0.035], rot: [-4, 0, 0], spine: [-6, 0, 0], arms: { dir: [0.20, -1, 0.30], bend: 60, fore: [0.16, 0, 1], turn: -58 } }, { hips: [0, 0.957, 0.06], rot: [-12, 0, 0], spine: [-12, 0, 0], arms: { dir: [0.15, -1, 0.75], bend: 105, fore: [0.05, 0.6, 1], turn: -90 } }] },
  },
  'hammer-curl': {
    view: [60, 6], tempo: [1.0, 0.25, 1.8, 0.3], guide: ['elbowL'], gear: PAIR,
    base: { hips: [0, 0.95, 0], legL: { foot: [0.11, 0, 0.09], yaw: 8 }, legR: { foot: [-0.11, 0, -0.10], yaw: 10 }, shrug: [-6, -8], arms: { hand: 'bar', turn: -6 } },
    keys: [{ arms: { dir: [0.16, -1, -0.02], bend: 6, fore: [0.03, 0, 1] } }, { arms: { dir: [0.16, -1, 0.08], bend: 135, fore: [0.03, 0, 1] } }],
    wrong: { text: 'Elbows drift forward and shoulders shrug', keys: [{ arms: { dir: [0.16, -1, -0.02], bend: 14, fore: [0.03, 0, 1] } }, { rot: [-4, 0, 0], shrug: [18, 6], arms: { dir: [0.14, -0.8, 0.62], bend: 104, fore: [0, 0.62, 0.8] } }] },
  },
  'incline-dumbbell-curl': {
    view: [60, 10], tempo: [1.1, 0.5, 2.0, 0.3], guide: ['elbowL'], gear: [{ type: 'bench', back: 50 }, ...LIGHT],
    base: { hips: [0, 0.511, 0.016], rot: [-38.8, 0, 0], neck: [-20, 0, 0], shrug: [-6, -12], legs: { foot: [0.2, 0, 0.50], yaw: 12 }, arms: { hand: 'bar' } },
    keys: [{ arms: { dir: [0.24, -1, -0.04], bend: 6, fore: [0.30, 0, 1], turn: -78 } }, { arms: { dir: [0.24, -1, 0.0], bend: 132, fore: [0.20, 0, 1], turn: -96 } }],
    wrong: { text: 'Elbows drift forward as the weight comes up', keys: [{ arms: { dir: [0.24, -1, -0.04], bend: 6, fore: [0.30, 0, 1], turn: -78 } }, { arms: { dir: [0.24, -0.62, 0.8], bend: 104, fore: [0.1, 0.8, 0.62], turn: -90 } }] },
  },
  'concentration-curl': {
    view: [40, 8], side: 'R', tempo: [1.1, 0.4, 1.9, 0.3], guide: ['elbowR'], gear: [END_BENCH, { type: 'dumbbell', hand: 'R' }, ON_KNEE],
    base: { hips: [0, 0.562, -0.03], rot: [41.3, 0, 0], spine: [10, -14, 18], neck: [4, 4, -8], legs: { foot: [0.37, 0, 0.35], yaw: 26, knee: [0.6, 0, 1] }, armL: { flat: [0.285, 0.605, 0.29], fingers: [0.42, -0.25, 0.87], palm: [-0.35, -1, -0.28], elbow: [1, 0, -0.6] }, armR: { hand: 'bar' } },
    keys: [{ armR: { dir: [0.23, -1, -0.02], bend: 5, fore: [0.1, 0, 1], turn: -76 } }, { armR: { dir: [0.23, -1, -0.02], bend: 135, fore: [-0.05, 0, 1], turn: -90 } }],
    wrong: { text: 'Elbow leaves the thigh and the back hunches', keys: [{ armR: { dir: [0.23, -1, -0.02], bend: 5, fore: [0.1, 0, 1], turn: -76 } }, { spine: [28, -14, 8], neck: [-4, 4, -8], armR: { dir: [-0.15, -0.8, 0.55], bend: 100, fore: [-0.1, 0.5, 1], turn: -90 } }] },
  },
  'dumbbell-overhead-triceps-extension': {
    view: [80, 6], tempo: [1.8, 0.25, 1.1, 0.35], guide: ['elbowL'], gear: [{ type: 'bench', back: 82, backLength: 0.46 }, { type: 'db-arms-cup', r: 0.078, w: 0.09 }], fit: [[0, 1.72, -0.08]],
    // hand targets solved so that both palms stay on the same spot of the plate while only the elbows bend
    base: { hips: [0, 0.523, 0.049], rot: [-7.2, 0, 0], spine: [-2, 0, 0], neck: [4, 0, 0], legs: { foot: [0.2, 0, 0.5], yaw: 12 }, arms: { hand: 'flat' } },
    keys: [
      { arms: { flat: [0.074, 1.604, -0.066], fingers: [-0.339, 0.122, -0.933], palm: [0.042, 0.993, 0.115], elbow: [0.614, 0.144, 0.776] } },
      { arms: { flat: [0.074, 1.535, -0.201], fingers: [-0.339, 0.096, -0.936], palm: [0.042, 0.995, 0.087], elbow: [0.529, 0.373, 0.762] } },
      { arms: { flat: [0.074, 1.369, -0.273], fingers: [-0.339, -0.022, -0.94], palm: [0.042, 0.998, -0.039], elbow: [0.439, 0.633, 0.638] } },
      { arms: { flat: [0.074, 1.185, -0.216], fingers: [-0.339, -0.14, -0.93], palm: [0.042, 0.986, -0.163], elbow: [0.357, 0.856, 0.374] } },
    ],
    wrong: { text: 'Upper arms drift forward as the weight lowers', base: { arms: { fingers: [-0.339, 0.122, -0.933], palm: [0.042, 0.993, 0.115] } }, keys: [
      { neck: [4, 0, 0], arms: { flat: [0.074, 1.604, -0.069], elbow: [0.507, 0.125, 0.853] } },
      { neck: [10, 0, 0], arms: { flat: [0.074, 1.559, -0.12], elbow: [0.44, 0.229, 0.868] } },
      { neck: [14, 0, 0], arms: { flat: [0.074, 1.455, -0.15], elbow: [0.4, 0.367, 0.84] } },
      { neck: [16, 0, 0], arms: { flat: [0.074, 1.301, -0.137], elbow: [0.344, 0.543, 0.766] } },
    ] },
  },
  'dumbbell-triceps-kickback': {
    view: [78, 10], side: 'L', tempo: [1.0, 0.6, 1.8, 0.25], guide: ['elbowL'], gear: [SIDE_BENCH, { type: 'dumbbell', hand: 'L', r: 0.052, w: 0.072 }, ON_BENCH], base: BENCH_SUPPORT,
    keys: [{ armL: { dir: [0.16, 0.02, -1], bend: 88, fore: [0.12, -1, 0], thumb: [-0.15, 0.02, 1] } }, { armL: { dir: [0.16, 0.02, -1], bend: 5, fore: [0.12, -1, 0], thumb: [0, -1, 0.05] } }],
    wrong: { text: 'Upper arm drops and swings the weight', keys: [{ armL: { hand: 'bar', dir: [0.16, -1, -0.1], bend: 60, fore: [0, 0, 1], turn: 0 } }, { armL: { hand: 'bar', dir: [0.2, -0.55, -0.8], bend: 26, fore: [0.05, -0.8, 0.5], turn: 0 } }] },
  },
  'dumbbell-wrist-curl': {
    view: [57, 13], tempo: [1.1, 0.35, 2.0, 0.3], guide: ['elbowL'], gear: [END_BENCH, { type: 'db-arms-roll', hand: 'L' }, { type: 'db-arms-roll', hand: 'R' }, { type: 'db-arms-wrist-guide', hand: 'L' }], fit: [[-0.35, 0.5, 0.53], [0.35, 0.5, 0.53]],
    base: { hips: [0, 0.528, -0.06], rot: [2.5, 0, 0], spine: [34, 0, 0], neck: [2, 0, 0], legs: { foot: [0.22, 0, 0.36], yaw: 12, knee: [0.25, 0, 1] }, arms: { dir: [-0.06, -1, 0.261], bend: 56.4, fore: [0.02, 0, 1], thumb: [1, 0, 0] } },
    keys: [{ arms: { wrist: 55 } }, { arms: { wrist: -60 } }],
    wrong: { text: 'Forearms lift off the thighs', keys: [{ arms: { wrist: 25 } }, { rot: [-2, 0, 0], spine: [28, 0, 0], arms: { dir: [-0.06, -1, 0.25], bend: 100, wrist: -20 } }] },
  },
  'one-arm-dumbbell-row': {
    view: [104, 14], side: 'L', tempo: [1.0, 0.35, 1.7, 0.3], guide: ['elbowL'], gear: [SIDE_BENCH, { type: 'dumbbell', hand: 'L' }, ON_BENCH], fit: [[0.31, 1.38, 0.24]], base: BENCH_SUPPORT,
    keys: [{ shrugL: [4, 18], armL: { dir: [0.05, -1, 0.02], bend: 4, fore: [0, 0, 1], thumb: [0, 0, 1] } }, { shrugL: [-8, -18], armL: { dir: [0.2, 0.24, -1], bend: 103, fore: [0.16, -1, 0], thumb: [0.02, 0.05, 1] } }],
    wrong: { text: 'Torso twists open to yank the weight up', guide: ['elbowL', 'spine'], keys: [{ shrugL: [4, 18], armL: { dir: [0.05, -1, 0.02], bend: 4, fore: [0, 0, 1], thumb: [0, 0, 1] } }, { spine: [0, 6, 45], neck: [-12, 0, -26], shrugL: [14, -10], armL: { dir: [0.45, 0.55, -0.80], bend: 104, fore: [0.05, -1, 0.1], thumb: [-0.1, 0, 1] } }] },
  },
};
