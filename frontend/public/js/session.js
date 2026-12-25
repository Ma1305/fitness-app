/* Sessions: building, starting, changing, finishing and reopening a workout. Nothing is drawn here. */
(function () {
  const pr = () => App.profile();
  const clone = (o) => JSON.parse(JSON.stringify(o));

  App.bodyweightKg = () => (Store.body.find((b) => b.weightKg) || {}).weightKg || pr().bodyweightKg || null;
  App.programDay = (i) => { const p = pr().program; return p && p.days[i] ? p.days[i] : null; };
  App.deloadActive = (date) => { const p = pr().program; return !!(p && p.deloadUntil && p.deloadUntil >= (date || Engine.today())); };
  // An easy week starts the day he asks for it and lasts seven days, whatever the calendar says. Returns the program fields to store.
  App.easyWeek = (on) => (on ? { deloadUntil: Engine.addDays(Engine.today(), Engine.DEFAULTS.deloadDays - 1), deloadFrom: Engine.today(), lastDeloadWeek: Engine.weekStart(new Date()) } : { deloadUntil: null });
  // the owner lifts in pounds but weighs himself in kg, whatever the unit of the weights is
  App.fmtBody = (kg) => (kg == null ? '' : `${+kg.toFixed(1)} kg`);
  App.beginnerStartPhase = () => { const p = pr().program; return pr().experience === 'beginner' && p && Engine.weeksBetween(p.weekStart, Engine.today()) < 2; };

  // ---------- numbers as text ----------
  // one set: "35 lb × 10", "12 reps", "+10 lb × 8", "40 lb help × 8", "45 s"
  App.fmtLoad = (ex, w) => { const bw = Engine.loadType(ex) === 'bodyweight'; if (ex.equipmentNote === 'other') return w ? App.fmtW(w) : ''; if (ex.inverted) return w ? `${App.fmtW(w)} help` : 'no help'; return bw ? (w ? '+' + App.fmtW(w) : 'BW') : w == null ? '' : App.fmtW(w); };
  App.fmtSet = (ex, t) => App.fmtSets(ex, [t]);
  // several sets, saying a weight once: "35 lb × 10, 10, 8", "12, 11, 10 reps" or "85 lb × 7 · 70 lb × 8"
  App.fmtSets = (ex, sets) => {
    const runs = []; for (const t of sets) { const r = runs[runs.length - 1]; if (r && (r[0].w || 0) === (t.w || 0)) r.push(t); else runs.push([t]); }
    // an own exercise can be switched between reps and seconds: older sets keep the number they have
    return runs.map((r) => { const load = App.fmtLoad(ex, r[0].w), bare = !load || load === 'BW', timed = r.some((t) => t.sec) ? !!ex.timed || r.every((t) => t.reps == null) : !!ex.timed && r.every((t) => t.reps == null), n = r.map((t) => (timed ? t.sec : t.reps) || '?').join(', '); return timed ? `${bare ? '' : `${load} · `}${n} s` : bare ? `${n} ${n === '1' ? 'rep' : 'reps'}` : `${load} × ${n}`; }).join(' · ');
  };

  // ---------- what to do on an exercise ----------
  // The one place that asks the engine, with everything it should know. opts are extra arguments for Engine.recommend.
  App.recommend = (ex, opts) => Engine.recommend(Object.assign({ ex, sessions: Store.sessions, profile: pr(), bodyKg: App.bodyweightKg(), deload: App.deloadActive(opts && opts.date), settings: pr().settings || {} }, opts));
  // What an exercise will ask for the next time: some days from now, so today's sport, sleep and easy week say nothing about it, with the sets the plan has for it.
  App.recommendNext = (ex, opts) => { const p = pr().program, x = p && p.days.flatMap((d) => d.exercises).find((q) => q.exId === ex.id); return App.recommend(ex, Object.assign({ preview: true, plannedSets: x ? x.sets : undefined, date: Engine.addDays(Engine.today(), 3) }, opts)); };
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
  // the browser this copy of the app lives in: only the one that finished a workout learns from it (App.learn), another one may still hold an old plan
  App.phone = (() => { try { const k = localStorage.getItem('phone') || Store.newId(); localStorage.setItem('phone', k); return k; } catch (e) { return null; } })();
  const L = (App.live = { session: null, saveT: null, ended: null, kept: true });
  // each save is stamped with its time and the open copy of the app it came from (two tabs of one browser are two copies too), so a newer one from elsewhere is taken over instead of overwritten
  const DEVICE = Math.random().toString(36).slice(2, 10);
  // Second copy outside the database, written synchronously, of every workout the server has not confirmed yet: recover() puts them back when the database lost a write. L.kept: whether the last one could be written.
  const drafts = () => { try { const one = JSON.parse(localStorage.getItem('draft') || 'null'), all = JSON.parse(localStorage.getItem('drafts') || '{}'); if (one && one.id && !all[one.id]) all[one.id] = one; return all; } catch (e) { return {}; } }; // 'draft': the single copy of version 12 to 14
  const writeDrafts = (all) => { try { localStorage.setItem('drafts', JSON.stringify(all)); localStorage.removeItem('draft'); return true; } catch (e) { return false; } };
  const lost = new Map(); // workouts the second copy had no room for: they go along with the next one that fits, and are saved again when he is back in the app
  const dropDraft = (id, savedAt) => { const l = lost.get(id); if (l && (!savedAt || l.savedAt === savedAt)) lost.delete(id); const all = drafts(); if (!all[id] || (savedAt && all[id].savedAt !== savedAt)) return; delete all[id]; writeDrafts(all); };
  const stamp = (s) => { s.by = DEVICE; s.savedAt = Date.now(); const all = Object.assign(drafts(), Object.fromEntries(lost)); all[s.id] = s; Object.keys(all).sort((a, b) => all[b].savedAt - all[a].savedAt).slice(6).forEach((k) => delete all[k]); L.kept = writeDrafts(all); if (L.kept) lost.clear(); else lost.set(s.id, clone(s)); };
  L.load = (s) => { L.session = clone(s); L.ended = null; };
  // the list everyone reads is updated at once; the database confirms a moment later
  const put = (s) => { stamp(s); const { id, savedAt } = s; Store.sessions = [clone(s)].concat(Store.sessions.filter((x) => x.id !== id)).sort(Store.newestFirst); Store.saveSession(s).then((ok) => { if (ok) dropDraft(id, savedAt); }); };
  L.now = () => { clearTimeout(L.saveT); L.saveT = null; if (L.session) put(L.session); };
  L.save = () => { clearTimeout(L.saveT); L.saveT = setTimeout(L.now, 500); };
  L.flush = () => { if (L.saveT) L.now(); };
  // back in the app after a save that found no room on the phone: try again
  document.addEventListener('visibilitychange', () => { if (document.hidden) L.flush(); else if (!L.kept) { const rest = [...lost.values()].filter((s) => !L.session || s.id !== L.session.id); L.now(); rest.forEach(put); } }); window.addEventListener('pagehide', L.flush);
  L.recover = () => {
    for (const d of Object.values(drafts())) {
      const cur = Store.sessions.find((x) => x.id === d.id); if (cur && (cur.savedAt || 0) >= d.savedAt) { dropDraft(d.id, d.savedAt); continue; }
      Store.sessions = [d].concat(Store.sessions.filter((x) => x.id !== d.id)).sort(Store.newestFirst); if (Store.listed) Store.saveSession(d).then((ok) => { if (ok) dropDraft(d.id, d.savedAt); }); // before the list was read nobody knows whether the database has a newer one
    }
  };
  // new data arrived: true when the open workout was replaced or ended from another device and the screen must be drawn again
  L.sync = () => {
    const at = L.session && Store.sessions.find((x) => x.id === L.session.id);
    if (at && at.by && at.by !== DEVICE && (at.savedAt || 0) > (L.session.savedAt || 0)) { clearTimeout(L.saveT); L.saveT = null; const w = App.screens.workout; if (w && w.view) w.view.pad = null; if (at.status === 'active') L.load(at); else { L.ended = at.id; L.session = null; UI.timer.stop(); UI.toast('Finished on your other device'); } return true; }
    if (!L.session) { const a = Store.activeSession(); if (a && a.id !== L.ended) { L.load(a); return true; } }
    return false;
  };
  const LONG = 4 * 36e5; // nobody rests this long between two sets
  // last sign of life, and whether the workout was simply never finished
  App.lastMove = (s) => Math.max(Date.parse(s.startedAt) || 0, ...(s.exercises || []).flatMap((x) => (x.sets || []).map((t) => (t.done && t.ts ? Date.parse(t.ts) : 0))));
  App.isStale = (s) => !!s && !s.backdated && Date.now() - App.lastMove(s) > LONG;

  // A name he gave, or none: one the app worked out itself is worked out again, because the exercises may change.
  const ownName = (s) => (s.dayIndex == null && s.dayName === Engine.sessionName(Object.assign({}, s, { dayName: Engine.GENERIC_NAMES[0] })) ? Engine.GENERIC_NAMES[0] : s.dayName);
  // the exercises of a finished workout with their work sets, one that was done twice only once
  const eachOnce = (s) => { const by = new Map(); for (const x of s.exercises || []) { if (/^From /.test(x.note || '')) continue; const sets = (x.sets || []).filter((t) => t.done && t.type !== 'warm'), one = by.get(x.exId); if (one) one.sets = one.sets.concat(sets); else by.set(x.exId, { exId: x.exId, name: x.name, cardio: x.cardio || null, sets }); } return [...by.values()]; };

  // ---------- starting ----------
  // dayIndex: program day or null. opts: when, setup { minutes, place, equipment }, cardioOnly + cardioEx, from (a past session to repeat), add (exercise ids)
  App.createSession = (dayIndex, readiness, opts) => {
    const p = pr(), program = p.program, o = opts || {};
    if (Store.activeSession()) { UI.closeAll(); L.sync(); App.go('workout'); UI.toast('Finish this workout first'); return null; }
    if (!Store.listed && !Store.sessions.length) { UI.toast('Your workouts are still loading. Try again in a moment.'); return null; } // without them every weight would be a guess
    const src = o.from || null; if (src && src.dayIndex != null && program && src.programId === program.createdAt) dayIndex = src.dayIndex;
    const day = dayIndex != null ? App.programDay(dayIndex) : null; const when = o.when && o.when.backdated ? o.when : null; const date = when ? when.date : Engine.today();
    const from = program && (program.deloadFrom || program.lastDeloadWeek), deload = when ? !!(from && program.deloadUntil && date >= from && date <= program.deloadUntil) : App.deloadActive();
    const s = { id: Store.newId(), date, startedAt: when ? when.startedAt : new Date().toISOString(), endedAt: when ? when.endedAt : null, status: 'active', dayName: src ? ownName(src) : day ? day.name : Engine.GENERIC_NAMES[0], dayIndex: day ? dayIndex : null, programId: program ? program.createdAt : null, deload, readiness: when ? null : readiness || null, backdated: !!when, approx: !!when, exercises: [], notes: '', units: Engine.units(p), setup: null, asked: [] };
    const add = (ex, extra) => { if (ex) s.exercises.push(buildFor(s, ex, extra)); }, gone = [];
    if (src) for (const x of eachOnce(src)) { const ex = Engine.ex(x.exId), n = x.sets.length; if (!ex) gone.push(x.name || 'An exercise'); else if (n || x.cardio) add(ex, { plannedSets: n || undefined, minutes: x.cardio ? x.cardio.minutes : null }); }
    else if (day) {
      // a workout logged afterwards keeps the day as planned; one that starts now leaves out what was done lately
      const u = o.setup || {}, a = App.dayPlan(dayIndex, { minutes: u.minutes, equipment: u.equipment, keep: when ? true : o.keep }), name = (id) => Engine.ex(id).name, other = a.rows.filter((c) => c.to !== c.from);
      if (o.setup || other.length) s.setup = { minutes: u.minutes || null, place: u.place || 'gym', equipment: u.equipment || null, swapped: other.filter((c) => c.on).map((c) => ({ from: name(c.from), to: name(c.to) })), dropped: other.filter((c) => !c.on).map((c) => name(c.from)), trimmed: a.trimmed };
      if (u.place === 'home') s.dayName = day.name + ' (home)'; else if (u.minutes) s.dayName = day.name + ' (short)';
      s.asked = a.list.map((x) => x.exId);
      for (const x of a.list) add(Engine.ex(x.exId), { plannedSets: App.beginnerStartPhase() ? x.startSets : x.sets, minutes: x.minutes });
    }
    if (o.cardioOnly) { const ex = Engine.ex(o.cardioEx) || Engine.ex('treadmill-walk'); add(ex); s.dayName = ex.name; }
    (o.add || []).forEach((id) => add(Engine.ex(id)));
    App.runHooks(App.sessionHooks.create, s, o);
    if (day && !src && App.screens.today.reset) App.screens.today.reset(); // what he chose on Today was for this workout
    put(s); L.load(s); UI.closeAll(); App.go('workout'); if (gone.length) UI.toast(`Left out: ${gone.join(', ')} (deleted)`); return s;
  };
  App.repeatSession = (id) => { const s = Store.sessions.find((x) => x.id === id); if (s) App.createSession(null, null, { from: s }); };

  // ---------- changing ----------
  // A planned exercise he takes out, with what he takes instead, or one he leaves open while he goes on to later ones: the plan learns from it, see App.learn. Going back to the first one forgets it.
  App.passOver = (s, id, to, open) => {
    const via = (s.passed || []).find((q) => q.to === id), from = (s.asked || []).includes(id) ? id : via ? via.id : null; if (!from || (open && from !== id)) return;
    const rest = (s.passed || []).filter((q) => q.id !== from); s.passed = to === from ? rest : rest.concat({ id: from, to: to || null, open: !!open });
  };
  // Adds to the workout in progress, or starts a new one with these exercises. Returns the index of the first one added.
  App.addToWorkout = (ids) => {
    const a = Store.activeSession(); if (!a) { App.createSession(null, null, { add: ids }); return 0; }
    if (!L.session || L.session.id !== a.id) L.load(a); const s = L.session, at = s.exercises.length;
    ids.forEach((id) => { const ex = Engine.ex(id); if (ex) s.exercises.push(buildFor(s, ex)); }); if (s.passed && !s.before) s.passed = s.passed.filter((q) => !ids.includes(q.id)); L.now(); return at; // taken out and put in again: forgotten. In a corrected workout App.learn needs to see it
  };
  // Replaces an exercise. Sets already done stay with the old one, and the new one gets the rest. Returns the index of the new exercise.
  App.swapInWorkout = (i, exId) => {
    const s = L.session, old = s.exercises[i], ex = Engine.ex(exId); if (!old || !ex) return i; const work = old.sets.filter((t) => t.type !== 'warm'), some = work.some((t) => t.done), done = work.filter((t) => t.done || (some && t.typed && (t.reps || t.sec))); // typed but not checked: Finish asks about it
    const x = buildFor(s, ex, { firstCompound: i === 0 && !done.length }); const want = Math.max(1, work.length - done.length);
    if (!x.cardio) { const plan = x.sets.filter((t) => t.type !== 'warm'); while (plan.length < want) { const extra = Object.assign({}, plan[plan.length - 1]); plan.push(extra); x.sets.push(extra); } plan.slice(want).forEach((t) => x.sets.splice(x.sets.indexOf(t), 1)); x.target.sets = want; }
    if (done.length) { old.sets = old.sets.filter((t) => t.done || done.includes(t)); s.exercises.splice(i + 1, 0, x); L.now(); return i + 1; }
    App.passOver(s, old.exId, exId); s.exercises[i] = x; L.now(); return i;
  };

  // ---------- finishing ----------
  const worked = (x) => (x.cardio ? !!x.cardio.done : (x.sets || []).some((t) => t.done && t.type !== 'warm'));
  App.hasWork = (s) => s.exercises.some(worked) || !!(s.routine && !s.routine.skipped && (s.routine.done || s.routine.roundsDone > 0));
  // sets with numbers the owner typed but never ticked: Finish asks about these instead of dropping them
  App.forgottenSets = (s) => s.exercises.flatMap((x) => { const ex = Engine.ex(x.exId); return (x.sets || []).filter((t) => t.typed && !t.done && t.type !== 'warm' && (ex && ex.timed ? t.sec : t.reps)); });
  const TAIL = 45 * 6e4; // more than this (and the cardio he logged) between the last set and Finish means Finish was forgotten
  // Start plus the time he really trained: breaks of more than four hours do not count, so a workout finished at home or days later keeps a normal length. Sets that Finish has just ticked say nothing about time.
  const trainedUntil = (s) => {
    const now = Date.now(), start = Date.parse(s.startedAt) || now, done = s.exercises.flatMap((x) => (x.sets || []).filter((t) => t.done && t.ts).map((t) => Date.parse(t.ts))), marks = done.filter((t) => t > start && t < now - 3000).sort((a, b) => a - b), cardio = s.exercises.reduce((a, x) => a + (x.cardio && x.cardio.done ? x.cardio.minutes || 0 : 0), 0) * 6e4; let sum = 0, last = start;
    marks.concat(now).forEach((t, i) => { const gap = t - last, end = i === marks.length; if (gap <= (end && (i || (cardio && !done.length)) ? TAIL + cardio : LONG)) sum += gap; else if (end) sum += 2 * 6e4 + cardio; last = t; }); return new Date(start + Math.max(sum, cardio)).toISOString();
  };
  App.finishSession = (s) => {
    const was = s.before || null, at = was ? Date.parse(was.endedAt || was.startedAt) : 0; delete s.before; s.status = 'done';
    // Opened again only to correct something: it keeps its time, and counts as live again if it was.
    if (was && !s.exercises.some((x) => (x.sets || []).some((t) => t.done && t.ts && Date.parse(t.ts) > at))) s.endedAt = was.endedAt || null; else if (!s.backdated || (was && !was.backdated)) s.endedAt = trainedUntil(s); else s.endedAt = s.endedAt || null; if (was) s.backdated = !!was.backdated;
    App.runHooks(App.sessionHooks.finish, s);
    // passed over: still open while he went on to later ones
    const end = s.exercises.reduce((a, x, i) => (!x.cardio && !/^From /.test(x.note || '') && worked(x) ? i : a), -1); s.exercises.forEach((x, i) => { if (i < end && !x.cardio && !worked(x)) App.passOver(s, x.exId, null, true); });
    // only what was done goes into the history
    s.exercises = s.exercises.filter((x) => !x.cardio || x.cardio.done); s.exercises.forEach((x) => { x.sets = (x.sets || []).filter((t) => t.done); delete x.adjust; }); s.exercises = s.exercises.filter((x) => x.cardio || x.sets.length || x.note);
    s.exercises.forEach((x) => x.sets.forEach((t) => { delete t.typed; }));
    s.totals = Engine.sessionTotals(s); const prs = [], body = App.bodyweightKg(), until = s.date < Engine.today() ? s.date : null;
    for (const x of s.exercises) { const ex = Engine.ex(x.exId); if (!ex || x.cardio) continue; const hist = Engine.history(Store.sessions, ex.id, s.id, until), power = (t) => Engine.e1rm(Engine.effective(ex, t.w, body), t.reps, 0) || t.reps; let best = null; for (const t of x.sets) if (Engine.isPR(ex, t, hist, body) && (!best || power(t) > power(best))) best = t; if (best && !prs.some((q) => q.exId === ex.id)) prs.push({ exId: ex.id, name: ex.name, w: best.w == null ? null : best.w, reps: best.reps == null ? null : best.reps }); }
    s.totals.prs = prs;
    s.phone = App.phone; put(s); L.ended = s.id; try { App.learn(); } catch (e) { console.error('learn', e); } if (L.session && L.session.id === s.id) { clearTimeout(L.saveT); L.saveT = null; L.session = null; } UI.timer.stop(); return s;
  };
  // what each exercise of a session will ask for next time: [{ ex, did: [sets], rec }]
  App.nextTime = (s) => eachOnce(s).map((x) => { const ex = Engine.ex(x.exId); return ex && !x.cardio && x.sets.length ? { ex, did: x.sets, rec: App.recommendNext(ex) } : null; }).filter(Boolean);
  // Throws the open workout away. One that was finished before and opened again goes back to how it was.
  App.discardSession = (id) => { L.ended = id; if (L.session && L.session.id === id) { clearTimeout(L.saveT); L.saveT = null; L.session = null; } UI.timer.stop(); dropDraft(id); const was = (Store.sessions.find((x) => x.id === id) || {}).before; if (was) { put(clone(was)); UI.toast('Your changes are undone'); return; } Store.sessions = Store.sessions.filter((x) => x.id !== id); Store.deleteSession(id); };
  // Opens a finished workout again and keeps the finished one beside it (before). One from another time of day no longer runs a clock.
  App.reopenSession = (id) => {
    const src = Store.sessions.find((x) => x.id === id); if (!src || src.kind === 'activity') return; if (Store.activeSession()) { UI.toast('Finish the workout in progress first'); return; }
    const s = clone(src); s.before = clone(src); s.dayName = ownName(src); s.status = 'active'; if (!s.backdated && Date.now() - Date.parse(s.endedAt || s.startedAt) > 2 * 36e5) s.backdated = true; if (!s.backdated) s.endedAt = null; delete s.totals;
    s.exercises.forEach((x) => { x.sets = x.sets || []; }); put(s); L.load(s); UI.closeAll(); App.go('workout');
  };
  App.deleteSession = (id) => { const s = Store.sessions.find((x) => x.id === id); if (!s) return; Store.sessions = Store.sessions.filter((x) => x.id !== id); Store.deleteSession(id); dropDraft(id); App.refresh(); UI.toast('Workout deleted', '', { label: 'Undo', run: () => { Store.saveSession(s); } }); };
})();
