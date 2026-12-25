/* Today: what is due, one button to start it, past workouts to repeat, this week. */
(function () {
  const h = UI.h; const pr = () => App.profile();
  // plan: choices for the next workout made on this screen, forgotten once it starts and on the next day. keep: exercises he wants although he did them lately, or true for the whole day as planned
  const T = (App.screens.today = { plan: null });
  const fresh = () => ({ on: Engine.today(), day: null, minutes: null, place: 'gym', equipment: null, tired: false, keep: [] });
  T.reset = () => { T.plan = fresh(); }; T.reset(); // app.js calls it when a new day has begun, session.js when a planned workout starts

  // ---------- what is due ----------
  const LEGS = ['quads', 'hamstrings', 'glutes', 'calves'];
  const area = (g) => (LEGS.includes(g) ? 'legs' : g === 'core' ? 'abs' : g);
  const title = (a) => a.charAt(0).toUpperCase() + a.slice(1);
  const verb = (a) => (/s$/.test(a) ? 'are' : 'is');
  const list1 = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const uniq = (xs) => [...new Set(xs)];
  const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const RUN_DOWN = { sleep: 'poor', soreness: 'none', energy: 'low' };
  const setsOf = (s) => Engine.sessionTotals(s).sets;
  T.due = () => {
    if (T.plan.on !== Engine.today()) T.plan = fresh(); // also on the page of a plan day that stayed open over night
    const p = pr(), sessions = Store.sessions, needs = Engine.muscleNeeds(sessions, p); const rank = Engine.rankDays(p.program, sessions, p); const index = T.plan.day != null && App.programDay(T.plan.day) ? T.plan.day : rank.length ? rank[0].index : 0; const day = App.programDay(index);
    const inDay = day ? uniq(day.exercises.flatMap((x) => Engine.groupsOf(Engine.ex(x.exId) || {}))) : []; const lifted = sessions.filter((s) => s.status === 'done' && s.kind !== 'activity' && setsOf(s));
    const lifts = day ? day.exercises.filter((x) => (Engine.ex(x.exId) || {}).equipment !== 'cardio' && (Engine.ex(x.exId) || {}).category !== 'core') : [], legs = lifts.filter((x) => LEGS.includes(Engine.groupsOf(Engine.ex(x.exId) || {})[0])).length * 4 >= lifts.length; const due = inDay.filter((g) => g !== 'core' && (legs || !LEGS.includes(g)) && needs[g] && needs[g].need >= Engine.DEFAULTS.need.due).sort((a, b) => needs[b].need - needs[a].need); const resting = Engine.MUSCLE_GROUPS.filter((g) => needs[g].days != null && needs[g].days < Engine.DEFAULTS.need.restDays);
    const today = day ? App.dayPlan(index, options1()) : null, asked = new Set((today ? today.list : []).flatMap((x) => Engine.groupsOf(Engine.ex(x.exId) || {})));
    return { index, day, needs, due, lead: due.filter((g) => asked.has(g)), resting, lifted, inDay, best: rank.length ? rank[0].index : 0, today };
  };
  const options1 = (minutes) => ({ minutes: minutes === undefined ? T.plan.minutes : minutes, equipment: T.plan.place === 'gym' ? null : T.plan.equipment, keep: T.plan.keep }); T.options = () => options1();
  const dayWord = (n) => (n <= 0 ? 'today' : n === 1 ? 'yesterday' : Engine.parse(Engine.addDays(Engine.today(), -n)).toLocaleDateString(undefined, { weekday: 'long' }));
  // "legs", or the very muscle when another leg muscle is the one to train
  const legWord = (g, others) => (LEGS.includes(g) && others.some((k) => LEGS.includes(k)) ? g : area(g));
  // on a day he picked himself only its own muscles matter
  const restOf = (d) => (T.plan.day == null ? d.resting : d.resting.filter((g) => g !== 'core' && d.inDay.includes(g)));
  // a game that still sits in the muscles, because it moves the choice of the day
  const sport = (d) => {
    const t = window.Activities && Activities.residualDetail ? Activities.residualDetail(Store.sessions) : null, g = t && Object.keys(t.residual).filter((k) => d.needs[k] && t.residual[k] >= Engine.DEFAULTS.sportFatigue.mention && (T.plan.day == null || d.inDay.includes(k))).sort((a, b) => t.residual[b] - t.residual[a])[0]; if (!g) return '';
    const s = t.top[g].session; return `${s.dayName} ${dayWord(Engine.daysBetween(s.date, Engine.today()))} worked your ${area(g)}.`;
  };
  const played = (g) => { const n = Engine.muscleNeeds(Store.sessions, pr())[g]; return !!n && n.sport >= Engine.DEFAULTS.sportFatigue.trim; };
  // do they really still rest, from lifting or a game, or were they only trained a few days ago
  const resting = (gs) => { const needs = Engine.muscleNeeds(Store.sessions, pr()); return gs.some((g) => needs[g] && ((needs[g].days != null && needs[g].days < Engine.DEFAULTS.need.restDays) || played(g))); };
  const isNext = (d) => { const s = Store.sessions.find((q) => q.status === 'done' && q.dayIndex != null && q.programId === pr().program.createdAt); return s ? (s.dayIndex + 1) % pr().program.days.length === d.index : d.index === 0; };
  const tiredText = (d) => { const rest = restOf(d), a = uniq(rest.map((k) => legWord(k, d.due))); return [a.length ? `${title(list1(a))} ${a.length > 1 ? 'are' : verb(a[0])} still recovering from ${dayWord(Math.min(...rest.map((k) => d.needs[k].days)))}.` : '', sport(d)].filter(Boolean).join(' '); };
  const reason = (d) => {
    const g = d.lead[0], out = [];
    if (g) { const a = area(g), n = d.needs[g]; const same = LEGS.includes(g) ? LEGS.map((k) => d.needs[k]) : [n]; const days = same.some((q) => q.days != null) ? Math.min(...same.filter((q) => q.days != null).map((q) => q.days)) : null;
      out.push(days == null ? (d.lifted.length > 1 ? `No ${a} exercises in your last ${Math.min(d.lifted.length, 20)} workouts.` : '') : days >= 7 ? `Last trained ${days} days ago.` : `${LEGS.includes(g) ? `${UI.muscle(g)} had ` : ''}${Math.round(n.sets)} of ${n.target} sets in the last 7 days.`); } // legs are four muscles: say which one the number is about
    out.push(tiredText(d)); return out.filter(Boolean).join(' ');
  };
  const bodyLevels = (d) => { const o = {}; const since = Engine.addDays(Engine.today(), -2); const lv = Fig.levels(Store.sessions.filter((s) => s.status === 'done' && s.kind !== 'activity' && s.date > since)); Object.assign(o, lv); d.due.slice(0, 5).forEach((g) => { o[g] = 'due'; }); return o; };

  // ---------- the top of the screen ----------
  const header = () => `<div class="hd"><div class="sp"><b class="t-row">${new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</b>${Store.online ? '' : '<div class="cap">Offline. Changes sync later.</div>'}</div><button class="ib" data-action="today-add" aria-label="Start or log something else">${UI.icon('plus')}</button><button class="ib" data-action="more-view" data-v="menu" aria-label="Your plan, settings and more">${UI.icon('more')}</button></div>`;
  const stage = (levels, head, text, buttons, chips) => `<header class="stage td-stage">${header()}<div class="td-figs">${Fig.pair(levels, { h: 222 })}</div><div class="shade"></div><div class="td-copy"><h1 class="hero">${h(head)}</h1><p>${h(text)}</p></div><div class="td-cta">${buttons}</div>${chips || ''}</header>`;
  const hero = (d) => {
    const s = Store.activeSession();
    if (s) {
      const n = setsOf(s), stale = App.isStale(s), name = Engine.sessionName(s);
      if (stale) return stage(Fig.levels([s]), 'Still open', `${name} from ${dayAgo(s.date)} was never finished.${n ? ` ${many(n, 'set')} ${n === 1 ? 'is' : 'are'} logged.` : App.hasWork(s) ? '' : ' Nothing is logged in it.'}`, `<button class="btn" data-action="today-close">Finish it now</button><button class="btn q" data-action="resume-workout">${s.date === Engine.today() ? 'Keep going' : 'Add to it'}</button>`);
      return stage(Fig.levels([s]), name, s.backdated ? `Logged for ${UI.fmtDate(s.date)}. ${many(n, 'set')} so far.` : `${many(n, 'set')} done, started ${new Date(s.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`, `<button class="btn" data-action="resume-workout">${UI.icon('play')} Resume</button>`);
    }
    if (!d.day) return stage({}, 'Set up your plan', 'Answer a few short questions and the app builds it.', '<button class="btn" data-action="edit-profile">Build my plan</button>');
    if (!Store.listed && !Store.sessions.length) return stage({}, 'One moment', 'Your workouts are still loading.', '');
    const today = Store.sessions.filter((q) => q.status === 'done' && q.kind !== 'activity' && q.date === Engine.today() && setsOf(q)); // after a walk or only the warm-up the workout is still to come
    const p = pr(), easy = App.deloadActive(), list = d.today.list; const mins = Math.min(T.plan.minutes || 999, Engine.estimateMinutes(easy ? list.map((x) => Object.assign({}, x, { sets: Math.ceil(x.sets * Engine.DEFAULTS.deloadSetFactor) })) : list, p.settings, p, Engine.pace(Store.sessions))); const count = list.filter((x) => Engine.ex(x.exId).equipment !== 'cardio').length;
    const start = (cls, label) => `<button class="btn split ${cls}" data-action="today-start"><span>${label}</span><small>${many(count, 'exercise')} · ${Math.round(mins / 5) * 5} min</small></button>`;
    const chip = (k, label, on) => `<button class="chip ${on ? 'on' : ''}" data-action="today-set" data-k="${k}">${h(label)}${UI.icon('chevd')}</button>`;
    const chips = `<div class="rail td-chips" id="td-chips">${easy ? chip('easy', 'Easy week', true) : ''}${chip('day', d.day.name, T.plan.day != null)}${chip('minutes', T.plan.minutes ? `${T.plan.minutes} min` : 'Full length', T.plan.minutes)}${chip('place', { gym: 'My gym', home: 'At home', pick: 'Some equipment' }[T.plan.place], T.plan.place !== 'gym')}${chip('tired', T.plan.tired ? 'Run down' : 'Feeling fine', T.plan.tired)}</div>`;
    if (today.length) { const t = today[0]; const mins2 = t.totals && t.totals.durationMin; return stage(Fig.levels(today), 'Done for today', `${Engine.sessionName(t)}: ${many(setsOf(t), 'set')}${mins2 ? ` in ${UI.fmtDur(mins2)}` : ''}. ${d.due.length ? `Next up: ${d.day.name}.` : 'Rest and eat.'}`, start('q', `Start ${h(d.day.name)} anyway`)); }
    const alt = d.today.early.length && d.best !== d.index && !App.dayPlan(d.best, Object.assign(options1(), { keep: [] })).early.length; // another day he could really do
    if (T.plan.day != null && alt) {
      const there = App.programDay(d.best).exercises.filter((x) => (Engine.ex(x.exId) || {}).equipment !== 'cardio'), legsToo = there.filter((x) => LEGS.includes(Engine.groupsOf(Engine.ex(x.exId) || {})[0])).length * 2 >= there.length, a = uniq(d.today.early.map((g) => (legsToo ? g : area(g)))), them = a.length > 1 || /s$/.test(a[0]), days = (g) => (!d.needs[g] || d.needs[g].days == null ? 99 : d.needs[g].days), n = Math.min(...d.today.early.map(days)), tired = n < Engine.DEFAULTS.need.restDays, game = tired || !d.today.early.some(played) ? '' : sport(d), other = App.programDay(d.best).name;
      return stage(bodyLevels(d), `${title(list1(a))} ${tired || game ? `${them ? 'need' : 'needs'} rest` : 'can wait'}`, `${game || `You ${n ? '' : 'already '}trained ${them ? 'them' : 'it'} ${n > 6 ? 'lately' : App.onDay(n)}.`} ${other} fits better${n || game ? ' today' : ''}.`, `<button class="btn" data-action="today-pick" data-k="day" data-v="${d.best}">Do ${h(other)} instead</button>${start('q', `Start ${h(d.day.name)} anyway`)}`, chips);
    }
    if (d.today.early.length ? !alt : !d.due.length && T.plan.day == null && d.resting.length) return stage(bodyLevels(d), 'Rest day', `${tiredText(d) || 'Every muscle had its sets in the last days.'} A walk or a sport is fine.`, start('q', `Start ${h(d.day.name)} anyway`), chips);
    const areas = uniq(d.lead.map(area)); const head = !d.lifted.length ? 'Start here' : areas.length ? `${title(areas[0])} ${verb(areas[0])} due` : d.day.name;
    return stage(bodyLevels(d), head, d.lifted.length ? reason(d) || (isNext(d) ? `${d.day.name} is next in your plan.` : d.best !== d.index ? `${App.programDay(d.best).name} fits best today, but this works too.` : `${d.day.name} fits best today.`) : 'Your first workout. Pick weights you can move with clean form; the app learns from every set.', start('', `Start ${h(d.day.name)}`), chips);
  };

  // ---------- below ----------
  const planRail = (d) => {
    if (!d || !d.day) return ''; const items = d.today.list.map((x) => { const ex = Engine.ex(x.exId); if (!ex) return ''; const r = App.recommend(ex, { plannedSets: x.sets, readiness: T.plan.tired ? RUN_DOWN : null }); const t = ex.equipment === 'cardio' ? `${x.minutes || r.minutes} min` : r.isNew ? 'First time' : App.fmtSet(ex, r.plan[0]); return `<button class="td-ex" data-action="open-ex" data-ex="${h(ex.id)}">${Fig.thumb(ex, 'big')}<b>${h(ex.name)}</b><span class="cap">${h(t)}</span></button>`; }).join('');
    return `<div class="sec"><h2>In ${h(d.day.name)}</h2><button data-action="more-view" data-v="program">Edit plan</button></div>${skipLine(d)}<div class="rail" id="rail-plan">${items}</div>`;
  };
  // why the list differs from the plan, and the way back
  const skipLine = (d) => {
    if (T.plan.keep === true) return App.lately(App.dayPlan(d.index, Object.assign(options1(), { keep: [] }))).length ? '<button class="td-skip" data-action="today-fresh"><span class="sp">Includes what you did lately.</span><b>Skip it</b></button>' : '';
    const c = App.lately(d.today), open = c.filter((q) => !q.kept).length; return c.length ? `<button class="td-skip" data-action="today-why"><span class="sp">${h(open ? App.skipText(d.today) : c.some((q) => q.on) ? 'You kept what you did lately.' : `No time for what you put back.`)}</span><b>${open ? many(open, 'change') : 'Change'}</b>${UI.icon('chev')}</button>` : '';
  };
  const whyRows = () => {
    const d = T.due(); return App.lately(d.today).map((c) => {
      const ex = Engine.ex(c.kept || !c.to ? c.did : c.to), say = c.kept ? (c.on ? `back in, ${App.skipWhy(c, d.today)}` : `no time for it in ${T.plan.minutes} minutes`) : `${c.to ? `instead of ${Engine.ex(c.did).name}` : 'left out'}, ${App.skipWhy(c, d.today)}`;
      return `<div class="li plain td-why">${Fig.thumb(ex, 's44')}<span class="sp"><b>${h(ex.name)}</b><span class="cap">${h(say)}</span></span><button class="btn sm q" data-action="today-keep" data-ex="${h(c.from)}">${c.kept ? 'Skip' : 'Put back'}</button></div>`;
    }).join('');
  };
  App.actions['today-why'] = () => { const d = T.due(); UI.sheet(`<h2>Changed in ${h(d.day.name)} today</h2><div id="td-why">${whyRows()}</div><div class="stack" style="margin-top:16px"><button class="btn" data-action="sheet-close">Done</button><button class="btn q" data-action="today-whole">Put them all back</button></div>`, null, { label: 'Changed for today' }); };
  App.actions['today-keep'] = (b) => { const id = b.dataset.ex, k = T.plan.keep; UI.haptic(); T.plan.keep = k.includes(id) ? k.filter((q) => q !== id) : k.concat(id); const box = UI.el('td-why'); if (box) { box.innerHTML = whyRows(); Fig.paint(box); } App.render(); UI.changed(); };
  App.actions['today-whole'] = () => { UI.haptic(); T.plan.keep = true; UI.closeSheet(); App.render(); };
  App.actions['today-fresh'] = () => { UI.haptic(); T.plan.keep = []; App.render(); };
  const againRail = () => {
    const past = Store.sessions.filter((s) => s.status === 'done' && s.kind !== 'activity' && (s.exercises || []).some((x) => !x.cardio && (x.sets || []).some((t) => t.done))); if (!past.length) return ''; const seen = new Set(); const cards = [];
    for (const s of past) { const key = s.exercises.filter((x) => !x.cardio && !/^From /.test(x.note || '') && (x.sets || []).some((t) => t.done)).map((x) => x.exId).sort().join(); if (seen.has(key)) continue; seen.add(key); const lv = Fig.levels([s]); cards.push(`<button class="td-again" data-action="open-session" data-id="${h(s.id)}"><b>${h(Engine.sessionName(s))}</b><span class="cap">${title(dayAgo(s.date))}</span>${Fig.body(lv, { h: 150, view: Fig.side(lv) })}</button>`); if (cards.length === 8) break; }
    return `<div class="sec"><h2>Do it again</h2><button data-action="go-tab" data-v="history">All workouts</button></div><div class="rail" id="rail-again">${cards.join('')}</div>`;
  };
  const dayAgo = (ymd) => { const n = Engine.daysBetween(ymd, Engine.today()); return n < 7 ? dayWord(n) : UI.fmtDate(ymd, { day: 'numeric', month: 'short' }); };
  const week = () => {
    const from = Engine.weekStart(new Date()), today = Engine.today(), done = Store.sessions.filter((s) => s.status === 'done'); const goal = Engine.weeklyGoal(pr(), Store.sessions); const lifts = done.filter((s) => s.kind !== 'activity' && Engine.inWeek(s.date, from) && setsOf(s)).length; const cardio = Engine.cardioMinutesWeek(Store.sessions, from);
    const days = Array.from({ length: 7 }, (_, i) => { const d = Engine.addDays(from, i), on = done.filter((s) => s.date === d), lift = on.filter(setsOf), lv = lift.length ? Fig.levels(lift) : null; const inner = lv ? Fig.body(lv, { h: 62, view: Fig.side(lv) }) : on.length ? UI.icon('heart') : '<i class="dot"></i>'; return `<button ${on.length ? `data-action="open-session" data-id="${h(on[0].id)}"` : 'disabled'} class="${d === today ? 'now' : ''}" aria-label="${h(UI.fmtDate(d))}${on.length ? `, ${h(on.map(Engine.sessionName).join(', '))}` : ''}"><span class="f">${inner}</span><span class="mini">${Engine.parse(d).toLocaleDateString(undefined, { weekday: 'narrow' })}</span></button>`; }).join('');
    return `<div class="sec"><h2>This week</h2><span class="cap">${lifts} of ${goal} workouts</span></div><div class="card td-week">${days}</div>${cardio.equivalent || Engine.LEAN_GOALS.includes(pr().goal) ? `<button class="card td-cardio" data-action="today-cardio"><span class="cap">Cardio</span><span class="bar"><i style="width:${Math.min(100, (cardio.equivalent / Engine.DEFAULTS.cardioWeeklyMinutes) * 100)}%"></i></span><span class="cap">${cardio.equivalent} of ${Engine.DEFAULTS.cardioWeeklyMinutes} min</span></button>` : ''}`;
  };
  // Above the rails: what changes this workout (an easy week that is due) or has just changed (the plan). Below them: advice that can wait.
  const notes = () => {
    const p = pr(), out = []; if (Store.activeSession()) return '';
    if (Engine.deloadDue(p.program, Store.sessions, p) && !App.deloadActive()) out.push(`<div class="banner warn">${UI.icon('info')}<div><b>Take an easy week?</b> <span class="cap">${p.experience === 'adaptive' ? 'Two or more lifts have stalled.' : `You are ${Engine.DEFAULTS.deloadEveryWeeks} weeks in.`} Same exercises, half the sets, 10% lighter.</span><div class="row" style="margin-top:8px"><button class="btn sm q t-accent" data-action="deload-start">Start easy week</button><button class="btn sm q" data-action="deload-skip">Not now</button></div></div></div>`);
    const news = out.length ? '' : App.newsBanner(); if (news) out.push(news); return box(out);
  };
  const box = (list) => (list.length ? `<div class="td-notes">${list.join('')}</div>` : '');
  const advice = () => {
    const p = pr(), out = []; if (Store.activeSession()) return ''; const m = Engine.planMismatch(p, Store.sessions); let hid = ''; try { hid = localStorage.getItem('hidePlanHint'); } catch (e) { /* ignore */ }
    if (m && !App.deloadActive() && hid !== `${m.plan}-${m.better}`) out.push(`<div class="banner">${UI.icon('info')}<div><b>A ${m.better}-day plan would fit you better.</b><span class="cap">You train ${Number.isInteger(m.rate) ? m.rate : `${Math.floor(m.rate)} or ${Math.ceil(m.rate)}`} times a week and your plan has ${m.plan} days. With ${m.better} days every muscle still gets its turn.</span><div class="row" style="margin-top:8px"><button class="btn sm q t-accent" data-action="pg-days" data-v="${m.better}">See ${m.better} days</button><button class="btn sm q" data-action="plan-keep" data-v="${m.plan}-${m.better}">Keep ${m.plan}</button></div></div></div>`);
    try { if (UI.isIOS && !UI.standalone() && !localStorage.getItem('installHint')) out.push(`<div class="banner">${UI.icon('share')}<div class="sp"><b>Put it on your Home Screen.</b> <span class="cap">Tap Share, then Add to Home Screen.</span></div><button class="ib" data-action="install-dismiss" aria-label="Dismiss">${UI.icon('x')}</button></div>`); } catch (e) { /* storage blocked */ }
    return box(out);
  };
  // Most of his workouts are his own or repeated, so those come first; a day he has picked shows right under its button.
  T.render = () => { const d = Store.activeSession() ? null : T.due(); return `${hero(d)}${notes()}${T.plan.day != null ? planRail(d) + againRail() : againRail() + planRail(d)}${advice()}${week()}`; };

  // ---------- starting ----------
  App.actions['go-today'] = () => App.go('today');
  App.actions['go-tab'] = (b) => App.go(b.dataset.v);
  App.actions['edit-profile'] = () => { UI.closeAll(); App.showOnboarding(Store.profile); };
  App.actions['install-dismiss'] = () => { try { localStorage.setItem('installHint', '1'); } catch (e) { /* ignore */ } App.render(); };
  const easyWeek = (on) => { const next = App.easyWeek(on); Store.saveProfile({ program: Object.assign({}, pr().program, next) }); return next; };
  App.actions['deload-start'] = () => { UI.toast(`Easy week on until ${UI.fmtDate(easyWeek(true).deloadUntil, { weekday: 'long' })}`); };
  App.actions['deload-end'] = () => { UI.haptic(); easyWeek(false); UI.closeSheet(); };
  App.actions['deload-skip'] = () => Store.saveProfile({ program: Object.assign({}, pr().program, { skipDeloadWeek: Engine.weekStart(new Date()) }) });
  App.actions['plan-keep'] = (b) => { try { localStorage.setItem('hidePlanHint', b.dataset.v); } catch (e) { /* ignore */ } App.render(); };
  App.actions['today-start'] = () => {
    UI.timer.unlock(); const d = T.due(), p = T.plan; const setup = p.place === 'gym' && !p.minutes ? null : { minutes: p.minutes, place: p.place, equipment: p.equipment };
    T.plan = fresh(); App.createSession(d.index, p.tired ? RUN_DOWN : null, { setup, keep: p.keep });
  };
  // through the workout screen, which asks about sets without a check and offers to throw an empty one away
  App.actions['today-close'] = () => { App.live.sync(); App.go('workout'); App.actions['wk-finish'](); };

  const EQUIP = [['barbell', 'Barbell'], ['dumbbell', 'Dumbbells'], ['machine', 'Machines'], ['cable', 'Cables'], ['bodyweight', 'Pull-up bar, dips'], ['cardio', 'Cardio machines']];
  const options = (k, rows) => { const now = String((k === 'day' ? T.due().index : T.plan[k]) ?? ''); return rows.map(([v, t, sub]) => { const on = now === String(v ?? ''); return `<button class="li plain ${on ? 'on' : ''}" data-action="today-pick" data-k="${k}" data-v="${v == null ? '' : v}"><span class="sp"><b>${h(t)}</b>${sub ? `<span class="cap">${h(sub)}</span>` : ''}</span><span class="pick">${UI.icon('check')}</span></button>`; }).join(''); };
  // a day in the list: why now or why not, and the first lifts it would have today
  const daySub = (i, best) => { const t = App.dayPlan(i, Object.assign(options1(), { keep: [] })), g = uniq(t.early.map(area)), tired = resting(t.early); return `${i === best && !g.length ? 'Fits best today · ' : g.length ? `${title(list1(g))} ${tired ? `${g.length > 1 || /s$/.test(g[0]) ? 'need' : 'needs'} rest` : 'can wait'} · ` : ''}${t.list.map((x) => Engine.ex(x.exId)).filter((ex) => ex.equipment !== 'cardio').slice(0, 3).map((ex) => ex.name).join(', ')}`; };
  const setSheet = (k) => {
    const p = pr(), planned = +p.sessionMinutes || 60, d = T.due();
    if (k === 'day') { return UI.sheet(`<h2>Which workout?</h2><div class="list">${options('day', p.program.days.map((q, i) => [i, q.name, daySub(i, d.best)]))}${row('start-custom', 'plus', 'Something else', 'Pick the exercises yourself')}</div>`); }
    const full = k === 'minutes' ? Math.round(Engine.estimateMinutes(App.dayPlan(d.index, options1(null)).list, p.settings, p, Engine.pace(Store.sessions)) / 5) * 5 : 0;
    if (k === 'minutes') return UI.sheet(`<h2>How long do you have?</h2><div class="list">${options('minutes', [[null, 'Full length', `About ${full} minutes`]].concat([90, 60, 45, 30].filter((m) => m < Math.min(planned, full) || m === T.plan.minutes).map((m) => [m, `${m} minutes`, m <= 30 ? 'The big lifts only' : 'Fewer sets, big lifts first'])))}</div>`);
    if (k === 'tired') return UI.sheet(`<h2>How do you feel?</h2><div class="list">${options('tired', [[false, 'Fine', 'Normal plan'], [true, 'Run down', 'Two bad nights or real fatigue: 5% lighter today']])}</div>`);
    if (k === 'easy') return UI.sheet(`<h2>Easy week</h2><p>On until ${UI.fmtDate(p.program.deloadUntil, { weekday: 'long' })}: the same exercises with half the sets, ${Math.round((1 - Engine.DEFAULTS.deloadLoadFactor) * 100)}% lighter, so you come back fresh.</p><div class="stack" style="margin-top:18px"><button class="btn" data-action="sheet-close">Keep it</button><button class="btn q" data-action="deload-end">End it now</button></div>`);
    const eq = T.plan.equipment || p.equipment || []; UI.sheet(`<h2>Where do you train?</h2><div class="list">${options('place', [['gym', 'My gym', 'Everything in the plan'], ['home', 'At home', 'Swaps exercises for what you have there'], ['pick', 'Somewhere else', 'Pick the equipment below']])}</div>${T.plan.place === 'gym' ? '' : `<div class="field" style="margin-top:14px"><span class="label">What is there?</span><div class="chips">${EQUIP.map(([v, l]) => `<button class="chip ${eq.includes(v) ? 'on' : ''}" data-action="today-equip" data-v="${v}">${l}</button>`).join('')}</div><div class="help">Floor exercises are always included.</div></div><button class="btn" data-action="sheet-close">Done</button>`}`);
  };
  App.actions['today-set'] = (b) => setSheet(b.dataset.k);
  App.actions['today-pick'] = (b) => {
    const { k, v } = b.dataset; UI.haptic(); T.plan[k] = k === 'day' || k === 'minutes' ? (v === '' ? null : +v) : k === 'tired' ? v === 'true' : v;
    if (k === 'day') T.plan.keep = [];
    if (k === 'place') { T.plan.equipment = v === 'home' ? (App.settings().homeEquipment || ['dumbbell']).slice() : v === 'pick' ? (pr().equipment || []).slice() : null; App.render(); if (v !== 'gym') return setSheet('place'); }
    UI.closeSheet(); App.render();
  };
  App.actions['today-equip'] = (b) => { const e = T.plan.equipment || [], i = e.indexOf(b.dataset.v); if (i >= 0) e.splice(i, 1); else e.push(b.dataset.v); T.plan.equipment = e; if (T.plan.place === 'home') Store.saveProfile({ settings: Object.assign({}, App.settings(), { homeEquipment: e.slice() }) }); setSheet('place'); App.render(); };

  // ---------- the plus button ----------
  const row = (act, icon, t, sub, extra) => `<button class="li plain" data-action="${act}" ${extra || ''}><span class="tile s44">${UI.icon(icon)}</span><span class="sp"><b>${t}</b><span class="cap">${sub}</span></span>${UI.icon('chev')}</button>`;
  App.actions['today-add'] = () => { const bw = Store.body.find((b) => b.weightKg), open = Store.activeSession(); UI.sheet(`<h2>Start or log</h2><div class="list">${open ? '' : row('start-custom', 'plus', 'Empty workout', 'Add exercises as you go')}${row('today-cardio', 'heart', 'Cardio', open ? 'Goes into the workout you have open' : 'Treadmill, bike, rower and more')}${row('activity-start', 'ball', 'Sport', 'Soccer, badminton, tennis: counts as cardio')}${open ? '' : row('log-past', 'rewind', 'Past workout', 'Did it already? Add it from memory')}${row('log-body', 'body', 'Body weight', bw ? `Last: ${App.fmtBody(bw.weightKg)}, ${UI.ago(bw.date)}` : 'Shows as a trend under Progress')}</div>`); };
  App.actions['start-custom'] = () => { UI.timer.unlock(); App.createSession(null, null, { blank: true }); };
  App.actions['log-body'] = () => { UI.closeAll(); App.bodySheet(); };
  // past = logging one that already happened
  const cardioSheet = (past) => {
    const items = App.allExercises().filter((e) => e.equipment === 'cardio' && Engine.equipmentOk(e, pr()));
    UI.sheet(`<h2>Cardio</h2>${Store.activeSession() ? '' : App.whenFields('cw-when', { earlier: past, minutes: 30, askDuration: false })}<div class="list">${items.map((e) => `<button class="li" data-action="today-cardio-go" data-ex="${h(e.id)}">${Fig.thumb(e)}<span class="sp"><b>${h(e.name)}</b><span class="cap">${e.cardio.intensity === 'vigorous' ? 'Hard' : 'Moderate'} · ${e.cardio.defaults.minutes || 20} min</span></span></button>`).join('')}</div>`); App.bindWhen('cw-when');
  };
  App.actions['today-cardio'] = (b) => cardioSheet(!!b.dataset.past);
  App.actions['today-cardio-go'] = (b) => {
    if (Store.activeSession()) { const id = b.dataset.ex; UI.closeAll(); App.live.sync(); App.addToWorkout([id]); App.go('workout', { exId: id }); UI.toast(`${Engine.ex(id).name} added`); return; }
    const when = App.readWhen('cw-when'); App.createSession(null, null, { cardioOnly: true, cardioEx: b.dataset.ex, when });
  };
  App.actions['log-past'] = () => { const p = pr().program; UI.sheet(`<h2>What did you do?</h2>${App.whenFields('lp-when', { earlier: true, minutes: +pr().sessionMinutes || 60 })}<div class="list">${p ? p.days.map((d, i) => row('log-past-go', 'calendar', h(d.name), h(d.exercises.slice(0, 3).map((x) => (Engine.ex(x.exId) || {}).name).filter(Boolean).join(', ')), `data-day="${i}"`)).join('') : ''}${row('log-past-go', 'plus', 'Something else', 'Pick the exercises yourself', 'data-day=""')}</div>`); App.bindWhen('lp-when'); };
  App.actions['log-past-go'] = (b) => { const when = App.readWhen('lp-when'); App.createSession(b.dataset.day === '' ? null : +b.dataset.day, null, { when, blank: b.dataset.day === '' }); };
})();
