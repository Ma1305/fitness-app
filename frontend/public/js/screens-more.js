/* More: the menu behind the three dots on Today, the program, settings, why the numbers are what they are, and backups. */
(function () {
  const h = UI.h, D = Engine.DEFAULTS;
  const M = (App.screens.more = { q: '', open: new Set(), day: null });
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const view = () => App.params.view || 'menu';

  // ---------- saving ----------
  // Taps change the screen at once and go out together a moment later (at once when the app is put away): every answer from the database draws the screen again and would cut the motion short.
  // In a patch null removes the field; maps are merged, lists replaced.
  const isMap = (v) => !!v && Object.getPrototypeOf(v) === Object.prototype;
  const merge = (a, b, keepNull) => { const o = Object.assign({}, a); for (const k in b) { if (b[k] === null && !keepNull) delete o[k]; else o[k] = isMap(b[k]) ? merge(isMap(o[k]) ? o[k] : {}, b[k], keepNull) : b[k]; } return o; };
  const wire = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v === null ? firebase.firestore.FieldValue.delete() : isMap(v) ? wire(v) : v]));
  let waiting = null, timer = 0;
  const me = () => (waiting ? merge(App.profile(), waiting) : App.profile());
  const set = () => me().settings || {};
  const send = () => { clearTimeout(timer); if (!waiting) return; const out = waiting; waiting = null; Store.profile = merge(Store.profile, out); Store.saveProfile(wire(out)); };
  const put = (patch) => { waiting = merge(waiting || {}, patch, true); Store.profile = merge(Store.profile, patch); clearTimeout(timer); timer = setTimeout(send, 350); };
  App.sendEdits = send;
  const away = () => { const a = document.activeElement; if (a && /^(mo-step-|mo-bar|pg-name)/.test(a.id)) a.blur(); send(); }; // leaving a field saves what was typed in it
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); }); window.addEventListener('pagehide', away);

  // ---------- drawing ----------
  // Each screen lives in one node that is put back after a redraw and changed only where it differs, so pictures do not flash, switches slide and a field keeps its keyboard.
  const kin = (a, b) => a.nodeName === b.nodeName && (a.nodeType !== 1 || ((a.dataset.key || '') === (b.dataset.key || '') && (a.nodeName !== 'CANVAS' || ['data-bm', 'data-view', 'style'].every((k) => a.getAttribute(k) === b.getAttribute(k)))));
  const sync = (a, b) => {
    if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; } if (a.nodeName === 'CANVAS') return; // a painted body keeps its pixels
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name); for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    if (a.nodeName === 'INPUT') { if (a !== document.activeElement) a.value = a.defaultValue; return; } fit(a, b);
  };
  const fit = (a, b) => {
    [...b.childNodes].forEach((n, i) => {
      const key = n.dataset && n.dataset.key; let at = a.childNodes[i] || null; if (key && !(at && kin(at, n))) { const old = [...a.children].find((c) => c.dataset.key === key); if (old) { a.insertBefore(old, at); at = old; } }
      if (at && kin(at, n)) sync(at, n); else if (at && !key && !(at.dataset && at.dataset.key)) a.replaceChild(n, at); else a.insertBefore(n, at);
    });
    while (a.childNodes.length > b.total) a.lastChild.remove();
  };
  const draw = (el, html) => { const t = document.createElement('template'); t.innerHTML = html; count(t.content); fit(el, t.content); Fig.paint(el); };
  // nodes move out of the template while it is applied, so every parent remembers how many children it should end up with
  const count = (n) => { n.total = n.childNodes.length; n.childNodes.forEach((c) => { if (c.nodeType === 1) count(c); }); };
  // opening something moves only when he taps it: a CSS animation would run again every time the node is put back
  const appear = (el) => { if (el && !still.matches) el.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.2,.8,.2,1)' }); };

  const head = (title, rest, cls) => `<header class="stage mo-head ${cls || ''}"><div class="hd"><button class="ib back" data-action="more-back" aria-label="Back">${UI.icon('back')}</button><h1>${title}</h1></div>${rest || ''}</header>`;
  const VIEWS = { menu: () => M.menu(), program: () => M.program(), settings: () => M.settings(), evidence: () => M.evidence() };
  const own = () => (VIEWS[view()] ? view() : 'menu'), extra = () => App.moreViews.find((x) => x.id === view());
  let node = { view: '', el: null };
  M.render = () => { const x = extra(); return x ? `${head(h(x.title))}${x.render()}` : '<div id="mo"></div>'; };
  M.mount = (root) => {
    const x = extra(); if (x) { if (x.mount) x.mount(root); return; } if (node.view !== own()) { node = { view: own(), el: document.createElement('div') }; M.q = ''; M.open.clear(); }
    UI.el('mo').replaceWith(node.el); draw(node.el, VIEWS[own()]()); // put back first, then changed: the page never gets short in between, which would lose the scroll position
  };
  M.leave = () => { trail = []; node = { view: '', el: null }; };
  const redraw = () => { if (App.tab === 'more' && node.el && node.el.isConnected) draw(node.el, VIEWS[own()]()); };

  // ---------- going back ----------
  // A link on another tab or in another view opens a view directly, and back returns to where that link was. Everything else came through the menu.
  let trail = [], menuTop = 0;
  // Deeper comes in from the right, back from the left. The dark stage itself stands still, or a light page would flash up behind the white clock.
  const slide = (x) => { const s = UI.q('#root .screen'); if (!s || still.matches) return; s.classList.remove('anim'); UI.qa('.stage > :not(.hd, .shade), .stage > .hd > h1, .stage ~ *', s).forEach((el) => el.animate([{ opacity: 0, transform: `translateX(${x}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' })); };
  App.actions['more-view'] = (b) => { const v = b.dataset.v || 'menu'; const menu = App.tab === 'more' && view() === 'menu'; if (menu) menuTop = window.scrollY; trail = menu || v === 'menu' ? [] : trail.concat({ tab: App.tab, params: App.params, top: window.scrollY }); App.go('more', { view: v }); slide(28); UI.changed(); };
  App.actions['more-back'] = () => { if (view() === 'menu') { App.go('today'); slide(-28); return; } const to = trail.pop() || { tab: 'more', params: { view: 'menu' }, top: menuTop }; App.go(to.tab, to.params); window.scrollTo(0, to.top); slide(-28); UI.changed(); };
  App.swipeBack(() => App.tab === 'more' && !document.body.classList.contains('bare'), () => App.actions['more-back']());

  // ---------- words ----------
  const area = (g) => (g === 'core' ? 'abs' : g), cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const gets = (gs) => (gs.length > 1 || /s$/.test(area(gs[0])) ? 'get' : 'gets');
  const saved = (k) => `<i class="mo-saved" data-saved="${k}" aria-hidden="true">${UI.icon('check')}Saved</i>`;
  const flash = (k) => UI.qa(`[data-saved="${k}"]`).forEach((el) => { if (el.animate) el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], 1600); });
  // a sheet whose buttons stay at the bottom, above the keyboard too, while the rest scrolls
  const pinned = (html, foot, onClose, label) => { UI.sheet(`<div class="sheet-scroll">${html}</div><div class="foot stack">${foot}</div>`, onClose, { cls: 'pin', label }); UI.changed(); };
  const seg = (act, list, on, due) => `<div class="seg mo-glide" role="group" style="--n:${list.length};--i:${list.findIndex(([v]) => String(v) === String(on))}">${list.map(([v, t]) => `<button class="${String(v) === String(on) ? 'on' : ''}${due != null && String(v) === String(due) ? ' due' : ''}" data-action="${act}" data-v="${v}" aria-pressed="${String(v) === String(on)}">${t}</button>`).join('')}</div>`;
  const row = (attrs, icon, title, sub) => `<button class="li" ${attrs}><span class="tile">${UI.icon(icon)}</span><span class="sp"><b>${title}</b>${sub ? `<span class="cap clip">${sub}</span>` : ''}</span>${UI.icon('chev')}</button>`;

  // ---------- menu ----------
  M.menu = () => {
    const p = me(), plan = p.program, w = Store.body.find((b) => b.weightKg), since = Engine.addDays(Engine.today(), -6); const lv = Fig.levels(Store.sessions.filter((s) => s.status === 'done' && s.kind !== 'activity' && s.date >= since));
    const go = (v, icon, t, sub) => row(`data-action="more-view" data-v="${h(v)}"`, icon, t, sub);
    return `${head('<span class="sr">More</span>', `<button class="mo-me" data-action="edit-profile"><span class="mo-me-text"><b class="${(p.name || '').length > 9 ? 'long' : ''}">${h(p.name || 'You')}</b><span>${App.GOAL_LABEL[p.goal] || 'No goal yet'}</span><span class="cap">${plan ? `${plan.daysPerWeek} days a week, up to ${+p.sessionMinutes || 60} min` : 'No plan yet'}</span><span class="chip">Edit profile</span></span>${Fig.body(lv, { h: 278, view: Fig.side(lv) })}</button>`, 'mo-top')}
      <div class="list">${go('program', 'plan', 'Your plan', plan ? h(plan.days.map((d) => d.name).join(', ')) : 'Build your first plan')}${row('data-action="more-body"', 'body', 'Body weight', w ? `${App.fmtBody(w.weightKg)}, ${UI.ago(w.date)}` : 'Weigh in to see a trend')}${App.moreViews.map((x) => go(x.id, x.icon || { routines: 'repeat', setup: 'wrench' }[x.id] || 'note', h(x.title), h(x.desc || ''))).join('')}${go('evidence', 'book', 'Why these numbers', 'The studies behind the app')}${go('settings', 'gear', 'Settings', 'Theme, rest timer, weight steps, plates')}</div>
      <div class="lab">Your data</div><div class="list">${row('data-action="export-json"', 'download', 'Backup', 'Everything in one file (JSON)')}${row('data-action="export-csv"', 'download', 'Sets as spreadsheet', 'One line for every set (CSV)')}${row('data-action="more-out"', 'exit', 'Sign out', h(Store.user ? Store.user.email : ''))}</div>
      <p class="mo-foot">Mani Gym${M.version ? ` ${M.version}` : ''}, ${Store.online ? 'online' : 'offline, changes sync later'}<button class="link" data-action="more-credits">Credits</button></p>`;
  };
  App.actions['more-body'] = () => App.go('progress', { tab: 'body' });
  App.actions['more-out'] = () => { send(); App.actions['sign-out'](); };
  // shown in the app: a plain text file opened from a Home Screen app has no way back
  App.actions['more-credits'] = async () => {
    let t = ''; try { const r = await fetch('CREDITS.md'); if (r.ok) t = await r.text(); } catch (e) { /* offline */ }
    const line = (l) => { const s = h(l.replace(/^- |`/g, '')).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>'); return `<p>${s}</p>`; };
    UI.sheet(`<h2>Credits</h2><div class="mo-text">${t.split('\n').filter((l) => l.trim() && !/^#/.test(l)).map(line).join('') || '<p>You need a connection to read this.</p>'}</div>`);
  };
  Store.on('net', redraw); // online or offline
  try { caches.keys().then((ks) => { const k = ks.find((x) => /^shell-v/.test(x)); if (k) { M.version = k.slice(7); redraw(); } }, () => {}); } catch (e) { /* no offline copy here */ }

  // ---------- program: numbers ----------
  const goal = (exp) => D.weeklySetsTarget[exp || me().experience || 'beginner'] || D.weeklySetsTarget.beginner;
  // 1 under the goal, 3 inside it, 4 above it; also used by the questions of the first run
  App.planLevels = (plan, exp) => { const [lo, hi] = goal(exp), o = {}; Engine.programWeeklySets(plan).forEach((v) => { o[v.group] = v.sets <= 0 ? 0 : v.sets < lo ? 1 : v.sets <= hi ? 3 : 4; }); return o; };
  // A new plan has to fit the time he gave. The generator counts textbook rests, so for a slower lifter it gets less time to fill until the days fit his own pace.
  App.buildPlan = (p) => {
    const pace = Engine.pace(Store.sessions), want = +p.sessionMinutes || 60, over = (plan) => plan.days.some((d) => Engine.estimateMinutes(d.exercises, p.settings, p, pace) > want + 2); const book = Object.assign({}, p, { avoid: [] }); let plan = Engine.generateProgram(book); // by the book first; what he takes out is replaced below
    for (let m = want - 5; pace && m >= 30 && over(plan); m -= 5) plan = Engine.generateProgram(Object.assign({}, book, { sessionMinutes: m }));
    // it never goes under four exercises, so a short workout is cut down like a short day on Today, but not below three lifts of two sets
    // his usual exercises take the place of new ones with the same job, before the days are cut to his time
    plan.days = Engine.fitPlan(plan, p, Store.sessions, null, { fresh: true }).days; plan.news = [];
    if (pace && over(plan)) plan.days.forEach((d) => { d.exercises = Engine.adaptDay(d.exercises, p, { minutes: Math.max(want, Math.ceil(pace.start + 6 * pace.perSet)), pace }).exercises; d.exercises.forEach((x) => { x.startSets = Math.min(x.startSets, x.sets); }); });
    return plan;
  };
  const known = (d) => d.exercises.filter((x) => Engine.ex(x.exId));
  const lifts = (d) => known(d).filter((x) => Engine.ex(x.exId).equipment !== 'cardio');
  const minutes = (d) => Math.round(Engine.estimateMinutes(known(d), set(), me(), Engine.pace(Store.sessions)) / 5) * 5;
  // the four muscles with the most sets, always in the same order from top to bottom of the body
  const muscles = (d) => { const v = {}; lifts(d).forEach((x) => { const g = Engine.groupsOf(Engine.ex(x.exId))[0]; if (g) v[g] = (v[g] || 0) + x.sets; }); const top = Object.keys(v).sort((a, b) => v[b] - v[a]).slice(0, 4); return cap(Engine.MUSCLE_GROUPS.filter((g) => top.includes(g)).map(area).join(', ')) || 'No exercises yet'; };
  const dayLevels = (d) => Fig.levels([{ exercises: lifts(d).map((x) => ({ exId: x.exId, sets: Array.from({ length: x.sets }, () => ({ done: true })) })) }]);
  // a rate in words: 2.3 is "2 or 3 times"
  App.often = (r) => { const n = +r.toFixed(1), lo = Math.floor(n); return n === 1 ? 'once' : n === lo ? `${n} times` : lo ? `${lo} or ${lo + 1} times` : 'less than once'; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  // what the plan does well and where it is off, against the goal of the weekly sets
  const verdict = (plan) => { const [lo] = goal(), v = Engine.programWeeklySets(plan); const few = v.filter((x) => x.sets < lo).map((x) => x.group), lots = v.filter((x) => x.sets > D.weeklySetsCeiling).map((x) => x.group); return `${few.length ? `${cap(and(few.map(area)))} ${gets(few)} fewer than ${lo} sets.` : `Every muscle gets ${lo} sets or more.`}${lots.length ? ` ${cap(and(lots.map(area)))} ${gets(lots)} more than ${D.weeklySetsCeiling}, which is more than you need.` : ''}`; };
  const legend = (exp, open) => { const [lo, hi] = goal(exp); return `<div class="mo-key"><span><i style="background:var(--heat-1)"></i>under ${lo}</span><span><i style="background:var(--heat-3)"></i>${lo} to ${hi}</span><span><i style="background:var(--heat-4)"></i>over ${hi}</span><span>sets a week${open ? UI.icon('chev') : ''}</span></div>`; };
  App.planPicture = (plan, exp, height) => `${Fig.pair(App.planLevels(plan, exp), { h: height })}${legend(exp)}`;
  const SPLIT = { fullbody: 'Full body', upperlower: 'Upper and lower body', five: 'Upper, lower, push, pull, legs', ppl: 'Push, pull, legs, twice' };

  // ---------- program: the week ----------
  M.program = () => {
    const p = me(), plan = p.program; if (!plan) return `${head('Your plan')}<div class="empty"><h2>No plan yet</h2>Answer a few questions and the app builds one.<button class="btn" style="margin-top:18px" data-action="edit-profile">Build my plan</button></div>`;
    const off = Engine.planMismatch(p, Store.sessions), rate = Engine.weeklyRate(Store.sessions), rank = Engine.rankDays(plan, Store.sessions, p)[0], easy = App.deloadActive();
    const hint = off ? `You train ${App.often(off.rate)} a week, so ${off.better} days would fit you better.` : rate == null || plan.daysPerWeek - rate >= D.misfit.days ? 'Pick what you can really keep up.' : `You train ${App.often(rate)} a week${rate >= plan.daysPerWeek + 1 ? ', more than this plan is made for' : '. That fits'}.`;
    return `${head('Your plan', `<button class="mo-figs" data-action="pg-sets" aria-label="Planned sets for each muscle">${Fig.pair(App.planLevels(plan), { h: 206 })}${legend(null, true)}</button>
      <div class="mo-copy"><h2>${SPLIT[plan.split] || 'Your plan'}</h2><div class="label">Days a week</div>${seg('pg-days', [2, 3, 4, 5, 6].map((n) => [n, n]), plan.daysPerWeek, off ? off.better : null)}<p class="cap">${hint}</p></div>`, 'mo-plan')}
      <div class="sec"><h2>Your days</h2><span class="cap">${plan.daysPerWeek > plan.days.length ? 'in turns' : ''}</span></div>${plan.days.map((d, i) => dayCard(d, i, rank && rank.index === i)).join('')}
      <div class="card mo-set"><button class="switch" role="switch" aria-checked="${easy}" data-action="pg-easy"><span class="sp"><b>Easy week${saved('easy')}</b><span class="cap">${easy ? `On until ${UI.fmtDate(plan.deloadUntil, { weekday: 'long' })}. ` : ''}Half the sets, ${Math.round((1 - D.deloadLoadFactor) * 100)}% lighter, same exercises</span></span><i class="toggle"></i></button></div>
      <div class="list">${row('data-action="edit-profile"', 'body', 'Goal, time and equipment', `${App.GOAL_LABEL[p.goal] || ''}, up to ${+p.sessionMinutes || 60} min`)}${changedRow(p)}${row(`data-action="pg-days" data-v="${plan.daysPerWeek}" data-again="1"`, 'repeat', 'Build the plan again', 'Replaces your changes to the days')}</div>`;
  };
  // what the app changed by itself, with a way back
  const changedRow = (p) => { const n = App.planNews().length, k = App.avoided().length; return n || k ? row('data-action="plan-changed"', 'swap', 'What the app changed', [n ? plural(n, 'exercise') : '', k ? `${k} not suggested any more` : ''].filter(Boolean).join(', ')) : ''; };
  const dayCard = (d, i, next) => { const list = known(d), n = lifts(d).length; return `<button class="card mo-dc" data-action="pg-day" data-i="${i}"><span class="row"><b class="t-row clip">${h(d.name)}</b>${next ? '<span class="pill mo-next">Next</span>' : ''}<span class="sp"></span><span class="cap">${n ? `${minutes(d)} min` : ''}</span>${UI.icon('chev')}</span><span class="cap clip">${h(muscles(d))}</span><span class="mo-tiles">${list.slice(0, 7).map((x) => Fig.thumb(Engine.ex(x.exId), 's44')).join('')}${list.length > 7 ? `<span class="tile s44">+${list.length - 7}</span>` : ''}</span></button>`; };

  App.actions['pg-sets'] = (b, e) => {
    const plan = me().program, hit = e && Fig.muscleAt(e), [lo, hi] = goal(), v = Engine.programWeeklySets(plan).sort((a, b2) => a.sets - b2.sets), top = Math.max(30, ...v.map((x) => x.sets)), pct = (x) => `${((x / top) * 100).toFixed(1)}%`; const lv = App.planLevels(plan);
    pinned(`<h2>Planned sets a week</h2><p class="cap">If you do all ${plan.daysPerWeek} days. The band is your goal, ${lo} to ${hi}.</p><div class="mo-vol" style="--lo:${pct(lo)};--hi:${pct(hi)}">${v.map((x) => `<div class="${x.group === hit ? 'hit' : ''}"><b>${cap(area(x.group))}</b><span class="bar"><i style="width:${pct(x.sets)};background:var(--heat-${lv[x.group] || 1})"></i></span><span class="num">${x.sets}</span></div>`).join('')}</div><p class="cap">${verdict(plan)}</p>`, '<button class="btn q" data-action="sheet-close">Done</button>');
  };
  App.actions['pg-easy'] = () => { put({ program: App.easyWeek(!App.deloadActive()) }); UI.haptic(); redraw(); flash('easy'); };

  // Another number of days, or the same plan from scratch: shown first, with one tap to take it and one to undo it.
  let offer = null;
  App.actions['pg-days'] = (b) => {
    const p = me(), n = +b.dataset.v, same = !!b.dataset.again; if (!p.program || (n === p.program.daysPerWeek && !same)) return; const next = Object.assign({}, p, { daysPerWeek: n }); const plan = App.buildPlan(next); offer = { daysPerWeek: n, program: plan };
    pinned(`<h2>${same ? 'Build the plan again?' : `${n} days a week`}</h2><div class="stage mo-offer">${App.planPicture(plan, p.experience, 168)}</div><p class="cap mo-says">${verdict(plan)}</p>
      <div class="mo-mini">${plan.days.map((d) => `<div><b class="t-row">${h(d.name)}</b><span class="cap">${plural(lifts(d).length, 'exercise')}, ${minutes(d)} min</span></div>`).join('')}</div><p class="cap mo-says">${n > plan.days.length ? 'You do them in turns. ' : ''}This replaces the days you have now. Your workouts and notes stay.</p>`, '<button class="btn" data-action="pg-use">Use this plan</button><button class="btn q" data-action="sheet-close">Keep mine</button>');
  };
  App.actions['pg-use'] = () => {
    if (!offer) return; const p = me(), before = { daysPerWeek: p.daysPerWeek, program: clone(p.program) }; put(offer); offer = null; App.planChanged(); UI.closeSheet(); UI.haptic(true); redraw(); if (!still.matches) UI.qa('.mo-figs canvas', node.el).forEach((c) => c.animate([{ opacity: 0.2, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }));
    UI.toast('New plan ready', '', { label: 'Undo', run: () => { App.planChanged(); put(before); redraw(); } });
  };

  // ---------- program: one day ----------
  let sheetOf = null; // the node the day page is drawn in
  const dayNow = () => { const plan = me().program; return M.day && plan ? plan.days[M.day.i] : null; };
  const drawDay = () => { if (M.day && sheetOf) draw(sheetOf, dayHtml()); };
  App.actions['pg-day'] = (b) => {
    const plan = me().program, d = plan && plan.days[+b.dataset.i]; if (!d) return; M.day = { i: +b.dataset.i, edit: false, at: null, keep: false }; sheetOf = document.createElement('div'); sheetOf.className = 'mo-page'; bindDrag(sheetOf);
    UI.page(() => '<div id="mo-day"></div>', { foot: true, label: d.name, mount: () => { UI.el('mo-day').replaceWith(sheetOf); drawDay(); }, onClose: () => { rename(); M.day = null; sheetOf = null; redraw(); } }); UI.changed();
  };
  const amount = (x, ex) => { if (ex.equipment === 'cardio') return `${x.minutes || 15} min${x.optional ? ', if you like' : ''}`; const r = Engine.repRangeFor(ex, me()); return `${plural(x.sets, 'set')} × ${r[0] === r[1] ? r[0] : `${r[0]}–${r[1]}`} ${ex.timed ? 's' : 'reps'}`; };
  // what he chose on Today (time, place, exercises he put back) holds here too when it is the same day
  const dayOpts = () => { const T = App.screens.today, mine = T.due().index === M.day.i; return Object.assign({}, mine ? T.options() : {}, M.day.keep ? { keep: true } : {}); };
  const here = () => { const o = M.day.edit || Store.activeSession() ? {} : dayOpts(); return o.minutes || o.equipment ? ` Today: ${[o.minutes ? `${o.minutes} minutes` : '', o.equipment ? (App.screens.today.plan.place === 'home' ? 'at home' : 'only some equipment') : ''].filter(Boolean).join(', ')}.` : ''; };
  const dayHtml = () => {
    const d = dayNow(), back = `<button class="ib back" data-action="page-close" aria-label="Back">${UI.icon('back')}</button>`; if (!d) return `<header class="stage mo-head"><div class="hd">${back}<h1>Not here</h1></div></header><div class="empty"><h2>This day is no longer in your plan</h2></div>`;
    const { edit, at } = M.day, n = lifts(d).length, info = `${muscles(d)}. ${plural(n, 'exercise')}, ${minutes(d)} min.${here()}`, busy = Store.activeSession(); const plan = edit || busy ? null : App.dayPlan(M.day.i, dayOpts()), now = plan ? plan.rows.filter((c) => !c.kept || !c.on) : [], easy = !!plan && App.deloadActive(), recent = plan ? App.lately(plan).filter((c) => !c.kept) : [], today = (id) => { const c = now.find((q) => q.from === id); return c ? `<span class="cap mo-today">${h(App.skipSay(c, plan))}</span>` : ''; }; const seen = {}; const keyed = d.exercises.map((x) => { seen[x.exId] = (seen[x.exId] || 0) + 1; return `${x.exId}~${seen[x.exId]}`; });
    const rows = d.exercises.map((x, j) => {
      const ex = Engine.ex(x.exId), name = ex ? h(ex.name) : 'Deleted exercise', sub = ex ? amount(x, ex) : 'No longer in your library';
      if (!edit) return ex ? `<button class="li" data-key="${h(keyed[j])}" data-action="open-ex" data-ex="${h(ex.id)}">${Fig.thumb(ex, 's56')}<span class="sp"><b>${name}</b><span class="cap">${sub}</span>${today(x.exId)}</span>${UI.icon('chev')}</button>` : '';
      return `<div class="mo-ed ${at === j ? 'open' : ''}" data-key="${h(keyed[j])}"><div class="mo-ed-top"><button class="mo-ed-main" data-action="pg-open" data-j="${j}" aria-expanded="${at === j}">${Fig.thumb(ex)}<span class="sp"><b class="t-row">${name}</b><span class="cap">${sub}</span></span></button><span class="mo-grip" data-grip aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 9h14M5 15h14"/></svg></span></div>${at === j ? tools(x, ex, j, d) : ''}</div>`;
    });
    const gone = M.day.gone; if (edit && gone) rows.splice(Math.min(gone.j, rows.length), 0, `<div class="mo-gone" data-key="~gone"><span class="cap clip">${h(gone.name)} removed</span><button class="link" data-action="pg-undo">Undo</button></div>`);
    return `<header class="stage mo-day ${edit ? 'edit' : ''}"><div class="hd">${back}<span class="sp"></span>${edit ? '' : '<button class="mo-pill" data-action="pg-edit">Edit</button>'}</div>${edit ? '' : `<div class="mo-figs">${Fig.pair(dayLevels(d), { h: 200 })}</div><div class="shade"></div>`}
      <div class="mo-copy">${edit ? `<label class="cap" for="pg-name">Name of this day</label><input id="pg-name" class="ob-text" value="${h(d.name)}" maxlength="24" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done">` : `<h1>${h(d.name)}</h1>`}<p>${h(info)}${easy ? ' Easy week: half of these sets.' : ''}</p></div></header>
      ${recent.length || (plan && (M.day.keep || plan.early.length)) ? skipped(plan) : ''}<div class="list mo-exs" data-list>${rows.join('')}</div>${edit ? `<button class="li mo-add" data-action="pg-add"><span class="tile">${UI.icon('plus')}</span><b>Add exercises</b></button>` : ''}
      <div class="foot-bar">${edit ? '<button class="btn" data-action="pg-edit">Done</button>' : busy ? `<button class="btn" data-action="pg-start">${UI.icon('play')}<span class="clip">Resume ${h(Engine.sessionName(busy))}</span></button>` : now.length || easy ? `<button class="btn split" data-action="pg-start"><span>Start ${h(d.name)}</span><small>${plural(plan.list.filter((x) => Engine.ex(x.exId).equipment !== 'cardio').length, 'exercise')} · ${Math.min(dayOpts().minutes || 999, minutes({ exercises: easy ? plan.list.map((x) => Object.assign({}, x, { sets: Math.max(1, Math.ceil(x.sets * D.deloadSetFactor)) })) : plan.list }))} min</small></button>` : `<button class="btn" data-action="pg-start">${UI.icon('play')}<span class="clip">Start ${h(d.name)}</span></button>`}</div>`;
  };
  // what he did lately is left out here as it is on Today, and one tap takes the whole day after all
  const skipped = (plan) => { const best = plan.early.length && Engine.rankDays(me().program, Store.sessions, me())[0], to = best && best.index !== M.day.i && !App.dayPlan(best.index, {}).early.length ? ` ${me().program.days[best.index].name} fits better today.` : '', rest = [...new Set(plan.early.map(area))]; if (!M.day.keep && !App.lately(plan).some((c) => !c.kept)) return `<div class="mo-skip"><span class="sp">${h(`${cap(and(rest))} ${rest.length > 1 || /s$/.test(rest[0]) ? 'need' : 'needs'} rest.${to}`)}</span></div>`; return `<button class="mo-skip" data-action="pg-keep"><span class="sp">${M.day.keep ? 'Includes what you did lately.' : h(App.skipText(plan) + to)}</span><b>${M.day.keep ? 'Skip it' : 'Keep them all'}</b></button>`; };
  App.actions['pg-keep'] = () => { UI.haptic(); M.day.keep = !M.day.keep; drawDay(); UI.changed(); };
  const tools = (x, ex, j, d) => {
    const cardio = ex && ex.equipment === 'cardio', val = cardio ? x.minutes || 15 : x.sets, lo = cardio ? 5 : 1, hi = cardio ? 120 : 6; const g = ex && !cardio ? Engine.groupsOf(ex)[0] : null, v = g && Engine.programWeeklySets(me().program).find((q) => q.group === g), [from1, to1] = goal();
    return `<div class="mo-tools">${ex ? `<div class="mo-step"><button data-action="pg-sets-by" data-j="${j}" data-n="-1" aria-label="Less" ${val <= lo ? 'disabled' : ''}>${UI.icon('minus')}</button><span><b>${val}</b>${cardio ? 'min' : val === 1 ? 'set' : 'sets'}</span><button data-action="pg-sets-by" data-j="${j}" data-n="1" aria-label="More" ${val >= hi ? 'disabled' : ''}>${UI.icon('plus')}</button></div>` : '<span></span>'}
      <button class="ib" data-action="pg-move" data-j="${j}" data-n="-1" aria-label="Move up" ${j ? '' : 'disabled'}>${UI.icon('up')}</button><button class="ib" data-action="pg-move" data-j="${j}" data-n="1" aria-label="Move down" ${j < d.exercises.length - 1 ? '' : 'disabled'}>${UI.icon('down')}</button>
      ${v ? `<p class="cap">${cap(area(g))}: ${v.sets} sets a week in this plan, goal ${from1} to ${to1}</p>` : ''}<div class="g2"><button class="btn sm q" data-action="pg-swap" data-j="${j}">${UI.icon('swap')} Swap</button><button class="btn sm bad" data-action="pg-remove" data-j="${j}">${UI.icon('trash')} Remove</button></div></div>`;
  };

  // ---------- program: changing a day ----------
  // rows glide to their new places instead of jumping
  const glide = (change, root = sheetOf, rows = '[data-list] > [data-key]') => {
    const top = () => new Map(UI.qa(rows, root).map((el) => [el.dataset.key, [el, el.getBoundingClientRect().top]])); const old = top(); change(); if (still.matches) return;
    top().forEach(([el, y], k) => { const was = old.get(k); if (!was) el.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], 240); else if (Math.abs(was[1] - y) > 1) el.animate([{ transform: `translateY(${was[1] - y}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
  };
  const change = (fn) => { const plan = clone(me().program), d = M.day && plan.days[M.day.i]; if (!d) return; fn(d); put({ program: { days: plan.days } }); drawDay(); };
  const rename = () => { const el = UI.el('pg-name'), d = dayNow(); if (!el || !d) return; const v = el.value.trim(); if (!v) { el.value = d.name; return; } if (v !== d.name) change((x) => { x.name = v; }); };
  document.addEventListener('change', (e) => { if (e.target.id === 'pg-name') rename(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches && e.target.matches('#pg-name, [data-step], #mo-bar')) { e.preventDefault(); e.target.blur(); } });
  App.actions['pg-edit'] = () => { if (!M.day) return; rename(); const on = !M.day.edit; forget(); Object.assign(M.day, { edit: on, at: on ? 0 : null }); const a = document.activeElement; if (a && a.id === 'pg-name') a.blur(); drawDay(); UI.el('page').scrollTop = 0; UI.changed(); }; // Start stands where Done was
  App.actions['pg-open'] = (b) => { const j = +b.dataset.j; rename(); glide(() => { M.day.at = M.day.at === j ? null : j; drawDay(); }); appear(UI.q('.mo-tools', sheetOf)); UI.changed(); };
  App.actions['pg-sets-by'] = (b) => { const j = +b.dataset.j, n = +b.dataset.n; UI.haptic(); change((d) => { const x = d.exercises[j], ex = Engine.ex(x.exId); if (ex.equipment === 'cardio') x.minutes = Math.min(120, Math.max(5, (x.minutes || 15) + n * 5)); else x.sets = Math.min(6, Math.max(1, x.sets + n)); }); };
  const move = (j, to) => { forget(); change((d) => { d.exercises.splice(to, 0, d.exercises.splice(j, 1)[0]); if (M.day.at != null) M.day.at = M.day.at === j ? to : M.day.at > j && M.day.at <= to ? M.day.at - 1 : M.day.at < j && M.day.at >= to ? M.day.at + 1 : M.day.at; }); };
  // the page scrolls along, so the arrow stays under his thumb for the next tap; where it cannot, the next tap is not for the row that took its place
  App.actions['pg-move'] = (b) => {
    const j = +b.dataset.j, to = j + +b.dataset.n, d = dayNow(); if (!d || to < 0 || to >= d.exercises.length) return; UI.haptic(); const y = b.getBoundingClientRect().top, off = () => b.getBoundingClientRect().top - y;
    glide(() => { move(j, to); UI.el('page').scrollTop += off(); }); if (Math.abs(off()) > 8) UI.changed();
  };
  // the undo stands where the exercise was: near the thumb, and a toast cannot be tapped while a page is open
  // what he put in on this visit and takes out again was only tried
  const tried = () => (M.day.tried = M.day.tried || []), teach = (id) => { if (!tried().includes(id)) App.unwants(id); };
  let goneT = 0; const forget = () => { clearTimeout(goneT); if (M.day) M.day.gone = null; };
  App.actions['pg-remove'] = (b) => {
    const j = +b.dataset.j, d = dayNow(), x = d && d.exercises[j]; if (!x) return; if (d.exercises.length < 2) { UI.toast('A day needs one exercise. Swap it instead.'); return; } const ex = Engine.ex(x.exId); UI.haptic();
    forget(); glide(() => { Object.assign(M.day, { at: null, gone: { j, x, name: ex ? ex.name : 'Exercise' } }); change((q) => { q.exercises.splice(j, 1); }); }); teach(x.exId); UI.changed(); goneT = setTimeout(() => { if (M.day && M.day.gone) glide(() => { forget(); drawDay(); }); }, 7000);
  };
  App.actions['pg-undo'] = () => { const g = M.day && M.day.gone; if (!g) return; UI.haptic(); App.wants([g.x.exId]); glide(() => { forget(); change((q) => { q.exercises.splice(Math.min(g.j, q.exercises.length), 0, g.x); }); }); };
  App.actions['pg-swap'] = (b) => {
    const j = +b.dataset.j, x = dayNow().exercises[j];
    App.swapSheet(x.exId, (id) => { const to = Engine.ex(id); if (!to) return; UI.closeSheet(); change((d) => { const at = d.exercises[j] && d.exercises[j].exId === x.exId ? j : d.exercises.findIndex((q) => q.exId === x.exId); if (at < 0) return; d.exercises[at] = entry(to, d.exercises[at]); }); App.wants([id]); teach(x.exId); tried().push(id); UI.toast(`${to.name} is in`); }, { exclude: dayNow().exercises.map((q) => q.exId) }); UI.changed();
  };
  // a program entry for an exercise he picked himself; one that replaces another keeps its sets and its place in the plan
  const entry = (ex, old) => {
    const n = D.sets[me().experience || 'beginner'] || D.sets.adaptive; if (ex.equipment === 'cardio') return { exId: ex.id, slot: 'cardio', sets: 1, startSets: 1, minutes: (old && old.minutes) || (ex.cardio && ex.cardio.defaults && ex.cardio.defaults.minutes) || 20, optional: true };
    return old && !old.minutes ? Object.assign({}, old, { exId: ex.id, own: true }) : { exId: ex.id, slot: 'custom', sets: n.normal, startSets: n.start, own: true };
  };
  App.actions['pg-add'] = () => {
    rename(); const d = dayNow(), have = d.exercises.map((x) => x.exId), last = lifts(d).pop();
    App.addSheet({ title: `Add to ${d.name}`, button: (n) => (n ? `Add ${plural(n, 'exercise')}` : 'Add exercises'), exclude: have, near: last ? last.exId : null, onPick: (ids) => {
      const add = ids.map((id) => Engine.ex(id)).filter(Boolean).map((ex) => entry(ex)); UI.closeSheet(); if (!add.length || !M.day) return; const at = d.exercises.findIndex((x) => { const ex = Engine.ex(x.exId); return ex && ex.equipment === 'cardio'; }), to = at < 0 ? d.exercises.length : at; // new lifts go before the walk at the end
      forget(); App.wants(ids); tried().push(...ids); glide(() => { M.day.at = to; change((q) => { q.exercises.splice(to, 0, ...add); }); }); const el = UI.q('.mo-ed.open', sheetOf); if (el) el.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' });
    } }); UI.changed();
  };
  App.actions['pg-start'] = () => { if (Store.activeSession()) { UI.closeAll(); App.go('workout'); return; } const { i, keep: whole } = M.day, T = App.screens.today, same = T.due().index === i; UI.timer.unlock(); send(); if (whole) T.plan.keep = true; if (same) { App.actions['today-start'](); return; } App.createSession(i, null, { keep: whole }); };

  // drag a row by its grip; the page scrolls along near the top and bottom
  const bindDrag = (host) => {
    let d = null;
    const place = () => { const dy = Math.min(d.hi, Math.max(d.lo, d.y - d.y0 + d.box.scrollTop - d.top0)), mid = d.mid[d.from] + dy; d.row.style.transform = `translateY(${dy}px)`; const to = d.mid.filter((m, i) => i !== d.from && m < mid).length; if (to !== d.to) { d.to = to; UI.haptic(); } d.rows.forEach((r, i) => { if (i === d.from) return; const s = i > d.from && i <= d.to ? -d.h : i < d.from && i >= d.to ? d.h : 0; r.style.transform = s ? `translateY(${s}px)` : ''; }); };
    const roll = () => { if (!d) return; const v = d.y < 130 ? -1 : d.y > innerHeight - 150 ? 1 : 0; if (v) { const was = d.box.scrollTop; d.box.scrollTop += v * 8; if (d.box.scrollTop !== was) place(); } d.raf = requestAnimationFrame(roll); };
    host.addEventListener('pointerdown', (e) => {
      const g = e.target.closest('[data-grip]'); if (!g || d || e.button) return; const row1 = g.closest('[data-key]'), list = row1.parentNode, box = UI.el('page'), top0 = box.scrollTop, tall = list.offsetHeight, was = new Map([...list.children].map((r) => [r, r.getBoundingClientRect().top]));
      // the row he takes closes first, and the Undo line goes; margins take their place, so nothing slips away under his finger
      const own = M.day.at != null && row1.classList.contains('open'); if (M.day.gone || own) { forget(); if (own) M.day.at = null; drawDay(); const above = was.get(row1) + top0 - row1.getBoundingClientRect().top - box.scrollTop; list.style.margin = `${above}px 0 ${tall - list.offsetHeight - above}px`; box.scrollTop = top0; }
      const rows = [...list.children], at = rows.map((r) => r.getBoundingClientRect()), i = rows.indexOf(row1); try { g.setPointerCapture(e.pointerId); } catch (x) { /* released already */ }
      d = { g, id: e.pointerId, row: row1, rows, from: i, to: i, h: at[i].height, size: at.map((r) => r.height), mid: at.map((r) => r.top + r.height / 2), lo: at[0].top - at[i].top - 8, hi: at[at.length - 1].bottom - at[i].bottom + 8, y0: e.clientY, y: e.clientY, box, top0 }; list.classList.add('drag'); row1.classList.add('lift');
      if (!still.matches) rows.forEach((r, j) => { const from1 = was.get(r) - at[j].top; if (r !== row1 && Math.abs(from1) > 1) r.animate([{ translate: `0 ${from1}px` }, { translate: '0 0' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' }); }); UI.haptic(); d.raf = requestAnimationFrame(roll);
    });
    host.addEventListener('pointermove', (e) => { if (!d || e.pointerId !== d.id) return; d.y = e.clientY; place(); });
    const drop = (e) => {
      if (!d || (e.pointerId != null && e.pointerId !== d.id)) return; const { row: r, rows, from: a, size, raf } = d, b = e.type === 'pointercancel' ? a : d.to; d = null; cancelAnimationFrame(raf); const sum = (x, y) => size.slice(x, y).reduce((q, v) => q + v, 0); r.parentNode.style.transition = 'margin .18s'; r.parentNode.style.margin = ''; r.classList.remove('lift'); r.classList.add('land'); r.style.transform = `translateY(${b > a ? sum(a + 1, b + 1) : -sum(b, a)}px)`;
      setTimeout(() => { rows[0].parentNode.classList.remove('drag'); rows.forEach((x) => { x.style.transform = ''; x.classList.remove('land'); }); if (a !== b && M.day) move(a, b); }, still.matches ? 0 : 180);
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => host.addEventListener(n, drop));
  };

  // ---------- settings ----------
  const group = (title, inner) => `<div class="lab">${title}</div><div class="card mo-set">${inner}</div>`;
  const toggle = (k, title, text) => `<button class="switch" role="switch" aria-checked="${!!set()[k]}" data-action="set-switch" data-k="${k}"><span class="sp"><b>${title}${saved(k)}</b><span class="cap">${text}</span></span><i class="toggle"></i></button>`;
  const value = (act, k, title, text, v) => `<button class="switch" data-action="${act}" data-k="${k}"><span class="sp"><b>${title}</b><span class="cap">${text}</span></span><span class="mo-val">${v}</span>${UI.icon('chev')}</button>`;
  const block = (k, title, inner, text) => `<div class="mo-block"><b class="t-row">${title}${saved(k)}</b>${inner}${text ? `<span class="cap">${text}</span>` : ''}</div>`;
  const HOME = [['dumbbell', 'Dumbbells'], ['barbell', 'Barbell'], ['machine', 'Machines'], ['cable', 'Cables'], ['bodyweight', 'Pull-up bar'], ['cardio', 'Cardio machine']];
  M.settings = () => {
    const p = me(), s = set(), u = Engine.units(p), auto = Engine.weeklyGoal(Object.assign({}, p, { weeklyGoal: null }), Store.sessions), home = s.homeEquipment || ['dumbbell'], steps = Engine.STEP_TYPES.filter(([k]) => Engine.settingsStepUser(k, p)).length; const rest = (k) => (s[k] ? UI.clock(s[k]) : 'Auto');
    return `${head('Settings')}
      ${group('Look', block('theme', 'Theme', seg('set-theme', [['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], s.theme || 'system'), 'Auto follows your iPhone') + block('units', 'Units', seg('set-units', [['lb', 'Pounds'], ['kg', 'Kilograms']], u), `For the weights you lift, body weight is always in kg. Your numbers are converted, ${s.plates || s.barWeight ? 'bar and plates go back to the usual ones' : 'nothing gets lost'}`))}
      ${group('Your week', block('goal', 'Weekly goal', seg('set-goal', [['', 'Auto']].concat([2, 3, 4, 5, 6].map((n) => [n, n])), p.weeklyGoal || ''), `Only for the workout count on Today. Auto follows how often you train, now ${auto}`) + `<button class="switch" data-action="more-view" data-v="program"><span class="sp"><b>Days in your plan</b><span class="cap">Opens your plan, where you change them</span></span><span class="mo-val">${p.program ? p.program.daysPerWeek : 'None'}</span>${UI.icon('chev')}</button>`)}
      ${group('During a workout', toggle('restTimer', 'Rest timer', 'Counts down after every set and beeps') + value('set-rest', 'restCompound', 'Rest after big lifts', 'Squat, press, row', rest('restCompound')) + value('set-rest', 'restIsolation', 'Rest after small lifts', 'Curls, raises, extensions', rest('restIsolation')) + toggle('warmups', 'Warm-up sets', 'Lighter sets before your big lifts'))}
      ${group('Your gym', value('set-steps', 'steps', 'Weight steps', 'How much heavier the next weight is', steps ? 'Yours' : 'Usual') + value('set-bar', 'bar', 'Bar and plates', 'For the plates shown under a weight', `${barNow()} ${u}`))}
      ${group('At home', block('home', 'What do you have?', `<div class="chips">${HOME.map(([k, t]) => `<button class="chip ${home.includes(k) ? 'on' : ''}" data-action="set-home" data-v="${k}" aria-pressed="${home.includes(k)}">${t}</button>`).join('')}</div>`, 'Used when you pick At home on Today. Floor exercises always count.'))}
      ${UI.standalone() ? '' : `<div class="banner">${UI.icon('share')}<div><b>Put it on your Home Screen.</b> <span class="cap">Tap Share in Safari, then Add to Home Screen. It opens full screen and works offline.</span></div></div>`}`;
  };
  const save = (k, patch) => { put(patch); redraw(); flash(k); UI.haptic(); };
  App.actions['set-switch'] = (b) => { const k = b.dataset.k; save(k, { settings: { [k]: !set()[k] } }); };
  App.actions['set-theme'] = (b) => { App.applyTheme(b.dataset.v); save('theme', { settings: { theme: b.dataset.v } }); };
  // Plates and bar are kept in the unit they were picked in and start again as usual. His own weight steps, here and on single exercises, become the closest size that exists in the new unit, not 4.54 kg.
  // Going back before he changed a size brings everything back exactly, so one wrong tap loses nothing.
  let unitsBack = null;
  App.actions['set-units'] = (b) => {
    const to = b.dataset.v, s = set(); if (to === App.units()) return;
    const closest = (kg) => { const v = Engine.toUser(kg, to); return kg > 0 && kg <= Engine.STEP_MAX_KG ? Engine.fromUser(STEPS[to].reduce((a, x) => (Math.abs(x - v) < Math.abs(a - v) ? x : a)), to) : kg; };
    const steps = Object.entries(s.steps || {}), own = Object.entries(me().exPrefs || {}).filter(([, q]) => q && q.incrementKg).map(([id, q]) => [id, q.incrementKg]);
    // an empty map would wipe the stored one, so it stays out of the patch
    const patch = (units, size, extra) => Object.assign({ units, settings: Object.assign({}, extra, steps.length ? { steps: Object.fromEntries(steps.map(([k, kg]) => [k, size(kg)])) } : {}) }, own.length ? { exPrefs: Object.fromEntries(own.map(([id, kg]) => [id, { incrementKg: size(kg) }])) } : {});
    const back = unitsBack && unitsBack.units === to ? unitsBack : null; unitsBack = patch(App.units(), (kg) => kg, { plates: s.plates || null, barWeight: s.barWeight || null }); save('units', back || patch(to, closest, { plates: null, barWeight: null }));
  };
  App.actions['set-goal'] = (b) => save('goal', { weeklyGoal: +b.dataset.v || null });
  App.actions['set-home'] = (b) => { const e = (set().homeEquipment || ['dumbbell']).slice(), i = e.indexOf(b.dataset.v); if (i >= 0) e.splice(i, 1); else e.push(b.dataset.v); save('home', { settings: { homeEquipment: e } }); };

  // ---------- settings: sheets with numbers ----------
  // a sheet is not touched by data updates, so nothing typed in it can get lost
  let sheet = null; // draws the open sheet again
  const numbers = (title, html) => { sheet = () => { const el = UI.el('mo-sheet'); if (el) draw(el, html()); }; pinned('<div id="mo-sheet"></div>', '<button class="btn" data-action="num-done">Done</button>', () => { sheet = null; }, title); sheet(); };
  const keep = (k, patch) => { if (k === 'steps' || k === 'bar') unitsBack = null; put(patch); if (sheet) sheet(); redraw(); flash(k); UI.haptic(); };
  const key = (act, n, attrs, off, name) => `<button data-action="${act}" data-n="${n}" data-mo-hold ${attrs} ${off ? 'disabled' : ''} aria-label="${name}">${UI.icon(n < 0 ? 'minus' : 'plus')}</button>`;
  let wrongAt = 0; App.actions['num-done'] = () => { if (performance.now() - wrongAt > 500) UI.closeSheet(); }; // the tap that leaves a field with a number that cannot be right does not close the sheet too: he sees why first
  const complain = (el, msg) => { wrongAt = performance.now(); const t = UI.el('mo-say'); if (t) { t.textContent = msg; t.classList.add('t-bad'); } UI.haptic(true); if (!still.matches) el.animate([0, -6, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 240); };

  const REST = { restCompound: ['Rest after big lifts', 'Moves that use more than one joint, like squats, presses and rows.', D.rest.compound, `${UI.clock(D.rest.compound)}, or ${UI.clock(D.rest.compoundHeavy)} after sets of 6 reps or fewer`], restIsolation: ['Rest after small lifts', 'One muscle at a time, like curls, raises and extensions.', D.rest.isolation, UI.clock(D.rest.isolation)] };
  App.actions['set-rest'] = (b) => {
    const k = b.dataset.k, [title, text, def, auto] = REST[k];
    numbers(title, () => { const own1 = set()[k], v = own1 || def; return `<h2>${title}${saved(k)}</h2><p class="cap">${text}</p><div class="mo-big ${own1 ? '' : 'auto'}">${key('rest-by', -1, `data-k="${k}"`, v <= 15, '15 seconds less')}<b>${UI.clock(v)}</b>${key('rest-by', 1, `data-k="${k}"`, v >= 600, '15 seconds more')}</div>
      <button class="switch" role="switch" aria-checked="${!own1}" data-action="rest-auto" data-k="${k}"><span class="sp"><b>Automatic</b><span class="cap">${auto}</span></span><i class="toggle"></i></button>`; });
  };
  App.actions['rest-by'] = (b) => { const k = b.dataset.k, v = set()[k] || REST[k][2]; keep(k, { settings: { [k]: Math.min(600, Math.max(15, Math.round(v / 15) * 15 + +b.dataset.n * 15)) } }); };
  App.actions['rest-auto'] = (b) => { const k = b.dataset.k; keep(k, { settings: { [k]: set()[k] ? null : REST[k][2] } }); };

  // the sizes a − or + goes through; any other number can be typed
  const STEPS = { lb: [1, 2, 2.5, 5, 7.5, 10, 12.5, 15, 20, 25, 30, 35, 45, 55], kg: [0.5, 1, 1.25, 2, 2.5, 4, 5, 7.5, 10, 12.5, 15, 20, 25] }, BARS = { lb: [10, 15, 20, 25, 30, 35, 45, 50, 55, 60, 65], kg: [5, 7.5, 10, 15, 20, 25, 30] };
  const usualStep = (k) => Engine.incrementUser({ equipment: k }, { units: Engine.units(me()), settings: { plates: set().plates } }); // for a bar it follows from the plates he has
  const near = (list, v, n) => (n > 0 ? list.find((x) => x > v + 1e-6) : [...list].reverse().find((x) => x < v - 1e-6)) || v;
  const TYPES = { barbell: 'Barbell', dumbbell: 'Dumbbells', machine: 'Machines', cable: 'Cables', fixedBar: 'Fixed or EZ bar' };
  const field = (id, v, def, attrs, name) => `<input class="input n" id="${id}" ${attrs} inputmode="decimal" enterkeyhint="done" autocomplete="off" maxlength="6" value="${v || ''}" placeholder="${def}" aria-label="${name}">`;
  App.actions['set-steps'] = () => numbers('Weight steps', () => {
    const p = me(), u = Engine.units(p);
    return `<h2>Weight steps${saved('steps')}</h2><p class="cap">How much heavier the next weight is in your gym, in ${u === 'lb' ? 'pounds' : 'kilograms'}.</p>${Engine.STEP_TYPES.map(([k]) => { const mine = Engine.settingsStepUser(k, p), def = usualStep(k), v = mine || def; return `<div class="mo-line"><span class="sp"><b class="t-row">${TYPES[k]}</b>${mine ? `<button class="mo-usual" data-action="step-usual" data-k="${k}">Use the usual ${def}</button>` : '<span class="cap">Usual</span>'}</span><div class="mo-step">${key('step-by', -1, `data-k="${k}"`, near(STEPS[u], v, -1) === v, `${TYPES[k]}, smaller step`)}${field(`mo-step-${k}`, mine, def, `data-step="${k}"`, `${TYPES[k]} step in ${u}`)}${key('step-by', 1, `data-k="${k}"`, near(STEPS[u], v, 1) === v, `${TYPES[k]}, bigger step`)}</div></div>`; }).join('')}
      <p class="help" id="mo-say" role="status">Leave a field empty for the usual step. A step you set for one exercise comes first.</p>`;
  });
  App.actions['step-by'] = (b) => { const k = b.dataset.k, p = me(), u = Engine.units(p), v = near(STEPS[u], Engine.settingsStepUser(k, p) || usualStep(k), +b.dataset.n); keep('steps', { settings: { steps: { [k]: Engine.fromUser(v, u) } } }); };
  App.actions['step-usual'] = (b) => keep('steps', { settings: { steps: { [b.dataset.k]: null } } });
  // blank removes the setting so the usual step counts again; an untouched number is not written, so its exact kg never drifts
  const typedStep = (el) => {
    const k = el.dataset.step, p = me(), u = Engine.units(p), mine = Engine.settingsStepUser(k, p), n = UI.num(el.value), kg = n > 0 ? Engine.fromUser(n, u) : 0; if (!el.value.trim()) { if (mine) keep('steps', { settings: { steps: { [k]: null } } }); return; }
    if (n != null && n === mine) return; if (!(kg > 0 && kg <= Engine.STEP_MAX_KG)) { el.value = mine || ''; complain(el, `Type a number up to ${Math.floor(Engine.toUser(Engine.STEP_MAX_KG, u))}, like 5.`); return; } keep('steps', { settings: { steps: { [k]: kg } } });
  };

  const barNow = () => +set().barWeight || D.bar[Engine.units(me())];
  const platesNow = () => set().plates || D.plates[Engine.units(me())];
  App.actions['set-bar'] = () => numbers('Bar and plates', () => {
    const u = Engine.units(me()), all = D.plates[u], on = platesNow(), v = barNow(), room = Math.min(640, innerWidth) - 32 - all.length * 52 + 8, size = (i) => 44 + Math.floor((Math.max(0, room) * 2 * (all.length - 1 - i)) / (all.length * (all.length - 1))), total = Engine.fromUser(v + 2 * (on[0] || 0) + 2 * (on[on.length - 1] || 0) * (on.length > 1 ? 1 : 0), u);
    return `<h2>Bar and plates${saved('bar')}</h2><div class="mo-line"><span class="sp"><b class="t-row">Empty bar</b><span class="cap">In ${u}, usual is ${D.bar[u]}</span></span><div class="mo-step">${key('bar-by', -1, '', near(BARS[u], v, -1) === v, 'Lighter bar')}${field('mo-bar', set().barWeight, D.bar[u], '', `Weight of the empty bar in ${u}`)}${key('bar-by', 1, '', near(BARS[u], v, 1) === v, 'Heavier bar')}</div></div>
      <b class="t-row">Plates you have</b><div class="mo-plates">${all.map((n, i) => `<button class="${on.includes(n) ? 'on' : ''}" style="--d:${size(i)}px" data-action="set-plate" data-v="${n}" aria-pressed="${on.includes(n)}" aria-label="${n} ${u} plate">${n}</button>`).join('')}</div>
      <p class="help" id="mo-say" role="status">Example: ${App.fmtW(total)} is ${UI.plateShort(Engine.plates(total, me()))}. Bars go up by ${Engine.settingsStepUser('barbell', me()) || usualStep('barbell')} ${u}.</p>`;
  });
  App.actions['bar-by'] = (b) => keep('bar', { settings: { barWeight: near(BARS[Engine.units(me())], barNow(), +b.dataset.n) } });
  App.actions['set-plate'] = (b) => { const cur = platesNow().slice(), v = +b.dataset.v, i = cur.indexOf(v); if (i >= 0 && cur.length === 1) { complain(b, 'Keep at least one plate.'); return; } if (i >= 0) cur.splice(i, 1); else cur.push(v); keep('bar', { settings: { plates: cur.sort((a, c) => c - a) } }); };
  const typedBar = (el) => { const n = UI.num(el.value), mine = +set().barWeight || null; if (!el.value.trim()) { if (mine) keep('bar', { settings: { barWeight: null } }); return; } if (n != null && n === mine) return; if (!(n > 0 && n <= 150)) { el.value = mine || ''; complain(el, `Type the weight of the empty bar, like ${D.bar[Engine.units(me())]}.`); return; } keep('bar', { settings: { barWeight: n } }); };
  document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.step) typedStep(e.target); else if (e.target.id === 'mo-bar') typedBar(e.target); });

  // hold − or + to keep going; the click that ends a long press is not one more step
  let held = null; const letGo = () => { if (held) clearTimeout(held.t); };
  document.addEventListener('pointerdown', (e) => { letGo(); held = null; const b = e.target.closest && e.target.closest('[data-mo-hold]'); if (!b || b.disabled) return; const go = held = { b, n: 0 }; const more = () => { if (held !== go || !b.isConnected || b.disabled) return; go.n++; App.actions[b.dataset.action](b); go.t = setTimeout(more, 110); }; go.t = setTimeout(more, 420); });
  ['pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, letGo));
  document.addEventListener('click', (e) => { if (held && held.n && e.target.closest && e.target.closest('[data-mo-hold]') === held.b) { e.preventDefault(); e.stopPropagation(); } held = null; }, true);

  // ---------- why these numbers ----------
  const V = window.EVIDENCE;
  // the owner's own values, for the texts that mention them
  const mine = () => { const p = me(), g = D.goals[p.goal] || D.goals.general, more = (p.experience || 'beginner') === 'beginner' ? D.beginnerRirBonus : 0; return { goal: goal(), level: p.experience || 'beginner', units: Engine.units(p), big: g.compound, small: g.isolation, leftBig: g.rirCompound + more, leftSmall: g.rirIsolation + more, kg: App.bodyweightKg() }; };
  const say = (t) => (typeof t === 'function' ? t(D, mine()) : t || '');
  const sources = (keys) => keys.map((k) => `<a href="${h(V.sources[k][1])}" target="_blank" rel="noopener">${h(V.sources[k][0])}</a>`).join('');
  const fact = (it) => `<div class="ev-item"><p><b>${h(it.say)}</b></p>${say(it.app) ? `<p>${h(say(it.app))}</p>` : ''}<div class="ev-from"><span class="ev-how ${it.how}"><i></i><i></i><i></i>${V.how[it.how]}</span>${sources(it.from)}</div></div>`;
  const myth = (m) => `<div class="ev-item"><p><b>“${h(m.myth)}”</b></p><p>${h(m.truth)}</p><div class="ev-from">${sources(m.from)}</div></div>`;
  const CARDS = () => V.sections.map((s) => ({ id: s.title, group: s.group, title: s.title, sum: say(s.sum), parts: s.items.map((i) => ({ html: () => fact(i), text: `${s.title} ${i.say} ${say(i.app)} ${V.how[i.how]} ${i.from.map((k) => V.sources[k][0]).join(' ')}` })) })).concat([
    { id: 'myths', group: 'Good to know', title: 'Things people get wrong', sum: `${V.myths.length} gym myths`, parts: V.myths.map((m) => ({ html: () => myth(m), text: `${m.myth} ${m.truth}` })) },
    { id: 'safety', group: 'Good to know', title: 'Safety', sum: 'When to stop and when to ask a doctor', parts: [{ html: () => `<div class="ev-item ev-text">${V.safety}<h3>Disclaimer</h3><p>${h(V.disclaimer)}</p></div>`, text: `${V.safety.replace(/<[^>]+>/g, ' ')} ${V.disclaimer}` }] },
  ]);
  const evList = () => {
    const words = M.q.toLowerCase().split(/\s+/).filter(Boolean), hit = (t) => { const s = t.toLowerCase(); return words.every((w) => s.includes(w)); }; let last = '';
    const out = CARDS().map((c) => {
      const parts = words.length ? (hit(c.title) ? c.parts : c.parts.filter((x) => hit(x.text))) : c.parts; if (!parts.length) return ''; const open = words.length > 0 || M.open.has(c.id), label = c.group !== last ? `<div class="lab">${c.group}</div>` : ''; last = c.group;
      return `${label}<section class="card ev-card" data-key="${h(c.id)}"><button class="ev-head" data-action="ev-open" data-id="${h(c.id)}" aria-expanded="${open}" ${words.length ? 'disabled' : ''}><span class="sp"><b class="t-row">${h(c.title)}</b><span class="cap">${h(c.sum)}</span></span>${words.length ? '' : UI.icon('chevd')}</button>${open ? `<div class="ev-body">${parts.map((x) => x.html()).join('')}</div>` : ''}</section>`;
    }).join('');
    return out || `<div class="empty"><h2>Nothing about “${h(M.q.trim())}”</h2>Try one word, like rest, sets or protein.</div>`;
  };
  M.evidence = () => `${head('Why these numbers', `<div class="search">${UI.icon('search')}<input class="input" id="ev-q" type="search" enterkeyhint="search" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" placeholder="Search, like rest or protein" value="${h(M.q)}" aria-label="Search the reasons">${M.q ? `<button class="clear" data-action="ev-clear" aria-label="Clear">${UI.icon('x')}</button>` : '<span></span>'}</div>`, 'mo-ev')}
    <div class="ev-list">${M.q.trim() ? '' : '<p class="cap ev-intro">In bold what research found, below it what the app does with it. Strong, fair and weak say how sure the studies are. A design choice is our own pick between them.</p>'}${evList()}</div>`;
  App.actions['ev-open'] = (b) => {
    const k = b.dataset.id, card = b.parentNode, close = M.open.has(k), above = card.getBoundingClientRect().top; if (close) M.open.delete(k); else M.open.add(k);
    glide(() => { redraw(); if (close && above < 60) window.scrollBy(0, card.getBoundingClientRect().top - 70); }, node.el, '.ev-card'); appear(UI.q('.ev-body', card)); UI.changed(); // closed from the middle of a long text: its title stays in view
  };
  App.actions['ev-clear'] = () => { M.q = ''; const el = UI.el('ev-q'); if (el) { el.value = ''; el.focus(); } redraw(); };
  document.addEventListener('input', (e) => { if (e.target.id !== 'ev-q') return; M.q = e.target.value; redraw(); });
  document.addEventListener('keydown', (e) => { if (e.target.id === 'ev-q' && e.key === 'Enter') e.target.blur(); });
  document.addEventListener('touchmove', (e) => { const a = document.activeElement; if (a && a.id === 'ev-q' && e.target !== a) a.blur(); }, { passive: true }); // scrolling the results puts the keyboard away

  // ---------- backup ----------
  // On the iPhone a file goes through the share sheet (Files, Mail, AirDrop): a plain download from a Home Screen app can end on a page without a way back.
  const give = async (name, text, type) => {
    let f = null; try { f = new File([text], name, { type }); } catch (e) { /* old browser */ }
    if (UI.isIOS && f && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    UI.download(name, text, type); UI.toast(`${name} saved`);
  };
  App.actions['export-json'] = () => { send(); give(`gym-backup-${Engine.today()}.json`, JSON.stringify(Store.exportAll(), null, 1), 'application/json'); };
  App.sheetRows = () => {
    const u = App.units(), rows = [['date', 'workout', 'exercise', 'set', 'type', `weight_${u}`, 'reps', 'seconds', 'reps_left', 'cardio_minutes', 'cardio_kcal', 'note']];
    for (const s of Store.doneSessions().slice().reverse()) for (const x of s.exercises || []) {
      const ex = Engine.ex(x.exId), name = ex ? ex.name : x.name || x.exId, at = [s.date, Engine.sessionName(s), name]; if (x.cardio) { rows.push([...at, '', s.kind === 'activity' ? 'sport' : 'cardio', '', '', '', '', x.cardio.minutes, x.cardio.kcal, x.note || s.notes]); continue; }
      (x.sets || []).forEach((t, i) => { if (t.done) rows.push([...at, i + 1, t.type === 'warm' ? 'warm-up' : 'work', t.w == null ? '' : +Engine.toUser(t.w, u).toFixed(2), t.reps, t.sec, t.rir, '', '', i ? '' : x.note]); });
    }
    return rows;
  };
  App.actions['export-csv'] = () => { send(); give(`gym-sets-${Engine.today()}.csv`, `\ufeff${App.sheetRows().map((r) => r.map((c) => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(',')).join('\n')}`, 'text/csv'); }; // the first character makes Excel read accents correctly
})();
