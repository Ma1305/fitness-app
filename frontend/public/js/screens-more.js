/* More: program, body log, evidence, settings, export. */
(function () {
  const h = UI.h;
  const M = (App.screens.more = {});
  const pr = () => App.profile();

  M.render = () => {
    const v = App.params.view || 'menu';
    const back = v === 'menu' ? '' : `<button class="iconbtn" data-action="more-view" data-v="menu" aria-label="Back">${UI.icon('back')}</button>`;
    const titles = { menu: 'More', program: 'Program', body: 'Body', evidence: 'Evidence', settings: 'Settings' };
    const views = { menu: M.menu, program: M.program, body: M.body, evidence: M.evidence, settings: M.settings };
    const ext = M.extView(v);
    const body = ext ? ext.render() : (views[v] || M.menu)();
    return `<div class="topbar"><div class="row">${back}<h1>${h(ext ? ext.title : titles[v] || 'More')}</h1></div></div>${body}`;
  };
  M.extView = (id) => (App.moreViews.find((x) => x.id === id) || null);
  M.mount = (root) => {
    const v = App.params.view || 'menu'; const ext = M.extView(v);
    if (ext && ext.mount) ext.mount(root);
    if (v === 'body' && App.params.add) { App.params.add = false; App.actions['body-add'](); }
  };
  App.actions['more-view'] = (b) => App.go('more', { view: b.dataset.v });

  const ICONS = { program: ['plan', 'var(--plate-20)'], body: ['body', 'var(--plate-10)'], evidence: ['book', 'var(--s3)'], settings: ['gear', 'var(--ink-3)'], setup: ['wrench', 'var(--s2)'], routines: ['repeat', 'var(--plate-25)'] };
  const item = (attrs, id, title, desc, chev) => { const [icon, colour] = ICONS[id] || ['plan', 'var(--ink-3)']; return `<button class="list-item" ${attrs}><span class="li-icon" style="--c:${colour}">${UI.icon(icon)}</span><div class="grow"><div class="title">${title}</div><div class="sub">${desc}</div></div>${chev ? UI.icon('chev') : ''}</button>`; };
  Object.assign(ICONS, { 'export': ['download', 'var(--ink-3)'], out: ['exit', 'var(--bad)'] });
  M.menu = () => `<div class="card flush list">
      ${[['program', 'Program', 'Your split, exercises and weekly volume'], ['body', 'Body & measurements', 'Weight, waist and more, whenever you like'], ['evidence', 'Evidence', 'Where the numbers come from, and the myths this app avoids'], ['settings', 'Settings', 'Units, theme, rest timer, weight steps, plates, profile']].map(([v, t, d]) => item(`data-action="more-view" data-v="${v}"`, v, t, d, true)).join('')}
      ${App.moreViews.map((x) => item(`data-action="more-view" data-v="${h(x.id)}"`, x.id, h(x.title), h(x.desc || ''), true)).join('')}
    </div>
    <div class="card flush list">${item('data-action="export-json"', 'export', 'Export backup (JSON)', 'Everything: profile, program, sessions, body log')}${item('data-action="export-csv"', 'export', 'Export sets (CSV)', 'One row per logged set, opens in Excel/Numbers')}</div>
    <div class="card flush list">${item('data-action="sign-out"', 'out', 'Sign out', h(Store.user ? Store.user.email : ''))}</div>
    <p class="tiny faint" style="text-align:center">Mani Gym · ${Store.online ? 'online' : 'offline, changes sync later'} · <a href="CREDITS.md" target="_blank">credits</a></p>`;

  // ----- program -----
  M.program = () => {
    const p = pr().program; if (!p) return '<div class="empty">No program. <button class="btn primary" data-action="edit-profile">Build one</button></div>';
    const vol = Engine.programWeeklySets(p); const [lo, hi] = Engine.DEFAULTS.weeklySetsTarget[pr().experience || 'beginner'];
    const names = { fullbody: 'Full body', upperlower: 'Upper / lower', five: 'Upper, lower, push, pull, legs', ppl: 'Push / pull / legs ×2' };
    const days = p.days.map((d, i) => `<div class="card"><div class="card-title"><h3>${h(d.name)}</h3><span class="small muted">~${Engine.estimateMinutes(d.exercises, pr().settings, pr())} min</span></div>
      ${d.exercises.map((x, j) => { const ex = Engine.ex(x.exId); if (!ex) return ''; const cardio = ex.equipment === 'cardio'; return `<div class="row between" style="padding:7px 0;border-top:1px solid var(--line)"><div class="row" style="gap:8px"><img class="thumb" style="width:44px;height:33px" src="${UI.exImg(ex, 0)}" alt=""><div><div class="small" style="font-weight:600">${h(ex.name)}</div><div class="tiny faint">${cardio ? `${x.minutes || 15} min · ${x.optional ? 'optional, ' : ''}after lifting` : `${x.sets} sets · ${Engine.repRangeFor(ex, pr()).join('–')} ${ex.timed ? 's' : 'reps'}`}</div></div></div><div class="row" style="gap:4px">${cardio ? '' : `<button class="btn xs ghost" data-action="prog-sets" data-d="${i}" data-j="${j}" data-n="-1">−</button><button class="btn xs ghost" data-action="prog-sets" data-d="${i}" data-j="${j}" data-n="1">+</button>`}<button class="btn xs ghost" data-action="prog-swap" data-d="${i}" data-j="${j}">${UI.icon('swap')}</button><button class="btn xs ghost" data-action="prog-remove" data-d="${i}" data-j="${j}">${UI.icon('trash')}</button></div></div>`; }).join('')}
      <button class="btn xs ghost" style="margin-top:8px" data-action="prog-add" data-d="${i}">${UI.icon('plus')} add exercise</button></div>`).join('');
    return `<div class="card soft"><div class="row between"><div><b>${names[p.split] || p.split}</b><div class="small muted">${p.daysPerWeek} days/week · started ${UI.fmtDate(p.weekStart, { month: 'short', day: 'numeric' })}${App.deloadActive() ? ' · deload week on' : ''}</div></div><button class="btn sm" data-action="edit-profile">Rebuild</button></div>
      ${(p.notes || []).map((n) => `<p class="small muted" style="margin:8px 0 0">${h(n)}</p>`).join('')}</div>
      <div class="card"><div class="card-title"><h3>Planned weekly sets per muscle</h3><span class="tiny faint">target ${lo}–${hi}</span></div>${vol.map((v) => `<div class="vol-row"><span>${v.group}</span><div class="track"><span class="band" style="left:${(lo / 30) * 100}%;width:${((hi - lo) / 30) * 100}%"></span><span class="fill ${v.sets > Engine.DEFAULTS.weeklySetsCeiling ? 'over' : ''}" style="width:${Math.min(100, (v.sets / 30) * 100)}%"></span></div><span class="n">${v.sets}</span></div>`).join('')}<div class="tiny faint" style="margin-top:6px">Counts primary muscles as 1 set and secondary as ½. Beginners start at the low end and add sets every few weeks.</div></div>
      ${days}
      <div class="card"><div class="row between"><div><b>Deload week</b><div class="small muted">Half the sets, 10% lighter, leave 4+ reps in the tank.</div></div><button class="btn sm ${App.deloadActive() ? 'danger' : ''}" data-action="prog-deload-toggle">${App.deloadActive() ? 'End deload' : 'Start now'}</button></div></div>`;
  };
  const saveProgram = (p) => Store.saveProfile({ program: p });
  App.actions['prog-sets'] = (b) => { const p = JSON.parse(JSON.stringify(pr().program)); const x = p.days[+b.dataset.d].exercises[+b.dataset.j]; x.sets = Math.max(1, Math.min(6, x.sets + +b.dataset.n)); saveProgram(p); };
  App.actions['prog-deload-toggle'] = () => { const p = Object.assign({}, pr().program); const wk = Engine.weekStart(new Date()); if (App.deloadActive()) { p.deloadUntil = null; } else { p.deloadUntil = Engine.addDays(wk, 6); p.lastDeloadWeek = wk; } saveProgram(p); };
  const pickerSheet = (title, filter, onPick) => {
    const list = () => { const ql = ((UI.el('pk-q') || {}).value || '').toLowerCase(); const items = App.exSearch(App.allExercises().filter(filter), ql); UI.el('pk-list').innerHTML = items.slice(0, 50).map((e) => `<button class="list-item" data-pk="${e.id}"><img class="thumb" src="${UI.exImg(e, 0)}" alt=""><div class="grow"><div class="title">${h(e.name)}</div><div class="sub">${e.equipment} · ${(e.primary || []).join(', ')}</div></div></button>`).join(''); UI.qa('[data-pk]').forEach((el) => el.addEventListener('click', () => { onPick(el.dataset.pk); UI.closeSheet(); })); };
    UI.sheet(`<h2>${h(title)}</h2><div class="search"><input class="input" id="pk-q" placeholder="Search"></div><div class="list card flush" id="pk-list"></div>`); UI.el('pk-q').addEventListener('input', list); list();
  };
  App.actions['prog-swap'] = (b) => { const d = +b.dataset.d, j = +b.dataset.j; const cur = Engine.ex(pr().program.days[d].exercises[j].exId); pickerSheet('Swap ' + cur.name, (e) => e.id !== cur.id && e.equipment !== 'cardio', (id) => { const p = JSON.parse(JSON.stringify(pr().program)); p.days[d].exercises[j].exId = id; saveProgram(p); }); };
  App.actions['prog-add'] = (b) => { const d = +b.dataset.d; pickerSheet('Add to ' + pr().program.days[d].name, () => true, (id) => { const p = JSON.parse(JSON.stringify(pr().program)); const ex = Engine.ex(id); if (ex && ex.equipment === 'cardio') p.days[d].exercises.push({ exId: id, slot: 'cardio', sets: 1, startSets: 1, minutes: (ex.cardio && ex.cardio.defaults.minutes) || 20, optional: true }); else p.days[d].exercises.push({ exId: id, slot: 'custom', sets: (Engine.DEFAULTS.sets[pr().experience] || Engine.DEFAULTS.sets.adaptive).normal, startSets: 2 }); saveProgram(p); }); };
  App.actions['prog-remove'] = async (b) => { if (await UI.confirm('Remove from program?', '', 'Remove', true)) { const p = JSON.parse(JSON.stringify(pr().program)); p.days[+b.dataset.d].exercises.splice(+b.dataset.j, 1); saveProgram(p); } };

  // ----- body -----
  M.body = () => {
    const rows = Store.body.slice(0, 60).map((e) => `<tr><td>${UI.fmtDate(e.date, { month: 'short', day: 'numeric' })}</td><td class="num">${e.weightKg ? App.fmtW(e.weightKg) : '—'}</td><td class="num">${['waist', 'chest', 'hips', 'arm', 'thigh'].filter((k) => e[k]).map((k) => `${k} ${e[k]}`).join(', ')}</td><td><button class="btn xs ghost" data-action="body-del" data-id="${e.id}">${UI.icon('trash')}</button></td></tr>`).join('');
    return `<button class="btn primary full big" data-action="body-add">${UI.icon('plus')} Log an entry</button><p class="small muted" style="margin:10px 0">Log whenever you like. Weight is best measured the same way each time (e.g. mornings); the trend matters, not any single day.</p>${rows ? `<div class="card"><table class="data"><thead><tr><th>Date</th><th style="text-align:right">Weight</th><th style="text-align:right">Measurements (cm)</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}`;
  };
  App.actions['body-add'] = () => {
    const u = App.units();
    UI.sheet(`<h2>Body entry</h2><div class="grid2"><div class="field"><label>Date</label><input class="input" type="date" id="bd-date" value="${Engine.today()}"></div><div class="field"><label>Weight (${u})</label><input class="input num" id="bd-w" inputmode="decimal"></div></div>
      <div class="eyebrow" style="margin:4px 0 8px">Measurements, cm (all optional)</div><div class="grid3">${['waist', 'chest', 'hips', 'arm', 'thigh'].map((k) => `<div class="field"><label>${k}</label><input class="input num" id="bd-${k}" inputmode="decimal"></div>`).join('')}</div>
      <button class="btn primary full" data-action="body-save">Save</button>`);
  };
  App.actions['body-save'] = () => {
    const g = (id) => { const v = UI.el(id).value.trim(); return v === '' ? null : +v; };
    const w = g('bd-w'); const entry = { id: Store.newId(), date: UI.el('bd-date').value || Engine.today(), weightKg: w != null ? Engine.fromUser(w, App.units()) : null, createdAt: new Date().toISOString() };
    ['waist', 'chest', 'hips', 'arm', 'thigh'].forEach((k) => { const v = g('bd-' + k); if (v != null) entry[k] = v; });
    if (entry.weightKg == null && !['waist', 'chest', 'hips', 'arm', 'thigh'].some((k) => entry[k] != null)) { UI.toast('Enter at least one value'); return; }
    Store.saveBody(entry); if (entry.weightKg) Store.saveProfile({ bodyweightKg: entry.weightKg }); UI.closeSheet(); UI.toast('Logged');
  };
  App.actions['body-del'] = async (b) => { if (await UI.confirm('Delete entry?', '', 'Delete', true)) Store.deleteBody(b.dataset.id); };

  // ----- evidence -----
  M.evidence = () => {
    const E = window.EVIDENCE;
    const badge = (s) => `<span class="pill ${s === 'strong' ? 'good' : s === 'moderate' ? '' : 'pr'}">${s}</span>`;
    const sec = E.sections.map((s) => `<details class="acc"><summary>${h(s.title)}</summary>${s.items.map((it) => `<div style="margin:8px 0 12px"><div class="small">${badge(it.strength)} ${h(it.claim)}</div><div class="cite">${it.sources.map((src) => `<a href="${h(src.url)}" target="_blank" rel="noopener">${h(src.label)}</a>`).join(' · ')}</div></div>`).join('')}</details>`).join('');
    const myths = E.myths.map((m) => `<div style="margin:8px 0 12px"><div class="small"><b>“${h(m.myth)}”</b> — ${h(m.truth)}</div><div class="cite">${m.sources.map((src) => `<a href="${h(src.url)}" target="_blank" rel="noopener">${h(src.label)}</a>`).join(' · ')}</div></div>`).join('');
    return `<p class="small muted">Every default in this app traces to a source below. Labels: <span class="pill good">strong</span> replicated meta-analyses or guidelines, <span class="pill">moderate</span> direction clear but exact numbers not, <span class="pill pr">weak</span> consensus or few trials.</p>
      <div class="card">${sec}</div>
      <div class="card"><h3 style="margin-bottom:6px">Things this app will not tell you</h3>${myths}</div>
      <div class="card"><h3 style="margin-bottom:6px">Safety</h3>${E.safety}</div>
      <div class="card soft small">${E.disclaimer}</div>`;
  };

  // ----- settings -----
  M.settings = () => {
    const p = pr(); const s = p.settings || {}; const u = Engine.units(p);
    const plates = s.plates || Engine.DEFAULTS.plates[u]; const allPlates = Engine.DEFAULTS.plates[u];
    const sw = (key, title, desc, on) => `<div class="switch"><div><div class="t">${title}</div><div class="d">${desc}</div></div><button class="toggle ${on ? 'on' : ''}" data-action="set-toggle" data-k="${key}" aria-pressed="${on}"></button></div>`;
    return `<div class="card">${sw('restTimer', 'Rest timer', `Counts down after each set (${Math.round((s.restCompound || Engine.DEFAULTS.rest.compound) / 60)}–${Math.round(Engine.DEFAULTS.rest.compoundHeavy / 60)} min compounds, ${Math.round((s.restIsolation || Engine.DEFAULTS.rest.isolation))} s isolation) with a beep.`, !!s.restTimer)}
      ${sw('warmups', 'Warm-up sets', 'Adds ramp-up sets before the first heavy lift of a session.', !!s.warmups)}
      <div class="grid2" style="margin-top:10px"><div class="field"><label>Compound rest (s)</label><input class="input num" id="st-rc" inputmode="numeric" value="${s.restCompound || ''}" placeholder="auto"></div><div class="field"><label>Isolation rest (s)</label><input class="input num" id="st-ri" inputmode="numeric" value="${s.restIsolation || ''}" placeholder="${Engine.DEFAULTS.rest.isolation}"></div></div></div>
      <div class="card"><div class="field"><label>Theme</label><div class="seg" data-seg-theme>${[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => `<button class="${(s.theme || 'system') === k ? 'on' : ''}" data-action="set-theme" data-v="${k}">${l}</button>`).join('')}</div></div>
      <div class="field"><label>Units</label><div class="seg">${['kg', 'lb'].map((x) => `<button class="${u === x ? 'on' : ''}" data-action="set-units" data-v="${x}">${x}</button>`).join('')}</div><div class="help">Everything is stored in kg and converted, so switching is safe.</div></div></div>
      <div class="card"><div class="card-title"><h3>Weight steps</h3></div><div class="grid2">${Engine.STEP_TYPES.map(([k, l]) => `<div class="field"><label>${l} (${u})</label><input class="input num" id="st-step-${k}" inputmode="decimal" value="${Engine.settingsStepUser(k, p) || ''}" placeholder="${Engine.DEFAULTS.increments[k][u]}"></div>`).join('')}</div><div class="help">Smallest jump your gym's equipment allows. Leave blank for the default. A load step set on one exercise still wins.</div></div>
      <div class="card"><div class="card-title"><h3>Plate calculator</h3></div><div class="field"><label>Bar weight (${u})</label><input class="input num" id="st-bar" inputmode="decimal" value="${s.barWeight || Engine.DEFAULTS.bar[u]}"></div><div class="field"><label>Plates available</label><div class="chips">${allPlates.map((pl) => `<button class="chip ${plates.includes(pl) ? 'on' : ''}" data-action="set-plate" data-v="${pl}">${pl}</button>`).join('')}</div></div></div>
      <div class="card"><div class="row between"><div><b>Profile & program</b><div class="small muted">${h(p.name)} · ${App.GOAL_LABEL[p.goal] || p.goal} · ${App.EXP_LABEL[p.experience] || p.experience} · ${p.daysPerWeek} d/wk · ${p.sessionMinutes} min</div></div><button class="btn sm" data-action="edit-profile">Edit</button></div></div>
      <div class="card"><div class="row between"><div><b>Install on your phone</b><div class="small muted">Open the site in Safari/Chrome → Share → “Add to Home Screen”. Works offline; syncs when back online.</div></div></div></div>
      <button class="btn full" data-action="set-save">Save rest times, steps & bar</button>`;
  };
  const saveSettings = (patch) => Store.saveProfile({ settings: Object.assign({}, pr().settings || {}, patch) });
  App.actions['set-toggle'] = (b) => { const k = b.dataset.k; saveSettings({ [k]: !(pr().settings || {})[k] }); };
  App.actions['set-theme'] = (b) => { App.applyTheme(b.dataset.v); saveSettings({ theme: b.dataset.v }); };
  App.actions['set-units'] = (b) => { const u = b.dataset.v; Store.saveProfile({ units: u, settings: Object.assign({}, pr().settings || {}, { plates: firebase.firestore.FieldValue.delete(), barWeight: firebase.firestore.FieldValue.delete() }) }); };
  App.actions['set-plate'] = (b) => { const u = Engine.units(pr()); const cur = ((pr().settings || {}).plates || Engine.DEFAULTS.plates[u]).slice(); const v = +b.dataset.v; const i = cur.indexOf(v); if (i >= 0) cur.splice(i, 1); else cur.push(v); saveSettings({ plates: cur.sort((a, c) => c - a) }); };
  App.actions['set-save'] = () => { const rc = +UI.el('st-rc').value || null, ri = +UI.el('st-ri').value || null, bar = +UI.el('st-bar').value || null; saveSettings({ restCompound: rc || firebase.firestore.FieldValue.delete(), restIsolation: ri || firebase.firestore.FieldValue.delete(), barWeight: bar || firebase.firestore.FieldValue.delete(), steps: readSteps() }); UI.toast('Saved'); };
  // blank, zero, negative, non-numeric or oversized entries are deleted (the profile is saved with merge), so that type uses its default
  const readSteps = () => {
    const u = Engine.units(pr()); const old = (pr().settings || {}).steps || {}; const out = {};
    for (const [k] of Engine.STEP_TYPES) {
      const el = UI.el('st-step-' + k); if (!el) continue;
      const raw = el.value.trim().replace(',', '.'); const v = +raw;
      const kg = raw && isFinite(v) && v > 0 ? Engine.fromUser(v, u) : 0;
      // an unchanged field keeps the exact stored kg, so the 2-decimal display never drifts the value
      if (old[k] && v === Engine.settingsStepUser(k, pr())) out[k] = old[k];
      else out[k] = kg && kg <= Engine.STEP_MAX_KG ? kg : firebase.firestore.FieldValue.delete();
    }
    return out;
  };

  // ----- export -----
  App.actions['export-json'] = () => UI.download(`gym-backup-${Engine.today()}.json`, JSON.stringify(Store.exportAll(), null, 1));
  App.actions['export-csv'] = () => {
    const u = App.units(); const rows = [['date', 'session', 'exercise', 'set', 'type', `weight_${u}`, 'reps', 'seconds', 'rir', 'cardio_minutes', 'cardio_kcal']];
    for (const s of Store.doneSessions().slice().reverse()) for (const x of s.exercises || []) { const ex = Engine.ex(x.exId); const name = ex ? ex.name : x.name; if (x.cardio) { rows.push([s.date, s.dayName, name, '', 'cardio', '', '', '', '', x.cardio.minutes || '', x.cardio.kcal || '']); continue; } x.sets.forEach((t, i) => { if (t.done) rows.push([s.date, s.dayName, name, i + 1, t.type, t.w == null ? '' : +Engine.toUser(t.w, u).toFixed(2), t.reps || '', t.sec || '', t.rir == null ? '' : t.rir, '', '']); }); }
    UI.download(`gym-sets-${Engine.today()}.csv`, rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
  };
})();
