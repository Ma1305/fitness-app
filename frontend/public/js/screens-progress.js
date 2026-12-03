/* Progress + History screens. */
(function () {
  const h = UI.h;
  const P = (App.screens.progress = { tab: 'lifts', exId: null, weekOffset: 0 });
  const pr = () => App.profile();

  P.render = () => {
    const tabs = [['lifts', 'Lifts'], ['volume', 'Volume'], ['cardio', 'Cardio'], ['body', 'Body'], ['calendar', 'Calendar']];
    const body = { lifts: P.lifts, volume: P.volume, cardio: P.cardio, body: P.body, calendar: P.calendar }[P.tab]();
    return `<div class="topbar"><h1>Progress</h1></div><div class="seg tabs5" style="margin-bottom:12px">${tabs.map(([k, l]) => `<button class="${P.tab === k ? 'on' : ''}" data-action="pg-tab" data-v="${k}">${l}</button>`).join('')}</div>${body}`;
  };
  App.actions['pg-tab'] = (b) => { P.tab = b.dataset.v; App.render(); };

  // ----- lifts -----
  P.exercisesWithHistory = () => {
    const count = {}; for (const s of Store.doneSessions()) for (const x of s.exercises || []) if (!x.cardio && x.sets.some((t) => t.done && t.type !== 'warm')) count[x.exId] = (count[x.exId] || 0) + 1;
    return Object.keys(count).map((id) => ({ ex: Engine.ex(id), n: count[id] })).filter((o) => o.ex).sort((a, b) => b.n - a.n);
  };
  P.lifts = () => {
    const list = P.exercisesWithHistory();
    if (!list.length) return `<div class="empty"><div class="display">No lifts logged yet</div><p>Finish a workout and your estimated 1RM trend shows up here.</p></div>`;
    if (!P.exId || !list.some((o) => o.ex.id === P.exId)) P.exId = list[0].ex.id;
    const ex = Engine.ex(P.exId); const hist = Engine.history(Store.sessions, ex.id);
    const best = Engine.bestE1rm(hist); const bestSet = Engine.bestSet(hist);
    const bw = Engine.loadType(ex) === 'bodyweight';
    const rows = hist.slice(-12).reverse().map((hh) => `<tr><td>${UI.fmtDate(hh.date, { month: 'short', day: 'numeric' })}</td><td>${hh.sets.map((s) => `${bw && !s.w ? 'BW' : App.fmtW(s.w)}×${ex.timed ? s.sec + 's' : s.reps}`).join(', ')}</td><td class="num">${ex.timed || (bw && !hh.sets.some((s) => s.w)) ? '—' : App.fmtW(Math.max(...hh.sets.map((s) => Engine.e1rm(s.w, s.reps, 0))))}</td></tr>`).join('');
    return `<div class="field"><select class="input" id="pg-ex" data-action-change="pg-ex">${list.map((o) => `<option value="${o.ex.id}" ${o.ex.id === P.exId ? 'selected' : ''}>${h(o.ex.name)} (${o.n})</option>`).join('')}</select></div>
      <div class="stat-row"><div class="stat"><div class="v">${ex.timed ? (bestSet ? bestSet.sec + '<small>s</small>' : '—') : bw && !best.at?.w ? (bestSet ? bestSet.reps + '<small>reps</small>' : '—') : App.fmtW(best.best, 0).replace(' ' + App.units(), '<small>' + App.units() + '</small>')}</div><div class="l">${ex.timed ? 'best hold' : bw && !best.at?.w ? 'best reps' : 'best est. 1RM'}</div></div>
        <div class="stat"><div class="v">${bestSet ? (bw && !bestSet.w ? 'BW' : App.fmtW(bestSet.w, 0).replace(' ' + App.units(), '')) + '<small>× ' + (ex.timed ? bestSet.sec + 's' : bestSet.reps) + '</small>' : '—'}</div><div class="l">best set</div></div>
        <div class="stat"><div class="v">${hist.length}</div><div class="l">sessions</div></div></div>
      ${ex.timed ? '' : `<div class="card"><div class="card-title"><h3>Estimated 1RM</h3><span class="tiny faint">Epley/Brzycki mean · ±5–10%</span></div><div class="chart-wrap"><canvas id="ch-e1rm"></canvas></div><div class="legend"><span><i style="background:var(--s1)"></i>est. 1RM</span><span><i style="background:var(--s2)"></i>top set weight</span></div></div>`}
      <div class="card"><div class="card-title"><h3>Recent sessions</h3></div><table class="data"><thead><tr><th>Date</th><th>Sets</th><th style="text-align:right">e1RM</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  };
  P.mountLifts = () => {
    const sel = UI.el('pg-ex'); if (sel) sel.addEventListener('change', () => { P.exId = sel.value; App.render(); });
    const ex = Engine.ex(P.exId); if (!ex || ex.timed) return; const hist = Engine.history(Store.sessions, ex.id);
    const labels = hist.map((hh) => UI.fmtDate(hh.date, { month: 'short', day: 'numeric' }));
    const e1 = hist.map((hh) => +Engine.toUser(Math.max(...hh.sets.map((s) => Engine.e1rm(s.w, s.reps, 0))), App.units()).toFixed(1));
    const top = hist.map((hh) => +Engine.toUser(Math.max(...hh.sets.map((s) => s.w || 0)), App.units()).toFixed(1));
    Charts.line('ch-e1rm', labels, [{ label: 'est. 1RM', data: e1 }, { label: 'top set', data: top, dash: [4, 3] }], { yTitle: App.units() });
  };

  // ----- volume -----
  P.volume = () => {
    const wk = Engine.addDays(Engine.weekStart(new Date()), P.weekOffset * 7);
    const vol = Engine.weeklyVolume(Store.sessions, wk);
    const [lo, hi] = Engine.DEFAULTS.weeklySetsTarget[pr().experience || 'beginner'];
    const max = Math.max(hi + 6, ...vol.map((v) => v.sets));
    const rows = vol.map((v) => `<div class="vol-row"><span>${v.group}</span><div class="track"><span class="band" style="left:${(lo / max) * 100}%;width:${((hi - lo) / max) * 100}%"></span><span class="fill ${v.sets > Engine.DEFAULTS.weeklySetsCeiling ? 'over' : ''}" style="width:${Math.min(100, (v.sets / max) * 100)}%"></span></div><span class="n">${v.sets}</span></div>`).join('');
    return `<div class="card"><div class="card-title"><h3>Hard sets per muscle</h3><div class="row"><button class="btn xs ghost" data-action="pg-week" data-d="-1">‹</button><span class="small mono">${P.weekOffset === 0 ? 'this week' : UI.fmtDate(wk, { month: 'short', day: 'numeric' })}</span><button class="btn xs ghost" data-action="pg-week" data-d="1" ${P.weekOffset >= 0 ? 'disabled' : ''}>›</button></div></div>
      ${rows}<div class="tiny faint" style="margin-top:8px">Green band = ${lo}–${hi} sets/week target for your level (fractional: secondary muscles count half). Evidence thins out above ${Engine.DEFAULTS.weeklySetsCeiling}.</div></div>
      <div class="card"><div class="card-title"><h3>Total hard sets, last 8 weeks</h3></div><div class="chart-wrap"><canvas id="ch-vol"></canvas></div></div>`;
  };
  App.actions['pg-week'] = (b) => { P.weekOffset = Math.min(0, P.weekOffset + +b.dataset.d); App.render(); };
  P.mountVolume = () => {
    const labels = [], data = [];
    for (let i = 7; i >= 0; i--) { const wk = Engine.addDays(Engine.weekStart(new Date()), -7 * i); labels.push(UI.fmtDate(wk, { month: 'short', day: 'numeric' })); data.push(Store.doneSessions().filter((s) => Engine.inWeek(s.date, wk)).reduce((a, s) => a + (s.totals ? s.totals.sets : Engine.sessionTotals(s).sets), 0)); }
    Charts.bar('ch-vol', labels, [{ label: 'hard sets', data }]);
  };

  // ----- cardio -----
  P.cardio = () => {
    const entries = [];
    for (const s of Store.doneSessions()) for (const x of s.exercises || []) if (x.cardio && x.cardio.done) entries.push({ date: s.date, ex: Engine.ex(x.exId), name: x.name || s.dayName, c: x.cardio });
    const list = entries.slice(0, 10).map((e) => `<tr><td>${UI.fmtDate(e.date, { month: 'short', day: 'numeric' })}</td><td>${h(e.ex ? e.ex.name : e.name || 'Cardio')}</td><td class="num">${e.c.minutes} min</td><td class="num">${e.c.kcal ? e.c.kcal + ' kcal' : ''}</td></tr>`).join('');
    const z = Engine.hrZones(pr().age, pr().restingHr);
    return `<div class="card"><div class="card-title"><h3>Weekly cardio minutes</h3><span class="tiny faint">vigorous counts double</span></div><div class="chart-wrap"><canvas id="ch-cardio"></canvas></div></div>
      ${z ? `<div class="card"><div class="card-title"><h3>Your heart-rate zones</h3><span class="tiny faint">${z.basis}</span></div><table class="data"><tbody><tr><td>Light</td><td class="num">${z.light[0]}–${z.light[1]} bpm</td></tr><tr><td>Moderate (“zone 2”, can talk)</td><td class="num">${z.moderate[0]}–${z.moderate[1]} bpm</td></tr><tr><td>Vigorous</td><td class="num">${z.vigorous[0]}–${z.vigorous[1]} bpm</td></tr><tr><td>Est. max (208 − 0.7×age)</td><td class="num">${z.max} ±10</td></tr></tbody></table></div>` : '<div class="card small muted">Add your age (and resting HR) in your profile to see heart-rate zones.</div>'}
      <div class="card"><div class="card-title"><h3>Recent cardio</h3></div>${list ? `<table class="data"><tbody>${list}</tbody></table>` : '<div class="small muted">Nothing logged yet.</div>'}</div>`;
  };
  P.mountCardio = () => {
    const labels = [], data = [];
    for (let i = 7; i >= 0; i--) { const wk = Engine.addDays(Engine.weekStart(new Date()), -7 * i); labels.push(UI.fmtDate(wk, { month: 'short', day: 'numeric' })); data.push(Engine.cardioMinutesWeek(Store.sessions, wk).equivalent); }
    Charts.bar('ch-cardio', labels, [{ label: 'minutes', data }], { targetLine: Engine.DEFAULTS.cardioWeeklyMinutes, targetLabel: '150 min (WHO)' });
  };

  // ----- body -----
  P.body = () => {
    const b = Store.body;
    const rows = b.slice(0, 10).map((e) => `<tr><td>${UI.fmtDate(e.date, { month: 'short', day: 'numeric' })}</td><td class="num">${e.weightKg ? App.fmtW(e.weightKg) : '—'}</td><td class="num">${e.waist ? e.waist + ' cm' : ''}</td></tr>`).join('');
    return `<div class="card"><div class="card-title"><h3>Body weight</h3><button class="btn xs ghost" data-action="log-body">Log</button></div>${b.filter((e) => e.weightKg).length >= 2 ? '<div class="chart-wrap"><canvas id="ch-bw"></canvas></div>' : '<div class="small muted">Log two or more entries to see a trend.</div>'}</div>
      ${rows ? `<div class="card"><table class="data"><thead><tr><th>Date</th><th style="text-align:right">Weight</th><th style="text-align:right">Waist</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}`;
  };
  P.mountBody = () => {
    const b = Store.body.filter((e) => e.weightKg).slice().reverse();
    if (b.length >= 2) Charts.line('ch-bw', b.map((e) => UI.fmtDate(e.date, { month: 'short', day: 'numeric' })), [{ label: 'weight', data: b.map((e) => +Engine.toUser(e.weightKg, App.units()).toFixed(1)) }], { yTitle: App.units() });
  };

  // ----- calendar -----
  P.calendar = () => {
    const st = Engine.streaks(Store.sessions, pr().program);
    const days = {}; for (const s of Store.doneSessions()) { const hasLift = (s.exercises || []).some((x) => !x.cardio && x.sets.some((t) => t.done)); const hasCardio = (s.exercises || []).some((x) => x.cardio && x.cardio.done); days[s.date] = (days[s.date] || '') + (hasLift ? 'L' : '') + (hasCardio ? 'C' : ''); }
    const start = Engine.addDays(Engine.weekStart(new Date()), -7 * 11); const today = Engine.today();
    let cells = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<div class="h">${d}</div>`).join('');
    for (let i = 0; i < 84; i++) { const d = Engine.addDays(start, i); const v = days[d] || ''; const cls = v.includes('L') && v.includes('C') ? 'both' : v.includes('L') ? 'on' : v.includes('C') ? 'cardio' : ''; cells += `<div class="d ${cls} ${d === today ? 'today' : ''}" title="${d}">${Engine.parse(d).getDate()}</div>`; }
    return `<div class="stat-row"><div class="stat"><div class="v">${st.total}</div><div class="l">sessions total</div></div><div class="stat"><div class="v">${st.weekStreak}<small>wk</small></div><div class="l">full-week streak</div></div><div class="stat"><div class="v">${st.thisWeek}<small>/ ${st.planned}</small></div><div class="l">this week</div></div></div>
      <div class="card"><div class="card-title"><h3>Last 12 weeks</h3></div><div class="cal">${cells}</div><div class="legend" style="margin-top:8px"><span><i style="background:var(--accent)"></i>lifting</span><span><i style="background:var(--s3)"></i>cardio</span></div></div>`;
  };

  P.mount = () => { ({ lifts: P.mountLifts, volume: P.mountVolume, cardio: P.mountCardio, body: P.mountBody, calendar: () => {} }[P.tab])(); };

  // ----- history -----
  const H = (App.screens.history = {});
  H.render = () => {
    const list = Store.doneSessions();
    if (!list.length) return `<div class="topbar"><h1>History</h1></div><div class="empty"><div class="display">Nothing yet</div><p>Your finished sessions will be listed here.</p></div>`;
    let month = ''; let items = '';
    list.slice(0, 200).forEach((s) => {
      const t = s.totals || Engine.sessionTotals(s); const prs = (t.prs || []).length; const d = Engine.parse(s.date);
      const m = d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      if (m !== month) { items += `${month ? '</div>' : ''}<div class="group-label">${m}</div><div class="card flush list">`; month = m; }
      const cardioOnly = s.kind === 'activity' || (!t.sets && t.cardioMin > 0);
      items += `<button class="list-item" data-action="hist-open" data-id="${s.id}"><div class="datebox ${cardioOnly ? 'cardio' : ''}"><b>${d.getDate()}</b><span>${d.toLocaleDateString(undefined, { weekday: 'short' })}</span></div><div class="grow"><div class="title">${h(s.dayName)} ${s.deload ? '<span class="pill">deload</span>' : ''}${s.backdated ? '<span class="pill">logged later</span>' : ''}</div><div class="sub">${s.kind === 'activity' && window.Activities ? h(Activities.describe(s)) : `${t.sets} sets${t.cardioMin ? ` · ${t.cardioMin} min cardio` : ''}${t.durationMin != null ? ` · ${UI.fmtDur(t.durationMin)}` : ''}`}</div></div>${prs ? `<span class="pill pr">${prs} PR</span>` : ''}${UI.icon('chev')}</button>`;
    });
    return `<div class="topbar"><h1>History</h1><span class="small muted">${list.length} sessions</span></div>${items}</div>`;
  };
  App.actions['hist-open'] = (b) => {
    const s = Store.sessions.find((x) => x.id === b.dataset.id); if (!s) return;
    const t = s.totals || Engine.sessionTotals(s);
    const ex = (s.exercises || []).map((x) => { const e = Engine.ex(x.exId); const name = e ? e.name : x.name; if (x.cardio) return `<div class="row between" style="padding:8px 0;border-top:1px solid var(--line)"><b>${h(name)}</b><span class="mono small">${x.cardio.minutes} min${x.cardio.kcal ? ' · ' + x.cardio.kcal + ' kcal' : ''}</span></div>`; const sets = x.sets.filter((q) => q.done && q.type !== 'warm'); if (!sets.length) return ''; return `<div style="padding:8px 0;border-top:1px solid var(--line)"><b>${h(name)}</b><div class="mono small muted">${sets.map((q) => `${e && Engine.loadType(e) === 'bodyweight' && !q.w ? 'BW' : App.fmtW(q.w)}×${e && e.timed ? q.sec + 's' : q.reps}${q.rir != null ? '@' + q.rir : ''}`).join('  ')}</div></div>`; }).join('');
    const st = new Date(s.startedAt || Engine.parse(s.date)); const pad = (n) => String(n).padStart(2, '0');
    const edit = `<details class="acc" style="margin-top:12px"><summary>Edit date and time</summary><div class="grid3" style="margin-top:8px"><div class="field"><label>Date</label><input class="input" type="date" id="hw-date" value="${s.date}" max="${Engine.today()}"></div><div class="field"><label>Start</label><input class="input" type="time" id="hw-time" value="${pad(st.getHours())}:${pad(st.getMinutes())}"></div><div class="field"><label>Minutes</label><input class="input num" type="number" min="1" inputmode="numeric" id="hw-min" value="${t.durationMin != null ? t.durationMin : ''}" placeholder="optional"></div></div><button class="btn sm" data-action="hist-when-save" data-id="${s.id}">Save date and time</button></details>`;
    UI.sheet(`<h2>${h(s.dayName)}</h2><div class="small muted">${UI.fmtDate(s.date, { weekday: 'long', month: 'long', day: 'numeric' })} · ${s.kind === 'activity' && window.Activities ? h(Activities.describe(s)) : `${t.sets} sets · ${UI.fmtDur(t.durationMin)}`}${s.backdated ? ' · logged later' : ''}${s.approx ? ', from memory' : ''}</div>${s.readiness ? `<div class="tiny faint">Check-in: sleep ${s.readiness.sleep}, soreness ${s.readiness.soreness}, energy ${s.readiness.energy}</div>` : ''}<div style="margin-top:8px">${ex}</div>${s.notes ? `<p class="small" style="margin-top:10px"><i>${h(s.notes)}</i></p>` : ''}${edit}<div class="row" style="margin-top:14px"><button class="btn danger sm" data-action="hist-delete" data-id="${s.id}">Delete</button></div>`);
  };
  App.actions['hist-when-save'] = (b) => {
    const s = Store.sessions.find((x) => x.id === b.dataset.id); if (!s) return;
    const date = UI.el('hw-date').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { UI.toast('Pick a date'); return; }
    const [hh, mm] = (UI.el('hw-time').value || '12:00').split(':').map(Number);
    const start = Engine.parse(date); start.setHours(hh || 0, mm || 0, 0, 0);
    const minutes = +UI.el('hw-min').value > 0 ? Math.round(+UI.el('hw-min').value) : null;
    const next = JSON.parse(JSON.stringify(s));
    Object.assign(next, { date, startedAt: start.toISOString(), endedAt: minutes ? new Date(start.getTime() + minutes * 60000).toISOString() : null });
    next.totals = Object.assign({}, s.totals || Engine.sessionTotals(s), { durationMin: minutes });
    if (next.kind === 'activity' && minutes && next.activity) {
      const old = next.activity.minutes || minutes; const scale = (k) => (k == null ? null : Math.round((k * minutes) / old));
      next.activity.minutes = minutes; next.activity.kcal = scale(next.activity.kcal);
      (next.exercises || []).forEach((x) => { if (x.cardio) { x.cardio.minutes = minutes; x.cardio.kcal = scale(x.cardio.kcal); } });
      next.totals.cardioMin = minutes;
    }
    Store.saveSession(next); UI.closeSheet(); UI.toast('Saved');
  };
  App.actions['hist-delete'] = async (b) => { UI.closeSheet(); if (await UI.confirm('Delete this session?', 'This cannot be undone.', 'Delete', true)) Store.deleteSession(b.dataset.id); };
})();
