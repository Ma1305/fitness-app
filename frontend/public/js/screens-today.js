/* Today screen: next session, readiness check-in, session creation. */
(function () {
  const h = UI.h;
  const T = (App.screens.today = {});

  App.programDay = (i) => { const p = App.profile().program; return p && p.days[i] ? p.days[i] : null; };
  App.deloadActive = () => { const p = App.profile().program; return !!(p && p.deloadUntil && p.deloadUntil >= Engine.today()); };
  App.beginnerStartPhase = () => { const pr = App.profile(); const p = pr.program; return pr.experience === 'beginner' && p && Engine.weeksBetween(p.weekStart, Engine.today()) < 2; };

  T.render = () => {
    const pr = App.profile(); const program = pr.program; const sessions = Store.sessions;
    const active = Store.activeSession();
    const st = Engine.streaks(sessions, program);
    const wk = Engine.weekStart(new Date());
    const cardio = Engine.cardioMinutesWeek(sessions, wk);
    const deloadDue = Engine.deloadDue(program, sessions, pr) && !App.deloadActive();
    const nextIdx = Engine.nextDayIndex(program, sessions);
    const day = App.programDay(nextIdx);
    const hour = new Date().getHours(); const greet = hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening';
    let hero = '';
    if (active) {
      const tot = Engine.sessionTotals(active);
      const when = active.backdated ? `Logged later · ${UI.fmtDate(active.date)}` : `Started ${new Date(active.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
      hero = `<div class="hero"><div class="eyebrow">In progress</div><div class="name">${h(active.dayName || 'Workout')}<small>${when} · ${tot.sets} sets logged</small></div><button class="btn primary big full" data-action="resume-workout">${UI.icon('play')} Resume workout</button></div>`;
    } else if (day) {
      const preview = day.exercises.slice(0, 7).map((x) => {
        const ex = Engine.ex(x.exId); if (!ex) return '';
        const rec = Engine.recommend({ ex, sessions, profile: pr, plannedSets: App.beginnerStartPhase() ? x.startSets : x.sets, deload: App.deloadActive(), settings: {} });
        let v;
        if (ex.equipment === 'cardio') v = `${x.minutes || rec.minutes} min${x.optional ? ' · optional' : ''}`;
        else if (rec.isNew) v = 'first time';
        else if (ex.timed) v = `${rec.sets} × ${rec.targetSec}s`;
        else v = `${Engine.loadType(ex) === 'bodyweight' && !rec.weight ? 'BW' : App.fmtW(rec.weight)} × ${rec.sets}×${rec.targetReps}${rec.reps ? '–' + rec.reps[1] : ''}`;
        return `<div class="r"><span>${h(ex.name)}</span><span class="v ${rec.isNew && ex.equipment !== 'cardio' ? 'new' : ''}">${v}</span></div>`;
      }).join('');
      hero = `<div class="hero"><div class="eyebrow">Next up${App.deloadActive() ? ' · deload week' : ''}</div><div class="name">${h(day.name)}<small>${day.exercises.length} exercises · about ${Engine.estimateMinutes(day.exercises, pr.settings, pr)} min${Engine.dayCardioMinutes(day.exercises) ? ' + ' + Engine.dayCardioMinutes(day.exercises) + ' min cardio' : ''}</small></div><div class="preview">${preview}</div>
        <button class="btn primary big full" data-action="start-workout" data-day="${nextIdx}">${UI.icon('play')} Start workout</button></div>`;
    } else hero = `<div class="hero"><div class="name">No program yet</div><button class="btn primary" data-action="edit-profile">Set up your program</button></div>`;

    const tiles = active ? [] : [['pick-day', 'calendar', 'Other day'], ['start-cardio', 'heart', 'Cardio'], ['start-custom', 'blank', 'Blank'], ['log-past', 'rewind', 'Log past']];
    const quick = `<div class="quick">${tiles.concat(App.todayActions.map((a) => [a.action, a.icon || 'ball', a.label])).map(([act, icon, label]) => `<button data-action="${h(act)}"><i>${UI.icon(icon)}</i>${h(label)}</button>`).join('')}</div>`;

    const today = Engine.today();
    const dayKind = (ymd) => {
      let lift = false, cardioDay = false;
      for (const s of sessions) {
        if (s.status !== 'done' || s.date !== ymd) continue;
        const t = s.totals || Engine.sessionTotals(s);
        if (t.cardioMin > 0) cardioDay = true;
        if (s.kind !== 'activity' && (t.sets > 0 || !t.cardioMin)) lift = true;
      }
      return lift && cardioDay ? 'both' : lift ? 'lift' : cardioDay ? 'cardio' : '';
    };
    const week = Array.from({ length: 7 }, (_, i) => {
      const ymd = Engine.addDays(wk, i); const kind = dayKind(ymd);
      const name = Engine.parse(ymd).toLocaleDateString(undefined, { weekday: 'narrow' });
      return `<div class="d ${kind} ${ymd === today ? 'today' : ''} ${ymd > today ? 'future' : ''}" aria-label="${UI.fmtDate(ymd)}${kind ? ', ' + (kind === 'both' ? 'lifting and cardio' : kind === 'lift' ? 'lifting' : 'cardio') : ''}"><i>${kind ? UI.icon('check') : ''}</i>${name}</div>`;
    }).join('');
    let install = '';
    try { if (UI.isIOS && !UI.standalone() && !localStorage.getItem('installHint')) install = `<div class="banner info">${UI.icon('share')}<div><b>Put it on your Home Screen.</b> Tap Share, then “Add to Home Screen”. It opens full screen like an app.</div><button class="close" data-action="install-dismiss" aria-label="Dismiss">${UI.icon('x')}</button></div>`; } catch (e) { /* storage blocked */ }

    const bw = Store.body[0];
    return `<div class="topbar"><div><div class="eyebrow">${greet}, ${h(pr.name || 'there')}</div><h1>Today</h1></div><div class="small muted">${new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}${Store.online ? '' : ' · <span class="offline-dot"></span>offline'}</div></div>
      ${install}
      ${deloadDue ? `<div class="banner warn"><div><b>Deload week suggested.</b> ${pr.experience === 'adaptive' ? 'Two or more lifts have stalled.' : `You are ${Engine.DEFAULTS.deloadEveryWeeks} weeks in.`} Same exercises, half the sets, 10% lighter, and stop 4 reps short of failure. It manages fatigue rather than adding gains.<div class="row" style="margin-top:8px"><button class="btn sm" data-action="deload-start">Start deload week</button><button class="btn ghost sm" data-action="deload-skip">Not this week</button></div></div></div>` : ''}
      ${hero}
      ${quick}
      <div class="card"><div class="card-title"><h3>This week</h3><span class="legend" style="margin:0"><span><i style="background:var(--accent);border-radius:50%"></i>lifting</span><span><i style="background:var(--s3);border-radius:50%"></i>cardio</span></span></div>
        <div class="week">${week}</div>
        <div class="stat-row">
          <div class="stat"><div class="v">${st.thisWeek}<small>/ ${st.planned}</small></div><div class="l">sessions</div></div>
          <div class="stat"><div class="v">${st.weekStreak}<small>wk</small></div><div class="l">full-week streak</div></div>
          <div class="stat"><div class="v">${cardio.equivalent}<small>/ ${Engine.DEFAULTS.cardioWeeklyMinutes}</small></div><div class="l">cardio min (vigorous ×2)</div></div>
        </div>
        <details class="acc" style="margin-top:14px;padding-bottom:0"><summary>Cardio plan${program && program.cardio ? ` · ${program.cardio.sessions} × ${program.cardio.minutes} min` : ''}</summary><p class="small muted" style="margin:8px 0 0">${h(Engine.cardioPlan(pr).text)} Lift first when both land on the same day.</p></details></div>
      <div class="card flush list"><button class="list-item" data-action="log-body"><span class="li-icon" style="--c:var(--good)">${UI.icon('body')}</span><div class="grow"><div class="title">Body weight</div><div class="sub">${bw ? `${App.fmtW(bw.weightKg)} on ${UI.fmtDate(bw.date)}` : 'Log it whenever you like; it is never tied to a session.'}</div></div>${UI.icon('chev')}</button></div>`;
  };

  // ----- actions -----
  App.actions['resume-workout'] = () => App.go('workout');
  App.actions['install-dismiss'] = () => { try { localStorage.setItem('installHint', '1'); } catch (e) { /* ignore */ } App.render(); };
  App.actions['edit-profile'] = () => App.showOnboarding(Store.profile);
  App.actions['log-body'] = () => App.go('more', { view: 'body', add: true });
  App.daySheet = (past) => {
    const p = App.profile().program; if (!p) return;
    const pa = past ? ' data-past="1"' : '';
    const extra = past ? `<button class="list-item" data-action="start-cardio"${pa}><div class="grow"><div class="title">Cardio</div><div class="sub">Treadmill, bike, rower and more</div></div></button><button class="list-item" data-action="start-workout" data-day=""${pa}><div class="grow"><div class="title">Blank session</div><div class="sub">Add exercises yourself</div></div></button>` : '';
    UI.sheet(`<h2>${past ? 'What did you do?' : 'Which day?'}</h2>${past ? '<p class="small muted">Pick the session, then set when it happened. Rough numbers are fine.</p>' : ''}<div class="list card flush">${p.days.map((d, i) => `<button class="list-item" data-action="start-workout" data-day="${i}"${pa}><div class="grow"><div class="title">${h(d.name)}</div><div class="sub">${d.exercises.map((x) => (Engine.ex(x.exId) || {}).name).filter(Boolean).join(', ')}</div></div></button>`).join('')}${extra}</div>`);
  };
  App.actions['pick-day'] = () => App.daySheet(false);
  App.actions['log-past'] = () => App.daySheet(true);
  App.actions['deload-start'] = () => { const p = App.profile().program; const wk = Engine.weekStart(new Date()); Store.saveProfile({ program: Object.assign({}, p, { deloadUntil: Engine.addDays(wk, 6), lastDeloadWeek: wk }) }); UI.toast('Deload week on'); };
  App.actions['deload-skip'] = () => { const p = App.profile().program; Store.saveProfile({ program: Object.assign({}, p, { skipDeloadWeek: Engine.weekStart(new Date()) }) }); };
  App.actions['start-workout'] = (b) => { UI.closeSheet(); App.readinessSheet(b.dataset.day === '' ? null : +b.dataset.day, { earlier: !!b.dataset.past }); };
  App.actions['start-cardio'] = (b) => {
    const list = App.allExercises().filter((e) => e.equipment === 'cardio' && Engine.equipmentOk(e, App.profile()));
    UI.sheet(`<h2>Cardio session</h2>${App.whenFields('cw-when', { earlier: !!(b && b.dataset.past), minutes: 30, askDuration: false })}<p class="small muted">Pick what you did or are doing; you can add more inside the session.</p><div class="list card flush">${list.map((e) => `<button class="list-item" data-action="start-cardio-ex" data-ex="${e.id}"><img class="thumb" src="${UI.exImg(e, 0)}" alt=""><div class="grow"><div class="title">${h(e.name)}</div><div class="sub">${e.cardio ? e.cardio.intensity + ' · ' + (e.cardio.defaults.minutes || 20) + ' min default' : ''}</div></div></button>`).join('')}</div>`);
    App.bindWhen('cw-when');
  };
  App.actions['start-cardio-ex'] = (b) => { const when = App.readWhen('cw-when'); UI.closeSheet(); App.createSession(null, null, { cardioOnly: true, cardioEx: b.dataset.ex, when }); };
  App.actions['start-custom'] = () => App.createSession(null, null, { blank: true });

  const EQUIP_CHIPS = [['barbell', 'Barbell'], ['dumbbell', 'Dumbbells'], ['machine', 'Machines'], ['cable', 'Cables'], ['bodyweight', 'Pull-up bar / dip station'], ['cardio', 'Treadmill / cardio']];
  App.readinessSheet = (dayIndex, opts) => {
    const pr = App.profile(); const st = pr.settings || {}; const o = opts || {};
    const blank = dayIndex == null;
    const r = { sleep: 'good', soreness: 'none', energy: 'ok' };
    const planned = +pr.sessionMinutes || 60;
    const setup = { minutes: null, place: 'gym', equipment: null };
    const timeOpts = [[null, 'Planned']].concat([90, 60, 45, 30].filter((m) => m < planned).map((m) => [m, m + ' min']));
    const opt = (k, vals) => `<div class="seg" data-rd="${k}">${vals.map(([v, l]) => `<button type="button" class="${r[k] === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>`;
    UI.sheet(`<h2>${o.earlier ? 'Log a past session' : 'Before you start'}</h2>
      ${App.whenFields('rd-when', { earlier: !!o.earlier, minutes: planned })}
      <div class="${blank ? 'hidden' : ''}"><div class="eyebrow" style="margin-bottom:6px">Setup</div>
      <div class="field"><label>Time available</label><div class="seg" id="su-time">${timeOpts.map(([v, l]) => `<button type="button" class="${v === null ? 'on' : ''}" data-v="${v === null ? '' : v}">${l}</button>`).join('')}</div></div>
      <div class="field"><label>Where</label><div class="seg" id="su-place">${[['gym', 'My gym'], ['home', 'Home'], ['pick', 'Pick equipment']].map(([v, l]) => `<button type="button" class="${v === 'gym' ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
        <div class="chips hidden" id="su-eq" style="margin-top:8px">${EQUIP_CHIPS.map(([k, t]) => `<button type="button" class="chip" data-v="${k}">${t}</button>`).join('')}</div>
        <div class="help hidden" id="su-help">Floor exercises (push-ups, squats, planks) are always available. Missing exercises get swapped for the closest match, or dropped if there is none.</div></div></div>
      <div id="rd-checkin" class="${o.earlier ? 'hidden' : ''}"><div class="eyebrow" style="margin:10px 0 6px">Quick check-in</div><p class="small muted">Only real fatigue changes the plan; one bad night does not.</p>
      <div class="field"><label>Sleep, last two nights</label>${opt('sleep', [['good', 'Good'], ['ok', 'One bad night'], ['poor', 'Under 6h both'], ['none', 'Almost none']])}</div>
      <div class="field"><label>Soreness in today's muscles</label>${opt('soreness', [['none', 'None'], ['mild', 'Mild'], ['sore', 'Sore'], ['very', 'Very sore']])}</div>
      <div class="field"><label>Energy / motivation</label>${opt('energy', [['high', 'High'], ['ok', 'OK'], ['low', 'Low']])}</div></div>
      <div class="grid2"><button class="btn ghost ${o.earlier ? 'hidden' : ''}" id="rd-skip">Skip check-in</button><button class="btn primary" id="rd-go">${o.earlier ? 'Log it' : 'Start'}</button></div>`);
    App.bindWhen('rd-when', (earlier) => { UI.el('rd-checkin').classList.toggle('hidden', earlier); UI.el('rd-skip').classList.toggle('hidden', earlier); UI.el('rd-go').textContent = earlier ? 'Log it' : 'Start'; });
    UI.qa('[data-rd]').forEach((seg) => seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; r[seg.dataset.rd] = b.dataset.v; UI.qa('button', seg).forEach((x) => x.classList.toggle('on', x === b)); }));
    const eqBox = UI.el('su-eq'); const help = UI.el('su-help');
    const setEq = (list) => { setup.equipment = list; UI.qa('.chip', eqBox).forEach((c) => c.classList.toggle('on', list.includes(c.dataset.v))); };
    UI.el('su-time').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; setup.minutes = b.dataset.v ? +b.dataset.v : null; UI.qa('button', UI.el('su-time')).forEach((x) => x.classList.toggle('on', x === b)); });
    UI.el('su-place').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; setup.place = b.dataset.v; UI.qa('button', UI.el('su-place')).forEach((x) => x.classList.toggle('on', x === b));
      const show = setup.place !== 'gym'; eqBox.classList.toggle('hidden', !show); help.classList.toggle('hidden', !show);
      if (setup.place === 'home') setEq((st.homeEquipment || ['dumbbell']).slice()); else if (setup.place === 'pick') setEq((pr.equipment || []).slice()); else setup.equipment = null; });
    eqBox.addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (!c) return; const list = (setup.equipment || []).slice(); const i = list.indexOf(c.dataset.v); if (i >= 0) list.splice(i, 1); else list.push(c.dataset.v); setEq(list); });
    const go = (readiness) => {
      const when = App.readWhen('rd-when'); UI.closeSheet();
      if (setup.place === 'home' && setup.equipment) Store.saveProfile({ settings: Object.assign({}, st, { homeEquipment: setup.equipment }) });
      App.createSession(dayIndex, when.backdated ? null : readiness, { setup: blank || (setup.place === 'gym' && !setup.minutes) ? null : setup, blank, when });
    };
    UI.el('rd-skip').addEventListener('click', () => go(null));
    UI.el('rd-go').addEventListener('click', () => go(r));
  };

  // Build a session exercise entry from an exercise + recommendation
  App.buildSessionExercise = (ex, opts) => {
    const pr = App.profile(); const o = opts || {};
    const settings = Object.assign({}, pr.settings || {}, { firstCompound: !!o.firstCompound });
    const rec = Engine.recommend({ ex, sessions: Store.sessions, profile: pr, readiness: o.readiness, deload: !!o.deload, settings, plannedSets: o.plannedSets, excludeSessionId: o.excludeSessionId, date: o.date || undefined });
    const entry = { exId: ex.id, name: ex.name, sets: [], note: '', cardio: null, target: { w: rec.weight, reps: rec.reps, targetReps: rec.targetReps, targetSec: rec.targetSec || null, rir: rec.rir, sets: rec.sets, rationale: rec.rationale, isNew: rec.isNew, flags: rec.flags, minutes: rec.minutes || null } };
    if (ex.equipment === 'cardio') {
      const d = (ex.cardio && ex.cardio.defaults) || {};
      entry.cardio = { mode: ex.cardio.mode, minutes: o.minutes || rec.minutes || d.minutes || 20, speedKmh: d.speedKmh || null, incline: d.incline || null, distanceKm: null, avgHr: null, rpe: null, intensity: ex.cardio.intensity, running: /run|interval/.test(ex.id), mets: null, kcal: null, done: false };
      return entry;
    }
    for (const w of rec.warmups || []) entry.sets.push(Object.assign({}, w));
    for (let i = 0; i < rec.sets; i++) entry.sets.push({ type: 'work', w: rec.weight, reps: ex.timed ? null : rec.targetReps, sec: ex.timed ? rec.targetSec : null, rir: null, done: false });
    return entry;
  };

  App.createSession = (dayIndex, readiness, opts) => {
    const pr = App.profile(); const program = pr.program; const o = opts || {};
    if (Store.activeSession()) { App.go('workout'); return; }
    const day = dayIndex != null ? App.programDay(dayIndex) : null;
    const when = o.when && o.when.backdated ? o.when : null;
    const date = when ? when.date : Engine.today();
    const deload = when ? !!(program && program.deloadUntil && program.lastDeloadWeek && date >= program.lastDeloadWeek && date <= program.deloadUntil) : App.deloadActive();
    const s = { id: Store.newId(), date, startedAt: when ? when.startedAt : new Date().toISOString(), endedAt: when ? when.endedAt : null, status: 'active', dayName: day ? day.name : o.cardioOnly ? 'Cardio' : 'Custom session', dayIndex: day ? dayIndex : null, programId: program ? program.createdAt : null, deload, readiness: when ? null : readiness || null, backdated: !!when, approx: !!when, exercises: [], notes: '', units: Engine.units(pr), setup: null };
    const recDate = when ? date : null;
    if (day) {
      let list = day.exercises;
      if (o.setup) {
        const a = Engine.adaptDay(day.exercises, pr, { minutes: o.setup.minutes, equipment: o.setup.equipment });
        list = a.exercises;
        s.setup = { minutes: o.setup.minutes, place: o.setup.place, equipment: o.setup.equipment, swapped: a.swapped, dropped: a.dropped, trimmed: a.trimmed };
        if (o.setup.place === 'home') s.dayName = day.name + ' (home)';
        else if (o.setup.minutes) s.dayName = day.name + ' (short)';
      }
      let firstCompoundSeen = false;
      for (const x of list) {
        const ex = Engine.ex(x.exId); if (!ex) continue;
        const first = !firstCompoundSeen && Engine.isCompound(ex); if (first) firstCompoundSeen = true;
        s.exercises.push(App.buildSessionExercise(ex, { readiness, deload, plannedSets: App.beginnerStartPhase() ? x.startSets : x.sets, firstCompound: first, minutes: x.minutes, date: recDate }));
      }
    }
    if (o.cardioOnly) { const ex = Engine.ex(o.cardioEx || 'treadmill-walk') || Engine.ex('treadmill-walk'); s.exercises.push(App.buildSessionExercise(ex, { date: recDate })); s.dayName = ex.name; }
    App.runHooks(App.sessionHooks.create, s, o);
    Store.saveSession(s);
    App.screens.workout.load(s);
    App.go('workout');
  };
})();
