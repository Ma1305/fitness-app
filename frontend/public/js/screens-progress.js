/* Progress: what every muscle got, whether the lifts go up, body weight and measurements. */
(function () {
  const h = UI.h, H = App.screens.history; // the helpers for sets, names and changes live with the history
  // week = 0 for the last seven days, 1 for the seven before; fresh = the tab was just opened, so its charts draw themselves in
  const P = (App.screens.progress = { tab: 'muscles', week: 0, fresh: true, all: false, range: 92 });
  const TABS = [['muscles', 'Muscles'], ['lifts', 'Lifts'], ['body', 'Body']];
  const pr = () => App.profile(), u = () => App.units();
  const aim = () => Engine.DEFAULTS.weeklySetsTarget[pr().experience || 'beginner'] || Engine.DEFAULTS.weeklySetsTarget.beginner;
  const n1 = (v) => +(+v).toFixed(1);
  const DAY = { weekday: 'short', month: 'short', day: 'numeric' }, date = (ymd, o) => H.date(ymd, o || { month: 'short', day: 'numeric' });
  const span = (days) => (days < 11 ? H.plural(Math.max(1, days), 'day') : days < 60 ? `${Math.round(days / 7)} weeks` : days < 700 ? `${Math.round(days / 30.4)} months` : `${Math.round(days / 365)} years`);

  // ---------- frame ----------
  const view = { muscles: () => musclesTop(), lifts: () => liftsTop(), body: () => bodyTop() }, below = { muscles: () => muscles(), lifts: () => liftList(), body: () => bodyLog() };
  P.render = () => {
    if (view[App.params.tab]) { P.tab = App.params.tab; App.params = {}; } // App.go('progress', { tab: 'body' })
    return `<header class="stage"><div class="hd"><h1>Progress</h1></div><div class="seg pg-seg" role="tablist" aria-label="Progress" style="--i:${TABS.findIndex(([k]) => k === P.tab)}">${TABS.map(([k, l]) => `<button role="tab" aria-selected="${P.tab === k}" class="${P.tab === k ? 'on' : ''}" data-action="pg-tab" data-v="${k}">${l}</button>`).join('')}</div><div class="pg-top" id="pg-top">${view[P.tab]()}</div></header><div id="pg-body" role="tabpanel" aria-label="Details">${below[P.tab]()}</div>`;
  };
  P.mount = (root) => { Charts.mount(root); P.fresh = false; roll(); };
  P.leave = () => { P.week = 0; P.fresh = true; P.all = false; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), EASE = 'cubic-bezier(.2, .8, .2, 1)';
  const glideTo = (b) => { const all = UI.qa('button', b.parentNode); b.parentNode.style.setProperty('--i', all.indexOf(b)); all.forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute(x.getAttribute('role') ? 'aria-selected' : 'aria-pressed', x === b); }); };
  // only what changes is drawn again: the title stays put, the switch glides and the stage grows or shrinks to its new height
  App.actions['pg-tab'] = (b) => {
    if (P.tab === b.dataset.v) return; UI.haptic(); P.tab = b.dataset.v; P.week = 0; P.fresh = true; P.all = false; const top = UI.el('pg-top'), body = UI.el('pg-body'), was = top.offsetHeight;
    glideTo(b);
    top.innerHTML = view[P.tab](); body.innerHTML = below[P.tab](); [top, body].forEach((el) => { el.classList.remove('pg-new'); void el.offsetWidth; el.classList.add('pg-new'); }); P.mount(body); Fig.sync(); if (window.scrollY > 0) window.scrollTo(0, 0);
    if (top.animate && !calm.matches) top.animate([{ height: `${was}px` }, { height: `${top.offsetHeight}px` }], { duration: 320, easing: EASE });
  };

  // ---------- muscles ----------
  const from = (k) => Engine.addDays(Engine.today(), -6 - 7 * k), to = (k) => Engine.addDays(Engine.today(), -7 * k);
  const during = (k) => { const a = from(k), b = to(k); return Store.doneSessions().filter((s) => s.date >= a && s.date <= b); };
  const weekName = (k) => { if (!k) return 'Last 7 days'; const a = from(k), b = to(k); return a.slice(0, 7) === b.slice(0, 7) ? `${date(a)} to ${Engine.parse(b).getDate()}` : `${date(a)} to ${date(b)}`; };
  const oldest = () => { const all = Store.doneSessions().filter((s) => s.kind !== 'activity'); return all.length ? Math.max(0, Math.floor(Engine.daysBetween(all[all.length - 1].date, Engine.today()) / 7)) : 0; };
  const eachLift = (sessions, fn) => { for (const s of sessions) for (const x of s.exercises || []) { const ex = Engine.ex(x.exId); if (!ex || ex.equipment === 'cardio') continue; const n = H.hard(x).length; if (n) fn(ex, n, s, x); } };
  // sets per group, the way the engine counts them: a muscle that only helps gets half
  const volume = (sessions) => { const v = {}; eachLift(sessions, (ex, n) => Engine.addVolume(v, ex, n)); return v; };
  // colours for the figure, counted like the list below it: half for a helping muscle, and pressing does not train the back
  const levels = (sessions) => {
    const v = {}, o = {}; const back = (m) => Engine.groupsOf({ primary: [m] })[0] === 'back';
    eachLift(sessions, (ex, n) => { const main = ex.primary || []; main.forEach((m) => { v[m] = (v[m] || 0) + n; }); (ex.secondary || []).forEach((m) => { if (!main.includes(m) && !(back(m) && /push/.test(ex.movement))) v[m] = (v[m] || 0) + n / 2; }); });
    for (const m in v) o[m] = Fig.level(v[m]); return o;
  };
  const lastDirect = (g) => { let last = null; eachLift(Store.doneSessions(), (ex, n, s) => { if (Engine.groupsOf(ex).includes(g) && (!last || s.date > last)) last = s.date; }); return last; };
  // eight weeks up to now, or up to `end` weeks ago
  const eight = (fn, end = 0) => Array.from({ length: 8 }, (_, i) => { const k = end + 7 - i; return Object.assign({ label: k ? date(to(k)) : 'Now', small: weekName(k) }, fn(k)); });

  const musclesTop = () => `<div class="pg-figs" data-action="pg-body">${Fig.pair(levels(during(P.week)), { h: 236 })}</div><p class="cap pg-hint">Tap a muscle</p>`;
  const rows = () => {
    const v = volume(during(P.week)), [lo] = aim(), top = Math.max(lo * 2, ...Object.values(v)); const list = Engine.MUSCLE_GROUPS.map((g) => [g, n1(v[g] || 0)]).sort((a, b) => a[1] - b[1]);
    return list.map(([g, n], i) => `<button class="pg-row" style="--n:${i}" data-action="pg-muscle" data-g="${g}" aria-label="${h(`${UI.muscle(g)}, ${n} of ${lo} sets`)}"><b>${h(UI.muscle(g))}</b><span class="pg-track"><i class="h${Fig.level(n)}" style="width:${n ? Math.max(4, (n / top) * 100) : 0}%"></i><u style="left:${(lo / top) * 100}%"></u></span><span class="num">${n}<small> / ${lo}</small></span></button>`).join('');
  };
  const aimText = () => (during(P.week).some((s) => s.kind !== 'activity') ? `Sets per muscle, aim for ${aim()[0]} or more` : 'No workout in these 7 days');
  const muscles = () => `<div class="pg-week"><div class="sp"><h2 id="pg-week" aria-live="polite">${weekName(P.week)}</h2><p class="cap" id="pg-aim">${aimText()}</p></div><button class="ib" data-action="pg-week" data-d="1" aria-label="A week earlier" ${P.week >= oldest() ? 'disabled' : ''}>${UI.icon('back')}</button><button class="ib hs-flip" data-action="pg-week" data-d="-1" aria-label="A week later" ${P.week ? '' : 'disabled'}>${UI.icon('back')}</button></div>
      <div class="pg-rows ${P.fresh ? 'pg-fill' : ''}" id="pg-rows">${rows()}</div><p class="cap pg-foot">A set that only helps a muscle counts as half.</p>${totalSets()}${cardio()}`;
  App.actions['pg-week'] = (b) => {
    const next = Math.max(0, Math.min(oldest(), P.week + +b.dataset.d)); if (next === P.week) return; UI.haptic(); P.week = next; const box = UI.el('pg-rows'); const was = new Map(UI.qa('.pg-row', box).map((el) => [el.dataset.g, [el.offsetTop, UI.q('i', el).offsetWidth]]));
    UI.el('pg-week').textContent = weekName(P.week); UI.el('pg-aim').textContent = aimText(); UI.qa('.pg-week .ib').forEach((x) => { x.disabled = +x.dataset.d > 0 ? P.week >= oldest() : !P.week; }); box.innerHTML = rows(); box.classList.remove('pg-fill');
    // rows slide to their new place and bars grow or shrink from the week before
    if (box.animate && !calm.matches) UI.qa('.pg-row', box).forEach((el) => { const [y, w] = was.get(el.dataset.g), i = UI.q('i', el), o = { duration: 380, easing: EASE }; if (y !== el.offsetTop) el.animate([{ translate: `0 ${y - el.offsetTop}px` }, { translate: '0 0' }], o); i.animate([{ width: `${w}px` }, { width: `${i.offsetWidth}px` }], o); });
    const lv = levels(during(P.week)), key = Object.keys(lv).filter((m) => lv[m]).map((m) => `${m}:${lv[m]}`).join(','); UI.qa('.pg-figs canvas.bm').forEach((c) => { c.dataset.bm = key; }); Fig.paint(UI.el('pg-top'));
  };
  App.actions['pg-body'] = (b, e) => { const g = Fig.muscleAt(e); if (g) muscleSheet(g); };
  App.actions['pg-muscle'] = (b) => muscleSheet(b.dataset.g);

  const plan = (g) => { // exercises to start with: from his own plan first, then the library
    const p = pr(), mine = ((p.program || {}).days || []).flatMap((d) => d.exercises.map((x) => Engine.ex(x.exId))); const more = window.EXERCISES.filter((e) => Engine.isCompound(e) && Engine.equipmentOk(e, p) && !Engine.excludedByInjury(e.id, p));
    return [...new Set(mine.concat(more).filter((e) => e && e.equipment !== 'cardio' && Engine.groupsOf(e).includes(g)))].slice(0, 3);
  };
  const muscleSheet = (g) => {
    UI.haptic(); const [lo, hi] = aim(), most = Engine.DEFAULTS.weeklySetsCeiling, now = during(P.week), n = n1(volume(now)[g] || 0), last = lastDirect(g), aimed = Engine.MUSCLE_GROUPS.includes(g), name = UI.muscle(g), since = Engine.addDays(to(P.week), -55);
    const did = new Map(); eachLift(Store.doneSessions().filter((s) => s.date >= since && s.date <= to(P.week)), (ex, k, s) => { const one = {}; Engine.addVolume(one, ex, 1); if (!one[g]) return; const e = did.get(ex.id) || { ex, half: one[g] < 1, date: s.date, k: 0 }; if (s.date === e.date) e.k += k; did.set(ex.id, e); });
    const list = [...did.values()].sort((a, b) => a.half - b.half || (a.date < b.date ? 1 : a.date > b.date ? -1 : b.k - a.k)).slice(0, 6); const line = (ex, sub) => `<button class="li" data-action="open-ex" data-ex="${h(ex.id)}">${Fig.thumb(ex)}<span class="sp"><b>${h(ex.name)}</b><span class="cap">${h(sub)}</span></span>${UI.icon('chev')}</button>`;
    const say = !aimed ? 'Rows and curls train them on the side, so there is no target.' : n > most ? `More than ${most} rarely adds anything.` : n >= lo ? (n > hi ? 'Plenty. No need for more.' : 'On target.') : n ? (P.week ? `${n1(lo - n)} short of ${lo}.` : `${n1(lo - n)} more to reach ${lo}.`) : ''; const lv = { [g]: Fig.level(n) || (!aimed ? 1 : P.week ? 0 : 'due') }; const end = Math.max(0, P.week - 7), weeks = eight((k) => ({ y: n1(volume(during(k))[g] || 0) }), end);
    const ideas = list.some((x) => !x.half) ? [] : plan(g);
    UI.sheet(`<h2>${h(name)}</h2><div class="pg-m"><span class="pg-mfig">${Fig.body(lv, { h: 150, view: Fig.side({ [g]: 1 }) })}</span><div class="sp"><div class="num">${n}${aimed ? ` <small>of ${lo} sets</small>` : ' <small>sets</small>'}</div><p class="cap">${weekName(P.week)}${say ? `. ${say}` : ''}</p><p class="cap pg-last">${last ? `Last trained ${h(UI.ago(last))}` : 'Never trained directly'}</p></div></div>
      ${weeks.some((p) => p.y) ? Charts.bars({ cls: 'pg-trend', h: 132, title: 'Sets per week', label: `${name}, sets per week for 8 weeks`, target: aimed ? { v: lo, text: String(lo) } : null, points: weeks, at: 7 - (P.week - end), anim: true }) : ''}
      ${ideas.length ? `<h3 class="lab pg-lab">Good ones to start with</h3><div class="list">${ideas.map((ex) => line(ex, `${UI.equip(ex)}, ${Engine.repRangeFor(ex, pr()).join(' to ')} ${ex.timed ? 'seconds' : 'reps'}`)).join('')}</div>` : ''}
      ${list.length ? `<h3 class="lab pg-lab">What trained ${/s$/.test(name) ? 'them' : 'it'}</h3><div class="list">${list.map((x) => line(x.ex, `${H.plural(x.k, 'set')} on ${date(x.date, DAY)}${x.half ? ', counts half' : ''}`)).join('')}</div>` : ''}`);
    Charts.mount(UI.el('sheet-body'));
  };

  const totalSets = () => {
    const count = (k) => during(k).reduce((a, s) => a + H.setCount(s), 0); const pts = eight((k) => { const y = count(k); return { y, big: y, unit: y === 1 ? 'set' : 'sets' }; }); if (!pts.some((p) => p.y)) return '';
    return `<div class="card pg-card"><h3>Sets per week</h3>${Charts.bars({ points: pts, label: 'Sets per week for the last 8 weeks', anim: P.fresh })}</div>`;
  };
  const cardio = () => {
    const goal = Engine.DEFAULTS.cardioWeeklyMinutes, pts = eight((k) => { const y = Engine.cardioMinutesWeek(Store.sessions, from(k)).equivalent; return { y, big: y, unit: `of ${goal} min` }; }); const any = pts.some((p) => p.y), z = Engine.hrZones(pr().age, pr().restingHr);
    const zone = ([a, b], t) => `<div><b>${a}–${b}</b><span>${t}</span></div>`; const recent = Store.doneSessions().filter((s) => (s.exercises || []).some((x) => x.cardio && x.cardio.done)).slice(0, 3);
    return `<div class="card pg-card"><h3>Cardio and sport</h3>${any ? Charts.bars({ points: pts, tone: 'sport', target: { v: goal, text: String(goal) }, label: `Cardio minutes per week for the last 8 weeks, goal ${goal}`, anim: P.fresh }) : `<p class="cap">Nothing in the last 8 weeks. ${goal} minutes a week keeps your heart fit, and a sport counts too.</p>`}
      <p class="cap pg-under">Hard cardio like running or soccer counts double.</p>${recent.length ? `<div class="pg-recent">${recent.map((s) => { const m = s.exercises.reduce((a, x) => a + (x.cardio && x.cardio.done ? +x.cardio.minutes || 0 : 0), 0); return `<button class="hs-line" data-action="open-session" data-id="${h(s.id)}"><b>${h(Engine.sessionName(s))}</b><span class="cap">${m ? `${H.dur(m)}, ` : ''}${H.when(s.date)}</span>${UI.icon('chev')}</button>`; }).join('')}</div>` : ''}</div>
      <div class="card pg-card"><h3>Heart-rate zones</h3>${z ? `<div class="stats pg-zones">${zone(z.light, 'easy')}${zone(z.moderate, 'moderate')}${zone(z.vigorous, 'hard')}</div><p class="cap pg-under">Beats per minute, worked out from your age${pr().restingHr ? ' and resting heart rate' : ''}. At a moderate pace you can still talk. Your highest is about ${z.max}.</p>` : '<p class="cap">Add your age and the app works out your zones.</p><button class="btn sm q pg-age" data-action="edit-profile">Add my age</button>'}</div>`;
  };

  // ---------- how far back a chart looks ----------
  const RANGES = [[92, '3 months'], [366, '1 year'], [0, 'All']];
  const since = (list, d) => (d ? list.filter((e) => e.date >= Engine.addDays(Engine.today(), -d)) : list);
  // the entries inside the chosen range, or the next longer one that has something to draw
  const ranged = (list, days) => { const from = Math.max(0, RANGES.findIndex(([d]) => d === days)); const [d] = RANGES.slice(from).find(([r]) => !r || since(list, r).length > 1); return { list: since(list, d), days: d }; };
  const rangeBar = (list, days, act, id) => (Engine.daysBetween(list[0].date, list[list.length - 1].date) > 120 ? `<div class="seg pg-range" style="--i:${RANGES.findIndex(([d]) => d === days)}">${RANGES.map(([d, l]) => `<button class="${d === days ? 'on' : ''}" data-action="${act}" data-d="${d}" data-id="${h(id || '')}" aria-pressed="${d === days}" ${since(list, d).length > 1 ? '' : 'disabled'}>${l}</button>`).join('')}</div>` : '');
  // only the chart is drawn again, so the switch below it can glide
  const pickRange = (b, draw) => { if (b.classList.contains('on')) return; UI.haptic(); glideTo(b); const box = UI.q('.pg-plot', b.closest('.card')); box.innerHTML = draw(); Charts.mount(box); };

  // ---------- lifts ----------
  const WINDOW = 12; // the sparkline and "+10 lb in 4 weeks" look at the last twelve workouts with that lift
  const history = () => {
    const by = new Map(); eachLift(Store.doneSessions(), (ex, n, s, x) => { if (H.isHold(x) || !H.work(x).length) return; const e = by.get(ex.id) || { ex, list: [] }; if (e.list[e.list.length - 1] !== s) e.list.push(s); by.set(ex.id, e); });
    const own = (p) => Object.assign({}, p, { sets: p.sets.filter((t) => !t.routine) }); // without the hold of the warm-up
    return [...by.values()].map(({ ex, list }) => ({ ex, hist: Engine.history(list, ex.id).map(own).filter((p) => p.sets.length) })).filter((l) => l.hist.length).sort((a, b) => b.hist.length - a.hist.length || (a.hist[a.hist.length - 1].date < b.hist[b.hist.length - 1].date ? 1 : -1));
  };
  // the one number that says whether a lift goes up: { name, unit, of(one past session) }
  const measure = (ex, hist) => {
    const max = (list) => Math.max(0, ...list), kg = App.bodyweightKg(), own = ex.inverted || Engine.loadType(ex) === 'bodyweight'; if (ex.timed) return { name: 'Longest hold', unit: 's', of: (p) => max(p.sets.map((t) => t.sec || 0)) };
    if (ex.inverted && kg) return { name: 'Weight you lift yourself', unit: u(), of: (p) => n1(Engine.toUser(max(p.sets.map((t) => kg - (t.w || 0))), u())) };
    if (own && (ex.inverted || !hist.some((p) => p.sets.some((t) => t.w)))) return { name: 'Most reps', unit: 'reps', of: (p) => max(p.sets.map((t) => t.reps || 0)) };
    const body = Engine.effective(ex, 0, kg); return { name: body ? 'Estimated max on top of your weight' : 'Estimated max', unit: u(), max: true, of: (p) => { const v = Engine.toUser(max(p.sets.map((t) => Engine.e1rm((t.w || 0) + body, t.reps, 0) - body)), u()); return v >= 100 ? Math.round(v) : n1(v); } };
  };
  // reps per set with the heaviest weight of a workout: what still moves when the best set stayed the same
  const topReps = (ex, p) => { const top = H.best(ex, p.sets), r = p.sets.filter((t) => Math.abs((t.w || 0) - (top.w || 0)) < 0.2).map((t) => t.reps || 0); return r.reduce((x, y) => x + y, 0) / r.length; };
  // How strong a workout was, his own weight included: otherwise one more rep on dips looks like a bigger step than 30 lb more on the leg press. Seconds of a hold cannot be compared with weights, so they come last.
  const power = (ex, p) => Math.max(...p.sets.map((t) => (ex.timed ? t.sec || 0 : (Engine.effective(ex, t.w, App.bodyweightKg()) || 1) * Engine.repFactor(t.reps || 0)))), rise = (ex, a, b) => (ex.timed ? 1e-3 : 1) * (power(ex, b) / (power(ex, a) || 1) - 1);
  // an easy week is lighter on purpose, so it is no step back
  const trend = ({ ex, hist }) => { const full = hist.filter((p) => !p.deload), w = (full.length ? full : hist).slice(-WINDOW), a = w[0], b = w[w.length - 1], m = measure(ex, hist), c = w.length > 1 ? H.change(ex, a.sets, b.sets) : null; const days = Engine.daysBetween(a.date, b.date), line = w.map(m.of); return { ex, hist, m, c, now: H.best(ex, b.sets), values: c && c.dir && !ex.timed && line.every((v) => v === line[0]) ? w.map((p) => topReps(ex, p)) : line, days, gain: c && c.dir > 0 ? rise(ex, a, b) : 0 }; };
  const words = (t) => (!t.c ? `${t.hist.length > 1 ? 'Last done' : 'Once,'} ${H.when(t.hist[t.hist.length - 1].date)}` : t.c.dir ? `<span class="${t.c.dir > 0 ? 't-good' : ''}">${h(t.c.text)}</span> in ${span(t.days)}` : `Same for ${span(t.days)}`);

  // worked out once until his data changes: the stage, the list and the page of a lift all need it
  let memo = {}; const lifts = () => { if (memo.s !== Store.sessions || memo.p !== Store.profile || memo.b !== Store.body) memo = { s: Store.sessions, p: Store.profile, b: Store.body, all: history().map(trend) }; return memo.all; };
  const liftsTop = () => {
    const all = lifts(), up = all.filter((t) => t.gain > 0 && Engine.daysBetween(t.hist[t.hist.length - 1].date, Engine.today()) <= 42).sort((a, b) => b.gain - a.gain)[0], t = up || all[0];
    if (!t) return `<div class="pg-figs">${Fig.pair({}, { h: 236 })}</div>`;
    return `<button class="pg-hero" data-action="pg-lift" data-ex="${h(t.ex.id)}">${Fig.slot(t.ex, 'pg-live')}<span class="shade"></span><span class="pg-copy"><span class="cap">${up ? 'Biggest step up' : 'Your most trained lift'}</span><b class="pg-name">${h(t.ex.name)}</b><span class="pg-say">${words(t)}</span></span></button>`;
  };
  const liftList = () => {
    const all = lifts(); if (!all.length) return `<div class="empty"><h2>No lifts yet</h2><p>Finish a workout and every exercise in it gets its own line here.</p></div><div class="pad">${H.begin()}</div>`;
    const up = all.filter((t) => t.c && t.c.dir > 0).length, more = all.filter((t) => t.c).length;
    return `<div class="sec"><h2>Your lifts</h2><span class="cap">${more ? `${up} of ${more} going up` : ''}</span></div><div class="list ${P.fresh ? 'pg-draw' : ''}">${all.map((t, i) => `<button class="li pg-lift" style="--n:${Math.min(i, 9)}" data-action="pg-lift" data-ex="${h(t.ex.id)}">${Fig.thumb(t.ex)}<span class="sp"><b>${h(t.ex.name)}</b><span class="cap">${words(t)}</span></span><span class="pg-now">${t.c ? Charts.spark(t.values, { good: t.c.dir > 0 }) : ''}<span class="cap">${h(App.fmtSet(t.ex, t.now))}</span></span></button>`).join('')}</div>`;
  };
  App.actions['pg-lift'] = (b) => { UI.haptic(); App.liftPage(b.dataset.ex); };
  const lift = { fresh: true, all: false, range: 92 }; // the open lift page: its chart still has to draw itself in, every workout is listed, how far back
  App.liftPage = (id) => { Object.assign(lift, { fresh: true, all: false, range: 92 }); UI.page(() => liftPage(id), { mount: (root) => { Charts.mount(root); lift.fresh = false; } }); };
  App.actions['pg-older'] = () => { lift.all = true; UI.repage(); };
  const golden = (id) => { const ids = new Set(Store.doneSessions().filter((s) => ((s.totals || {}).prs || []).some((r) => r.exId === id)).map((s) => s.id)); return (p) => ids.has(p.sessionId); };
  const liftPlot = ({ ex, hist }, anim) => {
    const m = measure(ex, hist), gold = golden(ex.id), part = ranged(hist, lift.range); const points = part.list.map((p) => { const b = H.best(ex, p.sets), y = m.of(p); return { x: p.date, y, y2: m.max && b.w ? n1(Engine.toUser(b.w, u())) : null, big: y, unit: m.unit, small: `${date(p.date, DAY)}${m.max || ex.inverted ? `, ${p.deload ? 'easy week' : 'best set'} ${App.fmtSet(ex, b).replace(/ /g, '\u00a0')}` : ''}`, mark: gold(p) }; });
    const key = (points.some((p) => p.y2 != null) ? '<span><i class="k1"></i>Estimated max</span><span><i class="k2"></i>Best set</span>' : '') + (points.some((p) => p.mark) ? '<span><i class="k3"></i>Record</span>' : '');
    return `${Charts.line({ points, h: 200, label: `${ex.name}, ${m.name.toLowerCase()} over ${points.length} workouts`, tick: (v) => String(n1(v)), anim })}${key ? `<div class="ch-key cap">${key}</div>` : ''}`;
  };
  App.actions['pg-range'] = (b) => pickRange(b, () => { lift.range = +b.dataset.d; return liftPlot(lifts().find((x) => x.ex.id === b.dataset.id), true); });
  // What the app will ask for, the same as on the exercise page: on the day he did it the target of the finish screen, later what a workout today would ask for. While the lift is in the open workout, that one tells him.
  const nextUp = (ex, last) => {
    const today = Engine.today(), open = App.live.session || Store.activeSession(); if (open && open.exercises.some((x) => x.exId === ex.id)) return ''; const r = App.recommendNext(ex, last.date < today ? { date: today, preview: false } : null); if (r.isNew || !r.plan.length) return '';
    const why = App.reasons(r.rationale, r.plan).main; return `<div class="card pg-card pg-next"><h3>Next time</h3><div class="hs-sets num">${H.sets(ex, r.plan)}</div>${why ? `<p class="cap pg-under">${h(why)}</p>` : ''}</div>`;
  };
  const liftPage = (id) => {
    const ex = Engine.ex(id), l = lifts().find((x) => x.ex.id === id), back = `<button class="ib back" data-action="page-close" aria-label="Back">${UI.icon('back')}</button>`;
    if (!ex || !l) return `<header class="stage"><div class="hd">${back}<h1>${h(ex ? ex.name : 'Not here')}</h1></div><div style="height:16px"></div></header><div class="empty"><h2>Nothing logged yet</h2><p>Do it once and your numbers show up here.</p></div>`;
    const { hist } = l, m = measure(ex, hist), best = H.best(ex, hist.flatMap((p) => p.sets)), gold = golden(id), won = hist.filter(gold).length, rows = hist.slice().reverse().slice(0, lift.all ? undefined : 12);
    return `<header class="stage hs-stage"><div class="hd">${back}<span class="sp"></span><button class="ib" data-action="open-ex" data-ex="${h(id)}" aria-label="How to do it">${UI.icon('info')}</button></div>${Fig.slot(ex, 'pg-live')}<div class="shade"></div><div class="hs-copy"><h1>${h(ex.name)}</h1><p>${words(l)}</p></div></header>
      <div class="stats hs-facts"><div><b>${H.sets(ex, [best])}</b><span>best set</span></div><div><b>${hist.length}</b><span>${hist.length === 1 ? 'workout' : 'workouts'}</span></div>${won ? `<div><b class="t-gold">${won}</b><span>${won === 1 ? 'record' : 'records'}</span></div>` : ''}</div>
      ${nextUp(ex, hist[hist.length - 1])}<div class="card pg-card"><h3>${m.name}</h3>${hist.length < 2 ? `<div class="num">${m.of(hist[0])} <small>${m.unit}</small></div><p class="cap pg-under">${m.max ? 'What you could probably lift once, worked out from your best set. ' : ''}Do it again and a line starts here.</p>` : `<div class="pg-plot">${liftPlot(l, lift.fresh)}</div>${rangeBar(hist, ranged(hist, lift.range).days, 'pg-range', id)}${m.max ? '<p class="cap pg-under">Estimated max is what you could probably lift once, worked out from your best set.</p>' : ''}`}</div>
      <div class="sec"><h2>Every workout</h2></div><div class="pg-past">${rows.map((p) => { const left = ex.timed ? '' : H.left(p.sets); return `<button class="hs-ex" data-action="open-session" data-id="${h(p.sessionId)}"><span class="sp"><span class="cap pg-when">${date(p.date, DAY)}${gold(p) ? `<span class="pill gold">${UI.icon('trophy')}Record</span>` : ''}${p.deload ? '<span class="pill">Easy week</span>' : ''}</span><span class="hs-sets num">${H.sets(ex, p.sets)}</span>${left ? `<span class="cap">${left}</span>` : ''}</span>${UI.icon('chev')}</button>`; }).join('')}</div>${rows.length < hist.length ? `<div class="pad"><button class="btn q" data-action="pg-older">Show ${hist.length - rows.length} older</button></div>` : ''}`;
  };

  // ---------- body ----------
  const SIZES = [['waist', 'Waist'], ['chest', 'Chest'], ['hips', 'Hips'], ['arm', 'Arm'], ['thigh', 'Thigh']];
  const byTime = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || '') < (b.createdAt || '') ? -1 : 1);
  const entries = () => Store.body.slice().sort(byTime); // oldest first; two on one day keep their order
  const weights = () => entries().filter((e) => e.weightKg > 0);
  // body weight is always in kg, the weights he lifts are not
  const W = 'kg';
  // Average of the last seven weigh-ins, which hides the ups and downs of single days. None older than four weeks: when he weighs himself rarely, an old weight must not hold the line back.
  const smooth = (list) => list.map((e, i) => { const from = Engine.addDays(e.date, -28), w = list.slice(Math.max(0, i - 6), i + 1).filter((x) => x.date >= from); return w.reduce((a, x) => a + x.weightKg, 0) / w.length; });
  // Against the weigh-in closest to 30 days before the last one. Both ends are the mean of the days around them, so one salty dinner does not decide it, and rare weigh-ins still compare as they are.
  const change = (list) => {
    if (list.length < 2) return null; const last = list[list.length - 1], goal = Engine.addDays(last.date, -30), gap = (a, b) => Math.abs(Engine.daysBetween(a, b)); const ref = list.slice(0, -1).reduce((a, e) => (gap(e.date, goal) <= gap(a.date, goal) ? e : a));
    const days = Engine.daysBetween(ref.date, last.date), near = (d) => { const w = list.filter((e) => gap(e.date, d) <= 3); return w.reduce((x, e) => x + e.weightKg, 0) / w.length; }; return days < 7 ? null : { days, by: n1(near(last.date) - near(ref.date)) };
  };
  const signed = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`;
  // After a weigh-in the big number runs from the old weight to the new one; it goes on where it was when new data redraws the screen meanwhile.
  let run = null;
  const roll = () => {
    const el = UI.q('.bd-now span'), r = run; if (!el || !r || calm.matches || performance.now() > r.at + 700) return; const step = () => { const k = Math.min(1, Math.max(0, (performance.now() - r.at) / 700)); if (!el.isConnected) return; el.textContent = n1(r.a + (r.b - r.a) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); else run = null; }; step();
  };
  const bodyTop = () => {
    const w = weights(), last = w[w.length - 1], c = change(w), all = entries(); const size = SIZES.map(([k, l]) => { const e = all.slice().reverse().find((x) => x[k] > 0); return e ? `<span class="bd-tag ${k}"><i></i><b>${h(n1(e[k]))}</b> ${l.toLowerCase()}</span>` : ''; }).join('');
    const say = !last ? 'Step on the scale once a week, at the same time of day. The trend is what counts.' : `${c ? `${c.by ? `${signed(c.by)} ${W}` : 'No change'} in ${c.days < 46 ? `${c.days} days` : span(c.days)}. ` : ''}Weighed ${UI.ago(last.date)}.`;
    return `<div class="bd-fig">${Fig.body({}, { h: 236 })}${size}</div><div class="shade"></div><div class="pg-copy bd-copy">${last ? `<b class="bd-now"><span>${n1(last.weightKg)}</span> <small>${W}</small></b>` : '<b class="pg-name">No weight yet</b>'}<span class="pg-say">${h(say)}</span></div><div class="pg-cta"><button class="btn" data-action="log-body">Log weight</button></div>`;
  };
  const weightPlot = (w, anim) => {
    const part = ranged(w, P.range), avg = smooth(w).slice(w.length - part.list.length); // the average still counts the entries before the range
    const points = part.list.map((e, i) => { const a = n1(avg[i]); return { x: e.date, y: a, y2: n1(e.weightKg), big: n1(e.weightKg), unit: W, small: `${date(e.date, DAY)}, average ${a}` }; });
    return `${Charts.line({ points, dots: 'y2', h: 200, cls: 'soft', label: `Body weight, ${points.length} weigh-ins`, tick: (v) => String(n1(v)), anim })}<div class="ch-key cap"><span><i class="k1"></i>Average</span><span><i class="k4"></i>Each weigh-in</span></div>`;
  };
  const bodyLog = () => {
    const all = entries(), w = weights(), few = w.length < 3 || Engine.daysBetween(w[0].date, w[w.length - 1].date) < 7; if (!all.length) return '';
    const chart = few ? '' : `<div class="card pg-card"><h3>Weight</h3><div class="pg-plot">${weightPlot(w, P.fresh)}</div>${rangeBar(w, ranged(w, P.range).days, 'bd-range')}</div>`;
    const sizes = SIZES.map(([k, l]) => { const e = all.filter((x) => x[k] > 0); if (!e.length) return ''; const a = e[0], b = e[e.length - 1], d = n1(b[k] - a[k]); return `<div class="hs-line"><span class="sp"><b>${l}</b><span class="cap">${e.length > 1 ? `${d ? `${signed(d)} cm` : 'Same'} since ${a.date.slice(0, 4) === Engine.today().slice(0, 4) ? date(a.date) : date(a.date, { month: 'short', year: 'numeric' })}` : H.when(a.date)}</span></span>${e.length > 1 ? Charts.spark(e.map((x) => x[k])) : ''}<span class="num">${h(n1(b[k]))} <small>cm</small></span></div>`; }).join('');
    const list = all.slice().reverse(), shown = list.slice(0, P.all ? undefined : 10);
    return `${chart}${sizes ? `<div class="card pg-card"><h3>Measurements</h3><div class="bd-sizes">${sizes}</div></div>` : ''}<div class="sec"><h2>Weigh-ins</h2><span class="cap">${w.length < 3 ? 'A chart appears after three' : few ? 'A chart appears after a week' : 'Tap one to change it'}</span></div><div class="list">${shown.map((e) => { const m = SIZES.filter(([k]) => e[k] > 0).map(([k, l], i) => `${i ? l.toLowerCase() : l} ${n1(e[k])}`).join(', '); return `<button class="li plain" data-action="bd-edit" data-id="${h(e.id)}"><span class="sp"><b>${h(e.date.slice(0, 4) === Engine.today().slice(0, 4) ? date(e.date, DAY) : H.when(e.date))}</b>${m || !(e.weightKg > 0) ? `<span class="cap">${h(m || 'Nothing saved')}</span>` : ''}</span><span class="num">${e.weightKg > 0 ? `${n1(e.weightKg)} <small>${W}</small>` : ''}</span>${UI.icon('chev')}</button>`; }).join('')}</div>${shown.length < list.length ? `<div class="pad"><button class="btn q" data-action="pg-allbody">Show ${list.length - shown.length} older</button></div>` : ''}`;
  };
  App.actions['pg-allbody'] = () => { P.all = true; App.render(); };
  App.actions['bd-range'] = (b) => pickRange(b, () => { P.range = +b.dataset.d; return weightPlot(weights(), true); });

  // ---------- log weight ----------
  // A ruler to swipe: most weigh-ins are close to the last one. Tapping the number types it instead. RULE px are 0.1; it covers REACH units to each side and is built again when a typed number lies outside.
  const RULE = 6, REACH = 30; let ruler = null;
  const setRuler = (v) => {
    const el = UI.el('bd-rule'); if (!el) return; const mid = Math.round(v); if (!ruler || Math.abs(v - ruler.mid) > REACH) { const lo = Math.max(0, mid - REACH); ruler = { mid, lo }; el.firstElementChild.innerHTML = Array.from({ length: mid + REACH - lo + 1 }, (_, i) => `<i style="left:${i * RULE * 10}px">${lo + i}</i>`).join(''); el.firstElementChild.style.width = `${(mid + REACH - lo) * RULE * 10}px`; }
    ruler.x = Math.round((v - ruler.lo) * 10) * RULE; el.scrollLeft = ruler.x; // x = where it was put by hand or keypad; until a finger moves it from there, the typed number stands
  };
  const hush = () => { const e = UI.el('bd-err'); if (e) e.textContent = ''; }; // the ruler and the two buttons change the number without an input event
  const fit = (el) => { el.style.width = `${Math.max(1, (el.value || el.placeholder).replace(/[.,]/g, '').length) + (/[.,]/.test(el.value) ? 0.5 : 0)}ch`; };
  const bindRuler = (input) => {
    const el = UI.el('bd-rule'); let tick = 0;
    el.addEventListener('scroll', () => { if (ruler.x != null && Math.abs(el.scrollLeft - ruler.x) < 2) return; ruler.x = null; const now = performance.now(), v = n1(ruler.lo + Math.round(el.scrollLeft / RULE) / 10); if (v === UI.num(input.value)) return; if (document.activeElement === input) input.blur(); input.value = v; fit(input); hush(); if (now - tick > 45) { tick = now; UI.haptic(); } }, { passive: true });
    input.addEventListener('input', () => { fit(input); const v = UI.num(input.value); if (v > 0 && v < 1000) setRuler(v); });
  };
  App.bodySheet = (id) => {
    const old = id ? Store.body.find((e) => e.id === id) : null, w = weights(), last = w[w.length - 1], start = old ? old.weightKg : last ? last.weightKg : pr().bodyweightKg, guess = 70, more = old && SIZES.some(([k]) => old[k] > 0); ruler = null;
    H.form('bd', old ? 'Change this entry' : 'Log weight', `<div class="bd-big"><button class="ib" data-action="bd-step" data-d="-1" aria-label="Less">${UI.icon('minus')}</button><label class="bd-in"><input id="bd-w" inputmode="decimal" autocomplete="off" enterkeyhint="done" maxlength="6" aria-label="Weight in ${W}" value="${start ? n1(start) : ''}" placeholder="${guess}"><span>${W}</span></label><button class="ib" data-action="bd-step" data-d="1" aria-label="More">${UI.icon('plus')}</button></div>
      <div class="bd-rulebox" aria-hidden="true"><div class="bd-rule" id="bd-rule"><div></div></div></div>
      <label class="bd-day"><b>Date</b><input class="input" type="date" id="bd-date" value="${h(old ? old.date : Engine.today())}" max="${Engine.today()}"></label>
      <details class="bd-more" ${more ? 'open' : ''}><summary><span class="sp"><b>Measurements</b><span class="cap">Optional, in cm</span></span>${UI.icon('chevd')}</summary><div class="g3">${SIZES.map(([k, l]) => `<div class="field"><label for="bd-${k}">${l}</label><input class="input" id="bd-${k}" inputmode="decimal" autocomplete="off" maxlength="6" value="${old && old[k] > 0 ? h(n1(old[k])) : ''}"></div>`).join('')}</div></details>`,
      `<button class="btn" data-action="bd-save" data-id="${h(old ? old.id : '')}">${old ? 'Save' : 'Log it'}</button>${old ? `<button class="btn q bd-del" data-action="bd-del" data-id="${h(old.id)}">Delete entry</button>` : ''}`);
    const el = UI.el('bd-w'); el.addEventListener('focus', () => setTimeout(() => el.select(), 0)); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } }); fit(el); setRuler(start ? n1(start) : guess); bindRuler(el);
  };
  App.actions['bd-edit'] = (b) => App.bodySheet(b.dataset.id);
  App.actions['bd-step'] = (b) => { const el = UI.el('bd-w'), v = UI.num(el.value); const next = Math.max(0, n1((v == null ? +el.placeholder : v) + 0.1 * +b.dataset.d)); el.value = next; fit(el); hush(); if (next) setRuler(next); UI.haptic(); };
  App.actions['bd-save'] = (b) => {
    const no = (t, id) => { UI.el('bd-err').textContent = t; UI.haptic(true); if (id) UI.el(id).focus({ preventScroll: true }); }; const old = b.dataset.id ? Store.body.find((e) => e.id === b.dataset.id) : null;
    const raw = UI.el('bd-w').value.trim(), typed = UI.num(raw); if (raw && typed == null) return no('Type the weight as a number, like 52.4.', 'bd-w'); const kg = typed || null; if (kg != null && (kg < 25 || kg > 350)) return no(`${typed} ${W} does not look like a body weight.`, 'bd-w');
    const day = UI.el('bd-date').value || Engine.today(); if (day > Engine.today()) return no('That day is still to come. Pick today or earlier.'); const size = {};
    for (const [k, l] of SIZES) { const t = UI.el('bd-' + k).value.trim(), v = UI.num(t); if (t && !(v >= 10 && v <= 250)) return no(`${l} should be in cm, like 78.`, 'bd-' + k); if (v) size[k] = v; }
    if (kg == null && !Object.keys(size).length) return no('Type your weight first.', 'bd-w');
    // a slip of the thumb or a number in pounds would bend every calculation with his weight: far from the entry next to it, it has to be confirmed. A weight that was only looked at does not
    const kept = !!old && old.weightKg > 0 && n1(old.weightKg) === typed, gap = (e) => Math.abs(Engine.daysBetween(e.date, day)), beside = weights().filter((e) => !old || e.id !== old.id).reduce((a, e) => (!a || gap(e) <= gap(a) ? e : a), null);
    if (kg && !kept && beside && Math.abs(kg / beside.weightKg - 1) > 0.15 && +b.dataset.sure !== kg) { b.dataset.sure = kg; UI.changed(); return no(`${n1(kg)} ${W}? It was ${n1(beside.weightKg)} ${W} ${UI.ago(beside.date)}. Tap ${old ? 'Save' : 'Log it'} once more if that is right.`); }
    const next = Object.assign({}, old, { id: old ? old.id : Store.newId(), date: day, weightKg: kept ? old.weightKg : kg, createdAt: (old && old.createdAt) || new Date().toISOString() }); SIZES.forEach(([k]) => { if (size[k]) next[k] = size[k]; else delete next[k]; }); // an untouched weight keeps its exact stored value
    const all = weights(), shown = all[all.length - 1], rest = all.filter((e) => e.id !== next.id), newest = rest[rest.length - 1]; const now = next.weightKg && (!newest || newest.date <= next.date);
    if (now && shown && n1(shown.weightKg) !== n1(next.weightKg)) run = { a: n1(shown.weightKg), b: n1(next.weightKg), at: performance.now() + 200 }; // the sheet is still closing
    Store.saveBody(next); if (now) Store.saveProfile({ bodyweightKg: next.weightKg }); UI.haptic(true); UI.closeSheet(); UI.toast(old ? 'Saved' : next.weightKg ? `${n1(next.weightKg)} ${W} logged` : 'Logged');
  };
  App.actions['bd-del'] = (b) => {
    const e = Store.body.find((x) => x.id === b.dataset.id); if (!e) return; const mine = pr().bodyweightKg || null, rest = weights().filter((x) => x.id !== e.id), newest = rest[rest.length - 1]; UI.closeSheet(); Store.deleteBody(e.id); if (newest && mine !== newest.weightKg) Store.saveProfile({ bodyweightKg: newest.weightKg });
    UI.toast('Entry deleted', '', { label: 'Undo', run: () => { Store.saveBody(e); if (mine) Store.saveProfile({ bodyweightKg: mine }); } });
  };
})();
