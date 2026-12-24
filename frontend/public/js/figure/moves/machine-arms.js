/* Machines for the arms and the trunk, plus chin-up and dip. */
import { T, MAT, mesh, group, tube, beam, path, ball, pad, disc, line, at, qrot, register } from '../gear.js';

register({
  ...(() => {
    const D = Math.PI / 180, both = (f) => [f(1), f(-1)], mid = (st, k, i) => (st.side.L[k][i] + st.side.R[k][i]) / 2;
    // upholstered slab in the side plane: p = middle of its face, look = where the face points (0 = forward, 90 = up)
    const slab = (p, look, L, W, th, m, round) => pad([p[0], p[1] - Math.sin(look * D) * th / 2, p[2] - Math.cos(look * D) * th / 2], [W, th, L], [90 - look, 0, 0], m, round);
    // upholstered plate cut to an outline: its right half as [x, up the slope, corner radius], mirrored; p and look as for slab
    const cut = (half, p, look, th) => {
      const q = [...half, ...half.map(([x, y, r]) => [-x, y, r]).reverse()], n = q.length, s = new T.Shape(), bv = th * 0.32;
      q.forEach(([x, y, r], i) => { const to = ([a, b]) => { const k = Math.min(0.5, r / Math.hypot(a - x, b - y)); return [x + (a - x) * k, y + (b - y) * k]; }; s[i ? 'lineTo' : 'moveTo'](...to(q[(i + n - 1) % n])); s.quadraticCurveTo(x, y, ...to(q[(i + 1) % n])); });
      const geo = new T.ExtrudeGeometry(s, { depth: th - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 4, curveSegments: 8 }); geo.translate(0, 0, bv - th); const o = mesh(geo, MAT.pad); o.position.set(...p); o.rotation.x = -look * D; return o;
    };
    // weight stack: lift(h) raises the loaded plates on their cord
    const stack = (x, z, turn, h) => {
      const slice = (i) => pad([0, 0.11 + i * 0.05, 0], [0.22, 0.044, 0.1], null, MAT.plate, 0.004); const up = group([6, 7, 8, 9, 10].map(slice), tube([0, 0.12, 0], [0, 0.68, 0], 0.008, MAT.chrome)), cord = line(0.004);
      const o = group(both((s) => [beam([s * 0.15, 0, 0], [s * 0.15, h, 0], 0.05), tube([s * 0.06, 0.08, 0], [s * 0.06, h, 0], 0.009, MAT.chrome)]), [0, 1, 2, 3, 4, 5].map(slice), beam([-0.175, h, 0], [0.175, h, 0], 0.05), beam([-0.25, 0.025, 0], [0.25, 0.025, 0], 0.06), up, cord);
      o.position.set(x, 0, z); o.rotation.y = turn * D; return { o, lift: (y) => { up.position.y = y; cord.userData.set([0, 0.66 + y, 0], [0, h, 0]); } };
    };
    // lever that swings about the x axis through p: 0 degrees = forward, 90 = up; its parts are drawn along +z
    const lever = (p, ...kids) => { const o = group(...kids); o.position.set(p[0], p[1], p[2]); return { o, turn: (deg) => { o.rotation.x = -deg * D; } }; };
    // parts between the light and the lifter must not draw stripes on the working muscles
    const calm = (o) => { o.traverse((m) => { m.castShadow = false; }); return o; };
    const aim = (p, y, z) => Math.atan2(y - p[1], z - p[2]) / D;

    return {
      // two parallel bars that stick out of a frame behind the lifter: height of the bars, x = half their distance
      'machine-arms-dipbars': (g) => {
        const y = g.height, x = g.x, z = -0.84; const o = group(both((s) => [
          tube([s * x, y, z], [s * x, y, 0.14], 0.021, MAT.light), tube([s * x, y, 0.135], [s * x, y, 0.16], 0.024, MAT.rubber),
          beam([s * x, 0.03, z], [s * x, y + 0.32, z], 0.06), beam([s * x, y - 0.42, z], [s * x, y - 0.01, z + 0.36], 0.04), beam([s * x, 0.03, z - 0.2], [s * x, 0.03, 0.42], 0.06),
        ]), beam([-x, y + 0.32, z], [x, y + 0.32, z], 0.06), beam([-x - 0.03, 0.03, 0.42], [x + 0.03, 0.03, 0.42], 0.06), beam([-x, 0.03, z], [x, 0.03, z], 0.06));
        return { obj: o };
      },
      // pull-up tower with a knee pad that rides on rails; the stack sinks as the pad helps the lifter up
      'machine-arms-assist': (g) => {
        const H = g.height, X = 0.28, Z = 0.74; const st0 = stack(0, Z + 0.06, 180, 1.45);
        const sled = group(slab([0, 0, -0.11], 90, 0.42, 0.42, 0.075), beam([0, -0.095, -0.24], [0, -0.095, 0.60], 0.06), beam([0, -0.12, 0.20], [0, -0.24, 0.58], 0.045), pad([0, -0.12, 0.60], [0.22, 0.30, 0.05], null, MAT.light, 0.01));
        const o = group(both((s) => [
          beam([s * X, 0, Z], [s * X, H + 0.10, Z], 0.06), beam([s * X, H + 0.07, Z], [s * X, H + 0.07, -0.02], 0.05), beam([s * X, H + 0.06, 0], [s * X, H, 0], 0.03), beam([s * X, 0.03, Z + 0.2], [s * X, 0.03, -0.44], 0.06), tube([s * 0.07, 0.05, 0.62], [s * 0.07, 1.62, 0.62], 0.012, MAT.chrome),
          tube([s * 0.31, H - 0.0017, 0], [s * 0.53, H - 0.039, 0], 0.0185, MAT.grip), beam([s * X, 0.03, 0.06], [s * X, 0.30, 0.06], 0.045), pad([s * (X + 0.08), 0.31, 0.06], [0.22, 0.03, 0.20], null, MAT.rubber, 0.008),
        ]), path([[-0.54, H - 0.041, 0], [-0.30, H, 0], [0.30, H, 0], [0.54, H - 0.041, 0]], 0.0165, MAT.chrome), beam([-X, H + 0.07, Z], [X, H + 0.07, Z], 0.06), beam([-X, 0.03, -0.42], [X, 0.03, -0.42], 0.05), beam([-X, 0.05, 0.62], [X, 0.05, 0.62], 0.05), beam([-X, 1.62, 0.64], [X, 1.62, 0.64], 0.05), st0.o, sled);
        return { obj: o, update: (st) => { const y = mid(st, 'kneeW', 1) - 0.045; sled.position.y = y; st0.lift(Math.max(0, g.top - y)); } };
      },
      // seated dip: both handles sit on one lever that pivots behind the seat; the grips are tilted up on it so that the wrists stay straight
      'machine-arms-dip': (g) => {
        const P = [0, g.pivot[0], g.pivot[1]], R = g.reach, X = g.x, z = P[2], st0 = stack(0, z - 0.22, 0, 1.4), back = (s, d) => [s * X, -d * Math.sin(g.tilt * D), R - d * Math.cos(g.tilt * D)];
        const arm = lever(P, both((s) => [beam([s * X, 0, 0], back(s, 0.17), 0.045), tube(back(s, 0.17), back(s, 0.07), 0.014, MAT.chrome), tube(back(s, 0.075), back(s, -0.075), 0.0175, MAT.grip), disc([s * X, 0, 0], [1, 0, 0], 0.045, 0.062, MAT.light)]), tube([-X, 0, 0], [X, 0, 0], 0.02, MAT.chrome), disc([0, 0, 0], [1, 0, 0], 0.09, 0.03, MAT.light));
        const o = group(slab([0, 0.492, 0.07], 90, 0.40, 0.36, 0.07), slab([0, 0.86, -0.112], 6.7, 0.62, 0.30, 0.07), beam([0, 0.03, 0.08], [0, 0.44, 0.08], 0.07), beam([0, 0.40, 0.08], [0, 0.44, -0.24], 0.06), beam([0, 0.03, -0.30], [0, 1.02, -0.22], 0.06), beam([0, 0.03, z - 0.22], [0, 0.03, 0.30], 0.06), beam([-0.26, 0.03, 0.28], [0.26, 0.03, 0.28], 0.06), both((s) => beam([s * 0.17, 0.03, z], [s * 0.17, P[1], z], 0.055)), beam([-0.2, 0.03, z], [0.2, 0.03, z], 0.06), st0.o, arm.o);
        return { obj: o, update: (st) => { const a = aim(P, mid(st, 'gripW', 1), mid(st, 'gripW', 2)); arm.turn(a); st0.lift(Math.max(0, (g.rest - a) * D * 0.4)); } };
      },
      // preacher curl: sloped arm pad with a cut-out for the chest, its horns reach up to the armpits; the lever on the far side turns with the elbows
      'machine-arms-preacher': (g) => {
        const P = [-0.34, g.pivot[0], g.pivot[1]], y = P[1], z = P[2], R = g.reach, st0 = stack(-0.62, z, 90, 1.35), c = [Math.cos(g.slope * D), Math.sin(g.slope * D)];
        const arm = lever(P, beam([0.03, 0, -0.05], [0.03, 0, R], 0.04), tube([0.03, 0, R], [0.62, 0, R], 0.0145, MAT.chrome), both((s) => tube([0.34 + s * 0.20 - 0.07, 0, R], [0.34 + s * 0.20 + 0.07, 0, R], 0.0175, MAT.grip)), disc([0.0, 0, 0], [1, 0, 0], 0.045, 0.07, MAT.light));
        const o = group(slab([0, 0.492, z - 0.333], 90, 0.34, 0.34, 0.07), beam([0, 0.03, z - 0.333], [0, 0.44, z - 0.333], 0.07), cut([[0.285, -0.045, 0.03], [0.285, 0.215, 0.03], [0.182, 0.215, 0.02], [0.142, 0.174, 0.03], [0.08, 0.139, 0.03]], [0, y - 0.031 * c[0], z - 0.031 * c[1]], 90 - g.slope, 0.06),
          beam([0, 0.03, z + 0.07], [0, y - 0.11, z - 0.02], 0.06), beam([-0.40, y - 0.125, z], [0.20, y - 0.125, z], 0.05), beam([-0.40, 0.03, z], [-0.40, y, z], 0.055), disc([-0.45, y, z], [1, 0, 0], 0.115, 0.022, MAT.light), tube([-0.48, y, z], [-0.32, y, z], 0.02, MAT.chrome), beam([0, 0.03, z - 0.60], [0, 0.03, z + 0.12], 0.06), beam([-0.24, 0.03, z - 0.58], [0.24, 0.03, z - 0.58], 0.06), beam([-0.62, 0.03, z], [0.24, 0.03, z], 0.06), st0.o, arm.o);
        return { obj: o, update: (st) => { const a = aim(P, mid(st, 'gripW', 1), mid(st, 'gripW', 2)); arm.turn(a); st0.lift(Math.max(0, (a - g.rest) * D * 0.115)); } };
      },
      // triceps extension: the upper arms rest on two pads in front of the shoulders; one lever on the far side carries both handles on a crossbar that passes behind the head
      'machine-arms-triceps': (g) => {
        const P = [0, g.pivot[0], g.pivot[1]], y = P[1], z = P[2], R = g.reach, X = -0.31, st0 = stack(-0.64, z, 90, 1.45), look = 90 + g.slope, c = [Math.sin(look * D), Math.cos(look * D)], on = (s, x) => [x, y - c[1] * s - c[0] * 0.05, z + c[0] * s - c[1] * 0.05];
        const arm = lever(P, path([[X, 0, 0], [X, -0.07, 0.10], [X, -0.10, R - 0.06], [X, -0.10, R + 0.10], [g.x, -0.10, R + 0.10], [g.x, -0.10, R + 0.03], [g.x, -0.07, R]], 0.0145, MAT.light), path([[-g.x, -0.10, R + 0.10], [-g.x, -0.10, R + 0.03], [-g.x, -0.07, R]], 0.0145, MAT.light), both((s) => tube([s * g.x, -0.075, R], [s * g.x, 0.075, R], 0.0175, MAT.grip)), disc([X, 0, 0], [1, 0, 0], 0.04, 0.05, MAT.light));
        const o = group(slab([0, 0.492, 0.05], 90, 0.36, 0.34, 0.07), slab([0, 0.84, -0.106], 5.5, 0.60, 0.30, 0.07), beam([0, 0.03, 0.05], [0, 0.44, 0.05], 0.07), beam([0, 0.40, 0.05], [0, 0.44, -0.22], 0.06), beam([0, 0.03, -0.30], [0, 1.02, -0.20], 0.06), beam([0, 0.03, -0.36], [0, 0.03, 0.30], 0.06), beam([-0.24, 0.03, -0.34], [0.24, 0.03, -0.34], 0.06),
          calm(group(both((s) => [slab(on(-0.065, s * 0.21), look, 0.14, 0.15, 0.055), beam([s * 0.21, y - 0.18, z + 0.02], [s * 0.21, y - 0.11, z - 0.005], 0.04)]), beam([-0.42, y - 0.19, z + 0.02], [0.235, y - 0.19, z + 0.02], 0.05))), beam([-0.40, 0.03, z], [-0.40, y + 0.03, z], 0.055), disc([-0.45, y, z], [1, 0, 0], 0.115, 0.022, MAT.light), tube([-0.48, y, z], [X, y, z], 0.018, MAT.chrome), beam([-0.64, 0.03, z], [0.10, 0.03, z], 0.06), st0.o, calm(arm.o));
        return { obj: o, update: (st) => { const a = aim(P, mid(st, 'gripW', 1), mid(st, 'gripW', 2)); arm.turn(a); st0.lift(Math.max(0, (g.rest - a) * D * 0.115)); } };
      },
      // ab crunch: padded harness over the shoulders on a lever that pivots at the bottom of the ribs
      'machine-arms-crunch': (g) => {
        const P = [-0.33, g.pivot[0], g.pivot[1]], st0 = stack(-0.62, P[2], 90, 1.4), F = MAT.frame, L = [line(0.021, F), line(0.021, F)], [gx, gy, gz] = [g.grip[0], g.grip[1] + 1.36, g.grip[2] + 0.02];
        const yoke = group(tube([-gx, gy + 0.03, -0.165], [gx, gy + 0.03, -0.165], 0.02, F), slab([0, 1.40, -0.092], 0, 0.15, 0.30, 0.05), beam([0, 1.36, -0.15], [0, gy + 0.03, -0.165], 0.04), both((s) => [
          path([[s * 0.125, gy + 0.03, -0.165], [s * 0.125, 1.535, -0.09], [s * 0.125, 1.55, -0.01]], 0.017, F), path([[s * 0.125, 1.531, -0.052], [s * 0.125, 1.548, 0.017], [s * 0.127, 1.519, 0.075], [s * 0.128, 1.46, 0.125], [s * 0.128, 1.385, 0.154]], 0.034, MAT.pad), ball([s * 0.125, 1.531, -0.052], 0.034, MAT.pad), ball([s * 0.128, 1.385, 0.154], 0.034, MAT.pad),
          path([[s * gx, gy + 0.03, -0.165], [s * gx, gy + 0.03, gz - 0.09], [s * gx, gy + 0.02, gz - 0.05]], 0.0145, MAT.chrome), tube([s * gx, gy + 0.026, gz - 0.065], [s * gx, gy - 0.026, gz + 0.065], 0.0175, MAT.grip),
        ]));
        const o = group(slab([0, 0.499, 0.10], 90, 0.40, 0.36, 0.07), slab([0, 0.716, -0.158], 37, 0.30, 0.30, 0.07), beam([0, 0.03, 0.08], [0, 0.44, 0.08], 0.07), beam([0, 0.42, 0.12], [0, 0.44, -0.20], 0.06), beam([0, 0.42, -0.18], [0, 0.76, -0.33], 0.05), beam([0, 0.03, -0.34], [0, 0.03, 0.34], 0.06), beam([-0.24, 0.03, -0.32], [0.24, 0.03, -0.32], 0.06), beam([0, 0.42, 0.10], [0, g.foot[0], g.foot[1]], 0.045), tube([-0.27, g.foot[0], g.foot[1]], [0.27, g.foot[0], g.foot[1]], 0.05, MAT.pad), tube([-0.285, g.foot[0], g.foot[1]], [0.285, g.foot[0], g.foot[1]], 0.015, MAT.chrome),
          beam([-0.38, 0.03, P[2]], [-0.38, P[1], P[2]], 0.055), disc([-0.43, P[1], P[2]], [1, 0, 0], 0.115, 0.022, MAT.light), tube([-0.46, P[1], P[2]], [-0.19, P[1], P[2]], 0.016, MAT.chrome), beam([-0.62, 0.03, P[2]], [0, 0.03, P[2]], 0.06), st0.o, calm(yoke), ...L);
        return { obj: o, update: (st) => {
          const q = st.rig.R.spine01, j = qrot(q, st.rig.J.spine01), p = st.rig.P.spine01; at(yoke, [p[0] - j[0], p[1] - j[1], p[2] - j[2]], q); const k = st.carry('spine01', [-0.205, 1.28, -0.165]), e = st.carry('spine01', [-0.205, gy + 0.03, -0.165]), b = [-0.205, P[1], P[2]]; L[0].userData.set(b, k); L[1].userData.set(k, e);
          st0.lift(Math.max(0, (g.rest - aim(b, e[1], e[2])) * D * 0.115));
        } };
      },
      // torso rotation: chest pad and grips sit on a C-shaped arm that turns about the column under the seat, in line with the spine; it is open on the left side to step in
      'machine-arms-rotation': (g) => {
        const y = g.pad - 0.05, Z = -0.023, st0 = stack(0, -0.70, 0, 1.4);
        const yoke = group(disc([0, 0.30, 0], [0, 1, 0], 0.085, 0.07, MAT.light), beam([0, 0.30, 0], [0, 0.30, -0.325], 0.055), beam([0, 0.275, -0.30], [0, y + 0.022, -0.30], 0.05), beam([0, y, -0.30], [-0.375, y, -0.30], 0.04), beam([-0.36, y, -0.30], [-0.36, y, 0.42], 0.035), beam([-0.375, y, 0.405], [0.235, y, 0.405], 0.035),
          both((s) => tube([s * 0.21, y, 0.401], [s * 0.21, y + 0.145, 0.314], 0.0165, MAT.grip)), beam([0, y, 0.40], [0, y, 0.235], 0.035), slab([0, g.pad, 0.172], 180, 0.17, 0.30, 0.07));
        yoke.position.z = Z;
        const o = group(slab([0, 0.492, 0.05], 90, 0.38, 0.36, 0.07), beam([0, 0.03, Z], [0, 0.44, Z], 0.07), beam([0, 0.03, -0.70], [0, 0.03, 0.30], 0.06), beam([-0.24, 0.03, 0.28], [0.24, 0.03, 0.28], 0.06), beam([0, 0.42, -0.02], [0, 0.42, 0.44], 0.05), pad([0, 0.53, 0.40], [0.12, 0.16, 0.16]), both((s) => [pad([s * 0.246, 0.54, 0.35], [0.055, 0.15, 0.18]), beam([0, 0.425, 0.24], [s * 0.295, 0.425, 0.24], 0.035), beam([s * 0.29, 0.42, 0.24], [s * 0.29, 0.54, 0.31], 0.035)]), st0.o, calm(yoke));
        return { obj: o, update: (st) => { const l = st.side.L.gripW, r = st.side.R.gripW, a = Math.atan2(r[2] - l[2], l[0] - r[0]); yoke.rotation.y = a; st0.lift(Math.max(0, (a / D - g.rest) * D * 0.12)); } };
      },
    };
  })(),
});

export const MOVES = {
  'assisted-pull-up-machine': {
    view: [132, 7], tempo: [1.1, 0.35, 2.0, 0.4], guide: ['elbowL'], fit: [[0.28, 2.2, 0.74], [0, 0.45, 0]], gear: [{ type: 'machine-arms-assist', height: 2.12, top: 1.08 }],
    base: { arms: { grip: [0.40, 2.103, 0], thumb: [-1, 0.17, 0], elbow: [0.25, -1, 0.3] }, legs: { ankle: 45 } },
    keys: [
      { hips: [0, 0.982, -0.02], legs: { dir: [0.02, -1, 0.059], bend: 90 } },
      { hips: [0, 1.26, -0.06], rot: [-4, 0, 0], spine: [-6, 0, 0], neck: [-4, 0, 0], shrug: [-8, -6], legs: { dir: [0.02, -1, 0.15], bend: 95 } },
      { hips: [0, 1.55, -0.05], rot: [-9, 0, 0], spine: [-12, 0, 0], neck: [-4, 0, 0], shrug: [-14, -12], legs: { dir: [0.02, -1, 0.127], bend: 94 } }],
    wrong: { text: 'Half reps: arms never straighten, shoulders shrug', keys: [{ hips: [0, 1.13, -0.035], rot: [-1, 0, 0], neck: [-3, 0, 0], shrug: [8, 4], legs: { dir: [0.02, -1, 0.094], bend: 94 } }, { hips: [0, 1.355, -0.12], rot: [-12, 0, 0], spine: [8, 0, 0], neck: [-12, 0, 0], shrug: [20, 12], legs: { dir: [0.02, -1, 0.29], bend: 105 } }] },
  },
  'dip-machine': {
    view: [66, 9], tempo: [1.1, 0.3, 1.9, 0.3], guide: ['elbowL'], fit: [[0.17, 1.4, -0.65]], gear: [{ type: 'machine-arms-dip', pivot: [0.60, -0.43], reach: 0.46, tilt: 28, x: 0.29, rest: 7.5 }],
    base: { hips: [0, 0.60, 0], rot: [-5, 0, 0], neck: [3, 0, 0], shrug: [-8, -8], legs: { foot: [0.15, 0, 0.42], yaw: 10 }, arms: { elbow: [0.3, 0, -1], wrist: 12 } },
    keys: [{ arms: { grip: [0.29, 0.645, 0.028], thumb: [0, 0.554, 0.833] } }, { arms: { grip: [0.29, 0.542, 0.026], thumb: [0, 0.358, 0.934] } }, { arms: { grip: [0.29, 0.432, -0.002], thumb: [0, 0.115, 0.993] } }],
    wrong: { text: 'Shoulders shrug and roll forward off the pad', guide: ['spine'], base: { arms: { elbow: [0.7, 0, -1] } }, keys: [{ rot: [0, 0, 0], spine: [8, 0, 0], neck: [2, 0, 0], shrug: [16, 6], arms: { grip: [0.29, 0.645, 0.028], thumb: [0, 0.464, 0.886] } }, { rot: [4, 0, 0], spine: [20, 0, 0], neck: [-10, 0, 0], shrug: [26, 16], arms: { grip: [0.29, 0.54, 0.026], thumb: [0, 0.182, 0.983] } }] },
  },
  'machine-preacher-curl': {
    view: [55, 9], tempo: [1.1, 0.35, 2.2, 0.3], guide: ['elbowL'], gear: [{ type: 'machine-arms-preacher', pivot: [0.892, 0.293], reach: 0.357, slope: 29, rest: -30 }],
    base: { hips: [0, 0.60, -0.07], rot: [12, 0, 0], legs: { foot: [0.17, 0, 0.40], yaw: 12 }, arms: { dir: [-0.03, -0.616, 0.788], fore: [0, 1, 0.2], thumb: [1, 0, 0] } },
    keys: [{ arms: { bend: 8 } }, { arms: { bend: 126 } }],
    wrong: { text: 'Leaning back, elbows dragged off the pad', base: { arms: { grip: [0.193, 0.810, 0.6405], elbow: [0.1, -1, 0.2] } }, keys: [
      {}, { rot: [8, 0, 0], neck: [1, 0, 0], shrug: [5, 1], arms: { grip: [0.198, 0.984, 0.638] } }, { rot: [0, 0, 0], neck: [3, 0, 0], shrug: [12, 2.5], arms: { grip: [0.2, 1.135, 0.554] } }, { rot: [-9, 0, 0], neck: [5, 0, 0], shrug: [20, 4], arms: { grip: [0.2, 1.237, 0.385] } }] },
  },
  'machine-triceps-extension': {
    view: [80, 4], tempo: [1.1, 0.35, 1.9, 0.3], guide: ['elbowL'], fit: [[0, 1.75, 0.35]], gear: [{ type: 'machine-arms-triceps', pivot: [1.236, 0.253], reach: 0.356, slope: 32, x: 0.181, rest: 162 }],
    base: { hips: [0, 0.60, 0], rot: [-4, 0, 0], neck: [2, 0, 0], shrug: [-6, 0], legs: { foot: [0.15, 0, 0.42], yaw: 10 }, arms: { dir: [0, 0.53, 0.848], fore: [0, 1, -0.2] } },
    keys: [{ arms: { bend: 125, thumb: [0, -0.921, -0.391] } }, { arms: { bend: 5, thumb: [0, 0.799, -0.602] } }],
    wrong: { text: 'Back arches off the pad, short half reps', guide: ['spine'], tempo: [0.7, 0.1, 0.9, 0.15], base: { arms: { elbow: [0, -0.6, 0.8] } }, keys: [
      { rot: [-3, 0, 0], spine: [-2, 0, 0], shrug: [-4, 0], arms: { grip: [0.181, 1.543, 0.076], thumb: [0, -0.5, -0.866] } }, { rot: [5.5, 0, 0], spine: [-18, 0, 0], shrug: [2, 3], arms: { grip: [0.181, 1.589, 0.216], thumb: [0, -0.105, -0.995] } },
      { rot: [14, 0, 0], spine: [-34, 0, 0], shrug: [8, 6], arms: { grip: [0.181, 1.574, 0.363], thumb: [0, 0.309, -0.951] } }] },
  },
  'ab-crunch-machine': {
    view: [48, 8], tempo: [1.3, 0.8, 2.2, 0.3], guide: ['spine'], gear: [{ type: 'machine-arms-crunch', pivot: [0.757, -0.067], foot: [0.20, 0.44], rest: 154, grip: [0.42, 0.14, 0.13] }],
    base: { hips: [0, 0.60, 0], legs: { foot: [0.12, 0, 0.36], yaw: 6 }, arms: { in: 'chest', grip: [0.42, 0.14, 0.13], thumb: [0, 0.4, -1], elbow: [0.8, -1, 0.25] } },
    keys: [{ rot: [-28, 0, 0], spine: [-8, 0, 0], neck: [10, 0, 0] }, { rot: [-22, 0, 0], spine: [60, 0, 0], neck: [-4, 0, 0] }],
    wrong: { text: 'Folding at the hips with a straight back', guide: ['hipL'], keys: [{ rot: [-28, 0, 0], spine: [-8, 0, 0], neck: [10, 0, 0] }, { hips: [0, 0.622, -0.01], rot: [40, 0, 0], spine: [-10, 0, 0], neck: [-16, 0, 0] }] },
  },
  'torso-rotation-machine': {
    view: [36, 12], tempo: [1.6, 0.6, 2.0, 0.4], guide: ['spine'], gear: [{ type: 'machine-arms-rotation', pad: 1.03, rest: -45 }],
    base: { hips: [0, 0.60, 0], legs: { foot: [0.17, 0, 0.40], yaw: 6 }, arms: { in: 'chest', grip: [0.21, 0.055, 0.33], thumb: [0, 1, -0.6], elbow: [0.2, -1, -0.2] } },
    keys: [{ spine: [0, 0, -40] }, { spine: [0, 0, 40] }],
    wrong: { text: 'Hips turn along with the chest', guide: ['hipL', 'hipR'], keys: [
      { hips: [0.012, 0.622, 0], rot: [0, -26, -9], spine: [0, 9, -20], legL: { knee: [0.05, 0, 1] }, legR: { knee: [-0.22, 0, 1] } }, { hips: [0, 0.606, 0], rot: [0, 0, 0], spine: [0, 0, 0], legL: { knee: [0.12, 0, 1] }, legR: { knee: [-0.12, 0, 1] } }, { hips: [-0.012, 0.622, 0], rot: [0, 26, 9], spine: [0, -9, 20], legL: { knee: [0.22, 0, 1] }, legR: { knee: [-0.05, 0, 1] } }] },
  },
  'chin-up': {
    view: [128, 5], barFit: 0.5, tempo: [1.1, 0.3, 1.9, 0.4], guide: ['elbowL'], gear: [{ type: 'pullupbar', height: 2.3, width: 0.72 }],
    base: { bar: { p: [0, 2.3, 0] }, arms: { bar: 0.21, under: true, elbow: [0.2, -1, 0.7] }, legs: { dir: [-0.05, -1, 0.05], bend: 14, ankle: 35 } },
    keys: [
      { hips: [0, 1.153, -0.02] },
      { hips: [0, 1.45, -0.045], rot: [-5.5, 0, 0], spine: [-5.5, 0, 0], neck: [-4, 0, 0], shrug: [-8, -6], legs: { dir: [-0.05, -1, 0.10] } },
      { hips: [0, 1.74, -0.005], rot: [-11, 0, 0], spine: [-11, 0, 0], neck: [-4, 0, 0], shrug: [-14, -12], legs: { dir: [-0.05, -1, 0.17] } }],
    wrong: { text: 'Kicking the legs and stopping below the bar', tempo: [0.8, 0.15, 1.1, 0.3], keys: [{ hips: [0, 1.17, 0.10], rot: [10, 0, 0], spine: [-12, 0, 0], legs: { dir: [0, -1, -0.30], bend: 70 } }, { hips: [0, 1.52, 0], rot: [-24, 0, 0], spine: [18, 0, 0], neck: [-24, 0, 0], shrug: [16, 10], legs: { dir: [0, -0.3, 1], bend: 85 } }] },
  },
  dip: {
    view: [55, 8], tempo: [1.8, 0.2, 1.1, 0.4], guide: ['elbowL'], gear: [{ type: 'machine-arms-dipbars', height: 1.15, x: 0.29 }],
    base: { arms: { grip: [0.29, 1.15, 0], thumb: [0, 0, 1], elbow: [0.35, 0, -1], wrist: 25 }, legs: { ankle: 35 }, legL: { bend: 98, knee: [0.32, 0, 1] }, legR: { bend: 80, knee: [-0.32, 0, 1] } },
    keys: [{ hips: [0, 1.328, -0.03], rot: [10, 0, 0], neck: [-6, 0, 0], shrug: [-8, 0], legs: { dir: [0.02, -1, -0.10] } }, { hips: [0, 1.0855, -0.035], rot: [33, 0, 0], neck: [-14, 0, 0], legs: { dir: [0.02, -1, -0.28] } }],
    wrong: { text: 'Sinking too deep, shoulders rolled up and forward', tempo: [1.1, 0.15, 1.2, 0.4], keys: [{ hips: [0, 1.328, -0.03], rot: [10, 0, 0], neck: [-6, 0, 0], shrug: [-8, 0], legs: { dir: [0.02, -1, -0.10] } }, { hips: [0, 0.93, -0.12], rot: [24, 0, 0], spine: [12, 0, 0], neck: [-10, 0, 0], shrug: [22, 18], legs: { dir: [0.02, -1, -0.15] } }] },
  },
};
