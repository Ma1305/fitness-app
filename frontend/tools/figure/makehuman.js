// Loads the MakeHuman base mesh + targets + rig and returns a metre-scaled athletic male in rest pose
const fs = require('fs'), path = require('path');
module.exports = (dir, mix) => {
  const rd = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  const V = [], faces = []; let g = '';
  for (const line of rd('base.obj').split('\n')) {
    if (line.startsWith('v ')) V.push(line.slice(2).trim().split(/\s+/).map(Number));
    else if (line.startsWith('g ')) g = line.slice(2).trim();
    else if (line.startsWith('f ')) faces.push({ g, v: line.slice(2).trim().split(/\s+/).map((t) => parseInt(t, 10) - 1) });
  }
  for (const [file, w] of mix) for (const line of rd(file).split('\n')) {
    if (!line || line[0] === '#') continue; const [i, x, y, z] = line.trim().split(/\s+/).map(Number);
    if (V[i]) { V[i][0] += x * w; V[i][1] += y * w; V[i][2] += z * w; }
  }
  const body = faces.filter((f) => f.g === 'body');
  const used = new Set(); body.forEach((f) => f.v.forEach((i) => used.add(i)));
  let minY = Infinity, maxY = -Infinity; used.forEach((i) => { minY = Math.min(minY, V[i][1]); maxY = Math.max(maxY, V[i][1]); });
  const k = 1.78 / (maxY - minY);
  V.forEach((p) => { p[0] *= k; p[1] = (p[1] - minY) * k; p[2] *= k; });
  const rig = JSON.parse(rd('default.mhskel')), wt = JSON.parse(rd('default_weights.mhw')).weights;
  const joint = (n) => { const ids = rig.joints[n]; const c = [0, 0, 0]; ids.forEach((i) => { for (let a = 0; a < 3; a++) c[a] += V[i][a] / ids.length; }); return c; };
  const bones = {}; for (const n in rig.bones) bones[n] = { parent: rig.bones[n].parent, head: joint(rig.bones[n].head), tail: joint(rig.bones[n].tail) };
  return { V, body, used: [...used].sort((a, b) => a - b), bones, weights: wt, scale: k };
};
