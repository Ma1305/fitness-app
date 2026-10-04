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
      <div class="chips" style="margin-bottom:12px">${guides}</div>
      <div class="search"><input class="input" id="lib-q" placeholder="Search" value="${h(L.q)}"><select class="input" id="lib-muscle" style="max-width:40%"><option value="">Any muscle</option>${MUSCLES.map((m) => `<option ${L.muscle === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <div class="chips scroll" style="margin-bottom:12px">${EQ.map(([k, l]) => `<button class="chip ${L.equip === k ? 'on' : ''}" data-action="lib-eq" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="card flush list">${items.map((e) => `<button class="list-item" data-action="lib-open" data-ex="${e.id}"><img class="thumb" src="${UI.exImg(e, 0)}" alt="" loading="lazy"><div class="grow"><div class="title">${h(e.name)}</div><div class="sub">${e.equipment} · ${(e.primary || []).join(', ')}</div></div></button>`).join('') || '<div class="empty">No matches</div>'}</div>
      <div class="small muted" style="margin-top:10px"><button class="btn xs ghost" data-action="custom-ex-new">Create a custom exercise</button></div>`;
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
    const rr = ex.equipment === 'cardio' ? '' : `${Engine.repRangeFor(ex, App.profile()).join('–')} ${ex.timed ? 's' : 'reps'} · RIR ${Engine.rirFor(ex, App.profile())} · rest ${Math.round(Engine.restFor(ex, App.profile().settings, App.profile()) / 60 * 10) / 10} min`;
    return `${UI.frames(ex)}
      <div style="margin:10px 0 6px">${UI.muscleTags(ex)}</div>
      <div class="small muted">${ex.equipment} · ${ex.category}${ex.unilateral ? ' · each side' : ''}${rr ? ' · ' + rr : ''}</div>
      ${best ? `<div class="pill good" style="margin-top:8px">Best: ${Engine.loadType(ex) === 'bodyweight' && !best.w ? 'BW' : App.fmtW(best.w)} × ${ex.timed ? best.sec + 's' : best.reps} · ${hist.length} sessions</div>` : ''}
      <h3 style="margin:14px 0 4px">Setup</h3><p class="small">${h(ex.setup)}</p>
      <h3 style="margin:10px 0 4px">Do this</h3><ul class="cues small">${(ex.cues || []).map((c) => `<li>${h(c)}</li>`).join('')}</ul>
      <h3 style="margin:10px 0 4px">Common mistakes</h3><ul class="mistakes small">${(ex.mistakes || []).map((c) => `<li>${h(c)}</li>`).join('')}</ul>
      ${ex.tips ? `<div class="banner info small"><div>${h(ex.tips)}</div></div>` : ''}
      ${ex.custom ? '' : `<div class="cite">Sources: ${(ex.sources || []).map((u) => `<a href="${h(u)}" target="_blank" rel="noopener">${h(u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</a>`).join(' · ')} · photos: free-exercise-db</div>`}
      <div class="card soft" style="margin-top:12px"><div class="field"><label>Your note for this exercise</label><textarea class="input" id="ex-note" placeholder="e.g. seat height 4, rope handle">${h(pref.note || '')}</textarea></div>
        ${ex.equipment === 'cardio' ? '' : `<div class="grid2"><div class="field" style="margin:0"><label>Load step (${App.units()})</label><input class="input num" id="ex-inc" inputmode="decimal" value="${pref.increment || ''}" placeholder="${Engine.incrementUser(ex, App.profile())}"></div><div class="field" style="margin:0"><label>Rep range</label><input class="input num" id="ex-rr" placeholder="${Engine.repRangeFor(ex, App.profile()).join('–')}" value="${pref.repRange ? pref.repRange.join('-') : ''}"></div></div>`}
        <button class="btn sm full" style="margin-top:10px" data-action="ex-save-pref" data-ex="${ex.id}">Save</button></div>
      ${Store.activeSession() && !inSheet ? `<button class="btn ghost full" style="margin-top:8px" data-action="ex-add-active" data-ex="${ex.id}">Add to current workout</button>` : ''}`;
  };
  L.detail = (id) => { const ex = Engine.ex(id); if (!ex) return '<div class="empty">Not found</div>'; return `<div class="topbar"><div class="row"><button class="iconbtn" data-action="lib-back" aria-label="Back">${UI.icon('back')}</button><h1 style="font-size:1.5rem">${h(ex.name)}</h1></div></div>${L.detailHtml(ex)}`; };
  L.mountDetail = () => {};
  App.exerciseSheet = (id) => { const ex = Engine.ex(id); if (!ex) return; UI.sheet(`<h2>${h(ex.name)}</h2>${L.detailHtml(ex, true)}`); UI.animateFrames(UI.el('sheet')); };
  App.actions['ex-save-pref'] = (b) => {
    const patch = { note: (UI.el('ex-note') || {}).value || '' };
    const inc = UI.el('ex-inc'); if (inc) patch.increment = inc.value ? +inc.value : null;
    const rr = UI.el('ex-rr'); if (rr) { const m = rr.value.match(/(\d+)\D+(\d+)/); patch.repRange = m ? [+m[1], +m[2]] : null; }
    Object.keys(patch).forEach((k) => { if (patch[k] === null) patch[k] = firebase.firestore.FieldValue.delete(); });
    Store.setExPref(b.dataset.ex, patch); UI.toast('Saved');
  };
  App.actions['ex-add-active'] = (b) => { const s = Store.activeSession(); if (!s) return; App.screens.workout.load(s); const W = App.screens.workout; const ex = Engine.ex(b.dataset.ex); W.session.exercises.push(App.buildSessionExercise(ex, { readiness: s.readiness, deload: s.deload, excludeSessionId: s.id })); W.saveNow(); App.go('workout'); };

  // custom exercises
  App.actions['custom-ex-new'] = () => {
    UI.sheet(`<h2>Custom exercise</h2><div class="field"><label>Name</label><input class="input" id="cx-name"></div>
      <div class="grid2"><div class="field"><label>Equipment</label><select class="input" id="cx-eq">${['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight'].map((e) => `<option>${e}</option>`).join('')}</select></div><div class="field"><label>Type</label><select class="input" id="cx-cat"><option value="compound">compound</option><option value="isolation">isolation</option><option value="core">core</option></select></div></div>
      <div class="field"><label>Main muscles (comma separated)</label><input class="input" id="cx-m" placeholder="chest, triceps"></div>
      <div class="field"><label>Rep range</label><input class="input" id="cx-rr" placeholder="8-12"></div>
      <button class="btn primary full" data-action="custom-ex-save">Create</button>`);
  };
  App.actions['custom-ex-save'] = () => {
    const name = UI.el('cx-name').value.trim(); if (!name) { UI.toast('Name it first'); return; }
    const m = UI.el('cx-rr').value.match(/(\d+)\D+(\d+)/);
    const ex = { id: 'custom-' + Store.newId().slice(0, 8), name, equipment: UI.el('cx-eq').value, category: UI.el('cx-cat').value, movement: 'isolation', primary: UI.el('cx-m').value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean), secondary: [], setup: '', cues: [], mistakes: [], tips: '', repRange: m ? [+m[1], +m[2]] : [8, 12], unilateral: false, sources: [], img: null, custom: true, loadType: UI.el('cx-eq').value };
    Store.saveProfile({ custom: firebase.firestore.FieldValue.arrayUnion(ex) }); UI.closeSheet(); UI.toast('Custom exercise added');
  };
})();
