/* Routines: fixed sequences (e.g. a warm-up flow) attached to gym sessions, with an optional timed hold logged as core work. */
(function () {
  const h = UI.h;
  const R = (App.routines = {});
  const W = () => App.screens.workout;

  // The owner's own warm-up, in their words. Only written to Firestore once edited or used.
  const SEED = [{
    id: 'pushup-flow', name: 'Push-up flow', rounds: 5, auto: true,
    steps: ['Push-up, touch shoulder', 'Push-up, touch other shoulder', 'Push-up, touch knee', 'Push-up, touch other knee', 'Push-up, touch foot (bring the foot forward)', 'Push-up, touch other foot', 'Push-up, reach foot', 'Push-up, reach other foot', 'Push-up, back up body', 'Push-up and crawl up', 'Squat'],
    after: { name: 'V hold (hollow hold)', sec: 150, exId: 'hollow-hold' },
  }];
  const clone = (o) => JSON.parse(JSON.stringify(o));
  R.list = () => { const p = App.profile(); return Array.isArray(p.routines) ? p.routines : SEED; };
  R.get = (id) => R.list().find((r) => r.id === id) || null;
  R.save = (list) => { if (Store.profile) Store.profile.routines = list; Store.saveProfile({ routines: list }); };
  R.persistSeed = () => { const p = App.profile(); if (!Array.isArray(p.routines)) R.save(clone(SEED)); };
  R.fmtSec = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  R.pushups = (steps) => (steps || []).filter((t) => /push-?\s?up/i.test(t)).length;
  R.summary = (r) => `${r.rounds} round${r.rounds === 1 ? '' : 's'}${r.after && r.after.sec ? ` + ${R.fmtSec(r.after.sec)} hold` : ''}`;
  R.attach = (session, r) => {
    session.routine = { id: r.id, name: r.name, rounds: r.rounds, roundsDone: 0, holdSec: null, done: false, skipped: false, steps: (r.steps || []).slice(), after: r.after ? { name: r.after.name, sec: r.after.sec, exId: r.after.exId || null } : null };
  };

  App.sessionHooks.create.push((session, opts) => {
    const o = opts || {};
    if (session.kind === 'activity' || o.cardioOnly) return;
    const r = R.list().find((x) => x.auto);
    if (r) R.attach(session, r);
  });

  App.sessionHooks.finish.push((session) => {
    const r = session.routine; if (!r) return;
    if (!r.done && !r.skipped && r.roundsDone > 0) r.done = true;
    if (!r.skipped && r.holdSec > 0 && r.after && r.after.exId && Engine.ex(r.after.exId)) {
      const ex = Engine.ex(r.after.exId);
      const set = { type: 'work', w: null, reps: null, sec: r.holdSec, rir: null, done: true, ts: new Date().toISOString() };
      const have = session.exercises.find((x) => x.exId === ex.id);
      if (have) have.sets.push(set);
      else session.exercises.push({ exId: ex.id, name: ex.name, sets: [set], note: `From ${r.name}`, cardio: null, target: null });
    }
    if (r.done || r.roundsDone > 0) R.persistSeed();
  });

  App.workoutBlocks.push((s) => {
    const r = s.routine;
    if (!r) {
      const manual = R.list().filter((x) => !x.auto);
      return manual.length && !R.list().some((x) => x.auto) ? `<div class="row" style="margin-bottom:10px">${manual.map((x) => `<button class="btn xs ghost" data-action="rt-attach" data-id="${h(x.id)}">${UI.icon('plus')} ${h(x.name)}</button>`).join('')}</div>` : '';
    }
    const head = `<div class="card-title"><h3>${h(r.name)}</h3><span class="small muted">${h(R.summary(r))}</span></div>`;
    if (r.done || r.skipped) {
      const line = r.skipped ? 'Skipped today' : `${r.roundsDone}/${r.rounds} rounds${r.holdSec ? ` · ${R.fmtSec(r.holdSec)} hold` : ''}`;
      return `<div class="card">${head}<div class="row between"><span class="small muted">${line}</span><button class="btn xs ghost" data-action="rt-undo">Undo</button></div></div>`;
    }
    const per = R.pushups(r.steps);
    const total = per * (r.roundsDone || r.rounds);
    const a = r.after;
    return `<div class="card">${head}
      ${s.backdated ? `<div class="help" style="margin-bottom:8px">Logging from memory: rough numbers are fine.${r.after ? ' Done counts the planned hold unless you enter other seconds.' : ''}</div>` : ''}
      <details class="acc"><summary>Steps (${r.steps.length})</summary><ol class="small" style="margin:8px 0 0;padding-left:20px">${r.steps.map((t) => `<li>${h(t)}</li>`).join('')}</ol></details>
      <div class="row" style="margin:10px 0"><button class="btn sm grow" data-action="rt-round">${UI.icon('check')} ${r.roundsDone >= r.rounds ? `All ${r.rounds} rounds done` : `Round ${r.roundsDone + 1} of ${r.rounds} done`}</button>${r.roundsDone ? '<button class="btn xs ghost" data-action="rt-round-undo" aria-label="Undo a round">−1</button>' : ''}</div>
      ${a ? `<div class="row" style="margin-bottom:10px"><button class="btn sm ghost" data-action="rt-hold">${UI.icon('timer')} ${h(a.name)} ${R.fmtSec(a.sec)}</button><input class="input num" style="width:96px" inputmode="numeric" data-rt-hold value="${r.holdSec == null ? '' : r.holdSec}" placeholder="sec held" aria-label="Seconds held"></div>` : ''}
      <div class="help" style="margin-bottom:10px">Warm-up${per ? `: ${total} push-ups (${per} a round)` : ''}, not counted as hard sets.${a && a.exId ? ` The hold is logged as ${h((Engine.ex(a.exId) || a).name)} core work.` : ''}</div>
      <div class="grid2"><button class="btn primary" data-action="rt-done">Done</button><button class="btn ghost" data-action="rt-skip">Skip today</button></div></div>`;
  });

  const update = (fn) => { const s = W().session; if (!s || !s.routine) return; fn(s.routine); W().saveNow(); App.render(); };
  App.actions['rt-round'] = () => update((r) => { r.roundsDone = Math.min(r.rounds, r.roundsDone + 1); });
  App.actions['rt-round-undo'] = () => update((r) => { r.roundsDone = Math.max(0, r.roundsDone - 1); });
  App.actions['rt-hold'] = () => { UI.timer.unlock(); update((r) => { if (!r.after) return; if (r.holdSec == null) r.holdSec = r.after.sec; if (!W().session.backdated) UI.timer.start(r.after.sec, r.after.name, `${r.after.name} done`); }); };
  App.actions['rt-done'] = () => update((r) => { if (!r.roundsDone) r.roundsDone = r.rounds; if (W().session.backdated && r.holdSec == null && r.after) r.holdSec = r.after.sec; r.done = true; r.skipped = false; });
  App.actions['rt-skip'] = () => update((r) => { r.skipped = true; r.done = false; });
  App.actions['rt-undo'] = () => update((r) => { r.done = false; r.skipped = false; });
  App.actions['rt-attach'] = (b) => { const s = W().session; const r = R.get(b.dataset.id); if (!s || !r) return; R.attach(s, r); W().saveNow(); App.render(); };
  document.addEventListener('input', (e) => {
    if (!e.target.matches || !e.target.matches('[data-rt-hold]')) return;
    const s = W() && W().session; if (!s || !s.routine) return;
    const v = e.target.value.trim(); s.routine.holdSec = v === '' || isNaN(+v) ? null : Math.max(0, Math.round(+v));
    W().save();
  });

  // ----- More → Routines -----
  const view = () => {
    const list = R.list();
    const rows = list.map((r) => `<button class="list-item" data-action="rt-edit" data-id="${h(r.id)}"><div class="grow"><div class="title">${h(r.name)}</div><div class="sub">${h(R.summary(r))} · ${r.steps.length} steps${r.auto ? ' · added to every gym session' : ''}</div></div></button>`).join('');
    return `<p class="small muted">A routine is a fixed sequence you repeat, like a warm-up. Auto-attached routines show at the top of each gym session with a round counter; a hold at the end is logged as core work.</p>
      ${rows ? `<div class="card flush list">${rows}</div>` : '<div class="empty">No routines yet.</div>'}
      <button class="btn primary full" data-action="rt-edit">${UI.icon('plus')} New routine</button>`;
  };
  App.moreViews.push({ id: 'routines', title: 'Routines', desc: 'Warm-up flows and other fixed sequences', render: view });

  App.actions['rt-edit'] = (b) => {
    const r = (b.dataset.id && R.get(b.dataset.id)) || { id: '', name: '', rounds: 3, steps: [], after: null, auto: false };
    const timed = App.allExercises().filter((e) => e.timed);
    const a = r.after || {};
    const sel = a.exId || (r.after ? 'other' : '');
    UI.sheet(`<h2>${r.id ? 'Edit routine' : 'New routine'}</h2>
      <div class="field"><label>Name</label><input class="input" id="rt-name" value="${h(r.name)}" placeholder="Warm-up"></div>
      <div class="field"><label>Rounds</label><input class="input num" id="rt-rounds" inputmode="numeric" value="${r.rounds}"></div>
      <div class="field"><label>Steps, one per line</label><textarea class="input" id="rt-steps" rows="8" placeholder="Push-up, touch shoulder">${h(r.steps.join('\n'))}</textarea></div>
      <div class="field"><label>Hold at the end</label><select class="input" id="rt-hold-ex"><option value="" ${sel === '' ? 'selected' : ''}>No hold</option>${timed.map((e) => `<option value="${h(e.id)}" ${sel === e.id ? 'selected' : ''}>${h(e.name)}</option>`).join('')}<option value="other" ${sel === 'other' ? 'selected' : ''}>Other (not tracked as an exercise)</option></select></div>
      <div class="grid2"><div class="field"><label>Hold name</label><input class="input" id="rt-hold-name" value="${h(a.name || '')}" placeholder="same as exercise"></div><div class="field"><label>Hold seconds</label><input class="input num" id="rt-hold-sec" inputmode="numeric" value="${a.sec || ''}"></div></div>
      <div class="switch"><div><div class="t">Add to every gym session</div><div class="d">Shows at the top of the workout, including ones logged after the fact.</div></div><button class="toggle ${r.auto ? 'on' : ''}" id="rt-auto" data-action="rt-auto-toggle" aria-pressed="${!!r.auto}"></button></div>
      <div class="grid2" style="margin-top:12px">${r.id ? `<button class="btn danger" data-action="rt-delete" data-id="${h(r.id)}">Delete</button>` : '<button class="btn ghost" data-action="sheet-close">Cancel</button>'}<button class="btn primary" data-action="rt-save" data-id="${h(r.id)}">Save</button></div>`);
  };
  App.actions['rt-auto-toggle'] = (b) => { const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
  App.actions['rt-save'] = (b) => {
    const name = UI.el('rt-name').value.trim();
    const steps = UI.el('rt-steps').value.split('\n').map((t) => t.trim()).filter(Boolean);
    const rounds = Math.max(1, Math.min(50, Math.round(+UI.el('rt-rounds').value) || 1));
    if (!name) { UI.toast('Add a name'); return; }
    if (!steps.length) { UI.toast('Add at least one step'); return; }
    const exId = UI.el('rt-hold-ex').value; const sec = Math.round(+UI.el('rt-hold-sec').value) || 0;
    const ex = exId && exId !== 'other' ? Engine.ex(exId) : null;
    let after = null;
    if (exId && sec > 0) after = { name: UI.el('rt-hold-name').value.trim() || (ex ? ex.name : 'Hold'), sec, exId: ex ? ex.id : null };
    else if (exId) { UI.toast('Enter the hold seconds'); return; }
    const auto = UI.el('rt-auto').classList.contains('on');
    const list = clone(R.list());
    const id = b.dataset.id || Store.newId();
    const doc = { id, name, rounds, steps, after, auto };
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) list[i] = doc; else list.push(doc);
    R.save(list); UI.closeSheet(); App.render(); UI.toast('Routine saved');
  };
  App.actions['rt-delete'] = async (b) => {
    const id = b.dataset.id; UI.closeSheet();
    if (await UI.confirm('Delete routine?', 'Past sessions keep what you logged.', 'Delete', true)) { R.save(clone(R.list()).filter((x) => x.id !== id)); App.render(); }
  };
})();
