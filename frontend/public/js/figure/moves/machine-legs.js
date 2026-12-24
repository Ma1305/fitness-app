import { MAT, group, tube, beam, path, pad, disc, plate, line, register } from '../gear.js';

register({
  ...(() => {
    const D = Math.PI / 180, add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => mul(a, 1 / Math.hypot(...a));
    // machines are drawn in the side plane: angles are measured from straight ahead (+z) upwards
    const dir = (deg) => [0, Math.sin(deg * D), Math.cos(deg * D)], nrm = (deg) => dir(deg + 90), X = (p, x) => [x, p[1], p[2]];
    // upholstery without facets: every corner of a pad gets the average direction of the faces around it, large faces count most
    const soft = (o) => {
      const P = o.geometry.attributes.position.array, N = o.geometry.attributes.normal.array, near = new Map(), cell = (v) => Math.round(v * 5000) + 8192, key = (i) => (cell(P[i]) * 16384 + cell(P[i + 1])) * 16384 + cell(P[i + 2]), faces = [];
      for (let i = 0; i < P.length; i += 9) { const p = [P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]], q = [P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]], f = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; f.l = Math.hypot(f[0], f[1], f[2]); faces.push(f); for (const j of [i, i + 3, i + 6]) { const k = key(j), l = near.get(k); if (l) l.push(f); else near.set(k, [f]); } }
      for (let i = 0; i < P.length; i += 3) { const own = faces[(i - (i % 9)) / 9]; let x = 0, y = 0, z = 0; for (const f of near.get(key(i))) if (dot(f, own) > 0.7 * f.l * own.l) { x += f[0]; y += f[1]; z += f[2]; } const l = Math.hypot(x, y, z); if (l) { N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l; } }
      return o;
    };
    // upholstered or steel slab: p = middle of its surface, deg = direction of its length, the surface looks to nrm(deg)
    const slab = (p, deg, L, W, th, m, round) => { const o = pad(add(p, mul(nrm(deg), -th / 2)), [W, th, L], [-deg, 0, 0], m, round); return m ? o : soft(o); };
    const both = (f) => [f(1), f(-1)];
    // guide rod of a sled, held by a block at each end
    const rod = (a, b) => { const e = mul(unit(sub(b, a)), 0.02); return group(tube(a, b, 0.012, MAT.chrome), [a, b].map((p) => beam(sub(p, e), add(p, e), 0.044))); };
    const discs = (p, x, r) => { const o = group(tube([-x - 0.16, 0, 0], [x + 0.16, 0, 0], 0.024, MAT.chrome), both((s) => [plate(s * x, r, 0.05), plate(s * (x + 0.055), r, 0.05)])); o.position.set(p[0], p[1], p[2]); return o; };
    const put = (o, p) => o.position.set(p[0], p[1], p[2]);
    // foot plate: steel tray, rubber face and flush grip strips; p = middle of the surface the feet stand on
    const tread = (p, deg, L, W) => group(slab(add(p, mul(nrm(deg), -0.004)), deg, L, W, 0.03, MAT.frame, 0.008), slab(add(p, mul(nrm(deg), 0.001)), deg, L - 0.04, W - 0.05, 0.012, MAT.rubber, 0.004), [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => slab(add(p, add(mul(dir(deg), i * L * 0.15), mul(nrm(deg), 0.0014))), deg, 0.018, W - 0.09, 0.004, MAT.light, 0.0003)));

    return {
      // 45 degree leg press. ball = height of the balls of the feet above the lower edge of the platform
      'machine-legs-press': (g) => {
        const H = [0, 0.46, 0], RAIL = 45, SOLE = 33, LOW = 0.36, EDGE = 0.096, u = dir(RAIL), v = dir(RAIL - 90), k = dir(SOLE), t = dir(SOLE + 90), up = g.ball || 0.3;
        const P = (s, d, x) => add([x || 0, 0, 0], add(H, add(mul(u, s), mul(v, d)))), B = (s, d) => add(H, add(mul(dir(149), s), mul(dir(239), d))); const top = P(1.34, LOW); const o = group();
        const seat = add(H, mul(nrm(38), -0.086));
        o.add(slab(B(0.245, 0.081), -31, 0.71, 0.34, 0.07), slab(B(0.715, -0.001), -28, 0.19, 0.24, 0.06), beam(B(0.55, 0.13), B(0.74, 0.04), 0.045), slab(add(seat, mul(dir(38), 0.055)), 38, 0.24, 0.36, 0.07));
        for (const s of [1, -1]) o.add(beam([s * 0.25, 0.03, -0.62], [s * 0.25, 0.03, top[2] + 0.12], 0.055), beam(P(0.02, LOW, s * 0.25), X(top, s * 0.25), 0.055), rod(P(0.12, LOW - 0.045, s * 0.25), P(1.3, LOW - 0.045, s * 0.25)), beam(X(top, s * 0.25), [s * 0.25, 0.03, top[2]], 0.055));
        o.add(beam([-0.25, 0.03, -0.62], [0.25, 0.03, -0.62], 0.055), beam([-0.25, 0.03, top[2] + 0.1], [0.25, 0.03, top[2] + 0.1], 0.055), beam([-0.25, top[1], top[2]], [0.25, top[1], top[2]], 0.055), beam([0, 0.03, -0.62], B(0.5, 0.18), 0.05), beam([-0.25, 0.03, 0.06], [0.25, 0.03, 0.06], 0.055), beam([0, 0.03, 0.06], add(seat, mul(nrm(38), -0.08)), 0.06));
        for (const s of [1, -1]) { const p = [s * 0.31, 0.53, 0.13], q = dir(72); o.add(tube(add(p, mul(q, -0.075)), add(p, mul(q, 0.075)), 0.0165, MAT.grip), tube(add(p, mul(q, -0.068)), P(0.14, LOW - 0.02, s * 0.25), 0.014, MAT.chrome)); }
        // the sled: platform, struts to the blocks on the rails, plates on an axle at the bend of the upper struts
        const sled = group(tread(mul(t, 0.25), SOLE + 90, 0.5, 0.6));
        const low = LOW - EDGE - 0.045, E = (s, x) => X(add(mul(u, s), mul(v, low)), x), axle = add(mul(t, 0.2), mul(k, 0.2));
        for (const s of [1, -1]) sled.add(beam(E(0.0, s * 0.25), E(0.22, s * 0.25), 0.07, MAT.light), beam(X(add(mul(t, 0.08), mul(k, 0.02)), s * 0.25), E(0.04, s * 0.25), 0.045), beam(X(add(mul(t, 0.42), mul(k, 0.02)), s * 0.25), X(axle, s * 0.25), 0.045), beam(X(add(axle, mul(u, 0.01)), s * 0.25), E(0.19, s * 0.25), 0.045));
        sled.add(discs(axle, 0.36, 0.2)); o.add(sled);
        return { obj: o, update: (st) => { const b = mul(add(st.side.L.soleW, st.side.R.soleW), 0.5); put(sled, P(dot(sub(X(b, 0), H), u) - up * dot(t, u), EDGE)); } };
      },
      // hack squat: the pads ride on rails behind the lifter, the foot plate is fixed
      'machine-legs-hack': () => {
        const RAIL = 125, PLATE = 20, H0 = [0, 0.5765, 0.02], F = [0, 0.20, 0.385], r = dir(RAIL), b = dir(RAIL + 90); const P = (s, d, x) => add([x || 0, 0, 0], add(H0, add(mul(r, s), mul(b, d)))); const o = group();
        const top = P(1.33, 0.25), low = P(-0.52, 0.25);
        for (const s of [1, -1]) o.add(beam(X(low, s * 0.24), X(top, s * 0.24), 0.06), rod(P(-0.4, 0.20, s * 0.24), P(1.28, 0.20, s * 0.24)), beam(X(top, s * 0.24), [s * 0.24, 0.03, top[2]], 0.055), beam([s * 0.24, 0.03, top[2] - 0.06], [s * 0.24, 0.03, 0.70], 0.055));
        o.add(beam([-0.24, 0.03, top[2]], [0.24, 0.03, top[2]], 0.055), beam([-0.24, 0.03, 0.68], [0.24, 0.03, 0.68], 0.055), beam([-0.24, top[1], top[2]], [0.24, top[1], top[2]], 0.055));
        const pl = add(F, mul(dir(PLATE), 0.09)); o.add(tread(pl, PLATE, 0.56, 0.62));
        for (const s of [1, -1]) o.add(beam(X(add(pl, add(mul(dir(PLATE), 0.2), mul(nrm(PLATE), -0.03))), s * 0.24), [s * 0.24, 0.03, 0.66], 0.045));
        const sled = group(); const S = (s, d, x) => add([x || 0, 0, 0], add(mul(r, s), mul(b, d)));
        sled.add(slab(S(0.245, 0.082), RAIL - 180, 0.71, 0.34, 0.07), slab(S(0.72, 0.014), RAIL - 180, 0.19, 0.22, 0.06), beam(S(0.55, 0.13), S(0.74, 0.08), 0.045));
        for (const s of [1, -1]) sled.add(beam(S(0.0, 0.205, s * 0.24), S(0.55, 0.205, s * 0.24), 0.075, MAT.light), soft(pad(S(0.572, -0.022, s * 0.148), [0.11, 0.075, 0.21], [RAIL - 90 - 70, 0, 0])), beam(S(0.5, 0.18, s * 0.16), S(0.585, 0.06, s * 0.16), 0.04), tube(S(0.585, -0.09, s * 0.16), S(0.655, -0.12, s * 0.29), 0.013, MAT.chrome), tube(S(0.647, -0.105, s * 0.29), S(0.70, -0.285, s * 0.29), 0.0165, MAT.grip));
        sled.add(beam(S(0.08, 0.185, -0.24), S(0.08, 0.185, 0.24), 0.05), beam(S(0.48, 0.185, -0.24), S(0.48, 0.185, 0.24), 0.05), discs(S(0.26, 0.21), 0.34, 0.19)); o.add(sled);
        return { obj: o, update: (st) => { const h = mul(add(st.side.L.hipW, st.side.R.hipW), 0.5); put(sled, P(dot(sub(X(h, 0), H0), r), 0)); } };
      },
      // seat and frame shared by leg extension and seated leg curl; lap = height of the thigh pad
      'machine-legs-chair': (g) => {
        const H = [0, 0.60, 0], REC = 90 + (g.recline || 14), end = g.front || 0.34; const o = group(); const back = add(H, mul(dir(REC + 90), 0.079));
        o.add(slab([0, H[1] - 0.095 + (end - 0.14) / 2 * 0.105, (end - 0.14) / 2], 6, end + 0.14, 0.38, 0.07), slab(add(back, mul(dir(REC), 0.31)), REC - 180, 0.60, 0.34, 0.07));
        o.add(beam([0, 0.41, -0.2], [0, 0.42, 0.2], 0.06), beam([0, 0.03, 0.10], [0, 0.435, 0.10], 0.07), beam([0, 0.03, -0.26], add(add(back, mul(dir(REC), 0.45)), mul(dir(REC + 90), 0.09)), 0.055), beam([0, 0.03, -0.30], [0, 0.03, 0.30], 0.06), beam([-0.28, 0.03, -0.28], [0.28, 0.03, -0.28], 0.06), beam([-0.28, 0.03, 0.26], [0.28, 0.03, 0.26], 0.06));
        // the thigh pad hangs on the weight tower, clear of the lever
        if (g.lap) { const c = [0, g.lap, 0.30]; o.add(tube(X(c, -0.24), X(c, 0.21), 0.05, MAT.pad), tube(X(c, -0.27), X(c, 0.225), 0.014, MAT.chrome), beam(X(c, -0.25), [-0.58, g.lap, 0.29], 0.04)); for (const s of [1, -1]) o.add(tube([s * 0.1, g.lap + 0.045, 0.30], [s * 0.1, g.lap + 0.19, 0.315], 0.0165, MAT.grip)); }
        else for (const s of [1, -1]) o.add(tube([s * 0.27, 0.52, -0.05], [s * 0.27, 0.52, 0.12], 0.0165, MAT.grip), path([[0, 0.415, 0.11], [s * 0.27, 0.415, 0.14], [s * 0.27, 0.52, 0.14], [s * 0.27, 0.52, 0.11]], 0.012, MAT.chrome));
        return { obj: o };
      },
      // lever arm that turns with the knees: roller on the shins, cam on the far side, and a weight stack that rises with it.
      // rest = angle of the arm at which the stack is down
      'machine-legs-lever': (g) => {
        // side by side from the leg outwards: lever, post, cam, weight tower, so that the lever swings past its post
        const [py, pz] = g.pivot, x = -0.245, post = -0.3, cam = -0.345, r = 0.052, back = g.side === 'back', th = back ? 0.044 : 0.027, CAM = 0.115, w = back ? -1 : 1, q = pz + w * (CAM - 0.04); const o = group(), arm = group();
        o.add(beam([post, 0.03, pz], [post, py + 0.03, pz], 0.055), beam([post, 0.03, pz - 0.25], [post, 0.03, pz + 0.25], 0.055), disc([cam, py, pz], [1, 0, 0], CAM, 0.022, MAT.light), tube([cam - 0.022, py, pz], [x + 0.03, py, pz], 0.02, MAT.chrome), disc([x + 0.032, py, pz], [1, 0, 0], 0.038, 0.02, MAT.light));
        // cable from the cam to a floor pulley
        o.add(tube([cam, 0.1, pz + w * CAM], [cam, py, pz + w * CAM], 0.0035, MAT.cable), disc([cam, 0.1, q], [1, 0, 0], 0.04, 0.02, MAT.light), tube([cam - 0.015, 0.1, q], [post, 0.1, q], 0.008, MAT.chrome), beam([post, 0.04, q], [post, 0.12, q], 0.03));
        const roll = group(tube([-0.222, 0, 0], [0.222, 0, 0], r, MAT.pad), tube([x, 0, 0], [0.237, 0, 0], 0.016, MAT.chrome)); const bar = beam([0, -0.05, 0], [0, 1, 0], 0.045); arm.add(bar); put(arm, [x, py, pz]); o.add(roll, arm);
        const tx = -0.58, h = g.height || 1.35, slice = (i) => pad([tx, 0.11 + i * 0.05, pz], [0.1, 0.044, 0.22], null, MAT.plate, 0.004); const lifted = group([7, 8, 9, 10, 11].map(slice), tube([tx, 0.12, pz], [tx, 0.70, pz], 0.008, MAT.chrome)), cord = line(0.004);
        o.add(group(both((s) => [beam([tx, 0, pz + s * 0.15], [tx, h, pz + s * 0.15], 0.05), tube([tx, 0.08, pz + s * 0.06], [tx, h, pz + s * 0.06], 0.009, MAT.chrome)]), [0, 1, 2, 3, 4, 5, 6].map(slice)), beam([tx, h, pz - 0.175], [tx, h, pz + 0.175], 0.05), beam([tx, 0.025, pz - 0.25], [tx, 0.025, pz + 0.25], 0.06), beam([tx, 0.025, pz], [post, 0.025, pz], 0.05), lifted, cord);
        return { obj: o, update: (st) => {
          const c = [0, 0, 0]; for (const s of ['L', 'R']) { const a = st.side[s], ax = unit(sub(a.ankleW, a.kneeW)); const f = unit(sub(st.carry('shinA' + s, add(st.rig.J['shinA' + s], [0, 0, 1])), a.kneeW)); const n = unit(sub(f, mul(ax, dot(f, ax)))); const p = add(add(a.kneeW, mul(sub(a.ankleW, a.kneeW), g.along)), mul(n, (back ? -1 : 1) * (th + r))); c[1] += p[1] / 2; c[2] += p[2] / 2; }
          put(roll, c); const d = [c[1] - py, c[2] - pz], len = Math.hypot(...d), ang = Math.atan2(d[0], d[1]) / D; bar.scale.y = len; bar.position.y = len / 2; arm.rotation.x = (90 - ang) * D;
          const turn = Math.abs(((ang - g.rest + 540) % 360) - 180); lifted.position.y = turn * D * CAM; cord.userData.set([tx, 0.68 + lifted.position.y, pz], [tx, h, pz]);
        } };
      },
      // lying leg curl bench: chest pad and thigh pad meet at the hips
      'machine-legs-bench': () => {
        const o = group();
        o.add(slab([0, 0.63, 0.265], -5, 0.62, 0.36, 0.07), slab([0, 0.63, -0.175], 10, 0.32, 0.36, 0.07));
        o.add(beam([0, 0.03, 0.42], [0, 0.55, 0.42], 0.06), beam([0, 0.03, -0.12], [0, 0.55, -0.12], 0.06), beam([0, 0.545, -0.25], [0, 0.545, 0.5], 0.05), beam([0, 0.03, -0.4], [0, 0.03, 0.62], 0.06), beam([-0.26, 0.03, 0.60], [0.26, 0.03, 0.60], 0.06), beam([-0.26, 0.03, -0.38], [0.26, 0.03, -0.38], 0.06));
        for (const s of [1, -1]) o.add(tube([s * 0.22, 0.48, 0.755], [s * 0.22, 0.63, 0.77], 0.0165, MAT.grip), path([[0, 0.53, 0.48], [s * 0.22, 0.455, 0.74], [s * 0.22, 0.485, 0.7555]], 0.013, MAT.chrome));
        return { obj: o };
      },
    };
  })(),
});

export const MOVES = {
  'leg-press': {
    view: [252, 9], tempo: [2.1, 0.2, 1.4, 0.35], guide: ['kneeR'], gear: [{ type: 'machine-legs-press', ball: 0.3 }], fit: [[-0.44, 1.32, 0.95], [-0.44, 1.49, 0.78]],
    base: { hips: [0, 0.46, 0], rot: [-62, 0, 0], spine: [6, 0, 0], neck: [12, 0, 0], shrug: [-4, -4], arms: { grip: [0.31, 0.53, 0.13], thumb: [0, 0.951, 0.309], elbow: [1, -0.75, -0.3], curl: 0.85 }, legs: { pitch: -124.32, yaw: -17.94, roll: -14.97, knee: [0.25, 1, -0.8] } },
    // the keys are spaced by equal knee angles, not by equal sled travel: the knees slow down before they are straight instead of snapping into the lockout
    keys: [{ legs: { foot: [0.14, 1.174, 0.636] } }, { legs: { foot: [0.14, 1.1317, 0.5937] } }, { legs: { foot: [0.14, 1.0538, 0.5158] } }, { legs: { foot: [0.14, 0.9443, 0.4063] } }],
    wrong: { text: 'Hips roll off the pad and the lower back rounds', guide: ['spine'], keys: [{ legs: { foot: [0.14, 1.174, 0.636] } }, { legs: { foot: [0.14, 1.1205, 0.5825] } }, { hips: [0, 0.478, 0.0046], rot: [-68, 0, 0], spine: [12, 0, 0], legs: { foot: [0.14, 1.0288, 0.4908] } }, { hips: [0, 0.55, 0.0228], rot: [-92, 0, 0], spine: [36, 0, 0], legs: { foot: [0.14, 0.9311, 0.3931] } }] },
  },
  'leg-press-calf-raise': {
    view: [252, 7], tempo: [1.2, 0.7, 2.3, 0.8], guide: ['ankleR'], gear: [{ type: 'machine-legs-press', ball: 0.045 }], fit: [[-0.44, 1.4, 1.03], [-0.44, 1.57, 0.86]],
    base: { hips: [0, 0.46, 0], rot: [-62, 0, 0], spine: [6, 0, 0], neck: [12, 0, 0], shrug: [-4, -4], arms: { grip: [0.31, 0.53, 0.13], thumb: [0, 0.951, 0.309], elbow: [1, -0.75, -0.3], curl: 0.85 }, legs: { at: 'ankle', yaw: 0, knee: [0.1, 1, -0.8] } },
    keys: [{ legs: { foot: [0.125, 0.9291, 0.758], pitch: -142, toes: 19 } }, { legs: { foot: [0.125, 0.9474, 0.7463], pitch: -126, toes: 3 } }, { legs: { foot: [0.125, 0.9815, 0.723], pitch: -106, toes: -17 } }, { legs: { foot: [0.125, 1.0206, 0.693], pitch: -87, toes: -36 } }], // solved so that the ball of the foot never slides and the knee stays at 9 degrees
    wrong: { text: 'Knees bend and push instead of the ankles', guide: ['kneeR'], keys: [{ legs: { foot: [0.125, 0.8873, 0.6886], pitch: -127, toes: 4 } }, { legs: { foot: [0.125, 0.9326, 0.7242], pitch: -123, toes: 0 } }, { legs: { foot: [0.125, 0.9581, 0.7392], pitch: -119, toes: -4 } }] },
  },
  'hack-squat': {
    view: [54, 8], tempo: [2.1, 0.2, 1.4, 0.4], guide: ['kneeL'], gear: [{ type: 'machine-legs-hack' }], fit: [[-0.28, 0.28, 0.62], [0.28, 0.12, 0.5]],
    base: { rot: [-37.5, 0, 0], spine: [4, 0, 0], neck: [6, 0, 0], arms: { thumb: [0, -0.31, -0.95], elbow: [0.8, -0.6, 0.4], curl: 0.85 }, legs: { foot: [0.18, 0.20, 0.385], pitch: -19.29, yaw: 15.92, roll: 5.38, knee: [0.4, 0.6, 1] } },
    keys: [{ hips: [0, 0.9322, -0.2291], arms: { grip: [0.29, 1.5957, -0.4495] } }, { hips: [0, 0.8723, -0.1871], arms: { grip: [0.29, 1.5358, -0.4075] } }, { hips: [0, 0.7457, -0.0985], arms: { grip: [0.29, 1.4092, -0.3189] } }, { hips: [0, 0.563, 0.0294], arms: { grip: [0.29, 1.2265, -0.191] } }], // equal knee angles again
    wrong: { text: 'Heels lift and the knees cave in', guide: ['kneeL'], base: { legs: { foot: [0.2102, 0.2487, 0.5187], at: 'ball', toes: -20 } }, keys: [{ hips: [0, 0.9322, -0.2291], arms: { grip: [0.29, 1.5957, -0.4495] } }, { hips: [0, 0.8749, -0.189], arms: { grip: [0.29, 1.5384, -0.4094] }, legs: { knee: [0.3, 0.6, 1] } }, { hips: [0, 0.7664, -0.113], arms: { grip: [0.29, 1.4299, -0.3334] }, legs: { knee: [0.14, 0.6, 1], pitch: -10 } }, { hips: [0, 0.5992, 0.004], arms: { grip: [0.29, 1.2627, -0.2164] }, legs: { knee: [-0.02, 0.6, 1], pitch: 8 } }] },
  },
  'leg-extension': {
    view: [58, 9], tempo: [1.3, 0.45, 2.1, 0.25], guide: ['kneeL'], gear: [{ type: 'machine-legs-chair', recline: 14, front: 0.32 }, { type: 'machine-legs-lever', pivot: [0.638, 0.438], side: 'front', along: 0.82, rest: -90 }],
    base: { hips: [0, 0.60, 0], rot: [-16, 0, 0], spine: [6, 0, 0], neck: [6, 0, 0], arms: { grip: [0.27, 0.52, 0.035], thumb: [0, 0.1, 1], elbow: [0.5, 0, -1], curl: 0.85 }, legs: { dir: [0.03, 0.0875, 1], knee: [0, 1, 0], ankle: 5 } },
    keys: [{ legs: { bend: 104 } }, { legs: { bend: 54 } }, { legs: { bend: 4 } }],
    wrong: { text: 'Hips lift off the seat, knees never fully straighten', keys: [{ legs: { bend: 104 } }, { hips: [0, 0.626, -0.0022], rot: [-18.4, 0, 0], spine: [10, 0, 0], legs: { bend: 73, dir: [0.03, 0.0272, 0.9992] } }, { hips: [0, 0.665, -0.0016], rot: [-22, 0, 0], spine: [16, 0, 0], legs: { bend: 42, dir: [0.03, -0.0613, 0.9977] } }] },
  },
  'seated-leg-curl': {
    view: [62, 5], tempo: [1.3, 0.4, 2.1, 0.25], guide: ['kneeL'], gear: [{ type: 'machine-legs-chair', recline: 12, front: 0.25, lap: 0.766 }, { type: 'machine-legs-lever', pivot: [0.638, 0.438], side: 'back', along: 0.80, rest: -12 }],
    base: { hips: [0, 0.60, 0], rot: [-14, 0, 0], spine: [6, 0, 0], neck: [6, 0, 0], arms: { grip: [0.10, 0.89, 0.308], thumb: [0, 1, 0.1], elbow: [0.6, -1, -0.3], curl: 0.85 }, legs: { dir: [0.03, 0.0875, 1], knee: [0, 1, 0], ankle: -5 } },
    keys: [{ legs: { bend: 8 } }, { legs: { bend: 58 } }, { legs: { bend: 108 } }],
    wrong: { text: 'Leaning forward and only curling halfway', guide: ['spine'], keys: [{ legs: { bend: 38 } }, { rot: [-3, 0, 0], spine: [11, 0, 0], legs: { bend: 60 } }, { rot: [8, 0, 0], spine: [16, 0, 0], legs: { bend: 82 } }] },
  },
  'lying-leg-curl': {
    view: [76, 16], tempo: [1.3, 0.35, 2.2, 0.25], guide: ['kneeL'], gear: [{ type: 'machine-legs-bench' }, { type: 'machine-legs-lever', pivot: [0.704, -0.434], side: 'back', along: 0.80, rest: 174, height: 1.4 }],
    base: { hips: [0, 0.78, 0], rot: [94, 0, 0], spine: [-2, 0, 0], neck: [-14, 0, 0], arms: { grip: [0.22, 0.56, 0.763], thumb: [0, 1, 0.1], elbow: [0.5, -1, -0.3], curl: 0.85 }, legs: { dir: [0.03, -0.175, -1], knee: [0, -1, 0], ankle: 5 } },
    keys: [{ legs: { bend: 5 } }, { legs: { bend: 61.5 } }, { legs: { bend: 118 } }],
    wrong: { text: 'Hips rise off the pad, lower back takes over', guide: ['spine'], keys: [{ legs: { bend: 5 } }, { hips: [0, 0.816, -0.0081], rot: [102, 0, 0], spine: [-9.2, 0, 0], legs: { bend: 52, dir: [0.03, -0.2542, -0.9667] } }, { hips: [0, 0.87, -0.0261], rot: [114, 0, 0], spine: [-20, 0, 0], legs: { bend: 100, dir: [0.03, -0.3768, -0.9258] } }] },
  },
};
