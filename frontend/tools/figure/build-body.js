/* Builds public/figure/body.bin: the grey figure (skin, shorts, bone weights, muscle map, soft shadows in creases) from the MakeHuman base mesh.
   Only needed to change the body itself. Get these files from github.com/makehumancommunity/makehuman (CC0, commit a8bc2d54), put them in one folder and run
   MH=<folder> node tools/figure/build-body.js
   base.obj, default.mhskel, default_weights.mhw and the targets caucasian-male-young, universal-male-young-maxmuscle-averageweight, male-young-maxmuscle-averageweight-idealproportions (names below). */
const fs = require('fs');
const M = require('./makehuman.js')(process.env.MH, [['caucasian-male-young.target', 1], ['universal-male-young-maxmuscle-averageweight.target', +(process.env.MUS || 1.55)], ['male-young-maxmuscle-averageweight-idealproportions.target', 0.8]]);
const { V, bones } = M; const N0 = 13380;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- bones: merge face -> head, toes -> toe, metacarpals -> hand, pelvis halves -> hips ----
const target = (n) => {
  const side = /\.(L|R)$/.exec(n); const s = side ? side[1] : ''; const b = n.replace(/\.(L|R)$/, '');
  if (b === 'root' || b === 'pelvis') return 'hips';
  if (/^spine0/.test(b) || /^neck0/.test(b) || b === 'head') return b;
  if (/^breast/.test(b)) return 'spine02';
  if (/^toe/.test(b)) return 'toe' + s; if (/^metacarpal/.test(b) || b === 'wrist') return 'hand' + s;
  const m = /^finger(\d)-(\d)$/.exec(b); if (m) return `f${m[1]}${m[2]}${s}`;
  const map = { clavicle: 'clav', shoulder01: 'scap', upperarm01: 'uarmA', upperarm02: 'uarmB', lowerarm01: 'farmA', lowerarm02: 'farmB', upperleg01: 'thighA', upperleg02: 'thighB', lowerleg01: 'shinA', lowerleg02: 'shinB', foot: 'foot' };
  return map[b] ? map[b] + s : 'head';
};
const ORDER = ['hips', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head'];
for (const s of ['L', 'R']) { ORDER.push(...['clav', 'scap', 'uarmA', 'uarmB', 'farmA', 'farmB', 'hand'].map((x) => x + s)); for (let f = 1; f <= 5; f++) for (let k = 1; k <= 3; k++) ORDER.push(`f${f}${k}${s}`); ORDER.push(...['thighA', 'thighB', 'shinA', 'shinB', 'foot', 'toe'].map((x) => x + s)); }
const BI = Object.fromEntries(ORDER.map((n, i) => [n, i]));
const W = Array.from({ length: N0 }, () => new Map());
for (const n in M.weights) { const t = BI[target(n)]; for (const [i, w] of M.weights[n]) if (i < N0) W[i].set(t, (W[i].get(t) || 0) + w); }
const headOf = (n, s) => bones[n + (s ? '.' + s : '')].head;
const J = { hips: headOf('root'), spine05: headOf('spine05'), spine04: headOf('spine04'), spine03: headOf('spine03'), spine02: headOf('spine02'), spine01: headOf('spine01'), neck01: headOf('neck01'), neck02: headOf('neck02'), neck03: headOf('neck03'), head: headOf('head') };
for (const s of ['L', 'R']) {
  Object.assign(J, { ['clav' + s]: headOf('clavicle', s), ['scap' + s]: headOf('shoulder01', s), ['uarmA' + s]: headOf('upperarm01', s), ['uarmB' + s]: headOf('upperarm02', s), ['farmA' + s]: headOf('lowerarm01', s), ['farmB' + s]: headOf('lowerarm02', s), ['hand' + s]: headOf('wrist', s), ['thighA' + s]: headOf('upperleg01', s), ['thighB' + s]: headOf('upperleg02', s), ['shinA' + s]: headOf('lowerleg01', s), ['shinB' + s]: headOf('lowerleg02', s), ['foot' + s]: headOf('foot', s), ['toe' + s]: mul(add(headOf('toe1-1', s), headOf('toe3-1', s)), 0.5) });
  for (let f = 1; f <= 5; f++) { for (let k = 1; k <= 3; k++) J[`f${f}${k}${s}`] = headOf(`finger${f}-${k}`, s); J[`f${f}4${s}`] = bones[`finger${f}-3.${s}`].tail; }
}

// ---- adjacency ----
const nb = Array.from({ length: N0 }, () => new Set());
M.body.forEach((f) => f.v.forEach((a, i) => { const b = f.v[(i + 1) % 4]; nb[a].add(b); nb[b].add(a); }));

// ---- faceless head: pull neck and head vertices onto a smooth egg (cranium + jaw + neck), so the features melt away ----
const ell = (p, c, r) => { const q = sub(p, c); const a = [q[0] / r[0], q[1] / r[1], q[2] / r[2]], b2 = [a[0] / r[0], a[1] / r[1], a[2] / r[2]]; const k0 = len(a), k1 = len(b2); return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1; };
const cap = (p, a, b2, r) => { const pa = sub(p, a), ba = sub(b2, a); const h = Math.min(1, Math.max(0, dot(pa, ba) / dot(ba, ba))); return len(sub(pa, mul(ba, h))) - r; };
const smin = (x, y, k) => { const h = Math.max(k - Math.abs(x - y), 0) / k; return Math.min(x, y) - h * h * h * k / 6; };
const egg = (p) => smin(smin(ell(p, [0, 1.697, 0.053], [0.0745, 0.091, 0.0985]), ell(p, [0, 1.622, 0.083], [0.056, 0.074, 0.064]), 0.075), cap(p, [0, 1.44, 0.016], [0, 1.63, 0.044], 0.0575), 0.055);
const grad = (p) => { const e = 0.0008; return norm([0, 1, 2].map((k) => { const u = p.slice(), d = p.slice(); u[k] += e; d[k] -= e; return egg(u) - egg(d); })); };
const P = V.slice(0, N0).map((p) => p.slice()); const faceMask = new Float64Array(N0);
const C = [0, 1.66, 0.05];
for (let i = 0; i < N0; i++) {
  const w = W[i]; const nk = (w.get(BI.head) || 0) + (w.get(BI.neck01) || 0) + (w.get(BI.neck02) || 0) + (w.get(BI.neck03) || 0);
  const m = sm(0.3, 0.8, nk) * sm(1.505, 1.56, V[i][1]) * (1 - sm(0.10, 0.12, Math.abs(V[i][0]))); if (m <= 0) continue;
  let q = V[i].slice(); for (let k = 0; k < 24; k++) { const f = egg(q); if (Math.abs(f) < 1e-5) break; q = sub(q, mul(grad(q), f * 0.9)); }
  faceMask[i] = m; P[i] = add(mul(V[i], 1 - m), mul(q, m));
}
const relax = (Q, mask, it, lam) => { for (let k = 0; k < it; k++) { const n = Q.map((p) => p.slice()); for (let i = 0; i < Q.length; i++) { const w = mask[i] * lam; if (w <= 0.001) continue; const c = [0, 0, 0]; const s = nb[i]; s.forEach((j) => { c[0] += Q[j][0]; c[1] += Q[j][1]; c[2] += Q[j][2]; }); const z = mul(c, 1 / s.size); n[i] = add(mul(Q[i], 1 - w), mul(z, w)); } for (let i = 0; i < Q.length; i++) Q[i] = n[i]; } };
const seam = new Float64Array(N0); for (let i = 0; i < N0; i++) if (V[i][1] > 1.47 && V[i][1] < 1.60 && Math.abs(V[i][0]) < 0.10) seam[i] = sm(1.475, 1.51, V[i][1]) * (1 - sm(1.56, 1.59, V[i][1]));
relax(P, seam, 12, 0.5);
// a mannequin has no navel or nipples: flatten the sharpest bump on each side of the chest, and the navel
const spot = new Float64Array(N0); const bumps = [[0, 1.075, 0.1, 0.032]];
for (let i = 0; i < N0; i++) for (const [x, y, z, r] of bumps) { const d = Math.hypot(V[i][0] - x, V[i][1] - y); if (V[i][2] > 0.03 && d < r) spot[i] = Math.max(spot[i], 1 - sm(r * 0.6, r, d)); }
relax(P, spot, 60, 0.7);
const pec = new Float64Array(N0); for (let i = 0; i < N0; i++) { const [x, y, z] = V[i]; const d = Math.hypot((Math.abs(x) - 0.105) / 1.15, y - 1.277); if (z > 0.05) pec[i] = 1 - sm(0.018, 0.036, d); }
relax(P, pec, 80, 0.7);

// projected mouth/eye pockets end up inside out: turn every head face outwards
const doubles = [];
const quads = M.body.map((f) => { const v = f.v.slice(); if (v.every((i) => faceMask[i] > 0.5)) { const c = mul(add(add(P[v[0]], P[v[1]]), add(P[v[2]], P[v[3]])), 0.25); const n = cross(sub(P[v[2]], P[v[0]]), sub(P[v[3]], P[v[1]])); const al = dot(norm(n), grad(c)); if (al < 0) v.reverse(); if (Math.abs(al) < 0.97 || len(n) < 4e-6 || (c[2] > 0.09 && c[1] > 1.55 && c[1] < 1.72)) doubles.push(v.slice().reverse()); } return v; });
const vertexNormals = (Q, faces) => { const n = Q.map(() => [0, 0, 0]); faces.forEach((v) => { const c = cross(sub(Q[v[2]], Q[v[0]]), sub(Q[v[3]], Q[v[1]])); v.forEach((i) => { n[i] = add(n[i], c); }); }); return n.map(norm); };
const Nrm = vertexNormals(P, quads);
for (let i = 0; i < N0; i++) if (faceMask[i] > 0) { const t = sm(0.4, 0.98, faceMask[i]); Nrm[i] = norm(add(mul(Nrm[i], 1 - t), mul(grad(P[i]), t))); }

// ---- shorts: a slightly larger, smoothed copy of the hips and upper thighs, cut straight at waist and hem ----
const WAIST = 1.005, HEM = 0.735, legW = (i) => (W[i].get(BI.hips) || 0) + ['L', 'R'].reduce((a, s) => a + (W[i].get(BI['thighA' + s]) || 0) + (W[i].get(BI['thighB' + s]) || 0) + (W[i].get(BI['shinA' + s]) || 0), 0) + (W[i].get(BI.spine05) || 0) + (W[i].get(BI.spine04) || 0);
const inShorts = (v) => { const y = v.reduce((a, i) => a + P[i][1], 0) / 4; return y > HEM && y < WAIST && v.every((i) => legW(i) > 0.5); };
const sq = quads.filter(inShorts); const smap = new Map(); const sv = []; sq.forEach((v) => v.forEach((i) => { if (!smap.has(i)) { smap.set(i, sv.length); sv.push(i); } }));
let SP = sv.map((i) => P[i].slice()); const snb = sv.map(() => new Set()); const edgeCount = new Map(); const sf = sq.map((v) => v.map((i) => smap.get(i)));
sf.forEach((v) => v.forEach((a, k) => { const b = v[(k + 1) % 4]; snb[a].add(b); snb[b].add(a); const e = a < b ? a + '_' + b : b + '_' + a; edgeCount.set(e, (edgeCount.get(e) || 0) + 1); }));
const border = new Set(); edgeCount.forEach((c, e) => { if (c === 1) e.split('_').forEach((x) => border.add(+x)); });
const isWaist = (k) => SP[k][1] > 0.92;
border.forEach((k) => { SP[k][1] = isWaist(k) ? WAIST : HEM + 0.10 * (Math.abs(SP[k][0]) - 0.13) * 0.4; });
const srelax = (it, lam) => { for (let q = 0; q < it; q++) { const n = SP.map((p) => p.slice()); SP.forEach((p, k) => { const c = [0, 0, 0]; let cnt = 0; snb[k].forEach((j) => { if (border.has(k) && !border.has(j)) return; c[0] += SP[j][0]; c[1] += SP[j][1]; c[2] += SP[j][2]; cnt++; }); if (!cnt) return; const z = mul(c, 1 / cnt); n[k] = add(mul(p, 1 - lam), mul(z, lam)); if (border.has(k)) n[k][1] = p[1]; }); SP = n; } };
srelax(14, 0.5);
let SN = vertexNormals(SP, sf);
const legAxisX = (p) => (p[0] >= 0 ? 1 : -1) * (0.102 + (0.879 - p[1]) * 0.135);
// push outwards until it clears the skin, looser towards the hem
SP = SP.map((p, k) => { const loose = 0.007 + 0.014 * sm(0.90, HEM, p[1]) - 0.003 * sm(0.96, WAIST, p[1]); let q = add(p, mul(SN[k], loose)); const src = P[sv[k]], n = Nrm[sv[k]]; const clear = dot(sub(q, src), n); const min = 0.005 + 0.005 * sm(0.90, HEM, p[1]); if (clear < min) q = add(q, mul(n, min - clear)); return q; });
srelax(2, 0.4); SN = vertexNormals(SP, sf);
SP = SP.map((p, k) => { const src = P[sv[k]], n = Nrm[sv[k]]; const clear = dot(sub(p, src), n), min = 0.0065; return clear < min ? add(p, mul(n, min - clear)) : p; });
// cloth thickness: fold the border inwards
const rimMap = new Map(); const rimFaces = [];
sf.forEach((v) => v.forEach((a, k) => { const b = v[(k + 1) % 4]; const e = a < b ? a + '_' + b : b + '_' + a; if (edgeCount.get(e) !== 1) return; const mk = (x) => { if (!rimMap.has(x)) { const p = SP[x]; const inn = add(add(p, mul(SN[x], -0.0065)), [0, isWaist(x) ? -0.004 : 0.006, 0]); rimMap.set(x, SP.length); SP.push(inn); SN.push(norm([-SN[x][0] * 0.3, isWaist(x) ? 1 : -1, -SN[x][2] * 0.3])); sv.push(sv[x]); } return rimMap.get(x); }; rimFaces.push([b, a, mk(a), mk(b)]); }));
const shortsFaces = sf.concat(rimFaces);
// drop skin hidden well inside the shorts
const skin = quads.concat(doubles).filter((v) => { const ys = v.map((i) => P[i][1]); return !(v.every((i) => legW(i) > 0.5) && Math.min(...ys) > HEM + 0.035 && Math.max(...ys) < WAIST - 0.012); });

// ---- muscle map: which skin belongs to which muscle, in rest pose ----
const MUS = ['chest', 'front-delts', 'side-delts', 'rear-delts', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'quads', 'hamstrings', 'glutes', 'hip-adductors', 'hip-abductors', 'calves', 'lats', 'upper-back', 'lower-back', 'traps', 'neck', 'shins'];
const limb = (s) => { const S0 = J['uarmA' + s], E = J['farmA' + s], H = J['hand' + s]; const u = norm(sub(E, S0)), f = norm(sub(H, E)); const front = norm(sub(f, mul(u, dot(f, u)))); return { S0, E, H, u, f, front, side: cross(u, front) }; };
const leg = (s) => { const H = J['thighA' + s], K = J['shinA' + s], A = J['foot' + s]; return { H, K, A, u: norm(sub(K, H)), d: norm(sub(A, K)), s: s === 'L' ? 1 : -1 }; };
const muscles = (p, n, w) => {
  const out = {}; const put = (m, v) => { if (v > 0.02) out[m] = Math.max(out[m] || 0, Math.min(1, v)); };
  const s = p[0] >= 0 ? 'L' : 'R', sx = p[0] >= 0 ? 1 : -1, ax = Math.abs(p[0]); const g = (b) => w.get(BI[b]) || 0; const gs = (b) => g(b + s);
  const arm = gs('uarmA') + gs('uarmB') + gs('farmA') + gs('farmB') + gs('hand') + [1, 2, 3, 4, 5].reduce((a, f) => a + gs(`f${f}1`) + gs(`f${f}2`) + gs(`f${f}3`), 0);
  const L = limb(s), G = leg(s); const torso = 1 - sm(0.35, 0.75, arm); const thigh = gs('thighA') + gs('thighB'), shin = gs('shinA') + gs('shinB');
  const fz = n[2], up = p[1];
  // upper arm: position along the bone and angle around it (0 = biceps side)
  const r = sub(p, L.S0); const t = dot(r, L.u) / len(sub(L.E, L.S0)); const rad = norm(sub(r, mul(L.u, dot(r, L.u)))); const ang = Math.atan2(dot(rad, L.side) * sx, dot(rad, L.front)) * 57.3; // + = outer side
  const armW = sm(0.25, 0.7, gs('uarmA') + gs('uarmB') + gs('scap') * 0.8);
  const onArm = sm(0.3, 0.65, gs('uarmA') + gs('uarmB') + gs('farmA') * 0.6);
  put('biceps', onArm * sm(0.30, 0.44, t) * (1 - sm(0.92, 1.02, t)) * (1 - sm(52, 84, Math.abs(ang))));
  put('triceps', onArm * sm(0.24, 0.42, t) * (1 - sm(0.90, 1.0, t)) * sm(88, 118, Math.abs(ang)));
  // deltoid cap: around the shoulder joint, split by facing
  const dc = len(sub(p, add(L.S0, [sx * 0.012, -0.012, 0]))); const delt = sm(0.150, 0.098, dc) * sm(0.120, 0.165, ax) * (1 - sm(0.42, 0.60, t)) * sm(1.27, 1.335, up + ax * 0.10) ;
  const face = Math.atan2(fz, Math.max(0.001, Math.abs(n[0]) * 0.9 + Math.max(0, n[1]) * 0.75)) * 57.3; // + front, - back
  put('front-delts', delt * sm(12, 34, face)); put('side-delts', delt * (1 - sm(18, 42, Math.abs(face)))); put('rear-delts', delt * sm(-12, -34, face));
  // forearm
  const q = sub(p, L.E); const tf = dot(q, L.f) / len(sub(L.H, L.E)); put('forearms', sm(0.4, 0.8, gs('farmA') + gs('farmB')) * sm(0.02, 0.14, tf) * (1 - sm(0.80, 0.97, tf)));
  // chest
  const chestLow = 1.232 + 0.030 * sm(0.09, 0.0, ax) + 0.02 * sm(0.12, 0.17, ax); const chestTop = 1.418 - 0.05 * sm(0.02, 0.0, ax);
  put('chest', torso * sm(0.05, 0.4, fz + 0.10) * sm(chestLow, chestLow + 0.022, up) * (1 - sm(chestTop - 0.012, chestTop + 0.012, up)) * sm(0.004, 0.016, ax) * (1 - sm(0.165, 0.195, ax)) * (1 - delt * 0.9));
  // front of the trunk
  put('abs', torso * sm(0.25, 0.6, fz) * (1 - sm(0.062, 0.082, ax)) * sm(0.965, 0.995, up) * (1 - sm(1.215, 1.245, up)));
  put('obliques', torso * sm(0.070, 0.092, ax) * sm(0.985, 1.015, up) * (1 - sm(1.17, 1.215, up)) * sm(-0.55, -0.15, fz) * (1 - thigh));
  // back
  const back = sm(-0.02, -0.35, fz); const spineGap = sm(0.006, 0.02, ax);
  const latTop = 1.335 - 0.10 * sm(0.10, 0.0, ax); const latLow = 1.10 + 0.10 * sm(0.08, 0.15, ax) * 0.4;
  put('lats', torso * sm(0.12, -0.28, fz) * sm(latLow - 0.02, latLow + 0.035, up) * (1 - sm(latTop - 0.02, latTop + 0.025, up)) * sm(0.028, 0.055, ax) * (1 - sm(0.2, 0.24, ax)));
  put('upper-back', torso * back * sm(1.235, 1.275, up) * (1 - sm(1.425, 1.455, up)) * spineGap * (1 - sm(0.145, 0.175, ax)) * (1 - 0.6 * sm(1.31, 1.27, up) * sm(0.05, 0.08, ax)));
  put('traps', torso * sm(1.395, 1.43, up) * (1 - sm(1.555, 1.60, up)) * sm(0.35, -0.10, fz) * (1 - sm(0.135, 0.17, ax)));
  put('lower-back', torso * back * sm(0.985, 1.02, up) * (1 - sm(1.17, 1.23, up)) * (1 - sm(0.055, 0.082, ax)));
  put('neck', sm(1.47, 1.50, up) * (1 - sm(1.53, 1.56, up)) * sm(-0.1, 0.3, fz) * (1 - sm(0.07, 0.10, ax)));
  // hips and thighs
  const h = sub(p, G.H); const th = dot(h, G.u) / len(sub(G.K, G.H)); const onAxis = add(G.H, mul(G.u, dot(h, G.u))); const rv = sub(p, onAxis); const phi = Math.atan2(rv[0] * sx, rv[2]) * 57.3; // 0 front, 90 outer, 180 back, -90 inner
  const legy = sm(0.25, 0.6, thigh + g('hips') * 0.6); const ap = Math.abs(phi);
  put('glutes', sm(0.2, 0.5, thigh + g('hips')) * sm(0.02, -0.30, fz) * sm(0.795, 0.835, up) * (1 - sm(0.985, 1.02, up)) * (1 - 0.0));
  put('hip-abductors', sm(0.2, 0.5, thigh + g('hips')) * sm(0.55, 0.85, n[0] * sx) * sm(0.83, 0.87, up) * (1 - sm(0.985, 1.015, up)));
  put('quads', legy * sm(0.10, 0.22, th) * (1 - sm(0.93, 1.0, th)) * (1 - sm(phi > 0 ? 100 : 52 + 40 * sm(0.45, 0.8, th), phi > 0 ? 122 : 74 + 40 * sm(0.45, 0.8, th), ap)));
  put('hamstrings', legy * sm(0.26, 0.36, th) * (1 - sm(0.95, 1.03, th)) * sm(phi > 0 ? 112 : 118, phi > 0 ? 132 : 138, ap));
  put('hip-adductors', legy * sm(0.10, 0.18, th) * (1 - sm(0.52, 0.72, th)) * (phi < 0 ? sm(58, 78, ap) * (1 - sm(122, 142, ap)) : 0));
  // lower leg
  const c = sub(p, G.K); const tc = dot(c, G.d) / len(sub(G.A, G.K)); const oc = add(G.K, mul(G.d, dot(c, G.d))); const rc = sub(p, oc); const pc = Math.abs(Math.atan2(rc[0], rc[2]) * 57.3);
  put('calves', sm(0.3, 0.7, shin) * sm(0.04, 0.12, tc) * (1 - sm(0.56, 0.70, tc)) * sm(68, 96, pc));
  put('shins', sm(0.3, 0.7, shin) * sm(0.08, 0.16, tc) * (1 - sm(0.70, 0.85, tc)) * (1 - sm(52, 76, pc)));
  return out;
};
const MM = P.map((p, i) => muscles(p, Nrm[i], W[i]));
module.exports = { M, P, Nrm, W, BI, ORDER, J, N0, skin, SP, SN, sv, shortsFaces, MUS, MM, muscles, faceMask, add, sub, mul, dot, len, norm, cross, sm };

// ---- small-scale ambient occlusion (creases, between fingers and toes), short range so it stays valid when posed ----
const ao = (() => {
  const tris = []; const all = P; skin.forEach(([a, b, c, d]) => { tris.push([a, b, c], [a, c, d]); });
  const cell = 0.02, grid = new Map(); const key = (x, y, z) => x + ',' + y + ',' + z;
  tris.forEach((t, k) => { const lo = [0, 1, 2].map((a) => Math.floor(Math.min(all[t[0]][a], all[t[1]][a], all[t[2]][a]) / cell)), hi = [0, 1, 2].map((a) => Math.floor(Math.max(all[t[0]][a], all[t[1]][a], all[t[2]][a]) / cell)); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const q = key(x, y, z); if (!grid.has(q)) grid.set(q, []); grid.get(q).push(k); } });
  const R = 0.045; const dirs = []; for (let i = 0; i < 40; i++) { const y = 1 - (i + 0.5) / 40, r = Math.sqrt(1 - y * y), f = i * 2.399963; dirs.push([Math.cos(f) * r, y, Math.sin(f) * r]); }
  const hit = (o, d) => { const seen = new Set(); for (let s = 0; s <= R; s += cell * 0.5) { const q = add(o, mul(d, s)); const list = grid.get(key(Math.floor(q[0] / cell), Math.floor(q[1] / cell), Math.floor(q[2] / cell))); if (!list) continue; for (const k of list) { if (seen.has(k)) continue; seen.add(k); const [a, b, c] = tris[k].map((i) => all[i]); const e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h); if (Math.abs(det) < 1e-12) continue; const iv = 1 / det, w = sub(o, a), u = iv * dot(w, h); if (u < 0 || u > 1) continue; const qv = cross(w, e1), v = iv * dot(d, qv); if (v < 0 || u + v > 1) continue; const t = iv * dot(e2, qv); if (t > 1e-4 && t < R) return t; } } return 0; };
  return P.map((p, i) => { if (faceMask[i] > 0.5) return 1; const n = Nrm[i]; const a = norm(Math.abs(n[1]) < 0.9 ? cross(n, [0, 1, 0]) : cross(n, [1, 0, 0])), b = cross(n, a); let occ = 0, tot = 0; for (const d of dirs) { const w = d[1]; tot += w; const t = hit(add(p, mul(n, 0.0012)), add(add(mul(a, d[0]), mul(n, d[1])), mul(b, d[2]))); if (t) occ += w * (1 - t / R); } return 1 - occ / tot; });
})();
if (require.main === module) {
  // compact: drop unused vertices, quantise, one file
  const used = new Map(); const verts = []; const vid = (kind, i) => { const k = kind + i; if (!used.has(k)) { used.set(k, verts.length); verts.push([kind, i]); } return used.get(k); };
  const tri = (faces, kind) => { const o = []; faces.forEach((v) => { const [a, b, c, d] = v.map((i) => vid(kind, i)); o.push(a, b, c, a, c, d); }); return o; };
  const iSkin = tri(skin, 's'), iShorts = tri(shortsFaces, 'c'); const n = verts.length;
  const get = ([k, i]) => (k === 's' ? { p: P[i], n: Nrm[i], w: W[i], m: MM[i], ao: ao[i] } : { p: SP[i], n: SN[i], w: W[sv[i]], m: MM[sv[i]], ao: 1 });
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; verts.forEach((v) => get(v).p.forEach((x, a) => { lo[a] = Math.min(lo[a], x); hi[a] = Math.max(hi[a], x); }));
  const pos = new Uint16Array(n * 4), nor = new Int8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), mu = new Uint8Array(n * 4);
  verts.forEach((v, q) => { const g = get(v); for (let a = 0; a < 3; a++) { pos[q * 4 + a] = Math.round(((g.p[a] - lo[a]) / (hi[a] - lo[a])) * 65535); nor[q * 4 + a] = Math.round(g.n[a] * 127); } nor[q * 4 + 3] = Math.round(g.ao * 127);
    const ws = [...g.w].sort((x, y) => y[1] - x[1]).slice(0, 4); const sum = ws.reduce((x, y) => x + y[1], 0); let left = 255; ws.forEach(([b, w], k) => { const z = k === ws.length - 1 ? left : Math.min(left, Math.round((w / sum) * 255)); si[q * 4 + k] = b; sw[q * 4 + k] = z; left -= z; });
    const ms = Object.entries(g.m).sort((x, y) => y[1] - x[1]).slice(0, 2); ms.forEach(([name, w], k) => { mu[q * 4 + k] = MUS.indexOf(name); mu[q * 4 + 2 + k] = Math.round(w * 255); }); });
  const idx = new Uint16Array([...iSkin, ...iShorts]);
  const head = JSON.stringify({ v: 1, verts: n, skin: iSkin.length, shorts: iShorts.length, lo: lo.map((x) => +x.toFixed(6)), hi: hi.map((x) => +x.toFixed(6)), bones: ORDER, muscles: MUS, joints: Object.fromEntries(Object.entries(J).map(([k, p]) => [k, p.map((x) => +x.toFixed(5))])) });
  const hb = Buffer.from(head.padEnd(Math.ceil((head.length + 4) / 4) * 4 - 4 + (4 - ((Math.ceil((head.length + 4) / 4) * 4) % 4)) % 4, ' ')); const lenb = Buffer.alloc(4); lenb.writeUInt32LE(hb.length);
  const out = Buffer.concat([lenb, hb, ...[pos, nor, si, sw, mu, idx].map((a) => Buffer.from(a.buffer))]);
  fs.writeFileSync(require('path').join(__dirname, '../../public/figure/body.bin'), out);
  console.log('verts', n, 'tris', idx.length / 3, 'bytes', out.length, 'gz', require('zlib').gzipSync(out).length, 'header', hb.length, 'ao min', Math.min(...ao).toFixed(2));
}
