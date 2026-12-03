/* Library: exercises, technique, equipment guides. */
(function () {
  const h = UI.h;
  const L = (App.screens.library = { q: '', equip: '', muscle: '' });
  const EQ = [['', 'All'], ['barbell', 'Barbell'], ['dumbbell', 'Dumbbell'], ['machine', 'Machine'], ['cable', 'Cable'], ['bodyweight', 'Bodyweight'], ['cardio', 'Cardio']];
  const MUSCLES = ['chest', 'back', 'lats', 'upper-back', 'lower-back', 'shoulders', 'front-delts', 'side-delts', 'rear-delts', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'hip-adductors', 'hip-abductors', 'calves', 'abs', 'obliques'];

  L.render = () => {
    if (App.params.exId) return L.detail(App.params.exId);
    const ql = L.q.toLowerCase();
    const items = App.exSearch(App.allExercises().filter((e) => (!L.equip || e.equipment === L.equip) && (!L.muscle || (e.primary || []).includes(L.muscle) || (e.secondary || []).includes(L.muscle))), ql);
    const guides = (window.EVIDENCE.guides || []).map((g, i) => `<button class="chip" data-action="lib-guide" data-i="${i}">${h(g.title)}</button>`).join('');
    return `<div class="topbar"><h1>Library</h1><span class="small muted">${items.length} exercises</span></div>
      <div class="search"><input class="input" id="lib-q" type="search" placeholder="Search" value="${h(L.q)}" enterkeyhint="search" autocapitalize="off" autocorrect="off" aria-label="Search exercises"><select class="input" id="lib-muscle" aria-label="Muscle"><option value="">Any muscle</option>${MUSCLES.map((m) => `<option ${L.muscle === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <div class="chips scroll" style="margin-bottom:12px">${EQ.map(([k, l]) => `<button class="chip ${L.equip === k ? 'on' : ''}" data-action="lib-eq" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="chips scroll" style="margin-bottom:12px;align-items:center"><span class="eyebrow" style="flex:none">Guides</span>${guides}</div>
      <div class="card flush list">${items.map((e) => `<button class="list-item" data-action="lib-open" data-ex="${e.id}"><img class="thumb" src="${UI.exImg(e, 0)}" alt="" loading="lazy"><div class="grow"><div class="title">${h(e.name)}</div><div class="sub">${e.equipment} · ${(e.primary || []).join(', ')}${e.needsSetup ? ' <span class="pill pr">needs setup</span>' : ''}</div></div></button>`).join('') || '<div class="empty">No matches</div>'}</div>
      <button class="add-row" data-action="custom-ex-new">${UI.icon('plus')} Quick add an exercise</button>`;
  };
  L.mount = (root) => {
    if (App.params.exId) { UI.animateFrames(root); L.mountDetail(); return; }
    const q = UI.el('lib-q'); if (q) q.addEventListener('input', () => { L.q = q.value; const pos = q.selectionStart; App.render(); const q2 = UI.el('lib-q'); q2.focus(); q2.setSelectionRange(pos, pos); });
    const m = UI.el('lib-muscle'); if (m) m.addEventListener('change', () => { L.muscle = m.value; App.render(); });
  };
  App.actions['lib-eq'] = (b) => { L.equip = b.dataset.v; App.render(); };
  App.actions['lib-open'] = (b) => App.go('library', { exId: b.dataset.ex });
  App.actions['lib-back'] = () => App.go('library');
  App.actions['lib-guide'] = (b) => { const g = window.EVIDENCE.guides[+b.dataset.i]; UI.sheet(`<h2>${h(g.title)}</h2>${g.html}<button class="btn ghost full" style="margin-top:12px" data-action="sheet-close">Close</button>`); };

  L.detailHtml = (ex, inSheet) => {
    const hist = Engine.history(Store.sessions, ex.id); const best = Engine.bestSet(hist); const pref = Store.exPref(ex.id);
    const rr = ex.equipment === 'cardio' ? '' : `${Engine.repRangeFor(ex, App.profile()).join('–')} ${ex.timed ? 's' : 'reps'} · leave ${Engine.rirFor(ex, App.profile())} in the tank · rest ${Math.round(Engine.restFor(ex, App.profile().settings, App.profile()) / 60 * 10) / 10} min`;
    return `${UI.frames(ex)}
      <div style="margin:10px 0 6px">${UI.muscleTags(ex)}</div>
      <div class="small muted">${ex.equipment} · ${ex.category}${ex.unilateral ? ' · each side' : ''}${rr ? ' · ' + rr : ''}</div>
      ${best ? `<div class="pill good" style="margin-top:8px">Best: ${Engine.loadType(ex) === 'bodyweight' && !best.w ? 'BW' : App.fmtW(best.w)} × ${ex.timed ? best.sec + 's' : best.reps} · ${hist.length} sessions</div>` : ''}
      ${ex.custom ? `<div class="banner ${ex.needsSetup ? 'warn' : 'info'} small" style="margin-top:10px"><div>${ex.needsSetup ? '<b>Needs setup.</b> Quick-added; finish the details when you have a minute.' : 'Your custom exercise.'}${ex.setupNote ? `<div>${h(ex.setupNote)}</div>` : ''}${inSheet ? '' : `<button class="btn xs ghost" style="margin-top:6px" data-action="cx-edit" data-ex="${h(ex.id)}">${ex.needsSetup ? 'Finish setup' : 'Edit'}</button>`}</div></div>` : ''}
      ${ex.setup ? `<h3 style="margin:14px 0 4px">Setup</h3><p class="small">${h(ex.setup)}</p>` : ''}
      ${(ex.cues || []).length ? `<h3 style="margin:10px 0 4px">Do this</h3><ul class="cues small">${ex.cues.map((c) => `<li>${h(c)}</li>`).join('')}</ul>` : ''}
      ${(ex.mistakes || []).length ? `<h3 style="margin:10px 0 4px">Common mistakes</h3><ul class="mistakes small">${ex.mistakes.map((c) => `<li>${h(c)}</li>`).join('')}</ul>` : ''}
      ${ex.tips ? `<div class="banner info small"><div>${h(ex.tips)}</div></div>` : ''}
      ${!ex.setup && !(ex.cues || []).length && !(ex.mistakes || []).length && !ex.tips ? '<p class="small muted" style="margin-top:12px">No form notes yet.</p>' : ''}
      ${ex.custom ? '' : `<div class="cite">Sources: ${(ex.sources || []).map((u) => `<a href="${h(u)}" target="_blank" rel="noopener">${h(u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</a>`).join(' · ')} · photos: free-exercise-db</div>`}
      <div class="card soft" style="margin-top:12px"><div class="field"><label>Your note for this exercise</label><textarea class="input" id="ex-note" placeholder="e.g. seat height 4, rope handle">${h(pref.note || '')}</textarea></div>
        ${ex.equipment === 'cardio' ? '' : `<div class="grid2"><div class="field" style="margin:0"><label>Load step (${App.units()})</label><input class="input num" id="ex-inc" inputmode="decimal" value="${pref.incrementKg ? +Engine.toUser(pref.incrementKg, App.units()).toFixed(2) : pref.increment || ''}" placeholder="${Engine.incrementUser(ex, App.profile())}"></div><div class="field" style="margin:0"><label>Rep range</label><input class="input num" id="ex-rr" placeholder="${Engine.repRangeFor(ex, App.profile()).join('–')}" value="${pref.repRange ? pref.repRange.join('-') : ''}"></div></div>`}
        <button class="btn sm full" style="margin-top:10px" data-action="ex-save-pref" data-ex="${ex.id}">Save</button></div>
      ${Store.activeSession() && !inSheet ? `<button class="btn ghost full" style="margin-top:8px" data-action="ex-add-active" data-ex="${ex.id}">Add to current workout</button>` : ''}`;
  };
  L.detail = (id) => { const ex = Engine.ex(id); if (!ex) return '<div class="empty">Not found</div>'; return `<div class="topbar"><div class="row"><button class="iconbtn" data-action="lib-back" aria-label="Back">${UI.icon('back')}</button><h1 style="font-size:1.5rem">${h(ex.name)}</h1></div></div>${L.detailHtml(ex)}`; };
  L.mountDetail = () => {};
  App.exerciseSheet = (id) => {
    const ex = Engine.ex(id); if (!ex) return;
    // closeSheet empties the body; stop the frame flip so it does not keep running on detached nodes
    let frames = [];
    UI.sheet(`<h2>${h(ex.name)}</h2>${L.detailHtml(ex, true)}<button class="btn primary full" style="margin-top:12px" data-action="sheet-close">Close</button>`, () => frames.forEach((f) => clearInterval(f._iv)));
    frames = UI.qa('[data-frames]', UI.el('sheet'));
    UI.animateFrames(UI.el('sheet'));
  };
  App.actions['ex-save-pref'] = (b) => {
    const patch = { note: (UI.el('ex-note') || {}).value || '' };
    const inc = UI.el('ex-inc'); if (inc) { patch.incrementKg = +inc.value > 0 ? Engine.fromUser(+inc.value, App.units()) : null; patch.increment = null; }
    const rr = UI.el('ex-rr'); if (rr) { const m = rr.value.match(/(\d+)\D+(\d+)/); patch.repRange = m ? [+m[1], +m[2]] : null; }
    Object.keys(patch).forEach((k) => { if (patch[k] === null) patch[k] = firebase.firestore.FieldValue.delete(); });
    Store.setExPref(b.dataset.ex, patch); UI.toast('Saved');
  };
  App.actions['ex-add-active'] = (b) => { const s = Store.activeSession(); if (!s) return; App.screens.workout.load(s); const W = App.screens.workout; const ex = Engine.ex(b.dataset.ex); W.session.exercises.push(App.buildSessionExercise(ex, { readiness: s.readiness, deload: s.deload, excludeSessionId: s.id })); W.saveNow(); App.go('workout'); };

  // ---------- custom exercises: quick add at the gym, finish setting up later ----------
  const LOADS = [['bodyweight', 'Bodyweight'], ['dumbbell', 'Dumbbells'], ['barbell', 'Barbell'], ['machine', 'Machine'], ['cable', 'Cable'], ['other', 'Other']];
  const QUICK_MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'abs'];
  const CATS = [['isolation', 'Isolation'], ['compound', 'Compound'], ['core', 'Core']];
  const MOVES = ['isolation', 'squat', 'hinge', 'lunge', 'horizontal-push', 'vertical-push', 'horizontal-pull', 'vertical-pull', 'core', 'carry'];
  const customs = () => ((Store.profile && Store.profile.custom) || []);
  const flagged = () => customs().filter((e) => e.needsSetup);
  // "Other" (bands, sleds, kettlebells…) is treated as gym equipment with an optional added load, so a set can be logged without a weight
  const loadFields = (load) => (load === 'other' ? { equipment: 'machine', loadType: 'bodyweight', equipmentNote: 'other' } : { equipment: load, loadType: load, equipmentNote: null });
  const loadOf = (ex) => (ex.equipmentNote === 'other' ? 'other' : ex.equipment);
  const defaultRange = (timed) => (timed ? [30, 60] : [8, 12]);
  const parseRange = (v) => { const m = String(v || '').match(/(\d+)\D+(\d+)/); return m ? [Math.min(+m[1], +m[2]), Math.max(+m[1], +m[2])] : null; };
  const saveCustoms = (list) => {
    const clean = JSON.parse(JSON.stringify(list)); // drops undefined fields, which Firestore rejects
    Store.profile = Object.assign({}, Store.profile, { custom: clean }); // optimistic, so Engine.ex finds it before the snapshot lands
    Store.saveProfile({ custom: clean });
  };
  const segHtml = (name, opts, cur) => `<div class="seg wrap" data-pick="${name}">${opts.map(([k, l]) => `<button type="button" class="${cur === k ? 'on' : ''}" data-action="cx-seg" data-v="${k}">${l}</button>`).join('')}</div>`;
  const chipsHtml = (name, list, on) => `<div class="chips" data-chips="${name}">${list.map((m) => `<button type="button" class="chip ${(on || []).includes(m) ? 'on' : ''}" data-action="cx-chip" data-v="${m}">${m}</button>`).join('')}</div>`;
  const picked = (root, name) => { const b = UI.q(`[data-pick="${name}"] button.on`, root); return b ? b.dataset.v : null; };
  const chipped = (root, name) => UI.qa(`[data-chips="${name}"] .chip.on`, root).map((b) => b.dataset.v);
  App.actions['cx-seg'] = (b) => { UI.qa('button', b.parentNode).forEach((x) => x.classList.toggle('on', x === b)); const r = b.closest('[data-cx]'); const rr = r && UI.q('[data-range]', r); if (rr && b.parentNode.dataset.pick === 'track') { const t = b.dataset.v === 'time'; rr.textContent = t ? 'Seconds per set' : 'Rep range'; const inp = UI.q('[data-k="range"]', r); if (inp && inp.value === defaultRange(!t).join('-')) inp.value = defaultRange(t).join('-'); } };
  App.actions['cx-chip'] = (b) => b.classList.toggle('on');

  App.actions['custom-ex-new'] = () => {
    const active = Store.activeSession(); const q = ((UI.el('add-q') || {}).value || '').trim();
    UI.sheet(`<div data-cx><h2>Quick add exercise</h2><p class="small muted" style="margin-top:0">Just the name is enough. Finish setting it up later under More.</p>
      <div class="field"><label>Name</label><input class="input" id="cx-name" value="${h(q)}" placeholder="e.g. landmine press" autocomplete="off"></div>
      <div class="field"><label>Track</label>${segHtml('track', [['reps', 'Reps'], ['time', 'Time (seconds)']], 'reps')}</div>
      <div class="field"><label>Load</label>${segHtml('load', LOADS, 'bodyweight')}</div>
      <div class="field"><label>Main muscles (optional)</label>${chipsHtml('primary', QUICK_MUSCLES, [])}</div>
      <div class="field"><label>What is it? (optional)</label><input class="input" id="cx-note" placeholder="e.g. bar in a corner, press up one arm at a time"></div>
      <button class="btn primary full" data-action="custom-ex-save">${active ? 'Save & log it now' : 'Save'}</button></div>`);
    const n = UI.el('cx-name'); if (n) n.focus();
  };
  App.actions['custom-ex-save'] = () => {
    const root = UI.q('#sheet [data-cx]'); const name = UI.el('cx-name').value.trim(); if (!name) { UI.toast('Name it first'); return; }
    const timed = picked(root, 'track') === 'time'; const load = picked(root, 'load') || 'bodyweight';
    const ex = Object.assign({ id: 'custom-' + Store.newId().slice(0, 8), name, category: 'isolation', movement: 'isolation', primary: chipped(root, 'primary'), secondary: [], setup: '', cues: [], mistakes: [], tips: '', repRange: defaultRange(timed), timed, unilateral: false, sources: [], img: null, custom: true, needsSetup: true, createdAt: new Date().toISOString(), setupNote: UI.el('cx-note').value.trim() }, loadFields(load));
    saveCustoms(customs().concat([ex])); UI.closeSheet();
    const s = Store.activeSession();
    if (s) {
      const W = App.screens.workout; if (!W.session || W.session.id !== s.id) W.load(s);
      W.session.exercises.push(App.buildSessionExercise(ex, { readiness: W.session.readiness, deload: W.session.deload, excludeSessionId: W.session.id, date: W.recDate ? W.recDate() : undefined }));
      W.open = new Set([W.session.exercises.length - 1]); W.saveNow(); App.go('workout'); UI.toast('Added. Log your sets');
    } else { L.q = ''; L.equip = ''; L.muscle = ''; App.go('library', { exId: ex.id }); UI.toast('Saved. Finish it later under More'); }
  };

  // every logged performance of an exercise, newest first, including sessions entered from memory
  const logsFor = (id) => {
    const out = [];
    for (const s of Store.sessions) for (const x of s.exercises || []) {
      if (x.exId !== id) continue;
      const sets = (x.sets || []).filter((t) => t.done && t.type !== 'warm');
      if (sets.length || x.note) out.push({ date: s.date, active: s.status === 'active', approx: !!s.approx, sets, note: x.note || '' });
    }
    return out.sort((a, b) => (a.date < b.date ? 1 : -1));
  };
  const setText = (ex, t) => { const w = t.w ? App.fmtW(t.w) : loadOf(ex) === 'other' ? 'no load' : Engine.loadType(ex) === 'bodyweight' ? 'BW' : '?'; return `${w} × ${ex.timed ? (t.sec || '?') + 's' : (t.reps || '?')}${t.rir != null ? `, ${t.rir} left` : ''}`; };
  const logLines = (ex) => logsFor(ex.id).map((l) => `${l.date}${l.active ? ' (in progress)' : ''}${l.approx ? ' (from memory)' : ''}: ${l.sets.map((t) => setText(ex, t)).join(', ') || 'no sets'}${l.note ? ` — note: ${l.note}` : ''}`);

  const setupCard = (ex) => {
    const logs = logLines(ex); const load = loadOf(ex); const rr = ex.repRange || defaultRange(!!ex.timed);
    return `<div class="card" data-cx data-su="${h(ex.id)}">
      <div class="card-title"><h3>${h(ex.name)}</h3>${ex.needsSetup ? '<span class="pill pr">needs setup</span>' : ''}</div>
      <div class="small muted">${logs.length ? logs.slice(0, 5).map((l) => `<div>${h(l)}</div>`).join('') + (logs.length > 5 ? `<div>+${logs.length - 5} more</div>` : '') : 'Nothing logged yet.'}</div>
      <div class="field" style="margin-top:10px"><label>Name</label><input class="input" data-k="name" value="${h(ex.name)}"></div>
      <div class="field"><label>Track</label>${segHtml('track', [['reps', 'Reps'], ['time', 'Time (seconds)']], ex.timed ? 'time' : 'reps')}</div>
      <div class="field"><label>Load</label>${segHtml('load', LOADS, load)}</div>
      <div class="field"><label>Main muscles</label>${chipsHtml('primary', MUSCLES, ex.primary)}</div>
      <div class="field"><label>Also works</label>${chipsHtml('secondary', MUSCLES, ex.secondary)}</div>
      <div class="field"><label>Type</label>${segHtml('category', CATS, ex.category || 'isolation')}<div class="help">Compound lifts get longer rest and, with warm-ups on, ramp-up sets.</div></div>
      <div class="grid2"><div class="field"><label>Movement</label><select class="input" data-k="movement">${MOVES.map((m) => `<option ${ex.movement === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
        <div class="field"><label data-range>${ex.timed ? 'Seconds per set' : 'Rep range'}</label><input class="input num" data-k="range" value="${rr.join('-')}"></div></div>
      <div class="field"><label>What is it / note</label><textarea class="input" data-k="note" placeholder="How it is done, the machine, grip…">${h(ex.setupNote || '')}</textarea></div>
      <div class="grid2"><button class="btn ghost" data-action="cx-del" data-ex="${h(ex.id)}">${UI.icon('trash')} Delete</button><button class="btn primary" data-action="cx-setup-save" data-ex="${h(ex.id)}" data-done="1">${ex.needsSetup ? 'Mark as set up' : 'Save'}</button></div>
      ${ex.needsSetup ? `<button class="btn xs ghost full" style="margin-top:6px" data-action="cx-setup-save" data-ex="${h(ex.id)}">Save, keep flagged</button>` : ''}
    </div>`;
  };
  const setupView = () => {
    const extra = App.params.ex ? customs().filter((e) => e.id === App.params.ex && !e.needsSetup) : [];
    const list = extra.concat(flagged());
    if (!list.length) return '<div class="empty">Nothing waiting. Exercises you quick-add at the gym show up here.</div>';
    return `<p class="small muted">Added in a hurry at the gym. Fill in what you know; the app uses the tracking, load, muscles, type and range for targets and weekly volume.</p>
      ${flagged().length ? '<button class="btn full" style="margin-bottom:12px" data-action="cx-copy">Copy setup request</button><div class="help" style="margin:-6px 0 12px">Plain text of every flagged exercise and its logged sets, to paste to your assistant for proper cues.</div>' : ''}
      ${list.map(setupCard).join('')}`;
  };
  (App.moreViews = App.moreViews || []).push({
    id: 'setup', title: 'Exercises to set up',
    get desc() { const n = flagged().length; return n ? `${n} quick-added exercise${n === 1 ? '' : 's'} waiting for details` : 'Quick-added exercises waiting for details'; },
    render: setupView,
  });
  App.actions['cx-setup-save'] = (b) => {
    const id = b.dataset.ex; const root = UI.q(`[data-su="${CSS.escape(id)}"]`); if (!root) return;
    const val = (k) => (UI.q(`[data-k="${k}"]`, root) || {}).value || '';
    const name = val('name').trim(); if (!name) { UI.toast('Name it first'); return; }
    const timed = picked(root, 'track') === 'time';
    const list = customs().map((e) => {
      if (e.id !== id) return e;
      const out = Object.assign({}, e, { name, timed, primary: chipped(root, 'primary'), secondary: chipped(root, 'secondary').filter((m) => !chipped(root, 'primary').includes(m)), category: picked(root, 'category') || 'isolation', movement: val('movement') || 'isolation', repRange: parseRange(val('range')) || defaultRange(timed), setupNote: val('note').trim() }, loadFields(picked(root, 'load') || loadOf(e)));
      if (b.dataset.done) { out.needsSetup = false; out.setupAt = new Date().toISOString(); }
      return out;
    });
    saveCustoms(list); UI.toast(b.dataset.done ? 'Set up' : 'Saved'); App.render();
  };
  App.actions['cx-del'] = async (b) => {
    const id = b.dataset.ex; const ex = customs().find((e) => e.id === id); if (!ex) return;
    const n = logsFor(id).length;
    if (!(await UI.confirm(`Delete ${ex.name}?`, n ? `It is in ${n} logged session${n === 1 ? '' : 's'}. Those sets stay in your history but lose their exercise details.` : 'It has not been logged yet.', 'Delete', true))) return;
    saveCustoms(customs().filter((e) => e.id !== id)); App.render();
  };
  App.setupRequestText = () => {
    const units = App.units();
    const blocks = flagged().map((ex) => {
      const logs = logLines(ex);
      return [`## ${ex.name}`, `id: ${ex.id}`, `tracking: ${ex.timed ? 'time (seconds)' : 'reps'}`, `load: ${loadOf(ex)}`, `main muscles: ${(ex.primary || []).join(', ') || '?'}`, `also works: ${(ex.secondary || []).join(', ') || '?'}`, `type: ${ex.category || '?'} · movement: ${ex.movement || '?'}`, `range: ${(ex.repRange || []).join('-')} ${ex.timed ? 's' : 'reps'}`, `what it is: ${ex.setupNote || '?'}`, `added: ${(ex.createdAt || '').slice(0, 10) || '?'}`, `logged (${units}):`, ...(logs.length ? logs.map((l) => `- ${l}`) : ['- nothing yet'])].join('\n');
    });
    return `Please help me set up these custom exercises in my gym app: confirm the muscles, type and range, and write setup steps, 3–5 form cues, common mistakes and reputable sources for each.\n\n${blocks.join('\n\n')}\n`;
  };
  App.actions['cx-copy'] = async () => {
    const text = App.setupRequestText();
    try { await navigator.clipboard.writeText(text); UI.toast('Copied. Paste it to your assistant'); }
    catch (e) { UI.sheet(`<h2>Setup request</h2><p class="small muted">Copy this text.</p><textarea class="input" id="cx-req" rows="12" readonly>${h(text)}</textarea><button class="btn ghost full" style="margin-top:10px" data-action="sheet-close">Close</button>`); const t = UI.el('cx-req'); t.focus(); t.select(); }
  };
  App.actions['cx-edit'] = (b) => App.go('more', { view: 'setup', ex: b.dataset.ex });
})();
