/* Today: what is due, one button to start it, past workouts to repeat, this week. */
(function () {
  const h = UI.h; const pr = () => App.profile();
  // plan: choices for the next workout made on this screen, forgotten once it starts
  const T = (App.screens.today = { plan: null });
  const fresh = () => ({ day: null, minutes: null, place: 'gym', equipment: null, tired: false });
  T.plan = fresh();

  // ---------- what is due ----------
  const LEGS = ['quads', 'hamstrings', 'glutes', 'calves'];
  const area = (g) => (LEGS.includes(g) ? 'legs' : g === 'core' ? 'abs' : g);
  const title = (a) => a.charAt(0).toUpperCase() + a.slice(1);
  const verb = (a) => (/s$/.test(a) ? 'are' : 'is');
  const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const uniq = (xs) => [...new Set(xs)];
  T.due = () => {
    const p = pr(), sessions = Store.sessions, needs = Engine.muscleNeeds(sessions, p); const rank = Engine.rankDays(p.program, sessions, p); const index = T.plan.day != null && App.programDay(T.plan.day) ? T.plan.day : rank.length ? rank[0].index : 0; const day = App.programDay(index);
    const inDay = day ? uniq(day.exercises.flatMap((x) => Engine.groupsOf(Engine.ex(x.exId) || {}))) : []; const lifted = sessions.filter((s) => s.status === 'done' && s.kind !== 'activity');
    const due = inDay.filter((g) => g !== 'core' && needs[g] && needs[g].need >= 0.45).sort((a, b) => needs[b].need - needs[a].need); const resting = Engine.MUSCLE_GROUPS.filter((g) => needs[g].days != null && needs[g].days < Engine.DEFAULTS.need.restDays);
    return { index, day, needs, due, resting, lifted, inDay };
  };
  const dayWord = (n) => (n <= 0 ? 'today' : n === 1 ? 'yesterday' : Engine.parse(Engine.addDays(Engine.today(), -n)).toLocaleDateString(undefined, { weekday: 'long' }));
  const reason = (d) => {
    const g = d.due[0], out = [];
    if (g) { const a = area(g), n = d.needs[g]; const same = LEGS.includes(g) ? LEGS.map((k) => d.needs[k]) : [n]; const days = same.some((q) => q.days != null) ? Math.min(...same.filter((q) => q.days != null).map((q) => q.days)) : null;
      out.push(days == null ? (d.lifted.length > 1 ? `No ${a} exercises in your last ${Math.min(d.lifted.length, 20)} workouts.` : '') : days >= 7 ? `Last trained ${days} days ago.` : `${+n.sets.toFixed(1)} of ${n.target} sets in the last 7 days.`); }
    const tired = uniq(d.resting.map(area)); if (tired.length) { const n = Math.min(...d.resting.map((k) => d.needs[k].days)); out.push(`${title(list(tired))} ${tired.length > 1 ? 'are' : verb(tired[0])} still recovering from ${dayWord(n)}.`); }
    return out.filter(Boolean).join(' ');
  };
  const bodyLevels = (d) => { const o = {}; const since = Engine.addDays(Engine.today(), -2); const lv = Fig.levels(Store.sessions.filter((s) => s.status === 'done' && s.kind !== 'activity' && s.date > since)); Object.assign(o, lv); d.due.slice(0, 5).forEach((g) => { o[g] = 'due'; }); return o; };

  // ---------- the top of the screen ----------
  const header = () => `<div class="hd"><div class="sp"><b class="t-row">${new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</b>${Store.online ? '' : '<div class="cap">Offline. Changes sync later.</div>'}</div><button class="ib" data-action="today-add" aria-label="Start or log something else">${UI.icon('plus')}</button><button class="ib" data-action="more-view" data-v="menu" aria-label="Program, settings and more">${UI.icon('more')}</button></div>`;
  const stage = (levels, head, text, buttons, chips) => `<header class="stage td-stage">${header()}<div class="td-figs">${Fig.pair(levels, { h: 222 })}</div><div class="shade"></div><div class="td-copy"><h1 class="hero">${h(head)}</h1><p>${h(text)}</p></div><div class="td-cta">${buttons}</div>${chips || ''}</header>`;
  const hero = () => {
    const s = Store.activeSession();
    if (s) {
      const t = Engine.sessionTotals(s), stale = App.isStale(s), name = Engine.sessionName(s);
      if (stale) return stage(Fig.levels([s]), 'Still open', `${name} from ${dayWord(Engine.daysBetween(s.date, Engine.today()))} was never finished. ${t.sets} sets are logged.`, `<button class="btn" data-action="today-close" data-id="${h(s.id)}">Finish it now</button><button class="btn q" data-action="resume-workout">Keep going</button>`);
      return stage(Fig.levels([s]), name, s.backdated ? `Logged for ${UI.fmtDate(s.date)}. ${t.sets} sets so far.` : `${t.sets} sets done, started ${new Date(s.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`, `<button class="btn" data-action="resume-workout">${UI.icon('play')} Resume</button>`);
    }
    const d = T.due(); if (!d.day) return stage({}, 'Set up your plan', 'Answer a few short questions and the app builds your program.', '<button class="btn" data-action="edit-profile">Build my program</button>');
    const today = Store.sessions.filter((q) => q.status === 'done' && q.kind !== 'activity' && q.date === Engine.today());
    const p = pr(), list = d.day.exercises.filter((x) => Engine.ex(x.exId)); const mins = T.plan.minutes || Engine.estimateMinutes(list, p.settings, p, Engine.pace(Store.sessions)); const count = list.filter((x) => Engine.ex(x.exId).equipment !== 'cardio').length;
    const start = (cls, label) => `<button class="btn split ${cls}" data-action="today-start"><span>${label}</span><small>${count} exercises · ${Math.round(mins / 5) * 5} min</small></button>`;
    const chip = (k, label, on) => `<button class="chip ${on ? 'on' : ''}" data-action="today-set" data-k="${k}">${h(label)}${UI.icon('chevd')}</button>`;
    const chips = `<div class="rail td-chips">${chip('day', d.day.name, T.plan.day != null)}${chip('minutes', T.plan.minutes ? `${T.plan.minutes} min` : 'Full length', T.plan.minutes)}${chip('place', { gym: 'My gym', home: 'At home', pick: 'Some equipment' }[T.plan.place], T.plan.place !== 'gym')}${chip('tired', T.plan.tired ? 'Run down' : 'Feeling fine', T.plan.tired)}</div>`;
    if (today.length) { const t = today[0]; const mins2 = t.totals && t.totals.durationMin; return stage(Fig.levels(today), 'Done for today', `${Engine.sessionName(t)}: ${Engine.sessionTotals(t).sets} sets${mins2 ? ` in ${UI.fmtDur(mins2)}` : ''}. ${d.due.length ? `Next up: ${d.day.name}.` : 'Rest and eat.'}`, start('q', `Start ${h(d.day.name)} anyway`)); }
    if (!d.due.length && d.resting.length) return stage(bodyLevels(d), 'Rest day', `${reason(d)} A walk or a sport is fine.`, start('q', `Start ${h(d.day.name)} anyway`), chips);
    const areas = uniq(d.due.map(area)); const head = !d.lifted.length ? 'Start here' : areas.length ? `${title(areas[0])} ${verb(areas[0])} due` : d.day.name;
    return stage(bodyLevels(d), head, d.lifted.length ? reason(d) || `${d.day.name} is next in your plan.` : 'Your first workout. Pick weights you can move with clean form; the app learns from every set.', start('', `Start ${h(d.day.name)}`), chips);
  };

  // ---------- below ----------
  const planRail = () => {
    if (Store.activeSession()) return ''; const d = T.due(); if (!d.day) return ''; const items = d.day.exercises.map((x) => { const ex = Engine.ex(x.exId); if (!ex) return ''; const r = App.recommend(ex, { plannedSets: x.sets }); const t = ex.equipment === 'cardio' ? `${x.minutes || r.minutes} min` : r.isNew ? 'first time' : App.fmtSet(ex, r.plan[0]); return `<button class="td-ex" data-action="open-ex" data-ex="${h(ex.id)}">${Fig.thumb(ex)}<b>${h(ex.name)}</b><span class="cap">${h(t)}</span></button>`; }).join('');
    return `<div class="sec"><h2>In ${h(d.day.name)}</h2><button data-action="more-view" data-v="program">Edit program</button></div><div class="rail" id="rail-plan">${items}</div>`;
  };
  const againRail = () => {
    const past = Store.sessions.filter((s) => s.status === 'done' && s.kind !== 'activity' && (s.exercises || []).some((x) => !x.cardio && (x.sets || []).some((t) => t.done))); if (!past.length) return ''; const seen = new Set(); const cards = [];
    for (const s of past) { const key = s.exercises.filter((x) => !x.cardio).map((x) => x.exId).sort().join(); if (seen.has(key)) continue; seen.add(key); const lv = Fig.levels([s]); cards.push(`<button class="td-again" data-action="open-session" data-id="${h(s.id)}"><b>${h(Engine.sessionName(s))}</b><span class="cap">${title(dayAgo(s.date))}</span>${Fig.body(lv, { h: 150, view: Fig.side(lv) })}</button>`); if (cards.length === 8) break; }
    return `<div class="sec"><h2>Do it again</h2><button data-action="go-tab" data-v="history">All workouts</button></div><div class="rail" id="rail-again">${cards.join('')}</div>`;
  };
  const dayAgo = (ymd) => { const n = Engine.daysBetween(ymd, Engine.today()); return n < 7 ? dayWord(n) : UI.fmtDate(ymd, { day: 'numeric', month: 'short' }); };
  const week = () => {
    const from = Engine.weekStart(new Date()), today = Engine.today(), done = Store.sessions.filter((s) => s.status === 'done'); const goal = Engine.weeklyGoal(pr(), Store.sessions); const lifts = done.filter((s) => s.kind !== 'activity' && Engine.inWeek(s.date, from) && (s.totals || Engine.sessionTotals(s)).sets > 0).length; const cardio = Engine.cardioMinutesWeek(Store.sessions, from);
    const days = Array.from({ length: 7 }, (_, i) => { const d = Engine.addDays(from, i), on = done.filter((s) => s.date === d), lift = on.filter((s) => (s.totals || Engine.sessionTotals(s)).sets > 0), lv = lift.length ? Fig.levels(lift) : null; const inner = lv ? Fig.body(lv, { h: 62, view: Fig.side(lv) }) : on.length ? UI.icon('heart') : '<i class="dot"></i>'; return `<button ${on.length ? `data-action="open-session" data-id="${h(on[0].id)}"` : 'disabled'} class="${d === today ? 'now' : ''}" aria-label="${h(UI.fmtDate(d))}${on.length ? `, ${h(on.map(Engine.sessionName).join(', '))}` : ''}"><span class="f">${inner}</span><span class="mini">${Engine.parse(d).toLocaleDateString(undefined, { weekday: 'narrow' })}</span></button>`; }).join('');
    return `<div class="sec"><h2>This week</h2><span class="cap">${lifts} of ${goal} workouts</span></div><div class="card td-week">${days}</div>${cardio.equivalent || Engine.LEAN_GOALS.includes(pr().goal) ? `<button class="card td-cardio" data-action="today-cardio"><span class="cap">Cardio</span><span class="bar"><i style="width:${Math.min(100, (cardio.equivalent / Engine.DEFAULTS.cardioWeeklyMinutes) * 100)}%"></i></span><span class="cap">${cardio.equivalent} of ${Engine.DEFAULTS.cardioWeeklyMinutes} min</span></button>` : ''}`;
  };
  const notes = () => {
    const p = pr(), out = []; if (Store.activeSession()) return '';
    if (Engine.deloadDue(p.program, Store.sessions, p) && !App.deloadActive()) out.push(`<div class="banner warn">${UI.icon('info')}<div><b>Take an easy week?</b> <span class="cap">${p.experience === 'adaptive' ? 'Two or more lifts have stalled.' : `You are ${Engine.DEFAULTS.deloadEveryWeeks} weeks in.`} Same exercises, half the sets, 10% lighter.</span><div class="row" style="margin-top:8px"><button class="btn sm" data-action="deload-start">Start easy week</button><button class="btn sm q" data-action="deload-skip">Not now</button></div></div></div>`);
    const m = Engine.planMismatch(p, Store.sessions); let hid = ''; try { hid = localStorage.getItem('hidePlanHint'); } catch (e) { /* ignore */ }
    if (m && !out.length && hid !== `${m.plan}-${m.better}`) out.push(`<div class="banner">${UI.icon('info')}<div><b>A ${m.better}-day plan would fit you better.</b> <span class="cap">Your plan is for ${m.plan} days a week and you train about ${m.rate}. With ${m.better} days every muscle comes round in time.</span><div class="row" style="margin-top:8px"><button class="btn sm" data-action="plan-days" data-n="${m.better}">Switch to ${m.better} days</button><button class="btn sm q" data-action="plan-keep" data-v="${m.plan}-${m.better}">Keep ${m.plan}</button></div></div></div>`);
    try { if (UI.isIOS && !UI.standalone() && !localStorage.getItem('installHint')) out.push(`<div class="banner">${UI.icon('share')}<div class="sp"><b>Put it on your Home Screen.</b> <span class="cap">Tap Share, then Add to Home Screen.</span></div><button class="ib" data-action="install-dismiss" aria-label="Dismiss">${UI.icon('x')}</button></div>`); } catch (e) { /* storage blocked */ }
    return out.length ? `<div class="td-notes">${out.join('')}</div>` : '';
  };
  T.render = () => `${hero()}${notes()}${planRail()}${againRail()}${week()}`;

  // ---------- starting ----------
  App.actions['go-today'] = () => App.go('today');
  App.actions['go-tab'] = (b) => App.go(b.dataset.v);
  App.actions['edit-profile'] = () => { UI.closeAll(); App.showOnboarding(Store.profile); };
  App.actions['install-dismiss'] = () => { try { localStorage.setItem('installHint', '1'); } catch (e) { /* ignore */ } App.render(); };
  App.actions['deload-start'] = () => { const wk = Engine.weekStart(new Date()); Store.saveProfile({ program: Object.assign({}, pr().program, { deloadUntil: Engine.addDays(wk, 6), lastDeloadWeek: wk }) }); UI.toast('Easy week on until Sunday'); };
  App.actions['deload-skip'] = () => Store.saveProfile({ program: Object.assign({}, pr().program, { skipDeloadWeek: Engine.weekStart(new Date()) }) });
  App.actions['plan-keep'] = (b) => { try { localStorage.setItem('hidePlanHint', b.dataset.v); } catch (e) { /* ignore */ } App.render(); };
  App.actions['plan-days'] = async (b) => { const n = +b.dataset.n; if (!(await UI.confirm(`Switch to ${n} days a week?`, 'The app builds a new program for it. Your history and exercise notes stay.', 'Switch'))) return; const next = Object.assign({}, pr(), { daysPerWeek: n }); next.program = App.buildPlan(next); Store.saveProfile({ daysPerWeek: n, program: next.program }); T.plan = fresh(); UI.toast('New program ready'); };
  App.actions['today-start'] = () => {
    UI.timer.unlock(); const d = T.due(), p = T.plan; const setup = p.place === 'gym' && !p.minutes ? null : { minutes: p.minutes, place: p.place, equipment: p.equipment };
    T.plan = fresh(); App.createSession(d.index, p.tired ? { sleep: 'poor', soreness: 'none', energy: 'low' } : null, { setup });
  };
  App.actions['today-close'] = (b) => { const s = Store.sessions.find((x) => x.id === b.dataset.id); if (!s) return; if (!App.live.session || App.live.session.id !== s.id) App.live.load(s); const done = App.finishSession(App.live.session); App.render(); if (App.finishPage) App.finishPage(done.id); };

  const EQUIP = [['barbell', 'Barbell'], ['dumbbell', 'Dumbbells'], ['machine', 'Machines'], ['cable', 'Cables'], ['bodyweight', 'Pull-up bar, dips'], ['cardio', 'Cardio machines']];
  const options = (k, rows) => rows.map(([v, t, sub]) => { const on = String(T.plan[k] == null ? '' : T.plan[k]) === String(v == null ? '' : v); return `<button class="li plain ${on ? 'on' : ''}" data-action="today-pick" data-k="${k}" data-v="${v == null ? '' : v}"><span class="sp"><b>${h(t)}</b>${sub ? `<span class="cap">${h(sub)}</span>` : ''}</span><span class="pick">${UI.icon('check')}</span></button>`; }).join('');
  const setSheet = (k) => {
    const p = pr(), planned = +p.sessionMinutes || 60, d = T.due();
    if (k === 'day') { const best = Engine.rankDays(p.program, Store.sessions, p)[0]; return UI.sheet(`<h2>Which workout?</h2><div class="list">${options('day', p.program.days.map((q, i) => [i, q.name, `${best && best.index === i ? 'Fits best today · ' : ''}${uniq(q.exercises.flatMap((x) => Engine.groupsOf(Engine.ex(x.exId) || {})).map(area)).map(title).join(', ')}`]))}</div>`); }
    if (k === 'minutes') return UI.sheet(`<h2>How long do you have?</h2><div class="list">${options('minutes', [[null, 'Full length', `About ${Math.round(Engine.estimateMinutes(d.day.exercises, p.settings, p, Engine.pace(Store.sessions)) / 5) * 5} minutes`]].concat([90, 60, 45, 30].filter((m) => m < planned).map((m) => [m, `${m} minutes`, m <= 30 ? 'The big lifts only' : 'Fewer sets, big lifts first'])))}</div>`);
    if (k === 'tired') return UI.sheet(`<h2>How do you feel?</h2><div class="list">${options('tired', [['', 'Fine', 'Normal plan'], [true, 'Run down', 'Two bad nights or real fatigue: 5% lighter today']])}</div>`);
    const eq = T.plan.equipment || p.equipment || []; UI.sheet(`<h2>Where do you train?</h2><div class="list">${options('place', [['gym', 'My gym', 'Everything in the plan'], ['home', 'At home', 'Swaps exercises for what you have there'], ['pick', 'Somewhere else', 'Pick the equipment below']])}</div>${T.plan.place === 'gym' ? '' : `<div class="field" style="margin-top:14px"><span class="label">What is there?</span><div class="chips">${EQUIP.map(([v, l]) => `<button class="chip ${eq.includes(v) ? 'on' : ''}" data-action="today-equip" data-v="${v}">${l}</button>`).join('')}</div><div class="help">Floor exercises are always included.</div></div><button class="btn" data-action="sheet-close">Done</button>`}`);
  };
  App.actions['today-set'] = (b) => setSheet(b.dataset.k);
  App.actions['today-pick'] = (b) => {
    const { k, v } = b.dataset; UI.haptic(); T.plan[k] = k === 'day' || k === 'minutes' ? (v === '' ? null : +v) : k === 'tired' ? v === 'true' : v;
    if (k === 'place') { T.plan.equipment = v === 'home' ? (App.settings().homeEquipment || ['dumbbell']).slice() : v === 'pick' ? (pr().equipment || []).slice() : null; App.render(); if (v !== 'gym') return setSheet('place'); }
    UI.closeSheet(); App.render();
  };
  App.actions['today-equip'] = (b) => { const e = T.plan.equipment || [], i = e.indexOf(b.dataset.v); if (i >= 0) e.splice(i, 1); else e.push(b.dataset.v); T.plan.equipment = e; if (T.plan.place === 'home') Store.saveProfile({ settings: Object.assign({}, App.settings(), { homeEquipment: e.slice() }) }); setSheet('place'); App.render(); };

  // ---------- the plus button ----------
  const row = (act, icon, t, sub, extra) => `<button class="li plain" data-action="${act}" ${extra || ''}><span class="tile s44">${UI.icon(icon)}</span><span class="sp"><b>${t}</b><span class="cap">${sub}</span></span>${UI.icon('chev')}</button>`;
  App.actions['today-add'] = () => { const bw = Store.body.find((b) => b.weightKg); UI.sheet(`<h2>Start or log</h2><div class="list">${row('start-custom', 'plus', 'Empty workout', 'Add exercises as you go')}${row('today-cardio', 'heart', 'Cardio', 'Treadmill, bike, rower and more')}${row('activity-start', 'ball', 'Sport', 'Soccer, hike, tennis: counts as cardio')}${row('log-past', 'rewind', 'Past workout', 'Did it already? Add it from memory')}${row('log-body', 'body', 'Body weight', bw ? `Last: ${App.fmtBody(bw.weightKg)}, ${UI.ago(bw.date)}` : 'Shows as a trend under Progress')}</div>`); };
  App.actions['start-custom'] = () => { UI.timer.unlock(); App.createSession(null, null, { blank: true }); };
  App.actions['log-body'] = () => { UI.closeAll(); App.bodySheet(); };
  // past = logging one that already happened
  const cardioSheet = (past) => {
    const items = App.allExercises().filter((e) => e.equipment === 'cardio' && Engine.equipmentOk(e, pr()));
    UI.sheet(`<h2>Cardio</h2>${App.whenFields('cw-when', { earlier: past, minutes: 30, askDuration: false })}<div class="list">${items.map((e) => `<button class="li" data-action="today-cardio-go" data-ex="${h(e.id)}">${Fig.thumb(e)}<span class="sp"><b>${h(e.name)}</b><span class="cap">${e.cardio.intensity === 'vigorous' ? 'Hard' : 'Moderate'} · ${e.cardio.defaults.minutes || 20} min</span></span></button>`).join('')}</div>`); App.bindWhen('cw-when');
  };
  App.actions['today-cardio'] = (b) => cardioSheet(!!b.dataset.past);
  App.actions['today-cardio-go'] = (b) => { const when = App.readWhen('cw-when'); App.createSession(null, null, { cardioOnly: true, cardioEx: b.dataset.ex, when }); };
  App.actions['log-past'] = () => { const p = pr().program; UI.sheet(`<h2>What did you do?</h2>${App.whenFields('lp-when', { earlier: true, minutes: +pr().sessionMinutes || 60 })}<div class="list">${p ? p.days.map((d, i) => row('log-past-go', 'calendar', h(d.name), h(d.exercises.slice(0, 3).map((x) => (Engine.ex(x.exId) || {}).name).filter(Boolean).join(', ')), `data-day="${i}"`)).join('') : ''}${row('log-past-go', 'plus', 'Something else', 'Pick the exercises yourself', 'data-day=""')}</div>`); App.bindWhen('lp-when'); };
  App.actions['log-past-go'] = (b) => { const when = App.readWhen('lp-when'); App.createSession(b.dataset.day === '' ? null : +b.dataset.day, null, { when, blank: b.dataset.day === '' }); };
})();
