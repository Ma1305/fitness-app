/* Routines: fixed sequences such as a warm-up, done at the start of a workout. A hold at the end is logged as an exercise. */
(function () {
  const h = UI.h; const R = (App.routines = {}); const W = () => App.screens.workout; const S = () => App.live.session;
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // The owner's own warm-up, in his words. Stored only once it is edited or used.
  const SEED = [{
    id: 'pushup-flow', name: 'Push-up flow', rounds: 5, auto: true,
    steps: ['Push-up, touch shoulder', 'Push-up, touch other shoulder', 'Push-up, touch knee', 'Push-up, touch other knee', 'Push-up, touch foot (bring the foot forward)', 'Push-up, touch other foot', 'Push-up, reach foot', 'Push-up, reach other foot', 'Push-up, back up body', 'Push-up and crawl up', 'Squat'],
    after: { name: 'V hold (hollow hold)', sec: 150, exId: 'hollow-hold' },
  }];
  R.list = () => { const p = App.profile(); return Array.isArray(p.routines) ? p.routines : SEED; };
  R.get = (id) => R.list().find((r) => r.id === id) || null;
  R.save = (list) => { if (Store.profile) Store.profile.routines = list; Store.saveProfile({ routines: list }); };
  R.persistSeed = () => { if (!Array.isArray(App.profile().routines)) R.save(clone(SEED)); };
  const rounds = (n) => `${n} round${n === 1 ? '' : 's'}`;
  R.summary = (r) => `${rounds(r.rounds)}${r.after && r.after.sec ? `, then a ${UI.clock(r.after.sec)} hold` : ''}`;
  // what was done of it in a workout: "5 rounds, 2:30 hold"
  R.did = (r) => [r.roundsDone ? rounds(r.roundsDone) : '', r.holdSec ? `${UI.clock(r.holdSec)} hold` : ''].filter(Boolean).join(', ');
  R.attach = (session, r) => { session.routine = { id: r.id, name: r.name, rounds: r.rounds, roundsDone: 0, holdSec: null, done: false, skipped: false, steps: (r.steps || []).slice(), after: r.after ? { name: r.after.name, sec: r.after.sec, exId: r.after.exId || null } : null }; };

  // routines the open workout could still use: any while it has none, another one until the first is started
  R.spare = (s) => (s.routine && (s.routine.done || s.routine.skipped || s.routine.roundsDone || s.routine.holdSec) ? [] : R.list().filter((r) => !s.routine || r.id !== s.routine.id));

  App.sessionHooks.create.push((session, opts) => { if (session.kind === 'activity' || (opts || {}).cardioOnly) return; const r = R.list().find((x) => x.auto); if (r) R.attach(session, r); });
  App.sessionHooks.finish.push((session) => {
    const r = session.routine; if (!r) return; if (!r.done && !r.skipped && r.roundsDone > 0) r.done = true; const ex = r.after && r.after.exId ? Engine.ex(r.after.exId) : null; const from = `From ${r.name}`;
    // a workout that is opened again and finished twice must not log the hold twice
    session.exercises = session.exercises.filter((x) => !(ex && x.exId === ex.id && x.note === from)); session.exercises.forEach((x) => { x.sets = (x.sets || []).filter((t) => !t.routine); });
    if (ex && !r.skipped && r.holdSec > 0) { const set = { type: 'work', w: null, reps: null, sec: r.holdSec, rir: null, done: true, ts: r.at || new Date().toISOString(), routine: true }; const have = session.exercises.find((x) => x.exId === ex.id); if (have) have.sets.push(set); else session.exercises.push({ exId: ex.id, name: ex.name, sets: [set], note: from, cardio: null, target: null }); }
    if (r.done) R.persistSeed();
  });

  // ---------- its page in the workout ----------
  // The figure doing it: the first step that names a floor exercise, else the hold, else someone standing. While the hold clock runs it shows the hold.
  const looks = new Map();
  R.figure = (s, hold) => {
    const r = s.routine, held = r.after && r.after.exId ? Engine.ex(r.after.exId) : null; if (hold && held) return held; const key = [r.name].concat(r.steps || []).join('\n');
    if (!looks.has(key)) { const floor = window.EXERCISES.filter((e) => e.equipment === 'bodyweight'); let best = null, top = 0; for (const t of (r.steps || []).concat(r.name)) { const q = t.split(/[,(]/)[0]; if (/[a-z]/i.test(q)) floor.forEach((e) => { const v = App.exScore(e, q); if (v > top) { top = v; best = e; } }); if (best) break; } looks.set(key, best); }
    return looks.get(key) || held || { id: 'none', name: r.name, custom: true, primary: [], secondary: [] };
  };
  const LOTS = 7; // more rounds than this do not fit as circles
  // The html stays the same while he ticks rounds and changes the seconds; R.fill puts the numbers in, so nothing is replaced under the finger.
  R.page = (s) => {
    const r = s.routine, a = r.after; const head = `<div class="rt-head"><h2>${h(r.name)}</h2><p class="cap" id="rt-v-sum"></p></div>`; if (r.done || r.skipped) return `${head}<button class="chip" data-action="rt-undo">${r.skipped ? 'Do it after all' : 'Change it'}</button>${s.exercises.length ? '' : '<p class="cap rt-then">Now add what you want to train.</p>'}`;
    const stepper = (f, label, less, more) => `<span class="wk-mini" role="group" aria-label="${label}"><button class="wk-key" data-step="-1" data-f="${f}" aria-label="${less}">${UI.icon('minus')}</button><span class="wk-val"><b id="rt-v-${f}"></b></span><button class="wk-key" data-step="1" data-f="${f}" aria-label="${more}">${UI.icon('plus')}</button></span>`;
    const pips = r.rounds > LOTS ? stepper('rounds', 'Rounds', 'One round less', 'One round more') : `<div class="rt-pips">${Array.from({ length: r.rounds }, (_, i) => `<button data-action="rt-round" data-n="${i + 1}" aria-label="Round ${i + 1}"><span>${i + 1}</span>${UI.icon('check')}</button>`).join('')}</div>`;
    const holdRow = a ? `<div class="rt-row"><span class="sp"><b>${h(a.name)}</b><span class="cap" id="rt-v-held"></span></span>${stepper('hold', h(a.name), 'Five seconds less', 'Five seconds more')}</div>${s.backdated ? '' : `<button class="btn q" data-action="rt-hold">${UI.icon('timer')} <span id="rt-v-go"></span></button>`}` : '';
    return `${head}<div class="rt-card"><div class="rt-row${r.rounds > LOTS ? '' : ' wrap'}"><span class="sp"><b>Rounds</b></span><span class="cap" id="rt-v-of"></span>${pips}</div>${holdRow}<ol class="rt-steps">${(r.steps || []).map((t) => `<li>${h(t)}</li>`).join('')}</ol></div>`;
  };
  R.fill = (s, hold) => {
    const r = s.routine, n = r.roundsDone, a = r.after, put = (id, t) => { const el = UI.el(`rt-v-${id}`); if (el && el.textContent !== t) el.textContent = t; };
    put('sum', r.skipped ? 'Skipped today' : r.done ? `Done: ${R.did(r)}` : R.summary(r)); put('of', `${n} of ${r.rounds}`); put('rounds', String(n)); if (a) { put('held', r.holdSec ? 'held' : 'goal'); put('hold', UI.clock(r.holdSec || a.sec)); put('go', r.holdSec ? 'Hold again' : 'Start the hold clock'); }
    UI.qa('.rt-pips button').forEach((b) => { const on = +b.dataset.n <= n; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); const go = UI.q('[data-action="rt-hold"]'); if (go) go.disabled = !!hold;
  };
  // one step of a plus or minus key; the workout screen repeats it while the key is held down
  R.step = (f, dir) => {
    const s = S(), r = s && s.routine; if (!r) return false;
    if (f === 'rounds') { const n = Math.min(r.rounds, Math.max(0, r.roundsDone + dir)); if (n === r.roundsDone) return false; r.roundsDone = n; }
    else { const from = r.holdSec || r.after.sec, v = Math.min(3600, Math.max(5, (dir > 0 ? Math.floor(from / 5) + 1 : Math.ceil(from / 5) - 1) * 5)); if (v === from) return false; if (r.holdSec) r.holdSec = v; else r.after.sec = v; }
    App.live.save(); W().draw(); return true;
  };
  // one tap logs the whole warm-up as planned; with some rounds ticked it logs exactly those
  const partly = (r) => r.roundsDone > 0 && r.roundsDone < r.rounds;
  R.dock = (s) => { const r = s.routine; return `<div class="wk-main"><button class="btn q" data-action="rt-skip">Skip</button><button class="btn" data-action="rt-done">${partly(r) ? `Done, ${rounds(r.roundsDone)}` : 'All done'}</button></div>`; };
  R.held = (s, sec) => { if (!s.routine) return; s.routine.holdSec = sec; s.routine.at = new Date().toISOString(); };

  const update = (fn, now) => { const s = S(); if (!s || !s.routine) return; fn(s.routine, s); UI.haptic(); if (now) App.live.now(); else App.live.save(); W().draw(); };
  App.actions['rt-round'] = (b) => update((r) => { const n = +b.dataset.n; r.roundsDone = n === r.roundsDone ? n - 1 : n; }, true);
  App.actions['rt-hold'] = () => { const r = S() && S().routine; if (r && r.after) W().hold({ routine: true, sec: r.after.sec }); };
  const over = (fn) => { const s = S(); if (!s || !s.routine) return; UI.timer.unlock(); if (W().view.hold) UI.timer.stop(); fn(s.routine); UI.haptic(); App.live.now(); W().onward(); };
  R.asPlanned = (s) => { const r = s.routine; if (!partly(r)) { r.roundsDone = r.rounds; if (r.after && r.holdSec == null) r.holdSec = r.after.sec; } r.done = true; r.skipped = false; r.at = r.at || new Date().toISOString(); };
  // At the end of a workout a warm-up he never ticked is asked about instead of being dropped, and so is its hold when only the rounds are ticked. { title, sub } or null
  R.missed = (s) => { const r = s.routine; if (!r || r.done || r.skipped) return null; if (!r.roundsDone) return { title: `Did you do the ${r.name}?`, sub: R.summary(r) }; return r.after && r.holdSec == null && !partly(r) ? { title: `Did you do the ${r.after.name} too?`, sub: `${UI.clock(r.after.sec)}, after the rounds` } : null; };
  R.answer = (s, yes) => { const r = s.routine; if (yes) R.asPlanned(s); else if (r.roundsDone || r.holdSec) r.done = true; else r.skipped = true; };
  const answer = (yes) => { const s = S(); if (!s || !s.routine) return; UI.timer.unlock(); R.answer(s, yes); UI.haptic(yes); App.live.now(); W().draw(); };
  App.actions['rt-yes'] = () => answer(true); App.actions['rt-no'] = () => answer(false);
  App.actions['rt-done'] = () => over(() => R.asPlanned(S()));
  App.actions['rt-skip'] = () => over((r) => { r.skipped = true; r.done = false; });
  App.actions['rt-undo'] = () => update((r) => { r.done = false; r.skipped = false; }, true);
  App.actions['rt-attach'] = (b) => { const s = S(), r = R.get(b.dataset.id); UI.closeSheet(); if (!s || !r) return; R.attach(s, r); App.live.now(); W().to('warm'); };

  // ---------- the list under More, and the editor ----------
  App.moreViews.push({
    id: 'routines', title: 'Routines', desc: 'Your warm-up and other fixed sequences', icon: 'repeat',
    render: () => { const list = R.list(); return `<p class="cap pad" style="padding-top:16px;padding-bottom:8px">Something you do the same way every time, like a warm-up. It gets its own page at the start of a workout, and a hold at the end is logged as an exercise.</p>${list.length ? `<div class="list">${list.map((r) => `<button class="li plain" data-action="rt-edit" data-id="${h(r.id)}"><span class="sp"><b>${h(r.name)}</b><span class="cap">${h(R.summary(r))}, ${r.steps.length} step${r.steps.length === 1 ? '' : 's'}${r.auto ? '. In every workout' : ''}</span></span>${UI.icon('chev')}</button>`).join('')}</div>` : '<div class="empty"><h2>No routines yet</h2><p>Add your warm-up once and tick it off in one tap.</p></div>'}<div class="pad" style="padding-top:12px"><button class="btn" data-action="rt-edit">${UI.icon('plus')} New routine</button></div>`; },
  });
  App.actions['rt-edit'] = (b) => edit((b.dataset.id && R.get(b.dataset.id)) || { id: '', name: '', rounds: 3, steps: [], after: null, auto: !R.list().length });
  // back: what was typed when the sheet was closed without saving
  const edit = (r, back) => {
    const a = r.after || {}, pick = a.exId || (r.after ? 'other' : ''), timed = App.allExercises().filter((e) => e.timed); let touched = !!back;
    UI.sheet(`<div class="top lb-head cx-head"><h2 class="sp">${r.id ? 'Edit routine' : 'New routine'}</h2><button class="ib" data-action="sheet-close" aria-label="Close">${UI.icon('x')}</button></div><div class="sheet-scroll cx-new" id="rt-form">
      <div class="rt-two"><div class="field"><label for="rt-name">Name</label><input class="input" id="rt-name" value="${h(r.name)}" placeholder="Warm-up" maxlength="40" autocomplete="off" enterkeyhint="done"></div><div class="field"><label for="rt-rounds">Rounds</label><input class="input n" id="rt-rounds" inputmode="numeric" value="${r.rounds}" maxlength="2" autocomplete="off"></div></div>
      <div class="field"><label for="rt-steps">Steps, one on each line</label><textarea class="input" id="rt-steps" rows="6" placeholder="Push-up, touch shoulder">${h(r.steps.join('\n'))}</textarea></div>
      <div class="rt-two"><div class="field"><label for="rt-ex">Hold at the end</label><select class="input" id="rt-ex"><option value="">No hold</option>${timed.map((e) => `<option value="${h(e.id)}" ${pick === e.id ? 'selected' : ''}>${h(e.name)}</option>`).join('')}<option value="other" ${pick === 'other' ? 'selected' : ''}>Something else, not logged</option></select></div><div class="field${pick ? '' : ' hidden'}" data-hold><label for="rt-sec">Seconds</label><input class="input n" id="rt-sec" inputmode="numeric" value="${a.sec || 60}" maxlength="4" autocomplete="off"></div></div>
      <div class="field${pick ? '' : ' hidden'}" data-hold><label for="rt-hold-name">What you call the hold</label><input class="input" id="rt-hold-name" value="${h(a.name || '')}" placeholder="Same as the exercise" maxlength="40" autocomplete="off" enterkeyhint="done"></div>
      <button class="switch" id="rt-auto" role="switch" aria-checked="${!!r.auto}" data-action="rt-auto"><span><b>In every workout</b><span class="cap">Opens first, one tap to tick it off</span></span><i class="toggle"></i></button>${r.id ? `<button class="link center wk-bad" data-action="rt-delete" data-id="${h(r.id)}" style="margin-top:6px">Delete routine</button>` : ''}</div>
      <div class="foot"><div class="help rt-err" id="rt-err" role="alert"></div><button class="btn" data-action="rt-save" data-id="${h(r.id)}">Save</button></div>`, () => {
        const box = UI.el('rt-form'); if (!touched || !box || box.dataset.done) return; const now = { auto: UI.el('rt-auto').getAttribute('aria-checked') === 'true' }; UI.qa('input, textarea, select', box).forEach((el) => { now[el.id] = el.value; }); UI.toast('Not saved', '', { label: 'Go back', run: () => edit(r, now) });
      }, { tall: true, cls: 'lb-sheet' });
    const form = UI.el('rt-form'), hold = () => UI.qa('[data-hold]', form).forEach((el) => el.classList.toggle('hidden', !UI.el('rt-ex').value)); if (back) { UI.qa('input, textarea, select', form).forEach((el) => { el.value = back[el.id]; }); UI.el('rt-auto').setAttribute('aria-checked', back.auto); hold(); }
    const change = () => { touched = true; UI.el('rt-err').textContent = ''; }; form.addEventListener('input', change); UI.el('rt-ex').addEventListener('change', () => { change(); hold(); }); UI.el('rt-auto').addEventListener('click', change);
  };
  App.actions['rt-auto'] = (b) => { UI.haptic(); b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'); };
  App.actions['rt-save'] = (b) => {
    const val = (id) => UI.el(id).value.trim(), fail = (id, msg) => { UI.el('rt-err').textContent = msg; UI.el(id).focus({ preventScroll: true }); }; const name = val('rt-name'), steps = val('rt-steps').split('\n').map((t) => t.trim()).filter(Boolean), n = Math.round(UI.num(val('rt-rounds')) || 0), pick = val('rt-ex'), sec = Math.round(UI.num(val('rt-sec')) || 0);
    if (!name) return fail('rt-name', 'Give it a name.'); if (n < 1 || n > 50) return fail('rt-rounds', 'Rounds must be between 1 and 50.'); if (!steps.length) return fail('rt-steps', 'Add at least one step.'); if (pick && !(sec > 0)) return fail('rt-sec', 'How many seconds is the hold?');
    const ex = pick && pick !== 'other' ? Engine.ex(pick) : null, auto = UI.el('rt-auto').getAttribute('aria-checked') === 'true'; const doc = { id: b.dataset.id || Store.newId(), name, rounds: n, steps, after: pick ? { name: val('rt-hold-name') || (ex ? ex.name : 'Hold'), sec: Math.min(3600, sec), exId: ex ? ex.id : null } : null, auto };
    const list = clone(R.list()), i = list.findIndex((x) => x.id === doc.id); if (auto) list.forEach((x) => { x.auto = false; }); if (i >= 0) list[i] = doc; else list.push(doc); R.save(list); UI.haptic(); UI.el('rt-form').dataset.done = '1'; UI.closeSheet(); App.render();
  };
  App.actions['rt-delete'] = async (b) => { const id = b.dataset.id; UI.el('rt-form').dataset.done = '1'; UI.closeSheet(); if (await UI.confirm('Delete this routine?', 'Past workouts keep what you logged.', 'Delete', true)) { R.save(clone(R.list()).filter((x) => x.id !== id)); App.render(); } };
})();
