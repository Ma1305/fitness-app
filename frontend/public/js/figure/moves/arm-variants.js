/* Seated presses, upright row, side bend and more arm work with bar, dumbbell and cable. */
import { T, V, MAT, GEAR, group, tube, path, plate, beam, ball, pad, at, line, register } from '../gear.js';
import { add, sub, mul, dot, cross, len, norm, perp, qbasis } from '../math.js';

// cable tower with the free end of its cable in our hands: pull(point, state) draws the cable to that point and lifts the pinned plates by what is drawn out beyond `rest` metres
const towerTo = (g) => {
  const end = [0, 1, 0], f = (g.face || 0) * Math.PI / 180, [x, , z] = g.p, top = g.top || 2.2; const c = GEAR.cable({ ...g, to: end, attach: 'none' }); const pulley = [x + Math.sin(f) * 0.085, g.height, z + Math.cos(f) * 0.085];
  const pin = group([0, 1, 2].map((i) => pad([0, 0.588 + i * 0.052, 0], [0.17, 0.045, 0.075], null, MAT.plate)), tube([0, 0.7, 0], [0, 0.755, 0], 0.013, MAT.chrome)), wire = line(0.0035); pin.position.set(x, 0, z); pin.rotation.y = f;
  // only the base of the tower casts a shadow, so no stripes fall across the lifter
  const plain = (m) => { m.castShadow = m.receiveShadow = false; }; c.obj.traverse((m) => { if (m.isMesh && m.position.y > 0.1) plain(m); }); pin.traverse(plain); plain(wire);
  return { obj: group(c.obj, pin, wire), pulley, pull: (p, st) => { end.splice(0, 3, ...p); c.update(st); const up = Math.max(0, len(sub(pulley, p)) - (g.rest || 0)); pin.position.y = up; wire.userData.set([x, 0.75 + up, z], [x, top, z]); } };
};
let ropeMat = null; // lighter than the shared rubber, so the rope stands out against a dark background
// carabiner between cable and attachment, pointing towards the pulley
const clip = () => group(ball([0, 0, 0], 0.015, MAT.chrome), tube([0, 0, 0], [0, 0, 0.055], 0.0065, MAT.chrome));
const aim = (o, p, d) => { const x = perp([1, 0, 0], d); at(o, p, qbasis(x, cross(d, x), d)); };

register({
  // Smith machine: the bar slides on two vertical rails at depth z; posts stand behind the rails so nothing crosses the lifter
  'arm-variants-smith': (g) => {
    const x = g.x || 0.585, z = g.z || 0, H = g.height || 2.1, b = z - (g.behind || 0.25); const o = group(), ride = group();
    for (const s of [-1, 1]) {
      const X = s * x;
      o.add(beam([X, 0.03, b - 0.32], [X, 0.03, z + 0.34], 0.06), beam([X, 0, b], [X, H, b], 0.07), beam([X, H - 0.03, b], [X, H - 0.03, z + 0.03], 0.055), beam([X, 0.03, z], [X, 0.12, z], 0.07));
      o.add(tube([X, 0.1, z], [X, H - 0.05, z], 0.0155, MAT.chrome));
      if (g.stop) o.add(tube([X, g.stop - 0.035, z], [X, g.stop + 0.025, z], 0.034, MAT.frame), tube([X, g.stop + 0.025, z], [X, g.stop + 0.05, z], 0.029, MAT.rubber), beam([X, g.stop, z], [X, g.stop, b], 0.028));
      ride.add(tube([X, -0.055, 0], [X, 0.055, 0], 0.031, MAT.light), beam([X - s * 0.05, 0, 0], [X - s * 0.05, 0, -0.075], 0.02, MAT.light), beam([X - s * 0.05, -0.008, -0.075], [X - s * 0.05, 0.04, -0.095], 0.02, MAT.light));
    }
    const rows = Math.floor((H - 0.54) / 0.14) + 1, pegs = new T.InstancedMesh(new T.CylinderGeometry(0.01, 0.01, 0.06, 10).rotateX(Math.PI / 2), MAT.chrome, rows * 2);
    for (let i = 0; i < rows * 2; i++) pegs.setMatrixAt(i, new T.Matrix4().makeTranslation(i % 2 ? x : -x, 0.42 + (i >> 1) * 0.14, b + 0.06)); pegs.receiveShadow = true; o.add(pegs);
    o.add(beam([-x, H - 0.03, b], [x, H - 0.03, b], 0.055), beam([-x, 0.15, b], [x, 0.15, b], 0.055), ride); // the low crossbar leaves room for the foot of a bench below it
    return { obj: o, update: (st) => { if (st.bar) at(ride, [0, st.bar.p[1], z]); } };
  },
  // the shared bench, moved along with the lifter: `ref` is the hip depth at which it stands at its own place, so a mistake variant can show a bench in the wrong spot
  'arm-variants-bench': (g) => { const b = GEAR.bench(g).obj, o = group(b); return { obj: o, update: (st) => { o.position.z = st.pose.hips[2] - g.ref; } }; },
  // open rack that the seated lifter faces: posts at depth z in front of the bar's path, J-cups and spotter arms pointing back to the bench: { z, x, height, hook: bar height in the cups, arm: top of the spotter arms }
  'arm-variants-rack': (g) => {
    const x = g.x || 0.605, z = g.z, H = g.height || 1.88, o = group();
    for (const s of [-1, 1]) {
      const X = s * x, y = g.hook - 0.0145;
      o.add(beam([X, 0, z], [X, H, z], 0.06), beam([X, 0.03, z - 0.62], [X, 0.03, z + 0.34], 0.06));
      o.add(beam([X, y - 0.012, z - 0.03], [X, y - 0.012, z - 0.105], 0.024, MAT.light, 0.04), beam([X, y - 0.024, z - 0.107], [X, y + 0.034, z - 0.107], 0.04, MAT.light, 0.012), beam([X, y - 0.05, z - 0.036], [X, y + 0.09, z - 0.036], 0.05, MAT.light, 0.012));
      o.add(beam([X, g.arm - 0.031, z], [X, g.arm - 0.031, z - 0.42], 0.045), pad([X, g.arm - 0.004, z - 0.23], [0.045, 0.012, 0.37], null, MAT.rubber, 0.004));
    }
    o.add(beam([-x, H - 0.03, z], [x, H - 0.03, z], 0.05));
    return { obj: o };
  },
  // pre-loaded bar that turns with the forearms, so the bends of an EZ bar stay in the palms: { width: half length of the shaft, r, ez }
  'arm-variants-bar': (g) => {
    const h = g.width || 0.5, r = g.r || 0.11, a = g.ez ? 0.018 : 0, o = group();
    if (g.ez) o.add(path([[-h, a, 0], [-0.235, a, 0], [-0.15, -a, 0], [-0.13, -a, 0], [-0.045, a, 0], [0.045, a, 0], [0.13, -a, 0], [0.15, -a, 0], [0.235, a, 0], [h, a, 0]], 0.0142, MAT.chrome)); else o.add(tube([-h, 0, 0], [h, 0, 0], 0.0145, MAT.chrome));
    for (const s of [-1, 1]) { const w = plate(s * (h + 0.04), r, 0.07); w.position.y = a; o.add(w, tube([s * (h - 0.016), a, 0], [s * (h + 0.004), a, 0], 0.03, MAT.frame), tube([s * h, a, 0], [s * (h + 0.09), a, 0], 0.027, MAT.chrome)); }
    return { obj: o, update: (st) => { if (!st.bar) return; const { L, R } = st.side, x = st.bar.dir; const y = perp(mul(add(L.palmW, R.palmW), dot(L.thumbW, x) > 0 ? 1 : -1), x); at(o, st.bar.p, qbasis(x, y, cross(x, y))); } };
  },
  // continues the green elbow guide over the wrist into the hand: borrows the layers of the stage's guide (so also its red for the mistake) and hides with it
  'arm-variants-wrist-guide': (g) => {
    const obj = group(), shape = new T.CylinderGeometry(1, 1, 1, 10), up = V([0, 1, 0]), hand = g.hand || 'L'; let from = null;
    return { obj, update: (st) => {
      const scene = obj.parent && obj.parent.parent, guide = scene && scene.children.find((c) => c !== obj.parent && c.children.length && c.children[0].userData.r); obj.visible = !!guide; if (!guide) return;
      if (guide !== from) { from = guide; obj.clear(); guide.children.slice(0, guide.children.length / 2).forEach((s) => { const m = new T.Mesh(shape, s.material); m.renderOrder = s.renderOrder; m.userData.r = s.userData.r; obj.add(m); }); }
      const w = V(st.side[hand].wristW), d = V(st.rig.P['f31' + hand]).sub(w), L = d.length(); d.normalize();
      for (const m of obj.children) { m.position.copy(w).addScaledVector(d, L / 2); m.scale.set(m.userData.r, L, m.userData.r); m.quaternion.setFromUnitVectors(up, d); }
    } };
  },
  // rope with two ends: runs from the clip into each fist (on the thumb side, or `from: 'pinky'`), through it and out to the end knob; `lean` 0..1 lets it lie slantwise in the palm
  'arm-variants-rope': (g) => {
    const t = towerTo(g), L = g.len || 0.34, sg = g.from === 'pinky' ? -1 : 1, r = 0.0125, M = (ropeMat = ropeMat || new T.MeshStandardMaterial({ color: 0x666c78, roughness: 0.92 })); const cl = clip(), o = group(t.obj, cl);
    const ends = ['L', 'R'].map((k) => { const a = line(r, M), b = line(r, M), j = ball([0, 0, 0], r, M), knob = group(tube([-0.017, 0, 0], [0.017, 0, 0], 0.024, MAT.rubber)); o.add(a, b, j, knob); return { k, a, b, j, knob }; });
    const knot = (E, d) => { const m = mul(add(E[0], E[1]), 0.5), h = len(sub(E[0], m)); return add(m, mul(d, Math.sqrt(Math.max(0.004, L * L - h * h)))); };
    return { obj: o, update: (st) => {
      const grips = ends.map(({ k }) => st.side[k].gripW), d = norm(sub(t.pulley, mul(add(grips[0], grips[1]), 0.5))), K0 = knot(grips, d);
      const ax = ends.map(({ k }, i) => norm(add(mul(st.side[k].thumbW, sg), mul(norm(sub(K0, grips[i])), g.lean || 0)))), into = grips.map((p, i) => add(p, mul(ax[i], 0.05))), K = knot(into, d);
      ends.forEach(({ a, b, j, knob }, i) => { const out = add(grips[i], mul(ax[i], -0.064)), y = perp([0, 1, 0], ax[i]); a.userData.set(K, into[i]); b.userData.set(into[i], out); j.position.set(...into[i]); at(knob, out, qbasis(ax[i], y, cross(ax[i], y))); });
      aim(cl, K, d); t.pull(add(K, mul(d, 0.05)), st); } };
  },
  // D-handle: grip tube in the fist of `to`, a strap from both tube ends to the clip. Where the cable runs back along the arm, clip and strap ride over the back of the wrist instead of through it
  'arm-variants-handle': (g) => {
    const t = towerTo(g), w = g.half || 0.066, L = g.strap || 0.17, N = 5; const grip = group(tube([-w, 0, 0], [w, 0, 0], 0.0165, MAT.grip), tube([-w - 0.008, 0, 0], [-w, 0, 0], 0.02, MAT.chrome), tube([w, 0, 0], [w + 0.008, 0, 0], 0.02, MAT.chrome)), legs = [1, -1].map((e) => ({ e, parts: Array.from({ length: N }, () => line(0.0055, MAT.chrome)) })), cl = clip(); const o = group(t.obj, grip, legs.map((l) => l.parts), cl);
    return { obj: o, update: (st) => {
      const s = st.side[g.to === 'handR' ? 'R' : 'L'], c = s.gripW, x = s.thumbW, y = perp(s.palmW, x), arm = norm(sub(s.elbowW, s.wristW)), back = perp(mul(s.palmW, -1), arm);
      const over = (p) => { const u = Math.max(-0.03, dot(sub(p, s.wristW), arm)), q = add(s.wristW, mul(arm, u)), v = add(sub(p, q), mul(back, 0.012)), r = 0.036 + 0.08 * Math.max(0, u); return len(v) < r ? add(q, mul(v, r / len(v))) : p; };
      let K = add(c, mul(norm(sub(t.pulley, c)), L)); K = add(K, mul(back, Math.max(0, 0.056 - dot(sub(K, s.wristW), back)))); const d = norm(sub(t.pulley, K));
      at(grip, c, qbasis(x, y, cross(x, y))); legs.forEach(({ e, parts }) => { const A = add(c, mul(x, w * e)); const Q = Array.from({ length: N + 1 }, (_, i) => { const m = add(A, mul(sub(K, A), i / N)); return i && i < N ? over(m) : m; }); parts.forEach((l, i) => l.userData.set(Q[i], Q[i + 1])); }); aim(cl, K, d); t.pull(add(K, mul(d, 0.05)), st); } };
  },
});

const PAIR = [{ type: 'dumbbell', hand: 'L' }, { type: 'dumbbell', hand: 'R' }];
const SEATED = { hips: [0, 0.53, 0.045], rot: [-6.8, 0, 0], spine: [-4, 0, 0], legs: { foot: [0.22, 0, 0.49], yaw: 14 } };
// sitting on the end of a flat bench whose front edge is at z = 0.12
const END_BENCH = { type: 'bench', back: 0, yaw: 180, p: [0, 0, -0.72] };

export const MOVES = {
  'smith-machine-shoulder-press': {
    primary: ['shoulders', 'front-delts', 'triceps'], secondary: ['side-delts', 'upper-back'],
    view: [40, 6], barFit: 0.78, fit: [[0.79, 1.649, 0.13], [0.79, 1.879, 0.13]], tempo: [2.0, 0.2, 1.2, 0.4], guide: ['elbowL'], gear: [{ type: 'arm-variants-bench', back: 80, backLength: 0.66, ref: 0.045 }, { type: 'barbell', plates: 'medium' }, { type: 'arm-variants-smith', z: 0.13, stop: 1.02 }],
    // the bench gear follows the hips, so the mistake can show it standing 18 cm too far back
    base: { ...SEATED, neck: [-8, 0, 0], arms: { bar: 0.33, elbow: [0.55, -1, 0.45] } },
    keys: [{ bar: { p: [0, 1.649, 0.13] } }, { bar: { p: [0, 1.41, 0.13] }, arms: { elbow: [0.65, -1, 0.35] } }, { bar: { p: [0, 1.15, 0.13] } }],
    wrong: { text: 'Bench too far back, arms reach forward to the bar', base: { hips: [0, 0.53, -0.135], legs: { foot: [0.22, 0, 0.31] } }, keys: [{ bar: { p: [0, 1.58, 0.13] } }, { bar: { p: [0, 1.37, 0.13] } }, { bar: { p: [0, 1.15, 0.13] } }] },
  },
  'seated-barbell-shoulder-press': {
    primary: ['shoulders', 'front-delts', 'triceps'], secondary: ['side-delts', 'upper-back'],
    view: [30, 6], barFit: 0.78, fit: [[0.79, 1.665, 0], [0.79, 1.895, 0], [-0.605, 1.88, 0.28]], tempo: [1.1, 0.25, 1.8, 0.35], guide: ['elbowL'], gear: [{ type: 'bench', back: 80, backLength: 0.66 }, { type: 'barbell', plates: 'medium' }, { type: 'arm-variants-rack', z: 0.28, hook: 1.11, arm: 1.035 }],
    base: { ...SEATED, arms: { bar: 0.33, elbow: [0.55, -1, 0.45] } },
    keys: [{ bar: { p: [0, 1.09, 0.122] }, neck: [-6, 0, 0], arms: { elbow: [0.62, -1, 0.38] } }, { bar: { p: [0, 1.355, 0.12] }, neck: [-11, 0, 0], arms: { elbow: [0.65, -1, 0.35] } }, { bar: { p: [0, 1.665, 0.005] } }],
    wrong: { text: 'Hips slide forward, lower back arches off the pad', guide: ['spine'], keys: [{ bar: { p: [0, 1.09, 0.122] }, neck: [-6, 0, 0], arms: { elbow: [0.62, -1, 0.38] } }, { bar: { p: [0, 1.35, 0.115] }, hips: [0, 0.537, 0.1], rot: [6, 0, 0], spine: [-36, 0, 0], neck: [0, 0, 0] }, { bar: { p: [0, 1.655, -0.01] }, hips: [0, 0.542, 0.13], rot: [13, 0, 0], spine: [-54, 0, 0], neck: [10, 0, 0] }] },
  },
  'upright-row': {
    primary: ['side-delts'], secondary: ['upper-back', 'front-delts', 'biceps'],
    view: [32, 7], barFit: 0.58, tempo: [1.2, 0.35, 2.0, 0.3], guide: ['elbowL'], gear: [{ type: 'arm-variants-bar', width: 0.46, r: 0.1 }],
    // the tilted thumb direction at the top lets the bar lie slightly slantwise in the fists, which keeps the sideways wrist bend natural
    base: { hips: [0, 0.957, 0], legs: { foot: [0.12, 0, 0], yaw: 9 }, bar: { follow: 'hands' } },
    keys: [{ arms: { grip: [0.245, 0.826, 0.178], thumb: [-0.998, 0.07, 0], elbow: [1, 0, -0.6] } }, { shrug: [2, 0], arms: { grip: [0.245, 1.01, 0.175], thumb: [-0.974, 0.225, 0], elbow: [1, 0.17, -0.4] } }, { shrug: [5, 0], arms: { grip: [0.245, 1.218, 0.187], thumb: [-0.934, 0.358, 0], elbow: [1, 0.35, -0.2] } }],
    wrong: { text: 'Hands close together, elbows above the shoulders', keys: [{ arms: { grip: [0.085, 0.848, 0.183], thumb: [-0.978, 0.208, 0], elbow: [1, 0, -0.2] } }, { shrug: [3, 0], arms: { grip: [0.085, 1.10, 0.2], thumb: [-0.927, 0.375, 0], elbow: [1, 0.5, 0.4] } }, { shrug: [6, 0], arms: { grip: [0.085, 1.36, 0.19], thumb: [-0.914, 0.407, 0], elbow: [1, 0.8, 0.1] } }] },
  },
  'dumbbell-skull-crusher': {
    primary: ['triceps'], secondary: [],
    view: [68, 14], tempo: [2.2, 0.2, 1.2, 0.4], guide: ['elbowL'], gear: [{ type: 'bench', back: 0 }, ...PAIR.map((d) => ({ ...d, r: 0.052, w: 0.07 }))],
    base: { hips: [0, 0.513, -0.06], rot: [-87, 0, 0], spine: [-4, 0, 0], neck: [-20, 0, 0], legs: { foot: [0.295, 0, 0.32], yaw: 15, knee: [0.45, 1, 0.3] }, arms: { hand: 'bar', turn: 0, dir: [-0.02, 1, -0.17], fore: [0, 0, -1] } },
    keys: [{ arms: { bend: 6 } }, { arms: { bend: 122 } }],
    wrong: { text: 'Upper arms swing, so it turns into half a press', keys: [{ arms: { bend: 6 } }, { arms: { dir: [0.16, 0.5, 0.85], bend: 118, fore: [0, 1, -0.5] } }] },
  },
  'dumbbell-side-bend': {
    // dumbbell in the right hand, so the left side of the waist does the work
    primary: ['obliques'], secondary: [], side: 'L',
    view: [24, 6], tempo: [1.7, 0.4, 1.2, 0.3], guide: ['spine'], gear: [{ type: 'dumbbell', hand: 'R' }],
    base: { hips: [0, 0.955, 0], legs: { foot: [0.18, 0, 0], yaw: 11 }, armL: { in: 'hips', flat: [0.171, 0.087, 0.025], fingers: [0.165, -0.717, 0.677], palm: [-0.985, -0.157, 0.074], elbow: [1, 0, -0.87], hand: 'relax', curl: 0.35 }, armR: { bend: 5, fore: [0, 0, 1], thumb: [0, 0, 1] } },
    keys: [{ armR: { dir: [-0.10, -1, 0.02] } }, { hips: [0.01, 0.953, 0], rot: [0, 0, -3], spine: [0, -27, 0], armL: { fingers: [0.161, -0.759, 0.631] }, armR: { dir: [0.085, -1, 0.02] } }],
    wrong: { text: 'Leaning forward and twisting toward the weight', keys: [{ armR: { dir: [-0.10, -1, 0.02] } }, { rot: [16, -8, -4], spine: [30, -14, -26], armL: { fingers: [0.1, -0.93, 0.36] }, armR: { dir: [-0.02, -1, 0.05] } }] },
  },
  'cable-hammer-curl': {
    primary: ['biceps', 'forearms'], secondary: [],
    view: [74, 7], tempo: [1.0, 0.3, 1.8, 0.3], guide: ['elbowL'], fit: [[0, 0.05, 0.75]], gear: [{ type: 'arm-variants-rope', p: [0, 0, 0.6], face: 180, height: 0.22, rest: 0.297, from: 'pinky', lean: 0.5 }],
    base: { hips: [0, 0.955, -0.02], rot: [1, 0, 0], shrug: [-6, -8], legs: { foot: [0.12, 0, 0], yaw: 9 } },
    keys: [{ arms: { dir: [-0.02, -1, 0.21], bend: 13, fore: [-0.25, 0, 1], thumb: [-0.05, 0.5, 0.86] } }, { arms: { dir: [0.02, -1, 0.17], bend: 131, fore: [-0.24, 0, 1], thumb: [0, 0.6, -0.8] } }],
    wrong: { text: 'Leaning back, elbows drift forward', keys: [{ rot: [8, 0, 0], arms: { dir: [-0.02, -1, 0.21], bend: 16, fore: [-0.25, 0, 1], thumb: [-0.05, 0.5, 0.86] } }, { hips: [0, 0.95, 0.04], rot: [-10, 0, 0], spine: [-14, 0, 0], arms: { dir: [0.04, -1, 0.85], bend: 104, fore: [-0.24, 0.6, 1], thumb: [0, 0.6, -0.8] } }] },
  },
  'dumbbell-preacher-curl': {
    primary: ['biceps'], secondary: ['forearms'], side: 'L',
    view: [68, 10], tempo: [1.2, 0.3, 2.2, 0.3], guide: ['elbowL'], gear: [{ type: 'dumbbell', hand: 'L' }, { type: 'shape', items: [
      ['pad', [0, 0.80, 0.10], [0.56, 0.07, 0.28], [45, 0, 0]], ['pad', [0, 0.498, -0.25], [0.30, 0.07, 0.28], [8, 0, 0]],
      ['beam', [0, 0.03, -0.27], [0, 0.47, -0.255], 0.055], ['beam', [0, 0.03, 0.13], [0, 0.76, 0.065], 0.06], ['beam', [0, 0.03, -0.46], [0, 0.03, 0.42], 0.055], ['beam', [-0.24, 0.025, -0.46], [0.24, 0.025, -0.46], 0.05], ['beam', [-0.28, 0.025, 0.42], [0.28, 0.025, 0.42], 0.05]] }],
    // the free right forearm lies across the top of the pad
    base: { hips: [0, 0.65, -0.25], rot: [18, 0, 0], spine: [8, 0, 0], neck: [-9, 0, 0], shrugL: [-3, 18], legs: { foot: [0.24, 0, 0.10], yaw: 16 }, armL: { hand: 'bar', turn: -86, dir: [0.019, -0.809, 0.588] }, shrugR: [0, 13], armR: { flat: [0.023, 0.876, 0.103], fingers: [1, -0.04, 0.04], palm: [0.01, -0.566, -0.824], elbow: [-1, -0.33, 0.25], hand: 'relax', curl: 0.25 } },
    keys: [{ armL: { bend: 10, fore: [0, 1, 0.6] } }, { armL: { bend: 134, fore: [0.03, 1, 0.6] } }],
    wrong: { text: 'Elbow lifts off the pad', keys: [{ armL: { bend: 10, fore: [0, 1, 0.6] } }, { shrugL: [8, 22], armL: { dir: [0.02, -0.42, 1], bend: 113, fore: [0.03, 1, 0.2] } }] },
  },
  'bayesian-cable-curl': {
    primary: ['biceps'], secondary: ['forearms'], side: 'L',
    view: [66, 7], tempo: [1.1, 0.3, 2.0, 0.3], guide: ['elbowL'], fit: [[0.5, 0.05, -1.1]], gear: [{ type: 'arm-variants-handle', p: [0.36, 0, -1.08], face: 0, height: 0.25, rest: 0.85, to: 'handL' }], // the tower stands a little outside the shoulder so the cable passes beside the elbow
    base: { hips: [0, 0.925, 0.03], rot: [8, 0, 0], neck: [-6, 0, 0], legL: { foot: [0.12, 0, -0.2], yaw: 12 }, legR: { foot: [-0.12, 0, 0.2], yaw: 4 }, armL: { hand: 'bar', turn: -90 } },
    keys: [{ armL: { dir: [0.18, -1, -0.49], bend: 8, fore: [0.1, 0, 1] } }, { armL: { dir: [0.18, -1, -0.43], bend: 135, fore: [0.12, 0, 1] } }],
    wrong: { text: 'Elbow swings forward past the body', keys: [{ armL: { dir: [0.18, -1, -0.49], bend: 8, fore: [0.1, 0, 1] } }, { rot: [2, 0, 0], armL: { dir: [0.12, -1, 0.55], bend: 112, fore: [0.1, 0.5, 1] } }] },
  },
  'spider-curl': {
    primary: ['biceps'], secondary: ['forearms'],
    view: [35, 9], barFit: 0.58, fit: [[0.24, 0, 0.72], [-0.24, 0, 0.72]], tempo: [1.1, 0.35, 2.0, 0.3], guide: ['elbowL'], gear: [{ type: 'bench', back: 45, yaw: 180, seat: 0.3, backLength: 0.76 }, { type: 'arm-variants-bar', ez: true, width: 0.46, r: 0.1 }],
    base: { hips: [0, 0.749, 0.139], rot: [44, 0, 0], spine: [1, 0, 0], neck: [-16, 0, 0], legs: { foot: [0.3, 0.008, -0.42], at: 'ball', pitch: 42, yaw: 10 }, bar: { follow: 'hands' }, arms: { hand: 'bar', turn: -69 } },
    keys: [{ arms: { dir: [0, -1, 0], bend: 8, fore: [0, 0, 1] } }, { arms: { dir: [0, -1, 0.02], bend: 132, fore: [0, 0, 1] } }],
    wrong: { text: 'Upper arms swing back instead of hanging still', keys: [{ arms: { dir: [0, -1, 0], bend: 8, fore: [0, 0, 1] } }, { arms: { dir: [0.1, -1, -0.8], bend: 128, fore: [0, 0, 1] } }] },
  },
  'reverse-wrist-curl': {
    primary: ['forearms'], secondary: [],
    view: [62, 13], tempo: [1.1, 0.35, 2.0, 0.3], guide: ['elbowL'], gear: [END_BENCH, ...PAIR.map((d) => ({ ...d, r: 0.05, w: 0.062 })), { type: 'arm-variants-wrist-guide', hand: 'L' }],
    base: { hips: [0, 0.528, -0.06], rot: [2.5, 0, 0], spine: [34, 0, 0], neck: [2, 0, 0], shrug: [3, 0], legs: { foot: [0.22, 0, 0.36], yaw: 12, knee: [0.25, 0, 1] }, arms: { dir: [-0.06, -1, 0.261], bend: 56.4, fore: [0.02, 0, 1], thumb: [-1, 0, 0] } },
    keys: [{ arms: { wrist: -52 } }, { arms: { wrist: 50 } }],
    wrong: { text: 'Forearms lift off the thighs', keys: [{ arms: { wrist: -30 } }, { rot: [-2, 0, 0], spine: [28, 0, 0], arms: { dir: [-0.06, -1, 0.25], bend: 100, wrist: 20 } }] },
  },
};
