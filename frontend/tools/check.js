// Sanity checks before a deploy: ids used by the engine exist, every exercise has its photo, its 3D movement and its list picture, no duplicate ids, and the service worker keeps every file of the app.
const fs = require('fs'); const path = require('path');
global.window = {}; require('../public/js/data/exercises.js'); require('../public/js/engine.js');
const E = window.Engine; const all = window.EXERCISES; const ids = new Set(all.map((e) => e.id));
let bad = 0;
const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'engine.js'), 'utf8');
const referenced = new Set([...src.matchAll(/'([a-z0-9]+(?:-[a-z0-9]+)+)'/g)].map((m) => m[1]));
for (const id of referenced) if (!ids.has(id) && !['lower-back', 'full-body', 'front-delts', 'side-delts', 'rear-delts', 'upper-back', 'hip-adductors', 'hip-abductors', 'horizontal-push', 'vertical-push', 'horizontal-pull', 'vertical-pull', 'two-for-two'].includes(id)) { console.log('engine references unknown id:', id); bad++; }
for (const e of all) { if (e.img && !fs.existsSync(path.join(__dirname, '..', 'public', 'img', 'ex', e.img, '0.jpg'))) { console.log('missing photo', e.id); bad++; } if (!e.cues || e.cues.length < 3) { console.log('few cues', e.id); bad++; } if (!e.repRange) { console.log('no repRange', e.id); bad++; } }
// slips in the source files: a word the app does not know, a flag on the wrong kind of exercise, or an alias that is another exercise's name (search would then show the wrong one first)
const KNOWN = {
  equipment: 'barbell bodyweight cable cardio dumbbell machine', category: 'cardio compound core isolation',
  movement: 'cardio carry core hinge horizontal-pull horizontal-push isolation lunge squat vertical-pull vertical-push',
  muscle: 'abs biceps calves cardio chest forearms front-delts full-body glutes hamstrings hip-abductors hip-adductors lats lower-back obliques quads rear-delts shoulders side-delts triceps upper-back',
};
const plain = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); const names = new Map(all.map((e) => [plain(e.name), e.id]));
for (const e of all) {
  const slip = (t) => { console.log(`${e.id}: ${t}`); bad++; }; const known = (k, v) => { if (!KNOWN[k].split(' ').includes(v)) slip(`unknown ${k} "${v}"`); };
  const muscles = e.primary.concat(e.secondary || []); ['equipment', 'category', 'movement'].forEach((k) => known(k, e[k])); muscles.forEach((m) => known('muscle', m));
  if (new Set(muscles).size !== muscles.length) slip('a muscle is listed twice');
  if (e.inverted && e.equipment !== 'machine') slip('inverted but not a machine'); if (e.fixedBar && e.equipment !== 'barbell') slip('fixedBar but not a barbell');
  if (e.repRange && e.equipment !== 'cardio' && !(e.repRange[0] > 0 && e.repRange[0] < e.repRange[1])) slip('bad repRange');
  if (!(e.sources || []).length) slip('no sources'); if (e.img && !fs.existsSync(path.join(__dirname, '..', 'public', 'img', 'ex', e.img, '1.jpg'))) slip('second photo missing');
  for (const a of e.aliases || []) { const other = names.get(plain(a)); if (other && other !== e.id) slip(`alias "${a}" is the name of ${other}`); }
}
// the seeded warm-up routine logs its hold as this exercise (public/js/routines.js)
const hold = all.find((e) => e.id === 'hollow-hold'); if (!hold || !hold.timed) { console.log('hollow-hold missing or not timed (used by routines.js)'); bad++; }
if (ids.size !== all.length) { console.log('duplicate ids'); bad++; }
// 3D: a movement and a list picture for every exercise
const PUB = path.join(__dirname, '..', 'public'); const moveIds = new Set(fs.readdirSync(path.join(PUB, 'js/figure/moves')).flatMap((f) => [...fs.readFileSync(path.join(PUB, 'js/figure/moves', f), 'utf8').matchAll(/^  '?([a-z0-9-]+)'?: \{/gm)].map((m) => m[1])));
for (const e of all) { if (!moveIds.has(e.id)) { console.log('no 3D movement', e.id); bad++; } for (const f of [e.id, 'big/' + e.id]) if (!fs.existsSync(path.join(PUB, 'img/fig', f + '.webp'))) { console.log('no picture (tools/build-figures.js)', f); bad++; } }
// offline: everything the app loads is in the service worker's list, and nothing in the list is missing
const sw = fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8'); const kept = new Set([...sw.slice(sw.indexOf('PRECACHE'), sw.indexOf('];')).matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]));
const walk = (d) => fs.readdirSync(path.join(PUB, d), { withFileTypes: true }).flatMap((f) => { const q = d ? d + '/' + f.name : f.name; return f.isDirectory() ? walk(q) : [q]; });
for (const f of walk('')) if (!/^img\/|LICENSE|OFL|icon\.svg|^sw\.js$|^index\.html$|\.DS_Store/.test(f) && !kept.has(f)) { console.log('not kept offline', f); bad++; }
for (const f of kept) if (!fs.existsSync(path.join(PUB, f))) { console.log('service worker lists a missing file', f); bad++; }
const noPhoto = all.filter((e) => !e.img).map((e) => e.id);
console.log(`exercises: ${all.length}, without photo: ${noPhoto.length} (${noPhoto.join(', ')})`);
console.log(bad ? `PROBLEMS: ${bad}` : 'all checks passed');
process.exit(bad ? 1 : 0);
