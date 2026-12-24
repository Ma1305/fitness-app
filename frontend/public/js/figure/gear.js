/* Equipment, built from a few primitives so every machine shares one look. Each builder returns { obj, update? }; update runs every frame. */
import * as T from '../../vendor/three/three.module.min.js';
import { add, sub, mul, cross, len, norm, perp, qrot, qbasis, axis } from './math.js';

const V = (a) => new T.Vector3(a[0], a[1], a[2]);
const std = (color, roughness, metalness) => new T.MeshStandardMaterial({ color, roughness, metalness: metalness || 0 });
export const MAT = { frame: std(0x70767f, 0.46, 0.55), chrome: std(0xd2d6dc, 0.26, 0.9), rubber: std(0x2a2c31, 0.84), pad: std(0x34373e, 0.66), plate: std(0x33363c, 0.58, 0.15), ring: std(0x3987e5, 0.5, 0.1), grip: std(0x1b1c20, 0.92), cable: std(0xb4bac4, 0.4, 0.7), wood: std(0x8a7359, 0.8), light: std(0x9aa0aa, 0.5, 0.5) };
const shadow = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const mesh = (g, m) => shadow(new T.Mesh(g, m || MAT.frame));

// ---- primitives ----
export const group = (...kids) => { const g = new T.Group(); kids.flat(3).forEach((k) => k && g.add(k)); return g; };
const orient = (o, from, to) => { const d = sub(to, from); o.position.copy(V(mul(add(from, to), 0.5))); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), V(norm(d))); return o; };
export const tube = (a, b, r, m, r2) => orient(mesh(new T.CylinderGeometry(r2 == null ? r : r2, r, len(sub(b, a)), 20), m), a, b);
// square steel profile between two points, the look of gym frames
export const beam = (a, b, w, m, d) => { const g = new T.BoxGeometry(w, len(sub(b, a)), d || w); return orient(mesh(g, m), a, b); };
export const path = (pts, r, m) => group(pts.slice(1).map((p, i) => [tube(pts[i], p, r, m), i ? ball(pts[i], r, m) : null]));
export const ball = (p, r, m) => { const s = mesh(new T.SphereGeometry(r, 18, 12), m); s.position.copy(V(p)); return s; };
// upholstered pad: rounded box centred at p, size [x, y, z], rot in degrees [x, y, z]
export const pad = (p, size, rot, m, round) => {
  const [w, h, d] = size; const r = round == null ? Math.min(w, h, d, 0.12) * 0.42 : round; const s = new T.Shape(); const R = Math.min(r * 1.6, w / 2 - 0.001, d / 2 - 0.001); const a = w / 2, b = d / 2;
  s.moveTo(-a + R, -b); s.lineTo(a - R, -b); s.quadraticCurveTo(a, -b, a, -b + R); s.lineTo(a, b - R); s.quadraticCurveTo(a, b, a - R, b); s.lineTo(-a + R, b); s.quadraticCurveTo(-a, b, -a, b - R); s.lineTo(-a, -b + R); s.quadraticCurveTo(-a, -b, -a + R, -b);
  const bv = Math.min(r, h * 0.45); const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, h - 2 * bv), bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 4, curveSegments: 6 }); g.translate(0, 0, -(h - 2 * bv) / 2); g.rotateX(Math.PI / 2);
  const o = mesh(g, m || MAT.pad); o.position.copy(V(p)); if (rot) o.rotation.set(rot[0] * Math.PI / 180, rot[1] * Math.PI / 180, rot[2] * Math.PI / 180, 'YXZ'); return o;
};
export const disc = (p, dir, r, w, m) => { const o = mesh(new T.CylinderGeometry(r, r, w, 40), m || MAT.plate); o.position.copy(V(p)); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), V(norm(dir))); return o; };
// weight plate along x, with a coloured stripe
export const plate = (x, r, w, m) => { const pts = [[0.026, -w / 2], [r * 0.86, -w / 2], [r, -w * 0.3], [r, w * 0.3], [r * 0.86, w / 2], [0.026, w / 2]].map(([a, b]) => new T.Vector2(a, b)); const o = mesh(new T.LatheGeometry(pts, 48), m || MAT.plate); o.rotation.z = Math.PI / 2; o.position.x = x; const ring = mesh(new T.TorusGeometry(r * 0.72, 0.004, 8, 48), MAT.ring); ring.rotation.y = Math.PI / 2; ring.position.x = x + Math.sign(x) * (w / 2 + 0.001); return group(o, ring); };
export const at = (o, p, q) => { o.position.set(p[0], p[1], p[2]); if (q) o.quaternion.set(q[0], q[1], q[2], q[3]); return o; };
// frame whose x axis is `dir`
export const alongX = (dir, up) => { const x = norm(dir), y = perp(up || [0, 1, 0], x); return qbasis(x, y, cross(x, y)); };
// a cable or strap that is stretched between moving points every frame
export const line = (r, m) => { const o = mesh(new T.CylinderGeometry(1, 1, 1, 8), m || MAT.cable); o.userData.set = (a, b) => { orient(o, a, b); o.scale.set(r, len(sub(b, a)), r); }; return o; };

// ---- free weights ----
const PLATES = { heavy: [[0.225, 0.052], [0.225, 0.052]], medium: [[0.225, 0.052]], light: [[0.16, 0.032]], none: [] };
const barbell = (g) => {
  const L = g.length || 2.05, half = g.inner || 0.655; const o = group(tube([-L / 2, 0, 0], [L / 2, 0, 0], 0.0142, MAT.chrome));
  for (const s of [-1, 1]) { o.add(tube([s * half, 0, 0], [s * L / 2, 0, 0], 0.025, MAT.chrome), tube([s * (half - 0.012), 0, 0], [s * (half + 0.018), 0, 0], 0.036, MAT.chrome)); let x = half + 0.022; for (const [r, w] of PLATES[g.plates || 'medium']) { o.add(plate(s * (x + w / 2), r, w)); x += w + 0.004; } o.add(tube([s * x, 0, 0], [s * (x + 0.028), 0, 0], 0.034, MAT.frame)); }
  return { obj: o, update: (st) => { if (st.bar) at(o, st.bar.p, alongX(st.bar.dir)); } };
};
// short pre-loaded straight or EZ bar
const fixedbar = (g) => {
  const h = g.width || 0.42; const o = group(); if (g.ez) { const z = 0.028; const p = [[-h, 0, 0], [-0.20, 0, 0], [-0.13, -z, 0], [-0.05, z * 0.6, 0], [0.05, z * 0.6, 0], [0.13, -z, 0], [0.20, 0, 0], [h, 0, 0]]; o.add(path(p, 0.0142, MAT.chrome)); } else o.add(tube([-h, 0, 0], [h, 0, 0], 0.015, MAT.chrome));
  for (const s of [-1, 1]) o.add(plate(s * (h + 0.035), g.r || 0.10, 0.075), tube([s * (h - 0.02), 0, 0], [s * h, 0, 0], 0.028, MAT.frame)); return { obj: o, update: (st) => { if (st.bar) at(o, st.bar.p, alongX(st.bar.dir)); } };
};
const dbShape = (g) => { const r = g.r || 0.058, w = g.w || 0.085, h = 0.068; const o = group(tube([-h - 0.01, 0, 0], [h + 0.01, 0, 0], 0.0155, MAT.chrome)); for (const s of [-1, 1]) { const c = mesh(new T.CylinderGeometry(r, r, w, 6), MAT.rubber); c.rotation.z = Math.PI / 2; c.position.x = s * (h + w / 2); const cap = mesh(new T.CylinderGeometry(r * 0.62, r * 0.62, 0.004, 24), MAT.light); cap.rotation.z = Math.PI / 2; cap.position.x = s * (h + w + 0.001); o.add(c, cap); } return o; };
const dumbbell = (g) => { const o = dbShape(g); return { obj: o, update: (st) => { const a = st.side[g.hand || 'L']; at(o, a.gripW, alongX(a.thumbW, a.palmW)); } }; };
// one dumbbell held on end or by the handle in both hands
const dumbbell2 = (g) => { const o = dbShape(Object.assign({ r: 0.07, w: 0.10 }, g)); return { obj: o, update: (st) => { const c = mul(add(st.side.L.gripW, st.side.R.gripW), 0.5); at(o, add(c, g.offset || [0, 0, 0]), alongX(g.dir || [0, 1, 0], [0, 0, 1])); } }; };
const kettlebell = (g) => { const o = group(); const b = mesh(new T.SphereGeometry(0.098, 32, 20), MAT.rubber); b.position.y = -0.155; const h = mesh(new T.TorusGeometry(0.055, 0.0165, 14, 30, Math.PI * 1.25), MAT.light); h.rotation.z = -Math.PI * 0.125; h.position.y = -0.055; o.add(b, h); return { obj: o, update: (st) => { const L = st.side.L, R = st.side.R; const c = g.hand ? st.side[g.hand].gripW : mul(add(L.gripW, R.gripW), 0.5); const arm = g.hand ? sub(st.side[g.hand].gripW, st.side[g.hand].elbowW) : sub(c, mul(add(L.shoulderW, R.shoulderW), 0.5)); const down = g.hang ? [0, -1, 0] : norm(arm); const x = perp(g.hand ? st.side[g.hand].thumbW : [1, 0, 0], down); const y = mul(down, -1); at(o, add(c, mul(down, -0.0)), qbasis(x, y, cross(x, y))); } }; };

// ---- benches and frames ----
// p = middle of the seat/back joint on the floor; back = degrees of the backrest (0 flat, 30 incline, -15 decline, 85 upright); head points to -z
const bench = (g) => {
  const y = g.height || 0.43, a = (g.back || 0) * Math.PI / 180, w = g.width || 0.27, L = g.backLength || 0.82, seat = g.seat == null ? 0.38 : g.seat; const o = group();
  const dir = [0, Math.sin(a), -Math.cos(a)]; const n = [0, Math.cos(a), Math.sin(a)]; const c = add(add([0, y, -0.02], mul(dir, L / 2)), mul(n, -0.035)); o.add(pad(c, [w, 0.07, L], [(g.back || 0), 0, 0]));
  const sa = (g.seatTilt || 0) * Math.PI / 180; if (seat) o.add(pad([0, y - 0.035 + Math.sin(sa) * seat / 2, 0.02 + Math.cos(sa) * seat / 2], [w, 0.07, seat], [-(g.seatTilt || 0), 0, 0]));
  const far = add([0, y - 0.07, -0.02], mul(dir, L * 0.72)); const front = [0, y - 0.07, seat ? seat * 0.75 : 0.05];
  o.add(beam([0, 0.03, -0.72], [0, 0.03, 0.42], 0.05), beam([-0.24, 0.025, 0.40], [0.24, 0.025, 0.40], 0.05), beam([-0.24, 0.025, -0.70], [0.24, 0.025, -0.70], 0.05), beam([0, 0.03, 0.30], front, 0.05), beam([0, 0.03, -0.62], [0, Math.max(0.06, far[1] - 0.02), far[2]], 0.05), beam([0, y - 0.085, 0.02], [0, y - 0.085, Math.max(0.05, seat * 0.8)], 0.045));
  if (g.footRoll) o.add(tube([-0.2, y - 0.12, seat + 0.12], [0.2, y - 0.12, seat + 0.12], 0.045, MAT.pad), beam([0, y - 0.09, seat * 0.7], [0, y - 0.12, seat + 0.12], 0.04));
  return { obj: at(o, g.p || [0, 0, 0], g.yaw ? axis([0, 1, 0], g.yaw) : null) };
};
// upright posts with hooks behind the head of a bench, or a squat stand
const uprights = (g) => { const x = g.x || 0.56, z = g.z || 0, h = g.height || 1.25; const o = group(); for (const s of [-1, 1]) o.add(beam([s * x, 0, z], [s * x, h, z], 0.06), beam([s * x, 0.03, z - 0.3], [s * x, 0.03, z + 0.3], 0.06), beam([s * x, (g.hook || h) - 0.03, z], [s * x, (g.hook || h) - 0.03, z + (g.reach || 0.09)], 0.035, MAT.chrome)); o.add(beam([-x, 0.03, z - 0.28], [x, 0.03, z - 0.28], 0.05)); return { obj: o }; };
const pullupbar = (g) => { const y = g.height || 2.3, w = g.width || 0.75, z = g.z || 0; const o = group(tube([-w, y, z], [w, y, z], 0.0165, MAT.chrome)); for (const s of [-1, 1]) o.add(beam([s * w, 0, z], [s * w, y + 0.05, z], 0.06), beam([s * w, 0.03, z - 0.35], [s * w, 0.03, z + 0.35], 0.06)); return { obj: o }; };
const box = (g) => { const [w, h, d] = g.size || [0.5, 0.4, 0.4]; const o = pad([0, h / 2, 0], [w, h, d], null, g.wood ? MAT.wood : MAT[g.mat || 'rubber'], 0.012); o.position.set((g.p || [0, 0, 0])[0], h / 2 + (g.p || [0, 0, 0])[1], (g.p || [0, 0, 0])[2]); return { obj: group(o) }; };
const mat = (g) => { const o = pad([0, 0.008, 0], [g.w || 0.62, 0.016, g.l || 1.9], null, MAT.pad); o.position.x = (g.p || [0, 0, 0])[0]; o.position.z = (g.p || [0, 0, 0])[2]; return { obj: group(o) }; };

// ---- cables ----
// column at p with a pulley at height h facing `face` (degrees, 0 = +z); the cable runs to `to` ('hands', 'handL', 'handR', 'bar' or a world point)
export const anchor = (st, to) => (Array.isArray(to) ? to : to === 'bar' ? st.bar.p : to === 'handL' ? st.side.L.gripW : to === 'handR' ? st.side.R.gripW : to === 'footL' ? st.side.L.ankleW : to === 'footR' ? st.side.R.ankleW : mul(add(st.side.L.gripW, st.side.R.gripW), 0.5));
const cable = (g) => {
  const [px, , pz] = g.p || [0, 0, -1]; const h = g.height || 2.05, top = g.top || 2.2; const f = (g.face || 0) * Math.PI / 180; const F = [Math.sin(f), 0, Math.cos(f)], S = [Math.cos(f), 0, -Math.sin(f)]; const o = group(); const w = (a, b, c) => add(add([px, b, pz], mul(S, a)), mul(F, c));
  if (!g.bare) { for (const s of [-1, 1]) o.add(beam(w(s * 0.13, 0, 0), w(s * 0.13, top, 0), 0.05)); o.add(beam(w(-0.155, top, 0), w(0.155, top, 0), 0.05), beam(w(-0.28, 0.025, 0.02), w(0.28, 0.025, 0.02), 0.05), beam(w(0, 0.025, -0.25), w(0, 0.025, 0.3), 0.05)); for (let i = 0; i < 9; i++) { const c = pad(w(0, 0.12 + i * 0.052, -0.005), [0.17, 0.045, 0.075], [0, g.face || 0, 0], MAT.plate); o.add(c); } o.add(tube(w(-0.055, 0.1, -0.005), w(-0.055, top, -0.005), 0.008, MAT.chrome), tube(w(0.055, 0.1, -0.005), w(0.055, top, -0.005), 0.008, MAT.chrome)); }
  const pul = w(0, h, 0.085); o.add(disc(pul, S, 0.042, 0.022, MAT.light), beam(w(0, h, 0), pul, 0.03)); const l = line(0.0035); const l2 = line(0.0035); o.add(l); const end = group(); o.add(end); const kind = g.attach || 'handle'; let extra = [];
  if (kind === 'rope') { extra = [line(0.013, MAT.rubber), line(0.013, MAT.rubber)]; o.add(...extra, ball([0, 0, 0], 0.02, MAT.chrome)); }
  else if (kind === 'bar') end.add(tube([-(g.w || 0.26), 0, 0], [g.w || 0.26, 0, 0], 0.0145, MAT.chrome));
  else if (kind === 'lat') { const q = g.w || 0.5; end.add(path([[-q - 0.10, -0.085, 0], [-q + 0.06, 0, 0], [q - 0.06, 0, 0], [q + 0.10, -0.085, 0]], 0.0145, MAT.chrome)); }
  else if (kind === 'v') { end.add(tube([-0.055, 0, -0.05], [-0.055, 0, 0.06], 0.0145, MAT.chrome), tube([0.055, 0, -0.05], [0.055, 0, 0.06], 0.0145, MAT.chrome), tube([-0.055, 0, -0.05], [0, 0, -0.12], 0.009, MAT.chrome), tube([0.055, 0, -0.05], [0, 0, -0.12], 0.009, MAT.chrome)); }
  else if (kind === 'handle') { end.add(tube([-0.055, 0, 0], [0.055, 0, 0], 0.0155, MAT.grip), tube([-0.058, 0, 0], [0, 0, -0.10], 0.005, MAT.chrome), tube([0.058, 0, 0], [0, 0, -0.10], 0.005, MAT.chrome)); }
  else if (kind === 'cuff') { const c = mesh(new T.TorusGeometry(0.052, 0.013, 10, 28), MAT.rubber); c.rotation.x = Math.PI / 2; end.add(c); }
  void l2; const knot = extra.length ? o.children[o.children.length - 1] : null;
  return { obj: o, update: (st) => {
    const target = anchor(st, g.to || 'hands'); const dir = norm(sub(target, pul)); let stop = target;
    if (extra.length) { const c = add(target, mul(dir, -(g.ropeLength || 0.16))); stop = c; knot.position.copy(V(c)); ['L', 'R'].forEach((s, i) => { const a = st.side[s]; const tip = add(a.gripW, mul(a.thumbW, a.gripW[1] > c[1] ? 0.06 : -0.06)); extra[i].userData.set(c, tip); }); }
    else if (kind === 'handle' || kind === 'v') { stop = add(target, mul(dir, kind === 'v' ? -0.12 : -0.10)); const x = kind === 'v' ? perp([1, 0, 0], dir) : perp(st.side[g.to === 'handR' ? 'R' : 'L'].thumbW, dir); at(end, target, qbasis(x, cross(dir, x), dir)); }
    else if (kind === 'cuff') { const a = st.side[g.to === 'footR' ? 'R' : 'L']; at(end, target, alongX(perp([1, 0, 0], a.shinDir), mul(a.shinDir, -1))); }
    else if (st.bar) at(end, st.bar.p, alongX(st.bar.dir)); else at(end, target);
    l.userData.set(pul, stop); } };
};

// ---- machine parts ----
// a moving point on the body, usable as an anchor by the parts below
const POINT = { gripL: (s) => s.side.L.gripW, gripR: (s) => s.side.R.gripW, hands: (s) => mul(add(s.side.L.gripW, s.side.R.gripW), 0.5), ankleL: (s) => s.side.L.ankleW, ankleR: (s) => s.side.R.ankleW, ankles: (s) => mul(add(s.side.L.ankleW, s.side.R.ankleW), 0.5), kneeL: (s) => s.side.L.kneeW, kneeR: (s) => s.side.R.kneeW, knees: (s) => mul(add(s.side.L.kneeW, s.side.R.kneeW), 0.5), soleL: (s) => s.side.L.soleW, soleR: (s) => s.side.R.soleW, soles: (s) => mul(add(s.side.L.soleW, s.side.R.soleW), 0.5), elbowL: (s) => s.side.L.elbowW, elbowR: (s) => s.side.R.elbowW, elbows: (s) => mul(add(s.side.L.elbowW, s.side.R.elbowW), 0.5), shoulderL: (s) => s.side.L.shoulderW, shoulderR: (s) => s.side.R.shoulderW, bar: (s) => s.bar.p };
export const point = (st, name) => (Array.isArray(name) ? name : POINT[name] ? POINT[name](st) : [0, 0, 0]);
// grip tubes in the hands of a machine: { len, r, hands: 'LR', dir }
const handles = (g) => { const o = group(); const list = [...(g.hands || 'LR')].map((h) => { const m = tube([-(g.len || 0.13) / 2, 0, 0], [(g.len || 0.13) / 2, 0, 0], g.r || 0.0165, MAT.grip); const w = group(m); o.add(w); return [h, w]; }); m0(list); return { obj: o, update: (st) => list.forEach(([h, w]) => { const a = st.side[h]; at(w, add(a.gripW, mul(norm(g.dir || a.thumbW), g.shift || 0)), alongX(g.dir ? [g.dir[0] * (h === 'L' ? 1 : -1), g.dir[1], g.dir[2]] : a.thumbW)); }) }; };
const m0 = (l) => { l.forEach(([, w]) => { w.children[0].quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(1, 0, 0)); }); };
// lever arm from a fixed pivot (optionally via a bend) to a moving point: { pivot, to, via, offset, w, mirror, hub }
const lever = (g) => { const o = group(); const sides = g.mirror ? [1, -1] : [1]; const parts = sides.map((s) => { const piv = [g.pivot[0] * s, g.pivot[1], g.pivot[2]]; const a = mesh(new T.BoxGeometry(g.w || 0.045, 1, g.w || 0.045)); o.add(a, disc(piv, [1, 0, 0], (g.w || 0.045) * 0.95, (g.w || 0.045) * 1.5, MAT.light)); const b = g.via ? mesh(new T.BoxGeometry(g.w || 0.045, 1, g.w || 0.045)) : null; if (b) o.add(b); return { s, piv, a, b }; }); const set = (m, p, q) => { orient(m, p, q); m.scale.set(1, len(sub(q, p)), 1); };
  return { obj: o, update: (st) => parts.forEach(({ s, piv, a, b }) => { const name = s < 0 ? g.to.replace(/L$/, 'R') : g.to; const off = g.offset || [0, 0, 0]; const end = add(point(st, name), [off[0] * s, off[1], off[2]]); if (b) { // the bend keeps its place relative to the pivot-to-end line
        const v = sub(end, piv), z = norm(v), y = perp([0, 1, 0], z), x = cross(y, z); const k = add(piv, add(add(mul(x, g.via[0] * s), mul(y, g.via[1])), mul(z, g.via[2]))); set(a, piv, k); set(b, k, end); } else set(a, piv, end); }) }; };
// padded roller resting on the limbs: at 'shin' | 'thigh' | 'forearm', side 'front' | 'back', along = 0 (upper joint) .. 1 (lower joint)
const roller = (g) => { const r = g.r || 0.048; const o = group(); const legs = g.legs || 'LR'; const m = tube([-0.5, 0, 0], [0.5, 0, 0], r, MAT.pad); const w = group(m); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(1, 0, 0)); o.add(w); const core = tube([-0.5, 0, 0], [0.5, 0, 0], r * 0.3, MAT.chrome); core.quaternion.copy(m.quaternion); w.add(core); core.scale.y = 1.12;
  return { obj: o, update: (st) => { const ps = [...legs].map((k) => { const s = st.side[k]; const [a, b, th] = g.at === 'thigh' ? [s.hipW, s.kneeW, 0.075] : g.at === 'forearm' ? [s.elbowW, s.wristW, 0.04] : [s.kneeW, s.ankleW, 0.045]; const t = g.along == null ? 0.88 : g.along; const p = add(a, mul(sub(b, a), t)); const ax = norm(sub(b, a)); const front = perp(g.normal || qrot(st.rig.R[(g.at === 'thigh' ? 'thighB' : g.at === 'forearm' ? 'farmB' : 'shinA') + k], [0, 0, 1]), ax); return add(p, mul(front, (g.side === 'back' ? -1 : 1) * (th + r))); }); const c = mul(ps.reduce(add), 1 / ps.length); const wide = g.width || (ps.length > 1 ? len(sub(ps[0], ps[1])) + 0.16 : 0.2); at(w, c, alongX(ps.length > 1 ? sub(ps[0], ps[1]) : [1, 0, 0])); w.scale.set(wide, 1, 1); } }; };
// any shape fixed to a bone, given in rest-pose coordinates: { bone, shape: 'pad' | 'tube' | 'disc' | 'ball', p, size, rot, a, b, r, w, dir, mat }
const follow = (g) => { const M = MAT[g.mat || (g.shape === 'pad' ? 'pad' : 'frame')]; const kid = g.shape === 'tube' ? tube(g.a, g.b, g.r || 0.02, M) : g.shape === 'disc' ? disc(g.p, g.dir || [1, 0, 0], g.r || 0.1, g.w || 0.03, M) : g.shape === 'ball' ? ball(g.p, g.r || 0.1, M) : pad(g.p, g.size, g.rot, M); const o = group(kid); return { obj: o, update: (st) => { const q = st.rig.R[g.bone], j = st.rig.J[g.bone]; at(o, sub(st.rig.P[g.bone], qrot(q, j)), q); } }; };
// static shapes: { type: 'shape', items: [['pad', p, size, rot, mat], ['beam', a, b, w, mat], ['tube', a, b, r, mat], ['path', points, r, mat], ['disc', p, dir, r, w, mat], ['ball', p, r, mat]] }
const shape = (g) => { const f = { pad: ([p, s, r, m]) => pad(p, s, r, MAT[m] || MAT.pad), beam: ([a, b, w, m]) => beam(a, b, w || 0.05, MAT[m] || MAT.frame), tube: ([a, b, r, m]) => tube(a, b, r || 0.02, MAT[m] || MAT.frame), path: ([p, r, m]) => path(p, r || 0.02, MAT[m] || MAT.frame), disc: ([p, d, r, w, m]) => disc(p, d, r, w, MAT[m] || MAT.plate), ball: ([p, r, m]) => ball(p, r, MAT[m] || MAT.frame) }; return { obj: group((g.items || []).map(([k, ...a]) => f[k](a))) }; };
// machine seat: seat pad with its top at `height`, back pad reclined by `back` degrees from vertical; the sitter faces +z. backP moves the back pad along z
const seat = (g) => { const y = g.height || 0.46, w = g.width || 0.36, d = g.depth || 0.38, a = (g.back == null ? 8 : g.back) * Math.PI / 180, L = g.backHeight == null ? 0.62 : g.backHeight, z = g.backZ == null ? -0.17 : g.backZ; const [px, , pz] = g.p || [0, 0, 0]; const o = group(pad([0, y - 0.035, z + d / 2 + 0.03], [w, 0.07, d], [-(g.tilt || 0), 0, 0]), beam([0, 0.03, z + d / 2], [0, y - 0.06, z + d / 2], 0.07), beam([0, 0.03, z - 0.25], [0, 0.03, z + d + 0.1], 0.06)); if (L) { const n = [0, Math.sin(a), Math.cos(a)], up = [0, Math.cos(a), -Math.sin(a)]; const base = [0, y + (g.backLift || 0.02), z]; const c = add(add(base, mul(up, L / 2)), mul(n, -0.035)); o.add(pad(c, [g.backWidth || w * 0.82, L, 0.07], [-(g.back == null ? 8 : g.back), 0, 0]), beam([0, 0.03, z - 0.18], add(c, mul(n, -0.05)), 0.06)); } o.position.set(px, 0, pz); return { obj: o }; };
// tower with a weight stack: { p, face, height }
const stack = (g) => { const [px, , pz] = g.p || [0, 0, -0.8]; const h = g.height || 1.6; const o = group([-1, 1].map((s) => beam([s * 0.15, 0, 0], [s * 0.15, h, 0], 0.05)), beam([-0.175, h, 0], [0.175, h, 0], 0.05), beam([-0.25, 0.025, 0], [0.25, 0.025, 0], 0.06), [...Array(11).keys()].map((i) => pad([0, 0.11 + i * 0.05, 0], [0.22, 0.044, 0.1], null, MAT.plate, 0.004)), tube([-0.06, 0.08, 0], [-0.06, h, 0], 0.009, MAT.chrome), tube([0.06, 0.08, 0], [0.06, h, 0], 0.009, MAT.chrome)); o.position.set(px, 0, pz); o.rotation.y = (g.face || 0) * Math.PI / 180; return { obj: o }; };
// foot platform that travels with the soles: { size: [w, h], lift, rails: [[from, to], ...], plates }
const sled = (g) => { const [w, h] = g.size || [0.62, 0.42]; const plat = group(pad([0, -0.02, 0], [w, 0.035, h], null, MAT.frame, 0.01)); for (let i = -2; i <= 2; i++) plat.add(pad([0, 0.0, i * h * 0.19], [w * 0.92, 0.008, 0.02], null, MAT.rubber, 0.003)); if (g.plates) for (const s of [-1, 1]) for (let i = 0; i < g.plates; i++) { const q = plate(s * (w / 2 + 0.05 + i * 0.056), 0.19, 0.05); q.position.y = -0.09; plat.add(q); } if (g.plates) plat.add(tube([-w / 2 - 0.16, -0.09, 0], [w / 2 + 0.16, -0.09, 0], 0.02, MAT.chrome)); const o = group(plat, (g.rails || []).map(([a, b]) => tube(a, b, 0.024, MAT.chrome))); return { obj: o, update: (st) => { const c = mul(add(add(st.side.L.soleW, st.side.R.soleW), add(st.side.L.heelW, st.side.R.heelW)), 0.25); const q = st.rig.R.footL, q2 = st.rig.R.footR; const up = norm(add(qrot(q, [0, 1, 0]), qrot(q2, [0, 1, 0]))), f = norm(add(qrot(q, [0, 0, 1]), qrot(q2, [0, 0, 1]))); const x = cross(up, f); at(plat, add(c, mul(f, g.lift || 0)), qbasis(norm(x), up, cross(norm(x), up))); } }; };

export const GEAR = { barbell, fixedbar, dumbbell, dumbbell2, kettlebell, bench, uprights, pullupbar, box, mat, cable, handles, lever, roller, follow, shape, seat, stack, sled };
export const register = (extra) => Object.assign(GEAR, extra);
export const build = (spec) => { const f = GEAR[spec.type]; if (!f) { console.warn('unknown gear', spec.type); return { obj: new T.Group() }; } const r = f(spec); r.spec = spec; return r; };
export { T, V, MAT as materials, mesh, qrot };
