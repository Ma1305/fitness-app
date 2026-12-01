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
  A.MODEL = MODEL;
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

  const sportName = (s) => s.dayName || (A.find(s.activity.id) || {}).name || 'Activity';
  const whenText = (s, date) => { const d = Math.round((Engine.parse(date) - Engine.parse(s.date)) / 864e5); return d <= 0 ? 'earlier today' : d === 1 ? 'yesterday' : `${d} days ago`; };
  const joinAnd = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

  // Bodyweight exercise last done without added load: nothing to make lighter.
  const unloaded = (ex, sessions, date) => {
    if (Engine.loadType(ex) !== 'bodyweight') return false;
    const hist = Engine.history(sessions || [], ex.id, null, date); const last = hist[hist.length - 1];
    return !last || !last.sets.some((s) => s.w > 0);
  };

  // What the sport-fatigue rule does to one exercise on a date; null when nothing applies.
  A.assess = (ex, sessions, date) => {
    if (!ex || Engine.loadType(ex) === 'cardio' || ex.timed) return null;
    date = date || Engine.today();
    const { residual, top } = A.residualDetail(sessions, date);
    const groups = primaryGroups(ex).filter((g) => (residual[g] || 0) >= MODEL.mention);
    if (!groups.length) return null;
    const peak = Math.max(...groups.map((g) => residual[g]));
    const src = groups.map((g) => top[g]).sort((a, b) => b.v - a.v)[0].session;
    const lead = `${sportName(src)} ${whenText(src, date)} loaded your ${joinAnd(groups)}`;
    if (peak >= MODEL.trim) {
      const light = !unloaded(ex, sessions, date);
      return { trim: true, light, source: src, groups, note: light ? `${lead}: 5% lighter and one rep further from failure. The exact numbers are an estimate.` : `${lead}: stop one rep further from failure. The exact numbers are an estimate.` };
    }
    return { trim: false, source: src, groups, note: `${lead}, so they may still be a bit tired. No change to the numbers; ease off if the first set feels heavy.` };
  };

  if (!Engine.adjusters) Engine.adjusters = [];
  Engine.adjusters.push((ex, ctx) => {
    const r = A.assess(ex, ctx.sessions, ctx.date);
    if (!r) return null;
    if (!r.trim) return { note: r.note };
    return r.light ? { loadFactor: MODEL.loadFactor, rirDelta: MODEL.rirDelta, note: r.note } : { rirDelta: MODEL.rirDelta, note: r.note };
  });

  A.describe = (s) => {
    const a = (s && s.activity) || {}; const act = A.find(a.id); const v = act ? A.variant(act, a.variantId) : null;
    return [v && act.variants.length > 1 ? v.label : '', a.minutes ? `${a.minutes} min` : '', a.kcal ? `≈${a.kcal} kcal` : '', s && s.approx ? 'from memory' : ''].filter(Boolean).join(' · ');
  };

  // Workout banner: only for exercises whose stored target actually carries the trim note.
  const block = (session) => {
    if (!session || !session.exercises) return '';
    const bySrc = new Map();
    for (const x of session.exercises) {
      const ex = Engine.ex(x.exId); const r = A.assess(ex, Store.sessions, session.date);
      if (!r || !r.trim || !x.target || !(x.target.rationale || []).includes(r.note)) continue;
      if (!bySrc.has(r.source.id)) bySrc.set(r.source.id, { src: r.source, light: [], rir: [] });
      bySrc.get(r.source.id)[r.light ? 'light' : 'rir'].push(ex.name);
    }
    return Array.from(bySrc.values()).map(({ src, light, rir }) => `<div class="banner info"><div><b>${h(sportName(src))} ${whenText(src, session.date)}.</b> ${light.length ? `${h(joinAnd(light))}: 5% lighter, one more rep left in the tank. ` : ''}${rir.length ? `${h(joinAnd(rir))}: one more rep left in the tank. ` : ''}An estimate from your logged sport.</div></div>`).join('');
  };
  if (!App.workoutBlocks) App.workoutBlocks = [];
  App.workoutBlocks.push(block);

  // ---------- logging sheet ----------
  const S = (A.form = { actId: null, variantId: null, minutes: '', rpe: null, name: '', notes: '' });
  const sorted = () => list().slice().sort((a, b) => (a.id === 'other') - (b.id === 'other') || a.name.localeCompare(b.name));
  const matches = (a, q) => { const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean); const hay = [a.name, ...(a.aliases || [])].join(' ').toLowerCase(); return words.every((w) => hay.includes(w)); };

  const openPicker = () => {
    UI.sheet(`<h2>Log a sport</h2><div class="search"><input class="input" id="act-q" placeholder="Search (e.g. football, hike)"></div><div class="list card flush" id="act-list"></div>`);
    const draw = () => {
      const q = UI.el('act-q').value; const items = sorted().filter((a) => a.id === 'other' || matches(a, q));
      UI.el('act-list').innerHTML = items.map((a) => `<button class="list-item" data-act="${h(a.id)}"><div class="grow"><div class="title">${h(a.name)}</div><div class="sub">${h(a.summary || '')}</div></div></button>`).join('');
      UI.qa('[data-act]').forEach((el) => el.addEventListener('click', () => { const act = A.find(el.dataset.act); S.actId = act.id; S.variantId = act.variants[0].id; if (act.id === 'other' && q.trim() && !S.name) S.name = q.trim(); openForm(); }));
    };
    UI.el('act-q').addEventListener('input', draw); draw();
  };

  const estimate = () => {
    const act = A.find(S.actId); const v = A.variant(act, S.variantId); const min = +S.minutes;
    const intensity = Engine.metsIntensity(v.mets); const bw = App.bodyweightKg ? App.bodyweightKg() : null;
    const kcal = min > 0 ? Engine.cardioKcal({ mets: v.mets, minutes: min, weightKg: bw }) : null;
    return { act, v, intensity, kcal, text: `≈ ${v.mets} METs → ${intensity}${min > 0 ? (kcal ? ` · ≈${kcal} kcal` : bw ? '' : ' · add body weight for calories') : ''} (estimate)` };
  };

  const openForm = () => {
    const act = A.find(S.actId); const other = act.id === 'other';
    UI.sheet(`<h2>${h(other ? 'Other sport' : act.name)}</h2>
      <p class="small muted">${h(act.summary || '')} <button class="btn xs ghost" data-action="activity-start">Change</button></p>
      ${other ? `<div class="field"><label>What was it?</label><input class="input" id="act-name" placeholder="e.g. Ultimate frisbee" value="${h(S.name)}"></div>` : ''}
      ${act.variants.length > 1 ? `<div class="field"><label>Type</label><div class="seg" id="act-variant">${act.variants.map((v) => `<button type="button" class="${v.id === S.variantId ? 'on' : ''}" data-v="${h(v.id)}">${h(v.label)}</button>`).join('')}</div></div>` : ''}
      <div class="field"><label>Minutes</label><input class="input num" id="act-min" inputmode="numeric" value="${h(S.minutes)}" placeholder="Active time"></div>
      <div class="field"><label>How hard did it feel? (optional)</label><div class="chips" id="act-rpe"><button type="button" class="chip ${S.rpe == null ? 'on' : ''}" data-v="">Not sure</button>${Array.from({ length: 10 }, (_, i) => `<button type="button" class="chip ${S.rpe === i + 1 ? 'on' : ''}" data-v="${i + 1}">${i + 1}</button>`).join('')}</div><div class="help">1 = very easy, 10 = all-out. Leave it on "Not sure" if you don't remember; the type above is used instead.</div></div>
      ${App.whenFields('act-when', { askDuration: false })}
      <div class="field"><label>Notes (optional)</label><textarea class="input" id="act-notes" placeholder="Anything worth remembering">${h(S.notes)}</textarea></div>
      <div class="small muted" id="act-est" style="margin-bottom:12px"></div>
      <div class="grid2"><button class="btn ghost" data-action="sheet-close">Cancel</button><button class="btn primary" data-action="activity-save">Save</button></div>`);
    App.bindWhen('act-when');
    const upd = () => { UI.el('act-est').textContent = estimate().text; };
    const seg = UI.el('act-variant');
    if (seg) seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.variantId = b.dataset.v; UI.qa('button', seg).forEach((x) => x.classList.toggle('on', x === b)); upd(); });
    const rpe = UI.el('act-rpe');
    rpe.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.rpe = b.dataset.v ? +b.dataset.v : null; UI.qa('button', rpe).forEach((x) => x.classList.toggle('on', x === b)); });
    UI.el('act-min').addEventListener('input', (e) => { S.minutes = e.target.value.trim(); upd(); });
    UI.el('act-notes').addEventListener('input', (e) => { S.notes = e.target.value; });
    if (other) UI.el('act-name').addEventListener('input', (e) => { S.name = e.target.value; });
    upd();
  };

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

  App.todayActions = App.todayActions || [];
  App.todayActions.push({ label: 'Sport', action: 'activity-start' });
  App.actions['activity-start'] = () => {
    if (!list().length) { UI.toast('No activities loaded'); return; }
    if (A.find(S.actId) && UI.el('act-min')) { S.actId = null; openPicker(); return; }
    Object.assign(S, { actId: null, variantId: null, minutes: '', rpe: null, name: '', notes: '' });
    openPicker();
  };
  App.actions['activity-save'] = () => {
    const act = A.find(S.actId); if (!act) return;
    const minutes = Math.round(+S.minutes);
    if (!(minutes > 0)) { UI.toast('Add the minutes'); return; }
    if (act.id === 'other' && !S.name.trim()) { UI.toast('Name the sport'); return; }
    const when = App.readWhen('act-when');
    if (when.backdated && (!when.date || when.date > Engine.today())) { UI.toast('Pick a date that is not in the future'); return; }
    const session = A.buildSession({ id: Store.newId(), act, variantId: S.variantId, name: S.name.trim(), minutes, rpe: S.rpe, notes: S.notes.trim(), when, bodyweightKg: App.bodyweightKg ? App.bodyweightKg() : null, units: App.units() });
    Store.saveSession(session);
    UI.closeSheet(); UI.toast(`${session.dayName} logged`);
    App.go('history');
  };
})();
