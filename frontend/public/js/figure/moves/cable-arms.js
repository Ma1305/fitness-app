/* Cable arm, chest, glute and core moves. The tower is the shared cable part; the attachments here follow the hands or the ankle. */
import { T, MAT, GEAR, group, tube, beam, ball, pad, at, line, register } from '../gear.js';
import { add, sub, mul, dot, cross, len, norm, smooth, perp, qrot, qbasis, qfrom } from '../math.js';

let own = null; // rope, strap and cable of this file are lighter and duller than the shared rubber and chrome, so they stay visible on the dark stage from every side
const mats = () => (own = own || { rope: new T.MeshStandardMaterial({ color: 0x666c78, roughness: 0.92 }), web: new T.MeshStandardMaterial({ color: 0x9aa1ad, roughness: 0.85 }), wire: new T.MeshStandardMaterial({ color: 0xc4cad3, roughness: 0.6, metalness: 0.1, emissive: 0x23272e }) });
// shared tower with the free end of its cable in our hands: pull(point, state) draws the cable to that point and lifts the pinned plates by what is drawn out beyond `rest` metres (with a soft start), times `ratio` (0.5 = pulley machine).
// `boom` (metres) carries the pulley on an arm out over the lifter
const towerTo = (g) => {
  const end = [0, 1, 0], f = (g.face || 0) * Math.PI / 180, F = [Math.sin(f), 0, Math.cos(f)], [x, , z] = g.p, top = g.top || 2.2, boom = g.boom || 0; const spot = (d, y) => [x + F[0] * d, y, z + F[2] * d], pulley = spot(boom + 0.085, g.height);
  const c = GEAR.cable({ ...g, ...(boom ? { p: spot(boom, 0), bare: true } : {}), to: end, attach: 'none' }), post = boom ? GEAR.cable({ ...g, to: pulley, attach: 'none' }) : null; if (post) post.update({});
  const pin = group([0, 1, 2].map((i) => pad([0, 0.588 + i * 0.052, 0], [0.17, 0.045, 0.075], null, MAT.plate)), tube([0, 0.7, 0], [0, 0.755, 0], 0.013, MAT.chrome)), wire = line(0.0035); pin.position.set(x, 0, z); pin.rotation.y = f;
  const o = group(c.obj, post && post.obj, boom ? beam(spot(-0.05, g.height + 0.08), spot(boom + 0.14, g.height + 0.08), 0.055) : null);
  // a tower between light and lifter throws stripes across the body, so only its base casts a shadow (VSM shadow maps also draw whatever receives shadows, hence both flags)
  const plain = (m) => { m.castShadow = m.receiveShadow = false; }; o.traverse((m) => { if (m.isMesh && m.position.y > 0.1) plain(m); }); pin.traverse(plain); plain(wire); o.add(pin, wire); 
  // 9 mm instead of 7: the thinner core cable breaks up into dots in small pictures
  o.traverse((m) => { const set = m.userData.set; if (set) { m.material = mats().wire; plain(m); m.userData.set = (a, b) => { set(a, b); m.scale.x = m.scale.z = 0.0045; }; } });
  return { obj: o, pulley, pull: (p, st) => { end.splice(0, 3, ...p); c.update(st); const out = len(sub(pulley, p)) - (g.rest || 0), up = (out + Math.hypot(out, 0.04)) / 2 * (g.ratio || 1); pin.position.y = up; wire.userData.set([x, 0.75 + up, z], [x, top, z]); } };
};
// carabiner between cable and attachment, pointing towards the pulley
const clip = () => group(ball([0, 0, 0], 0.015, MAT.chrome), tube([0, 0, 0], [0, 0, 0.055], 0.0065, MAT.chrome));
const aim = (o, p, d) => { const x = perp([1, 0, 0], d); at(o, p, qbasis(x, cross(d, x), d)); };
// where the middle of a handle lies in a fist: a little out of the palm and towards the wrist, so that no fingertip comes out on its far side (side: 1 = left hand, -1 = right)
const held = (s, side) => add(s.gripW, add(mul(s.palmW, 0.002), mul(cross(s.thumbW, s.palmW), -0.003 * side)));
// round rod between two moving points; `line` of the core has flat sides that show on anything thicker than a cable
const rod = (r, m) => { const o = tube([0, -0.5, 0], [0, 0.5, 0], r, m); o.userData.set = (a, b) => { const d = sub(b, a), n = len(d) || 1e-6; at(o, mul(add(a, b), 0.5), qfrom([0, 1, 0], mul(d, 1 / n))); o.scale.y = n + 0.002; }; return o; }; // 1 mm longer at each end, so bends show no seams
// something soft drawn through n + 1 moving points: short pieces, with round joints where it is thick enough to show gaps
const soft = (n, r, m) => { const bits = Array.from({ length: n }, () => rod(r, m)), beads = r > 0.01 ? Array.from({ length: n - 1 }, () => ball([0, 0, 0], r, m)) : []; return { parts: [...bits, ...beads], draw: (P) => { bits.forEach((b, i) => b.userData.set(P[i], P[i + 1])); beads.forEach((b, i) => b.position.set(...P[i + 1])); } }; };

register({
  // rope with two ends: from the clip each strand bends into a fist (on the thumb side, or `from: 'pinky'`), runs through it and ends in a knob
  'cable-arms-rope': (g) => {
    const t = towerTo(g), L = g.len || 0.34, sg = g.from === 'pinky' ? -1 : 1, r = 0.0125, M = mats().rope, N = 6; const cl = clip(), o = group(t.obj, cl);
    const ends = ['L', 'R'].map((k) => { const run = rod(r, M), bend = soft(N, r, M), hold = rod(r, M), knob = group(tube([-0.017, 0, 0], [0.017, 0, 0], 0.024, MAT.rubber)); o.add(run, ...bend.parts, hold, knob); return { k, run, bend, hold, knob }; });
    return { obj: o, update: (st) => {
      const grips = ends.map(({ k }) => held(st.side[k], k === 'L' ? 1 : -1)), ax = ends.map(({ k }) => mul(st.side[k].thumbW, sg)), into = grips.map((p, i) => add(p, mul(ax[i], 0.046)));
      const m = mul(add(into[0], into[1]), 0.5), d = norm(sub(t.pulley, m)), h = len(sub(into[0], m)), K = add(m, mul(d, Math.sqrt(Math.max(0.004, L * L - h * h))));
      ends.forEach(({ run, bend, hold, knob }, i) => {
        // quadratic curve: leaves the straight strand at s, is pulled towards the opening of the fist and ends inside it
        const s = add(into[i], mul(sub(K, into[i]), Math.min(0.5, 0.075 / len(sub(K, into[i]))))), e = add(grips[i], mul(ax[i], 0.012)), out = add(grips[i], mul(ax[i], -0.064)), y = perp([0, 1, 0], ax[i]);
        run.userData.set(K, s); bend.draw(Array.from({ length: N + 1 }, (_, j) => { const u = j / N; return add(add(mul(s, (1 - u) ** 2), mul(into[i], 2 * u * (1 - u))), mul(e, u * u)); })); hold.userData.set(e, out); at(knob, out, qbasis(ax[i], y, cross(ax[i], y)));
      });
      aim(cl, K, d); t.pull(add(K, mul(d, 0.05)), st); } };
  },
  // D-handle: grip tube in the fist of `to`, a webbing strap from both tube ends to the clip. Where the cable runs back along the arm, clip and strap ride over the back of the wrist instead of through it
  'cable-arms-handle': (g) => {
    const t = towerTo(g), w = g.half || 0.066, L = g.strap || 0.17, N = 9; const grip = group(tube([-w, 0, 0], [w, 0, 0], 0.0155, MAT.grip), [-1, 1].map((e) => tube([e * w, 0, 0], [e * (w + 0.009), 0, 0], 0.0195, MAT.frame))), legs = [1, -1].map((e) => ({ e, strap: soft(N, 0.0055, mats().web) })), cl = clip(); const o = group(t.obj, grip, legs.map((l) => l.strap.parts), cl);
    return { obj: o, update: (st) => {
      const right = g.to === 'handR', s = st.side[right ? 'R' : 'L'], c = held(s, right ? -1 : 1), x = s.thumbW, y = perp(s.palmW, x), arm = norm(sub(s.elbowW, s.wristW)), back = perp(mul(s.palmW, -1), arm), reach = perp(sub(c, s.wristW), x);
      // how far a point of the strap must move to lie on the wrist or on the back of the hand instead of in it
      const push = (p) => {
        const u = Math.max(-0.03, dot(sub(p, s.wristW), arm)), q = add(s.wristW, mul(arm, u)), v = add(sub(p, q), mul(back, 0.012)), r = 0.036 + 0.08 * Math.max(0, u), wrist = len(v) < r ? sub(add(q, mul(v, r / len(v))), p) : [0, 0, 0];
        const o = sub(p, c), b = -dot(o, s.palmW), f = dot(o, reach), on = smooth(0.062, 0.048, Math.abs(dot(o, x))) * smooth(-0.1, -0.07, f) * smooth(0.055, 0.03, f) * smooth(0, 0.012, b), hand = mul(s.palmW, -on * Math.max(0, 0.048 - b)); return len(hand) > len(wrist) ? hand : wrist; };
      let K = add(c, mul(norm(sub(t.pulley, c)), L)); K = add(K, mul(back, Math.max(0, 0.056 - dot(sub(K, s.wristW), back)))); const d = norm(sub(t.pulley, K));
      at(grip, c, qbasis(x, y, cross(x, y)));
      legs.forEach(({ e, strap }) => {
        // one soft curve over the place that needs the largest move
        const A = add(c, mul(x, w * e)), at3 = (u) => add(A, mul(sub(K, A), u)); let n = 1e-9, u0 = 0; for (let i = 1; i < 20; i++) { const k = len(push(at3(i / 20))) ** 4 * 1e6; n += k; u0 += k * i / 20; } u0 = n > 1e-8 ? u0 / n : 0.5; const far = push(at3(u0));
        strap.draw(Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return add(at3(u), mul(far, Math.sin((Math.PI / 2) * (u < u0 ? u / u0 : (1 - u) / (1 - u0))))); }));
      });
      aim(cl, K, d); t.pull(add(K, mul(d, 0.05)), st); } };
  },
  // straight bar with grip sleeves and a swivel ring in the middle, carried by both hands
  'cable-arms-bar': (g) => {
    const t = towerTo(g), w = g.w || 0.32; const bar = group(tube([-w, 0, 0], [w, 0, 0], 0.014, MAT.chrome), [-1, 1].map((s) => [tube([s * (w - 0.012), 0, 0], [s * (w + 0.012), 0, 0], 0.021, MAT.rubber), tube([s * 0.03, 0, 0], [s * 0.05, 0, 0], 0.019, MAT.chrome)])), eye = line(0.006, MAT.chrome), cl = clip(), o = group(t.obj, bar, eye, cl);
    return { obj: o, update: (st) => { const c = mul(add(held(st.side.L, 1), held(st.side.R, -1)), 0.5), x = st.bar.dir, d = norm(sub(t.pulley, c)), K = add(c, mul(d, 0.055)), y = perp([0, 1, 0], x); at(bar, c, qbasis(x, y, cross(x, y))); eye.userData.set(c, K); aim(cl, K, d); t.pull(add(K, mul(d, 0.05)), st); } };
  },
  // padded ankle strap: an ellipse that leans with the shin and closes on the skin at both rims, a light band round it and a D-ring in front
  'cable-arms-cuff': (g) => {
    const t = towerTo(g), k = g.side || 'L', sx = k === 'L' ? 1 : -1; const lathe = (P, m) => { const o = new T.Mesh(new T.LatheGeometry(P.map(([r, y]) => new T.Vector2(r, y)), 40), m); o.scale.set(0.0278, 1, 0.0386); o.castShadow = o.receiveShadow = true; return o; };
    const band = group(lathe([[0.7, -0.031], [1.04, -0.031], [1.13, -0.026], [1.17, 0], [1.13, 0.026], [1.04, 0.031], [0.7, 0.031]], MAT.rubber), lathe([[1.1, -0.009], [1.2, -0.0075], [1.2, 0.0075], [1.1, 0.009]], mats().web)); band.rotation.set(-0.088, 0, -0.073 * sx); band.position.set(-0.0008 * sx, 0, -0.0012);
    const ring = new T.Mesh(new T.TorusGeometry(0.0165, 0.0042, 8, 24), MAT.chrome); ring.position.set(0, 0, 0.055); ring.rotation.y = Math.PI / 2; const cuff = group(band, ring), cl = clip(), o = group(t.obj, cuff, cl);
    return { obj: o, update: (st) => { const b = 'shinB' + k, R = st.rig.R[b], s = st.side[k]; const c = st.rig.carry(b, [0.2045 * sx, 0.152, 0.014]); const y = mul(s.shinDir, -1), z = perp(qrot(R, [0, 0, 1]), y); at(cuff, c, qbasis(cross(y, z), y, z)); const p = add(c, mul(z, 0.0715)), d = norm(sub(t.pulley, p)); aim(cl, p, d); t.pull(add(p, mul(d, 0.05)), st); } };
  },
});

// Both hands on one handle: the right fist holds the tube and the left hand wraps over the fist. c = middle of the tube, `tip` = degrees its top leans forward, `turn` = degrees everything is turned to the left
const clasp = (c, tip, turn = 0) => {
  const r = Math.PI / 180, C = Math.cos(tip * r), S = Math.sin(tip * r), A = Math.cos(turn * r), B = Math.sin(turn * r); const w = ([x, y, z]) => { const b = y * S + z * C; return [x * A + b * B, y * C - z * S, b * A - x * B]; }, on = (v) => w(v).map((q, i) => q + c[i]);
  return { armL: { flat: on([0.047, 0.006, -0.003]), fingers: w([-0.564, 0.208, 0.799]), palm: w([-0.819, -0.017, -0.573]) }, armR: { flat: on([-0.018, 0, -0.015]), fingers: w([0.574, 0, 0.819]), palm: w([0.819, 0, -0.574]) } };
};
const CLASPED = { arms: { hand: 'bar', elbow: [0.85, -0.9, -0.1] }, armL: { curl: 0.4 }, armR: { curl: 0.82 } };

// The chop in five even steps: hips, trunk and back foot turn evenly while the hands swing down on an arc round the shoulders. The radius of each step keeps the elbows almost straight
const CHOP = [0.642, 0.631, 0.621, 0.599, 0.578].map((R, i) => {
  const u = i / 4, r = Math.PI / 180, up = 30 - 66 * u, heel = 38 * u, mix = (a, b) => a.map((v, k) => v + (b[k] - v) * u);
  return { hips: mix([-0.03, 0.93, -0.01], [0.05, 0.895, -0.02]), rot: mix([2, -24, 0], [14, 32, 0]), spine: mix([-2, 0, -30], [16, 0, 26]), neck: mix([-14, 0, -4], [14, 0, 4]), legR: { foot: [-0.25, 0.031 * (1 - Math.cos(heel * r)), 0.14], yaw: 14 - 56 * u, pitch: heel }, ...clasp([0.01, 0.055 + R * Math.sin(up * r), -0.02 + R * Math.cos(up * r)], -2 - up) };
});

export const MOVES = {
  'cable-triceps-pushdown': {
    view: [108, 7], tempo: [0.95, 0.4, 1.7, 0.25], guide: ['elbowL'], fit: [[0, 2.05, 0.7]], gear: [{ type: 'cable-arms-rope', p: [0, 0, 0.72], face: 180, height: 1.98, top: 2.1, len: 0.38, rest: 0.36 }],
    base: { hips: [0, 0.953, -0.05], rot: [10, 0, 0], neck: [-4, 0, 0], shrug: [-8, -6], legs: { foot: [0.11, 0, 0], yaw: 8 }, arms: { dir: [0.135, -1, 0.05], curl: 0.84 } },
    keys: [{ arms: { bend: 106, fore: [-0.48, 0, 1], thumb: [-0.065, 0.97, 0.23] } }, { arms: { bend: 4, fore: [-0.1, 0, 1], thumb: [-0.68, 0.27, 0.68] } }],
    wrong: { text: 'Elbows drift forward and the shoulders take over', keys: [{ arms: { dir: [0.16, -1, 0.78], bend: 96, fore: [-0.42, 0.3, 1], thumb: [0.1, 1, -0.03] } }, { rot: [20, 0, 0], arms: { dir: [0.17, -1, 0.42], bend: 34, fore: [-0.2, 0, 1], thumb: [-0.5, 0.72, 0.48] } }] },
  },
  'cable-overhead-triceps-extension': {
    view: [57, 7], tempo: [1.1, 0.4, 1.9, 0.3], guide: ['elbowL'], fit: [[0, 0.05, -1.15]], gear: [{ type: 'cable-arms-rope', p: [0, 0, -1.15], face: 0, height: 0.25, len: 0.38, rest: 1.18 }],
    base: { hips: [0, 0.93, 0.02], rot: [9, 0, 0], spine: [2, 0, 0], neck: [4, 0, 0], legL: { foot: [0.12, 0, 0.20], yaw: 6 }, legR: { foot: [-0.12, 0, -0.19], yaw: 14 }, arms: { dir: [0.10, 1, 0.22], curl: 0.84 } },
    keys: [{ arms: { bend: 130, fore: [-0.38, 0, -1], thumb: [-0.04, -1, -0.02] } }, { arms: { bend: 5, fore: [-0.38, 0, -1], thumb: [-0.65, -0.14, -0.75] } }],
    wrong: { text: 'Elbows flare wide and the lower back arches', guide: ['elbowL', 'spine'], base: { hips: [0, 0.925, 0.07], rot: [10, 0, 0], neck: [18, 0, 0] }, keys: [{ spine: [-30, 0, 0], arms: { dir: [0.8, 0.8, 0.40], bend: 100, fore: [-0.75, 0, -0.75], thumb: [-0.5, -0.74, -0.45] } }, { spine: [-34, 0, 0], arms: { dir: [0.75, 1, 0.1], bend: 38, fore: [-0.8, 0.2, -0.2], thumb: [-0.95, -0.17, -0.27] } }] },
  },
  'cable-curl': {
    view: [72, 7], barFit: 0.34, tempo: [1.0, 0.3, 1.8, 0.3], guide: ['elbowL'], fit: [[0, 0.05, 0.75]], gear: [{ type: 'cable-arms-bar', p: [0, 0, 0.66], face: 180, height: 0.22, rest: 0.58 }],
    base: { hips: [0, 0.955, -0.02], rot: [1, 0, 0], shrug: [-6, -8], bar: { follow: 'hands' }, legs: { foot: [0.12, 0, 0], yaw: 9 }, arms: { dir: [0.06, -1, 0.15], fore: [0, 0, 1], thumb: [1, 0, 0], curl: 0.84 } },
    keys: [{ arms: { bend: 7 } }, { arms: { bend: 134 } }],
    wrong: { text: 'Swinging the torso back, elbows drifting forward', keys: [{ rot: [10, 0, 0], arms: { dir: [0.05, -1, 0.16], bend: 14, fore: [0, 0, 1] } }, { hips: [0, 0.95, 0.04], rot: [-10, 0, 0], spine: [-14, 0, 0], arms: { dir: [0.05, -1, 0.85], bend: 108, fore: [0, 0.6, 1] } }] },
  },
  'cable-crossover': {
    view: [12, 14], tempo: [1.2, 0.4, 1.9, 0.3], guide: ['elbowL'], fit: [[1.15, 1.5, -0.16], [-1.15, 1.5, -0.16]], gear: [{ type: 'cable-arms-handle', p: [1.21, 0, -0.16], face: 270, height: 1.52, rest: 0.2, ratio: 0.5, to: 'handL' }, { type: 'cable-arms-handle', p: [-1.21, 0, -0.16], face: 90, height: 1.52, rest: 0.2, ratio: 0.5, to: 'handR' }],
    base: { hips: [0, 0.93, 0.03], rot: [10, 0, 0], neck: [-6, 0, 0], shrug: [-8, -10], legL: { foot: [0.12, 0, 0.22], yaw: 6 }, legR: { foot: [-0.12, 0, -0.18], yaw: 14 }, arms: { bend: 24, thumb: [0, 1, 0], curl: 0.82 } },
    keys: [{ arms: { dir: [1, -0.04, -0.2], fore: [0, 0, 1] } }, { arms: { dir: [0.02, -0.30, 0.95], fore: [-1, 0, 0.1], thumb: [0, 1, 0.22] } }],
    wrong: { text: 'Bending the elbows turns it into a press', keys: [{ arms: { dir: [0.9, -0.5, -0.45], bend: 104, fore: [0, 0.2, 1] } }, { arms: { dir: [0.05, -0.32, 0.95], bend: 10, fore: [-1, 0, 0.1] } }] },
  },
  'cable-glute-kickback': {
    view: [104, 8], tempo: [1.0, 0.8, 1.6, 0.25], guide: ['hipL'], side: 'L', gear: [{ type: 'cable-arms-cuff', p: [0, 0, 0.895], face: 180, height: 0.16, rest: 0.6, ratio: 0.5, side: 'L' }, { type: 'shape', items: [-1, 1].flatMap((s) => [['tube', [s * 0.16, 1.02, 0.815], [s * 0.16, 1.38, 0.815], 0.0155, 'chrome'], ['tube', [s * 0.16, 1.04, 0.815], [s * 0.14, 1.04, 0.895], 0.011, 'chrome'], ['tube', [s * 0.16, 1.36, 0.815], [s * 0.14, 1.36, 0.895], 0.011, 'chrome']]) }],
    base: { hips: [-0.06, 0.957, -0.02], neck: [-10, 0, 0], arms: { grip: [0.162, 1.2, 0.818], thumb: [0, 1, 0], elbow: [0.6, -1, -0.2], curl: 0.84 }, legR: { foot: [-0.105, 0, 0], yaw: 6 }, legL: { knee: [0, 0, 1] } },
    // the middle key bends the knee a little more, so the foot clears the floor under the body
    keys: [{ rot: [26, 0, 0], legL: { dir: [0.07, -0.883, 0.469], bend: 42, ankle: -14 } }, { rot: [29, 0, 0], legL: { dir: [0.07, -0.988, -0.156], bend: 46, ankle: -16 } }, { rot: [33, 0, 0], legL: { dir: [0.07, -0.707, -0.707], bend: 18, ankle: -8 } }],
    wrong: { text: 'Arching the lower back to kick higher', guide: ['spine'], keys: [{ rot: [26, 0, 0], legL: { dir: [0.07, -0.883, 0.469], bend: 42, ankle: -14 } }, { hips: [-0.06, 0.957, 0.01], rot: [36, 0, 0], spine: [-20, 0, 0], legL: { dir: [0.07, -0.95, -0.35], bend: 46, ankle: -12 } }, { hips: [-0.06, 0.955, 0.045], rot: [46, 0, 0], spine: [-42, 0, 0], neck: [-6, 0, 0], legL: { dir: [0.08, -0.28, -0.96], bend: 24, ankle: 4 } }] },
  },
  'cable-pull-through': {
    view: [102, 8], tempo: [1.2, 0.5, 1.9, 0.25], guide: ['hipL'], fit: [[0, 0.1, -1.1]], gear: [{ type: 'cable-arms-rope', p: [0, 0, -1.2], face: 0, height: 0.22, from: 'pinky', rest: 0.66 }],
    // the arms hang straight from the shoulders all the way; their sideways lean brings the fists together on the rope
    base: { legs: { foot: [0.25, 0, 0], yaw: 18, knee: [0.7, 0, 1] }, arms: { bend: 4, fore: [0, 0, 1], curl: 0.8 } },
    keys: [{ hips: [0, 0.893, -0.24], rot: [63, 0, 0], neck: [-14, 0, 0], arms: { dir: [-0.225, -0.866, -0.5], thumb: [0, -0.2, 1] } }, { hips: [0, 0.932, -0.085], rot: [30, 0, 0], neck: [-8, 0, 0], arms: { dir: [-0.231, -0.999, 0.035], thumb: [0, 0.15, 1] } }, { hips: [0, 0.95, 0.045], arms: { dir: [-0.236, -0.875, 0.485], thumb: [0, 0.46, 1] } }],
    wrong: { text: 'Squatting down instead of pushing the hips back', guide: ['kneeL'], keys: [{ hips: [0, 0.61, -0.2], rot: [34, 0, 0], neck: [-12, 0, 0], legs: { knee: [1.1, 0, 1] }, arms: { dir: [-0.229, -0.995, -0.105], thumb: [0, 0.1, 1] } }, { hips: [0, 0.95, 0.045], arms: { dir: [-0.236, -0.875, 0.485], thumb: [0, 0.46, 1] } }] },
  },
  'cable-crunch': {
    view: [66, 7], tempo: [1.2, 0.5, 1.8, 0.3], guide: ['spine'], fit: [[0, 1.15, 0.9], [0, 1.42, 0.46]], gear: [{ type: 'mat', p: [0, 0, -0.25], w: 0.66, l: 1.3 }, { type: 'cable-arms-rope', p: [0, 0, 0.94], face: 180, boom: 0.435, height: 2.06, len: 0.50, rest: 0.58 }],
    base: { hips: [0, 0.486, -0.163], legs: { dir: [0.05, -0.93, 0.37], bend: 111, knee: [0, 0, 1], ankle: 60 }, arms: { in: 'chest', grip: [0.13, 0.24, 0.185], elbow: [0.5, -1, -0.3], curl: 0.85 } },
    keys: [{ rot: [36, 0, 0], spine: [-2, 0, 0], neck: [28, 0, 0], arms: { thumb: [0.124, 0.677, -0.726] } }, { rot: [38, 0, 0], spine: [64, 0, 0], neck: [34, 0, 0], arms: { thumb: [-0.26, -0.172, -0.95] } }],
    wrong: { text: 'Bowing from the hips instead of curling the spine', guide: ['hipL'], keys: [{ rot: [36, 0, 0], spine: [-2, 0, 0], neck: [28, 0, 0], arms: { thumb: [0.124, 0.677, -0.726] } }, { rot: [80, 0, 0], spine: [3, 0, 0], neck: [16, 0, 0], arms: { thumb: [-0.26, -0.172, -0.95] } }] },
  },
  'pallof-press': {
    view: [48, 7], tempo: [1.0, 1.8, 1.2, 0.4], guide: ['elbowL'], fit: [[-1.2, 1.26, 0.28]], gear: [{ type: 'cable-arms-handle', p: [-1.15, 0, 0.28], face: 90, height: 1.28, rest: 0.78, strap: 0.19, half: 0.058, to: 'handR' }],
    base: { hips: [0, 0.945, 0], legs: { foot: [0.15, 0, 0], yaw: 8 }, shrug: [-6, 0], ...CLASPED },
    keys: [clasp([0, 1.275, 0.222], -14), clasp([0.012, 1.29, 0.611], 10)],
    wrong: { text: 'Torso twists toward the stack', guide: ['spine'], keys: [clasp([0, 1.275, 0.222], -14), { rot: [0, -16, 0], spine: [0, 0, -30], ...clasp([-0.415, 1.275, 0.425], 8, -46) }] },
  },
  'cable-woodchop': {
    view: [20, 8], tempo: [1.15, 0.35, 1.9, 0.3], guide: ['elbowL'], fit: [[-1.12, 2.05, 0.6]], gear: [{ type: 'cable-arms-handle', p: [-1.15, 0, 0.6], face: 90, height: 2.0, top: 2.1, rest: 0.42, ratio: 0.5, strap: 0.19, half: 0.058, to: 'handR' }],
    base: { legL: { foot: [0.25, 0, 0], yaw: 14 }, legR: { at: 'ball' }, ...CLASPED, arms: { ...CLASPED.arms, in: 'chest' } },
    keys: CHOP,
    wrong: { text: 'Only the arms swing, hips and trunk stay still', base: { hips: [0, 0.94, 0], legR: { foot: [-0.25, 0, 0.14], yaw: 14, pitch: 0 } }, keys: [{ spine: [0, 0, -5], ...clasp([-0.23, 0.32, 0.36], -41, -22) }, { spine: [2, 0, 5], ...clasp([0.07, -0.355, 0.295], 36, 10) }] },
  },
};
