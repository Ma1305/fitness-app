import { T, MAT, group, tube, beam, pad, disc, plate, line, mesh, register } from '../gear.js';

register({
  ...(() => {
    const D = Math.PI / 180, add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    // machines are drawn in the side plane: angles are measured from straight ahead (+z) upwards
    const dir = (deg) => [0, Math.sin(deg * D), Math.cos(deg * D)], nrm = (deg) => dir(deg + 90), X = (p, x) => [x, p[1], p[2]], both = (f) => [f(1), f(-1)], put = (o, p) => o.position.set(p[0], p[1], p[2]);
    // steel between the lamp and the lifter would draw dark stripes on the body
    const noShade = (...kids) => { const o = group(...kids); o.traverse((m) => { m.castShadow = m.receiveShadow = false; }); return o; };
    // upholstered or steel slab: p = middle of its surface, deg = direction of its length, the surface looks to nrm(deg)
    const slab = (p, deg, L, W, th, m, round) => pad(add(p, mul(nrm(deg), -th / 2)), [W, th, L], [-deg, 0, 0], m, round);
    // foot plate: steel tray, rubber face and flush grip strips; p = middle of the surface the feet stand on
    const tread = (p, deg, L, W) => group(slab(add(p, mul(nrm(deg), -0.004)), deg, L, W, 0.03, MAT.frame, 0.008), slab(add(p, mul(nrm(deg), 0.001)), deg, L - 0.04, W - 0.05, 0.012, MAT.rubber, 0.004), [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => slab(add(p, add(mul(dir(deg), i * L * 0.15), mul(nrm(deg), 0.0014))), deg, 0.018, W - 0.09, 0.004, MAT.light, 0.0003)));
    const discs = (p, x, r) => { const o = group(tube([-x - 0.16, 0, 0], [x + 0.16, 0, 0], 0.024, MAT.chrome), both((s) => [plate(s * x, r, 0.05), plate(s * (x + 0.055), r, 0.05)])); put(o, p); return o; };
    // weight stack tower that stands sideways beside the machine; lift(h) raises the selected plates, which never quite touch down
    const tower = (x, z, h) => {
      const slice = (i) => pad([x, 0.11 + i * 0.05, z], [0.1, 0.044, 0.22], null, MAT.plate, 0.004), up = group([7, 8, 9, 10, 11].map(slice), tube([x, 0.12, z], [x, 0.70, z], 0.008, MAT.chrome)), cord = line(0.004);
      return { obj: group(both((s) => [beam([x, 0, z + s * 0.15], [x, h, z + s * 0.15], 0.05), tube([x, 0.08, z + s * 0.06], [x, h, z + s * 0.06], 0.009, MAT.chrome)]), [0, 1, 2, 3, 4, 5, 6].map(slice), beam([x, h, z - 0.175], [x, h, z + 0.175], 0.05), beam([x, 0.025, z - 0.25], [x, 0.025, z + 0.25], 0.06), up, cord), lift: (d) => { up.position.y = d + 0.018; cord.userData.set([x, 0.69 + d, z], [x, h, z]); } };
    };
    // the shorts are drawn about 1 cm nearer than they are, so a belt that lies on them has to be drawn nearer still
    const leather = Object.assign(MAT.wood.clone(), { polygonOffset: true, polygonOffsetUnits: -1700 });
    // leather belt: a band of height h along a mirrored outline given as [x, z] from the front to the left
    const strap = (half, h) => {
      const q = [...half.slice(1).reverse(), [half[0][0], half[0][1]], ...half.slice(1).map(([x, z]) => [-x, z])].map(([x, z]) => new T.Vector2(x, z)), c = new T.SplineCurve(q).getPoints(60), n = c.map((p, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(60, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y); return new T.Vector2(p.x + (b.y - a.y) / l * -0.011, p.y + (b.x - a.x) / l * 0.011); });
      return mesh(new T.ExtrudeGeometry(new T.Shape([...c, ...n.reverse()]), { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, h / 2, 0), leather);
    };
    // bearing post on the far side of a lever, with a cam and the weight stack it lifts; turn(deg) = how far the lever has moved from rest
    const drive = (x, py, pz, h) => { const w = tower(x - 0.31, pz, h || 1.4), c = 0.115; return { obj: group(w.obj, beam([x, 0.03, pz], [x, py, pz], 0.055), beam([x - 0.02, 0.03, pz - 0.25], [x - 0.02, 0.03, pz + 0.25], 0.055), disc([x - 0.045, py, pz], [1, 0, 0], c, 0.022, MAT.light), tube([x - 0.24, py, pz], [x + 0.035, py, pz], 0.02, MAT.chrome), disc([x + 0.03, py, pz], [1, 0, 0], 0.042, 0.03, MAT.light), beam([x - 0.31, 0.025, pz], [x, 0.025, pz], 0.05)), turn: (deg) => w.lift(Math.abs(deg) * D * c) }; };

    return {
      // horizontal leg press: upright seat, foot plate straight ahead on level rails, weight stack beside it
      'leg-machines-horizontal': () => {
        const H = [0, 0.60, 0], A = 112, S = -14, k = dir(S), t = dir(S + 90), c = add([0, 0.7873, 0.7106], mul(t, -0.055)), B = (s, d) => add(H, add(mul(dir(A), s), mul(dir(A + 90), d))), w = tower(-0.62, 0.25, 1.35);
        const o = group(w.obj, slab([0, 0.518, 0.02], 4, 0.36, 0.40, 0.08), slab(B(0.29, 0.082), A - 180, 0.66, 0.34, 0.07), slab(B(0.725, -0.006), A - 177, 0.18, 0.22, 0.06), beam(B(0.55, 0.13), B(0.73, 0.04), 0.045));
        o.add(group(beam([0, 0.03, 0.02], [0, 0.45, 0.02], 0.08), beam([0, 0.03, -0.42], B(0.46, 0.165), 0.055), beam(B(0.46, 0.18), B(0.36, 0.13), 0.05), both((s) => [beam([s * 0.2, 0.03, -0.45], [s * 0.2, 0.03, 1.26], 0.055), tube([s * 0.13, 0.21, 0.40], [s * 0.13, 0.21, 1.22], 0.014, MAT.chrome), beam([s * 0.2, 0.03, 0.40], [s * 0.2, 0.235, 0.40], 0.045), beam([s * 0.2, 0.03, 1.22], [s * 0.2, 0.235, 1.22], 0.045), tube([s * 0.31, 0.5586, 0.0445], [s * 0.31, 0.6814, 0.1305], 0.0165, MAT.grip), beam([s * 0.31, 0.56, 0.045], [s * 0.1, 0.45, 0.03], 0.03)]), [-0.45, 0.02, 1.26].map((z) => beam([-0.2275, 0.03, z], [0.2275, 0.03, z], 0.055)), [0.40, 1.22].map((z) => beam([-0.2225, 0.21, z], [0.2225, 0.21, z], 0.045)), beam([-0.62, 0.03, 0.02], [-0.2, 0.03, 0.02], 0.05)));
        const z0 = c[2] + 0.13, car = group(tread(c, S + 90, 0.54, 0.62), both((s) => [beam([s * 0.13, 0.21, z0 - 0.13], [s * 0.13, 0.21, z0 + 0.13], 0.07, MAT.light), beam(X(add(c, add(mul(t, 0.12), mul(k, 0.03))), s * 0.13), [s * 0.13, 0.22, z0 + 0.09], 0.045), beam(X(add(c, add(mul(t, -0.16), mul(k, 0.03))), s * 0.13), [s * 0.13, 0.22, z0 - 0.09], 0.045)]), beam([-0.13, 0.21, z0], [0.13, 0.21, z0], 0.05)), pull = line(0.005);
        o.add(car, pull, disc([-0.032, 0.25, 0.42], [0, 1, 0], 0.035, 0.018, MAT.light), tube([-0.032, 0.25, 0.386], [-0.555, 0.125, 0.25], 0.005, MAT.cable), disc([-0.555, 0.09, 0.25], [0, 0, 1], 0.035, 0.018, MAT.light), beam([-0.62, 0.075, 0.25], [-0.545, 0.09, 0.25], 0.024), tube([-0.59, 0.09, 0.25], [-0.59, 1.33, 0.25], 0.005, MAT.cable));
        return { obj: o, update: (st) => { const b = mul(add(st.side.L.soleW, st.side.R.soleW), 0.5), d = dot(sub(X(b, 0), c), k) / k[2]; put(car, [0, 0, d]); pull.userData.set([0, 0.25, 0.42], [0, 0.22, z0 + d]); w.lift(Math.max(0, d)); } };
      },
      // 45 degree sled for one leg: the platform follows the foot named by `foot`. ball = height of the ball of the foot above the lower edge
      'leg-machines-sled': (g) => {
        const H = [0, 0.46, 0], RAIL = 45, SOLE = 33, LOW = 0.36, EDGE = 0.096, u = dir(RAIL), v = dir(RAIL - 90), k = dir(SOLE), t = dir(SOLE + 90), up = g.ball || 0.3;
        const P = (s, d, x) => add([x || 0, 0, 0], add(H, add(mul(u, s), mul(v, d)))), B = (s, d) => add(H, add(mul(dir(149), s), mul(dir(239), d))); const top = P(1.34, LOW); const o = group();
        o.add(slab(B(0.245, 0.081), -31, 0.71, 0.34, 0.07), slab(B(0.715, -0.001), -28, 0.19, 0.24, 0.06), beam(B(0.55, 0.13), B(0.74, 0.04), 0.045), slab(add(H, add(mul(nrm(20), -0.088), mul(dir(20), 0.03))), 20, 0.22, 0.36, 0.07));
        for (const s of [1, -1]) o.add(beam([s * 0.25, 0.03, -0.62], [s * 0.25, 0.03, top[2] + 0.12], 0.055), beam(P(0.02, LOW, s * 0.25), X(top, s * 0.25), 0.055), tube(P(0.12, LOW - 0.045, s * 0.25), P(1.32, LOW - 0.045, s * 0.25), 0.012, MAT.chrome), beam(X(top, s * 0.25), [s * 0.25, 0.03, top[2]], 0.055));
        o.add(beam([-0.25, 0.03, -0.62], [0.25, 0.03, -0.62], 0.055), beam([-0.25, 0.03, top[2] + 0.1], [0.25, 0.03, top[2] + 0.1], 0.055), beam([-0.25, top[1], top[2]], [0.25, top[1], top[2]], 0.055), beam([0, 0.03, -0.62], B(0.5, 0.18), 0.05), beam([-0.25, 0.03, 0.06], [0.25, 0.03, 0.06], 0.055), beam([0, 0.03, 0.06], [0, 0.33, 0.055], 0.06));
        for (const s of [1, -1]) { const p = [s * 0.31, 0.53, 0.13], q = dir(72); o.add(tube(add(p, mul(q, -0.075)), add(p, mul(q, 0.075)), 0.0165, MAT.grip), beam(add(p, mul(q, -0.07)), P(0.14, LOW, s * 0.25), 0.028)); }
        const sled = group(tread(mul(t, 0.25), SOLE + 90, 0.5, 0.6)); const low = LOW - EDGE - 0.045, E = (s, x) => X(add(mul(u, s), mul(v, low)), x);
        for (const s of [1, -1]) sled.add(beam(E(0.2, s * 0.25), E(0.41, s * 0.25), 0.07, MAT.light), beam(X(add(mul(t, 0.1), mul(k, 0.03)), s * 0.25), E(0.23, s * 0.25), 0.045), beam(X(add(mul(t, 0.42), mul(k, 0.03)), s * 0.25), E(0.4, s * 0.25), 0.045));
        sled.add(discs(add(mul(t, 0.16), mul(k, 0.25)), 0.36, 0.2)); o.add(sled);
        return { obj: o, update: (st) => { const b = st.side[g.foot || 'L'].soleW; put(sled, P(dot(sub(X(b, 0), H), u) - up * dot(t, u), EDGE)); } };
      },
      // pendulum squat as the commercial machines are built: pivot high in front of the lifter, two arms that run back past the shoulders to the pads, plates behind the pads,
      // counterweight in front of the pivot, steep fixed foot plate and a stop under the back pad
      'leg-machines-pendulum': () => {
        const P = [0, 1.5959, 0.7162], H = [0, 1.0471, -0.2875], U = [0, 1.3779, -0.4305], A = 106, PLATE = 32, X0 = 0.37, r = dir(A), b = dir(A + 90), S = (s, d, x) => add([x || 0, 0, 0], add(sub(H, P), add(mul(r, s), mul(b, d))));
        const arm = group(slab(S(0.235, 0.087), A - 180, 0.75, 0.32, 0.07), slab(S(0.735, 0.072), A - 180, 0.2, 0.2, 0.06), beam(S(-0.06, 0.179), S(0.81, 0.179), 0.05), beam(S(0.735, 0.13), S(0.735, 0.16), 0.08), discs(S(0.655, 0.30), 0.36, 0.2), beam(S(0.655, 0.179), S(0.655, 0.30), 0.05), both((s) => pad(S(0.576, -0.022, s * 0.158), [0.11, 0.075, 0.21], [90 - A, 0, 0])), noShade(both((s) => [
          beam([s * 0.30, 0, 0], S(0.655, 0.30, s * 0.30), 0.042, MAT.light), beam(S(0.566, -0.02, s * 0.29), S(0.566, -0.02, s * 0.20), 0.04), tube(S(0.385, -0.40, s * 0.135), S(0.385, -0.40, s * 0.285), 0.0165, MAT.grip), tube(S(0.455, -0.40, s * 0.29), S(0.372, -0.40, s * 0.29), 0.013, MAT.chrome)]),
          tube([-X0 - 0.03, 0, 0], [X0 + 0.03, 0, 0], 0.026, MAT.chrome), beam([0, 0, 0], [0, -0.14, 0.40], 0.05), beam([-0.30, 0, 0.02], [0.30, 0, 0.02], 0.045), [-0.075, 0, 0.075].map((x) => disc([x, -0.16, 0.45], [1, 0, 0], 0.13, 0.068)))); put(arm, P);
        const F = add([0, 0.38, 0.40], mul(dir(PLATE), 0.10)), o = group(tread(F, PLATE, 0.62, 0.60), both((s) => [beam([s * X0, 0.03, -0.72], [s * X0, 0.03, 0.98], 0.06), beam([s * 0.25, 0.03, 0.26], [s * 0.25, 0.24, 0.26], 0.05)]), [-0.72, -0.17, 0.26, 0.98].map((z) => beam([-X0, 0.03, z], [X0, 0.03, z], 0.06)),
          noShade(both((s) => [beam([s * X0, 0.03, P[2]], [s * X0, 1.72, P[2]], 0.06), disc([s * (X0 + 0.04), P[1], P[2]], [1, 0, 0], 0.05, 0.025, MAT.light)]), beam([-X0 - 0.03, 1.72, P[2]], [X0 + 0.03, 1.72, P[2]], 0.06), beam([-X0, 0.51, P[2]], [X0, 0.51, P[2]], 0.05)), beam([0, 0.03, -0.17], [0, 0.42, -0.05], 0.055), pad([0, 0.445, -0.042], [0.11, 0.05, 0.09], [-17, 0, 0], MAT.rubber), arm);
        const a0 = Math.atan2(U[1] - P[1], U[2] - P[2]);
        return { obj: o, update: (st) => { const u = st.rig.P.spine01; arm.rotation.x = a0 - Math.atan2(u[1] - P[1], u[2] - P[2]); } };
      },
      // belt squat: the belt hangs on a chain and a cable that runs through a slot between the feet, under the platform and up a slim tower, where it lifts a trolley with plates
      'leg-machines-belt': () => {
        const Y = 0.20, ring = [0, 0.90, 0.150], SLOT = [0, Y - 0.02, 0.06], TOP = 1.58, z = 0.82, LINKS = 7;
        const belt = strap([[0, 0.144], [0.083, 0.140], [0.147, 0.125], [0.181, 0.085], [0.183, 0.03], [0.172, -0.028], [0.133, -0.075], [0.068, -0.094], [0, -0.094]], 0.085); belt.position.set(0, 1.0, 0); belt.rotation.x = 5 * D;
        const wrap = group(belt, both((s) => beam([s * 0.085, 0.965, 0.148], add(ring, [s * 0.012, 0, 0]), 0.024, leather, 0.006)), tube(add(ring, [-0.026, 0, 0]), add(ring, [0.026, 0, 0]), 0.008, MAT.chrome));
        // chain of LINKS links hanging down from its first link, then a snap hook on the end of the cable
        const link = (i) => { const o = mesh(new T.TorusGeometry(0.0135, 0.0042, 8, 18), MAT.chrome); o.scale.y = 1.55; o.rotation.y = i % 2 * Math.PI / 2; o.position.y = -0.018 - i * 0.034; return o; };
        const chain = group([...Array(LINKS).keys()].map(link), tube([0, -0.018 - LINKS * 0.034, 0], [0, 0.008 - LINKS * 0.034, 0], 0.009, MAT.chrome)), cord = line(0.0055), lift = line(0.005);
        const car = group(pad([0, 0, 0], [0.20, 0.17, 0.08], null, MAT.light, 0.008), discs([0, 0, 0], 0.205, 0.2));
        const o = group(wrap, chain, cord, pad([0, Y - 0.03, 0.05], [1.0, 0.055, 0.86], null, MAT.frame, 0.01), pad([0, Y - 0.003, 0.05], [0.93, 0.008, 0.79], null, MAT.rubber, 0.003), pad([0, Y - 0.001, SLOT[2]], [0.07, 0.008, 0.20], null, MAT.light, 0.003), pad([0, Y + 0.0005, SLOT[2]], [0.034, 0.008, 0.16], null, MAT.grip, 0.003), both((s) => [-0.33, 0.43].map((q) => beam([s * 0.45, 0, q], [s * 0.45, Y - 0.05, q], 0.06))),
          beam([0, 0.03, 0.40], [0, 0.03, 1.12], 0.07), beam([-0.36, 0.03, 1.12], [0.36, 0.03, 1.12], 0.06),
          noShade(lift, car, both((s) => [tube([s * 0.065, 0.06, z], [s * 0.065, TOP + 0.02, z], 0.014, MAT.chrome), beam([s * 0.12, 0.03, 0.62], [s * 0.12, 1.25, 0.62], 0.045), beam([s * 0.15, 1.22, 0.63], [s * 0.15, 1.22, 0.405], 0.03), tube([s * 0.14, 1.22, 0.42], [s * 0.345, 1.22, 0.42], 0.0165, MAT.grip)]), beam([-0.142, 0.06, 0.62], [0.142, 0.06, 0.62], 0.05), beam([-0.142, 1.22, 0.62], [0.142, 1.22, 0.62], 0.045),
            beam([0, 0.03, z + 0.12], [0, TOP + 0.05, z + 0.12], 0.07), beam([0, TOP + 0.045, z - 0.05], [0, TOP + 0.045, z + 0.155], 0.07), disc([0, TOP - 0.03, z + 0.02], [1, 0, 0], 0.05, 0.025, MAT.light)));
        return { obj: o, update: (st) => {
          put(wrap, st.carry('hips', [0, 0, 0])); wrap.quaternion.set(...st.rig.R.hips); const c = st.carry('hips', ring), v = sub(SLOT, c), l = Math.hypot(...v), u = mul(v, 1 / l);
          put(chain, c); chain.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(...u)); cord.userData.set(add(c, mul(u, LINKS * 0.034 + 0.01)), SLOT);
          const y = 0.03 + l; put(car, [0, y, z]); lift.userData.set([0, y + 0.08, z], [0, TOP - 0.03, z]);
        } };
      },
      // hip thrust machine: the back pad and two arms turn together about one axis; the belt across the hips is fixed to the ends of the arms
      'leg-machines-thrust': () => {
        const Q = [0, 0.422, -0.40], S = 0.33, B = 0.145, x = 0.32, rest = Math.atan2(B, S), low = 31, at = (s, d, q) => [q || 0, B - d, S - s], w = drive(-0.42, Q[1], Q[2], 1.1);
        // drawn lying flat: s = distance from the hips towards the head, d = distance behind the line through the hips
        const arm = group(pad([0, 0.003, 0], [0.50, 0.125, 0.26], null, null, 0.05), tube([-x, 0, 0], [x, 0, 0], 0.02, MAT.chrome), both((s) => [beam([s * x, 0, -0.03], at(0.03, 0.065, s * x), 0.042), disc(at(0.045, 0.06, s * (x - 0.03)), [1, 0, 0], 0.024, 0.03, MAT.light)])); put(arm, Q);
        const belt = strap([[0, 0.144], [0.075, 0.139], [0.13, 0.122], [0.172, 0.082], [0.205, 0.035], [0.25, -0.012], [0.30, -0.056]], 0.075); belt.position.set(0, 1.0, 0);
        const wrap = group(belt), F = add([0, 0.052, 0.38], mul(dir(10), 0.10)), o = group(w.obj, arm, wrap, tube([-0.42, Q[1], Q[2]], [0.42, Q[1], Q[2]], 0.016, MAT.chrome), beam([0.385, 0.03, Q[2]], [0.385, Q[1], Q[2]], 0.055), disc([0.42, Q[1], Q[2]], [1, 0, 0], 0.045, 0.02, MAT.light), both((s) => beam([s * 0.385, 0.03, -0.66], [s * 0.385, 0.03, 0.66], 0.055)), [-0.66, 0.22, 0.66].map((z) => beam([-0.385, 0.03, z], [0.385, 0.03, z], 0.055)), tread(F, 10, 0.38, 0.60));
        return { obj: o, update: (st) => { const h = mul(add(st.side.L.hipW, st.side.R.hipW), 0.5), a = rest - Math.atan2(h[1] - Q[1], h[2] - Q[2]); arm.rotation.x = a; w.turn(90 - low - a / D); put(wrap, st.carry('hips', [0, 0, 0])); wrap.quaternion.set(...st.rig.R.hips); } };
      },
      // glute kickback: chest and elbow pads on a column, one foot on the step, the other on a pedal that swivels at the end of a hanging arm
      'leg-machines-kick': () => {
        const C = [0.78, -0.4366], R = 0.5302, x = -0.36, P = 50, H = [0, 0.99, 0], w = drive(x, ...C), B = (s, d) => add(H, add(mul(dir(90 - P), s), mul(dir(-P), d)));
        const arm = group(beam([x, 0.05, 0], [x, -R - 0.02, 0], 0.05, MAT.light), tube([x, -R, 0], [0.20, -R, 0], 0.017, MAT.chrome)); arm.position.set(0, ...C);
        const pedal = group(pad([0.197, -0.013, 0.055], [0.15, 0.024, 0.25], null, MAT.frame, 0.008), pad([0.197, -0.003, 0.055], [0.135, 0.008, 0.235], null, MAT.rubber, 0.003), pad([0.197, 0.012, -0.066], [0.14, 0.05, 0.014], null, MAT.frame, 0.004), beam([0.17, -0.045, 0.031], [0.17, -0.02, 0.031], 0.03), beam([0.225, -0.045, 0.031], [0.225, -0.02, 0.031], 0.03));
        const chest = B(0.325, 0.134), back = add(chest, mul(dir(-P), 0.07)), post = [0, 0.03, 0.72];
        const o = group(w.obj, arm, pedal, slab(chest, 90 - P, 0.37, 0.30, 0.07), beam(back, [0, 0.62, 0.72], 0.055), beam(post, [0, 0.98, 0.72], 0.07), beam([0, 0.03, -0.35], [0, 0.03, 0.80], 0.06), beam([-0.28, 0.03, 0.78], [0.28, 0.03, 0.78], 0.06), beam([x, 0.03, -0.32], [0, 0.03, -0.32], 0.055),
          both((s) => [pad([s * 0.155, 0.026, 0.10], [0.23, 0.028, 0.40], null, MAT.frame, 0.006), pad([s * 0.155, 0.037, 0.10], [0.205, 0.008, 0.375], null, MAT.rubber, 0.003), pad([s * 0.225, 0.956, 0.55], [0.13, 0.055, 0.26]), beam([s * 0.225, 0.93, 0.60], [0, 0.88, 0.72], 0.04), tube([s * 0.225, 0.93, 0.80], [s * 0.225, 1.09, 0.80], 0.0165, MAT.grip), beam([s * 0.225, 0.935, 0.60], [s * 0.225, 0.935, 0.81], 0.03)]));
        return { obj: o, update: (st) => {
          const q = st.rig.R.footL; put(pedal, st.carry('footL', [0, 0, 0])); pedal.quaternion.set(...q); const h = st.carry('footL', [0.2, -0.045, 0.031]), a = Math.atan2(h[2] - C[1], C[0] - h[1]); arm.rotation.x = -a; w.turn(a / D - 35.9);
        } };
      },
      // standing leg curl: thigh pad, forearm pads and handles in front, step for the standing foot, lever with one roller behind the ankle
      'leg-machines-curl': () => {
        const K = [0.5955, 0], x = -0.36, w = drive(x, ...K), r = 0.054, along = 0.84;
        const arm = group(beam([0, -0.05, 0], [0, 1, 0], 0.045, MAT.light)), bar = arm.children[0]; arm.position.set(x, ...K); const roll = group(tube([0.03, 0, 0], [0.24, 0, 0], r, MAT.pad), tube([x, 0, 0], [0.255, 0, 0], 0.015, MAT.chrome));
        const o = group(w.obj, arm, roll, slab([0, 0.835, 0.118], 87, 0.36, 0.40, 0.07, null, 0.03), beam([0, 0.80, 0.18], [0, 0.80, 0.42], 0.06), beam([0, 0.03, 0.42], [0, 1.09, 0.42], 0.07), pad([-0.12, 0.035, 0.02], [0.2, 0.07, 0.36], null, MAT.frame, 0.01), pad([-0.12, 0.068, 0.02], [0.18, 0.008, 0.34], null, MAT.rubber, 0.003), beam([0, 0.03, -0.02], [0, 0.03, 0.78], 0.06), beam([-0.28, 0.03, 0.74], [0.28, 0.03, 0.74], 0.06), beam([x, 0.03, 0.02], [0, 0.03, 0.02], 0.055), pad([0, 1.115, 0.40], [0.56, 0.06, 0.26]),
          both((s) => [tube([s * 0.18, 1.13, 0.66], [s * 0.18, 1.28, 0.66], 0.0165, MAT.grip), beam([s * 0.18, 1.085, 0.42], [s * 0.18, 1.085, 0.67], 0.03), beam([s * 0.18, 1.08, 0.66], [s * 0.18, 1.14, 0.66], 0.03)]));
        return { obj: o, update: (st) => {
          const a = st.side.L, sh = sub(a.ankleW, a.kneeW), L = Math.hypot(...sh), ax = mul(sh, 1 / L), f = sub(st.carry('shinAL', add(st.rig.J.shinAL, [0, 0, 1])), a.kneeW), n = sub(f, mul(ax, dot(f, ax))), c = add(add(a.kneeW, mul(sh, along)), mul(n, -(0.042 + r) / Math.hypot(...n)));
          put(roll, [0, c[1], c[2]]); const d = [c[1] - K[0], c[2] - K[1]], l = Math.hypot(...d), t = Math.atan2(d[1], d[0]); bar.scale.y = l; bar.position.y = l / 2; arm.rotation.x = t; w.turn(((t / D + 360) % 360) - 198);
        } };
      },
    };
  })(),
});

const D = Math.PI / 180;
// blend of two poses; keys at the places `at` (0..1) between them. Where a knee opens or closes the places are equal steps of its angle, so that the leg does not snap straight at the end
const between = (a, b, t) => (typeof a === 'number' ? a + (b - a) * t : Array.isArray(a) ? a.map((x, i) => between(x, b[i], t)) : Object.fromEntries(Object.keys(a).map((k) => [k, between(a[k], b[k], t)])));
const steps = (at, a, b) => at.map((t) => between(a, b, t)), EVEN = [0, 1, 2, 3, 4, 5, 6].map((i) => i / 6);
// a point h turned about the pivot p (both [height, z]) by a degrees, + = the part behind the pivot sinks
const about = (p, h, a) => { const y = h[0] - p[0], z = h[1] - p[1]; return [0, p[0] + y * Math.cos(a * D) + z * Math.sin(a * D), p[1] - y * Math.sin(a * D) + z * Math.cos(a * D)]; };
// pendulum squat with the arm swung by a degrees, and the swing at seven equal steps of the knee angle
const swing = (a) => ({ hips: about([1.5959, 0.7162], [1.0471, -0.2875], a), rot: [-18.5 - a, 0, 0], neck: [6 + a * 0.6, 0, 0] }), SWING = [0, 1.36, 3.76, 7.13, 11.37, 16.37, 22];
// hip thrust: hips and trunk turn together about the axis of the back pad
const thrust = (deg, look) => EVEN.map((t) => ({ hips: about([0.422, -0.40], [0.2138, -0.1058], deg * t), rot: [-31 - deg * t, 0, 0], look: [0, 0.2 + (look - 0.2) * t, 1] }));
// left foot on the kickback pedal, which hangs from an arm at `a` degrees from straight down (+ = forward) and is tilted by p degrees
const pedal = (a, p) => ({ foot: [0.128, 0.78 - 0.5302 * Math.cos(a * D) + 0.1187 * Math.cos(p * D) + 0.012 * Math.sin(p * D), -0.4366 + 0.5302 * Math.sin(a * D) + 0.1187 * Math.sin(p * D) - 0.012 * Math.cos(p * D)], pitch: p });
// calf raise on a step of 10 cm: the foot tilts from -16 to 46 degrees about its ball, the straight body leans just enough to stay above it
const calf = (t) => { const p = (-16 + 62 * t) * D, q = (9 - 6 * t) * D, y = 0.10 + 0.0095 * t; return { hips: [0, y + 0.074 * Math.cos(p) + 0.146 * Math.sin(p) + 0.893 * Math.cos(q), 0.074 * Math.sin(p) - 0.146 * Math.cos(p) + 0.893 * Math.sin(q)], rot: [5 - 3.5 * t, 0, 0], neck: [-3 + 3 * t, 0, 0], legs: { foot: [0.11, y, 0], pitch: -16 + 62 * t } }; };

export const MOVES = {
  'seated-leg-press': {
    view: [105, 8], tempo: [1.3, 0.25, 2.1, 0.35], guide: ['kneeL'], primary: ['quads', 'glutes'], secondary: ['hamstrings', 'hip-adductors', 'calves'], gear: [{ type: 'leg-machines-horizontal' }], fit: [[0, 0.02, 0.3], [0, 0.6, 1.1], [0, 1.2, -0.42]],
    base: { hips: [0, 0.60, 0], rot: [-24, 0, 0], spine: [6, 0, 0], neck: [12, 0, 0], shrug: [-4, -4], arms: { grip: [0.31, 0.62, 0.0875], thumb: [0, 0.819, 0.574], elbow: [0.7, -0.4, -0.8], curl: 0.85 }, legs: { yaw: 36.09, pitch: -72.85, roll: 34.86, knee: [0.24, 1, -0.3] } },
    keys: steps([0, 0.261, 0.488, 0.678, 0.827, 0.935, 1], { legs: { foot: [0.165, 0.6472, 0.6757] } }, { legs: { foot: [0.165, 0.6472, 0.9560] } }),
    wrong: { text: 'Heels lift off the plate and only the toes push', guide: ['ankleL'], base: { legs: { at: 'ball' } }, keys: steps([0, 0.263, 0.49, 0.678, 0.827, 0.935, 1], { legs: { foot: [0.1827, 0.7873, 0.7214], yaw: 19.88, pitch: -60.3, roll: 19.88, toes: -74.3 } }, { legs: { foot: [0.1827, 0.7873, 1.0290], yaw: 12.27, pitch: -44.96, roll: 13.77, toes: -74.96 } }) },
  },
  'single-leg-press': {
    view: [143, 19], tempo: [2.1, 0.2, 1.4, 0.35], side: 'L', guide: ['kneeL'], primary: ['quads', 'glutes'], secondary: ['hamstrings', 'hip-adductors', 'calves'], gear: [{ type: 'leg-machines-sled', foot: 'L', ball: 0.28 }], fit: [[0.42, 1.31, 0.92], [0.3, 1.46, 0.45], [0, 0, 0.3]],
    base: { hips: [0, 0.46, 0], rot: [-62, 0, 0], spine: [6, 0, 0], neck: [12, 0, 0], shrug: [-4, -4], arms: { grip: [0.31, 0.53, 0.13], thumb: [0, 0.951, 0.309], elbow: [1, -0.3, -0.3], curl: 0.85 }, legL: { yaw: -14.47, pitch: -123.85, roll: -12.10, knee: [0.2, 1, -0.8] }, legR: { foot: [-0.12, 0, 0.45], yaw: 4, knee: [-0.05, 1, 0.6] } },
    keys: steps([0, 0.071, 0.183, 0.334, 0.522, 0.745, 1], { legL: { foot: [0.12, 1.1741, 0.6361] } }, { legL: { foot: [0.12, 0.9702, 0.4322] } }),
    wrong: { text: 'Knee falls inward and the hip lifts off the pad', keys: steps([0, 0.069, 0.18, 0.331, 0.52, 0.745, 1], { hips: [0, 0.46, 0], rot: [-62, 0, 0], spine: [6, 0, 0], legL: { foot: [0.12, 1.1741, 0.6361], knee: [0.2, 1, -0.8] } }, { hips: [0.01, 0.485, 0.02], rot: [-60, -28, -24], spine: [6, 0, 14], legL: { foot: [0.12, 0.9702, 0.4322], knee: [-0.75, 1, -0.8] } }) },
  },
  'pendulum-squat': {
    view: [97, 14], tempo: [2.3, 0.2, 1.4, 0.4], guide: ['kneeL'], primary: ['quads', 'glutes'], secondary: ['hip-adductors', 'hamstrings', 'calves'], gear: [{ type: 'leg-machines-pendulum' }], fit: [[0, 0.02, 0.7], [0, 1.5, 0.76], [0, 1.5, -0.86]],
    base: { spine: [4, 0, 0], arms: { in: 'chest', grip: [0.21, -0.0011, 0.3783], thumb: [-1, 0, 0], elbow: [0.25, -1, -0.1], curl: 0.85 }, legs: { foot: [0.17, 0.38, 0.40], yaw: 14.07, pitch: -31.22, roll: 7.4, knee: [0.3, 1, 0.8] } },
    keys: SWING.map(swing),
    // the shoulders stay under the pads while the pelvis tucks under: height, z and tilt of the hips, bend of the back, tilt of the head
    wrong: { text: 'Hips come off the pad and the lower back rounds', guide: ['spine'], keys: [[1.0471, -0.2875, -18.5, 4, 6], [1.0258, -0.2728, -20.5, 4.7, 7], [0.9907, -0.2443, -24.8, 6.8, 8], [0.945, -0.2003, -31.5, 10.3, 10], [0.8927, -0.1391, -41, 15.8, 12], [0.8386, -0.0588, -53.6, 23.4, 15], [0.7872, 0.0445, -70.5, 34, 19]].map(([y, z, r, f, n]) => ({ hips: [0, y, z], rot: [r, 0, 0], spine: [f, 0, 0], neck: [n, 0, 0] })) },
  },
  'belt-squat': {
    view: [62, 9], tempo: [2.0, 0.2, 1.3, 0.5], guide: ['kneeL'], primary: ['quads', 'glutes'], secondary: ['hip-adductors', 'hamstrings', 'calves'], gear: [{ type: 'leg-machines-belt' }], fit: [[0.33, 0.02, 0.84], [0, 0.02, -0.4]],
    base: { arms: { grip: [0.25, 1.22, 0.42], thumb: [-1, 0, 0], elbow: [0.4, -1, -0.25], curl: 0.85 }, legs: { foot: [0.20, 0.20, 0], yaw: 16, knee: [0.4, 0, 1] } },
    keys: [0, 0.0425, 0.1345, 0.2748, 0.4626, 0.6997, 1].map((t) => ({ hips: [0, 1.162 - 0.4849 * t, 0.01 - 0.182 * t], rot: [2 + 14 * t, 0, 0], neck: [-8 * t, 0, 0] })), // equal steps of the knee angle
    wrong: { text: 'Hips go back while the knees hardly bend', guide: ['hipL'], keys: [0, 0.0426, 0.1188, 0.2329, 0.3941, 0.6238, 1].map((t) => ({ hips: [0, 1.162 - 0.127 * t, 0.01 - 0.245 * t], rot: [2 + 44 * t, 0, 0], spine: [6 * t, 0, 0], neck: [-20 * t, 0, 0] })) },
  },
  'hip-thrust-machine': {
    view: [70, 4], tempo: [1.0, 1.0, 1.9, 0.3], guide: ['hipL'], primary: ['glutes'], secondary: ['hamstrings', 'quads', 'hip-adductors'], gear: [{ type: 'leg-machines-thrust' }], fit: [[0.3, 0, 0.6], [0.3, 0, -0.6]],
    base: { spine: [3, 0, 0], armL: { in: 'chest', flat: [-0.068, 0.051, 0.113], fingers: [-0.807, 1.175, 0.19], palm: [0.45, -0.613, -1.559], elbow: [0.68, -0.349, -0.054], hand: 'relax', curl: 0.67 }, armR: { in: 'chest', flat: [0.083, 0.007, 0.138], fingers: [0.894, 0.216, -0.148], palm: [-0.257, -0.064, -0.434], elbow: [-0.116, -0.429, 0.619], hand: 'relax', curl: 0.72 }, legs: { foot: [0.17, 0.052, 0.38], yaw: 12.2, pitch: -9.8, roll: 2.1, knee: [0.14, 1, 0.5] } },
    keys: thrust(60, 1.3),
    wrong: { text: 'Hips stop short and the body never gets straight', keys: thrust(31, 0.6) },
  },
  'glute-kickback-machine': {
    view: [98, 6], tempo: [1.1, 1.0, 2.2, 0.3], side: 'L', guide: ['hipL'], primary: ['glutes'], secondary: ['hamstrings'], gear: [{ type: 'leg-machines-kick' }], fit: [[0, 0.02, 0.75]],
    base: { hips: [0, 0.99, 0], rot: [50, 0, 0], spine: [-4, 0, 0], neck: [-20, 0, 0], arms: { grip: [0.225, 1.01, 0.80], thumb: [0, 1, 0], elbow: [0.3, -1, 0.1], curl: 0.85 }, legL: { at: 'ankle', yaw: 3, knee: [0.03, 0, 1] }, legR: { foot: [-0.12, 0.04, 0.05], yaw: 8, knee: [-0.1, 0, 1] } },
    keys: EVEN.map((t) => ({ legL: pedal(35.88 - 85.75 * t, 46 + 14 * t) })),
    // the chest stays on the pad while the pelvis tips forward: height, z and tilt of the hips, bend of the back, tilt of the head, then the pedal
    wrong: { text: 'Arching the lower back to kick higher', guide: ['spine'], keys: [[0.99, 0, 50, -4, -20, 35.88, 46], [0.99, 0, 50, -4, -20, 18.6, 50.3], [0.9901, -0.0011, 50.9, -5.5, -19.8, 1.3, 54.7], [0.9912, -0.0084, 56.5, -15.1, -18.4, -16.1, 59], [0.9938, -0.0177, 64.6, -29.1, -16.5, -33.4, 63.3], [0.9971, -0.0249, 71.8, -41.6, -14.8, -50.7, 67.7], [0.9988, -0.0277, 75, -47, -14, -68, 72]].map(([y, z, r, f, n, a, p]) => ({ hips: [0, y, z], rot: [r, 0, 0], spine: [f, 0, 0], neck: [n, 0, 0], legL: pedal(a, p) })) },
  },
  'standing-leg-curl': {
    view: [116, 7], tempo: [1.2, 1.0, 2.3, 0.3], side: 'L', guide: ['kneeL'], primary: ['hamstrings'], secondary: ['calves'], gear: [{ type: 'leg-machines-curl' }], fit: [[0, 0.02, 0.7], [0, 0.02, -0.3]],
    base: { hips: [0, 1.036, 0], rot: [27, 0, 0], spine: [4, 0, 0], neck: [-14, 0, 0], arms: { grip: [0.18, 1.208, 0.66], thumb: [0, 1, 0], elbow: [0.3, -1, 0.2], curl: 0.85 }, legL: { dir: [0.03, -1, 0], knee: [0, 0, 1], ankle: -4 }, legR: { foot: [-0.115, 0.07, -0.02], yaw: 8, knee: [-0.05, 0, 1] } },
    keys: [{ legL: { bend: 5 } }, { legL: { bend: 118 } }],
    wrong: { text: 'Hip bends and the thigh leaves the pad', guide: ['hipL'], keys: [{ legL: { bend: 5 } }, { hips: [0, 1.0097, -0.15], rot: [39, 0, 0], neck: [-22, 0, 0], arms: { elbow: [1, -0.3, 0] }, legL: { dir: [0.03, -0.9398, 0.3404], bend: 84 } }] },
  },
  'dumbbell-calf-raise': {
    view: [128, 5], tempo: [1.8, 0.5, 2.1, 1.1], guide: ['ankleL'], primary: ['calves'], secondary: [], gear: [{ type: 'dumbbell', hand: 'L' }, { type: 'dumbbell', hand: 'R' }, { type: 'box', size: [0.62, 0.10, 0.24], p: [0, 0, 0.07], wood: true }], fit: [[0, 0, 0.2], [0, 0, -0.1]],
    base: { legs: { foot: [0.11, 0.10, 0], at: 'ball', yaw: 5 }, arms: { dir: [0.17, -1, 0.02], bend: 10, fore: [0, 0, 1], thumb: [0, 0, 1] } },
    keys: EVEN.map(calf),
    wrong: { text: 'Short, bouncy reps with bent knees', guide: ['kneeL'], tempo: [0.45, 0, 0.45, 0.1], keys: [{ hips: [0, 0.9916, -0.07], rot: [11, 0, 0], neck: [-8, 0, 0], legs: { pitch: -5 } }, { hips: [0, 1.0859, -0.02], rot: [5, 0, 0], neck: [-3, 0, 0], legs: { pitch: 16 } }] },
  },
};
