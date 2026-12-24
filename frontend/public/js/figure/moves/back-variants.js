/* More back work: rows and pulldowns, plate-loaded and stack machines, rack pull and power clean. */
import { T, V, MAT, GEAR, group, tube, path, beam, ball, disc, pad, plate, line, mesh, register } from '../gear.js';

// frames between light and lifter would throw stripes across the body; VSM shadow maps also draw whatever receives shadows, hence both flags
const quiet = (...parts) => { const o = group(...parts); o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; }); return o; };

register({
  // The core cable station whose pinned plates rise as the cable is drawn out. `boom` (metres) carries the pulley forward over the lifter, as on a lat machine.
  // attach 'lat' = the core bar on the pose's bar, 'd' = one stirrup handle in the fist of `to` ('handL' | 'handR')
  'back-variants-cable': (g) => {
    const up = V([0, 1, 0]), eye = [0, 0, 0], own = g.attach === 'd', f = (g.face || 0) * Math.PI / 180, F = [Math.sin(f), Math.cos(f)], top = g.top || 2.2;
    const spot = (d, y) => [g.p[0] + F[0] * d, y, g.p[2] + F[1] * d], reach = (g.boom || 0) + 0.085, pulley = V(spot(reach, g.height));
    const cable = GEAR.cable({ ...g, ...(g.boom ? { p: spot(g.boom, 0), bare: true } : {}), ...(own ? { to: eye, attach: 'none' } : {}) }), post = g.boom ? GEAR.cable({ ...g, to: pulley.toArray(), attach: 'none' }) : null, boom = post ? [post.obj, beam(spot(-0.05, g.height + 0.08), spot(reach + 0.06, g.height + 0.08), 0.06)] : []; if (post) post.update({});
    const lift = group([0, 1, 2].map((i) => pad([0, 0.588 + i * 0.052, 0], [0.17, 0.045, 0.075], null, MAT.plate)), tube([0, 0.7, 0], [0, 0.755, 0], 0.013, MAT.chrome)), wire = line(0.0035); lift.position.set(g.p[0], 0, g.p[2]); lift.rotation.y = f;
    const tower = group(cable.obj, boom, lift, wire); tower.traverse((m) => { if (m.isMesh && (m.position.y > 0.1 || m === wire)) m.castShadow = m.receiveShadow = false; }); // only its feet cast a shadow
    const o = group(tower), rod = (r, m) => { const t = tube([0, 0, 0], [0, 1, 0], r, m); o.add(t); return t; }, put = (t, a, b) => { const d = b.clone().sub(a), n = d.length() || 1e-6; t.position.copy(a).addScaledVector(d, 0.5); t.quaternion.setFromUnitVectors(up, d.divideScalar(n)); t.scale.set(1, n, 1); };
    const k = own ? { s: g.to.slice(-1), ring: ball([0, 0, 0], 0.012, MAT.chrome), grip: rod(0.0165, MAT.grip), rods: [rod(0.006, MAT.chrome), rod(0.006, MAT.chrome)] } : null; if (k) o.add(k.ring);
    let rest = Infinity; // cable length with the stack down: the shortest one the movement reaches
    const draw = (end) => { const n = pulley.distanceTo(end); rest = Math.min(rest, n); lift.position.y = n - rest; wire.userData.set([g.p[0], 0.75 + n - rest, g.p[2]], [g.p[0], top, g.p[2]]); };
    return { obj: o, update: (st) => {
      if (!k) { cable.update(st); draw(V(st.bar.p)); return; }
      const c = V(st.side[k.s].gripW), t = V(st.side[k.s].thumbW), a = c.clone().addScaledVector(t, -0.066), b = c.clone().addScaledVector(t, 0.066), e = c.clone().add(pulley.clone().sub(c).normalize().multiplyScalar(0.13));
      eye.splice(0, 3, ...e.toArray()); k.ring.position.copy(e); cable.update(st); draw(e); put(k.grip, a, b); put(k.rods[0], a, e); put(k.rods[1], b, e);
    } };
  },
  ...(() => {
    const D = Math.PI / 180, both = (f) => [f(1), f(-1)];
    // upholstered board in the side plane: its face runs from a to b ([y, z]); side 1 puts the padding below or in front of that line, -1 behind it
    const board = (a, b, w, th, side) => { const dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz), k = (side * th) / 2 / l; return pad([0, (a[0] + b[0]) / 2 - dz * k, (a[1] + b[1]) / 2 + dy * k], [w, th, l], [Math.atan2(-dy, dz) / D, 0, 0]); };
    // two mirrored levers, modelled where they stand in the first key (left hand at g.home), turning about g.pivot in the plane that takes the hand to g.end. The grips are part of the lever
    const levers = (g, model) => {
      const P0 = V(g.pivot), H0 = V(g.home), A0 = H0.clone().sub(P0).cross(V(g.end).sub(P0)).normalize(); const flat = (p, P, A) => { const v = p.sub(P); return v.addScaledVector(A, -v.dot(A)); };
      const sides = both((s) => { const m = new T.Vector3(s, 1, 1), P = P0.clone().multiply(m), arm = group(model(s)); arm.position.copy(P).negate(); return { P, h: H0.clone().multiply(m), A: A0.clone().multiply(new T.Vector3(1, s, s)), turn: group(arm), k: s > 0 ? 'L' : 'R' }; });
      return { obj: group(sides.map((q) => q.turn)), update: (st) => { for (const { P, h, A, turn, k } of sides) { const u = flat(h.clone(), P, A), v = flat(V(st.side[k].gripW), P, A); turn.position.copy(P); turn.quaternion.setFromAxisAngle(A, Math.atan2(A.dot(u.clone().cross(v)), u.dot(v))); turn.scale.setScalar(v.length() / u.length()); } } };
    };
    // grip tube through the left hand at c along t, mirrored by s
    const grip = (c, t, s, a = 0.085) => { const e = (k) => [s * (c[0] + t[0] * k), c[1] + t[1] * k, c[2] + t[2] * k]; return { out: e(-a), inn: e(a), bar: tube(e(-a), e(a), 0.0165, MAT.grip) }; };
    const load = (s, x, y, z, r) => [tube([s * x, y, z], [s * (x + 0.24), y, z], 0.024, MAT.chrome), [0.075, 0.127].map((d) => { const p = plate(s * (x + d), r, 0.048); p.position.set(0, y, z); return p; })];
    const bearing = (p, w) => disc(p, [1, 0, 0], 0.045, w || 0.12, MAT.light);
    // weight stack: lift(h) raises the pinned plates on their cord
    const stack = (x, z, turn, h) => {
      const slice = (i) => pad([0, 0.11 + i * 0.05, 0], [0.22, 0.044, 0.1], null, MAT.plate, 0.004), up = group([6, 7, 8, 9, 10].map(slice), tube([0, 0.4, 0], [0, 0.68, 0], 0.009, MAT.chrome)), cord = line(0.004);
      const o = group(both((s) => [beam([s * 0.15, 0, 0], [s * 0.15, h, 0], 0.05), tube([s * 0.06, 0.08, 0], [s * 0.06, h, 0], 0.009, MAT.chrome)]), [0, 1, 2, 3, 4, 5].map(slice), beam([-0.175, h, 0], [0.175, h, 0], 0.05), beam([-0.25, 0.025, 0], [0.25, 0.025, 0], 0.06), up, cord); o.position.set(x, 0, z); o.rotation.y = turn * D;
      return { o, lift: (y) => { up.position.y = y; cord.userData.set([0, 0.66 + y, 0], [0, h, 0]); } };
    };
    // seat belt over the hips: half its outline [x, reach] in a plane leaning back 45 degrees through (0, 0.58, 0), mirrored; traced on the seated figure
    let webbing = null; const BELT = [[0, 0.188], [0.04, 0.187], [0.075, 0.176], [0.11, 0.157], [0.14, 0.138], [0.165, 0.112], [0.186, 0.075], [0.196, 0.02], [0.192, -0.06], [0.178, -0.15]];
    const belt = () => { webbing = webbing || new T.MeshStandardMaterial({ color: 0x5d6470, roughness: 0.9 }); const o = group(both((s) => BELT.slice(1).map(([x, d], i) => { const [u, e] = BELT[i], l = Math.hypot(x - u, d - e), b = mesh(new T.BoxGeometry(l + 0.004, 0.044, 0.005), webbing); b.position.set(s * (x + u) / 2, 0, (d + e) / 2); b.rotation.y = -s * Math.atan2(d - e, x - u); return b; })), pad([0, 0, 0.193], [0.062, 0.052, 0.012], null, MAT.light, 0.004)); o.position.set(0, 0.58, 0); o.rotation.x = -Math.PI / 4; return o; };
    const mid = (st, k, i) => (st.side.L[k][i] + st.side.R[k][i]) / 2;

    return {
      // plate-loaded high row: chest and thigh pads in front, two levers from a shaft above and behind the head, plates on their rear ends
      'back-variants-highrow': (g) => {
        const [px, py, pz] = g.pivot, k = [py - 0.12, pz + 1.02], b = [py - 0.34, pz - 0.32], z0 = -0.60, [lo, hi] = g.pad;
        const a = levers(g, (s) => { const h = grip(g.home, g.thumb, s); return [beam([s * px, ...k], [s * px, py, pz], 0.055), beam([s * px, py, pz], [s * px, ...b], 0.055), path([[s * px, ...k], h.out], 0.0175, MAT.chrome), h.bar, load(s, px, ...b, 0.2)]; });
        return { obj: group(quiet(a.obj, tube([-px, py, pz], [px, py, pz], 0.022, MAT.chrome), both((s) => [bearing([s * px, py, pz], 0.09), beam([s * 0.15, 0, z0], [s * 0.15, py + 0.06, z0], 0.06), beam([s * 0.15, py + 0.03, z0], [s * 0.15, py, pz], 0.055)]), beam([-0.18, py + 0.06, z0], [0.18, py + 0.06, z0], 0.06)), both((s) => beam([s * 0.15, 0.03, z0 - 0.22], [s * 0.15, 0.03, -0.12], 0.06)), beam([-0.36, 0.03, z0 - 0.2], [0.36, 0.03, z0 - 0.2], 0.06), beam([-0.18, 0.03, -0.12], [0.18, 0.03, -0.12], 0.06), beam([0, 0.03, -0.12], [0, 0.03, 0.34], 0.06), beam([-0.28, 0.03, 0.27], [0.28, 0.03, 0.27], 0.06),
          board([0.458, -0.14], [0.458, 0.17], 0.34, 0.075, 1), beam([0, 0.03, 0.02], [0, 0.40, 0.02], 0.07), board(lo, hi, 0.27, 0.07, 1), beam([0, 0.03, 0.34], [0, 0.67, 0.34], 0.055), beam([0, 0.65, 0.345], [0, (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2 + 0.065], 0.05)), update: a.update };
      },
      // plate-loaded lat pulldown: two levers from a tower in front of the lifter reach over the thighs to handles at both sides of the head
      'back-variants-pulldown': (g) => {
        const [px, py, pz] = g.pivot, k = [py + 0.275, pz - 0.70], b = [py - 0.30, pz + 0.16], x0 = 0.21;
        const a = levers(g, (s) => { const h = grip(g.home, g.thumb, s); return [beam([s * px, ...k], [s * px, py, pz], 0.055), beam([s * px, py, pz], [s * px, ...b], 0.055), path([[s * px, ...k], h.inn], 0.0175, MAT.chrome), h.bar, load(s, px, ...b, 0.2)]; });
        return { obj: group(quiet(a.obj, tube([-px, py, pz], [px, py, pz], 0.022, MAT.chrome), both((s) => [bearing([s * px, py, pz], 0.09), beam([s * x0, 0, pz], [s * x0, py + 0.10, pz], 0.06)]), beam([-x0 - 0.03, py + 0.10, pz], [x0 + 0.03, py + 0.10, pz], 0.06), beam([-x0, 0.67, pz], [x0, 0.67, pz], 0.05)), both((s) => beam([s * x0, 0.03, pz + 0.42], [s * x0, 0.03, pz - 0.2], 0.06)), beam([-0.36, 0.03, pz + 0.42], [0.36, 0.03, pz + 0.42], 0.06), beam([-0.36, 0.03, pz - 0.2], [0.36, 0.03, pz - 0.2], 0.06), beam([0, 0.03, -0.12], [0, 0.03, pz - 0.2], 0.06), beam([-0.24, 0.03, -0.12], [0.24, 0.03, -0.12], 0.06),
          board([0.459, -0.15], [0.459, 0.21], 0.34, 0.075, 1), beam([0, 0.03, 0.03], [0, 0.40, 0.03], 0.07), beam([0, 0.67, 0.36], [0, 0.67, pz], 0.045)), update: a.update };
      },
      // pullover: a yoke turns about the shoulder joints; each elbow lies in a padded cradle and the hands rest on the bar that joins both sides. rest = angle of the hands about the pivot at which the stack is down
      'back-variants-pullover': (g) => {
        const [y, z] = g.pivot, h = [0.357, 0.259], a0 = Math.atan2(...h) / D, st0 = stack(-0.68, z, 90, 1.45); // drawn with the upper arms level: z along them, y up
        const yoke = group(both((s) => [path([[s * 0.315, 0, 0], [s * 0.315, -0.085, 0.05], [s * 0.315, -0.085, 0.335], [s * 0.315, 0.29, 0.335], [s * 0.315, ...h]], 0.0155, MAT.light), pad([s * 0.255, -0.066, 0.225], [0.12, 0.052, 0.15])]), tube([-0.315, ...h], [0.315, ...h], 0.0165, MAT.grip), disc([-0.385, 0, 0], [1, 0, 0], 0.125, 0.025, MAT.light), tube([-0.47, 0, 0], [-0.3, 0, 0], 0.021, MAT.chrome), disc([0.325, 0, 0], [1, 0, 0], 0.032, 0.045, MAT.light)); yoke.position.set(0, y, z);
        const o = group(board([0.457, -0.12], [0.468, 0.23], 0.36, 0.075, 1), board(...g.pad, 0.24, 0.07, -1), beam([0, 0.03, 0.06], [0, 0.41, 0.06], 0.07), beam([0, 0.40, 0.06], [0, 0.42, -0.24], 0.055), beam([0, 0.03, -0.46], [0, 0.03, 0.30], 0.06), both((s) => beam([0, 0.03, s < 0 ? -0.44 : 0.28], [s * 0.26, 0.03, s < 0 ? -0.44 : 0.28], 0.06)), beam([-0.26, 0.03, 0.28], [0, 0.03, 0.28], 0.06), beam([-0.43, 0.03, z], [-0.43, y + 0.04, z], 0.06), beam([-0.68, 0.03, z], [0, 0.03, z], 0.06), bearing([-0.43, y, z], 0.08), quiet(yoke, beam([0, 0.03, -0.44], [0, 0.98, -0.285], 0.06), beam([0, 0.96, -0.30], [0.35, y - 0.01, -0.235], 0.035), beam([0.35, y - 0.01, -0.245], [0.35, y, z], 0.035)), belt(), st0.o);
        return { obj: o, update: (st) => { const a = Math.atan2(mid(st, 'gripW', 1) - y, mid(st, 'gripW', 2) - z) / D; yoke.rotation.x = (a0 - a) * D; st0.lift(Math.max(0, (g.rest - a) * D * 0.13)); } };
      },
      // seated back extension: a lever turns about the hip joints and carries a roller that lies level with the shoulder blades. rest = forward lean of the lever at which the stack is down, toes = slope of the foot plate
      'back-variants-extension': (g) => {
        const [y, z] = g.pivot, R = 0.45, st0 = stack(-0.68, z, 90, 1.4), back = [0, 1.355, -0.15]; // a point behind the upper spine that keeps its direction from the pivot in line with the roller
        const arm = group(tube([-0.245, R, 0], [0.205, R, 0], 0.055, MAT.pad), tube([-0.30, R, 0], [0.22, R, 0], 0.016, MAT.chrome), beam([-0.28, -0.03, 0], [-0.28, R + 0.02, 0], 0.045), disc([-0.335, 0, 0], [1, 0, 0], 0.12, 0.025, MAT.light), tube([-0.46, 0, 0], [-0.26, 0, 0], 0.021, MAT.chrome)); arm.position.set(0, y, z);
        const o = group(board([0.459, -0.13], [0.462, 0.23], 0.36, 0.075, 1), board(...g.pad, 0.28, 0.07, -1), beam([0, 0.03, 0.05], [0, 0.41, 0.05], 0.07), beam([0, 0.40, 0.05], [0, 0.42, -0.20], 0.055), beam([0, 0.41, -0.18], [0, (g.pad[0][0] + g.pad[1][0]) / 2, g.pad[1][1] - 0.075], 0.05), beam([0, 0.03, -0.19], [0, 0.03, 0.62], 0.06), beam([-0.2, 0.03, -0.17], [0.2, 0.03, -0.17], 0.06), pad([0, 0.061, 0.53], [0.50, 0.035, 0.34], [-g.toes, 0, 0], MAT.frame, 0.01), beam([-0.43, 0.03, z], [-0.43, y + 0.04, z], 0.06), beam([-0.68, 0.03, z], [0, 0.03, z], 0.06), bearing([-0.43, y, z], 0.08), st0.o, arm);
        return { obj: o, update: (st) => { const p = st.carry('spine01', back), a = Math.atan2(p[2] - z, p[1] - y); arm.rotation.x = a; st0.lift(Math.max(0, (g.rest * D - a) * 0.25)); } };
      },
      // power rack; `bar` = height of the middle of a barbell that rests on the two safety bars
      'back-variants-rack': (g) => {
        const X = 0.57, H = 1.95, f = 0.56, b = -0.80, y = g.bar - 0.036;
        return { obj: group(quiet(both((s) => [beam([s * X, 0, f], [s * X, H, f], 0.06), beam([s * X, 0, b], [s * X, H, b], 0.06), beam([s * X, H - 0.03, f], [s * X, H - 0.03, b], 0.05)]), beam([-X, H - 0.03, f], [X, H - 0.03, f], 0.05), beam([-X, H - 0.03, b], [X, H - 0.03, b], 0.05)), both((s) => [beam([s * X, 0.03, f], [s * X, 0.03, b], 0.05), tube([s * X, y, f + 0.05], [s * X, y, b - 0.05], 0.0215, MAT.light)]), beam([-X, 0.03, b], [X, 0.03, b], 0.05)) };
      },
    };
  })(),
});

// seat and thigh pad of a lat pulldown station
const LAT = [{ type: 'seat', height: 0.46, backHeight: 0, width: 0.32, depth: 0.36 }, { type: 'roller', at: 'thigh', along: 0.78, r: 0.055 }];
// grips on the levers at the start, half way and at the end: points on one circle about the pivot, the handle turning with the lever
const HIGH = [{ grip: [0.242, 1.43, 0.612], thumb: [-0.788, 0.308, -0.533] }, { grip: [0.243, 1.149, 0.465], thumb: [-0.791, 0.45, -0.415] }, { grip: [0.25, 0.93, 0.235], thumb: [-0.797, 0.546, -0.257] }];
const DOWN = [{ grip: [0.383, 1.692, 0.049], thumb: [-0.998, 0.07, 0] }, { grip: [0.375, 1.362, 0.011], thumb: [-0.996, 0.088, -0.017] }, { grip: [0.36, 1.039, 0.089], thumb: [-0.994, 0.099, -0.038] }];
const ride = (k, home) => ({ home: home[0].grip, end: home[2].grip, thumb: home[0].thumb, ...k });
// pullover: nine keys along the arc, from the upper arms overhead (166 degrees from hanging straight down, through the front) to beside the ribs (2 degrees). The hands hold the bar of the yoke, 0.441 m from its pivot; k(i) = trunk and shoulder blades
const sweep = (k) => Array.from({ length: 9 }, (_, i) => { const a = (166 - 20.5 * i) * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), e = a - 2.304, { arms, ...body } = k(i); return { ...body, arms: { grip: [0.24, 1.035 - 0.259 * c + 0.357 * s, 0.259 * s + 0.357 * c - 0.08], elbow: [0.1, Math.sin(e), Math.cos(e)], ...arms } }; });
// lift and forward glide of the shoulder blades at each of those keys
const BLADES = [[-6, -10], [-3, -12], [0, -14], [2, -13], [4, -12], [5, -9], [6, -5], [6.5, -5], [7, -5]];
// arms crossed over the chest, right forearm on top, each hand lying on the opposite upper arm; elbows high enough to stay off the thighs
const CROSSED = { armL: { in: 'chest', flat: [-0.155, 0.085, 0.138], fingers: [-0.87, -0.196, -0.453], palm: [-0.059, -0.765, -0.641], elbow: [0.804, -0.591, 0.057], hand: 'relax', curl: 0.24 }, armR: { in: 'chest', flat: [0.12, 0.018, 0.182], fingers: [0.802, -0.145, -0.58], palm: [-0.378, -0.281, -0.882], elbow: [-0.459, -0.45, 0.766], hand: 'relax', curl: 0.15 } };
// power clean, one row per moment: seconds, hip height, hip depth, trunk lean, spine, neck, shoulders up, shoulders forward, bar height, bar depth, where the fingers point about the bar (-90 down, 0 ahead, 90 up, 180 back), elbow direction x y z, heel lift, feet off the floor
const CLEAN = [
  [0, 0.556, -0.226, 49, 0, -18, 0, 4, 0.225, 0.126, -93, 1, 0, -0.5, 0, 0],
  [0.4, 0.556, -0.226, 49, 0, -18, 0, 4, 0.225, 0.126, -93, 1, 0, -0.5, 0, 0],
  [0.6, 0.607, -0.237, 50.6, 0, -17.6, 0, 4, 0.263, 0.128, -93, 1, 0, -0.5, 0, 0],
  [0.8, 0.697, -0.249, 53, 0, -17, 0, 4, 0.335, 0.13, -93, 1, 0, -0.5, 0, 0],
  [0.9, 0.745, -0.248, 53.9, 0, -16.7, 0, 4, 0.376, 0.13, -93.4, 1, 0, -0.5, 0, 0],
  [1, 0.791, -0.245, 54.6, 0, -16.4, 0, 4, 0.418, 0.129, -94, 1, 0, -0.5, 0, 0],
  [1.1, 0.83, -0.24, 55, 0, -16, 0, 4, 0.455, 0.128, -95, 1, 0, -0.5, 0, 0],
  [1.2, 0.861, -0.223, 50.8, 0, -14.3, 0, 3.3, 0.519, 0.125, -94.6, 1, 0, -0.5, 0, 0],
  [1.3, 0.877, -0.196, 43, 0, -12, 0, 2, 0.59, 0.122, -93, 1, 0, -0.5, 0, 0],
  [1.4, 0.877, -0.172, 35.8, 0, -10.6, 0, 1, 0.631, 0.117, -87.3, 1, 0, -0.5, 0, 0],
  [1.5, 0.877, -0.13, 24, 0, -8, 0, 0, 0.688, 0.132, -81.7, 1, 0, -0.5, 0, 0],
  [1.6, 0.884, -0.094, 14.8, 0, -5.2, 0, 0, 0.731, 0.151, -76.6, 1, 0, -0.5, 0, 0],
  [1.7, 0.903, -0.052, 6, 0, -2, 0, 0, 0.774, 0.159, -73.1, 1, 0, -0.5, 0, 0],
  [1.8, 0.972, 0.007, -1.8, -2, 1.8, 3, 0, 0.869, 0.187, -69, 1, 0, -0.5, 14, 0],
  [1.85, 1.008, 0.032, -4.6, -3.3, 3.2, 7.7, 0, 0.925, 0.202, -66.3, 1, 0, -0.5, 23.422, 0],
  [1.9, 1.028, 0.045, -6, -4, 4, 14, 0, 0.971, 0.21, -64.1, 0.929, 0.066, -0.365, 30, 0],
  [1.95, 1.027, 0.042, -5.7, -4, 4, 21.4, 0, 1.016, 0.206, -64.1, 0.952, 0.135, -0.274, 31.444, 0],
  [2, 1.026, 0.036, -5, -4, 4, 26, 0, 1.083, 0.199, -65, 0.963, 0.198, -0.184, 32, 0],
  [2.05, 1.008, 0.025, -3.7, -3.5, 3.3, 23.8, 0, 1.137, 0.194, -58.4, 0.946, 0.213, -0.244, 29.304, 0.005],
  [2.1, 0.976, 0.01, -2, -3, 2, 20, 0, 1.195, 0.188, -48.2, 0.91, 0.231, -0.345, 24, 0.012],
  [2.2, 0.908, -0.02, 1, -3, 0, 13, 4, 1.312, 0.177, 3, 0.644, 0, -0.765, 9, 0.02],
  [2.3, 0.858, -0.044, 3, -4, -4, 10, 8, 1.374, 0.164, 46, 0.317, -0.701, -0.638, 0, 0.004],
  [2.4, 0.82, -0.062, 5.5, -4, -9, 8, 14, 1.397, 0.143, 92, 0.071, -0.994, -0.087, 0, 0],
  [2.5, 0.799, -0.074, 7.5, -5, -11, 7, 21, 1.383, 0.117, 140, -0.36, -0.744, 0.563, 0, 0],
  [2.6, 0.788, -0.081, 8.5, -5, -11, 6, 25, 1.344, 0.091, 170, -0.2, -0.4, 1, 0, 0],
  [2.75, 0.78, -0.086, 9, -5, -11, 6, 25, 1.335, 0.091, 175, -0.2, -0.4, 1, 0, 0],
  [3.1, 0.865, -0.055, 6, -4, -9, 6, 25, 1.425, 0.099, 175, -0.2, -0.4, 1, 0, 0],
  [3.5, 0.955, -0.022, 0, -4, -6, 6, 25, 1.525, 0.073, 175, -0.2, -0.4, 1, 0, 0],
  [3.9, 0.955, -0.022, 0, -4, -6, 6, 25, 1.525, 0.073, 175, -0.2, -0.4, 1, 0, 0],
  [4.1, 0.948, -0.025, 0, -4, -5, 6, 19, 1.548, 0.104, 142, -0.258, -0.837, 0.483, 0, 0],
  [4.3, 0.94, -0.028, 0, -4, -3, 6, 10, 1.505, 0.15, 86, 0.098, -0.98, -0.173, 0, 0],
  [4.5, 0.93, -0.033, 0, -4, 0, 5, 3, 1.385, 0.172, 34, 0.322, -0.68, -0.659, 0, 0],
  [4.7, 0.921, -0.038, 0.5, -3, 0, 3, 0, 1.205, 0.177, -10, 0.617, -0.182, -0.766, 0, 0],
  [4.9, 0.912, -0.044, 1.5, -3, 0, 2, 0, 1.02, 0.177, -37.8, 0.792, 0.011, -0.611, 0, 0],
  [5.1, 0.902, -0.053, 3, -2, 0, 1, 0, 0.874, 0.172, -53.1, 0.817, 0.02, -0.577, 0, 0],
  [5.2, 0.891, -0.067, 5.4, -0.8, -1.2, 0.4, 0, 0.8, 0.163, -62.4, 0.832, 0.038, -0.553, 0, 0],
  [5.3, 0.882, -0.088, 9.5, 0, -3.5, 0, 0, 0.753, 0.152, -69.5, 0.814, 0.042, -0.579, 0, 0],
  [5.4, 0.88, -0.115, 17.1, 0, -5.8, 0, 0.2, 0.72, 0.141, -76.6, 1, 0, -0.5, 0, 0],
  [5.5, 0.879, -0.145, 26.5, 0, -8.2, 0, 0.7, 0.679, 0.132, -82, 1, 0, -0.5, 0, 0],
  [5.6, 0.878, -0.177, 36.8, 0, -10.6, 0, 1.5, 0.625, 0.125, -86.5, 1, 0, -0.5, 0, 0],
  [5.7, 0.877, -0.196, 43, 0, -12, 0, 2, 0.59, 0.122, -93, 1, 0, -0.5, 0, 0],
  [5.8, 0.869, -0.215, 48.6, 0, -13.6, 0, 2.8, 0.544, 0.123, -94.2, 1, 0, -0.5, 0, 0],
  [5.9, 0.853, -0.23, 52.8, 0, -15, 0, 3.6, 0.496, 0.126, -94.8, 1, 0, -0.5, 0, 0],
  [6, 0.83, -0.24, 55, 0, -16, 0, 4, 0.455, 0.128, -95, 1, 0, -0.5, 0, 0],
  [6.1, 0.791, -0.245, 54.7, 0, -16.4, 0, 4, 0.418, 0.129, -94.1, 1, 0, -0.5, 0, 0],
  [6.2, 0.744, -0.248, 53.9, 0, -16.7, 0, 4, 0.375, 0.13, -93.5, 1, 0, -0.5, 0, 0],
  [6.3, 0.697, -0.249, 53, 0, -17, 0, 4, 0.335, 0.13, -93, 1, 0, -0.5, 0, 0],
  [6.5, 0.606, -0.237, 50.5, 0, -17.6, 0, 4, 0.263, 0.128, -92.9, 1, 0, -0.5, 0, 0],
  [6.7, 0.556, -0.226, 49, 0, -18, 0, 4, 0.225, 0.126, -93, 1, 0, -0.5, 0, 0],
  [7.1, 0.556, -0.226, 49, 0, -18, 0, 4, 0.225, 0.126, -93, 1, 0, -0.5, 0, 0],
];
// smooth curve through the rows that never overshoots, read off every `step` seconds
const track = (rows, step) => {
  const h = (i) => rows[i + 1][0] - rows[i][0], d = (i, c) => (rows[i + 1][c] - rows[i][c]) / h(i), last = rows.length - 1;
  const slope = (i, c) => { if (!i || i === last) return 0; const a = d(i - 1, c), b = d(i, c), u = 2 * h(i) + h(i - 1), v = h(i) + 2 * h(i - 1); return a * b > 0 ? (u + v) / (u / a + v / b) : 0; };
  return Array.from({ length: Math.round(rows[last][0] / step) }, (_, k) => { let i = 0; while (i < last - 1 && rows[i + 1][0] <= k * step) i++; const H = h(i), t = (k * step - rows[i][0]) / H; return rows[i].map((p, c) => { const q = rows[i + 1][c]; return p + (q - p) * t * t * (3 - 2 * t) + H * t * (1 - t) * (slope(i, c) * (1 - t) - slope(i + 1, c) * t); }); });
};
const cleanKey = ([, y, z, lean, spine, neck, up, fwd, by, bz, a, ex, ey, ez, heel, hop]) => {
  const s = Math.sin(a * Math.PI / 180), c = Math.cos(a * Math.PI / 180);
  return { hips: [0, y, z], rot: [lean, 0, 0], spine: [spine, 0, 0], neck: [neck, 0, 0], shrug: [up, fwd], bar: { p: [0, by, bz] }, arms: { flat: [0.33, by - 0.022 * s + 0.004 * c, bz - 0.022 * c - 0.004 * s], fingers: [0, s, c], palm: [0, -c, s], elbow: [ex, ey, ez] }, legs: { foot: [0.145, 0.031 * (1 - Math.cos(heel * Math.PI / 180)) + hop, 0.145], pitch: heel } };
};
// the common fault on the same timeline: arms bend from the floor on, the jump stays half finished, the elbows hang low in the catch
const EARLY = CLEAN.map((r) => {
  const over = (a, b, c, d) => { const x = Math.max(0, Math.min(1, (r[0] - a) / (b - a), (d - r[0]) / (d - c))); return x * x * (3 - 2 * x); }, arm = over(0.4, 1.1, 1.8, 2.35), jump = over(1.4, 1.8, 2.1, 2.4), low = over(2.3, 2.6, 3.9, 4.3);
  const add = [0, -0.05 * jump, -0.02 * jump, 11 * jump + 3 * low, 7 * low, -8 * jump - 9 * low, -2 * low, -19 * low, 0.12 * arm - 0.018 * low, 0.045 * arm + 0.08 * low, 50 * arm - 75 * low, 0.1 * low - 0.62 * arm, 0.3 * arm - 0.6 * low, -0.5 * arm - 0.97 * low, -0.75 * r[14] * jump, 0]; return r.map((x, i) => x + add[i]);
});

export const MOVES = {
  'bent-over-dumbbell-row': {
    primary: ['lats', 'upper-back'], secondary: ['rear-delts', 'biceps', 'forearms', 'lower-back'],
    view: [122, 13], tempo: [1.0, 0.4, 1.7, 0.3], guide: ['elbowL'], gear: [{ type: 'dumbbell', hand: 'L' }, { type: 'dumbbell', hand: 'R' }],
    base: { hips: [0, 0.87, -0.19], rot: [58, 0, 0], spine: [-3, 0, 0], neck: [-14, 0, 0], legs: { foot: [0.13, 0, 0], yaw: 10 } },
    keys: [{ shrug: [0, 12], arms: { dir: [0.17, -1, 0.01], bend: 8, fore: [-0.2, 0, 1], thumb: [-0.75, 0, 0.66] } }, { shrug: [-6, -16], arms: { dir: [0.40, 0.0, -0.92], bend: 97, fore: [0, -1, 0.1], thumb: [-0.3, 0, 0.95] } }],
    wrong: { text: 'Back rounds and the torso swings up', guide: ['spine'], keys: [{ rot: [38, 0, 0], spine: [42, 0, 0], neck: [-22, 0, 0], shrug: [4, 16], arms: { dir: [0.17, -1, 0.01], bend: 8, fore: [-0.2, 0, 1], thumb: [-0.75, 0, 0.66] } }, { hips: [0, 0.90, -0.16], rot: [20, 0, 0], spine: [34, 0, 0], neck: [-18, 0, 0], shrug: [12, 6], arms: { dir: [0.34, -0.60, -0.72], bend: 104, fore: [0, -0.2, 1], thumb: [-0.3, 0.45, 0.85] } }] },
  },
  'reverse-grip-lat-pulldown': {
    primary: ['lats'], secondary: ['biceps', 'rear-delts', 'forearms'],
    view: [130, 8], barFit: 0.6, tempo: [1.2, 0.35, 1.9, 0.35], guide: ['elbowL'], fit: [[0, 2.1, 0.2]],
    gear: [{ type: 'back-variants-cable', p: [0, 0, 0.95], face: 180, height: 2.06, top: 2.11, boom: 0.665, to: 'bar', attach: 'lat' }, ...LAT, { type: 'shape', items: [['beam', [0, 0.66, 0.36], [0, 0.66, 0.95], 0.045], ['beam', [0, 0.03, 0.2], [0, 0.03, 0.95], 0.06]] }],
    base: { hips: [0, 0.557, 0], legs: { foot: [0.15, 0, 0.36], yaw: 10 }, arms: { bar: 0.2, under: true } },
    keys: [{ rot: [-8, 0, 0], neck: [3, 0, 0], shrug: [8, 0], bar: { p: [0, 1.707, 0.115] }, arms: { elbow: [0.2, -1, 1] } }, { rot: [-10, 0, 0], spine: [-9, 0, 0], neck: [8, 0, 0], shrug: [-14, -14], bar: { p: [0, 1.02, 0.085] }, arms: { elbow: [0.3, -1, 0] } }],
    wrong: { text: 'Leaning far back to heave the bar down', guide: ['spine'], keys: [{ rot: [-4, 0, 0], neck: [2, 0, 0], shrug: [14, 0], bar: { p: [0, 1.727, 0.13] }, arms: { elbow: [0.2, -1, 1] } }, { rot: [-31, 0, 0], spine: [-9, 0, 0], neck: [16, 0, 0], shrug: [6, 0], bar: { p: [0, 0.95, -0.045] }, arms: { elbow: [0.3, -1, -0.15] } }] },
  },
  'single-arm-lat-pulldown': {
    primary: ['lats'], secondary: ['biceps', 'rear-delts', 'forearms'], side: 'L',
    view: [130, 8], tempo: [1.2, 0.35, 1.9, 0.35], guide: ['elbowL'], fit: [[0.17, 2.1, 0.2]],
    gear: [{ type: 'back-variants-cable', p: [0.17, 0, 0.95], face: 180, height: 2.06, top: 2.11, boom: 0.665, to: 'handL', attach: 'd' }, ...LAT, { type: 'shape', items: [['beam', [0, 0.66, 0.36], [0.045, 0.66, 0.95], 0.045], ['beam', [0, 0.03, 0.2], [0, 0.03, 0.95], 0.06], ['beam', [-0.03, 0.03, 0.95], [0.17, 0.03, 0.95], 0.06]] }],
    base: { hips: [0, 0.557, 0], rot: [-6, 0, 0], legs: { foot: [0.15, 0, 0.36], yaw: 10 }, armR: { flat: [-0.165, 0.639, 0.172], fingers: [0.21, -0.48, 0.852], palm: [0.307, -0.945, 0.111], elbow: [-0.03, -0.563, -0.826], hand: 'relax', curl: 0.34 } },
    keys: [{ neck: [2, 0, 0], shrugL: [14, 0], armL: { grip: [0.1845, 1.735, 0.075], thumb: [-0.8, -0.05, -0.6], elbow: [0.45, -1, 0.6] } }, { spine: [-3, 0, 0], neck: [4, 0, 0], shrugL: [1, -5], armL: { grip: [0.262, 1.38, 0.15], thumb: [-0.55, -0.24, -0.8], elbow: [0.6, -1, 0.7] } }, { spine: [-6, 0, 0], neck: [5, 0, 0], shrugL: [-14, -12], armL: { grip: [0.27, 1.06, 0.085], thumb: [-0.13, 0.4, -0.9], elbow: [0.3, -1, 0] } }],
    wrong: { text: 'Crunching sideways to finish the pull', guide: ['spine'], keys: [{ neck: [2, 0, 0], shrugL: [14, 0], armL: { grip: [0.1845, 1.735, 0.075], thumb: [-0.8, -0.05, -0.6], elbow: [0.45, -1, 0.6] } }, { spine: [2, 13, 0], neck: [4, -5, 0], shrugL: [4, 0], armL: { grip: [0.31, 1.32, 0.15], thumb: [-0.55, -0.1, -0.8], elbow: [0.6, -1, 0.7] }, armR: { elbow: [-0.5, -0.35, -0.75] } }, { rot: [-6, 0, 3], spine: [4, 30, 0], neck: [4, -10, 0], shrugL: [4, 2], armL: { grip: [0.42, 0.95, 0.16], thumb: [-0.1, 0.35, -0.9], elbow: [0.35, -1, 0] }, armR: { elbow: [-0.8, -0.3, -0.5] } }] },
  },
  'single-arm-cable-row': {
    primary: ['upper-back', 'lats'], secondary: ['rear-delts', 'biceps', 'forearms'], side: 'L',
    view: [118, 9], tempo: [1.1, 0.35, 1.7, 0.25], guide: ['elbowL'], fit: [[0, 0.7, 1.32], [0.2, 0.9, -0.42]], gear: [{ type: 'back-variants-cable', p: [0, 0, 1.44], face: 180, height: 0.70, to: 'handL', attach: 'd' }, { type: 'shape', items: [['pad', [0, 0.275, -0.05], [0.32, 0.07, 0.92]], ['beam', [0, 0.04, -0.5], [0, 0.04, 1.44], 0.06], ['beam', [0, 0.04, -0.38], [0, 0.24, -0.38], 0.06], ['beam', [0, 0.04, 0.28], [0, 0.24, 0.28], 0.06], ['pad', [0, 0.228, 0.902], [0.52, 0.34, 0.03], [18, 0, 0], 'frame'], ['beam', [0, 0.04, 1.0], [0, 0.2, 0.92], 0.05]] }],
    base: { hips: [0, 0.407, -0.02], legs: { foot: [0.12, 0.17, 0.79], pitch: -72, at: 'ankle', knee: [0.1, 1, 0] }, armR: { flat: [-0.109, 0.525, 0.23], fingers: [0.184, -0.568, 0.803], palm: [0.173, -0.979, -0.111], elbow: [-0.416, 0.396, -0.819], hand: 'relax', curl: 0.06 } },
    keys: [{ rot: [5, 0, 0], spine: [6, 0, 0], neck: [-6, 0, 0], shrugL: [0, 18], armL: { grip: [0.098, 0.796, 0.767], thumb: [0, 1, -0.05], elbow: [0.45, -0.9, 0] } }, { rot: [-3, 0, 0], spine: [-7, 0, 0], shrugL: [-8, -20], armL: { grip: [0.215, 0.695, 0.135], thumb: [0, 1, -0.2], elbow: [0.28, -0.86, -0.42] } }],
    wrong: { text: 'Twisting the torso to finish the pull', guide: ['spine'], keys: [{ rot: [5, 0, 0], spine: [6, 0, -10], neck: [-6, 0, 8], shrugL: [0, 18], armL: { grip: [0.085, 0.79, 0.80], thumb: [0, 1, -0.05], elbow: [0.45, -0.9, 0] } }, { rot: [-6, 12, 0], spine: [-6, 0, 40], neck: [2, 0, -34], shrugL: [8, -14], armL: { grip: [0.26, 0.735, 0.03], thumb: [0, 0.96, -0.28], elbow: [0.28, -0.86, -0.42] }, armR: { flat: [-0.109, 0.54, 0.246], fingers: [0.174, -0.518, 0.838], palm: [0.171, -0.984, -0.049] } }] },
  },
  'machine-high-row': {
    primary: ['lats', 'upper-back'], secondary: ['rear-delts', 'biceps', 'forearms'],
    view: [116, 8], tempo: [1.1, 0.4, 1.8, 0.3], guide: ['elbowL'], fit: [[0.42, 1.86, -0.77], [-0.32, 1.66, -0.76]],
    gear: [ride({ type: 'back-variants-highrow', pivot: [0.30, 1.734, -0.311], pad: [[0.77, 0.150], [1.0, 0.177]] }, HIGH), { type: 'roller', at: 'thigh', along: 0.79, r: 0.05 }],
    base: { hips: [0, 0.557, 0], rot: [3, 0, 0], legs: { foot: [0.17, 0, 0.42], yaw: 12 } },
    keys: [{ neck: [-4, 0, 0], shrug: [4, 8], arms: { ...HIGH[0], elbow: [0.4, -1, 0] } }, { spine: [-2, 0, 0], neck: [-2, 0, 0], shrug: [-4, -6], arms: { ...HIGH[1], elbow: [0.35, -1, 0.1] } }, { spine: [-4, 0, 0], shrug: [-10, -18], arms: { ...HIGH[2], elbow: [0.42, -1, -0.2] } }],
    wrong: { text: 'Leaning back off the pad to finish', guide: ['spine'], keys: [{ neck: [-4, 0, 0], shrug: [4, 8], arms: { ...HIGH[0], elbow: [0.4, -1, 0] } }, { rot: [-9, 0, 0], spine: [-3, 0, 0], neck: [2, 0, 0], shrug: [2, 0], arms: { ...HIGH[1], elbow: [0.4, -1, 0] } }, { rot: [-25, 0, 0], spine: [-8, 0, 0], neck: [10, 0, 0], shrug: [8, -4], arms: { ...HIGH[2], elbow: [0.45, -1, -0.3] } }] },
  },
  'machine-lat-pulldown': {
    primary: ['lats', 'upper-back'], secondary: ['biceps', 'rear-delts', 'forearms'],
    view: [138, 8], tempo: [1.2, 0.35, 1.9, 0.35], guide: ['elbowL'], fit: [[0.4, 1.78, 0.05], [0.42, 1.2, 1.2]],
    gear: [ride({ type: 'back-variants-pulldown', pivot: [0.32, 1.422, 0.968] }, DOWN), { type: 'roller', at: 'thigh', along: 0.78, r: 0.055 }],
    base: { hips: [0, 0.557, 0], rot: [-8, 0, 0], legs: { foot: [0.15, 0, 0.36], yaw: 10 } },
    keys: [{ neck: [3, 0, 0], shrug: [8, 0], arms: { ...DOWN[0], elbow: [0.8, -1, 0.1] } }, { rot: [-8.5, 0, 0], spine: [-4, 0, 0], neck: [5, 0, 0], shrug: [-3, -7], arms: { ...DOWN[1], elbow: [0.5, -1, 0.65] } }, { rot: [-9, 0, 0], spine: [-8, 0, 0], neck: [6, 0, 0], shrug: [-14, -14], arms: { ...DOWN[2], elbow: [0.6, -1, 0] } }],
    wrong: { text: 'Leaning back until it turns into a row', guide: ['spine'], keys: [{ rot: [-4, 0, 0], neck: [2, 0, 0], shrug: [14, 0], arms: { ...DOWN[0], elbow: [0.8, -1, 0.1] } }, { rot: [-20, 0, 0], spine: [-5, 0, 0], neck: [10, 0, 0], shrug: [8, 0], arms: { ...DOWN[1], elbow: [0.6, -1, 0.4] } }, { rot: [-34, 0, 0], spine: [-9, 0, 0], neck: [18, 0, 0], shrug: [6, 0], arms: { ...DOWN[2], elbow: [0.6, -1, -0.3] } }] },
  },
  'machine-pullover': {
    primary: ['lats'], secondary: ['chest', 'triceps', 'upper-back'],
    view: [100, 8], tempo: [1.6, 0.4, 2.3, 0.3], guide: ['shoulderL'], gear: [{ type: 'back-variants-pullover', pivot: [1.035, -0.08], pad: [[0.50, -0.082], [1.03, -0.195]], rest: 130 }],
    base: { hips: [0, 0.557, 0], rot: [-10, 0, 0], spine: [-2, 0, 0], neck: [6, 0, 0], legs: { foot: [0.15, 0, 0.42], yaw: 10 }, arms: { thumb: [-1, 0, 0], curl: 0.8 } },
    keys: sweep((i) => ({ shrug: BLADES[i] })),
    wrong: { text: 'Curling the body forward to finish', guide: ['spine'], keys: sweep((i) => { const u = Math.max(0, i - 3) / 5; return { rot: [-10 + 2 * u, 0, 0], spine: [-2 + 32 * u ** 1.5, 0, 0], neck: [6 + 6 * u, 0, 0], shrug: [BLADES[i][0] + 5 * u, BLADES[i][1] + u], ...(i > 6 ? { arms: { elbow: [0.06, i > 7 ? -0.41 : -0.8, i > 7 ? -0.91 : -0.6] } } : {}) }; }) },
  },
  'machine-back-extension': {
    primary: ['lower-back'], secondary: ['glutes', 'hamstrings'],
    view: [128, 8], tempo: [1.5, 0.8, 2.3, 0.3], guide: ['spine'], gear: [{ type: 'back-variants-extension', pivot: [0.557, 0], pad: [[0.485, -0.088], [0.635, -0.102]], toes: 12, rest: 4.6 }],
    base: { hips: [0, 0.557, 0], legs: { foot: [0.15, 0.064, 0.46], yaw: 8, pitch: -12 }, ...CROSSED },
    keys: [{ rot: [9, 0, 0], spine: [27, 0, 0], neck: [-7, 0, 0] }, { rot: [-14, 0, 0], spine: [-2, 0, 0], neck: [4, 0, 0] }],
    wrong: { text: 'Throwing the weight back into a deep arch', guide: ['spine'], keys: [{ rot: [9, 0, 0], spine: [27, 0, 0], neck: [-7, 0, 0] }, { hips: [0, 0.557, 0.03], rot: [-20, 0, 0], spine: [-34, 0, 0], neck: [-12, 0, 0] }] },
  },
  'rack-pull': {
    primary: ['glutes', 'lower-back'], secondary: ['hamstrings', 'hip-adductors', 'upper-back', 'forearms'],
    view: [120, 7], barFit: 0.78, tempo: [1.3, 0.4, 1.7, 0.35], guide: ['hipL'], gear: [{ type: 'barbell', plates: 'heavy' }, { type: 'back-variants-rack', bar: 0.456 }],
    base: { legs: { foot: [0.12, 0, 0], yaw: 10 }, bar: { follow: 'hands' }, arms: { dir: [0.15, -1, 0], bend: 3, fore: [0, 0, 1], thumb: [-1, 0, 0] } },
    // on the pins, past the kneecaps, up the thighs, lockout; the bar stays against the legs
    keys: [{ hips: [0, 0.8466, -0.25], rot: [57, 0, 0], neck: [-15, 0, 0], arms: { dir: [0.15, -1, -0.0976] } }, { hips: [0, 0.8757, -0.2268], rot: [47.5, 0, 0], neck: [-12, 0, 0], arms: { dir: [0.15, -1, -0.0462] } }, { hips: [0, 0.9077, -0.1609], rot: [34, 0, 0], neck: [-8, 0, 0], arms: { dir: [0.15, -1, -0.0291] } }, { hips: [0, 0.9366, -0.1], rot: [16, 0, 0], neck: [-4, 0, 0], arms: { dir: [0.15, -1, 0.1018] } }, { hips: [0, 0.9645, -0.046], arms: { dir: [0.15, -1, 0.2536] } }],
    wrong: { text: 'Rounded back, bar drifts away from the legs', guide: ['spine'], keys: [{ hips: [0, 0.9074, -0.23], rot: [26, 0, 0], spine: [48, 0, 0], neck: [-14, 0, 0], shrug: [0, 10], arms: { dir: [0.15, -1, -0.0109] } }, { hips: [0, 0.9278, -0.15], rot: [17, 0, 0], spine: [45, 0, 0], neck: [-12, 0, 0], shrug: [0, 9], arms: { dir: [0.15, -1, -0.0253] } }, { hips: [0, 0.9635, -0.05], rot: [3, 0, 0], spine: [20, 0, 0], neck: [-5, 0, 0], shrug: [0, 6], arms: { dir: [0.15, -1, 0.1095] } }] },
  },
  'power-clean': {
    primary: ['glutes', 'quads', 'hamstrings'], secondary: ['lower-back', 'upper-back', 'calves', 'forearms'],
    view: [50, 7], barFit: 0.78, fit: [[0.72, 0, 0.3], [0, 1.86, 0]], cycle: 'loop', seconds: 7.1, guide: ['hipL'], gear: [{ type: 'barbell', plates: 'medium' }],
    base: { legs: { at: 'ball', yaw: 14, knee: [0.28, 0, 1] }, arms: { hand: 'bar' } },
    keys: track(CLEAN, 0.05).map(cleanKey),
    wrong: { text: 'Elbows bend early: the arms pull, not the legs', guide: ['elbowL'], keys: track(EARLY, 0.05).map(cleanKey) },
  },
};
