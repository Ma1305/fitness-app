/* Turns a pose description into bone transforms. Hands and feet are placed by inverse kinematics, so feet stay planted and hands stay on the bar.
   Metres; +y up, the figure faces +z at rest, +x is its left. */
import { add, sub, mul, dot, cross, len, norm, mix, clamp, smooth, perp, ID, qmul, qinv, qrot, axis, X, Y, Z, qslerp, qfrom, qframe, twistOf } from './math.js';

const SPINE = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'], NECK = ['neck01', 'neck02', 'neck03', 'head'];
const FLEX = [0.14, 0.34, 0.56, 0.80, 1], TWIST = [0.06, 0.18, 0.38, 0.72, 1];
// finger curl per joint (degrees beyond the relaxed rest pose) and thumb pose, per grip
const CURL = { bar: [[52, 74, 44], [54, 78, 46], [52, 75, 42], [50, 70, 38]], fist: [[66, 86, 52], [68, 90, 52], [68, 90, 52], [68, 90, 52]], flat: [[-14, -12, -8], [-12, -14, -10], [-12, -14, -10], [-12, -12, -8]], relax: [[10, 14, 8], [14, 18, 10], [16, 20, 12], [18, 22, 12]], hook: [[18, 78, 44], [18, 80, 44], [18, 80, 44], [18, 80, 44]] };
// thumb segment directions in the hand's own axes: [along the fingers, towards the thumb side, out of the palm]
const THUMB = { bar: [[0.35, 0.42, 0.80], [0.78, 0.10, 0.60], [0.97, -0.28, 0.02]], fist: [[0.40, 0.35, 0.80], [0.80, -0.10, 0.58], [0.72, -0.66, 0.05]], flat: [[0.62, 0.78, 0.05], [0.78, 0.62, 0.0], [0.86, 0.50, 0.0]], hook: [[0.72, 0.55, 0.40], [0.93, 0.25, 0.22], [0.99, 0.05, 0.10]], relax: null };

export class Rig {
  constructor(head) {
    this.names = head.bones; this.index = Object.fromEntries(head.bones.map((n, i) => [n, i])); const J = (this.J = head.joints);
    this.R = {}; this.P = {}; this.dq = new Float32Array(head.bones.length * 8);
    this.hipMid = mul(add(J.thighAL, J.thighAR), 0.5);
    this.side = {}; for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1; const S = J['uarmA' + s], E = J['farmA' + s], W = J['hand' + s];
      const u = norm(sub(E, S)), f = norm(sub(W, E)); const mcp = [2, 3, 4, 5].map((k) => J[`f${k}1${s}`]); const mid = mul(mcp.reduce(add), 0.25);
      const h = norm(sub(mid, W)); const t = perp(sub(mcp[0], mcp[3]), h); const p = mul(cross(h, t), sg);
      const K = J['shinA' + s], H = J['thighA' + s], A = J['foot' + s]; const tu = norm(sub(K, H)), td = norm(sub(A, K));
      this.side[s] = { sg, S, E, W, u, f, hinge: norm(cross(u, f)), la: len(sub(E, S)), lb: len(sub(W, E)), h, t, p,
        // middle of the palm: where the centre of a handle sits (grip) and where a flat hand touches (flat)
        grip: add(add(mul(add(mid, W), 0.5), mul(h, 0.034)), mul(p, 0.030)), flat: add(add(mul(add(mid, W), 0.5), mul(h, 0.012)), mul(p, 0.026)),
        H, K, A, tu, td, tl: len(sub(K, H)), dl: len(sub(A, K)), ball: J['toe' + s], ankleH: A[1] };
    }
  }

  // two-bone reach: returns the middle joint, and how far the target was out of reach
  static reach(from, to, a, b, pole) {
    const v = sub(to, from); const d0 = len(v) || 1e-6; const n = mul(v, 1 / d0); const d = clamp(d0, Math.abs(a - b) + 1e-4, (a + b) * 0.9995);
    const x = (a * a - b * b + d * d) / (2 * d); const y = Math.sqrt(Math.max(0, a * a - x * x)); const p = perp(pole, n);
    return { mid: add(add(from, mul(n, x)), mul(p, y)), end: add(from, mul(n, d)), n, p, miss: d0 - d };
  }

  set(name, R, P) { this.R[name] = R; this.P[name] = P; }
  // place a bone that hangs off `parent` with world rotation R
  child(name, parent, R) { this.set(name, R, add(this.P[parent], qrot(this.R[parent], sub(this.J[name], this.J[parent])))); }
  // a point given in rest-pose coordinates, carried along by a bone
  carry(bone, p) { return add(this.P[bone], qrot(this.R[bone], sub(p, this.J[bone]))); }
  frame(name) { const m = { chest: 'spine01', hips: 'hips', head: 'head', back: 'spine02' }[name]; const o = { chest: [0, 1.36, 0.02], back: [0, 1.36, -0.12], hips: this.hipMid, head: [0, 1.68, 0.05] }[name]; return { R: this.R[m], P: this.carry(m, o) }; }

  solve(pose) {
    const J = this.J; const out = (this.info = { miss: {}, joints: {} });
    const [pitch, yaw, roll] = pose.rot || [0, 0, 0]; const Rh = qmul(qmul(Y(yaw), X(pitch)), Z(-roll));
    this.set('hips', Rh, add(pose.hips || this.hipMid, qrot(Rh, sub(J.hips, this.hipMid))));
    const [sf, ss, st] = pose.spine || [0, 0, 0]; let parent = 'hips';
    SPINE.forEach((b, i) => { this.child(b, parent, qmul(Rh, qmul(qmul(X(sf * FLEX[i]), Z(-ss * FLEX[i])), Y(st * TWIST[i])))); parent = b; });
    const Rc = this.R.spine01; let [nf, ns, nt] = pose.neck || [0, 0, 0];
    NECK.forEach((b, i) => { const c = [0.22, 0.46, 0.7, 1][i]; this.child(b, parent, qmul(Rc, qmul(qmul(X(nf * c), Z(-ns * c)), Y(nt * c)))); parent = b; });
    if (pose.look) { // turn the face towards a world direction, sharing the turn along the neck
      const f = qrot(this.R.head, [0, 0, 1]); const q = qfrom(f, norm(pose.look)); parent = 'spine01';
      NECK.forEach((b, i) => { const c = [0.22, 0.46, 0.7, 1][i]; const R = this.R[b]; this.child(b, parent, qmul(qslerp(ID, q, c), R)); parent = b; });
    }
    const hang = pose.bar && pose.bar.follow === 'hands'; this.bar = pose.bar && !hang ? this.placeBar(pose.bar) : null;
    for (const s of ['L', 'R']) this.arm(s, pose['arm' + s], pose);
    if (hang) { const l = this.side.L.gripW, r = this.side.R.gripW; this.bar = { p: mul(add(l, r), 0.5), dir: norm(sub(l, r)), roll: 0 }; } // bar carried by straight or free arms
    for (const s of ['L', 'R']) this.leg(s, pose['leg' + s]);
    this.pack(); return this;
  }

  placeBar(b) { let p = b.p, d = norm(b.dir || [1, 0, 0]); if (b.in) { const f = this.frame(b.in); p = add(f.P, qrot(f.R, p)); d = qrot(f.R, d); } return { p, dir: d, roll: b.roll || 0 }; }
  local(spec, key, isDir) { const v = spec[key]; if (!v) return v; if (!spec.in) return v; const f = this.frame(spec.in); return isDir ? qrot(f.R, v) : add(f.P, qrot(f.R, v)); }

  arm(s, spec, pose) {
    const a = this.side[s], J = this.J, sg = a.sg, Rc = this.R.spine01; spec = spec || { dir: [0.16 * sg, -1, 0.02], bend: 14, fore: [0, 0, 1] };
    const girdle = pose['shrug' + s] || pose.shrug || [0, 0]; let target = null, thumb, bar = this.bar;
    const elbow = this.local(spec, 'elbow', true); let kind = 'relax';
    if (spec.bar != null) { target = add(bar.p, mul(bar.dir, sg * spec.bar)); thumb = mul(bar.dir, (spec.under ? 1 : -1) * sg); kind = spec.hand || 'bar'; }
    else if (spec.grip) { target = this.local(spec, 'grip'); thumb = norm(this.local(spec, 'thumb', true) || [-sg, 0, 0]); kind = spec.hand || 'bar'; }
    else if (spec.flat) { target = this.local(spec, 'flat'); kind = spec.hand || 'flat'; }
    else if (spec.thumb) { thumb = norm(this.local(spec, 'thumb', true)); kind = spec.hand || 'bar'; } else kind = spec.hand || 'relax';
    let u = spec.dir ? norm(this.local(spec, 'dir', true)) : null, f = null, hinge = null, Rhand = null, miss = 0, E, W, S;
    const pole = elbow || add(qrot(Rc, [0.25 * sg, -1, -0.45]), [0, 0, 0]);
    for (let it = 0; it < 5; it++) {
      // shoulder girdle follows the arm: raising past 30 degrees lifts the collarbone and scapula, reaching forward protracts them
      const cu = u ? qrot(qinv(Rc), u) : [0.3 * sg, -1, 0]; const el = Math.acos(clamp(-cu[1], -1, 1)) * 57.3; const lift = 24 * smooth(25, 175, el) + girdle[0]; const fwd = 16 * smooth(0.1, 1, cu[2]) * smooth(20, 80, el) - 12 * smooth(0.1, 0.9, -cu[2]) * smooth(10, 60, el) + girdle[1];
      const Rcl = qmul(Rc, qmul(Y(-sg * fwd * 0.6), Z(sg * lift * 0.6))); this.child('clav' + s, 'spine01', Rcl);
      const Rsc = qmul(Rc, qmul(Y(-sg * fwd), Z(sg * lift * 1.15))); this.child('scap' + s, 'clav' + s, Rsc);
      S = add(this.P['scap' + s], qrot(Rsc, sub(J['uarmA' + s], J['scap' + s])));
      if (target) {
        const fdir = f || norm(sub(target, S));
        if (spec.flat) { const pn = norm(this.local(spec, 'palm', true) || [0, -1, 0]); const h = perp(this.local(spec, 'fingers', true) || [0, 0, 1], pn); const t = mul(cross(pn, h), sg); Rhand = qframe(a.h, a.t, h, t); W = sub(target, qrot(Rhand, sub(a.flat, a.W))); }
        else { let h = perp(fdir, thumb); if (spec.wrist) h = qrot(axis(thumb, spec.wrist * sg), h); Rhand = qframe(a.h, a.t, h, thumb); W = sub(target, qrot(Rhand, sub(a.grip, a.W))); }
        const r = Rig.reach(S, W, a.la, a.lb, pole); E = r.mid; miss = r.miss; u = norm(sub(E, S)); f = norm(sub(r.end, E)); hinge = norm(cross(r.n, mul(r.p, -1))); W = r.end;
      } else {
        const bend = (spec.bend == null ? 10 : spec.bend); const toward = this.local(spec, 'fore', true) || (elbow ? mul(elbow, -1) : qrot(Rc, [0, 0, 1])); const p = perp(toward, u);
        const b = Math.max(1, bend) / 57.2958; f = add(mul(u, Math.cos(b)), mul(p, Math.sin(b))); hinge = norm(cross(u, p)); E = add(S, mul(u, a.la)); W = add(E, mul(f, a.lb));
      }
    }
    const Ru = qframe(a.u, a.hinge, u, hinge), Re = qframe(a.f, a.hinge, f, hinge);
    if (!Rhand || !target) { if (thumb) Rhand = qframe(a.h, a.t, qrot(axis(thumb, (spec.wrist || 0) * sg), perp(f, thumb)), thumb); else { Rhand = qmul(Re, axis(a.f, (spec.turn || 0) * sg)); if (spec.wrist) Rhand = qmul(Rhand, axis(a.t, spec.wrist * sg)); } }
    const Rs = this.R['scap' + s]; const swing = qmul(qfrom(qrot(Rs, a.u), u), Rs);
    this.set('uarmA' + s, qslerp(swing, Ru, 0.4), S); this.set('uarmB' + s, Ru, add(S, qrot(Ru, sub(J['uarmB' + s], a.S))));
    const tw = twistOf(qmul(qinv(Re), Rhand), a.f);
    this.set('farmA' + s, qmul(Re, axis(a.f, tw * 0.22)), E); this.set('farmB' + s, qmul(Re, axis(a.f, tw * 0.72)), add(E, qrot(Re, sub(J['farmB' + s], a.E))));
    this.set('hand' + s, Rhand, W); this.fingers(s, kind, spec.curl == null ? 1 : spec.curl);
    this.info.miss['arm' + s] = miss; this.info.joints['elbow' + s] = Math.acos(clamp(dot(u, f), -1, 1)) * 57.3; this.info.joints['pronation' + s] = tw;
    a.gripW = add(W, qrot(Rhand, sub(a.grip, a.W))); a.thumbW = qrot(Rhand, a.t); a.palmW = qrot(Rhand, a.p); a.shoulderW = S; a.elbowW = E; a.wristW = W;
  }

  fingers(s, kind, k) {
    const a = this.side[s]; const ax = mul(a.t, -a.sg); const c = CURL[kind] || CURL.relax;
    for (let n = 2; n <= 5; n++) { let d = 0, par = 'hand' + s; for (let i = 1; i <= 3; i++) { d += c[n - 2][i - 1] * k; const b = `f${n}${i}${s}`; this.child(b, par, qmul(this.R['hand' + s], axis(ax, d))); par = b; } }
    const th = THUMB[kind], Rh = this.R['hand' + s]; let par = 'hand' + s;
    for (let i = 1; i <= 3; i++) { const b = `f1${i}${s}`; let R = Rh; if (th) { const d0 = norm(sub(this.J[`f1${i + 1}${s}`], this.J[b])), v = th[i - 1]; R = qmul(Rh, qslerp(ID, qfrom(d0, norm(add(add(mul(a.h, v[0]), mul(a.t, v[1])), mul(a.p, v[2])))), k)); } this.child(b, par, R); par = b; }
  }

  leg(s, spec) {
    const a = this.side[s], J = this.J, sg = a.sg, Rh = this.R.hips; spec = spec || {}; const H = this.carry('hips', a.H); let K, A, u, d, hinge, Rf, Rt, miss = 0;
    const yaw = (spec.yaw == null ? 8 : spec.yaw) * sg;
    if (spec.dir) {
      u = norm(this.local(spec, 'dir', true)); const pole = this.local(spec, 'knee', true) || qrot(Rh, [0, 0, 1]); const p = perp(pole, u); hinge = norm(cross(u, mul(p, -1))); const b = Math.max(0.5, spec.bend || 0) / 57.2958;
      d = add(mul(u, Math.cos(b)), mul(p, -Math.sin(b))); K = add(H, mul(u, a.tl)); A = add(K, mul(d, a.dl)); const Rk = qframe(a.td, [1, 0, 0], d, hinge); Rf = qmul(qmul(Rk, Y(yaw * 0.6)), X((spec.ankle || 0))); Rt = qmul(Rf, X(spec.toes || 0));
    } else {
      const base = qmul(qmul(Y(yaw + (spec.turn || 0)), X(spec.pitch || 0)), Z((spec.roll || 0) * -sg)); Rf = base; Rt = qmul(base, X(-(spec.pitch || 0) * (spec.at === 'ball' ? 1 : 0) + (spec.toes || 0)));
      const p = this.local(spec, 'foot') || [0.13 * sg, 0, 0]; if (spec.in) { const f = this.frame(spec.in); Rf = qmul(f.R, Rf); Rt = qmul(f.R, Rt); }
      const ref = spec.at === 'ball' ? [a.ball[0], 0, a.ball[2]] : spec.at === 'heel' ? [a.A[0], 0, a.A[2] - 0.05] : spec.at === 'ankle' ? a.A : [a.A[0], 0, a.A[2]];
      A = add(p, qrot(Rf, sub(a.A, ref))); const toe = qrot(Rf, [0, 0, 1]); const pole = this.local(spec, 'knee', true) || add(mul(norm([toe[0], 0, toe[2]]), 1), mul(qrot(Rh, [0, 0, 1]), 0.35));
      const r = Rig.reach(H, A, a.tl, a.dl, pole); K = r.mid; miss = r.miss; A = r.end; u = norm(sub(K, H)); d = norm(sub(A, K)); hinge = norm(cross(r.n, mul(r.p, -1)));
    }
    const Ru = qframe(a.tu, [1, 0, 0], u, hinge), Rk = qframe(a.td, [1, 0, 0], d, hinge);
    this.set('thighA' + s, qslerp(qmul(qfrom(qrot(Rh, a.tu), u), Rh), Ru, 0.5), H); this.R['thighA' + s] = qslerp(Rh, this.R['thighA' + s], 0.72);
    this.set('thighB' + s, Ru, add(H, qrot(Ru, sub(J['thighB' + s], a.H)))); const tw = twistOf(qmul(qinv(Rk), Rf), a.td);
    this.set('shinA' + s, Rk, K); this.set('shinB' + s, qmul(Rk, axis(a.td, clamp(tw, -40, 40) * 0.5)), add(K, qrot(Rk, sub(J['shinB' + s], a.K)))); this.set('foot' + s, Rf, A); this.child('toe' + s, 'foot' + s, Rt);
    this.info.miss['leg' + s] = miss; this.info.joints['knee' + s] = Math.acos(clamp(dot(u, d), -1, 1)) * 57.3; this.info.joints['hip' + s] = Math.acos(clamp(dot(u, qrot(Rh, [0, -1, 0])), -1, 1)) * 57.3;
    a.hipW = H; a.kneeW = K; a.ankleW = A; a.toeW = this.P['toe' + s]; a.shinDir = d; a.soleW = this.carry('foot' + s, [a.ball[0], 0, a.ball[2]]); a.heelW = this.carry('foot' + s, [a.A[0], 0, a.A[2] - 0.05]);
  }

  // dual quaternions for the shader: rotation, then half translation times rotation
  pack() {
    const o = this.dq; this.names.forEach((n, i) => { const q = this.R[n], t = sub(this.P[n], qrot(q, this.J[n])); const k = i * 8; o[k] = q[0]; o[k + 1] = q[1]; o[k + 2] = q[2]; o[k + 3] = q[3];
      const d = qmul([t[0], t[1], t[2], 0], q); o[k + 4] = d[0] / 2; o[k + 5] = d[1] / 2; o[k + 6] = d[2] / 2; o[k + 7] = d[3] / 2; });
  }
}
