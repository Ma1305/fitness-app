/* Treadmills and bikes: walking, incline walking, running, intervals, stationary bike, air bike, road bike. */
import { T, materials as MAT, group, tube, beam, path, ball, pad, disc, at, line, register, mesh, qrot } from '../gear.js';

const cached = (make) => { const made = {}; return (...k) => (made[k] = made[k] || make(...k)); };
const paint = cached((color, roughness, metalness) => new T.MeshStandardMaterial({ color, roughness, metalness: metalness || 0 })), glow = cached((color) => new T.MeshBasicMaterial({ color })), roadPaint = cached(() => new T.MeshBasicMaterial({ color: 0x9fb2cf, transparent: true, depthWrite: false })); // one per mark, each fades on its own
const STEEL = () => paint(0x565b65, 0.42, 0.6), DARK = () => paint(0x24262c, 0.6, 0.2), SHELL = () => paint(0x2f323a, 0.8);
/* Fixed parts that share a material become one mesh, so a machine of a hundred parts costs a handful of draw calls. Parts made with `live` stay separate and can move. */
const bake = (...parts) => {
  const by = new Map(), out = group(), o = group(...parts); o.updateMatrixWorld(true);
  const walk = (m) => { if (m.userData.live) return out.add(m); if (m.isInstancedMesh) { m.matrixWorld.decompose(m.position, m.quaternion, m.scale); return out.add(m); } if (m.isMesh) by.set(m.material, [...(by.get(m.material) || []), m]); m.children.slice().forEach(walk); }; walk(o);
  by.forEach((list, mat) => {
    const P = [], N = [], I = []; for (const m of list) { const g = m.geometry, k = P.length / 3, p = g.attributes.position.clone().applyMatrix4(m.matrixWorld), n = g.attributes.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(m.matrixWorld)); for (const v of p.array) P.push(v); for (const v of n.array) N.push(v); if (g.index) for (const i of g.index.array) I.push(i + k); else for (let i = 0; i < p.count; i++) I.push(i + k); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); out.add(mesh(g, mat)); });
  return out;
};
const live = (...parts) => { const g = bake(...parts); g.userData.live = true; return g; }, rod = (r, m) => { const l = line(r, m); l.userData.live = true; return l; };
const slab = (p, size, m) => { const o = mesh(new T.BoxGeometry(...size), m); o.position.set(...p); return o; };
// solid with the side profile `pts` ([forward, up] points), extruded across to width w
const hull = (pts, w, m, x = 0, bevel = 0.012) => {
  const s = new T.Shape(pts.map(([z, y]) => new T.Vector2(z, y))), e = Math.min(bevel, w * 0.4), d = w - 2 * e;
  const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: e, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3 }); g.translate(0, 0, -d / 2); g.rotateY(-Math.PI / 2); g.translate(x, 0, 0); return mesh(g, m);
};
// wheel parts around the x axis: a ring, and copies of one bar or blade set at the given angles in a single draw call
const ring = (R, r, m, x = 0) => { const g = new T.TorusGeometry(R, r, 8, 60); g.rotateY(Math.PI / 2); g.translate(x, 0, 0); return mesh(g, m); };
const around = (geo, angles, m) => { const o = new T.InstancedMesh(geo, m, angles.length), t = new T.Matrix4(); angles.forEach((w, i) => o.setMatrixAt(i, t.makeRotationX(w))); o.castShadow = o.receiveShadow = true; return o; };
const spoke = (a, b, r, x = 0) => new T.CylinderGeometry(r, r, b - a, 6).translate(x, (a + b) / 2, 0), turn = (n) => [...Array(n)].map((_, i) => (i * 2 * Math.PI) / n);
// bicycle saddle: top at y = 0, sit bones over z = 0, w wide at the back
const saddle = (w) => {
  const s = new T.Shape(), a = w / 2, b = -0.12, n = 0.145;
  s.moveTo(0, b); s.bezierCurveTo(a, b - 0.012, a * 1.15, b + 0.06, a * 0.74, b + 0.12); s.bezierCurveTo(a * 0.44, b + 0.165, 0.028, b + 0.175, 0.024, n - 0.02); s.quadraticCurveTo(0.022, n, 0, n);
  s.quadraticCurveTo(-0.022, n, -0.024, n - 0.02); s.bezierCurveTo(-0.028, b + 0.175, -a * 0.44, b + 0.165, -a * 0.74, b + 0.12); s.bezierCurveTo(-a * 1.15, b + 0.06, -a, b - 0.012, 0, b);
  const g = new T.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 4, curveSegments: 12 }); g.rotateX(Math.PI / 2); g.translate(0, -0.014, 0);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = Math.min(0, p.getZ(i) + 0.03); p.setY(i, p.getY(i) + 2 * z * z); } g.computeVertexNormals(); // the back edge turns up
  return live(mesh(g, MAT.rubber), [-1, 1].map((k) => path([[k * 0.022, -0.05, -0.085], [k * 0.022, -0.062, -0.03], [k * 0.022, -0.062, 0.04], [k * 0.01, -0.045, 0.11]], 0.0045, MAT.chrome)));
};
// saddle on a post that slides in the seat tube, along the line from `low` to `high` ([height, forward]); its height comes from the pose
const seatPost = (low, high, w) => {
  const s = saddle(w), post = rod(0.0145, MAT.chrome), k = (high[1] - low[1]) / (high[0] - low[0]);
  return { obj: group(s, post), update: (st) => { const y = st.pose.seat, c = y - 0.055; s.position.set(0, y, st.pose.seatZ); post.userData.set([0, low[0], low[1]], [0, c, low[1] + k * (c - low[0])]); } };
};
// cranks and pedals driven by the feet: the pedal axle runs 12 mm under the ball of the foot, the arms turn at x either side of the frame
const cranks = (bb, r, x) => {
  const sides = [['L', 1], ['R', -1]].map(([k, s]) => ({ k, s, arm: live(beam([0, -0.016, 0], [0, r + 0.012, 0], 0.015, MAT.light, 0.03), disc([0, 0, 0], [1, 0, 0], 0.022, 0.018, MAT.light), tube([0, r, 0], [s * 0.095, r, 0], 0.0075, MAT.chrome)), pedal: live(pad([0, 0, 0], [0.092, 0.02, 0.078], null, MAT.rubber, 0.006)) }));
  return { obj: group(tube([-x, bb[0], bb[1]], [x, bb[0], bb[1]], 0.017, MAT.chrome), sides.map((q) => [q.arm, q.pedal])), update: (st) => sides.forEach(({ k, s, arm, pedal }) => {
    const n = qrot(st.rig.R['foot' + k], [0, 1, 0]), c = st.side[k].soleW, p = c.map((v, i) => v - n[i] * 0.012);
    arm.position.set(s * x, bb[0], bb[1]); arm.rotation.x = Math.atan2(p[2] - bb[1], p[1] - bb[0]); at(pedal, p); pedal.rotation.x = Math.atan2(n[2], n[1]); }) };
};
const foot = (z) => [tube([-0.27, 0.036, z], [0.27, 0.036, z], 0.03, DARK()), [-1, 1].map((s) => tube([s * 0.245, 0.036, z], [s * 0.285, 0.036, z], 0.036, MAT.rubber))];
const display = (y, z, tilt) => { const o = group(pad([0, 0, 0], [0.22, 0.022, 0.13], null, SHELL(), 0.008), slab([0, 0.0115, 0], [0.19, 0.003, 0.10], glow(0x0c1a2e)), slab([-0.03, 0.0135, -0.012], [0.09, 0.002, 0.018], glow(0x3f93f5))); o.position.set(0, y, z); o.rotation.x = tilt; return o; };
// a machine made of several parts. The stage brightens the muscles with the progress st.u, which would snap back at the end of every loop, so it gets a steady value once all parts have moved
const machine = (...parts) => ({ obj: group(parts.map((p) => p.obj || p)), update: (st) => { parts.forEach((p) => p.update && p.update(st)); st.u = 0.6; } });

register({
  // Treadmill: the belt surface is at height h under the walker and rises by `slope` degrees towards the console; its cross marks travel back with the standing foot.
  // shift moves the whole machine forward, screen = shape of the profile on the display, belt = { gap, passed } for a belt that changes speed: metres between the marks, and how many marks have passed at evenly spaced moments of the loop
  'cardio-bikes-treadmill': (g) => {
    const h = g.h, belt = paint(0x191b1f, 0.93), side = STEEL(), dark = DARK(), F = 0.76, B = -0.84, r = 0.034, o = group();
    o.add(slab([0, -0.006, (F + B) / 2], [0.50, 0.012, F - B], belt), tube([-0.25, -r, B], [0.25, -r, B], r, belt), pad([0, -0.05, -0.02], [0.60, 0.07, 1.60], null, dark, 0.01));
    for (const s of [-1, 1]) {
      const x = s * 0.325;
      o.add(pad([x, -0.022, -0.04], [0.125, 0.07, 1.68], null, side), pad([x, 0.0135, -0.06], [0.072, 0.006, 1.46], null, MAT.rubber, 0.002), pad([x, -0.03, -0.885], [0.135, 0.095, 0.05], null, dark, 0.012), pad([x, -0.085, -0.04], [0.09, 0.07, 1.56], null, dark, 0.012));
      o.add(beam([s * 0.375, -0.06, 0.90], [s * 0.36, 1.05, 0.74], 0.05, side, 0.095), tube([s * 0.36, 1.03, 0.72], [s * 0.36, 0.985, 0.59], 0.0185, MAT.grip), ball([s * 0.36, 0.975, 0.38], 0.0185, MAT.grip));
    }
    o.add(path([[-0.36, 0.975, 0.38], [-0.36, 0.985, 0.59], [0.36, 0.985, 0.59], [0.36, 0.975, 0.38]], 0.0185, MAT.grip)); // handrail in one piece
    o.add(hull([[0.735, -0.075], [0.735, 0.012], [0.80, 0.075], [0.95, 0.105], [1.08, 0.075], [1.13, 0.0], [1.13, -0.075]], 0.70, dark, 0, 0.02));
    const con = group(pad([0, 0, 0], [0.76, 0.05, 0.34], null, SHELL(), 0.02), slab([0, 0.026, 0.02], [0.60, 0.006, 0.25], glow(0x090c12))); // console facing the walker
    const bars = { flat: [3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 3, 3], hill: [2, 3, 4, 5, 6, 7, 8, 8, 8, 8, 8, 8], run: [3, 5, 6, 6, 6, 6, 6, 6, 6, 6, 5, 3], intervals: [2, 2, 8, 8, 2, 2, 8, 8, 2, 2, 8, 8] }[g.screen || 'flat'];
    const bar = (i, y, c) => { const l = bars[i] * 0.0155; return slab([0.2 - i * 0.0365, y, -0.055 + l / 2], [0.026, 0.004, l], glow(c)); };
    const DONE = 0x3f93f5, NOW = 0xe8f2ff; bars.forEach((v, i) => con.add(bar(i, 0.030, i < (g.belt ? 6 : 9) ? DONE : 0x1f4a80)));
    const now = g.belt ? [[[6, NOW], [7, NOW]], [[6, DONE], [7, DONE], [8, NOW], [9, NOW]]].map((q) => live(q.map(([i, c]) => bar(i, 0.0325, c)))) : []; // the interval of the moment: work, then recovery
    for (const c of [con, ...now]) { c.position.set(0, 1.155, 0.79); c.rotation.x = -50 * Math.PI / 180; o.add(c); }
    const n = 8, stripes = [...Array(n)].map(() => slab([0, 0, 0], [0.488, 0.0024, 0.018], paint(0x646b78, 0.8)));
    const a = (g.slope || 0) * Math.PI / 180, wrap = Math.PI * r * 0.6, C = Math.cos(a), I = Math.sin(a), k = g.shift || 0, deck = group(bake(o), stripes); deck.position.set(0, h + k * I, k * C); deck.rotation.x = -a;
    const low = (x, y, z) => [x, h + y * C + (z + k) * I, (z + k) * C - y * I], legs = []; // legs down to the floor; a raised deck is hinged at the back of a floor frame and pushed up by a strut on each side
    for (const s of [-1, 1]) for (const z of [-0.80, 0.98]) { const p = low(s * 0.33, -0.09, z), top = a && z > 0 ? 0.06 : p[1]; legs.push(tube([p[0], 0, p[2]], [p[0], top, p[2]], 0.024, dark), disc([p[0], 0.008, p[2]], [0, 1, 0], 0.036, 0.016, MAT.rubber)); if (a && z > 0) { const q = low(s * 0.33, -0.085, 0.86); legs.push(beam([p[0], 0.045, p[2]], [p[0], 0.045, low(0, -0.09, -0.80)[2]], 0.05, dark, 0.04), beam([p[0], 0.05, q[2] - 0.34], q, 0.034, side, 0.055), disc([p[0], 0.05, q[2] - 0.34], [1, 0, 0], 0.034, 0.06, dark), disc(q, [1, 0, 0], 0.034, 0.06, dark)); } }
    if (a) { const z = low(0, -0.09, 0.98)[2]; legs.push(beam([-0.33, 0.045, z], [0.33, 0.045, z], 0.05, dark, 0.04)); }
    return machine(deck, bake(legs), { obj: group(), update: (st) => {
      const steady = st.pose.stride, gap = steady ? steady / 4 : g.belt.gap, q = steady ? [0, 4] : g.belt.passed, x = st.u * (q.length - 1), j = Math.min(q.length - 2, Math.floor(x)), gone = q[j] + (q[j + 1] - q[j]) * (x - j); now.forEach((c, i) => { c.visible = (st.pose.easy > 0.5) === (i === 1); });
      stripes.forEach((e, i) => { const s = F + 0.02 - ((i + gone) % n) * gap, over = B - s; e.visible = over < wrap; if (over <= 0) { e.position.set(0, 0.0004, s); e.rotation.x = 0; } else { const w = over / r; e.position.set(0, -r + (r + 0.0004) * Math.cos(w), B - (r + 0.0004) * Math.sin(w)); e.rotation.x = -w; } });
    } });
  },
  // indoor bike: open frame, flywheel in front, saddle and handlebar on posts. bb = [height, forward] of the crank axle, bar = the same for the handlebar
  'cardio-bikes-spin': (g) => {
    const steel = STEEL(), dark = DARK(), [cy, cz] = g.bb, [hy, hz] = g.bar, W = [0.30, 0.71];
    const face = new T.Shape(); face.absarc(0, 0, 0.225, 0, 2 * Math.PI); for (const w of turn(5)) { const q = new T.Path(); q.absarc(Math.cos(w) * 0.128, Math.sin(w) * 0.128, 0.044, 0, 2 * Math.PI); face.holes.push(q); }
    const geo = new T.ExtrudeGeometry(face, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 1, curveSegments: 26 }); geo.translate(0, 0, -0.011); geo.rotateY(Math.PI / 2);
    const fly = live(mesh(geo, paint(0x8d939d, 0.34, 0.75)), ring(0.214, 0.013, dark), tube([-0.05, 0, 0], [0.05, 0, 0], 0.024, MAT.light)); fly.position.set(0, W[0], W[1]);
    const o = group(foot(-0.28), foot(0.82), fly, tube([0, 0.80, 0.545], [0, cy, cz], 0.033, steel), tube([0, cy, cz], [0, 0.05, -0.28], 0.031, steel), tube([0, cy, cz], [0, 0.72, cz - 0.149], 0.03, steel), tube([0, 0.72, cz - 0.149], [0, 0.75, cz - 0.16], 0.034, dark), ball([0, cy, cz], 0.04, steel));
    for (const s of [-1, 1]) o.add(beam([s * 0.044, 0.76, 0.548], [s * 0.044, W[0], W[1]], 0.016, steel, 0.05), beam([s * 0.044, W[0] + 0.02, W[1] - 0.004], [s * 0.044, 0.045, 0.82], 0.016, steel, 0.045), disc([s * 0.055, W[0], W[1]], [1, 0, 0], 0.026, 0.012, MAT.light));
    o.add(hull([[cz - 0.06, cy - 0.055], [cz - 0.075, cy], [cz - 0.055, cy + 0.06], [cz, cy + 0.078], [W[1] - 0.02, W[0] + 0.055], [W[1] + 0.045, W[0] + 0.03], [W[1] + 0.055, W[0] - 0.02], [W[1] + 0.02, W[0] - 0.055], [cz, cy - 0.078]], 0.018, dark, -0.047)); // belt cover on the far side
    o.add(tube([0, 0.78, 0.543], [0, hy - 0.05, hz - 0.045], 0.019, MAT.chrome), tube([0, 0.80, 0.545], [0, 0.835, 0.558], 0.037, dark), tube([0, hy - 0.055, hz - 0.046], [0, hy, hz], 0.021, dark), tube([0, 0.70, 0.46], [0, 0.745, 0.425], 0.012, MAT.chrome), ball([0, 0.755, 0.417], 0.026, dark));
    const end = (s) => [[s * 0.225, hy, hz], [s * 0.25, hy, hz + 0.02], [s * 0.225, hy + 0.03, hz + 0.12], [s * 0.17, hy + 0.075, hz + 0.175]]; o.add(path([...end(-1).reverse(), ...end(1)], 0.0155, MAT.grip), ball(end(-1)[3], 0.0155, MAT.grip), ball(end(1)[3], 0.0155, MAT.grip), display(hy + 0.06, hz + 0.10, -0.75), tube([0, hy, hz], [0, hy + 0.05, hz + 0.105], 0.011, dark));
    return machine(bake(o), seatPost([0.33, cz - 0.007], [0.95, cz - 0.233], 0.19), cranks(g.bb, 0.17, 0.067), { obj: group(), update: (st) => { fly.rotation.x = st.u * 1.6 * 2 * Math.PI; } });
  },
  // fan bike: caged fan in front, two handle levers that swing from low pivots and are linked to the crank axle by rods. grip = centre of the handle in the lever's own frame
  'cardio-bikes-air': (g) => {
    const steel = STEEL(), dark = DARK(), wire = paint(0x3a3d45, 0.5, 0.5), [cy, cz] = g.bb, W = [0.47, 0.94], R = 0.30, X = 0.07, G = g.grip;
    const cage = group([-1, 1].map((s) => [ring(R, 0.0085, dark, s * X), ring(R * 0.7, 0.0032, wire, s * (X + 0.01)), ring(R * 0.42, 0.0032, wire, s * (X + 0.012)), around(spoke(0.05, R, 0.0024, s * (X + 0.007)), turn(20), wire), disc([s * (X + 0.014), 0, 0], [1, 0, 0], 0.058, 0.014, dark)]), around(new T.CylinderGeometry(0.0028, 0.0028, 2 * X, 6).rotateZ(Math.PI / 2).translate(0, R, 0), turn(20), wire));
    const fan = live(around(new T.BoxGeometry(0.10, 0.20, 0.0035).rotateY(0.5).translate(0, 0.165, 0), turn(8), paint(0x7d838e, 0.85)), tube([-0.05, 0, 0], [0.05, 0, 0], 0.05, dark)); for (const p of [cage, fan]) p.position.set(0, W[0], W[1]);
    const o = group(cage, fan, foot(-0.28), foot(1.0), tube([0, 0.05, -0.28], [0, 0.05, 1.0], 0.027, steel), tube([0, 0.05, cz + 0.03], [0, cy, cz], 0.03, steel), ball([0, cy, cz], 0.038, steel), tube([0, cy, cz], [0, 0.75, cz - 0.151], 0.03, steel), tube([0, 0.75, cz - 0.151], [0, 0.78, cz - 0.162], 0.034, dark), path([[0, cy, cz], [0, 0.80, 0.61], [0, 1.13, 0.72]], 0.026, steel), display(1.17, 0.735, -0.9));
    for (const s of [-1, 1]) o.add(beam([s * 0.103, 0.05, 0.84], [s * 0.103, W[0], W[1]], 0.014, steel, 0.04), beam([s * 0.103, 0.05, 1.02], [s * 0.103, W[0], W[1]], 0.014, steel, 0.04), tube([s * 0.103, 0.045, 0.82], [s * 0.103, 0.045, 1.04], 0.016, steel), disc([s * 0.112, W[0], W[1]], [1, 0, 0], 0.03, 0.012, MAT.light));
    const [py, pz] = g.pivot, base = Math.atan2(G[2], G[1]), along = (d) => [G[1] + d * 0.94, G[2] + d * 0.342];
    const levers = [['L', 1], ['R', -1]].map(([k, s]) => { const v = live(path([[s * 0.05, 0, 0], [s * 0.05, 0.27, 0], [s * 0.2, 0.62, -0.035], [s * G[0], ...along(-0.085)]], 0.0165, steel), tube([s * G[0], ...along(-0.085)], [s * G[0], ...along(0.09)], 0.0158, MAT.grip), ball([s * G[0], ...along(0.09)], 0.0158, MAT.grip), disc([s * 0.05, 0, 0], [1, 0, 0], 0.032, 0.03, MAT.light), disc([s * 0.05, 0.25, 0], [1, 0, 0], 0.02, 0.026, MAT.light)); v.position.set(0, py, pz); const link = rod(0.0075, MAT.light); o.add(v, link, disc([s * 0.047, cy, cz], [1, 0, 0], 0.066, 0.012, dark), tube([0, py, pz], [s * 0.05, py, pz], 0.02, steel)); return { k, s, v, link }; });
    o.add(tube([0, 0.05, pz + 0.02], [0, py, pz], 0.022, steel));
    return machine(bake(o), seatPost([0.35, cz - 0.008], [0.97, cz - 0.231], 0.2), cranks(g.bb, 0.17, 0.069), { obj: group(), update: (st) => { fan.rotation.x = st.u * 1.375 * 2 * Math.PI;
      for (const { k, s, v, link } of levers) { const q = st.side[k].gripW, w = Math.atan2(q[2] - pz, q[1] - py) - base, t = 2 * Math.PI * st.u + (s > 0 ? 0 : Math.PI) + 0.54; v.rotation.x = w; link.userData.set([s * 0.05, cy + 0.031 * Math.cos(t), cz + 0.031 * Math.sin(t)], [s * 0.05, py + 0.25 * Math.cos(w), pz + 0.25 * Math.sin(w)]); } } });
  },
  // road bike rolling on the spot: the wheels turn 1.5 times per turn of the cranks and the road marks pass at the same speed
  'cardio-bikes-road': (g) => {
    const blue = paint(0x2b6cb8, 0.32, 0.35), dark = DARK(), tape = MAT.grip, [cy, cz] = g.bb, RW = 0.335, back = cz - 0.405, front = back + 1.025, [hy, hz] = g.bar;
    const wheel = (z) => { const w = live(ring(0.3215, 0.0135, MAT.rubber), ring(0.300, 0.0085, MAT.light), around(spoke(0.012, 0.296, 0.0022), turn(6).flatMap((a) => [a - 0.11, a + 0.11]), MAT.light), tube([-0.045, 0, 0], [0.045, 0, 0], 0.017, dark)); w.position.set(0, RW, z); return w; }; const wheels = [wheel(back), wheel(front)];
    const sprocket = live(ring(0.093, 0.0055, MAT.light, -0.045), around(spoke(0.015, 0.09, 0.0055, -0.045), turn(5), dark)); sprocket.position.set(0, cy, cz); const cog = ring(0.045, 0.006, MAT.light, -0.045); cog.position.set(0, RW, back);
    const o = group(wheels, sprocket, cog, tube([0, 0.735, cz - 0.144], [0, 0.80, 0.638], 0.0145, blue), tube([0, cy + 0.012, cz], [0, 0.70, 0.668], 0.0185, blue), tube([0, cy, cz], [0, 0.765, cz - 0.151], 0.0155, blue), tube([0, 0.672, 0.677], [0, 0.85, 0.623], 0.0195, blue), tube([-0.036, cy, cz], [0.036, cy, cz], 0.022, blue), ball([0, 0.665, 0.679], 0.021, blue));
    for (const s of [-1, 1]) o.add(tube([s * 0.012, 0.73, cz - 0.142], [s * 0.055, RW, back], 0.0072, blue), tube([s * 0.022, cy, cz - 0.02], [s * 0.055, RW, back], 0.009, blue), tube([s * 0.024, 0.663, 0.68], [s * 0.05, RW, front], 0.0115, blue, 0.0075));
    o.add(tube([0, 0.85, 0.623], [0, 0.93, 0.599], 0.0165, dark), tube([0, 0.918, 0.6], [0, hy, hz], 0.0165, dark)); // spacers and stem
    for (const s of [-1, 1]) o.add(path([[0, hy, hz], [s * 0.19, hy, hz], [s * 0.21, hy, hz + 0.02], [s * 0.212, hy + 0.003, hz + 0.075], [s * 0.214, hy - 0.022, hz + 0.105], [s * 0.216, hy - 0.07, hz + 0.108], [s * 0.218, hy - 0.112, hz + 0.075], [s * 0.219, hy - 0.125, hz + 0.02], [s * 0.219, hy - 0.127, hz - 0.03]], 0.0135, tape), path([[s * 0.212, hy + 0.008, hz + 0.052], [s * 0.212, hy + 0.044, hz + 0.124], [s * 0.212, hy + 0.08, hz + 0.141]], 0.0165, tape), ball([s * 0.212, hy + 0.008, hz + 0.052], 0.0165, tape), ball([s * 0.212, hy + 0.08, hz + 0.141], 0.0165, tape), path([[s * 0.213, hy + 0.03, hz + 0.132], [s * 0.216, hy - 0.024, hz + 0.158], [s * 0.218, hy - 0.086, hz + 0.153]], 0.0055, MAT.chrome)); // drop bar, hoods and brake levers
    const chain = (dy) => tube([-0.045, cy + dy * 0.096, cz - 0.01], [-0.045, RW + dy * 0.048, back + 0.004], 0.0034, dark); o.add(chain(1), chain(-1), tube([0, 0.405, 0.335], [0, 0.53, 0.47], 0.034, paint(0x9aa3b0, 0.5)), tube([0, 0.53, 0.47], [0, 0.556, 0.498], 0.022, dark)); // chain and bottle
    const road = 1.5 * 2 * Math.PI * RW, gap = road / 3, marks = [0.62, -0.62].flatMap((x) => [0, 1, 2, 3].map((i) => { const m = new T.Mesh(new T.PlaneGeometry(0.045, 0.46).rotateX(-Math.PI / 2), roadPaint(x, i)); m.position.set(x, 0.003, 0); m.userData.i = i; return m; }));
    return machine(bake(o), group(marks), seatPost([0.76, cz - 0.1497], [0.93, cz - 0.2016], 0.155), cranks(g.bb, 0.172, 0.062), { obj: group(), update: (st) => { for (const w of wheels) w.rotation.x = st.u * 1.5 * 2 * Math.PI; sprocket.rotation.x = st.u * 2 * Math.PI;
      for (const m of marks) { const z = ((((m.userData.i - st.u * 3) / 4) % 1) + 1) % 1 * 4 * gap - 2 * gap + 0.3; m.position.z = z; m.material.opacity = 0.42 * Math.min(1, Math.max(0, (1.75 - Math.abs(z - 0.3)) / 0.8)); } } });
  },
  // helmet that sits on the head, with straps under the chin
  'cardio-bikes-helmet': () => {
    const dark = paint(0x15171b, 0.7), size = [0.097, 0.108, 0.128];
    const shell = group(mesh(new T.SphereGeometry(1, 36, 18, 0, 2 * Math.PI, 0, 1.74).scale(...size), paint(0x2f78cf, 0.35, 0.1)), mesh(new T.TorusGeometry(0.975, 0.055, 8, 48).rotateX(Math.PI / 2).scale(...size).translate(0, -0.018, 0), dark));
    const deg = Math.PI / 180, vent = (x, a, b) => { const k = Math.sqrt(1 - x * x) * 0.9, end = (w) => new T.SphereGeometry(0.12, 8, 6).translate(0, k * Math.cos(w * deg), k * Math.sin(w * deg)); return [new T.TorusGeometry(k, 0.12, 8, 10, (b - a) * deg).rotateZ((a + 90) * deg).rotateY(Math.PI / 2), end(a), end(b)].map((q) => mesh(q.translate(x, 0, 0).scale(...size), dark)); }; // slot that follows the shell from a to b degrees, 0 = top, + = front
    for (const s of [-1, 1]) for (const [x, ...arcs] of [[0.22, [-74, -44], [-26, 10], [28, 58]], [0.62, [-68, -40], [-22, 8], [26, 52]]]) shell.add(...arcs.flatMap(([a, b]) => vent(s * x, a, b)));
    shell.position.set(0, 1.704, 0.046); shell.rotation.x = -0.2;
    const o = bake(shell, [-1, 1].map((s) => path([[s * 0.08, 1.70, 0.04], [s * 0.08, 1.67, 0.055], [s * 0.076, 1.63, 0.073], [s * 0.064, 1.59, 0.089], [s * 0.046, 1.56, 0.1], [s * 0.024, 1.545, 0.103], [0, 1.539, 0.104]], 0.0036, dark)));
    return { obj: o, update: (st) => { const q = st.rig.R.head, j = qrot(q, st.rig.J.head); at(o, st.rig.P.head.map((v, i) => v - j[i]), q); } };
  },
});

const rad = (d) => (d * Math.PI) / 180, TAU = 2 * Math.PI, KEYS = 24, wave = (p, lag) => Math.cos(TAU * (p - (lag || 0)));
// smooth curve through evenly spaced samples, x = 0..1
const curve = (tab, x) => { const n = tab.length - 1, u = Math.min(0.999999, Math.max(0, x)) * n, i = Math.floor(u), t = u - i, k = (j) => tab[Math.min(n, Math.max(0, j))]; const a = k(i - 1), b = k(i), c = k(i + 1), d = k(i + 2); return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
const hermite = (a, b, da, db, t) => { const t2 = t * t, t3 = t2 * t; return a * (2 * t3 - 3 * t2 + 1) + b * (3 * t2 - 2 * t3) + da * (t3 - 2 * t2 + t) + db * (t3 - t2); };
const THIGH = 0.4406, SHIN = 0.4537;
const GRIP = 0.74; // finger curl that closes the hand on a 3 cm tube; fully closed, the fingertips come out on the other side of it
/* One gait cycle, left foot landing at phase 0, right foot half a cycle later. In stance the foot rolls from heel to toes on a belt that moves back `stride` metres per cycle;
   in swing the leg follows measured thigh and knee angles (per 10 % of the cycle), joined to the belt contact at both ends. Lengths in metres, angles in degrees. */
const gaitAt = (o) => {
  const sl = rad(o.slope || 0), d = o.duty, w = 1 - d, e = 0.004, last = o.pitchStance.length - 1;
  const hipY = (p) => o.y - o.bob * wave(2 * p, 2 * o.low), hipZ = (p) => (o.z || 0) + (o.surge || 0) * wave(2 * p, 2 * (o.surgeAt || 0));
  const yaw = (p) => -o.turn * wave(p), roll = (p) => -o.drop * wave(p, o.dropAt);
  const pitch = (p) => (p < d ? curve(o.pitchStance, p / d) : curve(o.pitchSwing, (p - d) / w)), toe = (p) => curve(o.toeStance, p / d);
  const toes = (p) => (p < d ? toe(p) - pitch(p) : (o.toeStance[last] - o.pitchStance[last]) * Math.max(0, 1 - (p - d) / w / 0.35) ** 2);
  const stance = (p) => { // ankle joint [forward, up]: the round heel rolls, then the foot turns over the toe joint, then over the tips
    const f = pitch(p), a = rad(f), b = rad(toe(p)), z0 = o.lead - o.stride * p; const [z, y] = f <= 0 ? [z0 + 0.078 * a, 0.0737 - 0.0003 * f] : [z0 + 0.1832 - 0.038 * Math.cos(b) + 0.0312 * Math.sin(b) - 0.1452 * Math.cos(a) + 0.0424 * Math.sin(a), 0.0312 * Math.cos(b) + 0.038 * Math.sin(b) + 0.0424 * Math.cos(a) + 0.1452 * Math.sin(a)];
    return [z * Math.cos(sl) - y * Math.sin(sl), z * Math.sin(sl) + y * Math.cos(sl)]; };
  const free = (p) => { const th = rad(curve(o.thigh, p)), sh = th - rad(curve(o.knee, p)); return [hipZ(p) - 0.112 * Math.sin(rad(yaw(p))) + THIGH * Math.sin(th) + SHIN * Math.sin(sh), hipY(p) - 0.112 * Math.sin(rad(roll(p))) - THIGH * Math.cos(th) - SHIN * Math.cos(sh)]; };
  const dif = (a, b, k = 1) => [(a[0] - b[0]) * k, (a[1] - b[1]) * k]; const s0 = stance(0), e0 = dif(stance(d - 1e-6), free(d)), v0 = dif(e0, dif(stance(d - e), free(d - e)), w / e), e1 = dif(s0, free(1)), vs = dif(stance(e), s0, 1 / e), vf = dif(free(1), free(1 - e), 1 / e);
  const v1 = [(vs[0] * (o.match || 0.7) - vf[0]) * w, (vs[1] - (o.land || 0.25) - vf[1]) * w];
  const ankle = (p) => { if (p < d) return stance(p); const t = (p - d) / w, f = free(p); return [f[0] + hermite(e0[0], e1[0], v0[0], v1[0], t), f[1] + (o.lift || 0) * Math.sin(Math.PI * t) ** 2 + hermite(e0[1], e1[1], v0[1], v1[1], t)]; };
  const leg = (q, s, slip) => { const p = q % 1, [z, y] = ankle(p); return { foot: [s * o.step, o.h + y, z + slip], at: 'ankle', pitch: pitch(p) - (o.slope || 0), toes: toes(p), yaw: o.out, knee: [s * 0.12, 0.1, 1] }; };
  const arm = (q, s) => {
    if (o.hold) { const side = ([x, y, z]) => [s * x, y, z]; return { grip: side(o.hold[0]), thumb: side(o.hold[1]), elbow: side(o.hold[2]), curl: GRIP }; }
    const a = rad(o.arm[0] - o.arm[1] * wave(q, 0.03)); return { dir: [s * o.away, -Math.cos(a), Math.sin(a)], bend: o.elbow[0] - o.elbow[1] * wave(q, 0.06), fore: [-s * (o.across - (o.cross || 0) * wave(q, 0.03)), 0.0001, 1], hand: 'fist', curl: o.curl, turn: -6 }; };
  return (p, slip = [0, 0]) => ({ stride: o.stride, hips: [o.sway * Math.sin(TAU * (p + 0.02)), o.h + hipY(p), hipZ(p)], rot: [o.lean, yaw(p), roll(p)], spine: [o.flex || 0, -roll(p), (o.turn + o.chest) * wave(p, 0.03)], legL: leg(p, 1, slip[0]), legR: leg(p + 0.5, -1, slip[1]), armL: arm(p, 1), armR: arm(p + 0.5, -1) });
};
const gait = (o) => { const at = gaitAt(o); return [...Array(KEYS)].map((_, i) => at(i / KEYS)); };
const WALK = { period: 1.0, h: 0.17, stride: 1.36, duty: 0.61, lead: 0.2955, y: 0.9405, bob: 0.012, low: 0.003, surge: 0.012, surgeAt: 0.4, turn: 5, chest: 4, drop: 3.5, dropAt: 0.15, sway: 0.018, step: 0.06, lean: 2.5, flex: 1, out: 6, lift: 0.022, match: 0.97, land: 0.155, arm: [-4, 20], elbow: [22, 9], away: 0.17, across: 0.1, curl: 0.52,
  pitchStance: [-20, -7, 0, 0, 0, 0, 1.5, 6.5, 16, 33, 57], toeStance: [-20, -7, 0, 0, 0, 0, 0, 0, 0, 5, 24], pitchSwing: [57, 54.5, 37.5, 16, -4, -19.5, -20], thigh: [24, 22, 13.5, 1, -8, -15, -15.5, 10, 24, 26.5, 27.5], knee: [5, 16, 18, 10, 4, 19, 29.5, 62.5, 49.5, 16, 4.5] };
const HILL = { ...WALK, period: 1.12, h: 0.27, slope: 6.84, stride: 1.26, duty: 0.62, lead: 0.365, y: 0.9405, low: 0.01, surge: 0.0066, turn: 6, chest: 5, drop: 4, sway: 0.02, step: 0.065, lift: 0.013, match: 0.82, land: 0.15, lean: 7, flex: 2, arm: [-5, 20], elbow: [25, 8],
  pitchStance: [-10, -3, 0, 0, 0, 0.3, 0.4, 4, 11.3, 28, 58], toeStance: [-10, -3, 0, 0, 0, 0, 0, 0, 0, 5, 22], pitchSwing: [58, 65, 45, 18.5, -1.5, -10.5, -10], thigh: [33, 30, 21, 9, 11.5, -7, -9.5, 17, 32.5, 36.5, 32.5], knee: [20, 24, 22, 15, 21.5, 24.5, 28.5, 65.5, 58.5, 26.5, 4.5] };
const RUN = { period: 0.7, h: 0.17, stride: 2.0, duty: 0.35, lead: 0.1575, y: 0.928, bob: 0.029, low: 0.157, surge: 0.014, surgeAt: -0.132, turn: 7, chest: 8, drop: 4, dropAt: 0.17, sway: 0.01, step: 0.035, lean: 5, flex: 3, out: 4, lift: 0.017, match: 0.84, land: 0.3, arm: [-17, 31], elbow: [93, 11], away: 0.28, across: 0.22, curl: 0.8,
  pitchStance: [-8, -1, 0, 0, 3, 7.7, 13.6, 21.6, 33.5, 42, 60], toeStance: [-8, -1, 0, 0, 0, 0, 0, 0, 0, 5, 24], pitchSwing: [60, 65, 70, 68, 51, 25.5, 3, -6, -8], thigh: [25, 21, 4, -14, -17, -15, -1, 20, 35.5, 33.5, 24], knee: [16, 40, 40, 22, 29.5, 55.5, 83.5, 91.5, 73.5, 39.5, 9] };
const SPRINT = { ...RUN, period: 0.62, stride: 2.4, duty: 0.31, lead: 0.1755, y: 0.929, bob: 0.0187, low: 0.125, surgeAt: 0.352, turn: 9, chest: 10, dropAt: 0.16, sway: 0.006, step: 0.03, lean: 7, lift: 0.02, match: 0.8, land: 0.39, arm: [-14, 42], elbow: [94, 14],
  pitchStance: [-3, 0, 0, 0, 3, 8.6, 17, 25.5, 36.5, 47, 64], toeStance: [-3, 0, 0, 0, 0, 0, 0, 0, 0, 6, 24], pitchSwing: [64, 77, 84, 75.5, 53, 27, 6, -2, -3], thigh: [29, 20, -1, -21, -27.5, -23.5, -3.5, 30.5, 53.5, 44, 22], knee: [18, 38, 33, 18, 35.5, 68.5, 100.5, 112, 91, 44.5, -4] };
/* Intervals: the belt runs fast, slows down to an easy walk and speeds up again. `work` and `ramp` are seconds; the walk lasts until both feet are back in step with the start of the loop. */
const between = (a, b, k, lines) => { // the gait between two others; joint curves (only if asked for) are matched stance to stance and swing to swing, because a walker's foot stays down for longer
  const o = {}, mix = (x, y) => x + (y - x) * k; for (const n in a) if (!Array.isArray(a[n])) o[n] = mix(a[n], b[n]);
  o.stride = (mix(a.stride * a.duty, b.stride * b.duty) / o.duty) * (1 - 0.32 * k * (1 - k)); o.y -= 0.15 * k * k * (1 - k); if (!lines) return o; // the foot travels no further back than the leg can follow
  const own = (g, p) => (p < o.duty ? (p / o.duty) * g.duty : g.duty + ((p - o.duty) / (1 - o.duty)) * (1 - g.duty)), line = (n, of) => [...Array(31)].map((_, i) => mix(curve(a[n], of(a, i / 30)), curve(b[n], of(b, i / 30))));
  for (const n of ['arm', 'elbow']) o[n] = a[n].map((v, i) => mix(v, b[n][i])); for (const n of ['pitchStance', 'toeStance', 'pitchSwing']) o[n] = line(n, (g, p) => p); for (const n of ['thigh', 'knee']) o[n] = line(n, own); return o;
};
const intervals = (fast, slow, work, ramp, first) => {
  const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x))), steps = 2000, memo = [...Array(101)].map((_, i) => between(fast, slow, i / 100)), of = (n, k) => { const x = k * 100, i = Math.min(99, Math.floor(x)); return memo[i][n] + (memo[i + 1][n] - memo[i][n]) * (x - i); };
  let rest = 0, seconds, P, S; const easy = (t) => { const x = t - Math.floor(t / seconds) * seconds; return ease((x - work) / ramp) - ease((x - work - ramp - rest) / ramp); };
  const run = () => { seconds = work + 2 * ramp + rest; P = [first]; S = [0]; for (let i = 0; i < steps; i++) { const k = easy(((i + 0.5) / steps) * seconds), c = seconds / steps / of('period', k); P.push(P[i] + c); S.push(S[i] + c * of('stride', k)); } }; // phase, and metres of belt since the start
  run(); const cycles = Math.ceil(P[steps] - first + 2); rest = (cycles - P[steps] + first) * slow.period; run(); P = P.map((v) => first + ((v - first) * cycles) / (P[steps] - first));
  const read = (A, t) => { const x = (t / seconds) * steps, w = Math.floor(x / steps), y = x - w * steps, i = Math.min(steps - 1, Math.floor(y)); return w * (A[steps] - A[0]) + A[i] + (A[i + 1] - A[i]) * (y - i); };
  const seen = {}, step = (n, near) => { // the step that begins at phase n: when the foot comes down and leaves, and how much further than in an even gait the belt carries it
    if (seen[n]) return seen[n]; let t0 = near, t1; for (let i = 0; i < 30; i++) t0 -= (read(P, t0) - n) * of('period', easy(t0)); t1 = t0; for (let i = 0; i < 30; i++) t1 -= (read(P, t1) - n - of('duty', easy(t1))) * of('period', easy(t1));
    const more = read(S, t1) - read(S, t0) - of('stride', easy(t1)) * of('duty', easy(t1)); const land = more * (0.5 + 0.35 * easy(t0)); return seen[n] = { t1, land, at: (t) => land + of('lead', easy(t0)) - (read(S, t) - read(S, t0)) - of('lead', easy(t)) + of('stride', easy(t)) * (read(P, t) - n) }; };
  const slip = (t, q) => { const n = Math.floor(read(P, t) + q) - q, s = step(n, t), p = read(P, t) - n, d = of('duty', easy(t)); return p < d ? s.at(t) : s.at(s.t1) + (step(n + 1, t).land - s.at(s.t1)) * ease((p - d) / (1 - d)); }; // the standing foot keeps its place on the belt while the gait around it changes
  const ends = [gaitAt(fast), gaitAt(slow)], count = Math.round((seconds / fast.period) * KEYS), marks = Math.round(S[steps] / 0.5), gap = S[steps] / marks;
  return { seconds, belt: { gap, passed: [...Array(count + 1)].map((_, i) => read(S, (i / count) * seconds) / gap) }, keys: [...Array(count)].map((_, i) => { const t = (i / count) * seconds, k = easy(t); return { ...(ends[k < 1e-6 ? 0 : k > 1 - 1e-6 ? 1 : 2] || gaitAt(between(fast, slow, k, true)))(read(P, t) % 1, [slip(t, 0), slip(t, 0.5)]), stride: 0, easy: k }; }) };
};
const back = (o) => ({ ...o, z: -0.05, lead: o.lead - 0.05 }), ROUND = intervals(back(SPRINT), back(WALK), 3.56, 2, 0.9); // a little further from the console, for the long arm swing while the speed changes
// heel far in front of the body with a straight knee
const OVERSTRIDE = { ...RUN, stride: 2.45, duty: 0.385, lead: 0.375, y: 0.909, bob: 0.015, low: 0.1, surge: 0.012, surgeAt: -0.073, turn: 9, drop: 5, lean: 0, flex: 1, lift: 0.01, match: 0.66, land: 0.45,
  pitchStance: [-26, -13, -3, 0, 0, 0.5, 6, 13, 25, 40, 58], toeStance: [-26, -13, -3, 0, 0, 0, 0, 0, 0, 5, 22], pitchSwing: [58, 78, 80, 61.5, 35.5, 9.5, -12, -22, -26], thigh: [30, 32, 18, -3, -22.5, -19, -3, 21.5, 41, 42, 29.5], knee: [5, 24, 36, 28, 15.5, 43.5, 73.5, 84, 65, 28, -9.5] };
const FRAME = [[0.4, 0.05, -0.9], [-0.4, 0.05, -0.9], [0.4, 0.1, 1.12], [-0.4, 0.1, 1.12], [0.38, 1.45, 0.85], [-0.38, 1.45, 0.85]];

/* One turn of the cranks, left pedal at the top at phase 0. bb = [height, forward] of the crank axle, r = crank length, q = half the distance between the feet, hips = [height, forward] of the hip joints,
   ankle = mean and swing of the foot angle (heel highest on the way up), rock = degrees the pelvis tips to the side of the pushing leg, rockAt = crank angle (radians) a quarter turn before that tip is largest */
const ride = (o) => [...Array(KEYS)].map((_, i) => {
  const t = (TAU * i) / KEYS, k = Math.sin(t - (o.rockAt || 0.3)); const leg = (a, s) => { const f = o.ankle[0] + o.ankle[1] * Math.cos(a - rad(285)); return { foot: [s * o.q, o.bb[0] + o.r * Math.cos(a) + 0.012 * Math.cos(rad(f)), o.bb[1] + o.r * Math.sin(a) + 0.012 * Math.sin(rad(f))], at: 'ball', pitch: f, toes: f, yaw: 3, knee: [s * 0.06, 0.2, 1] }; };
  return { seat: o.hips[0] - 0.112, seatZ: o.hips[1] + 0.04, hips: [o.rock * 0.0035 * k, o.hips[0], o.hips[1]], rot: [o.lean, -k, o.rock * k], spine: [o.flex, -o.rock * 0.8 * k, k], legL: leg(t, 1), legR: leg(t + Math.PI, -1), ...(o.arms ? o.arms(t, o) : {}) };
});
const SPIN = { bb: [0.31, 0.22], r: 0.17, q: 0.112, ankle: [17, 11], hips: [1.1113, 0], lean: 18, flex: 7, rock: 1 };
const ROAD = { bb: [0.27, 0.20], r: 0.172, q: 0.112, ankle: [17, 11], hips: [1.0723, 0], lean: 32, flex: 16, rock: 1 };
// air bike handles: each lever swings about its pivot, furthest forward just after the pedal on the same side passes the top, so one arm pushes while the opposite leg drives down
const LEVER = { pivot: [0.30, 0.565], grip: [0.215, 0.96, -0.06] };
const AIR = { bb: [0.33, 0.24], r: 0.17, q: 0.122, ankle: [17, 11], hips: [1.1421, 0], lean: 8, flex: 5, rock: 1, twist: 7, arms: (t, o) => {
  const arm = (a, s) => { const w = rad(8.5) * Math.cos(a - rad(25)), [x, y, z] = LEVER.grip; return { grip: [s * x, LEVER.pivot[0] + y * Math.cos(w) - z * Math.sin(w), LEVER.pivot[1] + z * Math.cos(w) + y * Math.sin(w)], thumb: [0, Math.cos(w + rad(20)), Math.sin(w + rad(20))], elbow: [s * 0.45, -1, -0.35], curl: GRIP }; };
  return { armL: arm(t, 1), armR: arm(t + Math.PI, -1), spine: [o.flex, -o.rock * 0.8 * Math.sin(t - 0.3), -o.twist * Math.cos(t - rad(25))] }; } };

export const MOVES = {
  'treadmill-walk': {
    view: [112, 8], cycle: 'loop', seconds: WALK.period, guide: ['kneeL'], primary: ['calves', 'glutes'], secondary: ['quads', 'hamstrings', 'shins'], fit: FRAME,
    gear: [{ type: 'cardio-bikes-treadmill', h: 0.17, screen: 'flat' }],
    base: { look: [0, -0.05, 1] }, keys: gait(WALK),
    wrong: { text: 'Holding the rails and looking down', guide: ['spine'], base: { look: [0, -0.95, 1], shrug: [10, 10] }, keys: gait({ ...WALK, y: 0.925, lean: 15, flex: 24, z: -0.025, turn: 3, chest: -1, hold: [[0.25, 1.155, 0.59], [-1, 0, 0], [0.7, -1, -0.3]] }) },
  },
  'treadmill-incline-walk': {
    view: [112, 8], cycle: 'loop', seconds: HILL.period, guide: ['hipL'], primary: ['glutes', 'calves', 'hamstrings'], secondary: ['quads'], fit: FRAME,
    gear: [{ type: 'cardio-bikes-treadmill', h: 0.27, slope: 6.84, shift: 0.1, screen: 'hill' }],
    base: { look: [0, 0.02, 1] }, keys: gait(HILL),
    wrong: { text: 'Hanging on the rails and leaning back', guide: ['spine'], keys: gait({ ...HILL, y: 0.952, lead: 0.575, lean: -24, flex: 9, z: 0.178, turn: 4, chest: 0, bob: 0.009, surge: 0.004, sway: 0.014, hold: [[0.22, 1.330, 0.568], [-1, 0, 0], [0.3, -1, -0.2]] }) },
  },
  'treadmill-run': {
    view: [68, 8], cycle: 'loop', seconds: RUN.period, guide: ['kneeL'], primary: ['quads', 'calves'], secondary: ['glutes', 'hamstrings'], fit: FRAME,
    gear: [{ type: 'cardio-bikes-treadmill', h: 0.17, screen: 'run' }],
    base: { look: [0, -0.05, 1] }, keys: gait(RUN),
    wrong: { text: 'Overstriding: heel lands far in front', keys: gait(OVERSTRIDE) },
  },
  'treadmill-intervals': {
    view: [112, 8], cycle: 'loop', seconds: ROUND.seconds, guide: ['hipL'], primary: ['quads', 'hamstrings', 'glutes'], secondary: ['calves', 'abs'], fit: FRAME,
    gear: [{ type: 'cardio-bikes-treadmill', h: 0.17, screen: 'intervals', belt: ROUND.belt }],
    base: { look: [0, -0.05, 1] }, keys: ROUND.keys,
    wrong: { seconds: SPRINT.period, text: 'Form collapses: hunched, arms crossing the body', guide: ['spine'], base: { look: [0, -0.6, 1], shrug: [14, 8] }, keys: gait({ ...SPRINT, lean: 14, flex: 27, chest: 14, z: -0.03, away: 0.24, across: 0.55, cross: 0.55, arm: [-4, 30], elbow: [108, 6] }) },
  },
  'stationary-bike': {
    view: [70, 8], cycle: 'loop', seconds: 0.75, guide: ['kneeL'], primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves'], fit: [[0.29, 0, -0.3], [0.29, 0, 0.85], [-0.29, 0, 0.85], [0.2, 1.25, 0.88]],
    gear: [{ type: 'cardio-bikes-spin', bb: SPIN.bb, bar: [1.165, 0.69] }],
    base: { look: [0, -0.14, 1], shrug: [-4, 0], arms: { grip: [0.185, 1.165, 0.69], thumb: [-1, 0, 0.02], elbow: [0.35, -1, -0.3], curl: GRIP } }, keys: ride(SPIN),
    wrong: { text: 'Saddle too low: knees stay deeply bent', keys: ride({ ...SPIN, hips: [1.0285, 0.03], lean: 22, flex: 14 }) },
  },
  'air-bike': {
    view: [74, 9], cycle: 'loop', seconds: 1.0, guide: ['kneeL', 'elbowL'], primary: ['quads', 'glutes', 'shoulders'], secondary: ['upper-back', 'triceps', 'biceps', 'hamstrings', 'calves', 'abs'], fit: [[0.29, 0, -0.3], [0.29, 0, 1.03], [-0.29, 0, 1.03], [0, 0.6, 1.24]],
    gear: [{ type: 'cardio-bikes-air', bb: AIR.bb, ...LEVER }],
    base: { look: [0, -0.06, 1], shrug: [-4, 0] }, keys: ride(AIR),
    wrong: { text: 'Slumped over the handles, back rounded', guide: ['spine'], base: { look: [0, -0.55, 1], shrug: [14, 12] }, keys: ride({ ...AIR, lean: -8, flex: 46, twist: 3 }) },
  },
  'outdoor-cycling': {
    view: [114, 7], cycle: 'loop', seconds: 0.75, guide: ['kneeL'], primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves'], fit: [[0, 0, -0.55], [0, 0, 1.16], [0, 0.6, 1.16], [0, 1.77, 0.5]],
    gear: [{ type: 'cardio-bikes-road', bb: ROAD.bb, bar: [0.92, 0.70] }, { type: 'cardio-bikes-helmet' }],
    base: { look: [0, -0.16, 1], shrug: [-4, 4], arms: { grip: [0.212, 0.954, 0.785], thumb: [-0.05, 0.74, 0.67], elbow: [0.5, -1, -0.3], curl: GRIP } }, keys: ride(ROAD),
    wrong: { text: 'Saddle too high: hips rock, knees lock', guide: ['kneeL', 'spine'], keys: ride({ ...ROAD, hips: [1.136, -0.02], lean: 36, flex: 18, ankle: [34, 9], rock: 9, rockAt: 1.45 }) },
  },
};
