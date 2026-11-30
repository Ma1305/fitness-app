// Sanity checks after building exercises.js: every id referenced by the engine exists, photos exist, no duplicate ids.
const fs = require('fs'); const path = require('path');
global.window = {}; require('../public/js/data/exercises.js'); require('../public/js/engine.js');
const E = window.Engine; const all = window.EXERCISES; const ids = new Set(all.map((e) => e.id));
let bad = 0;
const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'engine.js'), 'utf8');
const referenced = new Set([...src.matchAll(/'([a-z0-9]+(?:-[a-z0-9]+)+)'/g)].map((m) => m[1]));
for (const id of referenced) if (!ids.has(id) && !['lower-back', 'full-body', 'front-delts', 'side-delts', 'rear-delts', 'upper-back', 'hip-adductors', 'hip-abductors', 'horizontal-push', 'vertical-push', 'horizontal-pull', 'vertical-pull', 'two-for-two'].includes(id)) { console.log('engine references unknown id:', id); bad++; }
for (const e of all) { if (e.img && !fs.existsSync(path.join(__dirname, '..', 'public', 'img', 'ex', e.img, '0.jpg'))) { console.log('missing photo', e.id); bad++; } if (!e.cues || e.cues.length < 3) { console.log('few cues', e.id); bad++; } if (!e.repRange) { console.log('no repRange', e.id); bad++; } }
// the seeded warm-up routine logs its hold as this exercise (public/js/routines.js)
const hold = all.find((e) => e.id === 'hollow-hold'); if (!hold || !hold.timed) { console.log('hollow-hold missing or not timed (used by routines.js)'); bad++; }
if (ids.size !== all.length) { console.log('duplicate ids'); bad++; }
const noPhoto = all.filter((e) => !e.img).map((e) => e.id);
console.log(`exercises: ${all.length}, without photo: ${noPhoto.length} (${noPhoto.join(', ')})`);
console.log(bad ? `PROBLEMS: ${bad}` : 'all checks passed');
process.exit(bad ? 1 : 0);
