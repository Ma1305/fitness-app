// node tools/figure/check-moves.mjs [id ...] : automatic checks for every 3D movement (reach, floor, joint ranges, required fields)
import fs from 'fs'; import path from 'path'; import os from 'os'; import { fileURLToPath, pathToFileURL } from 'url';
const PUB = fileURLToPath(new URL('../../public/', import.meta.url)); const only = process.argv.slice(2);
// browser modules read by Node: copied to a folder marked as modules, movement files without their equipment, which needs WebGL
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'moves-')); fs.writeFileSync(path.join(TMP, 'package.json'), '{"type":"module"}'); const load = (f) => import(pathToFileURL(path.join(TMP, f)));
for (const f of ['math.js', 'rig.js', 'motion.js']) fs.copyFileSync(path.join(PUB, 'js/figure', f), path.join(TMP, f));
const { Rig } = await load('rig.js'), { Motion } = await load('motion.js'), { sub, len } = await load('math.js'); const MOVES = {};
for (const f of fs.readdirSync(path.join(PUB, 'js/figure/moves'))) { fs.writeFileSync(path.join(TMP, 'm-' + f), fs.readFileSync(path.join(PUB, 'js/figure/moves', f), 'utf8').replace(/^import .*$/gm, '').replace(/^register\([\s\S]*?^\}\);?$/gm, '')); Object.assign(MOVES, (await load('m-' + f)).MOVES); }
fs.rmSync(TMP, { recursive: true });
const bin = fs.readFileSync(path.join(PUB, 'figure/body.bin')); const rig = new Rig(JSON.parse(bin.subarray(4, 4 + bin.readUInt32LE(0))));
let bad = 0; const say = (id, m) => { bad++; console.log('  ✗ ' + id + ': ' + m); };
const run = (id, mv, label) => {
  const m = new Motion(mv); const N = 24; let prev = null; const range = {}; let low = 9, maxStep = 0;
  for (let i = 0; i <= N; i++) { const { pose } = m.at((m.length * i) / N); rig.solve(pose); const inf = rig.info; for (const k in inf.miss) if (inf.miss[k] > 0.012) range['miss ' + k] = Math.max(range['miss ' + k] || 0, inf.miss[k]);
    for (const k in inf.joints) { const v = inf.joints[k]; const r = (range[k] = range[k] || [999, -999]); r[0] = Math.min(r[0], v); r[1] = Math.max(r[1], v); }
    for (const s of ['L', 'R']) { const a = rig.side[s]; low = Math.min(low, a.soleW[1], a.heelW[1], a.gripW[1], a.kneeW[1] - 0.045, a.elbowW[1] - 0.03); if ([...a.gripW, ...a.kneeW, ...a.elbowW].some(Number.isNaN)) return say(id + label, 'NaN in pose'); }
    const pts = ['handL', 'handR', 'footL', 'footR', 'head', 'hips'].map((k) => rig.P[k]); if (prev) maxStep = Math.max(maxStep, ...pts.map((p, j) => len(sub(p, prev[j])))); prev = pts; }
  for (const k in range) if (k.startsWith('miss')) say(id + label, `${k.slice(5)} cannot reach its target (${(range[k] * 100).toFixed(1)} cm short)`);
  if (low < -0.02) say(id + label, `a hand, knee, elbow or foot is ${(-low * 100).toFixed(1)} cm below the floor`);
  for (const s of ['L', 'R']) { if (range['elbow' + s][1] > 158) say(id + label, `elbow${s} bends to ${range['elbow' + s][1].toFixed(0)}° (max about 150)`); if (range['knee' + s][1] > 155) say(id + label, `knee${s} bends to ${range['knee' + s][1].toFixed(0)}°`); if (range['hip' + s][1] > 145) say(id + label, `hip${s} flexes to ${range['hip' + s][1].toFixed(0)}°`); }
  return range;
};
for (const id of only.length ? only : Object.keys(MOVES)) {
  const mv = MOVES[id]; if (!mv) { say(id, 'missing'); continue; } const r = run(id, mv, ''); const f = (x) => (x ? x.map((v) => v.toFixed(0)).join('-') : '?'); if (r) console.log(`${id}: elbow ${f(r.elbowL)} / ${f(r.elbowR)}  knee ${f(r.kneeL)} / ${f(r.kneeR)}  hip ${f(r.hipL)} / ${f(r.hipR)}`);
  if (!mv.view) say(id, 'no view'); if (!mv.guide) say(id, 'no guide'); if (!mv.keys || (!mv.hold && mv.keys.length < 2)) say(id, 'needs at least two keys (or hold: true for static holds)');
  if (!mv.wrong) say(id, 'no wrong (common mistake) variant'); else { if (!mv.wrong.text || mv.wrong.text.length > 60) say(id, 'wrong.text missing or longer than 60 characters'); const mg = (a, b2) => { const o = Object.assign({}, a); for (const k in b2) o[k] = b2[k] && typeof b2[k] === 'object' && !Array.isArray(b2[k]) && o[k] ? mg(o[k], b2[k]) : b2[k]; return o; }; run(id, { ...mv, base: mg(mv.base || {}, mv.wrong.base || {}), keys: mv.wrong.keys || mv.keys, tempo: mv.wrong.tempo || mv.tempo }, ' [wrong]'); }
}
console.log(bad ? `${bad} problem(s)` : 'all moves pass'); process.exit(bad ? 1 : 0);
