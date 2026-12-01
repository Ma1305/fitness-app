/* Workout screen: live logging of an active session. */
(function () {
  const h = UI.h;
  // touched: sets the user typed into this visit, so removing an untouched planned set needs no confirmation
  const W = (App.screens.workout = { session: null, open: new Set(), saveT: null, elapsedIv: null, touched: new WeakSet() });
  const pr = () => App.profile();
  const units = () => App.units();
  const toUser = (kg) => (kg == null ? '' : +Engine.toUser(kg, units()).toFixed(2));
  const fromUser = (v) => (v === '' || v == null || isNaN(+v) ? null : Engine.fromUser(+v, units()));
  const ARROW = { up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>', down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>' };
  const fmtSec = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const plateInfo = (ex, w) => (w && Engine.showPlates(ex, w, pr()) ? Engine.plates(w, pr()) : null);
  const restOn = () => !!(pr().settings || {}).restTimer;
  // A move or re-render replaces every input; blur first so the phone keyboard closes instead of jumping to another card.
  const blurField = () => { const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); };

  W.load = (s) => { W.session = JSON.parse(JSON.stringify(s)); W.open = new Set(); };
  W.onData = () => { if (!W.session) { const a = Store.activeSession(); if (a) { W.load(a); App.render(); } else App.go('today'); } };
  W.save = () => { clearTimeout(W.saveT); W.saveT = setTimeout(() => { if (W.session) Store.saveSession(W.session); }, 500); };
  W.saveNow = () => { clearTimeout(W.saveT); if (W.session) Store.saveSession(W.session); };

  W.render = () => {
    if (!W.session) { const a = Store.activeSession(); if (!a) return `<div class="empty"><div class="display">No active workout</div><button class="btn primary" data-action="go-today">Back to Today</button></div>`; W.load(a); }
    const s = W.session;
    if (!W.open.size) { const i = s.exercises.findIndex((x) => !W.isDone(x)); W.open.add(i >= 0 ? i : 0); }
    const settings = pr().settings || {};
    const cards = s.exercises.map((x, i) => W.renderExercise(x, i, settings)).join('');
    const blocks = App.workoutBlocks.map((fn) => { try { return fn(s) || ''; } catch (e) { console.error('workout block', e); return ''; } }).join('');
    const when = s.backdated ? `Logged later · ${UI.fmtDate(s.date)}, ${new Date(s.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Workout · <span id="elapsed" class="mono">0:00</span>';
    const past = s.backdated ? `<div class="card"><div class="switch"><div><div class="t">I remember the details</div><div class="d">${s.approx ? 'Off: numbers are from memory, so how many reps you had left will not speed up or hold back your progression. Use “Fill as planned” for anything you did as prescribed.' : 'On: reps left on each set count like a live session.'}</div></div><button class="toggle ${s.approx ? '' : 'on'}" data-action="wk-approx" aria-pressed="${!s.approx}" aria-label="I remember the details"></button></div></div>`
      : `<div class="card rest-auto"><div class="switch"><div><div class="t">${UI.icon('timer')} Rest timer after each set</div><div class="d">${restOn() ? 'On: starts when you tick a set.' : 'Off: tap Rest on an exercise to start one.'}</div></div><button class="toggle ${restOn() ? 'on' : ''}" data-action="wk-rest-auto" aria-pressed="${restOn()}" aria-label="Rest timer after each set"></button></div></div>`;
    return `<div class="topbar"><div><div class="eyebrow">${when}</div><h1 style="font-size:1.7rem">${h(s.dayName)}</h1></div>
      <div class="row"><button class="iconbtn" data-action="wk-add" aria-label="Add exercise">${UI.icon('plus')}</button><button class="iconbtn" data-action="wk-menu" aria-label="More">${UI.icon('more')}</button></div></div>
      ${s.deload ? '<div class="banner warn"><b>Deload week:</b> half the sets, lighter loads, leave 4+ reps in the tank.</div>' : ''}
      ${s.setup ? `<details class="banner info" style="display:block"><summary style="cursor:pointer;list-style:none"><b>${s.setup.place === 'home' ? 'Home session' : s.setup.place === 'pick' ? 'Limited equipment' : 'Short session'}${s.setup.minutes ? ` · ${s.setup.minutes} min` : ''}.</b> ${[s.setup.swapped.length ? `${s.setup.swapped.length} swapped` : '', s.setup.dropped.length ? `${s.setup.dropped.length} dropped` : '', s.setup.trimmed ? 'sets trimmed' : ''].filter(Boolean).join(', ') || 'no changes'} · tap for details</summary><div class="small" style="margin-top:6px">${s.setup.swapped.map((w) => `<div>${h(w.from)} → ${h(w.to)}</div>`).join('')}${s.setup.dropped.length ? `<div>Dropped: ${s.setup.dropped.map(h).join(', ')}</div>` : ''}${s.setup.trimmed ? '<div>Compounds kept first. A short session still builds and maintains, just not the full dose.</div>' : ''}</div></details>` : ''}
      ${s.readiness && Engine.readinessAdjust(s.readiness).loadFactor < 1 ? '<div class="banner info">Loads trimmed 5% for today based on your check-in.</div>' : ''}
      ${past}${blocks}
      ${cards || '<div class="empty">No exercises yet. Tap + to add one.</div>'}
      <div class="card"><div class="field" style="margin:0"><label>Session notes</label><textarea class="input" id="wk-notes" placeholder="How did it go?">${h(s.notes || '')}</textarea></div></div>
      <div class="finish-bar"><button class="btn primary big full" data-action="wk-finish">Finish workout</button></div>`;
  };
  W.isDone = (x) => { if (x.cardio) return !!x.cardio.done; const work = x.sets.filter((t) => t.type !== 'warm'); return work.length > 0 && work.every((t) => t.done); };

  W.renderExercise = (x, i, settings) => {
    const ex = Engine.ex(x.exId); if (!ex) return '';
    const open = W.open.has(i); const done = W.isDone(x);
    const t = x.target || {};
    let targetLine = '';
    if (x.cardio) targetLine = `${x.cardio.minutes} min · ${x.cardio.intensity}`;
    else if (ex.timed) targetLine = `${t.sets} × ${t.targetSec || t.reps?.[0]}s`;
    else if (t.isNew) targetLine = `first time · ${t.sets} × ${t.reps ? t.reps[0] + '–' + t.reps[1] : ''} reps`;
    else targetLine = `${Engine.loadType(ex) === 'bodyweight' && !t.w ? 'BW' : App.fmtW(t.w)} × ${t.sets}×${t.targetReps} · leave ${t.rir} in the tank`;
    const workDone = x.sets.filter((s) => s.type !== 'warm' && s.done).length, workAll = x.sets.filter((s) => s.type !== 'warm').length;
    const badge = done ? '<span class="badge done">done</span>' : (workDone ? `<span class="badge">${workDone}/${workAll}</span>` : '');
    let body = '';
    if (open) {
      const why = (t.rationale || []).map((r) => `<div>${h(r)}</div>`).join('');
      const pref = Store.exPref(ex.id);
      const plates = plateInfo(ex, t.w);
      const n = W.session.exercises.length;
      const rest = !W.session.backdated && !x.cardio ? Engine.restFor(ex, pr().settings || {}, pr()) : 0;
      body = `<div class="ex-body">
        <div class="why">${why}${pref.note ? `<div><b>Your note:</b> ${h(pref.note)}</div>` : ''}${t.flags && t.flags.stall ? '<div class="pill pr">stalled</div>' : ''}</div>
        ${plates ? `<div class="small muted" style="margin:2px 0 8px">${UI.barbellSVG(plates)}<div style="text-align:center">${h(UI.plateText(plates))}</div></div>` : ''}
        ${x.cardio ? W.renderCardio(x, i, ex) : W.renderSets(x, i, ex)}
        <div class="set-tools">${x.cardio ? '' : `<button class="btn xs" data-action="wk-add-set" data-i="${i}">${UI.icon('plus')} set</button>`}${rest ? `<button class="btn xs" data-action="wk-rest" data-i="${i}">${UI.icon('timer')} Rest ${fmtSec(rest)}</button>` : ''}${W.session.backdated && !x.cardio && !done ? `<button class="btn xs" data-action="wk-fill" data-i="${i}">${UI.icon('check')} Fill as planned</button>` : ''}<button class="btn xs ghost" data-action="wk-swap" data-i="${i}">${UI.icon('swap')} swap</button><button class="btn xs ghost" data-action="wk-remove" data-i="${i}" aria-label="Remove exercise">${UI.icon('trash')}</button></div>
        ${n > 1 ? `<div class="move-tools"><span class="small muted">Order</span><button class="btn xs ghost" data-action="wk-move" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${ARROW.up} up</button><button class="btn xs ghost" data-action="wk-move" data-i="${i}" data-d="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Move down">${ARROW.down} down</button></div>` : ''}
        <div class="field" style="margin:10px 0 0"><input class="input" data-note="${i}" placeholder="Note for this exercise (seat height, grip…)" value="${h(x.note || '')}"></div>
      </div>`;
    }
    return `<div class="ex-card" data-ex-card="${i}"><div class="ex-head" data-action="wk-toggle" data-i="${i}"><img class="thumb" src="${UI.exImg(ex, 0)}" alt=""><div class="grow"><div class="t">${h(ex.name)}</div><div class="target">${targetLine}</div></div>${badge}<button class="iconbtn ex-info" data-action="wk-info" data-i="${i}" aria-label="How to do ${h(ex.name)}">${UI.icon('info')}</button></div>${body}</div>`;
  };

  W.renderSets = (x, i, ex) => {
    const timed = !!ex.timed; const bw = Engine.loadType(ex) === 'bodyweight';
    const wLabel = bw ? `+${units()}` : ex.inverted ? `assist ${units()}` : units();
    const barIncl = Engine.loadType(ex) === 'barbell' && !ex.fixedBar;
    const hist = W.hist(ex.id);
    const rows = x.sets.map((s, j) => {
      const isPR = s.done && !ex.inverted && Engine.isPR(ex, s, hist);
      const label = s.type === 'warm' ? 'W' : x.sets.slice(0, j + 1).filter((q) => q.type !== 'warm').length;
      return `<div class="set-row ${s.type === 'warm' ? 'warm' : ''} ${s.done ? 'done' : ''} ${isPR ? 'pr' : ''}" data-set="${j}">
        <button class="n" data-action="wk-set-del" data-i="${i}" data-j="${j}" aria-label="Remove ${s.type === 'warm' ? 'warm-up set' : `set ${label}`}">${label}${UI.icon('x')}</button>
        <input class="input num" inputmode="decimal" data-f="w" data-i="${i}" data-j="${j}" value="${s.w == null ? '' : toUser(s.w)}" placeholder="${wLabel}" aria-label="${barIncl ? `weight in ${units()}, bar included` : 'weight'}">
        <input class="input num" inputmode="numeric" data-f="${timed ? 'sec' : 'reps'}" data-i="${i}" data-j="${j}" value="${timed ? (s.sec == null ? '' : s.sec) : (s.reps == null ? '' : s.reps)}" placeholder="${timed ? 'sec' : 'reps'}" aria-label="${timed ? 'seconds' : 'reps'}">
        <select class="input rir" data-f="rir" data-i="${i}" data-j="${j}" aria-label="Reps left in the tank">${['', 0, 1, 2, 3, 4, 5].map((v) => `<option value="${v}" ${String(s.rir == null ? '' : s.rir) === String(v) ? 'selected' : ''}>${v === '' ? 'left?' : `${v}${v === 5 ? '+' : ''} left`}</option>`).join('')}</select>
        <button class="check" data-action="wk-check" data-i="${i}" data-j="${j}" aria-label="Mark set done">${UI.icon('check')}</button></div>`;
    }).join('');
    return `<div class="sets"><div class="set-row head"><div>set</div><div>${barIncl ? `${units()}<span class="hsub">bar incl.</span>` : wLabel}</div><div>${timed ? 'sec' : 'reps'}</div><button class="hbtn" data-action="wk-rir-help">Reps left <span aria-hidden="true">ⓘ</span></button><div></div></div>${rows}</div>`;
  };

  W.renderCardio = (x, i, ex) => {
    const c = x.cardio; const tread = c.mode === 'treadmill';
    const kcal = W.cardioCalc(c);
    const zones = Engine.hrZones(pr().age, pr().restingHr);
    return `<div class="cardio-grid">
      <div class="field"><label>Minutes</label><input class="input num" inputmode="numeric" data-cf="minutes" data-i="${i}" value="${c.minutes || ''}"></div>
      ${tread ? `<div class="field"><label>Speed km/h</label><input class="input num" inputmode="decimal" data-cf="speedKmh" data-i="${i}" value="${c.speedKmh || ''}"></div><div class="field"><label>Incline %</label><input class="input num" inputmode="decimal" data-cf="incline" data-i="${i}" value="${c.incline == null ? '' : c.incline}"></div>` : `<div class="field"><label>Intensity</label><select class="input" data-cf="intensity" data-i="${i}"><option value="moderate" ${c.intensity === 'moderate' ? 'selected' : ''}>Moderate (can talk)</option><option value="vigorous" ${c.intensity === 'vigorous' ? 'selected' : ''}>Vigorous (few words)</option></select></div>`}
      <div class="field"><label>Distance km (optional)</label><input class="input num" inputmode="decimal" data-cf="distanceKm" data-i="${i}" value="${c.distanceKm || ''}"></div>
      <div class="field"><label>Avg HR (optional)</label><input class="input num" inputmode="numeric" data-cf="avgHr" data-i="${i}" value="${c.avgHr || ''}"></div>
      <div class="field"><label>Effort RPE 6–20</label><input class="input num" inputmode="numeric" data-cf="rpe" data-i="${i}" value="${c.rpe || ''}" placeholder="12–13 mod"></div>
    </div>
    <div class="small muted" style="margin-top:8px" id="cardio-calc-${i}">${kcal.text}</div>
    ${zones ? `<div class="tiny faint" style="margin-top:4px">Your zones (${zones.basis}): moderate ${zones.moderate[0]}–${zones.moderate[1]} bpm · vigorous ${zones.vigorous[0]}–${zones.vigorous[1]} bpm · est. max ${zones.max} ±10</div>` : ''}
    <button class="btn ${c.done ? 'good' : 'primary'} full" style="margin-top:10px" data-action="wk-cardio-done" data-i="${i}">${c.done ? '✓ Logged' : 'Mark cardio done'}</button>`;
  };
  W.cardioCalc = (c) => {
    const mets = Engine.cardioMets({ mode: c.mode, speedKmh: c.speedKmh, incline: c.incline, running: c.running, intensity: c.intensity });
    const bw = App.bodyweightKg();
    const kcal = Engine.cardioKcal({ mets, minutes: c.minutes, weightKg: bw });
    const intensity = c.mode === 'treadmill' ? Engine.metsIntensity(mets) : c.intensity;
    c.mets = mets; c.kcal = kcal; if (c.mode === 'treadmill' && intensity) c.intensity = intensity;
    const text = mets ? `≈ ${mets} METs → ${intensity}${kcal ? ` · ≈${kcal} kcal` : ' · add body weight for calories'} (estimates, ±10–15%)` : 'Enter speed to estimate intensity';
    return { mets, kcal, intensity, text };
  };
  W.hist = (exId) => Engine.history(Store.sessions, exId, W.session.id, W.session.backdated ? W.session.date : null);
  W.recDate = () => (W.session && W.session.backdated ? W.session.date : undefined);
  App.bodyweightKg = () => (Store.body[0] && Store.body[0].weightKg) || pr().bodyweightKg || null;

  // ----- mount -----
  W.mount = (root) => {
    const s = W.session; if (!s) return;
    clearInterval(W.elapsedIv); W.elapsedIv = null;
    if (!s.backdated) {
      const tick = () => { const el = UI.el('elapsed'); if (!el) return; const m = Math.floor((Date.now() - new Date(s.startedAt)) / 60000); el.textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
      tick(); W.elapsedIv = setInterval(tick, 15000);
    }
    if (root.dataset.wkInput) return; // #root outlives renders: bind once and read the live session
    root.dataset.wkInput = '1';
    root.addEventListener('input', (e) => {
      const el = e.target; const s = W.session; if (App.tab !== 'workout' || !s) return;
      if (el.dataset.f) { const set = s.exercises[+el.dataset.i].sets[+el.dataset.j]; if (!set) return; W.touched.add(set); const f = el.dataset.f; if (f === 'w') set.w = fromUser(el.value); else if (f === 'rir') set.rir = el.value === '' ? null : +el.value; else set[f] = el.value === '' ? null : +el.value; W.save(); }
      else if (el.dataset.cf) { const x = s.exercises[+el.dataset.i]; const f = el.dataset.cf; x.cardio[f] = f === 'intensity' ? el.value : (el.value === '' ? null : +el.value); const calc = W.cardioCalc(x.cardio); const out = UI.el(`cardio-calc-${el.dataset.i}`); if (out) out.textContent = calc.text; W.save(); }
      else if (el.dataset.note != null) { s.exercises[+el.dataset.note].note = el.value; W.save(); }
      else if (el.id === 'wk-notes') { s.notes = el.value; W.save(); }
    });
  };

  // ----- actions -----
  App.actions['go-today'] = () => App.go('today');
  App.actions['wk-toggle'] = (b) => { const i = +b.dataset.i; if (W.open.has(i)) W.open.delete(i); else W.open.add(i); App.render(); };
  App.actions['wk-add-set'] = (b) => { const x = W.session.exercises[+b.dataset.i]; const last = x.sets.filter((t) => t.type !== 'warm').slice(-1)[0] || {}; x.sets.push({ type: 'work', w: last.w == null ? null : last.w, reps: last.reps == null ? null : last.reps, sec: last.sec == null ? null : last.sec, rir: null, done: false }); W.save(); App.render(); };
  App.actions['wk-check'] = (b) => {
    UI.timer.unlock();
    const i = +b.dataset.i, j = +b.dataset.j; const x = W.session.exercises[i]; const set = x.sets[j]; const ex = Engine.ex(x.exId);
    set.done = !set.done;
    if (set.done) {
      if (set.w == null && Engine.loadType(ex) !== 'bodyweight' && !ex.inverted) { set.done = false; UI.toast('Enter the weight first'); return; }
      if (!ex.timed && !set.reps) { set.done = false; UI.toast('Enter the reps first'); return; }
      if (ex.timed && !set.sec) { set.done = false; UI.toast('Enter the seconds first'); return; }
      if (set.type === 'warm' && set.w == null) set.w = 0;
      set.ts = new Date().toISOString();
      // calibrate remaining sets after the first working set on a new exercise
      if (x.target && x.target.isNew && set.type !== 'warm' && !ex.timed && set.w) {
        const cal = Engine.calibrate({ ex, set, targetReps: x.target.targetReps, rir: x.target.rir, profile: pr() });
        if (cal && Math.abs(cal.weight - set.w) >= Engine.incrementKg(ex, pr()) - 0.001) { x.sets.forEach((t) => { if (t.type !== 'warm' && !t.done && t.w == null) t.w = cal.weight; else if (t.type !== 'warm' && !t.done) t.w = cal.weight; }); UI.toast(`Next sets: try ${App.fmtW(cal.weight)}`); }
        else x.sets.forEach((t) => { if (t.type !== 'warm' && !t.done && t.w == null) t.w = set.w; });
        x.target.isNew = false; x.target.w = set.w;
        if (cal) x.target.rationale = [`Calibrated from set 1 (${App.fmtW(set.w)} × ${set.reps}, ${set.rir == null ? x.target.rir : set.rir} left): estimated max ≈ ${App.fmtW(cal.e1rm, 0)}, so ${App.fmtW(cal.weight)} suits ${x.target.targetReps} reps with ${x.target.rir} left in the tank.`];
      } else if (set.type !== 'warm') x.sets.forEach((t) => { if (t.type !== 'warm' && !t.done && t.w == null) t.w = set.w; });
      if (set.type !== 'warm' && !ex.inverted) { const hist = W.hist(ex.id); const pr_ = Engine.isPR(ex, set, hist); if (pr_) UI.toast(`PR! ${ex.name}: ${Engine.loadType(ex) === 'bodyweight' && !set.w ? '' : App.fmtW(set.w) + ' × '}${set.reps}`, 'pr'); }
      const st = W.session.backdated ? {} : pr().settings || {};
      if (st.restTimer && set.type !== 'warm') UI.timer.start(Engine.restFor(ex, st, pr()), `Rest · ${ex.name}`);
      else if (st.restTimer && set.type === 'warm') UI.timer.start(45, 'Warm-up rest');
      if (W.isDone(x)) { W.open.delete(i); const next = W.session.exercises.findIndex((q, k) => k > i && !W.isDone(q)); if (next >= 0) W.open.add(next); }
    }
    W.saveNow(); App.render();
  };
  App.actions['wk-approx'] = () => { W.session.approx = !W.session.approx; W.saveNow(); App.render(); };
  // "I did it roughly as prescribed": every unfinished set takes the target numbers and is marked done
  App.actions['wk-fill'] = (b) => {
    const i = +b.dataset.i; const x = W.session.exercises[i]; const ex = Engine.ex(x.exId); const t = x.target || {};
    const needW = Engine.loadType(ex) !== 'bodyweight' && !ex.inverted;
    const known = x.sets.find((q) => q.type !== 'warm' && q.w != null);
    const w = known ? known.w : t.w;
    if (needW && w == null) { UI.toast('Enter the weight on one set first'); return; }
    x.sets.forEach((q) => {
      if (q.done) return;
      if (q.type === 'warm') { if (q.w == null) q.w = 0; }
      else {
        if (q.w == null) q.w = w == null ? (needW ? null : 0) : w;
        if (ex.timed) { if (!q.sec) q.sec = t.targetSec || (t.reps && t.reps[0]) || null; }
        else if (!q.reps) q.reps = t.targetReps || (t.reps && t.reps[0]) || null;
      }
      if ((ex.timed ? q.sec : q.reps) || q.type === 'warm') q.done = true;
    });
    if (t.isNew && w != null) { t.isNew = false; t.w = w; }
    W.open.delete(i); const next = W.session.exercises.findIndex((q, k) => k > i && !W.isDone(q)); if (next >= 0) W.open.add(next);
    W.saveNow(); App.render();
  };
  App.actions['wk-cardio-done'] = (b) => { const x = W.session.exercises[+b.dataset.i]; if (!x.cardio.minutes) { UI.toast('Enter the minutes first'); return; } W.cardioCalc(x.cardio); x.cardio.done = !x.cardio.done; W.saveNow(); App.render(); };
  App.actions['wk-remove'] = async (b) => {
    const s = W.session; const x = s.exercises[+b.dataset.i]; if (!x) return;
    if (!(await UI.confirm('Remove exercise?', 'Logged sets for it in this session will be lost.', 'Remove', true))) return;
    const i = s.exercises.indexOf(x); if (W.session !== s || i < 0) return;
    blurField(); s.exercises.splice(i, 1);
    W.open = new Set([...W.open].filter((k) => k !== i).map((k) => (k > i ? k - 1 : k)));
    W.saveNow(); App.render();
  };
  App.actions['wk-move'] = (b) => {
    const xs = W.session.exercises; const i = +b.dataset.i; const k = i + +b.dataset.d;
    if (k < 0 || k >= xs.length) return;
    blurField();
    [xs[i], xs[k]] = [xs[k], xs[i]];
    W.open = new Set([...W.open].map((n) => (n === i ? k : n === k ? i : n)));
    W.saveNow(); App.render();
    const card = UI.q(`[data-ex-card="${k}"]`); if (card) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  App.actions['wk-set-del'] = async (b) => {
    const s = W.session; const x = s.exercises[+b.dataset.i]; const set = x && x.sets[+b.dataset.j]; if (!set) return;
    if (set.done || set.rir != null || W.touched.has(set)) {
      if (!(await UI.confirm('Remove this set?', set.done ? 'It is ticked as done. Its numbers will be dropped from this session.' : 'What you entered for it will be lost.', 'Remove', true))) return;
    }
    const j = x.sets.indexOf(set); if (W.session !== s || j < 0) return;
    blurField(); x.sets.splice(j, 1);
    W.saveNow(); App.render();
  };
  App.actions['wk-rir-help'] = () => UI.sheet(`<h2>Reps left</h2><p>When you stop a set, how many more clean reps could you have done? 0 means you could not do another. The app uses it to speed up or slow down your weight increases.</p><button class="btn primary full" data-action="sheet-close">Got it</button>`);
  App.actions['wk-rest'] = (b) => {
    const s = W.session; const x = s && s.exercises[+b.dataset.i]; const ex = x && Engine.ex(x.exId); if (!ex || s.backdated) return;
    UI.timer.unlock(); UI.timer.start(Engine.restFor(ex, pr().settings || {}, pr()), `Rest · ${ex.name}`);
  };
  App.actions['wk-rest-auto'] = () => {
    const settings = Object.assign({}, pr().settings || {}, { restTimer: !restOn() });
    Store.profile = Object.assign({}, Store.profile, { settings }); // optimistic: the workout screen does not re-render on profile snapshots
    Store.saveProfile({ settings }); App.render();
  };
  App.actions['wk-info'] = (b) => { const x = W.session.exercises[+b.dataset.i]; if (x) App.exerciseSheet(x.exId); };
  App.actions['wk-swap'] = (b) => {
    const i = +b.dataset.i; const cur = Engine.ex(W.session.exercises[i].exId);
    const alts = App.allExercises().filter((e) => e.id !== cur.id && e.equipment !== 'cardio' && (e.movement === cur.movement || (e.primary || []).some((m) => (cur.primary || []).includes(m))) && Engine.equipmentOk(e, pr()));
    UI.sheet(`<h2>Swap ${h(cur.name)}</h2><p class="small muted">Similar movement or same main muscle. Free weights, machines and bodyweight build muscle equally.</p><div class="list card flush">${alts.map((e) => `<button class="list-item" data-action="wk-swap-to" data-i="${i}" data-ex="${e.id}"><img class="thumb" src="${UI.exImg(e, 0)}" alt=""><div class="grow"><div class="title">${h(e.name)}</div><div class="sub">${e.equipment} · ${(e.primary || []).join(', ')}</div></div></button>`).join('')}</div>`);
  };
  App.actions['wk-swap-to'] = (b) => { const i = +b.dataset.i; const ex = Engine.ex(b.dataset.ex); const old = W.session.exercises[i]; W.session.exercises[i] = App.buildSessionExercise(ex, { readiness: W.session.readiness, deload: W.session.deload, plannedSets: old.target ? old.target.sets : undefined, excludeSessionId: W.session.id, firstCompound: i === 0, date: W.recDate() }); UI.closeSheet(); W.saveNow(); App.render(); };
  App.actions['wk-add'] = () => {
    const list = () => {
      const q = (UI.el('add-q') || {}).value || ''; const ql = q.toLowerCase();
      const items = App.exSearch(App.allExercises(), ql);
      UI.el('add-list').innerHTML = items.slice(0, 40).map((e) => `<button class="list-item" data-action="wk-add-ex" data-ex="${e.id}"><img class="thumb" src="${UI.exImg(e, 0)}" alt=""><div class="grow"><div class="title">${h(e.name)}</div><div class="sub">${e.equipment} · ${(e.primary || []).join(', ')}</div></div></button>`).join('');
    };
    UI.sheet(`<h2>Add exercise</h2><div class="search"><input class="input" id="add-q" placeholder="Search name, muscle or equipment" autofocus></div><div class="list card flush" id="add-list"></div><div class="small muted" style="margin-top:8px">Missing something? <button class="btn xs ghost" data-action="custom-ex-new">Quick add</button></div>`);
    UI.el('add-q').addEventListener('input', list); list();
  };
  App.actions['wk-add-ex'] = (b) => { const ex = Engine.ex(b.dataset.ex); const s = W.session; s.exercises.push(App.buildSessionExercise(ex, { readiness: s.readiness, deload: s.deload, excludeSessionId: s.id, firstCompound: !s.exercises.some((x) => Engine.isCompound(Engine.ex(x.exId) || {})), date: W.recDate() })); W.open = new Set([s.exercises.length - 1]); UI.closeSheet(); W.saveNow(); App.render(); };
  App.actions['wk-menu'] = () => UI.sheet(`<h2>Session</h2><div class="stack"><button class="btn ghost full" data-action="wk-rename">Rename session</button><button class="btn danger full" data-action="wk-discard">Discard session</button></div>`);
  App.actions['wk-rename'] = () => { const n = prompt('Session name', W.session.dayName); if (n) { W.session.dayName = n; W.saveNow(); UI.closeSheet(); App.render(); } };
  App.actions['wk-discard'] = async () => { UI.closeSheet(); if (await UI.confirm('Discard this session?', 'Everything logged in it will be deleted.', 'Discard', true)) { const id = W.session.id; W.session = null; UI.timer.stop(); Store.deleteSession(id); App.go('today'); } };
  App.actions['wk-finish'] = async () => {
    const s = W.session; const done = s.exercises.filter((x) => (x.cardio && x.cardio.done) || x.sets.some((t) => t.done && t.type !== 'warm'));
    const routineDone = s.routine && !s.routine.skipped && (s.routine.done || s.routine.roundsDone > 0);
    if (!done.length && !routineDone) { if (!(await UI.confirm('Nothing logged yet', 'Finish anyway? The session will be saved as empty.', 'Finish'))) return; }
    s.endedAt = s.backdated ? s.endedAt || null : new Date().toISOString(); s.status = 'done';
    App.runHooks(App.sessionHooks.finish, s);
    // drop unticked sets and cardio never marked done, so history and weekly cardio count only what was done
    s.exercises = s.exercises.filter((x) => !x.cardio || x.cardio.done);
    s.exercises.forEach((x) => { x.sets = x.sets.filter((t) => t.done); });
    s.totals = Engine.sessionTotals(s);
    const prs = [];
    s.exercises.forEach((x) => { const ex = Engine.ex(x.exId); if (!ex || x.cardio) return; const hist = Engine.history(Store.sessions, ex.id, s.id, s.backdated ? s.date : null); let best = null; x.sets.forEach((t) => { if (Engine.isPR(ex, t, hist)) { if (!best || Engine.e1rm(t.w, t.reps, 0) > Engine.e1rm(best.w, best.reps, 0)) best = t; } }); if (best) prs.push({ exId: ex.id, name: ex.name, w: best.w, reps: best.reps }); });
    s.totals.prs = prs;
    W.session = null; UI.timer.stop(); clearInterval(W.elapsedIv);
    Store.saveSession(s);
    App.go('history');
    UI.sheet(`<h2>Session saved</h2><div class="stat-row"><div class="stat"><div class="v">${s.totals.sets}</div><div class="l">hard sets</div></div><div class="stat"><div class="v">${s.totals.durationMin != null && s.totals.durationMin < 60 ? `${s.totals.durationMin}<small>min</small>` : UI.fmtDur(s.totals.durationMin)}</div><div class="l">duration</div></div><div class="stat"><div class="v">${prs.length}</div><div class="l">PRs</div></div></div>${prs.length ? `<div class="card soft">${prs.map((p) => `<div class="row between"><b>${h(p.name)}</b><span class="mono">${p.w ? App.fmtW(p.w) + ' × ' : ''}${p.reps}</span></div>`).join('')}</div>` : ''}<button class="btn primary full" data-action="sheet-close">Nice</button>`);
  };
})();
