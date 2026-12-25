/* The owner's own exercises: quick add at the gym, the page with all details, deleting, and the list behind the menu. */
(function () {
  const h = UI.h, L = App.screens.library;
  const LOADS = [['dumbbell', 'Dumbbells'], ['barbell', 'Barbell'], ['machine', 'Machine'], ['cable', 'Cable'], ['bodyweight', 'Body weight'], ['other', 'Other']];
  const MUSCLES = ['chest', 'back', 'lats', 'upper-back', 'lower-back', 'shoulders', 'front-delts', 'side-delts', 'rear-delts', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'quads', 'hamstrings', 'glutes', 'hip-adductors', 'hip-abductors', 'calves'];
  const MOVES = [['squat', 'Squat'], ['hinge', 'Hip hinge, like a deadlift'], ['lunge', 'Lunge or step'], ['horizontal-push', 'Push away from the chest'], ['vertical-push', 'Push overhead'], ['horizontal-pull', 'Row'], ['vertical-pull', 'Pull down or up'], ['carry', 'Carry']];
  const KINDS = [['compound', 'Several joints'], ['isolation', 'One joint'], ['core', 'Core']];
  // "Other" (bands, sleds, sandbags) is stored as gym equipment with an optional weight, so a set can be logged without one
  const loadFields = (load) => (load === 'other' ? { equipment: 'machine', loadType: 'bodyweight', equipmentNote: 'other' } : { equipment: load, loadType: load, equipmentNote: null });
  const loadOf = (ex) => (ex.equipmentNote === 'other' ? 'other' : ex.equipment); const usual = (timed) => (timed ? [30, 60] : [8, 12]);
  const own = () => (Store.profile && Store.profile.custom) || [], find = (id) => own().find((e) => e.id === id) || null;
  const bare = (ex) => !(ex.primary || []).length; // without muscles its sets do not count; needsSetup in the data says the same
  const saveAll = (list, more) => {
    const clean = JSON.parse(JSON.stringify(list)); // drops undefined fields, which Firestore rejects
    Store.profile = Object.assign({}, Store.profile, { custom: clean }, more); listed(); // at once, so Engine.ex knows it before the snapshot lands
    Store.saveProfile(Object.assign({ custom: clean }, more));
  };
  const chip = (act, v, label, on) => `<button type="button" class="chip ${on ? 'on' : ''}" data-action="${act}" data-v="${v}" aria-pressed="${!!on}">${label}</button>`;
  const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };

  // ---------- choosing muscles on the figure ----------
  const SLUG = (group) => (group === 'core' ? 'abs' : group); // a tap gives a muscle group, an exercise stores muscles
  const groupOf = (m) => Engine.groupsOf({ primary: [m] })[0] || m;
  const tapped = (e) => { const g = Fig.muscleAt(e); return !g ? null : g === 'core' && e.target.dataset.view === 'back' ? 'lower-back' : SLUG(g); };
  // a tap switches the whole group: with any muscle of it chosen it goes off, otherwise the general name goes in
  const flip = (list, m) => { const same = (x) => (m === 'lower-back' || x === 'lower-back' ? x === m : groupOf(x) === groupOf(m)); return list.some(same) ? list.filter((x) => !same(x)) : list.concat(m); };
  const levels = (main, also) => { const o = {}; (also || []).forEach((m) => { o[m] = 1; }); (main || []).forEach((m) => { o[m] = 3; }); return o; };

  // ---------- quick add ----------
  let N = null; // the form that is open: { primary, load, timed, hint: what the name says, set: what he chose himself, o, onSaved, saved }
  // Muscles a name gives away, and the movement when several joints work. The first line that fits wins, so the special cases come first; an empty one means: ask him.
  const HINTS = [
    [/ (neck|tibialis|shins?|jefferson|stretch|stretches|mobility) /, []],
    [/ (wrists?|grips?|hangs?|farmers?|carry|carries|roller) /, ['forearms']],
    [/ (calf|calves|heels?) /, ['calves']],
    [/ (abductions?|abductors?|clamshells?|monster walks?) /, ['hip-abductors']],
    [/ (adductions?|adductors?|copenhagen) /, ['hip-adductors']],
    [/ (wall sits?|sled|prowler|sissy|leg extensions?|reverse nordics?|quads?) /, ['quads']],
    [/ (leg curls?|hamstrings?|nordics?) /, ['hamstrings']],
    [/ (thrusts?|glutes?|bridges?|hip extensions?|donkey kicks?|leg kick ?backs?) /, ['glutes']],
    [/ (dead ?lifts?|rdls?|good ?mornings?|swings?|cleans?|snatch|snatches|pull throughs?) /, ['hamstrings', 'glutes'], 'hinge'],
    [/ (lunges?|step ?ups?|split squats?|pistols?) /, ['quads', 'glutes'], 'lunge'],
    [/ (squats?|leg press|leg presses|box jumps?) /, ['quads', 'glutes'], 'squat'],
    [/ (crunch|crunches|sit ?ups?|v ?ups?|planks?|twists?|leg raises?|knee raises?|roll ?outs?|hollow|dead ?bugs?|side bends?|wood ?chops?|l sits?|pallof|bird ?dogs?|mountain climbers?|abs?|core|obliques?) /, ['abs']],
    [/ (back extensions?|hyperextensions?|superman|supermans) /, ['lower-back']],
    [/ (push ?downs?|press ?downs?|skull ?crushers?|triceps?|kick ?backs?|overhead( \w+)? extensions?) /, ['triceps']],
    [/ (face pulls?|rear delts?|rear|reverse fly|reverse flys|reverse flies|pull aparts?) /, ['rear-delts']],
    [/ (upright rows?|laterals?|lateral raises?|side raises?|front raises?) /, ['shoulders']],
    [/ shrugs? /, ['upper-back']],
    [/ (pull ?ups?|chin ?ups?|muscle ?ups?|pull ?downs?|pull ?overs?) /, ['back'], 'vertical-pull'],
    [/ rows? /, ['back'], 'horizontal-pull'],
    [/ (lats?|back) /, ['back']],
    [/ (overhead|shoulder press|military|push press|arnold|handstand|landmine press|z press) /, ['shoulders', 'triceps'], 'vertical-push'],
    [/ (shoulders?|delts?) /, ['shoulders']],
    [/ (fly|flys|flies|flyes?|pecs?|cross ?overs?) /, ['chest']],
    [/ (bench|chest|incline press|decline press|floor press|push ?ups?|dips?) /, ['chest', 'triceps'], 'horizontal-push'],
    [/ (curls?|biceps?) /, ['biceps']],
    [/ extensions? /, ['triceps']],
  ];
  // so typing the name is often enough. Everything guessed is shown and can be changed.
  const guess = (name) => {
    const t = ` ${name.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `, has = (re) => re.test(t);
    const load = has(/ (dbs?|dumb+ells?|kbs?|kettlebells?) /) ? 'dumbbell' : has(/ (cables?|rope|pulley) /) ? 'cable' : has(/ (machine|smith|lever|hammer strength) /) ? 'machine' : has(/ (barbells?|bb|ez|landmine|trap bar) /) ? 'barbell' : has(/ (bands?|banded|trx|rings?|sled|sandbag|ball) /) ? 'other' : has(/ (body ?weight|push ?ups?|pull ?ups?|chin ?ups?|sit ?ups?|planks?|dips?|burpees?|hang|handstand|wall sit|l sit) /) ? 'bodyweight' : null;
    const hint = HINTS.find(([re]) => re.test(t)) || [null, []]; return { load, timed: has(/ (holds?|planks?|hangs?|carry|carries|wall sits?|l sits?) /), hint, primary: hint[1].slice() };
  };
  const pair = (lv, tall) => `<div class="cx-body" style="--h:${tall}px">${['front', 'back'].map((view) => Fig.body(lv, { view, h: tall })).join('')}</div>`;
  const spoken = () => (N.primary.length ? `${h(UI.muscles(N.primary))}${N.set.muscles ? '' : '. Guessed from the name, tap to change.'}` : 'Tap the muscles it trains, so its sets count toward your week.');
  const twin = (name) => { const t = name.trim(); if (t.length < 3) return null; const e = App.exSearch(App.allExercises(), t)[0]; return e && App.exScore(e, t) >= 2.6 ? e : null; };
  const twinHtml = (name) => { const e = twin(name); return e ? `<button class="cx-twin" data-action="cx-twin" data-ex="${h(e.id)}">${Fig.thumb(e, 's44')}<span class="sp"><span class="cap">Already in the app</span><b class="clip">${h(e.name)}</b></span><span class="cap t-accent">Use it</span></button>` : ''; };
  // The search field switches capitals off, so a name typed there gets them here, like the names around it: "ez bar press on bench" -> "EZ Bar Press on Bench"
  const titled = (t) => (t !== t.toLowerCase() ? t : t.replace(/[\p{L}\p{N}'’]+/gu, (w, at) => (/^(ez|rdl|db|bb|kb|trx|ohp)$/.test(w) ? w.toUpperCase() : at && /^(a|and|at|for|in|of|on|or|the|to|with)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))));
  // o: { label for the button, onOpen just before it takes the place of the sheet it came from, onCancel when it is closed without saving, back: a form closed by mistake }
  App.newExerciseSheet = (name, onSaved, o) => {
    const b = (o || {}).back, start = b ? name : titled((name || '').trim()), g = guess(start); if (o && o.onOpen) o.onOpen(); N = Object.assign({ primary: g.primary, load: g.load || 'other', timed: g.timed, hint: g.hint, set: {}, note: '' }, b, { onSaved, o: o || {}, saved: false }); const me = N;
    UI.sheet(`<div class="top lb-head cx-head"><h2 class="sp">New exercise</h2><button class="ib" data-action="sheet-close" aria-label="Close">${UI.icon('x')}</button></div>
      <div class="sheet-scroll cx-new"><div class="field"><label for="cx-name">Name</label><input class="input" id="cx-name" maxlength="60" value="${h(start)}" placeholder="Landmine twist" enterkeyhint="done" autocomplete="off" autocapitalize="words"><div class="t-bad cx-err" id="cx-err" role="alert"></div><div id="cx-twin">${twinHtml(start)}</div></div>
        <div class="field"><span class="label">What does it train?</span><div class="cx-stage" id="cx-body">${pair(levels(N.primary), 236)}</div><div class="help" id="cx-say">${spoken()}</div></div>
        <div class="field"><span class="label">Weight</span><div class="chips" id="cx-load">${LOADS.map(([k, t]) => chip('cx-load', k, t, k === N.load)).join('')}</div></div>
        <div class="field"><span class="label">Count</span>${L.glide('cx-track', ['Reps', 'Seconds'], N.timed ? 1 : 0)}</div>
        <div class="field"><label for="cx-note">What is it? You can skip this</label><input class="input" id="cx-note" maxlength="200" value="${h(N.note)}" placeholder="Bar in a corner, turn side to side" enterkeyhint="done" autocomplete="off"></div></div>
      <div class="foot"><button class="btn" data-action="cx-save">${h(N.o.label || 'Save')}</button></div>`, () => {
        if (N === me) N = null; if (me.saved) return; const typed = UI.el('cx-name').value.trim(), from = me.o.onCancel; me.note = UI.el('cx-note').value; if (from) from();
        // with a sheet to go back to, closing an untouched form is an answer, not a mistake
        if (from ? b || typed !== start || me.note.trim() || Object.keys(me.set).length : typed) UI.toast('Not saved', '', { label: 'Go back', run: () => App.newExerciseSheet(typed, onSaved, Object.assign({}, me.o, { back: me })) });
      }, { tall: true, cls: 'lb-sheet', label: 'New exercise' });
    const el = UI.el('cx-name'); const done = (e) => { if (e.key === 'Enter' && !e.isComposing) e.target.blur(); }; el.addEventListener('keydown', done); UI.el('cx-note').addEventListener('keydown', done);
    el.addEventListener('input', () => { UI.el('cx-err').textContent = ''; UI.el('cx-twin').innerHTML = twinHtml(el.value); Fig.paint(UI.el('cx-twin')); adopt(guess(el.value)); });
    UI.el('cx-body').addEventListener('click', (e) => { const m = tapped(e); if (!m) return; UI.haptic(); N.set.muscles = true; N.primary = flip(N.primary, m); drawBody(); });
    if (!start) el.focus({ preventScroll: true });
  };
  const drawBody = () => { const box = UI.el('cx-body'); box.innerHTML = pair(levels(N.primary), 236); Fig.paint(box); UI.el('cx-say').innerHTML = spoken(); };
  // a guess only fills in what he has not chosen himself
  const adopt = (g) => {
    if (!N.set.muscles && g.primary.join() !== N.primary.join()) { N.primary = g.primary; drawBody(); } N.hint = g.hint;
    if (!N.set.load && (g.load || 'other') !== N.load) { N.load = g.load || 'other'; UI.qa('.chip', UI.el('cx-load')).forEach((c) => press(c, c.dataset.v === N.load)); }
    if (!N.set.timed && g.timed !== N.timed) { N.timed = g.timed; L.glideTo(UI.qa('[data-action="cx-track"]', UI.el('sheet'))[N.timed ? 1 : 0]); }
  };
  App.actions['cx-load'] = (b) => { if (!N) return; UI.haptic(); N.set.load = true; N.load = b.dataset.v; UI.qa('.chip', b.parentNode).forEach((c) => press(c, c === b)); };
  App.actions['cx-track'] = (b) => { if (!N) return; UI.haptic(); N.set.timed = true; N.timed = L.glideTo(b) === 1; };
  App.actions['cx-twin'] = (b) => { const n = N, id = b.dataset.ex; if (!n) return; UI.haptic(); n.saved = true; n.onSaved(id); };
  App.actions['cx-save'] = () => {
    const n = N, el = UI.el('cx-name'); if (!n || n.saved) return; const name = el.value.trim().replace(/\s+/g, ' ');
    if (!name) { UI.el('cx-err').textContent = 'Give it a name first.'; L.wrong(el); el.focus({ preventScroll: true }); return; }
    const [, usually, move] = n.hint, moves = move && n.primary.some((m) => groupOf(m) === groupOf(usually[0])), core = n.primary.length > 0 && n.primary.every((m) => groupOf(m) === 'core'); // the movement only holds as long as he left the muscles that go with it
    const ex = Object.assign({ id: `custom-${Store.newId().slice(0, 12)}`, name, category: moves ? 'compound' : core ? 'core' : 'isolation', movement: moves ? move : core ? 'core' : 'isolation', primary: n.primary, secondary: [], setup: '', cues: [], mistakes: [], tips: '', repRange: usual(n.timed), timed: n.timed, unilateral: false, sources: [], img: null, custom: true, needsSetup: !n.primary.length, createdAt: new Date().toISOString(), setupNote: UI.el('cx-note').value.trim() }, loadFields(n.load));
    n.saved = true; UI.haptic(true); saveAll(own().concat([ex])); n.onSaved(ex.id);
  };

  // ---------- all details ----------
  const C = []; const front = () => C[C.length - 1]; // open pages: { id, other, save }
  const now = (st) => Object.assign({}, find(st.id), st.save.patch); // with what is not written yet
  const write = (id, patch) => {
    if (!find(id)) return; if (patch.primary) Object.assign(patch, bare(patch) ? { needsSetup: true } : { needsSetup: false, setupAt: new Date().toISOString() });
    saveAll(own().map((e) => (e.id === id ? Object.assign({}, e, patch) : e)));
    if (patch.repRange) Store.setExPref(id, { repRange: patch.repRange }); // for a big lift the engine takes the range from his goal, but one chosen here is meant
  };
  App.customPage = (id) => {
    if (!find(id)) { UI.toast('That exercise was deleted'); return; }
    const st = { id, other: {}, save: L.saver((patch) => write(id, patch), collect) }; C.push(st);
    UI.page(() => pageHtml(st), { cls: 'cx-page', foot: true, mount: () => mount(st), onClose: () => { C.splice(C.indexOf(st), 1); st.save.flush(true); } });
  };
  App.actions['cx-edit'] = (b) => App.customPage(b.dataset.ex);
  const back = `<button class="ib back" data-action="page-close" aria-label="Back">${UI.icon('back')}</button>`;
  const pageHtml = (st) => {
    if (!find(st.id)) return `<header class="stage"><div class="hd">${back}<h1>Not here</h1></div><div style="height:16px"></div></header><div class="empty"><h2>This exercise was deleted</h2></div>`; const ex = now(st);
    return `<header class="stage cx-top"><div class="hd">${back}<h1 id="cx-title">${h(ex.name)}</h1></div><div id="cx-figs">${pair(levels(ex.primary, ex.secondary), 250)}</div></header><div class="pad cx-form" id="cx-form">${formHtml(st)}</div><div class="foot-bar"><button class="btn" data-action="cx-done">Done</button></div>`;
  };
  const head = (title, k, tag) => `<div class="lb-both">${tag ? `<label for="${tag}">${title}</label>` : `<span class="label">${title}</span>`}${L.saved(k)}</div>`;
  const formHtml = (st) => {
    const ex = now(st), main = ex.primary || [], also = (ex.secondary || []).filter((m) => !main.includes(m)), kind = Math.max(0, KINDS.findIndex(([k]) => k === (ex.category || 'isolation'))); const muscles = (act, on, skip) => `<div class="chips">${MUSCLES.filter((m) => !skip || !skip.includes(m)).map((m) => chip(act, m, UI.muscle(m), on.includes(m))).join('')}</div>`;
    return `<div class="field">${head('Name', 'name', 'cy-name')}<input class="input" id="cy-name" data-f="name" maxlength="60" value="${h(ex.name)}" enterkeyhint="done" autocomplete="off" autocapitalize="words"></div>
      <div class="field">${head('Main muscles', 'primary')}<div class="help cx-lead">These get the full credit for every set. Tap them here or on the figure.</div>${muscles('cy-main', main)}</div>
      <div class="lb-foldbox ${st.other.also ? 'open' : ''}"><button data-action="cy-fold" aria-expanded="${!!st.other.also}"><span class="sp"><b>Also works</b><span class="cap">${also.length ? h(UI.muscles(also)) : 'Muscles that help along. They get half the credit.'}</span></span>${L.saved('secondary')}${UI.icon('chevd')}</button><div class="lb-panel"><div>${muscles('cy-also', also, main)}</div></div></div>
      <div class="field">${head('Weight', 'load')}<div class="chips">${LOADS.map(([k, t]) => chip('cy-load', k, t, k === loadOf(ex))).join('')}</div></div>
      <div class="field">${head('Count', 'timed')}${L.glide('cy-track', ['Reps', 'Seconds'], ex.timed ? 1 : 0)}</div>
      <div class="field">${head(ex.timed ? 'Seconds per set' : 'Reps per set', 'range')}${L.ranges(rangeOf(st), usual(ex.timed), ex.timed, st.other.range, 'cy-range')}</div>
      <div class="field">${head('Kind of movement', 'category')}${L.glide('cy-kind', KINDS.map((k) => k[1]), kind)}<div class="help">${kind === 0 ? 'Like a squat or a row. Longer rest between sets.' : kind === 1 ? 'Like a curl or a leg extension. Shorter rest.' : 'Like a crunch or a plank.'}</div>${kind === 0 ? `<div class="chips cx-moves">${MOVES.map(([k, t]) => chip('cy-move', k, t, k === ex.movement)).join('')}</div>` : ''}</div>
      <div class="field">${head('What is it?', 'note', 'cy-note')}<textarea class="input" id="cy-note" data-f="note" rows="3" maxlength="600" placeholder="How it is done, the machine, the grip">${h(ex.setupNote || '')}</textarea></div>
      <button class="btn bad" data-action="cx-delete" data-ex="${h(ex.id)}">${UI.icon('trash')} Delete this exercise</button>`;
  };
  const mount = (st) => {
    const box = UI.el('cx-form'), figs = UI.el('cx-figs'); if (!box) return; st.save.bind(box); UI.qa('textarea', box).forEach(L.grow); Fig.paint(figs);
    figs.addEventListener('click', (e) => { const m = tapped(e); if (m) setMuscles(st, 'primary', flip(now(st).primary || [], m)); });
    UI.el('cy-name').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) e.target.blur(); });
  };
  // show the change at once; the write that follows redraws the page with the same content
  const redraw = (st) => { const box = UI.el('cx-form'), figs = UI.el('cx-figs'); if (!box || front() !== st) return; const keep = UI.keepTyped(box); box.innerHTML = formHtml(st); keep(); st.save.bind(box); UI.qa('textarea', box).forEach(L.grow); const ex = now(st); figs.innerHTML = pair(levels(ex.primary, ex.secondary), 250); Fig.paint(figs); };
  const put = (k, patch) => { const st = front(); UI.haptic(); st.save.put(k, patch); redraw(st); };
  const setMuscles = (st, key, list) => { const ex = now(st), other = key === 'primary' ? 'secondary' : 'primary'; put(key, { [key]: list, [other]: (ex[other] || []).filter((m) => !list.includes(m)) }); };
  const collect = (el) => {
    const st = front(), v = el.value.trim(), f = el.dataset.f; if (!st || el.value === el.defaultValue) return;
    if (f === 'name') { if (!v) { el.value = el.defaultValue; L.wrong(el); UI.toast('It needs a name'); return; } el.defaultValue = el.value; const t = UI.el('cx-title'); if (t) t.textContent = v; st.save.put('name', { name: v.replace(/\s+/g, ' ') }); return; }
    if (f === 'note') { el.defaultValue = el.value; st.save.put('note', { setupNote: v }); return; }
    const r = L.readRange('cy-range', now(st).timed); if (!r) { el.value = el.defaultValue; L.wrong(el); UI.toast('Type a number, like 8'); return; } el.defaultValue = el.value; st.save.put('range', { repRange: r });
  };
  const rangeOf = (st) => st.save.patch.repRange || Engine.repRangeFor(now(st), App.profile()); // the one his next sets are made from
  App.actions['cy-main'] = (b) => { const st = front(), l = now(st).primary || [], m = b.dataset.v; setMuscles(st, 'primary', l.includes(m) ? l.filter((x) => x !== m) : l.concat(m)); };
  App.actions['cy-also'] = (b) => { const st = front(), l = now(st).secondary || [], m = b.dataset.v; setMuscles(st, 'secondary', l.includes(m) ? l.filter((x) => x !== m) : l.concat(m)); };
  App.actions['cy-fold'] = (b) => { const st = front(), box = b.parentNode; st.other.also = !st.other.also; box.classList.toggle('open', st.other.also); b.setAttribute('aria-expanded', st.other.also); };
  App.actions['cy-load'] = (b) => put('load', loadFields(b.dataset.v));
  App.actions['cy-track'] = (b) => { const st = front(), timed = b.dataset.i === '1'; if (timed === !!now(st).timed) return; st.other.range = false; put('timed', { timed, repRange: usual(timed) }); };
  App.actions['cy-range'] = (b) => { const st = front(), v = b.dataset.v; st.other.range = v === 'other'; if (v === 'other') { UI.haptic(); redraw(st); L.typeIn('cy-range-lo'); return; } put('range', { repRange: v.split('-').map(Number) }); };
  App.actions['cy-kind'] = (b) => { const category = KINDS[+b.dataset.i][0], ex = now(front()); if (category === ex.category) return; put('category', { category, movement: category === 'compound' ? (MOVES.some(([k]) => k === ex.movement) ? ex.movement : 'squat') : category }); };
  App.actions['cy-move'] = (b) => put('category', { movement: b.dataset.v });
  App.actions['cx-done'] = () => { const st = front(); if (!st) return; UI.haptic(); const a = document.activeElement; if (a && a.blur) a.blur(); UI.closePage(); };

  // ---------- deleting ----------
  const timesDone = (id) => Store.sessions.filter((s) => (s.exercises || []).some((x) => x.exId === id && (x.sets || []).some((t) => t.done))).length;
  App.actions['cx-delete'] = async (b) => {
    const id = b.dataset.ex, ex = find(id), live = App.live.session || Store.activeSession(); if (!ex) return; if (live && live.exercises.some((x) => x.exId === id)) { UI.toast('It is in your open workout. Take it out there first.'); return; }
    const n = timesDone(id), prog = App.profile().program, days = ((prog || {}).days || []).filter((d) => d.exercises.some((x) => x.exId === id));
    const text = [n ? `You did it in ${n} ${n === 1 ? 'workout' : 'workouts'}. Those sets stay in your history but no longer count for any muscle.` : 'You have not done it yet.', days.length ? `It also leaves your plan (${h(days.map((d) => d.name).join(', '))}).` : ''].filter(Boolean).join(' ');
    if (!(await UI.confirm(`Delete ${ex.name}?`, text, 'Delete', true))) return;
    const st = front(); if (st && st.id === id) { st.save.patch = {}; UI.closePage(); } if (L.pageOf() === id) UI.closePage();
    saveAll(own().filter((e) => e.id !== id), days.length ? { program: Object.assign({}, prog, { days: prog.days.map((d) => Object.assign({}, d, { exercises: d.exercises.filter((x) => x.exId !== id) })) }) } : null); UI.toast('Deleted');
  };

  // the first thing on the page of an own exercise
  L.ownCard = (ex) => (bare(ex) ? `<div class="card cx-own"><b>Which muscles does it train?</b><p>Pick them so its sets count in your week.</p><button class="btn sm" data-action="cx-edit" data-ex="${h(ex.id)}">Pick muscles</button></div>` : '') + (ex.setupNote ? `<h2 class="lab">What it is</h2><p class="lb-p">${h(ex.setupNote)}</p>` : bare(ex) || ex.setup || (ex.cues || []).length ? '' : '<p class="lb-p cx-none">Your own exercise. Tap Edit to write down how it is done.</p>');

  // ---------- the list behind the menu ----------
  const untold = () => own().filter((e) => bare(e) || !(e.cues || []).length); // nobody has written down how these are done
  const line = (ex) => (bare(ex) ? 'Needs details' : [UI.muscles(ex.primary), loadOf(ex) === 'other' ? '' : (LOADS.find(([k]) => k === loadOf(ex)) || [])[1]].filter(Boolean).join(' · '));
  const row = (ex) => `<button class="li" data-action="cx-edit" data-ex="${h(ex.id)}">${Fig.thumb(ex)}<span class="sp"><b class="lb-name">${h(ex.name)}</b><span class="cap clip">${h(line(ex))}</span></span>${UI.icon('chev')}</button>`;
  const view = {
    id: 'setup', title: 'Your own exercises', icon: 'wrench',
    get desc() { const n = own().filter(bare).length, all = own().length; return n ? `${n} waiting for details` : `${all} ${all === 1 ? 'exercise' : 'exercises'}`; },
    render: () => {
      const part = (t, list) => (list.length ? `<div class="lab">${t}</div><div class="list">${list.map(row).join('')}</div>` : ''), open = own().filter(bare), ready = own().filter((e) => !bare(e));
      return `<div class="cx-view">${part('Waiting for details', open)}${part(open.length ? 'Ready' : 'Added by you', ready)}${own().length ? '' : '<div class="empty"><h2>None yet</h2><p>An exercise you add yourself shows up here.</p></div>'}<button class="li plain lb-more" data-action="ex-new"><b class="sp">Add another one</b>${UI.icon('plus')}</button>
        ${untold().length ? `<div class="card"><b>Want proper instructions?</b><p>Copy a text with your exercises and your sets, and paste it to an assistant.</p><button class="btn sm q cx-copy" data-action="cx-copy">${UI.icon('note')}<span class="two"><span>Copy the text</span><span aria-hidden="true">Copied</span></span></button></div>` : ''}</div>`;
    },
  };
  // the entry is only there while he has exercises of his own
  const listed = () => { const v = (App.moreViews = App.moreViews || []), i = v.indexOf(view); if (own().length && i < 0) v.push(view); else if (!own().length && i >= 0) v.splice(i, 1); };
  ['ready', 'profile'].forEach((n) => Store.on(n, listed));

  const logText = (ex) => Store.sessions.flatMap((s) => (s.exercises || []).filter((x) => x.exId === ex.id).map((x) => { const sets = (x.sets || []).filter((t) => t.done && t.type !== 'warm'); return sets.length || x.note ? `- ${s.date}${s.status === 'active' ? ' (in progress)' : ''}${s.approx ? ' (from memory)' : ''}: ${sets.map((t) => `${App.fmtSet(ex, t)}${t.rir != null ? ` (${t.rir} left)` : ''}`).join(', ') || 'no sets'}${x.note ? `. Note: ${x.note}` : ''}` : ''; })).filter(Boolean);
  App.setupRequestText = () => `Please help me set up these exercises in my gym app: confirm the muscles, type and range, and write setup steps, 3 to 5 form cues, common mistakes and reputable sources for each.\n\n${untold().map((ex) => { const logs = logText(ex); return [`## ${ex.name}`, `id: ${ex.id}`, `tracking: ${ex.timed ? 'time (seconds)' : 'reps'}`, `load: ${loadOf(ex)}`, `main muscles: ${(ex.primary || []).join(', ') || '?'}`, `also works: ${(ex.secondary || []).join(', ') || '?'}`, `type: ${ex.category || '?'}, movement: ${ex.movement || '?'}`, `range: ${(ex.repRange || []).join('-')} ${ex.timed ? 's' : 'reps'}`, `what it is: ${ex.setupNote || '?'}`, `added: ${(ex.createdAt || '').slice(0, 10) || '?'}`, `logged (${App.units()}):`, ...(logs.length ? logs : ['- nothing yet'])].join('\n'); }).join('\n\n')}\n`;
  App.actions['cx-copy'] = async (b) => {
    const text = App.setupRequestText();
    try { await navigator.clipboard.writeText(text); UI.haptic(); b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1800); }
    catch (e) { UI.sheet(`<h2>Copy this text</h2><textarea class="input" id="cx-req" rows="12" readonly>${h(text)}</textarea>`); const t = UI.el('cx-req'); t.focus({ preventScroll: true }); t.select(); }
  };
})();
