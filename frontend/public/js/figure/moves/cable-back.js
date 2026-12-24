/* Cable moves for the back and the side and rear shoulders. */
import { T, V, MAT, GEAR, group, tube, beam, ball, pad, line, register } from '../gear.js';

register({
  // The core cable station with three additions. The pinned plates rise as the cable is drawn out beyond `rest` metres (default: the shortest length the movement reaches), by `ratio` of the
  // drawn length (0.5 for dual pulley machines). `boom` (metres) carries the pulley forward over the lifter, as on a lat machine.
  // Attachments lie in the fists: 'v' = two parallel grips joined at an eye, 'd' = one stirrup handle (to: 'handL' | 'handR'), 'rope' = two strands of fixed length (strand) that stay taut,
  // bend into the hands at the little finger and end in stoppers behind the thumbs. 'lat' and 'bar' are the core bars and follow the pose's bar.
  'cable-back-cable': (g) => {
    const up = V([0, 1, 0]), eye = [0, 0, 0], own = ['v', 'd', 'rope'].includes(g.attach), rope = g.attach === 'rope', f = (g.face || 0) * Math.PI / 180, F = [Math.sin(f), Math.cos(f)], top = g.top || 2.2;
    const spot = (d, y) => [g.p[0] + F[0] * d, y, g.p[2] + F[1] * d], reach = (g.boom || 0) + 0.085, pulley = V(spot(reach, g.height));
    const cable = GEAR.cable({ ...g, ...(g.boom ? { p: spot(g.boom, 0), bare: true } : {}), ...(own ? { to: eye, attach: 'none' } : {}) }), post = g.boom ? GEAR.cable({ ...g, to: pulley.toArray(), attach: 'none' }) : null, boom = post ? [post.obj, beam(spot(-0.05, g.height + 0.08), spot(reach + 0.06, g.height + 0.08), 0.06)] : []; if (post) post.update({});
    const lift = group([0, 1, 2].map((i) => pad([0, 0.588 + i * 0.052, 0], [0.17, 0.045, 0.075], null, MAT.plate)), tube([0, 0.7, 0], [0, 0.755, 0], 0.013, MAT.chrome)), wire = line(0.0035); lift.position.set(g.p[0], 0, g.p[2]); lift.rotation.y = f;
    // only the feet of the tower cast a shadow, its posts would throw stripes across the body
    const tower = group(cable.obj, boom, lift, wire); tower.updateMatrixWorld(true); tower.traverse((m) => { if (m.isMesh && (m.position.y > 0.1 || m === wire)) m.castShadow = m.receiveShadow = false; });
    const ring = own ? ball([0, 0, 0], rope ? 0.019 : 0.012, MAT.chrome) : null, o = group(tower, ring), fibre = rope ? new T.MeshStandardMaterial({ color: 0x666c78, roughness: 0.92 }) : null;
    const rod = (r, m) => { const t = tube([0, 0, 0], [0, 1, 0], r, m); o.add(t); return t; }, put = (t, a, b) => { const d = b.clone().sub(a), n = d.length() || 1e-6; t.position.copy(a).addScaledVector(d, 0.5); t.quaternion.setFromUnitVectors(up, d.divideScalar(n)); t.scale.set(1, n, 1); };
    const hands = (!own ? [] : g.attach === 'd' ? [g.to.slice(-1)] : ['L', 'R']).map((s) => {
      if (!rope) { const joints = [0, 1].map(() => ball([0, 0, 0], 0.0105, MAT.chrome)); o.add(...joints); return { s, grip: rod(0.0152, MAT.grip), rods: [rod(0.0055, MAT.chrome), rod(0.0055, MAT.chrome)], joints }; }
      const k = { s, grip: rod(0.0135, fibre), stop: rod(0.023, MAT.rubber), bits: [...Array(7)].map(() => rod(0.0135, fibre)), beads: [...Array(7)].map(() => ball([0, 0, 0], 0.0135, fibre)) }; o.add(...k.beads); return k;
    });
    let rest = g.rest || Infinity;
    const draw = (end) => { const n = pulley.distanceTo(end); if (!g.rest) rest = Math.min(rest, n); const y = Math.max(0, n - rest) * (g.ratio || 1); lift.position.y = y; wire.userData.set([g.p[0], 0.75 + y, g.p[2]], [g.p[0], top, g.p[2]]); };
    return { obj: o, update: (st) => {
      if (!own) { cable.update(st); draw(V(st.bar.p)); return; }
      const h = hands.map(({ s }) => ({ c: V(st.side[s].gripW), t: V(st.side[s].thumbW) })), along = (q, d) => q.c.clone().addScaledVector(q.t, d);
      const from = h.map((q) => along(q, rope ? -0.079 : 0)), mid = from[0].clone().lerp(from[from.length - 1], 0.5), wide = from[0].distanceTo(mid), ahead = rope ? Math.sqrt(Math.max(0.0009, (g.strand || 0.3) ** 2 - wide * wide)) : 0.13;
      const e = mid.clone().add(pulley.clone().sub(mid).normalize().multiplyScalar(ahead)); eye.splice(0, 3, ...e.toArray()); ring.position.copy(e); cable.update(st); draw(e);
      hands.forEach((k, i) => {
        const q = h[i], a = along(q, rope ? -0.057 : -0.066), b = along(q, 0.066); put(k.grip, a, b);
        if (!rope) { [a, b].forEach((p, j) => { put(k.rods[j], p, e); k.joints[j].position.copy(p); }); return; }
        put(k.stop, along(q, 0.061), along(q, 0.093)); const c = from[i], bend = c.clone().lerp(e, Math.min(0.5, 0.045 / c.distanceTo(e))); let last = e;
        k.bits.forEach((bit, j) => { const t = j / 6, p = bend.clone().multiplyScalar((1 - t) ** 2).addScaledVector(c, 2 * t * (1 - t)).addScaledVector(a, t * t); put(bit, last, p); k.beads[j].position.copy(p); last = p; });
      });
    } };
  },
});

export const MOVES = {
  'seated-cable-row': {
    view: [112, 9], tempo: [1.1, 0.35, 1.6, 0.25], guide: ['elbowL'], fit: [[0, 0.7, 1.24], [0, 0.3, -0.36]], gear: [{ type: 'cable-back-cable', p: [0, 0, 1.34], face: 180, height: 0.70, rest: 0.38, attach: 'v' }, { type: 'shape', items: [['pad', [0, 0.275, 0.02], [0.32, 0.07, 0.78]], ['beam', [0, 0.04, -0.36], [0, 0.04, 1.34], 0.06], ['beam', [0, 0.04, -0.26], [0, 0.24, -0.26], 0.06], ['beam', [0, 0.04, 0.30], [0, 0.24, 0.30], 0.06], ['pad', [0, 0.228, 0.902], [0.52, 0.34, 0.03], [18, 0, 0], 'frame'], ['beam', [0, 0.04, 1.0], [0, 0.2, 0.92], 0.05]] }],
    base: { hips: [0, 0.407, -0.02], legs: { foot: [0.12, 0.17, 0.79], pitch: -72, at: 'ankle', knee: [0.1, 1, 0] }, arms: { curl: 0.82 } },
    keys: [{ rot: [4, 0, 0], spine: [5, 0, 0], neck: [-5, 0, 0], shrug: [0, 16], arms: { grip: [0.055, 0.765, 0.735], thumb: [0, 1, 0.08], elbow: [0.45, -0.9, 0] } }, { rot: [-3, 0, 0], spine: [-7, 0, 0], shrug: [-8, -20], arms: { grip: [0.055, 0.655, 0.131], thumb: [0, 1, -0.2], elbow: [0.28, -0.86, -0.42] } }],
    wrong: { text: 'Rounding forward, then heaving back', guide: ['spine'], keys: [{ rot: [16, 0, 0], spine: [38, 0, 0], neck: [-20, 0, 0], shrug: [6, 16], arms: { grip: [0.055, 0.68, 0.945], thumb: [0, 1, 0.05], elbow: [0.45, -0.9, 0] } }, { hips: [0, 0.402, -0.02], rot: [-26, 0, 0], spine: [-8, 0, 0], neck: [10, 0, 0], shrug: [14, 6], arms: { grip: [0.055, 0.74, 0.075], thumb: [0, 1, -0.2], elbow: [0.5, -0.86, -0.42] } }] },
  },
  'lat-pulldown': {
    view: [145, 8], barFit: 0.6, tempo: [1.2, 0.35, 1.9, 0.35], guide: ['elbowL'], fit: [[0, 2.0, 0.14]],
    gear: [{ type: 'cable-back-cable', p: [0, 0, 0.95], face: 180, height: 1.96, top: 2.01, boom: 0.74, to: 'bar', attach: 'lat' }, { type: 'seat', height: 0.46, backHeight: 0, width: 0.32, depth: 0.36 }, { type: 'roller', at: 'thigh', along: 0.78, r: 0.055 }, { type: 'shape', items: [['beam', [0, 0.66, 0.36], [0, 0.66, 0.95], 0.045], ['beam', [0, 0.03, 0.2], [0, 0.03, 0.95], 0.06]] }],
    base: { hips: [0, 0.557, 0], legs: { foot: [0.15, 0, 0.36], yaw: 10 }, arms: { bar: 0.36, curl: 0.82 } },
    keys: [{ rot: [-12, 0, 0], spine: [-2, 0, 0], neck: [6, 0, 0], shrug: [8, 0], bar: { p: [0, 1.668, 0.09] }, arms: { elbow: [0.8, -1, 0] } }, { rot: [-12.5, 0, 0], spine: [-5, 0, 0], neck: [6, 0, 0], shrug: [-3, -7], bar: { p: [0, 1.345, 0.07] }, arms: { elbow: [0.4, -1, 0] } }, { rot: [-13, 0, 0], spine: [-8, 0, 0], neck: [6, 0, 0], shrug: [-14, -14], bar: { p: [0, 1.02, 0.037] }, arms: { elbow: [0.6, -1, 0.1] } }],
    wrong: { text: 'Leaning far back and heaving the bar down', guide: ['spine'], keys: [{ rot: [-4, 0, 0], shrug: [14, 0], bar: { p: [0, 1.707, 0.11] }, arms: { elbow: [0.8, -1, 0] } }, { hips: [0, 0.551, 0], rot: [-31, 0, 0], spine: [-9, 0, 0], neck: [16, 0, 0], shrug: [6, 0], bar: { p: [0, 0.94, -0.045] }, arms: { elbow: [0.7, -1, -0.3] } }] },
  },
  'close-grip-lat-pulldown': {
    view: [120, 8], tempo: [1.2, 0.35, 1.9, 0.35], guide: ['elbowL'], fit: [[0, 2.0, 0.17]],
    gear: [{ type: 'cable-back-cable', p: [0, 0, 0.95], face: 180, height: 1.96, top: 2.01, boom: 0.7, attach: 'v' }, { type: 'seat', height: 0.46, backHeight: 0, width: 0.32, depth: 0.36 }, { type: 'roller', at: 'thigh', along: 0.78, r: 0.055 }, { type: 'shape', items: [['beam', [0, 0.66, 0.36], [0, 0.66, 0.95], 0.045], ['beam', [0, 0.03, 0.2], [0, 0.03, 0.95], 0.06]] }],
    base: { hips: [0, 0.557, 0], legs: { foot: [0.15, 0, 0.36], yaw: 10 }, arms: { curl: 0.82 } },
    keys: [{ rot: [-6, 0, 0], spine: [-2, 0, 0], neck: [3, 0, 0], shrug: [8, 0], arms: { grip: [0.055, 1.673, 0.15], thumb: [0, 0, -1], elbow: [0.35, -1, 0.5] } }, { rot: [-6.5, 0, 0], spine: [-5, 0, 0], neck: [4, 0, 0], shrug: [-3, -7], arms: { grip: [0.055, 1.325, 0.175], thumb: [0, -0.12, -1], elbow: [0.6, -1, 0.2] } }, { rot: [-7, 0, 0], spine: [-9, 0, 0], neck: [6, 0, 0], shrug: [-14, -14], arms: { grip: [0.055, 0.99, 0.13], thumb: [0, 0.45, -0.9], elbow: [0.5, -1, -0.25] } }],
    wrong: { text: 'Rocking back and pulling to the stomach', guide: ['spine'], keys: [{ rot: [0, 0, 0], shrug: [14, 0], arms: { grip: [0.055, 1.709, 0.16], thumb: [0, 0, -1], elbow: [0.35, -1, 0.5] } }, { hips: [0, 0.554, 0], rot: [-19, 0, 0], spine: [-3, 0, 0], neck: [9, 0, 0], shrug: [10, 0], arms: { grip: [0.055, 1.27, 0.15], thumb: [0, 0.1, -1], elbow: [0.5, -1, 0.1] } }, { hips: [0, 0.549, 0], rot: [-36, 0, 0], spine: [-6, 0, 0], neck: [18, 0, 0], shrug: [6, 0], arms: { grip: [0.055, 0.83, 0.10], thumb: [0, 0.7, -0.7], elbow: [0.4, -1, -0.5] } }] },
  },
  // three keys on one circle around the shoulder, tuned so the hands stay within 3 mm on the bar
  'straight-arm-pulldown': {
    view: [118, 7], barFit: 0.28, tempo: [1.7, 0.4, 2.4, 0.3], guide: ['elbowL'], gear: [{ type: 'cable-back-cable', p: [0, 0, 1.15], face: 180, height: 2.05, to: 'bar', attach: 'bar', w: 0.27 }], fit: [[0, 2.08, 1.1]],
    base: { hips: [0, 0.945, -0.08], rot: [20, 0, 0], neck: [-10, 0, 0], legs: { foot: [0.13, 0, 0], yaw: 10 }, bar: { follow: 'hands' }, arms: { bend: 14, thumb: [-1, 0, 0], curl: 0.82 } },
    keys: [{ shrug: [6, 6], arms: { dir: [0.064, 0.623, 0.783], fore: [-0.55, 0.72, -0.573] } }, { rot: [18.5, 0, 0], shrug: [-4, -1], arms: { dir: [0.068, -0.407, 0.914], fore: [-0.62, 0.84, 0.374] } }, { rot: [17, 0, 0], shrug: [-12, -8], arms: { dir: [0.1, -1, 0.065], fore: [-0.7, 0.06, 0.918] } }],
    wrong: { text: 'Bending the elbows turns it into a pushdown', keys: [{ shrug: [6, 6], arms: { dir: [0.063, 0.259, 0.966], bend: 60, fore: [-0.1, 0.966, -0.259] } }, { rot: [19, 0, 0], shrug: [6, 6], arms: { dir: [0.059, -0.707, 0.707], bend: 100, fore: [-0.05, 0.707, 0.707] } }, { rot: [17, 0, 0], shrug: [4, 6], arms: { dir: [0.04, -1, 0.035], bend: 18, fore: [-0.3, 0.035, 1] } }] },
  },
  'face-pull': {
    view: [134, 8], tempo: [1.1, 0.45, 1.7, 0.3], guide: ['elbowL'], fit: [[0, 1.7, 1.3]], gear: [{ type: 'cable-back-cable', p: [0, 0, 1.35], face: 180, height: 1.70, attach: 'rope', strand: 0.30 }],
    base: { hips: [0, 0.952, -0.01], rot: [-4, 0, 0], legL: { foot: [0.15, 0, 0.13], yaw: 10 }, legR: { foot: [-0.15, 0, -0.13], yaw: 16 }, arms: { curl: 0.84 } },
    keys: [{ neck: [4, 0, 0], shrug: [0, 10], arms: { grip: [0.065, 1.56, 0.632], thumb: [0.1, 1, -0.2], elbow: [1, -0.25, 0] } }, { spine: [-2, 0, 0], neck: [5, 0, 0], shrug: [-4, -2], arms: { grip: [0.17, 1.61, 0.32], thumb: [-0.05, 0.75, -0.65], elbow: [1, -0.3, -0.2] } }, { spine: [-4, 0, 0], neck: [7, 0, 0], shrug: [-8, -14], arms: { grip: [0.28, 1.70, 0.045], thumb: [-0.3, 0.35, -0.89], elbow: [1, -0.6, -0.5] } }],
    wrong: { text: 'Elbows drop and the rope goes to the chest', keys: [{ shrug: [0, 10], arms: { grip: [0.065, 1.56, 0.632], thumb: [0.1, 1, -0.2], elbow: [0.6, -1, 0] } }, { rot: [-9, 0, 0], shrug: [10, 0], arms: { grip: [0.17, 1.30, 0.19], thumb: [0.2, 0.92, -0.3], elbow: [0.45, -1, -0.5] } }] },
  },
  'cable-rear-delt-fly': {
    view: [157, 15], fit: [[0.78, 1.5, 1.0]], tempo: [1.4, 0.4, 2.1, 0.3], guide: ['elbowL'], gear: [{ type: 'cable-back-cable', p: [0.78, 0, 1.04], face: 217, height: 1.485, ratio: 0.5, to: 'handR', attach: 'd' }, { type: 'cable-back-cable', p: [-0.78, 0, 1.04], face: 143, height: 1.515, ratio: 0.5, to: 'handL', attach: 'd' }],
    base: { hips: [0, 0.94, -0.03], rot: [8, 0, 0], neck: [-6, 0, 0], legL: { foot: [0.13, 0, 0.13], yaw: 8 }, legR: { foot: [-0.13, 0, -0.12], yaw: 16 }, arms: { bend: 18, thumb: [0, 1, 0], curl: 0.82 } },
    keys: [{ shrug: [0, 14], arms: { fore: [-0.75, 0.6, -0.2] }, armL: { dir: [-0.26, 0.08, 1] }, armR: { dir: [0.26, -0.24, 1] } }, { shrug: [-8, -16], arms: { dir: [1, -0.06, -0.17], fore: [0.1, 0.6, 0.8] } }],
    wrong: { text: 'Bending the elbows turns it into a row', keys: [{ shrug: [0, 14], arms: { fore: [-0.75, 0.6, -0.2] }, armL: { dir: [-0.26, 0.08, 1] }, armR: { dir: [0.26, -0.24, 1] } }, { shrug: [10, -10], arms: { dir: [0.62, -0.55, -0.55], bend: 108, fore: [0.05, 0.5, 0.85] } }] },
  },
  'cable-lateral-raise': {
    view: [36, 11], side: 'L', tempo: [1.3, 0.35, 2.0, 0.3], guide: ['shoulderL'], gear: [{ type: 'cable-back-cable', p: [-0.74, 0, 0.25], face: 90, height: 0.16, to: 'handL', attach: 'd' }, { type: 'shape', items: [['path', [[-0.735, 1.36, 0.12], [-0.665, 1.36, 0.12], [-0.665, 1.14, 0.12], [-0.735, 1.14, 0.12]], 0.0145, 'chrome']] }],
    base: { hips: [0, 0.957, 0], legs: { foot: [0.11, 0, 0], yaw: 10 }, shrugL: [-5, 0], armL: { bend: 18, hand: 'bar', turn: -30, curl: 0.82 }, armR: { grip: [-0.665, 1.25, 0.12], thumb: [0, 1, 0], elbow: [-0.4, -1, -0.3], curl: 0.8 } },
    keys: [{ armL: { dir: [-0.06, -0.94, 0.34], fore: [-0.85, 0, 0.5] } }, { armL: { dir: [1, 0.07, 0.12], fore: [0, -0.45, 0.89] } }],
    wrong: { text: 'Leaning away and swinging above the shoulder', guide: ['spine'], keys: [{ armL: { dir: [-0.06, -0.94, 0.34], fore: [-0.85, 0, 0.5] } }, { hips: [-0.06, 0.93, 0], rot: [0, 0, 13], spine: [0, 7, 0], neck: [0, -11, 0], shrugL: [-2, 0], armL: { dir: [0.9, 0.35, 0.14], fore: [0, -0.45, 0.89] } }] },
  },
};
