/* Sports and other activities: quick logging, plus a residual-fatigue estimate that trims the next lifting session. */
(function () {
  const h = UI.h;
  const A = (window.Activities = {});
  const list = () => window.ACTIVITIES || [];
  A.find = (id) => list().find((a) => a.id === id) || null;
  A.variant = (act, variantId) => (act ? act.variants.find((v) => v.id === variantId) || act.variants[0] : null);

  // Same muscle → group mapping as Engine.addVolume.
  const GROUP = { chest: 'chest', back: 'back', lats: 'back', 'upper-back': 'back', 'lower-back': 'core', shoulders: 'shoulders', 'front-delts': 'shoulders', 'side-delts': 'shoulders', 'rear-delts': 'shoulders', biceps: 'biceps', triceps: 'triceps', quads: 'quads', hamstrings: 'hamstrings', glutes: 'glutes', calves: 'calves', abs: 'core', obliques: 'core', 'hip-adductors': 'glutes', 'hip-abductors': 'glutes' };
  const primaryGroups = (ex) => Array.from(new Set((ex.primary || []).map((m) => GROUP[m]).filter(Boolean)));

  // No validated per-sport residual-fatigue curve exists; the constants are a weak-evidence heuristic in Engine.DEFAULTS.sportFatigue.
  const MODEL = Object.assign({ loadFactor: Engine.DEFAULTS.sleepLoadFactor }, Engine.DEFAULTS.sportFatigue);
  const endMs = (s) => { const t = Date.parse(s.endedAt || ''); return isNaN(t) ? Engine.parse(s.date).getTime() + 12 * 36e5 : t; };
  const refMs = (date) => (date === Engine.today() ? Date.now() : Engine.parse(date).getTime() + 12 * 36e5);
  const effort = (a, variant) => (a.rpe != null ? Math.min(MODEL.effortClamp[1], Math.max(MODEL.effortClamp[0], a.rpe / MODEL.rpeFull)) : MODEL.effortByIntensity[a.intensity || Engine.metsIntensity(variant.mets)] || MODEL.effortByIntensity.moderate);

  // Per-group residual 0..1 plus the activity session that contributed most to each group.
  A.residualDetail = (sessions, date) => {
    date = date || Engine.today();
    const ref = refMs(date); const res = {}; const top = {};
    for (const s of sessions || []) {
      if (s.kind !== 'activity' || s.status !== 'done' || !s.activity || s.date > date) continue;
      const act = A.find(s.activity.id); if (!act) continue;
      const variant = A.variant(act, s.activity.variantId);
      const hours = (ref - endMs(s)) / 36e5; const rec = variant.recoveryHours || MODEL.recoveryHoursFallback;
      if (hours < 0 || hours >= rec) continue;
      const dose = Math.min((s.activity.minutes || 0) / 60, MODEL.durationCap) * effort(s.activity, variant) * (1 - hours / rec);
      for (const [g, w] of Object.entries(act.load || {})) {
        const v = w * dose; if (!(v > 0)) continue;
        res[g] = (res[g] || 0) + v;
        if (!top[g] || v > top[g].v) top[g] = { v, session: s };
      }
    }
    for (const g of Object.keys(res)) res[g] = Math.min(1, +res[g].toFixed(3));
    return { residual: res, top };
  };
  A.residual = (sessions, date) => A.residualDetail(sessions, date).residual;
  Engine.sportTired = A.residual;

  const sportName = (s) => s.dayName || (A.find(s.activity.id) || {}).name || 'Activity';
  const whenText = (s, date) => { const d = Math.round((Engine.parse(date) - Engine.parse(s.date)) / 864e5); return d <= 0 ? 'earlier today' : d === 1 ? 'yesterday' : `${d} days ago`; };
  const joinAnd = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const muscle = (g) => (g === 'core' ? 'abs' : g);

  // Bodyweight exercise last done without added load: nothing to make lighter.
  const unloaded = (ex, sessions, date) => {
    if (Engine.loadType(ex) !== 'bodyweight') return false;
    const hist = Engine.history(sessions || [], ex.id, null, date); const last = hist[hist.length - 1];
    return !last || !last.sets.some((s) => s.w > 0);
  };

  // What the sport-fatigue rule does to one exercise on a date; null when nothing applies.
  // The note never says how much lighter: 5% of a small weight rounds back to the same dumbbell. The engine adds what really happened ("So today: 100 lb instead of 110 lb").
  A.assess = (ex, sessions, date) => {
    if (!ex || Engine.loadType(ex) === 'cardio' || ex.timed) return null;
    date = date || Engine.today();
    const { residual, top } = A.residualDetail(sessions, date);
    const groups = primaryGroups(ex).filter((g) => (residual[g] || 0) >= MODEL.mention);
    if (!groups.length) return null;
    const peak = Math.max(...groups.map((g) => residual[g]));
    const src = groups.map((g) => top[g]).sort((a, b) => b.v - a.v)[0].session;
    const lead = `${sportName(src)} ${whenText(src, date)} worked your ${joinAnd(groups.map(muscle))}`;
    if (peak >= MODEL.trim) {
      const light = !unloaded(ex, sessions, date);
      return { trim: true, light, source: src, groups, note: `${lead}: ${light ? 'a bit lighter or one more rep in reserve' : 'one more rep in reserve'} today.` };
    }
    return { trim: false, source: src, groups, note: `${lead}, so they may still be a bit tired. The plan stays the same; ease off if the first set feels heavy.` };
  };

  if (!Engine.adjusters) Engine.adjusters = [];
  Engine.adjusters.push((ex, ctx) => {
    const r = A.assess(ex, ctx.sessions, ctx.date);
    if (!r) return null;
    if (!r.trim) return { note: r.note };
    return r.light ? { loadFactor: MODEL.loadFactor, rirDelta: MODEL.rirDelta, note: r.note } : { rirDelta: MODEL.rirDelta, note: r.note };
  });

  // One short line for the workout screen, '' when no sport changed the plan. It reads the plan stored with the session, because the tiredness fades while he trains.
  // "Lighter" is only said when a weight really went down.
  const SPORT = /^(.+? (?:earlier today|yesterday|\d+ days ago)) (?:worked|loaded) your (.+?): /;
  App.sportNote = (session) => {
    const by = new Map();
    for (const x of (session && session.exercises) || []) {
      const why = (x.target && x.target.rationale) || []; const m = why.map((t) => SPORT.exec(t)).find(Boolean); if (!m) continue;
      const o = by.get(m[1]) || { muscles: new Set(), lighter: false }; m[2].split(/, | and /).forEach((g) => o.muscles.add(['quads', 'hamstrings', 'glutes', 'calves'].includes(g) ? 'legs' : muscle(g))); o.lighter = o.lighter || why.some((t) => /^So today: /.test(t)); by.set(m[1], o);
    }
    return [...by].map(([lead, o]) => { const on = h(joinAnd([...o.muscles])); return `<b>${h(lead)}:</b> ${o.lighter ? `go a bit lighter on ${on} and stop one rep sooner` : `stop one rep sooner on ${on}`}.`; }).join(' ');
  };

  // ---------- how hard, in words ----------
  // [stored value on the 1 to 10 scale, word, what it feels like]; 5 to 6 is moderate and 7 to 8 vigorous, as in the WHO guideline
  const EFFORT = [[3, 'Easy', 'You could sing.'], [5, 'Steady', 'You could talk, but not sing.'], [7, 'Hard', 'Only a few words at a time.'], [9, 'All out', 'Nothing left at the end.']];
  const NO_EFFORT = 'Skip it if you are not sure.';
  const effortOf = (rpe) => (rpe == null ? null : EFFORT[rpe < 5 ? 0 : rpe < 7 ? 1 : rpe < 9 ? 2 : 3]);
  A.effortWord = (rpe) => { const e = effortOf(rpe); return e ? e[1] : ''; };
  const kind = (v) => ({ casual: 'Casual', social: 'Social', competitive: 'Competitive', match: 'Match', hitting: 'Hitting', doubles: 'Doubles', singles: 'Singles' }[v.id] || v.label.replace(/ \(.*\)$/, ''));

  // ---------- what was played before ----------
  const ICON = { soccer: UI.icon('ball'), badminton: '<svg viewBox="0 0 24 24"><path d="M9 16h6v2a3 3 0 0 1-6 0zM9 16L5 5M15 16l4-11M12 16V4M5 5c4-1.5 10-1.5 14 0M7 10.5h10"/></svg>', tennis: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M6 5.3c3 4 3 9.4 0 13.4M18 5.3c-3 4-3 9.4 0 13.4"/></svg>' };
  const icon = A.icon = (id) => ICON[id] || UI.icon('flame');
  // the last time of each sport, newest first; sports typed by name count one by one
  const recent = () => { const seen = new Map(); for (const s of Store.sessions) { if (s.kind !== 'activity' || s.status !== 'done' || !s.activity || !A.find(s.activity.id)) continue; const k = `${s.activity.id}|${sportName(s)}`; if (!seen.has(k)) seen.set(k, s); } return [...seen.values()]; };
  const about = (s) => [`${s.activity.minutes} min`, A.effortWord(s.activity.rpe).toLowerCase()].filter(Boolean).join(', ');

  const picker = () => {
    const past = recent().slice(0, 6), last = past[0]; const row = (id, name, sub, extra) => `<button class="li" data-action="act-open" data-act="${h(id)}" ${extra || ''}><span class="tile">${icon(id)}</span><span class="sp"><b class="clip">${h(name)}</b>${sub ? `<span class="cap">${h(sub)}</span>` : ''}</span>${UI.icon('chev')}</button>`;
    const fresh = list().filter((a) => a.id === 'other' || !past.some((s) => s.activity.id === a.id)); const again = (d, t) => `<button class="btn sm ${d ? 'q' : ''}" data-action="act-again" data-id="${h(last.id)}" data-d="${d}">${t}</button>`;
    UI.sheet(`<h2>Log a sport</h2>${last ? `<div class="card ac-last"><button class="row" data-action="act-open" data-act="${h(last.activity.id)}" data-id="${h(last.id)}"><span class="tile">${icon(last.activity.id)}</span><span class="sp"><span class="cap">Same as last time</span><b class="t-row">${h(sportName(last))}</b><span class="cap">${h(about(last))}</span></span><span class="t-accent t-row">Change</span></button><div class="g2">${again(0, 'Log today')}${again(1, 'Yesterday')}</div></div>` : ''}
      <div class="list">${past.slice(1).map((s) => row(s.activity.id, sportName(s), `Last: ${about(s)}, ${UI.ago(s.date)}`, `data-id="${h(s.id)}"`)).join('')}${fresh.map((a) => row(a.id, a.id === 'other' ? 'Another sport' : a.name, a.id === 'other' ? 'Type what it was' : '')).join('')}</div>`, () => { const x = held; held = null; if (x) lost(x); }); UI.changed();
  };

  // ---------- logging sheet ----------
  // timed: he set the date or the start himself; src: the entry the form was filled from, base: its answers, own: what he had set before the form was drawn again; done: logged, or left on purpose
  const S = (A.form = { actId: null, variantId: null, minutes: '', rpe: null, name: '', notes: '', timed: false, src: null, base: null, own: {}, done: true });
  const MINUTES = [30, 45, 60, 90, 120];
  const minutes = () => { const n = UI.num(S.minutes); return n > 0 && n <= 900 ? Math.round(n) : 0; };
  // a sport without a type of its own: the effort stands in for it
  const variantId = () => (S.actId === 'other' ? (S.rpe == null ? 'moderate' : S.rpe < 5 ? 'light' : S.rpe < 7 ? 'moderate' : 'vigorous') : S.variantId);
  // no game ends later than now
  const inTime = (when, min) => { const last = Date.now() - min * 6e4; if (!when || !when.backdated || Date.parse(when.startedAt) <= last) return when; const t = new Date(last); return Object.assign({}, when, { date: Engine.ymd(t), startedAt: t.toISOString() }); };
  const estimate = () => {
    const v = A.variant(A.find(S.actId), variantId()), min = minutes(), date = inTime(App.readWhen('act-when'), min).date, monday = Engine.weekStart(new Date()), past = date >= monday ? '' : date >= Engine.addDays(monday, -7) ? 'last week' : 'that week'; if (!min) return past ? `Counts toward the cardio of ${past}.` : 'Counts toward your weekly cardio.';
    const kg = App.bodyweightKg(), kcal = Engine.cardioKcal({ mets: v.mets, minutes: min, weightKg: kg }), level = Engine.metsIntensity(v.mets), goal = Engine.DEFAULTS.cardioWeeklyMinutes, counts = level === 'vigorous' ? min * 2 : min;
    return [kcal ? `About ${kcal} kcal.` : 'Add your body weight to see calories.', level === 'light' ? 'Too light to count as cardio.' : past ? `Counts as ${counts} cardio minutes for ${past}.` : counts >= goal ? 'That is your cardio for the week.' : `Counts as ${counts} of your ${goal} cardio minutes.`].join(' ');
  };
  // ---------- answers that must not get lost ----------
  const whenSet = () => { const root = UI.el('act-when'), earlier = !!root && UI.q('[data-when-mode] .on', root).dataset.v === 'earlier', val = (k) => (earlier && S.timed ? UI.q(`[data-when="${k}"]`, root).value : ''); return { earlier, date: val('date'), time: val('time') }; };
  // what he set himself, null when that is nothing: it comes back when the sheet was closed by mistake, and goes along when he picks another sport
  const given = () => { const now = { variantId: S.variantId, minutes: S.minutes, rpe: S.rpe, name: S.name.trim(), notes: S.notes.trim(), when: whenSet() }, own = {}; for (const k in now) if (k in S.own || JSON.stringify(now[k]) !== JSON.stringify(S.base[k])) own[k] = now[k]; return Object.keys(own).length ? { actId: S.actId, src: S.src, own } : null; };
  const lost = (x) => UI.toast('Not logged', '', { label: 'Go back', run: () => openForm(x.actId, x.src, x.own) });
  let held = null; // the answers while he picks another sport

  const openForm = (actId, src, mine) => {
    const act = A.find(actId); if (!act) return; const a = src && src.activity, has = (id) => act.variants.some((v) => v.id === id); S.done = true;
    const base = { variantId: a && has(a.variantId) ? a.variantId : act.variants[0].id, minutes: a && a.minutes ? String(a.minutes) : '', rpe: a && a.rpe != null ? a.rpe : null, name: src && act.id === 'other' ? sportName(src).replace(/^Other sport$/, '') : '', notes: '', when: { earlier: false, date: '', time: '' } };
    const now = Object.assign({}, base, mine); if (!has(now.variantId)) now.variantId = base.variantId; if (act.id !== 'other') now.name = ''; const { when } = now; delete now.when; Object.assign(S, now, { actId: act.id, src: src || null, base, own: mine || {}, timed: !!when.date });
    const other = act.id === 'other', on = (x) => (x ? 'on' : ''), own = S.minutes && !MINUTES.includes(+S.minutes), eff = effortOf(S.rpe);
    UI.sheet(`<div class="sheet-scroll"><div class="row between ac-head"><h2>${h(other ? S.name || 'Another sport' : act.name)}</h2><button class="link" data-action="activity-start">Change</button></div>
      ${other ? `<div class="field"><label for="act-name">What was it?</label><input class="input" id="act-name" value="${h(S.name)}" maxlength="40" placeholder="Volleyball" autocapitalize="sentences" autocomplete="off" enterkeyhint="done"></div>` : ''}
      ${act.variants.length > 1 && !other ? `<div class="field"><span class="label">What kind?</span><div class="seg mo-glide" data-pick="variantId" style="--n:${act.variants.length};--i:${act.variants.findIndex((v) => v.id === S.variantId)}">${act.variants.map((v) => `<button class="${on(v.id === S.variantId)}" data-v="${h(v.id)}">${h(kind(v))}</button>`).join('')}</div></div>` : ''}
      <div class="field"><span class="label">How many minutes?</span><div class="ac-min" data-pick="minutes">${MINUTES.map((n) => `<button class="${on(+S.minutes === n)}" data-v="${n}">${n}</button>`).join('')}<input class="${on(own)}" id="act-min" inputmode="numeric" maxlength="3" value="${own ? h(S.minutes) : ''}" placeholder="Other" autocomplete="off" enterkeyhint="done" aria-label="Another number of minutes"></div></div>
      <div class="field"><span class="label">How hard was it?</span><div class="seg mo-glide ${eff ? '' : 'none'}" data-pick="rpe" style="--n:4;--i:${Math.max(0, EFFORT.indexOf(eff))}">${EFFORT.map((e) => `<button class="${on(e === eff)}" data-v="${e[0]}">${e[1]}</button>`).join('')}</div><div class="help" id="act-feel">${eff ? eff[2] : NO_EFFORT}</div></div>
      ${App.whenFields('act-when', { askDuration: false, minutes: +S.minutes || 60, earlier: when.earlier })}
      <div class="field"><label for="act-notes">Note</label><textarea class="input ac-note" id="act-notes" rows="1" maxlength="500" placeholder="Who with, how it went">${h(S.notes)}</textarea></div></div>
      <div class="foot"><p class="cap" id="act-est"></p><button class="btn" data-action="activity-save">Save</button></div>`, () => { if (S.done) return; S.done = true; const x = given(); if (x) lost(x); }, { cls: 'ac pin', label: `Log ${act.name}` });
    if (when.date) ['date', 'time'].forEach((k) => { UI.q(`#act-when [data-when="${k}"]`).value = when[k]; }); S.done = false; App.bindWhen('act-when', refresh); refresh(); grow(UI.el('act-notes')); UI.changed();
  };
  // until he picks a time himself, Earlier means "it ended just now", so the start moves with the minutes
  const follow = () => { const root = UI.el('act-when'), min = minutes(); if (!root || !min || S.timed) return; const t = new Date(Date.now() - min * 6e4), two = (n) => String(n).padStart(2, '0'); t.setMinutes(Math.floor(t.getMinutes() / 5) * 5); UI.q('[data-when="date"]', root).value = Engine.ymd(t); UI.q('[data-when="time"]', root).value = `${two(t.getHours())}:${two(t.getMinutes())}`; };
  const refresh = () => { follow(); const el = UI.el('act-est'); if (el) el.textContent = estimate(); };
  const grow = (el) => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.ac [data-pick] button'); if (!b) return; const box = b.parentNode, k = box.dataset.pick; UI.haptic();
    S[k] = k !== 'rpe' ? b.dataset.v : b.classList.contains('on') ? null : +b.dataset.v; // a second tap takes the effort back
    UI.qa('button', box).forEach((x, i) => { x.classList.toggle('on', x === b && S[k] != null); if (x === b) box.style.setProperty('--i', i); }); box.classList.toggle('none', S[k] == null);
    if (k === 'rpe') UI.el('act-feel').textContent = S.rpe == null ? NO_EFFORT : effortOf(S.rpe)[2];
    if (k === 'minutes') { const own = UI.el('act-min'); own.value = ''; own.classList.remove('on'); own.blur(); }
    refresh();
  });
  document.addEventListener('input', (e) => {
    const id = e.target.id; if (id === 'act-name') S.name = e.target.value; else if (e.target.closest('#act-when')) { S.timed = true; refresh(); }
    else if (id === 'act-notes') { const box = e.target.closest('.sheet-scroll'); S.notes = e.target.value; grow(e.target); box.scrollTop += Math.max(0, e.target.getBoundingClientRect().bottom + 12 - box.getBoundingClientRect().bottom); } // a long note keeps its last line in view
    else if (id === 'act-min') { S.minutes = e.target.value.trim(); e.target.classList.toggle('on', !!S.minutes); UI.qa('.ac-min button').forEach((x) => x.classList.remove('on')); refresh(); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && ['act-name', 'act-min'].includes(e.target.id)) e.target.blur(); });

  // Pure: the activity session document saved to Firestore.
  A.buildSession = ({ id, act, variantId, name, minutes, rpe, notes, when, bodyweightKg, units }) => {
    const v = A.variant(act, variantId); const intensity = Engine.metsIntensity(v.mets);
    const kcal = Engine.cardioKcal({ mets: v.mets, minutes, weightKg: bodyweightKg }) || null;
    const backdated = !!(when && when.backdated);
    let start, end;
    if (backdated) { start = new Date(when.startedAt); end = when.endedAt ? new Date(when.endedAt) : new Date(start.getTime() + minutes * 6e4); }
    else { end = new Date(); start = new Date(end.getTime() - minutes * 6e4); }
    const date = backdated ? when.date : Engine.ymd(end);
    const label = (act.id === 'other' && name) || act.name;
    const activity = { id: act.id, variantId: v.id, minutes, rpe: rpe == null ? null : rpe, mets: v.mets, kcal, intensity };
    return {
      id, kind: 'activity', date, startedAt: start.toISOString(), endedAt: end.toISOString(), status: 'done', dayName: label, dayIndex: null, programId: null, deload: false, readiness: null,
      backdated, approx: backdated && rpe == null, notes: notes || '', units: units || Engine.units(), setup: null, activity,
      exercises: [{ exId: 'activity:' + act.id, name: label, sets: [], note: '', target: null, cardio: { mode: 'activity', minutes, intensity, mets: v.mets, kcal, rpe: activity.rpe, done: true } }],
      totals: { sets: 0, volume: 0, cardioMin: minutes, durationMin: minutes, prs: [] },
    };
  };
  const save = (o) => {
    S.done = true; held = null; const s = A.buildSession(Object.assign({ id: Store.newId(), bodyweightKg: App.bodyweightKg(), units: App.units() }, o, { when: inTime(o.when, o.minutes) })); Store.saveSession(s); UI.closeSheet(); UI.haptic(true);
    const n = Engine.daysBetween(s.date, Engine.today()); UI.toast(`${s.dayName} logged${n ? ` for ${n === 1 ? 'yesterday' : UI.fmtDate(s.date)}` : ''}`, '', { label: 'Undo', run: () => Store.deleteSession(s.id) });
  };

  App.actions['activity-start'] = (b) => {
    if (!list().length) { UI.toast('No sports loaded'); return; }
    held = b && b.closest && b.closest('.sheet.ac') ? given() : null; S.done = true; // "Change" in the form
    const id = b && b.dataset && b.dataset.act; if (id && A.find(id)) { openForm(id, recent().find((s) => s.activity.id === id)); return; } picker();
  };
  App.actions['act-open'] = (b) => { const x = held; held = null; openForm(b.dataset.act, b.dataset.id ? Store.sessions.find((s) => s.id === b.dataset.id) : null, x && x.own); };
  App.actions['act-again'] = (b) => {
    const src = Store.sessions.find((s) => s.id === b.dataset.id); if (!src) return; const a = src.activity; let when = null;
    if (+b.dataset.d) { const t = new Date(src.startedAt), d = Engine.parse(Engine.addDays(Engine.today(), -b.dataset.d)); d.setHours(t.getHours() || 18, t.getMinutes() || 0, 0, 0); when = { backdated: true, date: Engine.ymd(d), startedAt: d.toISOString(), endedAt: null }; } // yesterday: at the same time of day as last time
    save({ act: A.find(a.id), variantId: a.variantId, name: src.dayName, minutes: a.minutes, rpe: a.rpe, notes: '', when });
  };
  App.actions['activity-save'] = () => {
    const act = A.find(S.actId); if (!act) return; const min = minutes();
    if (!min) { UI.toast(S.minutes ? 'Type the minutes, like 75' : 'Pick the minutes'); const f = UI.q('.ac-min'); if (f) f.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    const when = App.readWhen('act-when'); if (when.backdated && (!when.date || when.date > Engine.today())) { UI.toast('Pick a date that is not in the future'); return; }
    save({ act, variantId: variantId(), name: S.name.trim(), minutes: min, rpe: S.rpe, notes: S.notes.trim(), when });
  };
})();
