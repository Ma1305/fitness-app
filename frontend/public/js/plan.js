/* The plan in daily use: a day without what was done lately, and a program that takes over the owner's habits. */
(function () {
  const h = UI.h; const pr = () => App.profile();
  const LEGS = ['quads', 'hamstrings', 'glutes', 'calves'];
  const area = (g) => (LEGS.includes(g) ? 'legs' : g === 'core' ? 'abs' : g);
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1), and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`), uniq = (xs) => [...new Set(xs)], many = (a) => a.length > 1 || /s$/.test(a[0] || '');
  const ex = (id) => Engine.ex(id) || { id, name: 'Deleted exercise', primary: [] }, main = (id) => Engine.groupsOf(ex(id))[0];
  const clone = (o) => JSON.parse(JSON.stringify(o)), isLift = (x) => ex(x.exId).equipment !== 'cardio';
  const dayName = (n) => (n <= 0 ? 'today' : n === 1 ? 'yesterday' : Engine.parse(Engine.addDays(Engine.today(), -n)).toLocaleDateString(undefined, { weekday: 'long' }));
  App.onDay = (n) => (n > 1 ? `on ${dayName(n)}` : dayName(n));

  // ---------- a day as it is today ----------
  // A program day for the equipment at hand, without what was done lately, cut to the time there is. o: { minutes, equipment, keep: ids he wants although he did them lately, or true for all }
  // Returns { list, rows, early, trimmed }. rows = every planned exercise that changes: { from: planned, did: what it is with the equipment there, to: what comes instead or null, why, ago, kept: put back by him, on: is in the list }.
  // why: 'soon', 'rest', 'full' (see Engine.dayToday), 'place' or 'time'
  App.dayPlan = (index, o) => {
    const p = pr(), day = App.programDay(index), opt = o || {}; if (!day) return null; const mine = opt.equipment ? Object.assign({}, p, { equipment: opt.equipment }) : p, planned = day.exercises.filter((x) => Engine.ex(x.exId)), ids = (l) => new Map(l.map((x) => [x.at, x.exId]));
    let list = planned.map((x, at) => Object.assign({}, x, { at })); if (opt.equipment) list = Engine.adaptDay(list, Object.assign({}, p, { avoid: (p.avoid || []).concat(Engine.shied(p, Store.sessions)) }), { equipment: opt.equipment }).exercises; const there = ids(list);
    const t = opt.keep === true ? { list, changes: [], early: [] } : Engine.dayToday({ exercises: list }, mine, Store.sessions, { index }), lately = new Map(t.changes.map((c) => [c.x.at, c])), kept = (at) => Array.isArray(opt.keep) && lately.has(at) && opt.keep.includes(planned[at].exId);
    // what he puts back takes its own place again; the other changes stay as they were
    const next = t.list.filter((x) => !kept(x.at)); list.filter((x) => kept(x.at)).forEach((x) => { const i = next.findIndex((y) => y.at > x.at); next.splice(i < 0 ? next.length : i, 0, x); }); list = next;
    let trimmed = false; if (opt.minutes) { const easy = App.deloadActive(), all = new Map(list.map((x) => [x.at, x.sets])), sets = (x, n) => (easy && isLift(x) ? Object.assign({}, x, { sets: n }) : x); const a = Engine.adaptDay(list.map((x) => sets(x, Math.ceil(x.sets * Engine.DEFAULTS.deloadSetFactor))), mine, { minutes: opt.minutes, pace: Engine.pace(Store.sessions) }); trimmed = a.trimmed; list = a.exercises.map((x) => sets(x, all.get(x.at))); }
    const now = ids(list), rows = planned.map((x, at) => {
      const c = lately.get(at), back = kept(at), did = there.get(at) || x.exId, to = now.get(at) || null; if (to === x.exId && !back) return null;
      const why = back || (c && c.to === to) ? c.why : !there.has(at) || (to && to === did) ? 'place' : 'time'; return { from: x.exId, did, to: back ? did : to, why, ago: c && c.ago != null ? c.ago : null, sport: !!(c && c.sport), kept: back, on: !!to };
    }).filter(Boolean);
    return { list: list.map((x) => { const y = Object.assign({}, x); delete y.at; return y; }), rows, early: opt.keep === true ? [] : t.early, trimmed };
  };
  // the rows that are about recent training: what the line and the sheet on Today talk about
  App.lately = (d) => d.rows.filter((c) => c.kept || ['soon', 'rest', 'full'].includes(c.why));
  // "legs", or the very muscle when other leg muscles are trained today
  const word = (c, d) => { const g = main(c.did); return LEGS.includes(g) && d && d.list.some((x) => LEGS.includes(main(x.exId))) ? g : area(g); };
  const game = (c) => { const t = window.Activities ? Activities.residualDetail(Store.sessions).top[main(c.did)] : null; return t ? t.session.dayName.toLowerCase() : 'sport'; };
  // Why today's list differs from the plan, in a line or two: "Skips some of what you did on Saturday."
  App.skipText = (d) => {
    const rows = App.lately(d).filter((c) => !c.kept), of = (w) => rows.filter((c) => c.why === w), names = (l) => uniq(l.map((c) => word(c, d)).filter(Boolean)), out = [], soon = of('soon'), rest = of('rest').filter((c) => c.ago > 0), done = of('rest').filter((c) => c.ago === 0), played = of('rest').filter((c) => c.sport), full = of('full');
    if (soon.length) { const n = uniq(soon.map((c) => c.ago)), old = Math.max(...n); out.push(`Skips some of what you did ${n.length === 1 ? App.onDay(old) : `since ${dayName(old)}`}.`); }
    if (rest.length) { const a = names(rest); out.push(`You trained ${and(a)} yesterday, so ${many(a) ? 'they rest' : 'it rests'}.`); } if (done.length) out.push(`You already trained ${and(names(done))} today.`);
    if (played.length) out.push(`Your ${and(names(played))} rest after ${game(played[0])}.`);
    if (full.length) { const a = names(full); out.push(`${cap(and(a))} ${many(a) ? 'have' : 'has'} enough sets this week.`); } return out.join(' ');
  };
  // the same for one exercise, after "instead of Leg Press" or "left out"
  App.skipWhy = (c, d) => ({ soon: `done ${App.onDay(c.ago)}`, rest: c.sport ? `tired from ${game(c)}` : `you trained ${word(c, d)} ${App.onDay(c.ago)}`, full: 'enough sets this week' }[c.why] || '');
  // and as a sentence under an exercise on the page of a program day
  App.skipSay = (c, d) => { if (c.why === 'time' || (c.kept && !c.on)) return 'Not today. No time for it.'; if (c.why === 'place') return c.to ? `Today it is ${ex(c.to).name}.` : 'Not today. Not possible there.'; const did = c.did !== c.from ? `You did ${ex(c.did).name} ${App.onDay(c.ago)}` : `Done ${App.onDay(c.ago)}`; const done = c.sport ? `Your ${word(c, d)} rest after ${game(c)}` : c.why === 'rest' ? `You trained ${word(c, d)} ${App.onDay(c.ago)}` : c.why === 'full' ? `${cap(word(c, d))} ${many([word(c, d)]) ? 'have' : 'has'} enough sets this week` : did; return c.kept ? '' : c.to ? `${done}, so today it is ${ex(c.to).name}.` : `Not today. ${done}.`; };

  // ---------- a program that learns ----------
  const save = (patch) => { Store.profile = Object.assign({}, Store.profile, patch, patch.program ? { program: Object.assign({}, Store.profile.program, patch.program) } : {}); Store.saveProfile(patch); };
  const works = (x) => (x.cardio ? !!x.cardio.done : (x.sets || []).some((t) => t.done && t.type !== 'warm'));
  // What he puts into the plan himself, he keeps. Plans from before version 15 do not say so: there it is everything the app would not have picked.
  const markOwn = (p) => { const bare = Object.assign({}, p, { avoid: [] }), book = new Set(Engine.generateProgram(bare).days.flatMap((d) => d.exercises.map((x) => x.exId)));
    const apps = (x, j, l) => { const e = ex(x.exId), first = Engine.pickForSlot(x.slot, bare, new Set(l.slice(0, j).map((y) => y.exId))); return x.slot !== 'custom' && (e.category === 'core' || e.equipment === 'cardio' ? book.has(x.exId) : !!first && first.id === x.exId); }; return p.program.days.map((d) => Object.assign({}, d, { exercises: d.exercises.map((x, j, l) => (apps(x, j, l) ? x : Object.assign({}, x, { own: true }))) })); };
  // Learns from finished workouts, each one once: an exercise he takes out more often than he does it goes on the list `avoid`, until he does it again, and the days follow (Engine.fitPlan).
  // One left open while he went on counts only the second time, and not when he cut the workout short; the walk at the end goes after he took it out twice.
  // Runs only when the server has confirmed the profile: an old copy on another phone must not write its plan over the current one. s = the workout just finished, which may be an old one he corrected.
  App.learn = () => {
    if (!Store.fresh || !Store.online || !Store.sessions.length) return; if (App.sendEdits) App.sendEdits(); const p = pr(); if (!p.program) return; const kept = p.kept || {}, first = !p.avoid, heard = new Set(p.learned || []), since = Engine.addDays(Engine.today(), -Engine.DEFAULTS.habits.days);
    const all = Store.sessions.filter((q) => q.status === 'done' && q.asked && q.date > since), fresh = all.filter((q) => !heard.has(q.id) && (!q.phone || q.phone === App.phone)); const made = (q) => (q.passed || []).map((c) => c.id).filter((id) => q.exercises.some((x) => x.exId === id && works(x))), late = all.filter((q) => heard.has(q.id) && !heard.has(q.id + '+') && made(q).length); // late: corrected afterwards, what he had passed over was done
    if (!first && !fresh.length && !late.length) return;
    let plan = p.program; const avoid = new Set(p.avoid || []), habits = Engine.habits(Store.sessions), n = (id) => (habits[id] || {}).n || 0; if (first) { plan = Object.assign({}, plan, { days: markOwn(p) }); Store.sessions.filter((q) => q.date > since).forEach((q) => Engine.passedBefore(q, plan).forEach((id) => { if (!n(id)) avoid.add(id); })); }
    const cut = (q) => { const lifts = q.asked.filter((id) => ex(id).equipment !== 'cardio'); return q.exercises.filter((x) => works(x) && lifts.includes(x.exId)).length * 2 < lifts.length; }, gone = (q) => Engine.passedOver(q).filter((c) => (!c.open || !cut(q)) && Date.parse(q.startedAt) > (kept[c.id] || 0)); // what he brought back himself starts at zero
    const walked = (id) => all.filter((q) => q.exercises.some((x) => x.exId === id && works(x))).length;
    const times = {}, out = {}; all.forEach((q) => gone(q).forEach((c) => { times[c.id] = (times[c.id] || 0) + 1; if (!c.open) out[c.id] = (out[c.id] || 0) + 1; }));
    const took = {}, done = new Set(), did = (q) => (q.exercises || []).forEach((x) => { if (works(x)) { done.add(x.exId); avoid.delete(x.exId); } });
    fresh.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).forEach((q) => { did(q); gone(q).forEach((c) => { if (ex(c.id).equipment === 'cardio' ? out[c.id] >= 2 && out[c.id] > walked(c.id) : times[c.id] > n(c.id) && (out[c.id] || times[c.id] >= 2)) avoid.add(c.id); if (c.to && n(c.to)) took[c.id] = c.to; }); }); late.forEach((q) => made(q).forEach((id) => { done.add(id); avoid.delete(id); }));
    // a change he has not seen yet, away from something he did after all, is taken back
    let days = plan.days, news = plan.news || []; const back = news.filter((c) => !c.seen && c.to && done.has(c.from) && days[c.day]); back.forEach((c) => { days = days.map((d, i) => (i !== c.day || d.exercises.some((x) => x.exId === c.from) ? d : Object.assign({}, d, { exercises: d.exercises.map((x) => (x.exId === c.to && !x.own ? Object.assign({}, x, { exId: c.from }) : x)) }))); }); news = news.filter((c) => !back.includes(c));
    const list = [...avoid], r = Engine.fitPlan({ days }, Object.assign({}, p, { avoid: list, program: plan }), Store.sessions, null, { took }), patch = { avoid: list, learned: [...heard, ...fresh.map((q) => q.id), ...fresh.concat(late).filter((q) => made(q).length).map((q) => q.id + '+')].slice(-300) }; // never cut to the workouts this phone happens to know
    if (first || back.length || r.changes.length) { patch.program = { days: r.days, news: addNews(news, r.changes) }; if (r.changes.length || back.length) App.planChanged(); } save(patch);
  };
  // a change on top of an unread one is told as one
  const addNews = (old, more) => { const out = old.map((c) => Object.assign({}, c)); more.forEach((c) => { const was = out.find((q) => !q.seen && q.day === c.day && q.to === c.from); if (was) was.to = c.to; else out.push(Object.assign({ seen: false }, c)); }); const key = (c) => `${c.day} ${c.from} ${c.to}`; return out.filter((c, i) => c.to !== c.from && !out.slice(i + 1).some((q) => key(q) === key(c))).slice(-60); }; // each change once
  // what the app changed and still holds: [{ day, from, to, sets, seen }]
  App.planNews = () => { const plan = pr().program, has = (c, id) => plan.days[c.day].exercises.some((x) => x.exId === id); return plan ? (plan.news || []).filter((c) => plan.days[c.day] && (!c.to || has(c, c.to)) && !has(c, c.from) && Engine.ex(c.from) && (!c.to || Engine.ex(c.to))) : []; };
  App.newsBanner = () => {
    const list = App.planNews().filter((c) => !c.seen), habits = Engine.habits(Store.sessions), n = (q) => ((q.to && habits[q.to]) || {}).n || 0, c = list.slice().sort((a, b) => n(b) - n(a))[0]; if (!c) return ''; const day = pr().program.days[c.day].name, one = list.length === 1, was = h(ex(c.from).name);
    return `<div class="banner">${UI.icon('plan')}<div class="sp"><b>${!one ? 'Your plan now uses the exercises you really do.' : c.to ? `${h(day)} now has ${h(ex(c.to).name)}.` : `${h(day)} goes without ${was}.`}</b> <span class="cap">${!one ? `${h(ex(c.to || c.from).name)} ${c.to ? `instead of ${was}` : 'is out'}, and ${list.length - 1} more.` : c.to ? `Instead of ${was}.` : 'You skipped it.'}</span><div class="row" style="margin-top:8px"><button class="btn sm q t-accent" data-action="plan-news">${one ? 'Look' : 'See all'}</button><button class="btn sm q" data-action="plan-news-ok">OK</button></div></div></div>`;
  };
  // what the app does not suggest any more; one he put into the plan himself is still asked for, so it is not named
  App.avoided = () => { const p = pr(), own = new Set(((p.program || {}).days || []).flatMap((d) => d.exercises.map((x) => x.exId))); return (p.avoid || []).filter((id) => Engine.ex(id) && !own.has(id)); };
  // the list behind the banner, and behind "What the app changed" on the Program page, where the exercises it no longer suggests follow
  let whole = false; const shown = () => App.planNews().filter((c) => whole || !c.seen), avoided = () => (whole ? App.avoided() : []);
  const line = (id, sub, act, data, label) => `<div class="li plain pl-row">${Fig.thumb(ex(id), 's44')}<span class="sp"><b>${h(ex(id).name)}</b><span class="cap">${sub}</span></span><button class="btn sm q" data-action="${act}" ${data}>${label}</button></div>`;
  const newsRows = () => { const plan = pr().program, out = avoided(); let day = null; return shown().map((c) => { const head = c.day === day ? '' : `<div class="lab">${h(plan.days[c.day].name)}</div>`; day = c.day; return head + line(c.to || c.from, c.to ? `instead of ${h(ex(c.from).name)}` : 'left out', 'plan-undo', `data-day="${c.day}" data-from="${h(c.from)}" data-to="${h(c.to || '')}"`, 'Undo'); }).join('') + (out.length ? `<div class="lab">Not suggested any more</div>${out.map((id) => line(id, 'You skip it', 'plan-allow', `data-ex="${h(id)}"`, 'Allow')).join('')}` : ''); };
  const newsSheet = (all) => { whole = all; if (!shown().length && !avoided().length) return; UI.sheet(`<h2>${all ? 'What the app changed' : 'New in your plan'}</h2><p class="cap">You skipped or swapped some exercises, so others take their place.</p><div id="pl-news">${newsRows()}</div><div class="stack" style="margin-top:16px"><button class="btn" data-action="${all ? 'sheet-close' : 'plan-news-ok'}">${all ? 'Done' : shown().length > 1 ? 'Keep them' : 'Keep it'}</button>${shown().length > 1 ? '<button class="btn q" data-action="plan-undo-all">Put my old exercises back</button>' : ''}</div>`, () => App.render(), { label: 'What changed in your plan' }); };
  App.actions['plan-news'] = () => newsSheet(false); App.actions['plan-changed'] = () => newsSheet(true);
  App.actions['plan-news-ok'] = () => { UI.haptic(); save({ program: { news: (pr().program.news || []).map((c) => Object.assign({}, c, { seen: true })) } }); UI.closeSheet(); App.render(); };
  // back to the exercises from before, and they stay: `own` keeps the plan from changing them again
  const now = (ids) => Object.fromEntries(ids.map((id) => [id, Date.now()]));
  const undo = (list) => {
    if (App.sendEdits) App.sendEdits(); const p = pr(), days = clone(p.program.days); list.slice().sort((a, b) => (a.at == null ? 99 : a.at) - (b.at == null ? 99 : b.at)).forEach((c) => {
      const xs = days[c.day].exercises, at = xs.findIndex((x) => x.exId === c.to); if (xs.some((x) => x.exId === c.from) || (c.to && at < 0)) return; if (at >= 0) { Object.assign(xs[at], { exId: c.from, own: true }); delete xs[at].tries; return; }
      const walk = xs.findIndex((x) => !isLift(x)), cardio = ex(c.from).equipment === 'cardio'; const end = walk < 0 || cardio ? xs.length : walk; xs.splice(c.at == null ? end : Math.min(c.at, end), 0, Object.assign({ exId: c.from, slot: cardio ? 'cardio' : 'custom', sets: c.sets || 3, startSets: c.sets || 3, own: true }, cardio ? { minutes: 15, optional: true } : {}));
    });
    App.planChanged(); save({ avoid: (p.avoid || []).filter((id) => !list.some((c) => c.from === id)), kept: Object.assign({}, p.kept, now(list.map((c) => c.from))), program: { days, news: p.program.news.filter((q) => !list.some((c) => q.day === c.day && q.from === c.from && q.to === c.to)) } });
  };
  const redraw = () => { const box = UI.el('pl-news'); if (!shown().length && !avoided().length) UI.closeSheet(); else if (box) { box.innerHTML = newsRows(); Fig.paint(box); } App.render(); UI.changed(); };
  App.actions['plan-undo'] = (b) => { const c = App.planNews().find((q) => q.day === +b.dataset.day && q.from === b.dataset.from && (q.to || '') === b.dataset.to); UI.haptic(); if (c) undo([c]); redraw(); };
  App.actions['plan-undo-all'] = () => { UI.haptic(true); undo(shown()); UI.closeSheet(); App.render(); UI.toast('Your old exercises are back'); };
  App.actions['plan-allow'] = (b) => { UI.haptic(); App.wants([b.dataset.ex]); redraw(); };
  // he put these into his plan by hand, or took one out of it
  App.wants = (ids) => { const old = pr().avoid || []; save({ avoid: old.filter((id) => !ids.includes(id)), kept: Object.assign({}, pr().kept, now(ids)) }); };
  App.unwants = (id) => { const p = pr(), old = p.avoid; if (old && !old.includes(id) && !p.program.days.some((d) => d.exercises.some((x) => x.exId === id))) save({ avoid: old.concat(id) }); };
  ['ready', 'fresh', 'sessions', 'net'].forEach((n) => Store.on(n, () => { if (Store.ready && Store.profile) App.learn(); }));
})();
