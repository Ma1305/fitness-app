/* Rowing machine, stair climber, elliptical and ski erg. All four are loops of 15 to 24 keys evenly spaced in time. Every pose carries `clock`, the cosine and sine of its place in the loop, so the machine parts always know where in the stroke the body is. */
import { T, MAT, group, tube, beam, path, pad, disc, at, alongX, line, mesh, qrot, register } from '../gear.js';
import { add, mul } from '../math.js';

const RAD = Math.PI / 180, clamp = (x) => Math.min(1, Math.max(0, x)), wave = (u, late) => Math.cos(2 * Math.PI * (u - (late || 0)));
const s3 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, s5 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10); };
const loop = (f, n = 16) => Array.from({ length: n }, (_, i) => ({ clock: [wave(i / n), wave(i / n, 0.25)], ...f(i / n) })), stroke = (rows, pose) => loop((u) => pose(rows[Math.round(u * rows.length)]), rows.length);
const phase = (st) => (Math.atan2(st.pose.clock[1], st.pose.clock[0]) / (2 * Math.PI) + 1) % 1;

// The toe joint sits 3.1 cm above the sole: when the heel lifts by `deg`, the contact point moves this much [away from the ground, towards the heel] so that the toes stay put
const peel = (deg) => [0.031 * (1 - Math.cos(deg * RAD)), -0.031 * Math.sin(deg * RAD)];

// Stair climber: the treads run down and back. A foot lands at phase 0, rides its tread, then swings up two treads; the swing is written in the moving stair's own frame, so the foot lands without sliding.
// climb() returns [height, depth, heel lift, toe bend] of the ball of the foot
const STEP = { rise: 0.20, run: 0.27, y: 0.46, ball: 0.30, off: 0.60 };
const climb = (u, back, heel) => {
  u = ((u % 1) + 1) % 1; const { rise, run, off } = STEP, s = (u - off) / (1 - off), pitch = heel + (48 - heel) * (u < 0.675 ? s3(0.41, 0.675, u) : 1 - s3(0.1875, 1, s)), p = peel(pitch), y = STEP.y - 2 * rise * u + p[0], z = STEP.ball - back - 2 * run * u + p[1]; if (s <= 0) return [y, z, pitch, 0];
  return [y + 2 * rise * s5(0, 0.74, s) + 0.04 * s5(0.37, 0.74, s) * (1 - s5(0.74, 1, s)), z + 2 * run * s5(0.195, 0.937, s) - 0.011 * Math.sin(Math.PI * clamp(s * 2)) ** 2, pitch, (pitch - heel) * 0.85 * s3(0, 0.3, s) * (1 - s3(0.6, 0.9, s))];
};
const climbing = (o) => (u) => {
  const leg = (v, s) => { const f = climb(v, o.back, o.heel); return { foot: [0.105 * s, f[0], f[1]], pitch: f[2], toes: f[3] }; }, sway = wave(u, 0.06);
  return { hips: [-0.018 * wave(u, 0.31), o.hips[0] - 0.014 * wave(2 * u, 0.34), o.hips[1]], rot: [o.rot, 4 * sway, 0], spine: [o.spine, 0, -5 * sway], neck: [o.neck, 0, 1.5 * sway], legL: leg(u, 1), legR: leg(u + 0.5, -1) };
};

// Elliptical: rear crank, rocking lever in front and the pedal on the bar between them, so the ellipse of the foot comes out of the linkage itself. Points are [height, depth]
const ELL = { crank: [0.36, -0.82], r: 0.225, pivot: [1.10, 0.555], low: 0.82, bar: 1.40, pedal: 0.90, lift: 0.055, wedge: 5, hand: [0.45, -0.09] };
const linkage = (u) => {
  const e = ELL, a = 2 * Math.PI * u, P = [e.crank[0] + e.r * Math.cos(a), e.crank[1] + e.r * Math.sin(a)], dy = e.pivot[0] - P[0], dz = e.pivot[1] - P[1], d = Math.hypot(dy, dz), k = (e.bar ** 2 - e.low ** 2 + d * d) / (2 * d), h = Math.sqrt(e.bar ** 2 - k * k);
  const J = [P[0] + (dy * k - dz * h) / d, P[1] + (dz * k + dy * h) / d], b = [(J[0] - P[0]) / e.bar, (J[1] - P[1]) / e.bar], up = [(e.pivot[0] - J[0]) / e.low, (e.pivot[1] - J[1]) / e.low];
  const on = (x) => [e.pedal + x * Math.cos(e.wedge * RAD), e.lift - x * Math.sin(e.wedge * RAD)]; // the pedal is tilted by `wedge` on its bar
  return { P, b, up, push: 0.5 + (0.5 * up[1] * e.low) / e.r, sole: (x) => { const [q, n] = on(x); return [P[0] + b[0] * q + b[1] * n, P[1] + b[1] * q - b[0] * n]; }, hand: [e.pivot[0] + up[0] * e.hand[0] - up[1] * e.hand[1], e.pivot[1] + up[1] * e.hand[0] + up[0] * e.hand[1]], tilt: -Math.atan2(b[0], b[1]) / RAD, rock: Math.atan2(up[1], up[0]) / RAD };
};
const striding = (o) => (u) => {
  const a = linkage(u), b = linkage(u + 0.5), leg = (l, s) => ({ foot: [0.135 * s, ...l.sole(0.075)], pitch: l.tilt + ELL.wedge + o.heel, toes: l.tilt + ELL.wedge }), arm = (l, s) => ({ grip: [0.25 * s, ...l.hand], thumb: [0, l.up[0], l.up[1]], elbow: o.elbow[0].map((v, i) => (v + (o.elbow[1][i] - v) * l.push) * (i ? 1 : s)) }), swing = wave(u, 0.25);
  return { hips: [-0.012 * wave(u), o.hips[0] - 0.01 * wave(2 * u, 0.1), o.hips[1]], rot: [o.rot, -5 * swing, 0], spine: [o.spine, 0, 9 * swing], neck: [o.neck, 0, -4 * swing], legL: leg(a, 1), legR: leg(b, -1), armL: arm(a, 1), armR: arm(b, -1) };
};

// Rower and ski erg: strokes worked out joint by joint, rows evenly spaced over the loop. The ski erg has 15 so that the pull ends exactly on row 5: one part pull, two parts recovery.
// Rowing row: hip depth, pelvis, spine, neck, foot pitch, upper arm direction, elbow bend, forearm side, shoulder blades. The handle hangs on the hands, so straight arms stay straight all through the leg drive
const onPlate = (deg) => { const [a, b] = peel(deg), c = Math.cos(42 * RAD), d = Math.sin(42 * RAD); return [0.10, 0.25 + a * c + b * d, 0.30 - a * d + b * c]; };
const rowing = (lift) => ([z, rot, sp, nk, pitch, a, b, c, bend, d, e, f, sh]) => ({ hips: [0, 0.462, z], rot: [rot, 0, 0], spine: [sp, 0, 0], neck: [nk, 0, 0], shrug: [lift, sh], legs: { pitch, foot: onPlate(42 + pitch) }, arms: { dir: [a, b, c], bend, fore: [d, e, f] } });
// Ski row: hip height and depth, pelvis, spine, neck, upper arm direction, elbow bend, forearm side, thumb direction
const skiing = ([y, z, rot, sp, nk, ...a]) => ({ hips: [0, y, z], rot: [rot, 0, 0], spine: [sp, 0, 0], neck: [nk, 0, 0], arms: { dir: a.slice(0, 3), bend: a[3], fore: a.slice(4, 7), thumb: a.slice(7) } });

const turnX = (deg) => [Math.sin(deg * RAD / 2), 0, 0, Math.cos(deg * RAD / 2)];
// flywheel face with holes, so that its spin can be seen; its axle is x
const fan = (r) => { const o = group(disc([0, 0, 0], [1, 0, 0], r, 0.012, MAT.rubber)); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; o.add(disc([0.003, Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7], [1, 0, 0], r * 0.15, 0.012, MAT.light)); } return o; };
const spinning = (u, end) => 2 * Math.PI * (3 * u + 0.16 * Math.sin(2 * Math.PI * (u - end))); // speeds up until the pull ends, coasts through the recovery
const hoop = (r) => mesh(new T.TorusGeometry(r, 0.004, 8, 56), MAT.ring);

register({
  // air rower: fixed rail and foot plates, seat under the hips, handle on a chain from the sprocket beside the flywheel: { ball: ball of the left foot, plate: slope of the foot plates, seat: height }
  'cardio-ergs-rower': (g) => {
    const [bx, by, bz] = g.ball, top = g.seat, FY = 0.47, FZ = 0.93, X = [1, 0, 0], o = group(), seat = group(), bar = group(), wheel = fan(0.195), chain = line(0.0045, MAT.chrome), rim = hoop(0.212);
    o.add(beam([0, 0.262, -0.97], [0, 0.262, 0.26], 0.055, MAT.light, 0.075), beam([0, 0.302, -0.96], [0, 0.302, 0.10], 0.034, MAT.chrome, 0.006), beam([0, 0.25, -0.92], [0, 0.03, -0.97], 0.05, MAT.light), beam([-0.2, 0.022, -0.97], [0.2, 0.022, -0.97], 0.044));
    o.add(beam([0, 0.235, 0.14], [0, 0.41, FZ - 0.03], 0.062, MAT.light, 0.11), beam([-0.25, 0.022, FZ + 0.07], [0.25, 0.022, FZ + 0.07], 0.044)); for (const s of [-1, 1]) o.add(beam([s * 0.03, 0.40, FZ - 0.03], [s * 0.21, 0.02, FZ + 0.07], 0.04, MAT.light));
    rim.rotation.y = Math.PI / 2; rim.position.set(-0.029, FY, FZ); wheel.position.set(-0.03, FY, FZ); o.add(disc([-0.09, FY, FZ], X, 0.25, 0.12, MAT.light), disc([-0.15, FY, FZ], X, 0.195, 0.008, MAT.rubber), disc([0, FY, FZ], X, 0.03, 0.014, MAT.chrome), tube([-0.03, FY, FZ], [0.012, FY, FZ], 0.014, MAT.chrome), rim, wheel);
    o.add(path([[-0.05, 0.38, 0.79], [-0.05, 0.74, 0.805], [-0.05, 1.0, 0.71]], 0.017, MAT.frame), pad([-0.03, 1.045, 0.695], [0.2, 0.15, 0.035], [18, 0, 0], MAT.rubber, 0.01), pad([-0.03, 1.05, 0.675], [0.15, 0.085, 0.01], [18, 0, 0], MAT.light, 0.003));
    const straps = [-1, 1].map((s) => {
      const p = group(pad([0, -0.011, -0.075], [0.118, 0.02, 0.30], null, MAT.rubber, 0.006), pad([0, 0.018, -0.222], [0.10, 0.045, 0.014], null, MAT.rubber, 0.005)), arc = group(); p.position.set(s * bx, by, bz); p.rotation.x = -g.plate * RAD;
      [[-0.052, 0], [-0.048, 0.62], [-0.03, 0.86], [-0.01, 1], [0.018, 0.95], [0.04, 0.82], [0.06, 0.74], [0.071, 0.5], [0.073, 0]].forEach(([x, y], i, a) => { if (i) arc.add(beam([s * a[i - 1][0], a[i - 1][1], 0], [s * x, y, 0], 0.012, MAT.pad, 0.034)); }); p.add(arc); o.add(p); return { s, arc };
    });
    seat.add(pad([0, top - 0.0225, -0.004], [0.29, 0.045, 0.178], null, MAT.pad), pad([0, top - 0.013, -0.088], [0.29, 0.04, 0.075], [20, 0, 0], MAT.pad), pad([0, top - 0.056, -0.01], [0.10, 0.022, 0.19], null, MAT.frame, 0.004)); for (const s of [-1, 1]) for (const z of [-0.08, 0.06]) seat.add(disc([s * 0.04, top - 0.068, z], X, 0.017, 0.012, MAT.rubber));
    bar.add(tube([-0.24, 0, 0], [0.24, 0, 0], 0.012, MAT.chrome), pad([0, 0, 0.012], [0.05, 0.022, 0.032], null, MAT.light, 0.005)); for (const s of [-1, 1]) bar.add(tube([s * 0.10, 0, 0], [s * 0.25, 0, 0], 0.018, MAT.grip)); o.add(seat, bar, chain);
    return { obj: o, update: (st) => {
      const b = st.bar.p; seat.position.z = (st.side.L.hipW[2] + st.side.R.hipW[2]) / 2; bar.position.set(...b); chain.userData.set([0, FY + 0.03, FZ], [b[0], b[1], b[2] + 0.02]); const u = phase(st); wheel.rotation.x = -spinning(u, 0.4); st.u = s3(0, 0.08, u) * (1 - s3(0.36, 0.48, u)); // the muscles glow during the drive
      for (const { s, arc } of straps) { const up = qrot(st.rig.R['foot' + (s > 0 ? 'L' : 'R')], [0, 1, 0]); arc.scale.y = 0.052 + 0.0004 * Math.acos(clamp(up[1] * Math.cos(g.plate * RAD) - up[2] * Math.sin(g.plate * RAD))) / RAD; } } }; // the strap gives a little when the heel lifts
  },
  // revolving stairs: treads roll down out of the front housing and sink into the base
  'cardio-ergs-stairs': () => {
    const { rise, run, y } = STEP, z0 = STEP.ball - 0.045, W = 0.52, base = 0.10, face = 0.70, deep = 0.34, o = group(), k = rise / run;
    const steps = [-2, -1, 0, 1, 2, 3].map((n) => { const s = group(beam([0, -rise / 2 - 0.002, -run / 2], [0, -rise / 2 - 0.002, run / 2], W, MAT.frame, rise - 0.004), beam([0, -0.007, 0.02 - run / 2], [0, -0.007, run / 2], W - 0.01, MAT.rubber, 0.013), pad([0, -0.012, 0.008 - run / 2], [W + 0.002, 0.022, 0.03], null, MAT.light, 0.004), [-0.045, 0.015, 0.075].map((z) => beam([-W / 2 + 0.03, 0, z], [W / 2 - 0.03, 0, z], 0.004, MAT.pad, 0.014))); o.add(s); return { n, s }; });
    // side panels end just below the inner corners of the treads, so the steps stay visible from the side
    const low = z0 + run / 2 + (base - y) / k, high = y + k * (face + 0.02 - z0 - run / 2) - 0.012; for (const s of [-1, 1]) { const q = new T.Shape(); q.moveTo(low, base - 0.01); q.lineTo(face + 0.02, high); q.lineTo(face + 0.02, base - 0.01); const m = mesh(new T.ExtrudeGeometry(q, { depth: 0.024, bevelEnabled: false }), MAT.pad); m.rotation.y = -Math.PI / 2; m.position.x = s * (W / 2 + 0.018) + 0.012; o.add(m); }
    o.add(pad([0, base / 2, 0.29], [W + 0.09, base, 1.46], null, MAT.pad, 0.02), pad([0, 0.56, face + deep / 2], [W + 0.09, 0.98, deep], null, MAT.frame, 0.03), beam([0, 1.0, face + 0.2], [0, 1.52, face + 0.10], 0.10, MAT.frame, 0.06), pad([0, 1.56, face + 0.06], [0.44, 0.26, 0.05], [28, 0, 0], MAT.rubber, 0.02), pad([0, 1.575, face + 0.03], [0.24, 0.13, 0.012], [28, 0, 0], MAT.light, 0.004));
    for (const s of [-1, 1]) o.add(path([[s * 0.27, 0.98, face + 0.10], [s * 0.27, 1.16, face - 0.10], [s * 0.27, 1.32, face - 0.20], [s * 0.27, 1.585, face - 0.171], [s * 0.255, 1.62, face - 0.14], [s * 0.21, 1.61, face + 0.085]], 0.0145, MAT.chrome), tube([s * 0.27, 1.35, face - 0.197], [s * 0.27, 1.57, face - 0.173], 0.0185, MAT.grip), tube([s * 0.12, 1.16, face - 0.10], [s * 0.262, 1.16, face - 0.10], 0.0185, MAT.grip));
    o.add(tube([-0.27, 1.16, face - 0.10], [0.27, 1.16, face - 0.10], 0.0145, MAT.chrome));
    return { obj: o, update: (st) => { const u = phase(st), f = (u * 2) % 1; st.u = 0.5 - 0.5 * wave(2 * u, 0.1); for (const { n, s } of steps) { const h = y + rise * (n - f), z = z0 + run * (n - f); s.position.set(0, h, z); s.scale.y = Math.min(1, Math.max(0.05, (h - 0.01) / rise)); s.visible = h > base - 0.004 && z + run / 2 < face + deep - 0.01; } } };
  },
  // rear-drive elliptical: crank discs, pedal bars and rocking handles, all solved from the crank angle
  'cardio-ergs-elliptical': () => {
    const e = ELL, [CY, CZ] = e.crank, [VY, VZ] = e.pivot, [HY, HZ] = e.hand, X = [1, 0, 0], bx = 0.15, lx = 0.205, o = group();
    o.add(beam([0, 0.03, CZ - 0.30], [0, 0.03, 0.89], 0.08, MAT.frame, 0.05), beam([-0.3, 0.025, CZ - 0.28], [0.3, 0.025, CZ - 0.28], 0.05), beam([-0.3, 0.025, 0.85], [0.3, 0.025, 0.85], 0.05), disc([0, CY + 0.01, CZ], X, 0.315, 0.13, MAT.pad), pad([0, 0.17, CZ], [0.13, 0.26, 0.60], null, MAT.pad, 0.03));
    o.add(beam([0, 0.04, 0.81], [0, 1.42, 0.71], 0.075, MAT.frame), tube([-lx - 0.02, VY, VZ], [lx + 0.02, VY, VZ], 0.026, MAT.chrome), beam([0, VY, VZ], [0, VY, 0.735], 0.06), pad([0, 1.52, 0.695], [0.36, 0.27, 0.05], [22, 0, 0], MAT.rubber, 0.02), pad([0, 1.535, 0.668], [0.26, 0.15, 0.012], [22, 0, 0], MAT.light, 0.004));
    const sides = [1, -1].map((s) => {
      const crank = group(disc([s * 0.082, 0, 0], X, 0.265, 0.018, MAT.light), disc([s * 0.094, 0, 0], X, 0.05, 0.014, MAT.rubber), tube([s * 0.08, e.r, 0], [s * (bx + 0.03), e.r, 0], 0.017, MAT.chrome)); for (let i = 1; i < 6; i++) { const a = i * Math.PI / 3; crank.add(disc([s * 0.088, Math.cos(a) * 0.165, Math.sin(a) * 0.165], X, 0.042, 0.014, MAT.pad)); } crank.position.set(0, CY, CZ);
      const step = group(pad([0, -0.012, 0], [0.17, 0.024, 0.36], null, MAT.rubber, 0.01), beam([-s * 0.085, 0.008, -0.17], [-s * 0.085, 0.008, 0.17], 0.012, MAT.pad, 0.03), pad([0, 0.012, 0.178], [0.17, 0.04, 0.012], null, MAT.pad, 0.004)); step.position.set(s * 0.135, e.lift, e.pedal); step.rotation.x = e.wedge * RAD;
      const bar = group(step, beam([s * bx, 0, 0], [s * bx, 0, e.bar], 0.04, MAT.light, 0.055), beam([s * bx, 0, e.pedal - 0.12], [s * bx, e.lift - 0.018, e.pedal - 0.12], 0.034, MAT.pad), tube([s * (bx - 0.03), 0, e.bar], [s * (lx + 0.03), 0, e.bar], 0.018, MAT.chrome));
      const lever = group(beam([s * lx, 0.02, 0], [s * lx, -e.low, 0], 0.036, MAT.light, 0.05), disc([s * lx, 0, 0], X, 0.045, 0.05, MAT.light), path([[s * lx, 0, 0], [s * lx, 0.18, 0], [s * 0.235, 0.32, HZ + 0.03], [s * 0.25, HY - 0.08, HZ], [s * 0.25, HY + 0.12, HZ]], 0.0145, MAT.chrome), tube([s * 0.25, HY - 0.08, HZ], [s * 0.25, HY + 0.125, HZ], 0.0185, MAT.grip)); o.add(crank, bar, lever); return { s, crank, bar, lever };
    });
    return { obj: o, update: (st) => { const v = phase(st); st.u = 0.5 - 0.5 * wave(2 * v, 0.05); sides.forEach(({ s, crank, bar, lever }) => { const u = v + (s > 0 ? 0 : 0.5), l = linkage(u); crank.rotation.x = 2 * Math.PI * u; at(bar, [0, ...l.P], turnX(l.tilt)); at(lever, [0, VY, VZ], turnX(l.rock)); }); } };
  },
  // ski erg on its floor stand: a cord from each pulley at the top to a pole grip in each fist
  'cardio-ergs-ski': () => {
    const PY = 2.08, PZ = 0.69, px = 0.11, Z = 0.83, o = group(), wheel = fan(0.185), spin = group(wheel), rim = hoop(0.205);
    const cords = [1, -1].map((s) => { const c = line(0.0055, MAT.light), h = group(tube([-0.062, 0, 0], [0.062, 0, 0], 0.0185, MAT.grip), tube([0.062, 0, 0], [0.074, 0, 0], 0.0225, MAT.light), tube([-0.07, 0, 0], [-0.062, 0, 0], 0.0225, MAT.light)); o.add(c, h, disc([s * px, PY, PZ], [1, 0, 0], 0.036, 0.018, MAT.light), beam([s * px, PY, PZ], [s * px, PY, Z], 0.026)); return { s, c, h }; });
    wheel.rotation.y = Math.PI / 2; spin.position.set(0, 1.93, Z - 0.074); rim.position.set(0, 1.93, Z - 0.077); o.add(pad([0, 0.012, 0.305], [0.64, 0.024, 1.25], null, MAT.pad, 0.006), beam([0, 0.02, Z], [0, 1.80, Z], 0.15, MAT.frame, 0.07), beam([0, 0.05, Z - 0.04], [0, 1.76, Z - 0.04], 0.05, MAT.light, 0.012), disc([0, 1.93, Z], [0, 0, 1], 0.245, 0.15, MAT.light), rim, spin);
    o.add(beam([0, 1.49, Z - 0.03], [0, 1.49, Z - 0.09], 0.05), pad([0, 1.50, Z - 0.095], [0.2, 0.15, 0.035], [10, 0, 0], MAT.rubber, 0.01), pad([0, 1.505, Z - 0.114], [0.15, 0.085, 0.01], [10, 0, 0], MAT.light, 0.003));
    return { obj: o, update: (st) => {
      const u = phase(st); spin.rotation.z = -spinning(u, 1 / 3); st.u = s3(0, 0.1, u) * (1 - s3(0.28, 0.42, u)); for (const { s, c, h } of cords) { const a = st.side[s > 0 ? 'L' : 'R']; at(h, a.gripW, alongX(a.thumbW, a.palmW)); c.userData.set([s * px, PY - 0.03, PZ - 0.02], add(a.gripW, mul(a.thumbW, 0.074))); } } };
  },
});

export const MOVES = {
  'rowing-machine': {
    view: [118, 8], thumb: 0.2, cycle: 'loop', seconds: 2.8, barFit: 0.24, fit: [[0.2, 0, -0.99], [0, 0.72, 0.93], [0, 0.47, 1.18]], guide: ['kneeL', 'elbowL'], primary: ['quads', 'glutes', 'lats', 'upper-back'], secondary: ['hamstrings', 'biceps', 'lower-back', 'abs'],
    gear: [{ type: 'cardio-ergs-rower', ball: [0.10, 0.25, 0.30], plate: 42, seat: 0.368 }],
    base: { bar: { follow: 'hands' }, legs: { at: 'ball', toes: -42, yaw: 3, knee: [0.03, 1, 0] }, arms: { thumb: [-1, 0, 0], curl: 0.82 } },
    keys: stroke([
      [-0.213, 5, 23, -17.4, -20, 0.006, -0.271, 0.963, 7, -0.588, 0.777, 0.223, 6], [-0.237, 5, 23, -17.4, -20.4, 0.006, -0.271, 0.963, 7, -0.588, 0.777, 0.223, 6],
      [-0.301, 5, 23, -17.4, -24.7, 0.006, -0.271, 0.963, 7, -0.588, 0.777, 0.223, 6], [-0.39, 4.9, 22.9, -17.2, -34.1, 0.006, -0.272, 0.962, 7, -0.588, 0.777, 0.223, 6],
      [-0.489, 3, 20.7, -14.7, -41.7, 0.007, -0.291, 0.957, 7, -0.589, 0.772, 0.239, 6], [-0.584, -0.7, 16.5, -9.8, -42, 0.009, -0.322, 0.947, 7, -0.589, 0.763, 0.265, 6],
      [-0.66, -5.3, 11.2, -3.7, -42, 0.022, -0.365, 0.931, 9.3, -0.586, 0.75, 0.308, 5.7], [-0.704, -9.8, 6, 2.4, -42, 0.132, -0.565, 0.815, 35.1, -0.519, 0.661, 0.542, 2.4],
      [-0.709, -13.4, 1.9, 7.1, -42, 0.235, -0.843, 0.483, 75.7, -0.356, 0.388, 0.85, -2.8], [-0.709, -15, 0, 9.3, -42, 0.213, -0.975, -0.065, 113.8, -0.19, -0.106, 0.976, -7.6],
      [-0.709, -15, 0, 9.3, -42, 0.181, -0.885, -0.429, 132.4, -0.122, -0.453, 0.883, -10], [-0.709, -15, 0, 9.3, -42, 0.186, -0.915, -0.359, 129, -0.135, -0.386, 0.913, -9.6],
      [-0.709, -14.7, 0.3, 8.9, -42, 0.232, -0.962, 0.143, 101.5, -0.24, 0.086, 0.967, -6], [-0.709, -11.6, 4, 4.7, -42, 0.21, -0.745, 0.633, 60.4, -0.423, 0.514, 0.746, -0.8],
      [-0.709, -6.3, 10, -2.3, -42, 0.085, -0.471, 0.878, 23.2, -0.554, 0.71, 0.435, 3.9], [-0.703, -0.6, 16.6, -9.9, -42, 0.009, -0.321, 0.947, 7, -0.589, 0.763, 0.264, 6],
      [-0.672, 3.7, 21.5, -15.6, -42, 0.007, -0.284, 0.959, 7, -0.589, 0.774, 0.234, 6], [-0.62, 5, 23, -17.4, -42, 0.006, -0.271, 0.963, 7, -0.588, 0.777, 0.223, 6],
      [-0.552, 5, 23, -17.4, -42, 0.006, -0.271, 0.963, 7, -0.588, 0.777, 0.223, 6], [-0.476, 5, 23, -17.4, -41.2, 0.006, -0.271, 0.963, 7, -0.588, 0.777, 0.223, 6],
      [-0.4, 5, 23, -17.4, -35.1, 0.006, -0.271, 0.963, 7, -0.588, 0.777, 0.223, 6], [-0.328, 5, 23, -17.4, -27.3, 0.006, -0.271, 0.963, 7, -0.588, 0.777, 0.223, 6],
      [-0.269, 5, 23, -17.4, -22, 0.006, -0.271, 0.963, 7, -0.588, 0.777, 0.223, 6], [-0.228, 5, 23, -17.4, -20.2, 0.006, -0.271, 0.963, 7, -0.588, 0.777, 0.223, 6],
    ], rowing(-4)),
    wrong: { text: 'Arms pull first and the back rounds', guide: ['spine', 'elbowL'], keys: stroke([
      [-0.213, -2, 45, -18.1, -20, 0.014, -0.25, 0.968, 7, -0.582, 0.786, 0.211, 9], [-0.213, -2.2, 44.8, -17.9, -20, 0.111, -0.326, 0.939, 25.6, -0.588, 0.74, 0.327, 9],
      [-0.213, -3.9, 43.2, -16.5, -20, 0.228, -0.43, 0.874, 48.2, -0.567, 0.671, 0.478, 9], [-0.247, -6.8, 40.5, -14.2, -20.8, 0.309, -0.528, 0.791, 66, -0.526, 0.598, 0.605, 9],
      [-0.326, -10.4, 37, -11.2, -27.1, 0.34, -0.62, 0.707, 76, -0.484, 0.529, 0.697, 9], [-0.43, -14.3, 33.3, -8, -38, 0.345, -0.707, 0.617, 83.4, -0.448, 0.454, 0.77, 9],
      [-0.539, -18, 29.7, -4.9, -42, 0.344, -0.781, 0.521, 90, -0.417, 0.37, 0.83, 8.9], [-0.635, -21.2, 26.7, -2.3, -42, 0.34, -0.861, 0.378, 99.9, -0.367, 0.249, 0.896, 7.4],
      [-0.696, -23.3, 24.6, -0.6, -42, 0.329, -0.935, 0.133, 115, -0.3, 0.03, 0.953, 5.2], [-0.709, -24, 24, 0, -42, 0.314, -0.928, -0.2, 131.7, -0.251, -0.285, 0.925, 3],
      [-0.709, -24, 24, 0, -42, 0.3, -0.93, -0.212, 132, -0.245, -0.29, 0.925, 2], [-0.709, -24, 24, 0, -42, 0.298, -0.948, -0.115, 127.1, -0.252, -0.194, 0.948, 2.2],
      [-0.709, -23.6, 24.4, -0.4, -42, 0.29, -0.901, 0.323, 100, -0.327, 0.224, 0.918, 3.7], [-0.709, -20.4, 27.4, -3, -42, 0.258, -0.76, 0.596, 74.5, -0.421, 0.467, 0.778, 6],
      [-0.705, -15.3, 32.3, -7.2, -42, 0.201, -0.58, 0.789, 49.7, -0.508, 0.627, 0.59, 8.1], [-0.68, -9.6, 37.7, -11.8, -42, 0.115, -0.411, 0.904, 28, -0.562, 0.724, 0.4, 9],
      [-0.636, -4.8, 42.3, -15.8, -42, 0.041, -0.275, 0.96, 12.4, -0.584, 0.773, 0.247, 9], [-0.578, -2.2, 44.9, -17.9, -42, 0.021, -0.234, 0.972, 8.4, -0.59, 0.782, 0.201, 9],
      [-0.511, -2, 45, -18.1, -42, 0.016, -0.243, 0.97, 7.4, -0.585, 0.784, 0.206, 9], [-0.441, -2, 45, -18.1, -39, 0.014, -0.25, 0.968, 7, -0.582, 0.786, 0.211, 9],
      [-0.373, -2, 45, -18.1, -32.2, 0.014, -0.25, 0.968, 7, -0.582, 0.786, 0.211, 9], [-0.31, -2, 45, -18.1, -25.5, 0.014, -0.25, 0.968, 7, -0.582, 0.786, 0.211, 9],
      [-0.26, -2, 45, -18.1, -21.5, 0.014, -0.25, 0.968, 7, -0.582, 0.786, 0.211, 9], [-0.226, -2, 45, -18.1, -20.1, 0.014, -0.25, 0.968, 7, -0.582, 0.786, 0.211, 9],
    ], rowing(10)) },
  },
  'stair-climber': {
    view: [112, 8], thumb: 0.05, cycle: 'loop', seconds: 2.0, fit: [[0.3, 0, -0.44], [0, 0, 1.04]], guide: ['kneeL'], primary: ['glutes', 'quads'], secondary: ['hamstrings', 'calves'], gear: [{ type: 'cardio-ergs-stairs' }],
    base: { arms: { grip: [0.27, 1.46, 0.512], thumb: [0, 1, 0.12], elbow: [0.45, -1, -0.5], curl: 0.82 }, legs: { at: 'ball', yaw: 5, knee: [0.06, 0, 1] } },
    keys: loop(climbing({ back: 0, heel: 0, hips: [1.23, 0], rot: 6, spine: 1, neck: -5 })),
    wrong: { text: 'Bent over, leaning on the rails, up on the toes', guide: ['spine'], base: { shrug: [18, 6], arms: { grip: [0.19, 1.16, 0.60], thumb: [-1, 0, 0], elbow: [0.5, -0.45, -0.8] } }, keys: loop(climbing({ back: 0.125, heel: 20, hips: [1.175, -0.24], rot: 27, spine: 24, neck: -19 })) },
  },
  elliptical: {
    view: [74, 7], thumb: 0.2, cycle: 'loop', seconds: 1.6, fit: [[0.3, 0, -1.10], [0.3, 0, 0.88], [0, 1.65, 0.75]], guide: ['kneeL'], primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves', 'upper-back', 'chest'], gear: [{ type: 'cardio-ergs-elliptical' }],
    base: { arms: { curl: 0.82 }, legs: { at: 'ball', yaw: 3, knee: [0.05, 0, 1] } },
    keys: loop(striding({ heel: 0, hips: [1.244, -0.05], rot: 4, spine: 2, neck: -4, elbow: [[0.3, -1, -0.6], [0.88, -0.66, -0.33]] })),
    wrong: { text: 'Hunched over the handles, up on the toes', guide: ['spine'], base: { shrug: [16, 8] }, keys: loop(striding({ heel: 22, hips: [1.21, -0.21], rot: 22, spine: 26, neck: -16, elbow: [[0.9, -0.7, -0.5], [1, -0.2, -0.1]] })) },
  },
  'ski-erg': {
    view: [112, 7], thumb: 0.22, cycle: 'loop', seconds: 2.7, fit: [[0, 2.17, 0.83], [0.32, 0, -0.32], [0, 0, 0.93]], guide: ['hipL'], primary: ['lats', 'triceps', 'abs'], secondary: ['glutes', 'hamstrings'], gear: [{ type: 'cardio-ergs-ski' }],
    base: { arms: { curl: 0.82 }, legs: { foot: [0.14, 0.024, 0], yaw: 8 } },
    keys: stroke([
      [0.975, 0.01, 3, 0, 0, 0.124, -0.075, 0.989, 80, -0.241, 0.965, 0.104, -0.98, 0.2, -0.08], [0.97, -0.018, 8.8, 7.8, -2.3, 0.258, -0.433, 0.863, 91.8, -0.286, 0.819, 0.497, -0.98, 0.16, -0.13],
      [0.957, -0.063, 16.9, 14.6, -5.6, 0.357, -0.78, 0.513, 95.6, -0.281, 0.434, 0.856, -0.93, 0.3, -0.19], [0.934, -0.111, 24.4, 18, -8.8, 0.333, -0.94, -0.077, 92.4, -0.189, -0.146, 0.971, -0.77, 0.63, 0.03],
      [0.914, -0.15, 30, 17.7, -10.9, 0.315, -0.831, -0.458, 66.4, -0.222, -0.534, 0.816, -0.68, 0.49, 0.55], [0.903, -0.172, 33, 17, -12, 0.312, -0.664, -0.679, 49, -0.262, -0.747, 0.61, -0.64, 0.15, 0.76],
      [0.905, -0.169, 32.2, 15.5, -12, 0.319, -0.712, -0.626, 52, -0.261, -0.7, 0.664, -0.64, 0.25, 0.73], [0.912, -0.154, 29.4, 13.3, -11.2, 0.33, -0.805, -0.493, 57.4, -0.267, -0.58, 0.769, -0.66, 0.42, 0.62],
      [0.924, -0.13, 24.9, 10.7, -9.6, 0.338, -0.9, -0.277, 64.4, -0.272, -0.375, 0.886, -0.72, 0.57, 0.41], [0.936, -0.103, 20.1, 8.2, -7.8, 0.328, -0.945, -0.016, 71.2, -0.263, -0.107, 0.959, -0.76, 0.62, 0.16],
      [0.948, -0.075, 15.9, 5.8, -6.2, 0.297, -0.92, 0.256, 76.6, -0.243, 0.187, 0.952, -0.81, 0.59, -0.04], [0.96, -0.038, 11.2, 3.4, -4.3, 0.256, -0.79, 0.558, 81.8, -0.238, 0.508, 0.828, -0.88, 0.43, -0.18],
      [0.97, -0.007, 7.3, 1.5, -2.6, 0.217, -0.58, 0.785, 85.4, -0.242, 0.747, 0.619, -0.94, 0.28, -0.19], [0.973, 0.003, 5.1, 0.7, -1.4, 0.182, -0.383, 0.906, 85.4, -0.242, 0.875, 0.419, -0.96, 0.22, -0.15],
      [0.974, 0.008, 3.6, 0.2, -0.4, 0.143, -0.176, 0.974, 82.1, -0.242, 0.948, 0.207, -0.97, 0.2, -0.11],
    ], skiing),
    wrong: { text: 'Only the arms pull, hips and knees stay stiff', guide: ['hipL'], keys: stroke([
      [0.977, 0.02, 0, -6, 4, 0.122, 0.704, 0.699, 36, -0.609, 0.61, -0.508, -0.94, 0.01, 0.33], [0.977, 0.017, 0.4, -5.2, 3.4, 0.137, 0.528, 0.838, 33.4, -0.648, 0.688, -0.327, -0.96, -0.06, 0.28],
      [0.976, 0.009, 1.4, -3.2, 1.9, 0.17, 0.082, 0.982, 31.3, -0.65, 0.758, 0.049, -0.99, -0.06, 0.12], [0.975, -0.001, 2.6, -0.8, 0.1, 0.188, -0.631, 0.753, 30.1, -0.472, 0.614, 0.633, -0.95, 0.3, 0.12],
      [0.974, -0.009, 3.6, 1.2, -1.4, 0.247, -0.968, 0.051, 28.8, -0.381, -0.049, 0.923, -0.83, 0.29, 0.48], [0.974, -0.012, 4, 2, -2, 0.29, -0.773, -0.564, 28, -0.338, -0.634, 0.695, -0.74, -0.05, 0.67],
      [0.974, -0.012, 4, 2, -2, 0.281, -0.838, -0.467, 28, -0.335, -0.542, 0.771, -0.74, 0.04, 0.67], [0.974, -0.011, 3.8, 1.7, -1.8, 0.265, -0.928, -0.261, 28.6, -0.349, -0.344, 0.872, -0.76, 0.19, 0.62],
      [0.975, -0.007, 3.3, 1, -1.4, 0.239, -0.97, 0.043, 29.9, -0.363, -0.048, 0.931, -0.8, 0.34, 0.49], [0.975, -0.003, 2.7, 0, -0.7, 0.206, -0.901, 0.383, 31.4, -0.366, 0.292, 0.884, -0.85, 0.42, 0.32],
      [0.976, 0.003, 1.9, -1.2, 0, 0.171, -0.698, 0.696, 32.6, -0.364, 0.611, 0.703, -0.89, 0.43, 0.14], [0.977, 0.008, 1.2, -2.4, 0.8, 0.139, -0.302, 0.943, 33.7, -0.388, 0.86, 0.332, -0.95, 0.31, 0],
      [0.977, 0.012, 0.7, -3.5, 1.6, 0.117, 0.134, 0.984, 34.7, -0.447, 0.892, -0.068, -0.99, 0.13, 0.01], [0.977, 0.016, 0.4, -4.5, 2.4, 0.11, 0.418, 0.902, 35.3, -0.501, 0.807, -0.313, -0.99, 0.04, 0.11],
      [0.977, 0.019, 0.1, -5.5, 3.5, 0.115, 0.624, 0.773, 35.8, -0.568, 0.68, -0.464, -0.97, 0.01, 0.25],
    ], skiing) },
  },
};
