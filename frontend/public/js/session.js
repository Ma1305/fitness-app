/* Sessions: building, starting, changing, finishing and reopening a workout. Nothing is drawn here. */
(function () {
  const pr = () => App.profile();
  const clone = (o) => JSON.parse(JSON.stringify(o));

  App.bodyweightKg = () => (Store.body.find((b) => b.weightKg) || {}).weightKg || pr().bodyweightKg || null;
  App.programDay = (i) => { const p = pr().program; return p && p.days[i] ? p.days[i] : null; };
  App.deloadActive = () => { const p = pr().program; return !!(p && p.deloadUntil && p.deloadUntil >= Engine.today()); };
  App.fmtBody = (kg) => (kg == null ? '' : `${+Engine.toUser(kg, App.units()).toFixed(1)} ${App.units()}`);
  App.beginnerStartPhase = () => { const p = pr().program; return pr().experience === 'beginner' && p && Engine.weeksBetween(p.weekStart, Engine.today()) < 2; };

  // ---------- numbers as text ----------
  // one set: "35 lb × 10", "BW × 12", "+10 lb × 8", "40 lb help × 8", "45 s"
  App.fmtLoad = (ex, w) => { const bw = Engine.loadType(ex) === 'bodyweight'; if (ex.equipmentNote === 'other') return w ? App.fmtW(w) : ''; if (ex.inverted) return w ? `${App.fmtW(w)} help` : 'no help'; return bw ? (w ? '+' + App.fmtW(w) : 'BW') : w == null ? '' : App.fmtW(w); };
  App.fmtSet = (ex, t) => { const load = App.fmtLoad(ex, t.w); const n = ex.timed ? `${t.sec || '?'} s` : `${t.reps == null ? '?' : t.reps}`; return ex.timed ? (load && load !== 'BW' ? `${load} · ${n}` : n) : load ? `${load} × ${n}` : `${n} reps`; };
  // several sets, saying a weight once: "35 lb × 10, 10, 8" or "85 lb × 7, 70 lb × 8"
  App.fmtSets = (ex, sets) => { const out = []; let last = null; for (const t of sets) { const key = String(t.w || 0); const n = ex.timed ? `${t.sec || '?'} s` : String(t.reps == null ? '?' : t.reps); if (out.length && key === last) out[out.length - 1] += `, ${n}`; else out.push(App.fmtSet(ex, t)); last = key; } return out.join(' · '); };

  // ---------- what to do on an exercise ----------
  // The one place that asks the engine, with everything it should know. opts are extra arguments for Engine.recommend.
  App.recommend = (ex, opts) => Engine.recommend(Object.assign({ ex, sessions: Store.sessions, profile: pr(), bodyKg: App.bodyweightKg(), deload: App.deloadActive(), settings: pr().settings || {} }, opts));
  App.buildSessionExercise = (ex, opts) => {
    const o = opts || {};
    const rec = App.recommend(ex, { readiness: o.readiness, deload: !!o.deload, settings: Object.assign({}, pr().settings || {}, { firstCompound: !!o.firstCompound }), plannedSets: o.plannedSets, excludeSessionId: o.excludeSessionId, date: o.date || undefined });
    const x = { exId: ex.id, name: ex.name, sets: [], note: '', cardio: null, target: { w: rec.weight, reps: rec.reps, targetReps: rec.targetReps, targetSec: rec.targetSec || null, rir: rec.rir, sets: rec.sets, plan: rec.plan.map((p) => ({ w: p.w == null ? null : p.w, reps: p.reps == null ? null : p.reps, sec: p.sec == null ? null : p.sec })), change: rec.change || null, rationale: rec.rationale, isNew: rec.isNew, flags: rec.flags, minutes: rec.minutes || null } };
    if (ex.equipment === 'cardio') {
      const c = ex.cardio || {}, d = c.defaults || {};
      x.cardio = { mode: c.mode || 'other', minutes: o.minutes || d.minutes || rec.minutes || 20, speedKmh: d.speedKmh || null, incline: d.incline || null, distanceKm: null, avgHr: null, rpe: null, intensity: c.intensity || 'moderate', running: /run|interval/.test(ex.id), mets: null, kcal: null, done: false };
      return x;
    }
    for (const w of rec.warmups || []) x.sets.push(Object.assign({}, w));
    x.target.plan.forEach((p) => x.sets.push({ type: 'work', w: p.w, reps: p.reps, sec: p.sec, rir: null, done: false }));
    return x;
  };
  const buildFor = (s, ex, extra) => App.buildSessionExercise(ex, Object.assign({ readiness: s.readiness, deload: s.deload, excludeSessionId: s.id, firstCompound: Engine.isCompound(ex) && !s.exercises.some((x) => Engine.isCompound(Engine.ex(x.exId) || {})), date: s.backdated ? s.date : null }, extra));

  // ---------- the workout in progress ----------
  // L.session is the copy the screen edits; it is saved half a second after the last change, and at once when the app goes to the background.
  // ended: the workout finished or discarded here last. A snapshot from the moment before may still arrive and must not open it again.
  const L = (App.live = { session: null, saveT: null, ended: null });
  // each save is stamped with this phone and the time, so a copy changed later on another device is taken over instead of overwritten
  let DEVICE = ''; try { DEVICE = localStorage.getItem('device') || Math.random().toString(36).slice(2, 10); localStorage.setItem('device', DEVICE); } catch (e) { /* storage blocked */ }
  // second copy outside the database, written synchronously: recover() puts it back when the database lost a write
  const stamp = (s) => { s.by = DEVICE; s.savedAt = Date.now(); try { localStorage.setItem('draft', JSON.stringify(s)); } catch (e) { /* full or blocked */ } };
  const dropDraft = () => { try { localStorage.removeItem('draft'); } catch (e) { /* ignore */ } };
  L.load = (s) => { L.session = clone(s); L.ended = null; };
  // the list everyone reads is updated at once; the database confirms a moment later
  const put = (s) => { stamp(s); Store.sessions = [clone(s)].concat(Store.sessions.filter((x) => x.id !== s.id)).sort(Store.newestFirst); Store.saveSession(s); };
  L.now = () => { clearTimeout(L.saveT); L.saveT = null; if (L.session) put(L.session); };
  L.save = () => { clearTimeout(L.saveT); L.saveT = setTimeout(L.now, 500); };
  L.flush = () => { if (L.saveT) L.now(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) L.flush(); }); window.addEventListener('pagehide', L.flush);
  L.recover = () => {
    let d = null; try { d = JSON.parse(localStorage.getItem('draft') || 'null'); } catch (e) { /* ignore */ }
    if (!d || !d.id || Date.now() - d.savedAt > 7 * 864e5) return; const cur = Store.sessions.find((x) => x.id === d.id); if (cur && (cur.savedAt || 0) >= d.savedAt) return;
    Store.sessions = [d].concat(Store.sessions.filter((x) => x.id !== d.id)); Store.saveSession(d);
  };
  // new data arrived: true when the open workout was replaced or ended from another device and the screen must be drawn again
  L.sync = () => {
    const at = L.session && Store.sessions.find((x) => x.id === L.session.id);
    if (at && at.by && at.by !== DEVICE && (at.savedAt || 0) > (L.session.savedAt || 0)) { clearTimeout(L.saveT); L.saveT = null; if (at.status === 'active') L.load(at); else { L.session = null; UI.timer.stop(); UI.toast('Finished on your other device'); } return true; }
    if (!L.session) { const a = Store.activeSession(); if (a && a.id !== L.ended) { L.load(a); return true; } }
    return false;
  };
  // last sign of life, and whether the workout was simply never finished
  App.lastMove = (s) => Math.max(Date.parse(s.startedAt) || 0, ...(s.exercises || []).flatMap((x) => (x.sets || []).map((t) => (t.done && t.ts ? Date.parse(t.ts) : 0))));
  App.isStale = (s) => !!s && !s.backdated && Date.now() - App.lastMove(s) > 4 * 36e5;

  // ---------- starting ----------
  // dayIndex: program day or null. opts: when, setup { minutes, place, equipment }, cardioOnly + cardioEx, from (a past session to repeat), add (exercise ids)
  App.createSession = (dayIndex, readiness, opts) => {
    const p = pr(), program = p.program, o = opts || {};
    if (Store.activeSession()) { UI.closeAll(); App.go('workout'); UI.toast('Finish this workout first'); return null; }
    const src = o.from || null; if (src && src.dayIndex != null && program && src.programId === program.createdAt) dayIndex = src.dayIndex;
    const day = dayIndex != null ? App.programDay(dayIndex) : null; const when = o.when && o.when.backdated ? o.when : null; const date = when ? when.date : Engine.today();
    const deload = when ? !!(program && program.deloadUntil && program.lastDeloadWeek && date >= program.lastDeloadWeek && date <= program.deloadUntil) : App.deloadActive();
    const s = { id: Store.newId(), date, startedAt: when ? when.startedAt : new Date().toISOString(), endedAt: when ? when.endedAt : null, status: 'active', dayName: src ? src.dayName : day ? day.name : 'Custom session', dayIndex: day ? dayIndex : null, programId: program ? program.createdAt : null, deload, readiness: when ? null : readiness || null, backdated: !!when, approx: !!when, exercises: [], notes: '', units: Engine.units(p), setup: null };
    const add = (ex, extra) => { if (ex) s.exercises.push(buildFor(s, ex, extra)); };
    if (src) for (const x of src.exercises || []) { if (/^From /.test(x.note || '')) continue; const ex = Engine.ex(x.exId); const n = (x.sets || []).filter((t) => t.done && t.type !== 'warm').length; if (ex && (n || x.cardio)) add(ex, { plannedSets: n || undefined, minutes: x.cardio ? x.cardio.minutes : null }); }
    else if (day) {
      let list = day.exercises;
      if (o.setup) {
        const a = Engine.adaptDay(day.exercises, p, { minutes: o.setup.minutes, equipment: o.setup.equipment, pace: Engine.pace(Store.sessions) }); list = a.exercises;
        s.setup = { minutes: o.setup.minutes || null, place: o.setup.place || 'gym', equipment: o.setup.equipment || null, swapped: a.swapped, dropped: a.dropped, trimmed: a.trimmed };
        if (o.setup.place === 'home') s.dayName = day.name + ' (home)'; else if (o.setup.minutes) s.dayName = day.name + ' (short)';
      }
      for (const x of list) add(Engine.ex(x.exId), { plannedSets: App.beginnerStartPhase() ? x.startSets : x.sets, minutes: x.minutes });
    }
    if (o.cardioOnly) { const ex = Engine.ex(o.cardioEx) || Engine.ex('treadmill-walk'); add(ex); s.dayName = ex.name; }
    (o.add || []).forEach((id) => add(Engine.ex(id)));
    App.runHooks(App.sessionHooks.create, s, o);
    put(s); L.load(s); UI.closeAll(); App.go('workout'); return s;
  };
  App.repeatSession = (id) => { const s = Store.sessions.find((x) => x.id === id); if (s) App.createSession(null, null, { from: s }); };

  // ---------- changing ----------
  // Adds to the workout in progress, or starts a new one with these exercises. Returns the index of the first one added.
  App.addToWorkout = (ids) => {
    const a = Store.activeSession(); if (!a) { App.createSession(null, null, { add: ids }); return 0; }
    if (!L.session || L.session.id !== a.id) L.load(a); const s = L.session, at = s.exercises.length;
    ids.forEach((id) => { const ex = Engine.ex(id); if (ex) s.exercises.push(buildFor(s, ex)); }); L.now(); return at;
  };
  // Replaces an exercise. Sets already done stay with the old one, and the new one gets the rest. Returns the index of the new exercise.
  App.swapInWorkout = (i, exId) => {
    const s = L.session, old = s.exercises[i], ex = Engine.ex(exId); if (!old || !ex) return i; const work = old.sets.filter((t) => t.type !== 'warm'), done = work.filter((t) => t.done);
    const x = buildFor(s, ex, { firstCompound: i === 0 && !done.length }); const want = Math.max(1, work.length - done.length);
    if (!x.cardio) { const plan = x.sets.filter((t) => t.type !== 'warm'); while (plan.length < want) { const extra = Object.assign({}, plan[plan.length - 1]); plan.push(extra); x.sets.push(extra); } plan.slice(want).forEach((t) => x.sets.splice(x.sets.indexOf(t), 1)); x.target.sets = want; }
    if (done.length) { old.sets = old.sets.filter((t) => t.done); s.exercises.splice(i + 1, 0, x); L.now(); return i + 1; }
    s.exercises[i] = x; L.now(); return i;
  };

  // ---------- finishing ----------
  const worked = (x) => (x.cardio ? !!x.cardio.done : (x.sets || []).some((t) => t.done && t.type !== 'warm'));
  App.hasWork = (s) => s.exercises.some(worked) || !!(s.routine && !s.routine.skipped && (s.routine.done || s.routine.roundsDone > 0));
  // sets with numbers the owner typed but never ticked: Finish asks about these instead of dropping them
  App.forgottenSets = (s) => s.exercises.flatMap((x) => { const ex = Engine.ex(x.exId); return (x.sets || []).filter((t) => t.typed && !t.done && t.type !== 'warm' && (ex && ex.timed ? t.sec : t.reps)); });
  App.finishSession = (s) => {
    s.endedAt = s.backdated ? s.endedAt || null : new Date(App.isStale(s) ? App.lastMove(s) + 2 * 6e4 : Date.now()).toISOString(); s.status = 'done';
    App.runHooks(App.sessionHooks.finish, s);
    // only what was done goes into the history
    s.exercises = s.exercises.filter((x) => !x.cardio || x.cardio.done); s.exercises.forEach((x) => { x.sets = (x.sets || []).filter((t) => t.done); delete x.adjust; }); s.exercises = s.exercises.filter((x) => x.cardio || x.sets.length || x.note);
    s.exercises.forEach((x) => x.sets.forEach((t) => { delete t.typed; }));
    s.totals = Engine.sessionTotals(s); const prs = [];
    for (const x of s.exercises) { const ex = Engine.ex(x.exId); if (!ex || x.cardio) continue; const hist = Engine.history(Store.sessions, ex.id, s.id, s.backdated ? s.date : null); let best = null; for (const t of x.sets) if (Engine.isPR(ex, t, hist) && (!best || Engine.e1rm(t.w, t.reps, 0) > Engine.e1rm(best.w, best.reps, 0))) best = t; if (best) prs.push({ exId: ex.id, name: ex.name, w: best.w == null ? null : best.w, reps: best.reps == null ? null : best.reps }); }
    s.totals.prs = prs; s.dayName = Engine.sessionName(s);
    put(s); L.ended = s.id; if (L.session && L.session.id === s.id) { clearTimeout(L.saveT); L.saveT = null; L.session = null; } UI.timer.stop(); return s;
  };
  // what each exercise of a session will ask for next time: [{ ex, did: [sets], rec }]
  App.nextTime = (s) => (s.exercises || []).filter((x) => !x.cardio && !/^From /.test(x.note || '')).map((x) => { const ex = Engine.ex(x.exId); const did = (x.sets || []).filter((t) => t.done && t.type !== 'warm'); return ex && did.length ? { ex, did, rec: App.recommend(ex, { plannedSets: did.length, date: Engine.addDays(s.date > Engine.today() ? s.date : Engine.today(), 1) }) } : null; }).filter(Boolean);
  App.discardSession = (id) => { L.ended = id; if (L.session && L.session.id === id) { clearTimeout(L.saveT); L.saveT = null; L.session = null; } UI.timer.stop(); dropDraft(); Store.sessions = Store.sessions.filter((x) => x.id !== id); Store.deleteSession(id); };
  // Opens a finished workout again. One from another time of day no longer runs a clock.
  App.reopenSession = (id) => {
    const src = Store.sessions.find((x) => x.id === id); if (!src || src.kind === 'activity') return; if (Store.activeSession()) { UI.toast('Finish the workout in progress first'); return; }
    const s = clone(src); s.status = 'active'; if (!s.backdated && Date.now() - Date.parse(s.endedAt || s.startedAt) > 2 * 36e5) s.backdated = true; if (!s.backdated) s.endedAt = null; delete s.totals;
    s.exercises.forEach((x) => { x.sets = x.sets || []; }); put(s); L.load(s); UI.closeAll(); App.go('workout');
  };
  App.deleteSession = (id) => { const s = Store.sessions.find((x) => x.id === id); if (!s) return; Store.sessions = Store.sessions.filter((x) => x.id !== id); Store.deleteSession(id); try { if ((JSON.parse(localStorage.getItem('draft') || 'null') || {}).id === id) dropDraft(); } catch (e) { /* ignore */ } App.refresh(); UI.toast('Workout deleted', '', { label: 'Undo', run: () => { Store.saveSession(s); } }); };
})();
