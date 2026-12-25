/* History: a calendar of the last weeks, every workout and sport below it, and the page of one workout. */
(function () {
  const h = UI.h;
  // shown = rows drawn so far, back = which four weeks the calendar shows (0 = the current ones)
  const H = (App.screens.history = { shown: 0, back: 0 });
  const CHUNK = 24, WEEKS = 4;
  const find = (id) => Store.sessions.find((s) => s.id === id);
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const isSport = (s) => s.kind === 'activity';
  const totals = (s) => s.totals || Engine.sessionTotals(s);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const dur = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  // The warm-up routine logs its timed hold as an exercise of its own, or as one more set (t.routine) when he also did that exercise. It counts for the muscle, but it is not one of his sets.
  const isHold = (x) => /^From /.test(x.note || ''), hard = (x) => (x.sets || []).filter((t) => t.done && t.type !== 'warm'), work = (x) => hard(x).filter((t) => !t.routine);
  const setCount = (s) => (isSport(s) ? 0 : Engine.sessionTotals(s).sets); // not the stored total: older workouts have the hold in it
  const warmed = (s) => !isSport(s) && ((s.exercises || []).some((x) => hard(x).some((t) => t.routine || isHold(x))) || !!(s.routine && !s.routine.skipped && (s.routine.done || s.routine.roundsDone > 0)));
  const records = (s) => totals(s).prs || [];
  // formats are made once: toLocaleDateString builds a new one every time, which adds up over hundreds of rows
  const made = new Map(); const date = (ymd, o) => { const k = Object.entries(o).join(); if (!made.has(k)) made.set(k, new Intl.DateTimeFormat(undefined, o)); return made.get(k).format(Engine.parse(ymd)); };
  const DAY = { weekday: 'short', month: 'short', day: 'numeric' }, YEAR = { month: 'short', day: 'numeric', year: 'numeric' };
  H.date = (ymd, o) => date(ymd, o || DAY);
  H.when = (ymd) => date(ymd, ymd.slice(0, 4) === Engine.today().slice(0, 4) ? { month: 'short', day: 'numeric' } : YEAR);
  const minutes = (s) => { const t = totals(s), m = setCount(s) ? t.durationMin : (s.activity && s.activity.minutes) || t.cardioMin || t.durationMin; return m > 0 ? m : null; };
  const moved = (s) => isSport(s) || (s.exercises || []).some((x) => x.cardio && x.cardio.done); // sport or cardio
  const kcal = (s) => (s.activity && s.activity.kcal) || sum((s.exercises || []).map((x) => (x.cardio && x.cardio.kcal) || 0)) || null;

  // ---------- shared with Progress ----------
  // "Incline Dumbbell Press" -> "Incline press": the equipment goes when at least two words are left
  H.short = (name) => { const w = String(name || '').replace(/\b(Smith Machine|EZ-Bar|EZ Bar|Dumbbell|Barbell|Kettlebell|Machine|Cable)\b/g, '').split(/\s+/).filter(Boolean); const t = (w.length > 1 ? w.join(' ') : String(name || '')).toLowerCase().replace(/\bt-bar\b/, 'T-bar').replace(/\b(ez|v)\b/g, (m) => m.toUpperCase()); return t.charAt(0).toUpperCase() + t.slice(1); };
  // the best set: longest hold, least help, otherwise the heaviest and then the most reps (old sets can miss any of these numbers)
  H.best = (ex, sets) => sets.reduce((a, t) => { if (!a) return t; const w = (t.w || 0) - (a.w || 0), d = ex.timed ? (t.sec || 0) - (a.sec || 0) || w : (ex.inverted ? -w : w) || (t.reps || 0) - (a.reps || 0); return d > 1e-6 ? t : a; }, null);
  // from one session to a later one, in words he would use: { text: '+5 lb', dir: 1 | 0 | -1 }
  H.change = (ex, before, now) => {
    const a = H.best(ex, before), b = H.best(ex, now); if (!a || !b) return null; const sign = (v) => (v > 0 ? '+' : '−') + Math.abs(v);
    if (ex.timed) { const d = (b.sec || 0) - (a.sec || 0); return { text: d ? `${sign(d)} s` : 'same', dir: Math.sign(d) }; }
    const w = +(Engine.toUser(b.w || 0, App.units()) - Engine.toUser(a.w || 0, App.units())).toFixed(1), kg = `${Math.abs(w)} ${App.units()}`, more = (b.reps || 0) - (a.reps || 0), max = (t) => Engine.e1rm(Engine.effective(ex, t.w, App.bodyweightKg()), t.reps, 0);
    // lighter, but with so many more reps that he is stronger all the same: the app itself asks for this when a weight was too heavy
    if (Math.abs(w) >= 0.4 && (ex.inverted ? w > 0 : w < 0) && more > 0 && max(b) >= max(a)) return { text: `+${more} ${more === 1 ? 'rep' : 'reps'} ${ex.inverted ? `with ${kg} more help` : `at ${kg} less`}`, dir: 1 };
    if (Math.abs(w) >= 0.4) return ex.inverted ? { text: `${kg} ${w < 0 ? 'less' : 'more'} help`, dir: -Math.sign(w) } : { text: `${sign(w)} ${App.units()}`, dir: Math.sign(w) };
    const at = (list, top) => list.filter((t) => Math.abs((t.w || 0) - (top.w || 0)) < 0.2).map((t) => t.reps || 0); const x = at(before, a), y = at(now, b); const d = x.length === y.length ? sum(y) - sum(x) : more; // the whole exercise when he did as many sets, otherwise his best one
    return { text: d ? `${sign(d)} ${Math.abs(d) === 1 ? 'rep' : 'reps'}` : 'same', dir: Math.sign(d) };
  };
  // Is this set in seconds? An own exercise can be switched between reps and seconds, and a deleted one no longer says which it was: older sets keep the number they have.
  const inSec = (ex, t) => (ex.timed ? !!t.sec || t.reps == null : !!t.sec && t.reps == null);
  // "45 lb × 9, 9, 7" or "12, 11, 10 reps" in big figures, every weight said once; gold = the record set
  H.sets = (ex, list, gold) => {
    const runs = []; for (const t of list) { const last = runs[runs.length - 1], sec = inSec(ex, t); if (last && last.sec === sec && Math.abs((last.w || 0) - (t.w || 0)) < 1e-3) last.list.push(t); else runs.push({ w: t.w, sec, list: [t] }); }
    return runs.map((r) => {
      const load = App.fmtLoad(ex, r.w), m = /^(\+?[\d.,]+) (.+)$/.exec(load), bare = !load || load === 'BW', by = r.sec ? '·' : '×'; const nums = r.list.map((t) => { const v = r.sec ? t.sec : t.reps, n = v == null ? '?' : h(v); return t === gold ? `<span class="t-gold">${n}</span>` : n; });
      const head = bare ? '' : m ? `${h(m[1])} <small>${h(m[2])} ${by}</small> ` : `${h(load)} <small>${by}</small> `, last = nums.length - 1, tail = r.sec ? ' <small>s</small>' : bare ? ` <small>${!last && r.list[0].reps === 1 ? 'rep' : 'reps'}</small>` : '';
      return `<span class="hs-run">${nums.map((n, i) => `<span>${i ? '' : head}${n}${i < last ? ',' : tail}</span>`).join(' ')}</span>`;
    }).join('');
  };
  // "2, 1, 0 reps left"; ? = a set he did not rate
  H.left = (list) => (list.some((t) => t.rir != null) ? `${list.map((t) => (t.rir == null ? '?' : t.rir >= 5 ? '5+' : t.rir)).join(', ')} ${list.length === 1 && list[0].rir === 1 ? 'rep' : 'reps'} left` : '');
  Object.assign(H, { dur, plural, work, hard, isHold, setCount });

  // ---------- calendar ----------
  // workouts that were not there the last time this screen was drawn: their day and their row come in with a small movement
  const known = new Set(), isNew = (s) => !known.has(s.id), learn = () => Store.sessions.forEach((s) => { if (s.status === 'done') known.add(s.id); }); Store.on('ready', learn);
  const HEAT = [[25, 4], [14, 3], [7, 2], [1, 1]]; // sets in a day -> how strong the colour is
  const heat = (n) => (HEAT.find(([min]) => n >= min) || [0, 0])[1];
  const firstDay = (page) => Engine.addDays(Engine.weekStart(new Date()), -7 * (WEEKS - 1) - 7 * WEEKS * page);
  const byDay = () => { const m = new Map(); for (const s of Store.doneSessions()) { if (!m.has(s.date)) m.set(s.date, []); m.get(s.date).push(s); } return m; };
  const pagesNeeded = () => { const all = Store.doneSessions(); if (!all.length) return 1; const old = all[all.length - 1].date; return Math.max(1, Math.ceil(Engine.daysBetween(old, Engine.addDays(firstDay(0), 7 * WEEKS)) / (7 * WEEKS))); };
  const cells = (page, days) => {
    const from = firstDay(page), today = Engine.today(), open = Store.activeSession(); // the workout in progress shows as a blue day
    return Array.from({ length: 7 * WEEKS }, (_, i) => {
      const d = Engine.addDays(from, i), on = days.get(d) || [], n = sum(on.map(setCount)), num = Engine.parse(d).getDate(); if (d > today) return `<span class="hs-day off">${num}</span>`;
      const cls = `hs-day ${n ? `l${heat(n)}` : on.some(moved) ? 'move' : on.some(warmed) ? 'l1' : open && open.date === d ? 'open' : ''} ${n && on.some((s) => !setCount(s) && moved(s)) ? 'both' : ''} ${d === today ? 'now' : ''} ${on.some(isNew) ? 'new' : ''}`;
      return `<button class="${cls}" data-action="hs-day" data-d="${d}" aria-label="${h(`${date(d, DAY)}, ${on.map(Engine.sessionName).join(', ') || (open && open.date === d ? 'workout in progress' : 'nothing logged')}${n ? `, ${plural(n, 'set')}` : ''}`)}">${num}</button>`;
    }).join('');
  };
  const range = (page) => { const from = firstDay(page), to = Engine.addDays(from, 7 * WEEKS - 1); return `${date(from, { month: 'short', day: 'numeric' })} to ${date(to, Engine.daysBetween(to, Engine.today()) < 300 ? { month: 'short', day: 'numeric' } : YEAR)}`; }; // in January the weeks of December need no year
  const calendar = () => {
    const n = pagesNeeded(), days = byDay(); H.back = Math.min(H.back, n - 1); const st = Engine.streaks(Store.sessions.filter((s) => setCount(s) > 0), (App.profile() || {}).program);
    const monday = firstDay(0), head = Array.from({ length: 7 }, (_, i) => `<span class="mini">${date(Engine.addDays(monday, i), { weekday: 'narrow' })}</span>`).join('');
    // a page of four weeks fills itself when it comes near, so years of training cost nothing up front
    const pages = Array.from({ length: n }, (_, k) => { const page = n - 1 - k; return `<div class="hs-page4" data-page="${page}">${Math.abs(page - H.back) < 2 ? cells(page, days) : ''}</div>`; }).join('');
    return `<header class="stage hs-top"><div class="hd"><h1>History</h1>${n > 1 ? `<button class="ib bare" data-action="hs-weeks" data-n="1" aria-label="Earlier weeks" ${H.back >= n - 1 ? 'disabled' : ''}>${UI.icon('back')}</button><button class="cap hs-range" id="hs-range" data-action="hs-now" aria-live="polite">${range(H.back)}</button><button class="ib bare hs-flip" data-action="hs-weeks" data-n="-1" aria-label="Later weeks" ${H.back ? '' : 'disabled'}>${UI.icon('back')}</button>` : ''}</div>
      <div class="hs-week">${head}</div><div class="hs-cal" id="hs-cal">${pages}</div>
      <div class="hs-key cap">${st.weekStreak > 1 ? `<span class="hs-streak">${UI.icon('flame')}${st.weekStreak} weeks in a row</span>` : '<span></span>'}<span class="hs-legend"><i class="l1"></i><i class="l2"></i><i class="l3"></i><span class="w">more </span>sets<i class="move"></i>sport</span></div></header>`;
  };
  const paging = () => {
    const el = UI.el('hs-cal'); if (!el) return; const n = el.children.length, left = (page) => (n - 1 - page) * el.clientWidth; let heading = null; // page the arrows are scrolling to
    const show = (page) => {
      H.back = page; const days = byDay(); UI.qa('.hs-page4', el).forEach((p) => { if (!p.firstChild && Math.abs(+p.dataset.page - page) < 2) p.innerHTML = cells(+p.dataset.page, days); });
      const r = UI.el('hs-range'); if (r) r.textContent = range(page); UI.qa('[data-action="hs-weeks"]').forEach((b) => { b.disabled = +b.dataset.n > 0 ? page >= n - 1 : page <= 0; });
    };
    el.scrollLeft = left(H.back); H.turn = (by) => { const page = Math.max(0, Math.min(n - 1, H.back + by)); if (page === H.back) return; heading = page; show(page); el.scrollTo({ left: left(page), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
    el.addEventListener('scroll', () => { const page = n - 1 - Math.round(el.scrollLeft / Math.max(1, el.clientWidth)); if (heading != null) { if (Math.abs(el.scrollLeft - left(heading)) < 2) heading = null; return; } if (page !== H.back && page >= 0 && page < n) show(page); }, { passive: true });
    el.addEventListener('pointerdown', () => { heading = null; }, { passive: true }); // a finger takes over
  };
  App.actions['hs-weeks'] = (b) => { UI.haptic(); H.turn(+b.dataset.n); };
  App.actions['hs-now'] = () => { if (H.back) { UI.haptic(); H.turn(-H.back); } }; // the dates bring him back to this week
  App.actions['hs-day'] = (b) => {
    const d = b.dataset.d, on = Store.doneSessions().filter((s) => s.date === d), open = Store.activeSession(); if (on.length === 1) { App.sessionPage(on[0].id); return; }
    if (on.length) UI.sheet(`<h2>${h(long(d))}</h2><div class="hs-pick">${on.map((s) => row(s, true)).join('')}</div>`); else if (open && open.date === d) App.actions['resume-workout'](); else if (d === Engine.today()) App.actions['today-add'](); else addTo(d);
  };
  // An empty day in the past: he logs most sports afterwards, so the ones he plays are one tap away
  const addTo = (d) => {
    const played = new Map(); for (const s of Store.doneSessions()) if (isSport(s) && s.activity && s.activity.minutes && window.Activities && Activities.find(s.activity.id) && !played.has(s.dayName)) played.set(s.dayName, s); const ago = Engine.daysBetween(d, Engine.today());
    const line = (attrs, ic, title, sub) => `<button class="li plain" ${attrs}><span class="tile s44">${ic}</span><span class="sp"><b>${h(title)}</b><span class="cap">${h(sub)}</span></span></button>`;
    UI.sheet(`<h2>${h(long(d))}</h2><p class="cap hs-none-yet">Nothing logged on this day.</p><div class="list">${line(`data-action="hs-past" data-d="${d}"`, UI.icon('plus'), 'Add a workout', 'From memory, rough is fine')}${App.actions['act-again'] ? [...played.values()].slice(0, 3).map((s) => line(`data-action="act-again" data-id="${h(s.id)}" data-d="${ago}"`, sportIcon(s), `Add ${s.dayName}`, `${dur(s.activity.minutes)}, like last time`)).join('') : ''}</div>`);
  };
  App.actions['hs-past'] = (b) => { App.actions['log-past'](); const f = UI.q('#lp-when [data-when="date"]'); if (f) f.value = b.dataset.d; };

  // ---------- list ----------
  const LEGS = ['quads', 'hamstrings', 'glutes', 'calves'];
  // the figure turns around only when the muscle with the most sets is one you see from behind, and shows its lower half when at least half of the sets were for the legs
  const legDay = (s) => sum((s.exercises || []).map((x) => { const ex = Engine.ex(x.exId); return ex && Engine.groupsOf(ex).some((g) => LEGS.includes(g)) ? work(x).length : 0; })) * 2 >= setCount(s);
  const seenFrom = (s) => { const g = Object.entries(Engine.sessionGroups(s)).sort((a, b) => b[1] - a[1])[0]; return g && ['back', 'hamstrings', 'glutes', 'triceps'].includes(g[0]) ? 'back' : 'front'; };
  const sportIcon = (s) => Activities.icon((s.activity || {}).id);
  const icon = (s) => `<span class="tile s44">${isSport(s) ? sportIcon(s) : UI.icon(moved(s) ? 'heart' : warmed(s) ? 'repeat' : 'blank')}</span>`;
  const row = (s, inSheet) => {
    const n = setCount(s), m = minutes(s), rec = records(s).length, open = `data-action="open-session" data-id="${h(s.id)}"`; const head = `<span class="hs-h"><b class="clip">${h(Engine.sessionName(s))}</b>${inSheet ? '' : `<span class="cap">${date(s.date, { weekday: 'short' })} ${Engine.parse(s.date).getDate()}</span>`}</span>`;
    if (!n) { const k = kcal(s); return `<button class="hs-row light ${isNew(s) ? 'new' : ''}" ${open}>${icon(s)}<span class="sp">${head}<span class="cap clip">${(moved(s) && [m ? dur(m) : '', k ? `${k} kcal` : ''].filter(Boolean).join(' · ')) || (warmed(s) ? 'Warm-up only' : 'Nothing logged')}</span></span></button>`; }
    const did = [...new Set((s.exercises || []).filter((x) => !isHold(x) && (work(x).length || (x.cardio && x.cardio.done))).map((x) => H.short((Engine.ex(x.exId) || x).name)))].join(', '); // two kinds of the same lift can have one short name
    return `<button class="hs-row ${isNew(s) ? 'new' : ''}" ${open}><span class="hs-fig ${legDay(s) ? 'low' : ''}">${Fig.body(Fig.levels([s]), { h: 118, view: seenFrom(s) })}</span><span class="sp">${head}<span class="cap clip">${h(did)}</span><span class="cap clip hs-n">${plural(n, 'set')}${m ? ` · ${dur(m)}` : ''}${rec ? ` · <span class="t-gold">${plural(rec, 'record')}</span>` : ''}${s.deload ? ' · easy week' : ''}</span></span></button>`;
  };
  const monthOf = (s) => s.date.slice(0, 7);
  // rows from..to as [month key, heading, html]; a month that goes on from the rows before gets no new heading
  const chunk = (list, from, to) => {
    const out = []; const year = Engine.today().slice(0, 4);
    for (let i = from; i < to; i++) { const s = list[i], key = monthOf(s); let cur = out[out.length - 1]; if (!cur || cur[0] !== key) { cur = [key, date(s.date, key.startsWith(year) ? { month: 'long' } : { month: 'long', year: 'numeric' }), '']; out.push(cur); } cur[2] += row(s); }
    return out;
  };
  const tally = (list) => { const m = new Map(); for (const s of list) if (setCount(s)) m.set(monthOf(s), (m.get(monthOf(s)) || 0) + 1); return m; };
  const section = ([key, title, rows], count) => { const n = count.get(key); return `<section class="hs-month" data-m="${key}"><h2 class="lab">${h(title)}<span>${n ? plural(n, 'workout') : ''}</span></h2>${rows}</section>`; };
  const ending = (list) => { const gym = list.filter(setCount).length, rest = list.filter((s) => !setCount(s) && moved(s)).length; return !gym && !rest ? '' : `<p class="cap center hs-end">${[gym ? plural(gym, 'workout') : '', rest ? plural(rest, gym ? 'other activity' : 'activity', gym ? 'other activities' : 'activities') : ''].filter(Boolean).join(' and ')} since ${h(date(list[list.length - 1].date, { month: 'long', day: 'numeric', year: 'numeric' }))}</p>`; };
  // the way out of an empty screen: go on with the open workout, or start the one that fits best today
  H.begin = () => { const { day } = App.screens.today.due ? App.screens.today.due() : {}; return Store.activeSession() ? `<button class="btn" data-action="resume-workout">${UI.icon('play')} Resume</button>` : `<button class="btn" data-action="${day ? 'today-start' : 'go-today'}">${day ? `Start ${h(day.name)}` : 'Start your first workout'}</button>`; };
  const empty = () => {
    const open = Store.activeSession();
    return `<header class="stage hs-none"><div class="hd"><h1>History</h1></div><div class="hs-figs">${Fig.pair({}, { h: Math.max(190, Math.min(360, window.innerHeight - 500)) })}</div><div class="shade"></div><div class="hs-copy"><h1>${open ? 'Almost there' : 'Day one'}</h1><p>${open ? 'Finish the workout you started and it shows up here.' : 'Every workout you finish lands here, with the muscles it worked and what you lifted.'}</p></div>
      <div class="hs-cta">${H.begin()}${open ? '' : '<button class="btn q" data-action="log-past">Add one from the past</button>'}</div></header>`;
  };
  // The list stays the same piece of page while nothing in it changed, so a redraw costs nothing however far he has scrolled. The names and muscles of his own exercises are in it too.
  let kept = null, sig = ''; const signature = (list) => Engine.today() + JSON.stringify((App.profile().custom || []).map((e) => [e.name, e.primary, e.secondary])) + list.map((s) => { const t = s.totals || {}; return [s.id, s.savedAt, s.date, s.startedAt, s.dayName, t.sets, t.durationMin, (t.prs || []).length].join('~'); }).join('|');
  H.render = () => {
    const list = Store.doneSessions(); if (!list.length) { kept = null; return empty(); } sig = signature(list); if (kept && kept.sig === sig) return `${calendar()}<div id="hs-body"></div>`;
    kept = null; H.shown = Math.min(list.length, Math.max(H.shown, CHUNK)); const count = tally(list);
    return `${calendar()}<div id="hs-body"><div id="hs-list">${chunk(list, 0, H.shown).map((m) => section(m, count)).join('')}</div>${H.shown < list.length ? '<div id="hs-more" class="hs-more"></div>' : ending(list)}</div>`;
  };
  let near = null;
  const grow = () => {
    const list = Store.doneSessions(), box = UI.el('hs-list'), end = UI.el('hs-more'); if (!box || !end) return; const to = Math.min(list.length, H.shown + CHUNK), count = tally(list);
    for (const m of chunk(list, H.shown, to)) { const last = box.lastElementChild; if (last && last.dataset.m === m[0]) last.insertAdjacentHTML('beforeend', m[2]); else box.insertAdjacentHTML('beforeend', section(m, count)); }
    H.shown = to; watch(box); if (to >= list.length) { near.disconnect(); end.outerHTML = ending(list); } else { near.unobserve(end); near.observe(end); } // observe again: it may still be on screen
  };
  // iPhones limit how much memory all canvases of a page may use together: figures far off screen give theirs back and are painted again when they come near
  const far = new IntersectionObserver((es) => es.forEach(({ target, isIntersecting }) => { const c = target.firstElementChild; if (!c) return; if (isIntersecting) { if (!c.dataset.drawn) Fig.paint(target); } else if (c.dataset.drawn) { c.width = c.height = 0; delete c.dataset.drawn; } }), { rootMargin: '1400px 0px' });
  const watch = (box) => UI.qa('.hs-fig:not([data-w])', box).forEach((el) => { el.dataset.w = '1'; far.observe(el); });
  H.mount = (root) => {
    UI.qa('.new', root).forEach((el) => el.addEventListener('animationend', () => el.classList.remove('new'), { once: true })); // the list is put back as it is on the next redraw: it must not play again
    const box = UI.el('hs-body'); if (box) { if (kept) box.replaceWith(kept.node); else { far.disconnect(); kept = { sig, node: box }; watch(box); } } // first of all: anything that measures the page would lose the scroll position while the list is missing
    learn(); paging(); if (near) near.disconnect(); const end = UI.el('hs-more'); if (!end) return; near = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) grow(); }, { rootMargin: '900px 0px' }); near.observe(end);
  };
  H.leave = () => { H.shown = 0; H.back = 0; kept = null; far.disconnect(); if (near) near.disconnect(); };

  // ---------- one workout ----------
  const back = `<button class="ib back" data-action="page-close" aria-label="Back">${UI.icon('back')}</button>`;
  const SAID = { sleep: { ok: 'one rough night', poor: 'short on sleep', none: 'almost no sleep' }, soreness: { mild: 'a bit sore', sore: 'sore', very: 'very sore' }, energy: { low: 'low energy', high: 'lots of energy' } };
  // what was special about the day, as one plain sentence each
  const remarks = (s) => {
    const out = [], r = s.readiness; if (s.deload) out.push('Easy week: half the sets, lighter weights'); if (s.setup && s.setup.minutes) out.push(`Cut to ${s.setup.minutes} minutes`);
    if (r) { // "Run down" on Today is stored as poor sleep and low energy, older workouts have answers of their own; an easy week does not get lighter by it
      const said = ['sleep', 'soreness', 'energy'].map((k) => SAID[k][r[k]]).filter(Boolean), less = s.deload ? 0 : Math.round((1 - Engine.readinessAdjust(r).loadFactor) * 100); const felt = r.sleep === 'poor' && r.energy === 'low' && r.soreness === 'none' ? 'You felt run down' : said.length ? `You said: ${said.join(', ')}` : ''; if (felt) out.push(`${felt}${less ? `. Weights were ${less}% lighter` : ''}`);
    }
    if (s.backdated && !isSport(s)) out.push(s.approx ? 'Added later, from memory' : 'Added later'); return out.map((t) => `${t}.`).join(' ');
  };
  const time = (s) => (s.startedAt ? new Date(s.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');
  const long = (ymd) => date(ymd, Object.assign({ weekday: 'long', month: 'long', day: 'numeric' }, ymd.slice(0, 4) === Engine.today().slice(0, 4) ? {} : { year: 'numeric' }));
  const stage = (s, levels, ex) => `<header class="stage hs-stage"><div class="hd">${back}<span class="sp"></span>${s.status === 'active' ? '' : `<button class="ib" data-action="hs-menu" data-id="${h(s.id)}" aria-label="Edit, rename or delete">${UI.icon('more')}</button>`}</div>${ex ? Fig.slot(ex, 'pg-live') : `<div class="hs-figs">${Fig.pair(levels, { h: window.innerHeight < 700 ? 190 : 230 })}</div>`}<div class="shade"></div><div class="hs-copy"><h1>${h(Engine.sessionName(s))}</h1><p>${h([long(s.date), time(s)].filter(Boolean).join(', '))}</p></div></header>`;
  const stat = (v, unit, label, cls) => `<div><b class="${cls || ''}">${v}${unit ? ` <small>${unit}</small>` : ''}</b><span>${label}</span></div>`;
  const clock = (m) => (m < 60 ? stat(m, 'min', 'time') : stat(m % 60 ? `${Math.floor(m / 60)} <small>h</small> ${m % 60}` : m / 60, m % 60 ? 'min' : 'h', 'time'));
  // tap to edit; the workout in progress keeps its own copy, which would overwrite a note changed here
  const note = (s) => (s.notes && s.notes.trim() ? `<button class="banner hs-note" ${s.status === 'active' ? 'disabled' : `data-action="hs-note" data-id="${h(s.id)}"`}>${UI.icon('note')}<p>${h(s.notes.trim())}</p></button>` : '');
  // the days before this workout with one exercise, without the hold that belongs to the warm-up
  const before = (s, id) => Engine.history(Store.sessions, id, s.id, s.date).filter((p) => p.date < s.date || p.at < (s.startedAt || '')).map((p) => { const own = find(p.sessionId).exercises.filter((y) => y.exId === id && !isHold(y)).flatMap(work); return Object.assign({}, p, { sets: p.sets.filter((t) => own.includes(t)) }); }).filter((p) => p.sets.length);
  const exercise = (s, x, alone) => {
    const ex = Engine.ex(x.exId), name = (ex || x).name || 'Exercise'; const open = ex ? `data-action="open-ex" data-ex="${h(ex.id)}"` : 'disabled'; const words = x.note && !isHold(x) ? `<span class="hs-said">${h(x.note)}</span>` : '';
    if (x.cardio && !x.cardio.done) return ''; if (x.cardio) { const c = x.cardio; const more = [c.speedKmh ? `${c.speedKmh} km/h` : '', c.incline ? `${c.incline}% incline` : '', c.distanceKm ? `${c.distanceKm} km` : '', c.avgHr ? `${c.avgHr} bpm` : '', alone ? '' : c.kcal ? `${c.kcal} kcal` : ''].filter(Boolean).join(' · ') || (alone ? { vigorous: 'Hard pace', light: 'Easy pace' }[c.intensity] || 'Moderate pace' : ''); return `<button class="hs-ex" ${open}>${Fig.thumb(ex, 's56')}<span class="sp"><b>${h(name)}</b>${alone ? '' : `<span class="hs-sets num"><span class="hs-run">${h(c.minutes || '?')} <small>min</small></span></span>`}${more ? `<span class="cap">${h(more)}</span>` : ''}${words}</span></button>`; }
    const sets = work(x); if (!sets.length && !words) return ''; const e = ex || { id: x.exId, equipment: 'machine', equipmentNote: 'other' }, left = H.left(sets);
    // an exercise can be in a workout twice: the record belongs to one entry (its numbers may have been changed since), and the first entry is compared with last time for both
    const same = s.exercises.filter((y) => y === x || (y.exId === x.exId && !isHold(y))), like = same[0] === x ? same.flatMap(work).filter((t) => inSec(e, t) === !!e.timed) : []; // only sets in the unit it counts now
    const won = records(s).find((r) => r.exId === x.exId), isIt = (t) => Math.abs((t.w || 0) - (won.w || 0)) < 0.01 && (won.reps == null || t.reps === won.reps), mine = won && (same.find((y) => work(y).some(isIt)) || same[0]) === x;
    const past = like.length ? before(s, x.exId) : [], last = past.filter((p) => !p.deload).pop(), c = last ? H.change(e, last.sets, like) : null; // an easy week says nothing about strength
    const than = !like.length ? '' : !past.length ? 'First time' : !c || !c.dir || (c.dir < 0 && s.deload) ? '' : `<span class="${c.dir > 0 ? 't-good' : ''}">${h(c.text)}</span> since last time`;
    return `<button class="hs-ex" ${open}>${Fig.thumb(ex, 's56')}<span class="sp"><b><span>${h(name)}</span>${mine ? `<span class="pill gold">${UI.icon('trophy')}Record</span>` : ''}</b>${sets.length ? `<span class="hs-sets num">${H.sets(e, sets, mine ? sets.find(isIt) : null)}</span>` : ''}<span class="cap">${[left, than].filter(Boolean).join(' · ')}</span>${words}</span></button>`;
  };
  const warmup = (s) => { const r = s.routine; if (!r || r.skipped || !(r.done || r.roundsDone)) return ''; const hold = r.holdSec ? ` · ${h(r.after && r.after.name ? r.after.name.replace(/ \(.*\)$/, '') : 'Hold')} ${UI.clock(r.holdSec)}` : ''; return `<div class="hs-ex quiet"><span class="tile s56">${UI.icon('repeat')}</span><span class="sp"><b>${h(r.name || 'Warm-up')}</b><span class="cap">Warm-up · ${plural(r.roundsDone || r.rounds || 0, 'round')}${hold}</span></span></div>`; };

  const workoutPage = (s) => {
    const n = setCount(s), m = minutes(s), rec = records(s).length, list = (s.exercises || []).filter((x) => !(isHold(x) && s.routine)), lifts = new Set(list.filter((x) => work(x).length).map((x) => x.exId)).size, k = n ? null : kcal(s), about = remarks(s), rows = list.map((x) => exercise(s, x, list.length === 1)).join('') + warmup(s), solo = list.length === 1 && list[0].cardio ? Engine.ex(list[0].exId) : null;
    const facts = [n ? stat(n, '', n === 1 ? 'set' : 'sets') : '', m ? clock(m) : '', k ? stat(k, '', 'kcal') : '', rec ? stat(rec, '', rec === 1 ? 'record' : 'records', 't-gold') : lifts ? stat(lifts, '', lifts === 1 ? 'exercise' : 'exercises') : ''].join('');
    const main = s.status === 'active' ? `<button class="btn" data-action="resume-workout">${UI.icon('play')} Resume</button>` : rows ? `<button class="btn" data-action="hs-again" data-id="${h(s.id)}">${UI.icon('repeat')} Do it again</button>` : `<button class="btn" data-action="hs-reopen" data-id="${h(s.id)}">Add what you did</button>`;
    return `${stage(s, Fig.levels([s]), solo)}${facts && rows ? `<div class="stats hs-facts">${facts}</div>` : ''}${about ? `<p class="cap hs-about">${h(about)}</p>` : ''}${note(s)}${rows ? `<div>${rows}</div>` : s.status === 'active' ? '<div class="empty"><h2>Nothing logged yet</h2></div>' : `<div class="empty hs-empty"><h2>Nothing was logged</h2><p>Open it again and add your sets, or remove it.</p><button class="link" data-action="hs-delete" data-id="${h(s.id)}">Delete it</button></div>`}<div class="foot-bar">${main}</div>`;
  };
  const sportPage = (s) => {
    const a = s.activity || {}, act = window.Activities && Activities.find(a.id), load = Object.entries((act && act.load) || {}), kind = act && act.id !== 'other' && act.variants.length > 1 ? Activities.variant(act, a.variantId) : null;
    const m = minutes(s), k = kcal(s), effort = a.rpe && Activities.effortWord ? Activities.effortWord(a.rpe) : '', pace = a.intensity || (((s.exercises || [])[0] || {}).cardio || {}).intensity, hard = pace === 'vigorous';
    const main = load.filter(([, v]) => v >= 0.5).sort((x, y) => y[1] - x[1]).map(([g]) => g), legs = main.filter((g) => LEGS.includes(g)).length > 2, worked = (legs ? ['legs'] : []).concat(main.filter((g) => !legs || !LEGS.includes(g)));
    const facts = [m ? clock(m) : '', effort ? stat(effort, '', 'effort') : '', k ? stat(k, '', 'kcal') : ''].join(''), about = remarks(s), line = (t, v) => `<div class="hs-line"><span class="cap">${t}</span><b>${v}</b></div>`;
    return `${stage(s, Object.fromEntries(load.map(([g, v]) => [g, Math.max(1, Math.round(v * 3.6))])))}${facts ? `<div class="stats hs-facts">${facts}</div>` : ''}${about ? `<p class="cap hs-about">${h(about)}</p>` : ''}${note(s)}
      <div class="hs-lines">${kind ? line('Type', h(kind.label.replace(/ \(.*\)$/, ''))) : ''}${worked.length ? line('Mostly works', h(UI.muscles(worked))) : ''}${!m ? '' : pace === 'light' ? line('Cardio', 'Too light to count') : line('Counts as', `${hard ? m * 2 : m} min of cardio${hard ? '<span class="cap">Double, like running</span>' : ''}`)}</div>
      <div class="foot-bar"><button class="btn q" data-action="hs-sport" data-act="${h(a.id || '')}">Log another one</button></div>`;
  };
  App.sessionPage = (id) => {
    if (!find(id)) return;
    UI.page(() => { const s = find(id); return s ? (isSport(s) ? sportPage(s) : workoutPage(s)) : `<header class="stage"><div class="hd">${back}<h1>Not here</h1></div><div style="height:16px"></div></header><div class="empty"><h2>This workout was deleted</h2></div>`; }, { foot: true });
  };
  App.actions['open-session'] = (b) => { UI.closeSheet(); App.sessionPage(b.dataset.id); };
  App.actions['hs-sport'] = (b) => { UI.closePage(); App.actions['activity-start'](b); }; // the new entry should not end up behind the old one
  App.actions['hs-again'] = (b) => { UI.timer.unlock(); UI.haptic(); App.repeatSession(b.dataset.id); };

  // ---------- changing one ----------
  // a form whose button and error message stay above the keyboard while its fields scroll
  H.form = (id, title, fields, buttons, onClose) => {
    UI.sheet(`<div class="sheet-scroll"><h2>${title}</h2>${fields}</div><div class="foot"><div class="hs-err t-bad" id="${id}-err" role="alert"></div>${buttons}</div>`, onClose, { cls: 'hs-pin' });
    UI.q('#sheet .sheet-scroll').addEventListener('input', () => { UI.el(`${id}-err`).textContent = ''; }); // he is fixing it
  };
  const item = (act, id, ic, title, sub, cls) => `<button class="li plain ${cls || ''}" data-action="${act}" data-id="${h(id)}"><span class="tile s44">${UI.icon(ic) || ic}</span><span class="sp"><b>${title}</b><span class="cap clip">${h(sub)}</span></span></button>`;
  App.actions['hs-menu'] = (b) => {
    const s = find(b.dataset.id); if (!s) return; const m = minutes(s), name = Engine.sessionName(s); if (UI.sheetOpen()) UI.closeSheet(); // one can still lie under this page (muscle, exercise, workout) and would stay behind it
    UI.sheet(`<h2>${h(name)}</h2><div class="list">${isSport(s) ? '' : item('hs-reopen', s.id, 'rewind', 'Reopen workout', 'Fix a number or add a set')}${item('hs-when', s.id, 'calendar', 'Edit date and time', [date(s.date, DAY), time(s), m ? dur(m) : ''].filter(Boolean).join(', '))}${item('hs-note', s.id, 'note', s.notes ? 'Edit note' : 'Add a note', s.notes || 'How did it go?')}${item('hs-rename', s.id, UI.icon('pencil'), 'Rename', 'Call it what you like')}${item('hs-delete', s.id, 'trash', 'Delete', 'You can undo it right after', 'hs-bad')}</div>`);
  };
  App.actions['hs-reopen'] = (b) => App.reopenSession(b.dataset.id);
  App.actions['hs-delete'] = (b) => { UI.closeSheet(); UI.closePage(); App.deleteSession(b.dataset.id); };

  // no save button: whatever was typed is kept when the sheet goes away, by its button, a tap outside or a swipe, and when the phone is put away, because iOS may end the app then
  App.actions['hs-note'] = (b) => {
    const { id } = b.dataset, s = find(id); if (!s) return; const was = (s.notes || '').trim(); let text = s.notes || ''; if (UI.sheetOpen()) UI.closeSheet();
    const save = () => { const now = find(id), t = text.trim(); if (now && t !== (now.notes || '').trim()) Store.saveSession(Object.assign(copy(now), { notes: t })); return now ? t : was; }, away = () => { if (document.hidden) save(); }; document.addEventListener('visibilitychange', away, true); // before app.js, which may load a new version at this moment
    H.form('hs', 'Note', `<div class="field"><textarea class="input" id="hs-text" rows="3" maxlength="1000" placeholder="How did it go?" aria-label="Note">${h(text)}</textarea></div>`, '<button class="btn" data-action="sheet-close">Done</button>', () => { document.removeEventListener('visibilitychange', away, true); const t = save(); if (t !== was) UI.toast(t ? 'Note saved' : 'Note removed'); });
    const el = UI.el('hs-text'), grow = () => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; }; el.addEventListener('input', () => { text = el.value; grow(); }); grow(); el.focus({ preventScroll: true }); el.setSelectionRange(text.length, text.length);
  };

  App.actions['hs-rename'] = (b) => {
    const s = find(b.dataset.id); if (!s) return; const auto = Engine.sessionName(Object.assign({}, s, { dayName: Engine.GENERIC_NAMES[0] })), own = !Engine.GENERIC_NAMES.includes(s.dayName);
    H.form('hs', 'Rename', `<div class="field"><label for="hs-name">Name</label><input class="input" id="hs-name" maxlength="40" value="${own ? h(s.dayName) : ''}" placeholder="${h(isSport(s) ? 'Name' : auto)}" enterkeyhint="done" autocomplete="off" autocapitalize="sentences"><div class="help">${isSport(s) ? 'Up to 40 letters.' : `Leave it empty and it is named after the muscles: ${h(auto)}.`}</div></div>`, `<button class="btn" data-action="hs-rename-save" data-id="${h(s.id)}">Save</button>`);
    const el = UI.el('hs-name'); el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); App.actions['hs-rename-save'](b); } }); el.focus({ preventScroll: true }); el.select();
  };
  App.actions['hs-rename-save'] = (b) => {
    const s = find(b.dataset.id), el = UI.el('hs-name'); if (!s || !el) return; const v = el.value.trim().replace(/\s+/g, ' ').slice(0, 40); if (!v && isSport(s)) { UI.el('hs-err').textContent = 'Type a name first.'; UI.haptic(true); el.focus({ preventScroll: true }); return; }
    const next = copy(s); next.dayName = v || Engine.GENERIC_NAMES[0]; UI.closeSheet(); if (next.dayName !== s.dayName) { Store.saveSession(next); UI.toast('Renamed'); }
  };

  const two = (n) => String(n).padStart(2, '0');
  // A sport, or a workout that was one cardio exercise and nothing else, is its minutes: they are shown and changed together with it. With several cardio exercises each has its own, so there is nothing to ask here.
  const moves = (s) => (setCount(s) ? [] : (s.exercises || []).filter((x) => x.cardio && x.cardio.done)), isOne = (s) => isSport(s) || moves(s).length === 1;
  App.actions['hs-when'] = (b) => {
    const s = find(b.dataset.id); if (!s) return; const st = new Date(s.startedAt || Engine.parse(s.date)), one = isOne(s), m = one ? minutes(s) : totals(s).durationMin;
    H.form('hw', 'Date and time', `<div class="g2 hs-dt"><div class="field"><label for="hw-date">Date</label><input class="input" type="date" id="hw-date" value="${h(s.date)}" max="${Engine.today()}"></div><div class="field"><label for="hw-time">Start</label><input class="input" type="time" id="hw-time" value="${two(st.getHours())}:${two(st.getMinutes())}"></div></div>
      ${moves(s).length > 1 ? '' : `<div class="field"><label for="hw-min">Minutes</label><input class="input" id="hw-min" inputmode="numeric" autocomplete="off" value="${m > 0 ? h(m) : ''}" placeholder="${one ? 'How long was it?' : 'Leave empty if you do not know'}"></div>`}`, `<button class="btn" data-action="hs-when-save" data-id="${h(s.id)}">Save</button>`);
  };
  App.actions['hs-when-save'] = (b) => {
    const s = find(b.dataset.id); if (!s) return; const no = (t, id) => { UI.el('hw-err').textContent = t; UI.haptic(true); if (id) UI.el(id).focus({ preventScroll: true }); };
    const day = UI.el('hw-date').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return no('Pick a date.'); if (day > Engine.today()) return no('That day is still to come. Pick today or earlier.');
    const [hh, mm] = (UI.el('hw-time').value || '12:00').split(':').map(Number), start = Engine.parse(day); start.setHours(hh || 0, mm || 0, 0, 0); if (start.getTime() > Date.now() + 6e4) return no('That time is still to come.');
    const el = UI.el('hw-min'), one = isOne(s), raw = el ? el.value.trim() : '', typed = UI.num(raw), min = el ? (typed == null ? null : Math.round(typed)) : totals(s).durationMin || null; if (raw && !(min > 0)) return no('Minutes should be a number, like 45.', 'hw-min'); if (el && min > 1440) return no('That is more than a whole day.', 'hw-min'); if (!min && one) return no('How many minutes was it?', 'hw-min');
    const next = copy(s); Object.assign(next, { date: day, startedAt: start.toISOString(), endedAt: min ? new Date(start.getTime() + min * 6e4).toISOString() : null }); next.totals = Object.assign({}, totals(s), { durationMin: min });
    if (one) { // calories and cardio minutes follow
      const old = minutes(s) || min, scale = (k) => (k == null ? null : Math.round((k * min) / old)); if (next.activity) { next.activity.minutes = min; next.activity.kcal = scale(next.activity.kcal); }
      (next.exercises || []).forEach((x) => { if (x.cardio) { x.cardio.minutes = min; x.cardio.kcal = scale(x.cardio.kcal); } }); next.totals.cardioMin = min;
    }
    Store.saveSession(next); UI.closeSheet(); UI.toast('Saved');
  };
})();
